# ADR 0129 — La menor armónica se toca en el Elemental, y por eso es gratis

Fecha: 2026-10-15 · Estado: aceptada · Completa:
[ADR 0128](./0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md)

## Contexto

`p6-armonica` («La escala menor armónica, la de la sensible») vivía en 1.º del
Profesional, aunque su teoría —las tres escalas menores— se explica en 3.º del
Elemental. Se tocaba dos grados después de entenderse. Con la regla de
[ADR 0128](./0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md), la
escala se toca junto a su teoría.

Y el plan de cada unidad **sale del grado en el que está hoy**
(`core/billing/access.ts`, `isUnitIncluded`): el Elemental es gratis, el
Profesional es de pago ([ADR 0006](./0006-planes-y-puerto-de-facturacion.md) y
`docs/CUENTAS-Y-PLANES.md`). Mover la unidad al Elemental la mueve al plan gratis.
Es la primera unidad que cambia de grado desde que existe el plan; antes los
cambios de sitio eran dentro del mismo.

## Decisión

**`p6-armonica` pasa a 3.º del Elemental, detrás de `e2-menor`, y es gratis.** El
id no cambia: el avance de quien la hizo se conserva.

## Consecuencias

- Quien no paga puede tocar la menor armónica. Es una escala que ya se explicaba
  gratis; lo que se cobra del Profesional es el camino de Armonía, no cada escala.
- Quien pagó, la hizo y volvió a gratis ve la unidad como hecha y puede volver a
  entrar. Antes no podía, y el candado del plan pesaba más que la marca de hecha
  (`unitAccess`).
- `access.test.ts` lo fija: `isUnitIncluded('gratis', 'p6-armonica')` es verdadero, y
  una unidad nueva del Profesional como `e4-compuestos` sigue siendo de pago.
- El id conserva el prefijo `p6-` aunque ya no esté en 6.º: no se renombra,
  porque lo guarda el navegador y la cuenta de cada persona.

## Alternativas descartadas

- **Dejarla en el Profesional y explicar la teoría allí.** Lo cumple todo salvo el
  Elemental: las tres menores se enseñan juntas y la lección de la armónica está
  en esa unidad; separar la teoría de una de las tres era el desorden que se
  corregía.
- **Moverla al Elemental pero cobrarla.** `isUnitIncluded` decide por el grado, y
  una excepción por unidad es una segunda fuente de verdad sobre qué da cada plan.
- **Renombrar el id a `e3-armonica`.** Pierde el avance guardado de quien ya la
  tocó, y el temario no puede perder nada sin decirlo (`RETIRADAS`).
