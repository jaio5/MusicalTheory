// Los comandos propios se declaran en el manifiesto de la aplicación para que
// cada uno tenga su permiso (`allow-abrir-entrada`, ...) y la capacidad remota
// los pueda nombrar uno a uno. Sin manifiesto, una página remota no tiene a qué
// agarrarse; con él, solo a estos tres.
fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "entradas_nativas",
            "abrir_entrada",
            "cerrar_entrada",
        ]),
    ))
    .expect("no se pudo preparar la compilación de Tauri");
}
