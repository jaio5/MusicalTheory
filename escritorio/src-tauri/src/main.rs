// La envoltura de escritorio de Caos ordenado: la ventana carga la web y el
// programa solo añade la captura nativa del sonido, con `cpal` sobre WASAPI. La
// decisión, con sus descartadas, en `docs/adr/0157`; el procedimiento para
// compilar, en `../LEEME.md`.
//
// Lo que la página puede pedir son tres comandos (`captura.rs`) y nada más (la
// capacidad que escribe `build.rs`). Con `CAOS_ESPIGA=1` la ventana se prueba
// sola en el afinador y se cierra (`espiga.rs`).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod anillo;
mod captura;
mod espiga;

use std::sync::atomic::AtomicBool;
use std::sync::Arc;

fn main() {
    let inyectada = Arc::new(AtomicBool::new(false));
    tauri::Builder::default()
        .manage(captura::Captura::default())
        .invoke_handler(tauri::generate_handler![
            captura::entradas_nativas,
            captura::abrir_entrada,
            captura::cerrar_entrada
        ])
        .on_page_load(move |webview, carga| espiga::al_cargar(&inyectada, webview, carga))
        .setup(|app| {
            abrir_la_ventana(app)?;
            espiga::preparar(app)
        })
        .run(tauri::generate_context!())
        .expect("no se pudo arrancar la ventana");
}

/// La dirección que abre la ventana, fijada al compilar: `localhost:3000` en
/// depuración y `CAOS_URL` en release (`build.rs`). La capacidad remota admite
/// ese mismo origen y ningún otro.
pub const ORIGEN: &str = env!("CAOS_ORIGEN");

/// La ventana `principal` está en `tauri.conf.json` con `create: false`: el
/// fichero da el tamaño y el título, y aquí se le pone la dirección.
fn abrir_la_ventana(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let mut ventana = app
        .config()
        .app
        .windows
        .iter()
        .find(|v| v.label == "principal")
        .cloned()
        .ok_or("falta la ventana `principal` en tauri.conf.json")?;
    ventana.url = tauri::WebviewUrl::External(ORIGEN.parse()?);
    tauri::WebviewWindowBuilder::from_config(app.handle(), &ventana)?.build()?;
    Ok(())
}
