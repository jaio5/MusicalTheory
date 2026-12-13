# ADR 0137 — El correo se confirma antes de la IA

Fecha: 2026-10-15 · Estado: aceptada · Cumple lo decidido el 26 de septiembre de
2026 en `PARA-PUBLICAR.md` («se verifica antes de la IA»)

## Contexto

Registrarse no confirmaba nada. El plan gratis da quince peticiones de IA, así que
una dirección inventada eran quince llamadas al modelo pagadas, y el registro admite
cinco por minuto. El techo de gasto de lo gratis
([ADR 0114](./0114-el-gasto-de-la-ia-tiene-techo-y-la-cuenta-se-cierra-en-orden.md))
acota la suma, pero la cuenta obligatoria de la que hablaba el
[ADR 0015](./0015-un-solo-canal-de-texto-libre.md) no era una barrera. La
aplicación funciona sin cuenta a propósito; lo único que cuesta dinero por llamada
es la IA.

## Decisión

- **Sin correo confirmado no hay IA; todo lo demás funciona.** `responderConModelo`
  mira el correo justo después de la sesión y antes de leer el cuerpo
  (`exigirCorreoConfirmado`, `server/ai-gate.ts`).
- **El vale vive en `password_resets` con una columna `para`** (`contrasena` o
  `correo`), migración `drizzle/0008`. `server/vales.ts` (`emitirVale`,
  `gastarVale`) es lo común: azar, huella, un solo uso, uno vivo por cuenta y por
  uso, gastado en una sola sentencia. **`para` se filtra al gastar**: un vale de
  confirmar no pone una contraseña nueva.
- **Una fecha, no un booleano**: `users.correo_verificado_en`. Dice cuándo, y
  `coalesce` evita moverla si un segundo enlace llega después.
- **El estado de la cuenta tiene tres valores**: `confirmado`, `por-confirmar` y
  `sin-envio` (la copia no manda correo y no puede confirmarse).
- **Dos respuestas según haya correo.** Con proveedor, 403 `email_unverified` con el
  botón de reenviar. Sin proveedor, 503 `model_unavailable` con la frase de que esta
  copia no manda correo: pedir otro enlace no arreglaría nada.
- **Las cuentas que ya existían quedan sin confirmar.** Recuperar la contraseña
  también confirma: llegar a ese enlace prueba que el buzón es de quien lo abre.
- **`server/verificar-correo.ts` y `app/api/cuenta/verificar/route.ts`.** `POST`
  reenvía a quien ha entrado (tres por hora y **cuenta**); `PUT` gasta el vale
  (diez por minuto y dirección). El vale dura un día: protege menos que el de la
  contraseña, que dura una hora.
- **Confirmar es un botón en `/verificar`, no un efecto de cargar la página**
  (`ConfirmarCorreoForm`, `use-quitar-el-vale.ts` retira el vale de la dirección).
  El enlace funciona sin haber entrado: se abre donde esté el buzón.
- **Reenviar va en `after`**, cuando la respuesta ya salió, y nunca lanza.
- **El aviso sale tras registrarse (`RegisterScreen`) y en `/cuenta`**
  (`ConfirmaTuCorreo`, `ui/MandarOtraVez`).
- **En desarrollo, `NoMailer` escribe el enlace en la consola.**
- **El correo lleva la dirección y el enlace, y nada más.**

## Consecuencias

- Fabricar cuentas con direcciones ajenas o inventadas ya no gasta IA. El techo de
  gasto sigue siendo la segunda red.
- **Mandar correos pasa a ser requisito de la IA**, y el envío no está probado contra
  un proveedor de verdad (`PARA-PUBLICAR.md`). Sin `MAIL_*` la beta no ofrece IA.
- Quien se registra con el correo de otro puede hacer que le lleguen hasta tres
  mensajes por hora: por eso el tope es por cuenta.
- Las cuentas anteriores a la migración tienen que confirmar para volver a la IA.
- Una cuenta nueva sin confirmar sigue pudiendo usar todo lo demás.

## Alternativas descartadas

1. **Una tabla nueva para los vales de correo.** Duplicaba azar, huella, caducidad y
   la carrera del gasto; con `para` se arregla una vez para los dos.
2. **Un token firmado sin tabla.** No se puede gastar una sola vez sin estado, y un
   enlace repetido volvería a valer.
3. **Renombrar `password_resets`.** Rompía una migración aplicada para cambiar un
   nombre; el comentario de `vales.ts` dice lo que es.
4. **Un booleano.** Perdía cuándo, y `coalesce` no tendría qué proteger.
5. **Dar por confirmadas las cuentas existentes.** Eran justo las que se habían
   fabricado sin comprobar nada.
6. **Confirmar solo en desarrollo, sin correo.** Dejaba sin probar en local lo que
   no se prueba en ningún otro sitio; el enlace en la consola sí se usa.
7. **403 siempre.** Con una copia que no manda correo mandaba a pedir un enlace que
   no llega.
8. **Confirmar al cargar la página.** Los previsualizadores de enlaces de los
   clientes de correo abren la dirección y gastan el vale antes que su dueño.
9. **El tope de reenvío por dirección.** Cambiar de dirección esquivaba el tope.
