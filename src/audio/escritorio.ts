/**
 * Si la página corre dentro de la ventana de escritorio (`escritorio/`, adr/0157).
 *
 * Aquí y no en `state/` porque lo de Tauri **solo se pregunta desde `audio/`**
 * (lo vigila ESLint): lo único nativo que tiene la ventana es la captura del
 * sonido, y quien quiera saber si está en ella lo pregunta aquí.
 *
 * **Sin importar `@tauri-apps/api`**, mirando la misma marca que mira su
 * `isTauri`. Este fichero lo carga la barra de todas las rutas, y con el import
 * el empaquetador dejaba `Channel` e `invoke` en el trozo común: cada visitante
 * de la web se bajaba el IPC de Tauri sin usarlo. El paquete solo lo importa
 * `native-audio-input.ts`, que va en diferido.
 */
export function enEscritorio(): boolean {
  return Boolean((globalThis as { isTauri?: unknown }).isTauri);
}
