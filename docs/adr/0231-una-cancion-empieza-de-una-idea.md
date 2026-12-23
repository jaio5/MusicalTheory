# ADR 0231 — Una canción empieza de una idea

Fecha: 2026-12-20 · Estado: aceptada · Amplía:
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md),
[ADR 0190](./0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)

## Contexto

Las ideas parten de lo tuyo: continúan o retocan compases que ya existen
(`salidasPosibles`). Con la canción en blanco no hay nada de lo que partir, y por
eso `Ideas` espera escondida hasta que se toca o se escribe algo (adr/0191).
Quien llega con «quiero algo triste» y sin guitarra en la mano no tenía por dónde
entrar.

Se midió si el motor servía tal cual: pidiéndole continuar un solo compás de
tónica con cada una de las diecisiete etiquetas de `INSPIRACIONES`, devuelve nueve
salidas por caso, pero las primeras son casi las mismas en catorce de las
diecisiete. Sus movimientos son maneras de seguir, no maneras de empezar.

## Decisión

**Con la hoja en blanco, `Tocando` ofrece «Empezar de una idea»: se dice cómo
tiene que sonar, se escuchan tres arranques y se elige uno.**

- `arranquesDeUnaIdea` (`core/music/salidas/arranques.ts`): tres arranques por
  etiqueta, **escritos a mano y comprobados**. Los de un estilo pasan el mismo
  `cumple` que juzga las salidas; los de una sensación y el funk —que al retocar
  se miden contra lo tuyo o contra un movimiento— pasan una comprobación propia
  que dice lo mismo que su `queEs` (`arranques.test.ts`). Son giros de uso común,
  sin artistas ni canciones.
- **Cada arranque trae su tonalidad y su tempo.** Una idea no los dice, y
  preguntarlos antes de sonar nada es lo que se quita. Tonalidades de guitarra,
  con acordes abiertos.
- **Se oye antes de escribirse**, cada uno en su tonalidad y a su tempo.
- **Lo escrito con palabras lo lee primero el dominio** (`inspiracionDeTexto`), en
  el navegador y sin cuenta. **Lo que no entiende lo lee la IA, para quien puede
  pedir ideas** —cuenta, plan Medio, correo confirmado y red—: va por
  `/api/salidas`, que ya lee un texto libre como una etiqueta de la lista con sus
  puertas y su cupo (adr/0155), con un compás de tónica y mirando solo
  `leidoComo` (`features/salidas/use-leer-la-idea.ts`). Gasta una petición y la
  pantalla lo dice antes. Lo que tiene forma de orden no se manda. Si nadie lo
  entiende, se dice y se elige de la lista.
- `empezarConUnArranque` (`state/`) lo escribe como una parte, pone la tonalidad
  y el tempo, y es una sola entrada en el deshacer. Con algo escrito, `Ideas` ya
  aparece: de ahí en adelante las versiones salen de lo tuyo, con la IA si hay
  plan.
- **Solo con la hoja en blanco.** Con algo escrito, por dónde seguir se pide en
  `Ideas`.

## Alternativas descartadas

- **Pedirle al motor que continúe un compás de tónica.** Medido: no distingue las
  ideas entre sí.
- **Que el modelo escriba el arranque.** Sería la única pieza de la canción que
  no comprueba el dominio, pediría cuenta y plan para la primera pulsación y
  gastaría cupo en algo que una lista hace igual.
- **Una ruta nueva para leer la frase.** Sería otra puerta al modelo que vigilar
  —topes, marcas, cupo— para hacer lo que `/api/salidas` ya hace. El precio de
  reusarla es que construye unas ideas para un compás que nadie mira; las
  construye el dominio y no cuestan.
- **Mandar la frase al modelo también sin cuenta.** No hay cupo contra el que
  contarla.
- **Abrir `Ideas` con la canción en blanco.** Esa pantalla pregunta por una parte
  tuya y por un rumbo —seguir, cambiar—, que en blanco no significan nada.
- **Preguntar la tonalidad y el tempo.** Es lo que `Tocando` dejó de hacer
  (adr/0190, adr/0228); se cambian después como en cualquier canción.

## Consecuencias

- Son cincuenta y un arranques fijos: quien elige dos veces «Rock» ve los mismos
  tres. La variedad viene después, en `Ideas`.
- **No los ha oído un músico**: que cada uno cumple su etiqueta lo dice un
  predicado, no un oído.
- Todos iban a cuatro pulsos por compás; uno de folk va ya a tres
  ([adr/0295](./0295-un-arranque-puede-ir-a-tres-por-cuatro.md)).
- Sin el plan que da las ideas, el texto libre solo reconoce las palabras de
  oficio de la lista: «como Coldplay» no se lee.
- La lectura con la IA está probada con el servidor fingido, **no contra el
  modelo de verdad** desde esta pantalla; la traducción que hace la ruta sí tiene
  su examen (`docs/MEDIR.md`).
