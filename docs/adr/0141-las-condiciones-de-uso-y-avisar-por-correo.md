# ADR 0141 — Las condiciones de uso y el aviso de fallos por `mailto`

Fecha: 2026-10-15 · Estado: aceptada · Completa a [ADR 0111](./0111-la-edad-se-declara-y-el-titular-se-configura.md)

## Contexto

La beta pública tenía aviso legal y privacidad pero no decía qué se ofrece ni qué no
se promete, y no había forma de contar un fallo.

## Decisión

- **`/condiciones`** (`app/(marco)/condiciones`) con los datos del titular que ya
  lee el aviso legal (`TITULAR_*`). Está escrita **para no quitar nada que la ley
  dé**: avisos honestos —es una beta, puede perder datos, la IA se equivoca— y no
  renuncias. Las cláusulas de exclusión total, de cambio a voluntad y de fuero lejano
  son nulas para un consumidor.
- **«Avisar de un fallo» es un `mailto:`** (`app/AvisarDeUnFallo.tsx`,
  `enlaceParaAvisarDeUnFallo` en `server/titular.ts`) al `TITULAR_CORREO`, con el
  asunto y las preguntas escritos y la petición de no mandar audio. Sin ese correo no
  se pinta. Está en el pie de la portada y en las condiciones.

## Consecuencias

- Nada que guardar: el aviso no es un tratamiento más. Lo lee quien tiene la bandeja.
- Los textos no son de abogado; hay que hacerlos leer (`PARA-PUBLICAR.md`).

## Alternativas descartadas

1. **Un formulario de avisos.** Guardaba lo escrito: otra tabla, un plazo y un
   encargado más en el registro de tratamientos.
2. **Condiciones con exclusión de responsabilidad completa.** Nulas con consumidores.
