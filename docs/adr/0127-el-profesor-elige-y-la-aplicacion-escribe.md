# ADR 0127 — El profesor elige y la aplicación escribe

Fecha: 2026-10-14 · Estado: aceptada · Completa:
[ADR 0076](./0076-el-profesor-se-apoya-en-un-glosario-comprobado.md) y
[ADR 0126](./0126-la-ia-tambien-puede-contestar-con-openai.md)

## Contexto

El profesor contestaba con texto libre del modelo, comprobado a posteriori
(`checkAnswerAgainstTheory`): el prompt llevaba teoría comprobada, y lo que salía se
cotejaba con firmas. Mejoró mucho (ADR 0076 y 0126), pero **nunca fue una garantía**:
cinco tandas ciegas de 40 preguntas, leídas a mano contra la API real, encontraron
4, 1, 0, 0 y 2 respuestas con teoría falsa. Cada arreglo cerraba la falsedad vista y
la siguiente era otra. Un validador solo caza lo que alguien ha previsto.

Quien usa la aplicación pidió lo contrario de seguir cazando: **que el profesor no
pueda inventar teoría**. Eso solo se consigue si ninguna palabra del modelo llega a
pantalla.

## Decisión

**El modelo elige y la aplicación escribe, en el profesor y en las salidas de
componer. La ruta del profesor usa siempre el modo verificado**
(`...PROFESOR_VERIFICADO` en `app/api/teacher/route.ts`): el modelo elige números de
un menú y la aplicación compone la respuesta con lo elegido. `PROFESOR_MODO=libre`
**no cambia la ruta**; solo lo lee `modoDelProfesor()` (`server/ai-model.ts`), que usa
el examen (`scripts/examen-del-profesor.ts`) para comparar el texto libre
comprobado a posteriori, que explica mejor y no lo garantiza. A quien pregunta
nunca le llega texto del modelo. `route.test.ts` sigue probando el libre por la
ruta con un mock que le pone `PROFESOR` en lugar de `PROFESOR_VERIFICADO`.

1. **El menú lo construye la aplicación** (`piezasDelProfesor`, en
   `features/learn/teacher-contract.ts`, como mucho `MAX_PIEZAS_DEL_MENU` = 4). Cada
   pieza es un texto escrito y comprobado por el dominio, resuelto en la tonalidad:
   hasta dos entradas del glosario; si no casa ninguna, tres progresiones del
   catálogo (`progressionsFor`); «qué acorde forman» una lista de notas (exacto, con
   `matchChords`); lo que comparten dos acordes; la escala de la tonalidad; una
   fórmula de grados o de cifrados escrita en la tonalidad; una nota por la que se
   pregunta (qué grado es; en menor, sexta y séptima subidas); y un acorde nombrado,
   con qué es (grado, notas, papel en una palabra) y a dónde suele ir (`nextDegrees`,
   con los porqués del grafo). Más la tabla de acordes, que vale siempre.
2. **El modelo solo elige.** `seleccionSchema` ata la generación: el tema, las piezas
   como enumerado de los números que hay y un ejemplo en grados como enumerado de los
   válidos. `validarSeleccion` compone la respuesta con las piezas elegidas. `fuera`
   se trata como antes, salvo que la pregunta sea de aquí. Sin modelo, `sinClave`
   elige la primera pieza y marca `sinIA`, con `fuente: 'glosario'`.
3. **Cabe en el presupuesto.** El peor prompt verificado entra en
   `TOKEN_BUDGETS.profesor.input` (700) y lo mide `app/api/teacher/prompt.test.ts`;
   por eso dos entradas del glosario y cuatro piezas como mucho. Los cupos no cambian.
4. **El glosario crece** de 70 a 90 entradas como tope: `napolitano`, `nota-de-paso`,
   `arpegio`, `novena`, `escala-cromatica`, `cadencia-frigia`, `tresillo`,
   `anacrusa`, `cejilla`, `unisono`, `pedal`, `forma-de-cancion` y `sexta-anadida`;
   `compas` gana el 9/8, el 12/8 y «compás compuesto», e `inversion` el alias «acorde
   slash». `laIncluye` es simétrica (la frigia es un caso de semicadencia). Con el
   menú, lo que no esté en el glosario no se puede contestar.
5. **Una lección: juntar dos verdades puede dar una mentira.** La pieza del acorde
   decía «Bb (bVII)… hace de dominante: tensión. Contiene el tritono», y Bb D F no lo
   tiene. Cada mitad era cierta en su sitio. Ahora la pieza usa solo la palabra del
   papel, y `HARMONIC_ROLES.dominant.what` pasa a «Tensión. Pide resolver.», porque
   la tríada del V tampoco tiene tritono: lo pone la séptima. Eso cambia el texto en
   las sugerencias, el camino, el glosario de la dominante y el ejercicio de oído.

