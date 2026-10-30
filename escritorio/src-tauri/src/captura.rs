//! La captura nativa: listar las entradas, abrir una y mandar su sonido a la
//! página por un `Channel`, y cerrarla. Son los tres comandos que la página
//! puede pedir (la capacidad que escribe `build.rs`); la otra mitad está en
//! `src/audio/native-audio-input.ts` del repositorio. La decisión, en
//! `docs/adr/0157`.
//!
//! El reparto: el callback de `cpal` mezcla a mono y escribe en un `Anillo`
//! (sin reservar ni esperar); un hilo propio, que es también el dueño del flujo
//! de `cpal`, lo vacía cada 10 ms y lo manda como un paquete de bytes. Ese hilo
//! abre el aparato y lo suelta: así el `Stream` no tiene que cruzar de hilo, que
//! en algunos sistemas no se puede.

use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{FromSample, SizedSample};
use serde::Serialize;
use tauri::ipc::{Channel, Response};
use tauri::State;

use crate::anillo::Anillo;

/// Cada cuánto se manda un paquete. Lo bastante corto para que la cola del
/// worklet (50 ms) no se vacíe, y lo bastante largo para no ahogar el IPC.
const CADA_CUANTO: Duration = Duration::from_millis(10);

/// Bytes de la cabecera de cada paquete: `u32` tipo, `f32` latencia en ms y
/// `u32` muestras perdidas, en little-endian. La página la lee en
/// `leerPaquete` (`native-audio-input.ts`); cambiar una cambia la otra.
pub const CABECERA: usize = 12;
const TIPO_MUESTRAS: u32 = 0;
const TIPO_PERDIDA: u32 = 1;

/// Una entrada tal como se enseña para elegirla.
#[derive(Serialize)]
pub struct Entrada {
    /// El `DeviceId` de `cpal` (`wasapi:{...}`): estable entre arranques, y es lo
    /// que se guarda como micrófono elegido.
    id: String,
    nombre: String,
    por_defecto: bool,
    frecuencia: Option<u32>,
    canales: Option<u16>,
}

/// Lo abierto, para que la página ponga su `AudioContext` a esa frecuencia.
#[derive(Serialize, Clone)]
pub struct Abierta {
    id: String,
    nombre: String,
    frecuencia: u32,
    canales: u16,
}

/// Por qué no se pudo. `motivo` es lo que la página traduce a una frase.
#[derive(Serialize, Debug)]
pub struct Fallo {
    motivo: &'static str,
    detalle: String,
}

impl Fallo {
    fn no_esta(detalle: impl Into<String>) -> Self {
        Self { motivo: "no-esta", detalle: detalle.into() }
    }
    fn otro(detalle: impl Into<String>) -> Self {
        Self { motivo: "otro", detalle: detalle.into() }
    }
}

impl From<cpal::Error> for Fallo {
    fn from(e: cpal::Error) -> Self {
        let motivo = match e.kind() {
            cpal::ErrorKind::DeviceNotAvailable => "no-esta",
            cpal::ErrorKind::PermissionDenied => "denegada",
            cpal::ErrorKind::DeviceBusy => "ocupada",
            _ => "otro",
        };
        Self { motivo, detalle: e.to_string() }
    }
}

/// Lo que comparten el callback de audio y el hilo que manda.
struct Compartido {
    anillo: Anillo,
    /// `callback - capture` del último bloque, en ms, como bits de `f32`. NaN
    /// hasta el primero.
    latencia: AtomicU32,
    /// El aparato se ha ido (`DeviceNotAvailable`).
    se_fue: AtomicBool,
    /// Para medir la frecuencia de verdad: tramas y nanosegundos desde el
    /// primer bloque, contados con el instante de captura de cada uno.
    tramas_medidas: AtomicU64,
    nanos_medidos: AtomicU64,
    /// La frecuencia con la que se lee (`frecuencia_de_verdad`). Solo la usa el
    /// tono de la prueba, que tiene que sonar a sus hercios de verdad.
    frecuencia: AtomicU32,
}

struct EnMarcha {
    parar: Arc<AtomicBool>,
    hilo: JoinHandle<()>,
}

