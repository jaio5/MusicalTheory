# ADR 0179 — El desistimiento es el de un servicio, y se paga lo usado

Fecha: 2026-11-17 · Estado: aceptada, **provisional hasta la revisión de un abogado**
y **sin ejecutar contra Stripe** · Completa:
[ADR 0178](./0178-cancelar-sigue-hasta-el-final-y-borrar-la-cuenta-devuelve-lo-no-usado.md)

## Contexto

Quien contrata a distancia tiene catorce días naturales para desistir sin dar motivo
(TRLGDCU arts. 102.1 y 104); si no se le informa, el plazo se alarga doce meses (art.
105.1). La aplicación no tenía nada: ni información, ni consentimiento para empezar,
ni formulario, ni forma de desistir. `docs/LEGAL-PARA-REVISAR.md` (punto 1.3) dejaba
cuatro opciones: tratarlo como **servicio** (art. 103.a, con prorrateo), como
**contenido digital con renuncia** (art. 103.m), **devolverlo todo**, o **dejarlo en
manos de Link**.

## Decisión

Decidida por el titular el 17 de noviembre de 2026, **provisional hasta que la revise
un abogado** (preguntas 3, 4 y 5 de `LEGAL-PARA-REVISAR.md`). **Opción A: servicio,
con prorrateo.**

- **Antes de pagar, la solicitud expresa de que el plan empiece ya** (art. 98.8): una
  pregunta en la ventana de pago, «¿Quieres que el plan empiece ya?», sin respuesta
  puesta, que dice lo que implica —si desistes, pagas los días que lo hayas tenido—.
  Se guarda con la fecha en el pedido (`contratos.empezar_ya_en`,
  [adr/0181](./0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md)).
  **Sin ella no se paga**: el servidor rechaza el pedido.
- **El plazo cuenta desde el alta**, que es cuando se confirma el pago
  (`contratos.contratado_en`, escrito por el webhook), y son catorce veces
  veinticuatro horas (`finDelDesistimiento`).
- **Un botón para desistir** en «Cuenta» mientras dura el plazo («Desistir del
  contrato», con un segundo paso que dice que el plan termina ya y no tiene vuelta
  atrás). Es la «función de desistimiento» de la Directiva (UE) 2023/2673, que no
  consta traspuesta en España (punto 1.3), puesta igual.
- **Al desistir**: se marca el contrato (una sentencia, para que dos pulsaciones no
  devuelvan dos veces), se devuelve el precio menos la parte proporcional de los días
  tenidos (art. 108.4) con la misma cuenta que al borrar la cuenta (adr/0178), se
  corta la suscripción y se baja el plan. Si devolver o cortar fallan, se desmarca.
- **La información** —plazo, procedimiento, prorrateo, reembolso en catorce días por el
  mismo medio— y **el modelo de formulario** del anexo I.B están en `/contratacion` y
  en el correo de confirmación.

## Alternativas descartadas

**B. Contenido digital con renuncia (art. 103.m).** Si la calificación no fuera la
buena, la renuncia no valdría y, sin las tres condiciones, el consumidor no pagaría
nada (art. 108.5.b). Una suscripción con IA, cuenta y avance se parece más a un
servicio, y la Directiva 2019/2161 apunta a la letra a (sin comprobar).

**C. Devolverlo todo en los catorce días.** Da más de lo que pide la ley y abre la
puerta a pagar, gastar el cupo de IA y desistir.

**D. Remitir a Link.** Si la obligación es del titular (pregunta 1), remitir no basta.

**Ofrecer contratar sin pedir que empiece ya** —el plan empezaría a los catorce días—.
Es lo que dice la ley si no se pide, y nadie paga un plan para usarlo dentro de dos
semanas. **Que pedirlo sea condición para pagar es una pregunta para el abogado** (se
añade a la 4).

**Prorratear por uso** (preguntas a la IA) en vez de por días. La ley habla de
«proporción a lo prestado»; por días es comprobable sin discutir qué vale una
pregunta. Pregunta 4.

## Consecuencias

- La tabla `contratos` (migración 0011) guarda el alta y el desistimiento.
- El desistimiento se ve en «Descargar mis datos» y en el registro del servidor
  (identificadores y el importe devuelto).
- **Nada de esto se ha ejecutado contra Stripe** ([PARA-PUBLICAR.md](../PARA-PUBLICAR.md)).
