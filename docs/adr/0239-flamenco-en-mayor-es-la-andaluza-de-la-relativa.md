# ADR 0239 — Pedir flamenco en un mayor escribe la andaluza de su relativa menor

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)

## Contexto

En Ideas, pedir «a lo flamenco» sobre una canción en mayor no se cumplía nunca: la
inspiración `flamenco` exigía el modo menor, y la pantalla contestaba «En mayor no
sé hacerla flamenca sin cambiar de tonalidad». Era uno de los dos huecos del examen
de la inspiración ([MEDIR.md](../MEDIR.md), «4. Ideas»), y se daba por pendiente de
«modular», el sexto camino que no existe.

El motor ya sabía dos cosas que lo resuelven sin modular. Una, que la andaluza
escrita en un mayor es `vi V IV V/vi` —en Do, `Am G F E`— y que su centro es el
`V/vi` (`andaluzaFrigia`, que la busca por las notas). Otra, que el grafo de saltos
ya lleva del `IV` al `V/vi` bajando medio tono.

## Decisión

- **Pedido flamenco al continuar un mayor, lo que sigue baja la andaluza de la
  relativa menor y reposa en su V.** `bajadaAndaluza` (`salidas/contraste.ts`) añade
  un cierre que **acaba con la bajada entera**, `vi V IV V/vi`: cuatro compases que
  son solo eso, o más con una frase delante.
- **Es un `seguir` que no resuelve a la tónica**, como el cierre de una andaluza sin
  estilo. Del `V/vi` no se vuelve al `I` por ningún salto que el grafo conozca, así
  que no se ofrece como contraste que vuelve.
- **El acorde en el que reposa va en tríada.** Una dominante secundaria nueva lleva
  su séptima (`especieNueva`), y un `E7` pide el La menor; aquí el Mi es la casa.
- **Solo al pedirlo con palabras** (`Idioma.andaluzaDeLaRelativa`, de
  `pideLaAndaluzaDeLaRelativa`). Con el estilo flamenco puesto sin pedirlo —la rumba
  en mayor del examen final, `MC09`— no se construye.
- **Acabar ahí es acabar** (`centroFrigioDeLaRelativa`, que mira `reposoFrigio`): la
  comprobación de `seguir` no exige la tónica y el juez lo cuenta como reposo, y
  nombra el acorde al que llega —«IV V/vi en el 8: llega al V/vi»—.
- **La tarjeta dice que reposa, no que se queda en el aire.** Cómo acaba una idea
  tiene tres respuestas (`coloresDe`): `cierra` en la tónica, `reposa` en el reposo
  frigio —también el de una andaluza en menor— y `abierto` en lo demás. El acorde
  en el que se descansa no cuenta como `tension`. En pantalla: «Sigue y reposa como
  una andaluza».
- **Se cumple si la salida pone `V IV V/vi`**, que es el `VII VI V` del menor.
- **Al retocar un mayor sigue sin cumplirse**, y el aviso lo dice: «En mayor solo sé
  hacerla flamenca añadiendo una parte que baje a su relativa».

## Lo comprobado

- `pnpm examen:salidas` sin `--api`, antes y después: cambia una línea. `pop-eje`
  al continuar con «a lo flamenco» pasa de 0 de 3 a 2 de 3, y las peticiones con
  alguna idea que cumple, de 12 a 13 de 16. Las ideas que cumplen, de 22 a 24 de 48.
- `inspiracion.test.ts`: sobre `I V vi IV`, pedir flamenco al continuar pone delante
  `vi V IV V/vi`; sin pedirlo, y con el estilo a secas, ninguna idea acaba en `V/vi`;
  al retocar no cumple ninguna.
- `api/salidas/route.test.ts`: en Do, la idea que cumple acaba en `Am G F E`.
- Los barridos que comprueban que ninguna salida dice nada falso de su canción
  (`lo-que-dice.test.ts`, `salidas.test.ts`) y los corpus del arreglista pasan sin
  tocar ninguna de sus expectativas.

## Alternativas descartadas

- **Modular de verdad**: que una parte tenga su tonalidad. Un montaje son grados y no
  tiene tonalidad (`arrangement.ts`); dársela a cada parte cambia cómo se guarda, se
  exporta y se manda a la IA una canción. Para esto no hace falta: la relativa
  comparte las notas y la bajada se escribe con los grados de la tonalidad que hay.
- **Construirla también con el estilo a secas.** El primer intento lo hacía, y el
  examen final lo paró: en la rumba en mayor el arreglista no admite una dominante
  secundaria que no va a su destino. Cambiar esa expectativa para que pasara lo
  nuevo habría sido corregir el examen con la respuesta.
- **Ofrecerla como contraste que vuelve a tu principio**, como en menor. Pide un
  salto `V/vi → I` que el grafo no tiene, y añadirlo lo abre a todas las canciones.
- **Dejar libre cómo se llega al `V/vi`**, con tal de entrar por el `IV`. Salía
  `vi IV I IV V I IV V/vi`: ocho compases de un mayor que se despista al final.
- **El `V/vi` con su séptima.** Es lo que escribe cualquier otra dominante
  secundaria, y en este sitio contradice lo que la frase dice que hace.
- **El frigio de la tónica** (`bII` sobre el `I`). En un mayor no es flamenco: el
  arreglista lo tachó en la rumba (`napolitanoDe`).

## Consecuencias

- `soloEn: 'minor'` de la inspiración `flamenco` ya no dice que en mayor no se
  cumple: dice en qué modo arranca una canción hecha de esa idea (`arranques.ts`).
- En pantalla se lee con grados: «Un cierre hasta el V/vi».
- `que-suba` sigue sin cambiar de tonalidad: eso sí pide modular.
- Una idea que acaba en el reposo frigio ya no cumple el rumbo «Que se quede
  abierta», que mira el color `abierto`; tampoco «Que cierre».
- Visto en Chromium con una cuenta de prueba en la base local: sobre `G D Em C`,
  pedir flamenco enseña dos ideas que acaban en `Em D C B`, con ese título.
- No está escuchado. Que `Am G F E` detrás de `C G Am F` suene a flamenco y no a un
  final colgado lo tiene que decir un músico; el examen contra el modelo de pago no
  se ha repetido con este cambio.