/// La entrada abierta, si la hay. **Una sola**: el micrófono es uno (adr/0079),
/// y abrir otra cierra la anterior.
#[derive(Default)]
pub struct Captura(Mutex<Option<EnMarcha>>);

impl Captura {
    fn soltar(&self) -> Option<EnMarcha> {
        self.0.lock().unwrap_or_else(|e| e.into_inner()).take()
    }
}

fn nombre_de(dispositivo: &cpal::Device) -> String {
    dispositivo
        .description()
        .map(|d| d.name().to_string())
        .unwrap_or_else(|_| String::new())
}

fn id_de(dispositivo: &cpal::Device) -> Option<String> {
    dispositivo.id().ok().map(|i| i.to_string())
}

#[tauri::command]
pub async fn entradas_nativas() -> Result<Vec<Entrada>, Fallo> {
    tauri::async_runtime::spawn_blocking(listar)
        .await
        .map_err(|e| Fallo::otro(e.to_string()))?
}

fn listar() -> Result<Vec<Entrada>, Fallo> {
    let host = cpal::default_host();
    let por_defecto = host.default_input_device().and_then(|d| id_de(&d));
    Ok(host
        .input_devices()?
        .filter_map(|d| {
            let id = id_de(&d)?;
            let config = d.default_input_config().ok();
            Some(Entrada {
                por_defecto: Some(&id) == por_defecto.as_ref(),
                nombre: nombre_de(&d),
                frecuencia: config.as_ref().map(|c| c.sample_rate()),
                canales: config.as_ref().map(|c| c.channels()),
                id,
            })
        })
        .collect())
}

/// Abre la entrada `id` (o la del sistema) y empieza a mandar su sonido por
/// `canal`. Contesta cuando ya suena, o con el porqué.
#[tauri::command]
pub async fn abrir_entrada(
    estado: State<'_, Captura>,
    id: Option<String>,
    canal: Channel<Response>,
) -> Result<Abierta, Fallo> {
    if let Some(anterior) = estado.soltar() {
        cerrar(anterior).await;
    }
    let parar = Arc::new(AtomicBool::new(false));
    let (listo, abierta) = mpsc::channel();
    let hilo = {
        let parar = parar.clone();
        std::thread::Builder::new()
            .name("caos-entrada".into())
            .spawn(move || capturar(id, canal, parar, listo))
            .map_err(|e| Fallo::otro(e.to_string()))?
    };
    let abierta = tauri::async_runtime::spawn_blocking(move || abierta.recv())
        .await
        .map_err(|e| Fallo::otro(e.to_string()))?
        .map_err(|_| Fallo::otro("el hilo de la entrada se fue sin contestar"))?;
    match abierta {
        Ok(abierta) => {
            *estado.0.lock().unwrap_or_else(|e| e.into_inner()) = Some(EnMarcha { parar, hilo });
            Ok(abierta)
        }
        Err(fallo) => {
            let _ = hilo.join();
            Err(fallo)
        }
    }
}

#[tauri::command]
pub async fn cerrar_entrada(estado: State<'_, Captura>) -> Result<(), Fallo> {
    if let Some(en_marcha) = estado.soltar() {
        cerrar(en_marcha).await;
    }
    Ok(())
}

async fn cerrar(en_marcha: EnMarcha) {
    en_marcha.parar.store(true, Ordering::Release);
    let _ = tauri::async_runtime::spawn_blocking(move || en_marcha.hilo.join()).await;
}

