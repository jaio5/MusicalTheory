# ADR 0138 — El lienzo es de quien mira

Fecha: 2026-10-15 · Estado: aceptada · Corrige a [ADR 0081](./0081-el-lienzo-se-guarda-solo-en-el-navegador.md)
en lo de «por navegador y no por persona»

## Contexto

El lienzo se guarda en IndexedDB, y era uno solo para todo el que se sentara delante:
quien cerraba sesión dejaba su canción a la vista de quien entrara después.
`PARA-PUBLICAR.md` lo tenía como pendiente. Al abrir al público, un navegador
compartido es un caso corriente.

## Decisión

- **Un lienzo por quien mira.** `state/session-storage.ts` guarda cada uno bajo una
  clave (`LosLienzos`, `claveDelLienzo`): `'actual'` sin cuenta —la de siempre, así
  que nada se pierde— y `cuenta:<SHA-256 con sal del correo>` con cuenta.
- **Sin `crypto.subtle` no se guarda** el de una cuenta: guardarlo con el correo en
  claro sería peor que no guardarlo.
- **`state/dueno-del-lienzo.ts`** es un módulo diminuto aparte: la cuenta escribe
  quién mira y el almacén del montaje escucha. Si la cuenta importara el almacén,
  todas las pantallas cargarían el montaje.
- **`state/arrangement-store.ts`** lleva la clave en el `BroadcastChannel` y
  `guardarElLienzoDeQuienMira`. Al entrar en una cuenta que no tiene lienzo, el de
  sin cuenta se va con ella y se borra del de sin cuenta.
- **Borrar la cuenta borra lo local**: `olvidarCuenta` borra su lienzo.
- **Siguen por navegador**: las sesiones de práctica, el avance sin cuenta y la
  tonalidad.

## Consecuencias

- Un navegador compartido ya no enseña la canción de una cuenta a otra persona.
- **Se acepta**: el lienzo de sin cuenta sigue compartido (es de quien no ha entrado);
  la huella sin secreto permite **comprobar** si un correo conocido tiene lienzo en
  ese navegador; y otra pestaña no se entera de un cambio de cuenta hasta recargar.
- Quien cambia de aparato sigue sin ver su lienzo: las canciones de la cuenta
  (plan Básico) son la forma de llevarlo.

## Alternativas descartadas

1. **Borrar el lienzo al cerrar sesión.** Pierde la canción de las cuentas gratis,
   que no tienen dónde guardarla, y no cubre una sesión que caduca sola.
2. **El correo en claro como clave.** Cualquiera con las herramientas del navegador
   lee quién ha usado ese equipo.
3. **Un HMAC con un secreto del servidor.** Quitaba el comprobar un correo conocido,
   pero tocaba `core/billing` y pedía una petición para cada clave.
4. **Guardar sin hash donde no haya `crypto.subtle`** (fuera de https). Habría
   escrito el correo exactamente donde menos conviene.
5. **Pasar el lienzo al salir** a un sitio común. Es el borrado de la primera con
   más piezas.
