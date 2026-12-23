# ADR 0294 — Un bloque guarda la novena sobre la sexta o la séptima mayor

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0238](./0238-un-bloque-puede-llevar-sexta-o-novena-anadida.md)

## Contexto

Un bloque guardaba la sexta (`C6`) o la novena añadida (`Cadd9`), no las dos a la
vez, ni la novena sobre la séptima mayor. Son los dos acordes con los que
descansa una bossa en una guitarra —`C69` y `Cmaj9`— y entraban como `C6` y como
`C` a secas. El adr/0238 los dejó fuera por una razón: tienen cinco notas, y en
la guitarra se tocan casi siempre sin quinta, que pedía decidir qué nota se cae.
Eso ya lo decide quien digita: en un acorde de cuatro notas o más, la quinta
justa es la que sobra (`quintaQueSobra`, `core/instrument/voicings.ts`).

## Decisión

- **Dos especies más con nota añadida**: `seisNueve` (`C69`: do, re, mi, sol, la)
  y `major9` (`Cmaj9`: do, re, mi, sol, si).
- **Se escribe `C69`, sin barra.** En un cifrado la barra es la del bajo de una
  inversión (adr/0281), y quien lee `C6/9` buscaría un bajo. El buscador acepta
  `C6/9` y lo guarda como `C69`.
- **Cuentan como cuatríadas** (`esCuatriada`) y pesan como una séptima en el
  juez: con la sexta o la séptima debajo, la novena ya no es el color de pop que
  es sola.
- **Son tónica de bossa** (`TONICA_DE_BOSSA`), y el tercer arranque de bossa sale
  de un `G69` donde salía de un `G6`.
- **En el MusicXML**, `Cmaj9` es `major-ninth` y `C69`, `major-sixth` con la
  novena sumada en un `degree`.
- **La IA los lee por su nombre de especie**, como las demás (`I(seisNueve)`), y
  lo que escribe con `C69` o `Cmaj9` se comprueba como cualquier otro cifrado.

## Alternativas descartadas

- **Que un bloque lleve dos especies, sexta y novena.** Una lista paralela más
  que mantener alineada con los grados, para dos combinaciones con nombre propio.
- **Escribirlo `C6/9`.** Es como viene en muchos cancioneros, pero el MusicXML y
  el contrato de la IA parten el cifrado por la barra.
- **La novena menor (`Cm9`) y la de dominante (`C9`).** Siguen entrando como su
  tríada: nadie las ha pedido para ningún estilo del catálogo, y cada especie
  nueva es un nombre más que la IA tiene que leer.
- **Que el motor de Ideas las ponga por su cuenta al continuar una bossa.**
  Cambiaría lo que ya está medido con los corpus sin haberlo medido de nuevo; hoy
  las acepta como tónica y un arranque las trae.

## Consecuencias

- En la guitarra salen sin quinta cuando no cabe: `C69` como `x32230` y `Cmaj9`
  como `x30000`, que son formas de cancionero.
- **La IA no se había examinado con estas dos especies**: ve `I(seisNueve)` e
  `I(major9)` en la canción sin que el prompt las explique. Examinada después
  ([ADR 0305](./0305-la-especie-se-lee-tambien-como-en-un-cifrado.md)): las lee,
  y las escribe desde que el dominio lee la especie como en un cifrado.
- El micro no las oye: cinco notas exactas no salen de un croma, y una toma las
  escribe como su tríada.
- No se han oído en altavoces.