fn abrir(
    id: Option<String>,
) -> Result<(cpal::Stream, Abierta, Arc<Compartido>), Fallo> {
    let host = cpal::default_host();
    let dispositivo = match id {
        Some(texto) => {
            let id: cpal::DeviceId = texto
                .parse()
                .map_err(|_| Fallo::no_esta(format!("identificador no válido: {texto}")))?;
            host.device_by_id(&id)
                .ok_or_else(|| Fallo::no_esta(format!("no está: {texto}")))?
        }
        None => host
            .default_input_device()
            .ok_or_else(|| Fallo::no_esta("no hay entrada por defecto"))?,
    };
    let config = dispositivo.default_input_config()?;
    let abierta = Abierta {
        id: id_de(&dispositivo).unwrap_or_default(),
        nombre: nombre_de(&dispositivo),
        frecuencia: config.sample_rate(),
        canales: config.channels(),
    };
    let compartido = Arc::new(Compartido {
        // Un segundo: lo que aguanta la página parada antes de perder nada.
        anillo: Anillo::new(abierta.frecuencia as usize),
        latencia: AtomicU32::new(f32::NAN.to_bits()),
        se_fue: AtomicBool::new(false),
        tramas_medidas: AtomicU64::new(0),
        nanos_medidos: AtomicU64::new(0),
        frecuencia: AtomicU32::new(abierta.frecuencia),
    });
    let flujo = config.config();
    let c = compartido.clone();
    let stream = match config.sample_format() {
        cpal::SampleFormat::F32 => construir::<f32>(&dispositivo, &flujo, c),
        cpal::SampleFormat::I16 => construir::<i16>(&dispositivo, &flujo, c),
        cpal::SampleFormat::I32 => construir::<i32>(&dispositivo, &flujo, c),
        cpal::SampleFormat::U16 => construir::<u16>(&dispositivo, &flujo, c),
        cpal::SampleFormat::U8 => construir::<u8>(&dispositivo, &flujo, c),
        cpal::SampleFormat::I8 => construir::<i8>(&dispositivo, &flujo, c),
        cpal::SampleFormat::F64 => construir::<f64>(&dispositivo, &flujo, c),
        otro => return Err(Fallo::otro(format!("formato de muestra no previsto: {otro}"))),
    }?;
    stream.play()?;
    let abierta = Abierta {
        frecuencia: frecuencia_de_verdad(abierta.frecuencia, medir(&compartido)),
        ..abierta
    };
    compartido.frecuencia.store(abierta.frecuencia, Ordering::Relaxed);
    Ok((stream, abierta, compartido))
}

/// Cuánto se espera al abrir para medir la frecuencia: unos treinta bloques.
const TIEMPO_DE_MEDIR: Duration = Duration::from_millis(300);

/// Las tramas por segundo que llegan de verdad, contadas con el instante de
/// captura de cada bloque (el reloj del sistema, no el del aparato). `None` si
/// no llegaron bloques bastantes.
fn medir(compartido: &Compartido) -> Option<f64> {
    std::thread::sleep(TIEMPO_DE_MEDIR);
    let tramas = compartido.tramas_medidas.load(Ordering::Acquire);
    let nanos = compartido.nanos_medidos.load(Ordering::Acquire);
    (nanos >= 100_000_000 && tramas > 0).then(|| tramas as f64 * 1e9 / nanos as f64)
}

/// Las frecuencias que dan las tarjetas. Lo medido se redondea a una de ellas.
const FRECUENCIAS: [u32; 9] = [
    8_000, 16_000, 22_050, 32_000, 44_100, 48_000, 88_200, 96_000, 192_000,
];

/// **La frecuencia con la que hay que leer lo que llega**, que no siempre es la
/// que el aparato dice.
///
/// Medido con una M-Track Solo: WASAPI dice 44 100 Hz y llegan 48 070 tramas por
/// segundo. Con el `AudioContext` a 44 100, cada nota sonaría un semitono y medio
/// más alta, y la cola del worklet se llenaría un 9 % más deprisa de lo que se
/// vacía. Así que se mide al abrir; si lo medido se aparta más de un 2 % de lo
/// dicho, manda lo medido, redondeado a la frecuencia estándar más cercana. Por
/// debajo del 2 % es la deriva normal entre relojes, y de eso ya se ocupa la cola.
pub fn frecuencia_de_verdad(dicha: u32, medida: Option<f64>) -> u32 {
    let Some(medida) = medida else {
        return dicha;
    };
    if (medida / dicha as f64 - 1.0).abs() <= 0.02 {
        return dicha;
    }
    let cercana = FRECUENCIAS
        .iter()
        .copied()
        .min_by(|a, b| {
            (*a as f64 - medida)
                .abs()
                .total_cmp(&(*b as f64 - medida).abs())
        })
        .unwrap_or(dicha);
    eprintln!("[entrada] el aparato dice {dicha} Hz y llegan {medida:.0}: se lee a {cercana}");
    cercana
}

