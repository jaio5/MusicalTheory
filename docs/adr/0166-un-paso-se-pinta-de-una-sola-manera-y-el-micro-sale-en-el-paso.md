# ADR 0166 — Un paso se pinta de una sola manera, y el micro sale en el paso

Fecha: 2026-10-30 · Estado: aceptada · Completa:
[ADR 0161](./0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md) · Matiza:
[ADR 0147](./0147-el-tema-sigue-al-sistema-y-la-barra-se-queda-con-lo-suyo.md) (cuándo
sale el micro en una unidad) y
[ADR 0123](./0123-la-unidad-se-retoma-por-donde-iba.md) (qué se guarda para retomar)

## Contexto

El ADR 0161 parte cada unidad en tres lecciones de pasos de diez tipos, y deja a las
pantallas el cómo pintarlos. La pantalla de la unidad era otra cosa —presentación,
teoría y prueba, con `TheoryUnit`, `EarUnit`, `LearnPanel` y `Question`—, y el
repaso y la práctica del día empezaron a pintar sus propios pasos, solo de cinco
tipos. Quedaban por decidir cuatro cosas que el 0161 no dice: quién pinta un paso,
cuándo sale el micro en la barra, cómo se marca en el mástil y cómo se canta sin
que el altavoz conteste por uno, y qué se guarda para retomar.

## Decisión

- **Un paso se pinta de una sola manera**: `features/learn/pasos/PasoDeLeccion`,
  que despacha cada tipo a su pieza (las de `ui/ejercicios` y, para lo que no tiene
  pieza en `ui/`, `MarcarEnElMastil`, `TocarUnTramo` y `CantarLaNota`). Lo usan la
  lección (`Leccion`) y las sesiones del repaso y la práctica (`SesionDePasos`), que
  así preguntan los diez tipos. Lo que es de pantalla y no de dominio —el título del
  paso, si hay algo que comprobar, cómo se escribe la buena, el título del acierto—
  está en `pasos/respuesta.ts`, sin montar nada. **El final también es uno**:
  `LeccionHecha`, que usan el final de la lección, el de la unidad y el de la
  práctica.
- **El micro sale en la barra en el paso que escucha**, y en ninguno más: tocar y
  cantar lo dicen al pintarse (`usePasoQueEscucha`, `state/micro-de-la-unidad.ts`).
  La barra ya no mira si la unidad «se toca»: una unidad de tocar empieza ordenando
  notas, y una de teoría acaba cantando un intervalo. `unidades-que-se-tocan.ts` se
  retira.
- **Marcar en el mástil es la primera posición**, del aire al cuarto traste: ahí
  están las doce notas al menos una vez, y caben seis cuerdas por cinco casillas de
  44 px en un teléfono de 390. Las casillas no dicen su nota, ni a la vista ni al
  lector de pantalla, porque es la respuesta; se comprueban las notas marcadas, no
  las casillas.
- **Cantar se mide sin la octava** —una voz grave canta el Do una octava por debajo
  y vale— y **el micro no cuenta mientras suena la referencia** y un cuarto de
  segundo después: el altavoz daría por cantada la nota que suena, y cantar la misma
  nota es uno de los ejercicios.
- **Fallar al tocar apunta la nota en la que se estaba**, y lo que costó en un tramo
  que salió entra en la cola con su posición, como el 0161 pide para tocar.
- **Retomar guarda tres cosas, todas números**: la lección, cuántos pasos de la lista
  se pasaron en la primera vuelta y las posiciones de lo fallado que tiene que
  volver. Va con otra clave que la unidad por momentos de antes, cuyo número de
  momento no era una lección.
- **En la lección el profesor no flota**: el muñeco se sienta en la hoja de respuesta
  y «¿Te lo explico?» trae al profesor debajo del paso; «¿Lo dejas?» se abre debajo de
  la barra. Ninguno es un `popover`: la lección no se desplaza por debajo (adr/0065).
- **Las tres lecciones se ven como tres muescas** junto al nombre de la unidad: las
  hechas y la que toca se pulsan para ir a ellas, y la que no toca no es un botón.

## Alternativas descartadas

- **Que el repaso siguiera con su propio pintor de pasos.** Dos maneras de pintar un
  paso acaban corrigiendo distinto, y el repaso quitaba al empezar todo lo que no
  fuera de sus cinco tipos: lo construido en la lección no se repasaba.
- **Que la barra siguiera mirando la unidad.** Ofrecía el micro mientras se ordenaban
  fichas, y no lo ofrecía al cantar en una unidad de teoría.
- **El mástil entero de doce trastes.** Son 600 px de casillas en una pantalla de
  390: o se desplaza de lado, o las dianas bajan de 44 px.
- **Guardar los ids de los pasos para retomar.** Los ids dicen el tipo y el origen, y
  cambiar de tonalidad no los cambia, pero son texto y crecen con la lección; las
  posiciones bastan y son lo que ya guardaba el 0123.

## Consecuencias

- Se retiran `TheoryUnit`, `EarUnit`, `LearnPanel`, `UnidadPorMomentos`,
  `PresentacionDeUnidad`, `Question`, `PlayNote` y `UnitDone`, con sus pruebas, y de
  `exercise.ts` lo que solo ellos usaban.
- Saltar lo de la guitarra o lo de oír deja la lección «a medias»: no se celebra ni
  se apunta, y se ofrece repetirla (0161).
