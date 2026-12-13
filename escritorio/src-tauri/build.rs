// Lo que se decide al compilar: a qué dirección abre la ventana y a qué origen
// deja llamar a los comandos. Las dos salen de aquí y son la misma, para que no
// puedan separarse (escritorio/LEEME.md, «La dirección»).
//
// - En depuración, `http://localhost:3000`: la web de `pnpm dev`.
// - En release, la de `CAOS_URL`, que tiene que ser `https` y no local. Sin ella
//   la compilación se para: un `.exe` que abre `localhost` en el ordenador de
//   otra persona le enseña una página en blanco, o la de quien tenga ese puerto.
//
// La capacidad remota se escribe en `OUT_DIR` y no en `capabilities/`: un
// fichero en el árbol se quedaría con el origen de la última compilación.
//
// Los comandos propios se declaran en el manifiesto de la aplicación para que
// cada uno tenga su permiso (`allow-abrir-entrada`, ...) y la capacidad los pueda
// nombrar uno a uno. Sin manifiesto, una página remota no tiene a qué agarrarse;
// con él, solo a estos tres.

use std::env;
use std::fs;
use std::path::PathBuf;

/// La web de `pnpm dev`, que Windows ve en su `localhost`.
const EN_CASA: &str = "http://localhost:3000";

fn main() {
    println!("cargo:rerun-if-env-changed=CAOS_URL");
    let origen = origen();
    println!("cargo:rustc-env=CAOS_ORIGEN={origen}");
    let capacidad = escribir_la_capacidad(&origen);

    tauri_build::try_build(
        tauri_build::Attributes::new()
            .capabilities_path_pattern(capacidad)
            .app_manifest(tauri_build::AppManifest::new().commands(&[
                "entradas_nativas",
                "abrir_entrada",
                "cerrar_entrada",
            ])),
    )
    .expect("no se pudo preparar la compilación de Tauri");
}

/// El origen que abre la ventana. `PROFILE` es `release` también con `tauri build`.
fn origen() -> String {
    if env::var("PROFILE").as_deref() != Ok("release") {
        return EN_CASA.into();
    }
    let url = env::var("CAOS_URL").unwrap_or_default();
    if url.is_empty() {
        panic!(
            "\n\nFalta CAOS_URL: una compilación release abre la dirección publicada de la web, \
             y se fija al compilar.\n  Ejemplo (cmd.exe): set CAOS_URL=https://ejemplo.invalid&& \
             cargo build --release\n  Sin ella, el programa abriría localhost:3000 en el ordenador \
             de otra persona.\n"
        );
    }
    match origen_publicado(&url) {
        Ok(origen) => origen,
        Err(motivo) => panic!("\n\nCAOS_URL={url:?} no vale: {motivo}.\n"),
    }
}

/// `https://anfitrion[:puerto]`, sin ruta ni nada detrás, y no local. Se compara
/// tal cual con el origen de la página, así que se deja en minúsculas.
fn origen_publicado(url: &str) -> Result<String, String> {
    let resto = url
        .strip_prefix("https://")
        .ok_or("tiene que empezar por https://")?;
    let anfitrion = resto
        .strip_suffix('/')
        .unwrap_or(resto)
        .to_ascii_lowercase();
    if anfitrion.is_empty() {
        return Err("le falta el nombre".into());
    }
    let (nombre, puerto) = match anfitrion.split_once(':') {
        Some((n, p)) => (n, Some(p)),
        None => (anfitrion.as_str(), None),
    };
    let nombre_valido = !nombre.is_empty()
        && nombre
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-');
    if !nombre_valido {
        return Err("tiene que ser solo el origen, sin ruta, `?`, `#` ni usuario".into());
    }
    if puerto.is_some_and(|p| p.is_empty() || !p.chars().all(|c| c.is_ascii_digit())) {
        return Err("el puerto no es un número".into());
    }
    if nombre == "localhost" || nombre.ends_with(".localhost") || nombre.starts_with("127.") {
        return Err("es una dirección local, y en release se abre la publicada".into());
    }
    Ok(format!("https://{anfitrion}"))
}

/// Escribe la única capacidad en `OUT_DIR` y devuelve dónde, para `tauri-build`.
fn escribir_la_capacidad(origen: &str) -> &'static str {
    let capacidad = format!(
        r#"{{
  "identifier": "entrada-nativa",
  "description": "Lo único que la web de {origen} puede pedir al programa: listar, abrir y cerrar la entrada de audio.",
  "windows": ["principal"],
  "remote": {{ "urls": ["{origen}/*"] }},
  "permissions": ["allow-entradas-nativas", "allow-abrir-entrada", "allow-cerrar-entrada"]
}}
"#
    );
    let ruta =
        PathBuf::from(env::var("OUT_DIR").expect("cargo da OUT_DIR")).join("entrada-nativa.json");
    fs::write(&ruta, capacidad).expect("no se pudo escribir la capacidad");
    // El patrón es un glob: en Windows, con barras normales.
    let patron = ruta.to_string_lossy().replace('\\', "/");
    Box::leak(patron.into_boxed_str())
}