/// El flujo de `cpal` en el formato del aparato, mezclado a mono en el callback.
fn construir<T>(
    dispositivo: &cpal::Device,
    flujo: &cpal::StreamConfig,
    compartido: Arc<Compartido>,
) -> Result<cpal::Stream, cpal::Error>
where
    T: SizedSample + Send + 'static,
    f32: FromSample<T>,
{
    let canales = (flujo.channels as usize).max(1);
    // Solo en la prueba (`CAOS_ESPIGA_TONO`): un seno sumado a lo que oye el
    // aparato, para probar la cadena entera sin nadie tocando. Fuera de ella es
    // `None` y el callback no hace nada más.
    let tono = crate::espiga::tono();
    let mut fase = 0.0f32;
    let mut primer_bloque: Option<(cpal::StreamInstant, u64)> = None;
    let mut tramas = 0u64;
    let al_fallar = {
        let compartido = compartido.clone();
        move |e: cpal::Error| {
            eprintln!("[entrada] error del flujo: {e}");
            if e.kind() == cpal::ErrorKind::DeviceNotAvailable {
                compartido.se_fue.store(true, Ordering::Release);
            }
        }
    };
    dispositivo.build_input_stream::<T, _, _>(
        flujo.clone(),
        move |datos: &[T], info: &cpal::InputCallbackInfo| {
            let marca = info.timestamp();
            let ms = marca.callback.duration_since(marca.capture).as_secs_f32() * 1000.0;
            compartido.latencia.store(ms.to_bits(), Ordering::Relaxed);
            match primer_bloque {
                None => primer_bloque = Some((marca.capture, tramas)),
                Some((instante, antes)) => {
                    let nanos = marca.capture.duration_since(instante).as_nanos() as u64;
                    compartido.tramas_medidas.store(tramas - antes, Ordering::Relaxed);
                    compartido.nanos_medidos.store(nanos, Ordering::Release);
                }
            }
            tramas += (datos.len() / canales) as u64;
            for trama in datos.chunks(canales) {
                let mut suma = 0.0f32;
                for &m in trama {
                    suma += m.to_sample::<f32>();
                }
                let mut mono = suma / trama.len() as f32;
                if let Some(hz) = tono {
                    mono += 0.3 * (fase * std::f32::consts::TAU).sin();
                    let frecuencia = compartido.frecuencia.load(Ordering::Relaxed);
                    fase = (fase + hz / frecuencia as f32).fract();
                }
                compartido.anillo.escribir(mono);
            }
        },
        al_fallar,
        None,
    )
}

/// Un paquete: cabecera y el sonido detrás, todo en little-endian.
pub fn paquete(tipo: u32, latencia_ms: f32, perdidas: u64, muestras: &[f32]) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(CABECERA + muestras.len() * 4);
    bytes.extend_from_slice(&tipo.to_le_bytes());
    bytes.extend_from_slice(&latencia_ms.to_le_bytes());
    bytes.extend_from_slice(&(perdidas.min(u32::MAX as u64) as u32).to_le_bytes());
    for m in muestras {
        bytes.extend_from_slice(&m.to_le_bytes());
    }
    bytes
}