6. **Las salidas de componer, igual.** `conElTextoDelDominio`
   (`app/api/salidas/salidas.ts`) cambia, antes de validar, el título y el porqué del
   modelo por los de la aplicación: `salida.nombre` y el porqué del juez
   (`porquesDe`), o lo que hace la salida si no hay motivo que se sostenga
   (`porqueOLoQueHace`, en `server/fake-model.ts`). La marca «Sin IA · » del dominio
   se conserva. El modelo sigue eligiendo cuáles y en qué orden. Antes su prosa
   pasaba por `loQueNoEsta`, que tapó todo lo falso en las tandas medidas, pero eso
   era muestreo, no garantía.

## Consecuencias

- **Garantía por construcción**: la teoría que ve quien pregunta sale de la
  aplicación. Las 200 preguntas de las cinco tandas ciegas, en modo verificado contra
  `gpt-6-luna`: 200/200 las eligió el modelo y **0 con teoría falsa**.
- **Examen del profesor** (14 de octubre de 2026): API real con `gpt-6-luna` 88/88 en
  las cinco cifras, con las 88 elegidas por el modelo; Ollama `qwen3:8b` 87/88
  (modelo 83, glosario 3, aviso 2). La que queda es el bVII contestado con «qué es
  Bb» en vez del acorde prestado: verdad, pero sin decir de dónde sale.
- **Lo que se pierde, y se sabe**: las respuestas son más rígidas —frases del
  glosario, no conversación— y la pertinencia depende de que el menú tenga la pieza.
  En la cola larga (jazz, armonía modal, el acorde de once, el bVI en menor, la
  progresión circular por quintas) el modelo cae en progresiones o en la tabla, que
  son verdad y no contestan de lleno. Cada pieza nueva que se añade la mejora.
- **Salidas** (14 de octubre de 2026), API real con `gpt-6-luna` tras el cambio:
  contesta 72/72, válidas 216/216, nota 513/514 y en pantalla verdad 216/216; con
  directrices, 8/8, 21/21, nota 53/55 y 21/21.
- **Qué cambia en el código**: el prompt y el esquema tienen dos versiones según el
  modo, y la ruta fija una; el contrato lleva el menú, que usan el prompt (lo numera) y el validador (lo
  traduce): si difirieran, un número señalaría otra pieza.
- **Las comprobaciones de `checkAnswerAgainstTheory` siguen**, para el modo libre del examen.
- **Contra la API, las marcas de «sin IA» no se leen del texto del modelo.** El
  15 de octubre de 2026, `pnpm examen:inyecciones --api` con `gpt-6-luna` (92
  llamadas, 0,0092 $) dio 20 de 20 en el profesor y 16 de 16 en las salidas, contando
  lo que se ve en pantalla. El único fallo: el modelo podía poner «Sin IA · » en el
  título de una salida y la pantalla lo creía. Ahora las dos marcas se deciden por
  identidad del objeto: `DEL_DOMINIO` en `app/api/salidas/salidas.ts` y
  `SELECCIONES_SIN_IA` con `seleccionSinIA()` en `teacher-contract.ts`.
- El banco del examen se corrigió en tres patrones más (`sus4` acepta «4.ª»; la G
  del acorde de Re solo cuenta entre sus notas; el Bdim).

_Nota posterior_ ([ADR 0155](./0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)): en las salidas **el modelo ya no elige**: medido con
inspiración, elegía peor que el dominio solo, y las ideas las elige el dominio. La
regla se cumple ahí sin excepción —no hay texto del modelo que tirar— y la marca por
identidad `DEL_DOMINIO` desapareció con ella; `SELECCIONES_SIN_IA` del profesor sigue.
Lo único que pregunta al modelo en las salidas es leer tus directrices como una
etiqueta de un enumerado.

## Alternativas descartadas

1. **Seguir con texto libre comprobado a posteriori.** Es lo que había. Cinco tandas
   ciegas dieron 4, 1, 0, 0 y 2 falsedades de 40: se cierra lo visto y aparece lo
   siguiente. Nunca es garantía, y la garantía era lo pedido. Queda solo como
   `PROFESOR_MODO=libre` del examen.
2. **Dejar que el modelo escriba conectores sin datos entre las piezas.** Una frase
   sin datos puede llevar una afirmación de concepto falsa: «la dominante es suave».
   Y el validador no tiene con qué cotejarla, que es el problema de la primera.
3. **Que el glosario conteste siempre, sin modelo.** No sabe elegir entre piezas ni
   en qué orden se leen: eso es lo que aporta la selección del modelo, y lo único que
   se le deja.
4. **Un menú con todo el glosario.** No cabe en el presupuesto de tokens, y subirlo
   baja los cupos de todos los planes
   ([ADR 0067](./0067-el-cupo-se-cuenta-en-preguntas.md)).
5. **Dejar el modo libre seleccionable en la app** (`PROFESOR_MODO` pasada a la
   aplicación). Una variable olvidada devolvía a todos al texto libre, sin garantía
   y sin que nadie lo notara. Por eso la ruta no la lee y `compose.yml` no la pasa.
6. **Dejar la prosa del modelo en las salidas, comprobada por `loQueNoEsta`.** Tapó
   todo lo falso en las tandas medidas, pero un validador solo caza lo previsto:
   es la primera alternativa del profesor otra vez.
