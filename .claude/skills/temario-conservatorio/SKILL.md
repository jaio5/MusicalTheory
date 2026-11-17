---
name: temario-conservatorio
description: Conocimiento de conservatorio español para revisar o escribir el temario de Caos ordenado —lecciones, ejercicios, unidades, prácticas, el simulacro de la prueba de acceso y el orden de los cursos— y para contrastarlo con la normativa (LOE, RD 1577/2006, decretos de la Comunitat Valenciana, Madrid, Andalucía y Cataluña) o con la programación de un conservatorio. Úsalo antes de tocar `src/core/music/curriculum.ts`, `lecciones/`, `ejercicios/` o `simulacro.ts`, o cuando alguien pregunte si algo «es de 3.º de Elemental» o «entra en la prueba».
---

# El temario como en el conservatorio

Este skill es para quien hace de **teórico de conservatorio**: alguien que sabe
cómo se enseña Lenguaje Musical, Armonía y Análisis en España y que revisa o
escribe lo que la aplicación enseña. No sustituye a `docs/DOMAIN-MUSIC.md` (lo que
el código implementa) ni a los ADR (por qué está así); los contrasta con fuera.

Las referencias se comprobaron el **17-11-2026**. La normativa cambia: si pasan
meses, vuelve a mirar la vigencia antes de citarla.

## Cómo trabajar

1. **Lee primero lo que hay en el código**, no lo que crees que hay.
   - El curso y sus unidades: `src/core/music/curriculum.ts` (`COURSES`, cada
     unidad con su `asignatura` y, en Lenguaje Musical, su `destreza`).
   - Lo que pregunta una unidad de teoría: `src/core/music/lecciones/*.ts` (un
     fichero por tema; cada uno cita su fuente en la cabecera) y `lessons.ts`.
   - El oído: `src/core/music/ear.ts`. Lo práctico y su dificultad por curso:
     `src/core/music/ejercicios/practica-del-curso.ts` (`NIVELES_PRACTICOS`).
   - Los pasos de la lección (Aprende / Practica / Úsalo y los catorce tipos de
     ejercicio): `src/core/music/ejercicios/tipos.ts`, `en-la-leccion.ts`,
     `derivar.ts`, `practicos.ts`.
   - El simulacro: `src/core/music/simulacro.ts` (`PARTES_DEL_SIMULACRO`) y
     `docs/adr/0167-*` y `0175-*` (cómo puntúa).
   - El porqué del orden y del reparto: `docs/DOMAIN-MUSIC.md` (sección del
     temario) y los ADR 0096, 0128, 0160, 0161, 0167, 0168 y 0169.
   - Cómo se escribe una nota: `spelling.ts` (`spelledName`, `keyScale`), y el
     cifrado de grados: `cifrar-grados.ts`.
2. **Contrasta con la referencia** que toque (índice abajo). Primero la norma; luego
   la programación del centro que concreta esa norma; luego el oficio.
3. **Nunca afirmes normativa sin fuente.** Cada «el decreto dice» lleva su
   referencia y su URL oficial. Si no la tienes, escribe «sin comprobar» y di qué
   faltaría leer. Inventar un artículo es peor que no citarlo.
4. **Distingue tres cosas** y dilo al escribir:
   - **Norma**: lo que dice un BOE, DOGV, BOCM, BOJA o DOGC.
   - **Programación**: lo que concreta un conservatorio (Elda, Elche, València…).
     Vale para ese centro y ese curso escolar, no para España.
   - **Oficio**: cómo se suele enseñar (manuales, costumbre). Útil, pero no se cita
     como si fuera ley.
5. **Lo que no es de conservatorio no se disfraza de conservatorio.** La aplicación
   tiene Guitarra (pentatónicas, cifrado americano, CAGED, jazz) a propósito
   (adr/0160); márcalo como Guitarra y no como Armonía.
6. **Al cambiar algo, cambia su fuente**: la cabecera del fichero de lección, el
   documento que lo describía (`docs/DOMAIN-MUSIC.md`) y, si hubo alternativas
   reales, un ADR. Tras tocar un `.md`, `pnpm format`.

## Índice de referencias

| Fichero                              | Para qué                                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `references/normativa.md`            | Qué norma rige en cada ámbito (estatal, Comunitat Valenciana, Madrid, Andalucía, Cataluña), su URL y vigencia. |
| `references/asignaturas-y-cursos.md` | Qué se estudia en cada curso (EE 1.º–4.º, EP 1.º–6.º) y dónde difiere cada comunidad.                          |
| `references/pruebas-de-acceso.md`    | Formato, ejercicios y ponderación de las pruebas de acceso, con el detalle de Elche que sigue el simulacro.    |
| `references/terminologia.md`         | Cómo se dice en un conservatorio español, con equivalencias al cifrado americano y a la nomenclatura inglesa.  |
| `references/errores-pedagogicos.md`  | Errores típicos de teoría, armonía y dictado, y cómo cazarlos en ejercicios generados por código.              |