/// El hilo de la entrada: abre, avisa, manda cada 10 ms hasta que le digan que
/// pare o el aparato se vaya, y suelta el flujo.
fn capturar(
    id: Option<String>,
    canal: Channel<Response>,
    parar: Arc<AtomicBool>,
    listo: mpsc::Sender<Result<Abierta, Fallo>>,
) {
    let (stream, abierta, compartido) = match abrir(id) {
        Ok(todo) => todo,
        Err(fallo) => {
            let _ = listo.send(Err(fallo));
            return;
        }
    };
    println!(
        "[entrada] abierta: {} ({}), {} Hz, {} canales",
        abierta.nombre, abierta.id, abierta.frecuencia, abierta.canales
    );
    let _ = listo.send(Ok(abierta));

    let mut bloque: Vec<f32> = Vec::with_capacity(compartido.anillo.capacidad());
    let inicio = Instant::now();
    let mut muestras = 0u64;
    let mut paquetes = 0u64;
    let (mut suma_de_latencias, mut latencias) = (0.0f64, 0u64);
    let mut ultima_cuenta = Instant::now();
    // El pico desde la última cuenta: dice si el aparato oye algo sin tener que
    // mirar la página.
    let mut pico = 0.0f32;

    while !parar.load(Ordering::Acquire) {
        std::thread::sleep(CADA_CUANTO);
        bloque.clear();
        compartido.anillo.leer(&mut bloque);
        let latencia = f32::from_bits(compartido.latencia.load(Ordering::Relaxed));
        let se_fue = compartido.se_fue.load(Ordering::Acquire);
        if latencia.is_finite() {
            suma_de_latencias += latencia as f64;
            latencias += 1;
        }
        if bloque.is_empty() && !se_fue {
            continue;
        }
        let tipo = if se_fue { TIPO_PERDIDA } else { TIPO_MUESTRAS };
        let cuerpo = if se_fue { &[][..] } else { &bloque[..] };
        let bytes = paquete(tipo, latencia, compartido.anillo.perdidas(), cuerpo);
        if canal.send(Response::new(bytes)).is_err() {
            // La página se fue (recarga, otra ventana): nadie escucha.
            break;
        }
        muestras += cuerpo.len() as u64;
        paquetes += 1;
        pico = cuerpo.iter().fold(pico, |p, m| p.max(m.abs()));
        if se_fue {
            println!("[entrada] el aparato se ha ido");
            break;
        }
        if ultima_cuenta.elapsed() >= Duration::from_secs(2) {
            ultima_cuenta = Instant::now();
            println!(
                "[entrada] {:.1} s: {} muestras en {} paquetes ({:.0} Hz), latencia de captura media {:.1} ms, perdidas {}, pico {:.4}",
                inicio.elapsed().as_secs_f64(),
                muestras,
                paquetes,
                muestras as f64 / inicio.elapsed().as_secs_f64(),
                suma_de_latencias / latencias.max(1) as f64,
                compartido.anillo.perdidas(),
                pico
            );
            pico = 0.0;
        }
    }
    drop(stream);
    println!(
        "[entrada] cerrada tras {:.1} s: {} muestras en {} paquetes, latencia de captura media {:.1} ms, perdidas {}",
        inicio.elapsed().as_secs_f64(),
        muestras,
        paquetes,
        suma_de_latencias / latencias.max(1) as f64,
        compartido.anillo.perdidas()
    );
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn el_paquete_lleva_su_cabecera_y_el_sonido_detras() {
        let bytes = paquete(TIPO_MUESTRAS, 13.5, 7, &[0.5, -1.0]);
        assert_eq!(bytes.len(), CABECERA + 8);
        assert_eq!(u32::from_le_bytes(bytes[0..4].try_into().unwrap()), 0);
        assert_eq!(f32::from_le_bytes(bytes[4..8].try_into().unwrap()), 13.5);
        assert_eq!(u32::from_le_bytes(bytes[8..12].try_into().unwrap()), 7);
        assert_eq!(f32::from_le_bytes(bytes[12..16].try_into().unwrap()), 0.5);
        assert_eq!(f32::from_le_bytes(bytes[16..20].try_into().unwrap()), -1.0);
    }

    #[test]
    fn la_frecuencia_dicha_vale_si_lo_medido_se_le_parece() {
        assert_eq!(frecuencia_de_verdad(48_000, None), 48_000);
        assert_eq!(frecuencia_de_verdad(48_000, Some(48_011.0)), 48_000);
        assert_eq!(frecuencia_de_verdad(44_100, Some(44_900.0)), 44_100);
    }

    #[test]
    fn si_no_se_parece_manda_lo_medido_redondeado() {
        // La M-Track: dice 44 100 y llegan 48 070.
        assert_eq!(frecuencia_de_verdad(44_100, Some(48_070.0)), 48_000);
        assert_eq!(frecuencia_de_verdad(48_000, Some(43_950.0)), 44_100);
        assert_eq!(frecuencia_de_verdad(48_000, Some(95_500.0)), 96_000);
    }

    #[test]
    fn las_perdidas_no_se_dan_la_vuelta() {
        let bytes = paquete(TIPO_PERDIDA, f32::NAN, u64::MAX, &[]);
        assert_eq!(u32::from_le_bytes(bytes[8..12].try_into().unwrap()), u32::MAX);
        assert!(f32::from_le_bytes(bytes[4..8].try_into().unwrap()).is_nan());
    }
}
