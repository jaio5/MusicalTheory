# ADR 0287 — Un acorde oído que era una nota se cambia por ella

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0191](./0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md),
[ADR 0206](./0206-una-nota-sola-no-es-un-acorde.md)

## Contexto

Una toma se escribe entera como acordes o como punteo (adr/0228), y partirla sola
se midió y se descartó (adr/0232). Leída como acordes, una nota suelta entre dos
sale como un acorde más —con las plantillas, como su quinta: `C5`—. Corregirlo
pedía quitar el bloque, con lo que todo lo de después se corría de compás, y
escribir la nota a mano en la partitura.

## Decisión

**Un acorde oído lleva en «Lo elegido» el botón «Era una nota suelta»**
(`blockAsNote` en `arrangement.ts`, `LoElegido.tsx`). Al pulsarlo:

- el bloque se va y **en su sitio queda una nota del punteo con su fundamental**,
  que empieza donde empezaba y dura lo que duraba, en la figura más cercana y
  sin pasar de la redonda;
- **su tiempo pasa al acorde de antes**, que es el que seguía sonando debajo —al
  siguiente si era el primero—, así que lo de después no se mueve;
- es un solo cambio: «Deshacer» devuelve el acorde y quita la nota.

La nota va en la octava central: de un acorde no se sabe en cuál sonó. Solo se
ofrece en lo oído; en un acorde escrito a mano nadie ha confundido nada.

## Alternativas descartadas

- **Dejar el hueco sin acorde.** Los bloques de una parte van seguidos y no hay
  silencio de acorde en el modelo; el hueco sería correr lo de después.
- **Que lo decida la toma sola.** Es lo que el adr/0232 midió y descartó: partir
  una toma entre rasgueo y punteo falla más de lo que acierta.
- **Ofrecerlo en todos los acordes.** Un mando más en cada bloque para un fallo
  que solo tiene la toma.
- **Elegir la octava mirando las notas vecinas.** Sin punteo alrededor no hay
  vecinas, y con una regla a medias la nota caería unas veces arriba y otras
  abajo sin que se sepa por qué.

## Consecuencias

- **Al revés no está**: cambiar una nota por un acorde pide partir el bloque que
  suena debajo y decidir qué grado es, y queda sin hacer.
- Con el punteo lleno no hace nada, para no borrar el acorde sin escribir la nota.
- Si el vecino ya dura dieciséis pulsos, se queda en su tope y lo de después se
  adelanta.
- Comprobado en Chromium con una toma grabada por el micro falso: un `Am` oído
  pasa a un La de cuatro pulsos, el `G` de antes crece a seis y deshacer lo
  devuelve. No se ha probado con una guitarra.