## Lo que más importa saber de entrada

- **El Estado fija lo mínimo y cada comunidad lo concreta.** El RD 1577/2006 solo
  hace comunes Instrumento, Lenguaje Musical (2 cursos) y Armonía (2 cursos);
  Análisis, Historia o Fundamentos de composición los pone cada comunidad.
- **El temario de la aplicación sigue a la Comunitat Valenciana** (Lenguaje Musical
  1.º–2.º EP, Armonía 3.º–4.º, Análisis 5.º–6.º). **Cataluña no se parece**:
  Llenguatge musical va de 1.º a 4.º de EP y Harmonia en 5.º y 6.º. Madrid y
  Andalucía ponen Historia de la Música e itinerarios en 5.º y 6.º.
- **Los decretos valencianos 158/2007 y 159/2007 siguen vigentes**, pero el Decreto
  46/2026 les quitó la estructura de las pruebas de acceso, que ahora está en la
  **Orden 8/2026** (60 % instrumento, 40 % teórico-práctico). El detalle de los
  cuatro ejercicios de Lenguaje Musical es de cada conservatorio.
- **Las octavas se numeran distinto**: en los conservatorios españoles el La de
  440 Hz es **La3** (Elche lo llama así); en la notación americana es A4.

## Lista de comprobación de una revisión pedagógica

Para cada unidad, lección o ejercicio que revises, contesta a todas. Un «no» se
apunta con el fichero, la línea y la fuente.

**1. Corrección teórica**

- [ ] Las notas están bien **escritas**, no solo bien sonadas: la enarmonía es la de
      la tonalidad (Fa♯ en Re mayor, no Sol♭); los intervalos se nombran por número
      de notas y luego por semitonos.
- [ ] Mayor, menor natural, armónica y melódica no se confunden; la melódica baja
      como natural si así lo enseña la programación de referencia.
- [ ] La dominante en menor es mayor (sensible alzada) y la lección lo dice.
- [ ] Las cifras de inversión y de séptima son las que se usan en España
      (`terminologia.md`) y, si se usa cifrado americano, se dice que es Guitarra.
- [ ] Una respuesta correcta es la única correcta entre las opciones.

**2. Orden de prerrequisitos**

- [ ] Nada se usa antes de explicarse: grados después de escala, funciones después
      de grados, séptima de dominante después de tríadas e inversiones.
- [ ] Un ejercicio práctico (leer, cantar, dictar) no usa un compás, figura, clave o
      tonalidad que su curso aún no ha visto (`NIVELES_PRACTICOS`).
- [ ] La teoría va antes que su práctica (adr/0128).

**3. Nivel por curso**

- [ ] El contenido está en el curso en que lo pone la norma o la programación de
      referencia (`asignaturas-y-cursos.md`); si se adelanta o retrasa, hay un ADR.
- [ ] Lo exigido en 4.º de Elemental cubre lo que pide la prueba de acceso a 1.º EP
      (`pruebas-de-acceso.md`).

**4. Progresión en espiral**

- [ ] Cada concepto vuelve en cursos posteriores con más dificultad (más
      alteraciones, más claves, más compases, más velocidad), no aparece una vez y
      desaparece.
- [ ] La dificultad sube de un paso a otro de forma gradual: no se salta de dos
      alteraciones a seis, ni de 2/4 a amalgamas.

**5. Los ejercicios miden lo que dicen**

- [ ] Un «dictado» se escribe, no se elige entre opciones que delatan la respuesta.
- [ ] Una pregunta de oído no se puede contestar leyendo el enunciado.
- [ ] La nota del simulacro se calcula como la prueba real o se dice en qué no.
- [ ] El tipo de paso (`tipos.ts`) es el que mejor mide la destreza: ritmo se pulsa,
      entonación se canta, audición se escribe, teoría se elige.

**6. Terminología**

- [ ] Se usan los nombres del conservatorio español (`terminologia.md`): «quinta
      justa», no «quinta perfecta»; «sensible», «superdominante», «semicadencia».
- [ ] Un término con dos sentidos según el manual (p. ej. «cadencia imperfecta») se
      define en la propia lección.
- [ ] El dominio escribe las notas con letra (`E#`, `Bb`) y la pantalla las pasa a
      Do-Re-Mi si así lo elige quien estudia (`notacion.ts`, adr/0163): un texto
      de lección nuevo tiene que sobrevivir a `enNotacion` en las dos notaciones.

## Cómo informar

Devuelve una lista de hallazgos, cada uno con: **dónde** (fichero y línea o id de
unidad), **qué está mal**, **por qué** (con la fuente: norma con URL, programación
con URL o «oficio») y **qué propones**. Separa lo **comprobado** de lo **supuesto**.
No reescribas el temario entero si te piden revisarlo: señala, y propone cambios
pequeños que respeten los ids de las unidades (renombrarlos borra el avance
guardado; `curriculum.ts` lo explica).
