//! La prueba sola, **solo con `CAOS_ESPIGA=1`**: abre `/afinar`, pulsa
//! «Escuchar la guitarra», apunta durante unos segundos lo que el afinador dice
//! que suena, lo escribe en la terminal y cierra la ventana. Sin la variable no
//! hace nada y la ventana es la normal.
//!
//! **No usa ningún comando**: la página no puede llamar a nada que no esté en la
//! capacidad, y la capacidad solo tiene los tres de la entrada. Lo que vio lo
//! escribe en el `#` de la dirección, y desde aquí se lee.
//!
//! Con `CAOS_ESPIGA_TONO=220` se suma un seno de esos hercios a lo que capta el
//! aparato (`captura.rs`): sirve para comprobar la cadena entera —aparato, canal,
//! worklet, analizadores, afinador— cuando nadie está tocando. Con
//! `?entrada=Nombre` en la dirección, la prueba elige antes esa entrada en el
//! mando de la barra.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use tauri::webview::{PageLoadEvent, PageLoadPayload};
use tauri::{App, AppHandle, Manager, Webview, Wry};

/// Lo que se inyecta en la página.
const PRUEBA: &str = include_str!("prueba.js");

/// Cuánto se deja vivir la ventana en modo prueba, pase lo que pase.
const TOPE: Duration = Duration::from_secs(90);

/// Dónde se prueba: el afinador, salvo que `CAOS_ESPIGA_URL` diga otra cosa.
fn pagina() -> String {
    std::env::var("CAOS_ESPIGA_URL")
        .ok()
        .filter(|u| !u.is_empty())
        .unwrap_or_else(|| "http://localhost:3000/afinar".into())
}

/// La prueba solo existe en las compilaciones de depuración. Una variable de
/// entorno sola no basta: con ella, un `.exe` de release navegaría a la dirección
/// que dijera `CAOS_ESPIGA_URL`, le inyectaría `prueba.js` y metería un tono falso
/// en lo que capta el micro. `cfg!(debug_assertions)` lo deja fuera del binario
/// que se reparte.
pub fn activa() -> bool {
    cfg!(debug_assertions) && std::env::var("CAOS_ESPIGA").is_ok_and(|v| v == "1")
}

/// El seno que se suma a lo capturado, en Hz, si la prueba lo pide con
/// `CAOS_ESPIGA_TONO`. Fuera de la prueba, nunca.
pub fn tono() -> Option<f32> {
    if !activa() {
        return None;
    }
    std::env::var("CAOS_ESPIGA_TONO")
        .ok()
        .and_then(|v| v.parse::<f32>().ok())
        .filter(|hz| *hz > 0.0)
}

/// Al arrancar: lleva la ventana a la página de la prueba y vigila el `#`.
pub fn preparar(app: &mut App<Wry>) -> Result<(), Box<dyn std::error::Error>> {
    if !activa() {
        return Ok(());
    }
    vigilar_la_direccion(app.handle().clone());
    if let Some(ventana) = app.get_webview_window("principal") {
        ventana.navigate(pagina().parse()?)?;
    }
    Ok(())
}

/// Al cargar la página de la prueba, una sola vez, se le inyecta.
pub fn al_cargar(inyectada: &Arc<AtomicBool>, webview: &Webview<Wry>, carga: &PageLoadPayload<'_>) {
    if !activa()
        || carga.event() != PageLoadEvent::Finished
        || carga.url().as_str() != pagina()
        || inyectada.swap(true, Ordering::SeqCst)
    {
        return;
    }
    println!("[espiga] página cargada: {}", carga.url());
    if let Err(e) = webview.eval(PRUEBA) {
        eprintln!("[espiga] no se pudo inyectar la prueba: {e}");
    }
}

fn vigilar_la_direccion(app: AppHandle<Wry>) {
    std::thread::spawn(move || {
        let inicio = Instant::now();
        loop {
            std::thread::sleep(Duration::from_millis(500));
            if let Some(ventana) = app.get_webview_window("principal") {
                if let Ok(url) = ventana.url() {
                    if let Some(f) = url.fragment().filter(|f| f.starts_with("espiga:")) {
                        let texto = percent_decode(&f["espiga:".len()..]);
                        println!("[espiga] informe de la página: {texto}");
                        // Que el hilo de la entrada cierre y cuente antes de salir.
                        std::thread::sleep(Duration::from_millis(300));
                        app.exit(0);
                        return;
                    }
                }
            }
            if inicio.elapsed() > TOPE {
                println!("[espiga] se acabó el tiempo sin informe");
                app.exit(3);
                return;
            }
        }
    });
}

/// `%XX` a bytes, sin traer una dependencia para la prueba.
fn percent_decode(texto: &str) -> String {
    let bytes = texto.as_bytes();
    let mut salida = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(b) = u8::from_str_radix(&texto[i + 1..i + 3], 16) {
                salida.push(b);
                i += 3;
                continue;
            }
        }
        salida.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&salida).into_owned()
}

#[cfg(test)]
mod pruebas {
    #[test]
    fn descifra_la_direccion() {
        assert_eq!(super::percent_decode("La%203%20%C2%B7%20ok%"), "La 3 · ok%");
    }
}
