# ADR 0248 — La sensible entra en las melodías en menor, con sus giros cerrados

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md)

## Contexto

Las melodías que se cantan y se dictan salían de la escala de la armadura y nada
más (adr/0169): en menor, el VII era siempre el natural. Quien estudia en un
conservatorio canta el menor con su sensible desde que lo conoce, y la teoría de
esta misma aplicación la explica en 3.º del Elemental (`e3-menores`). Lo práctico
se quedaba por detrás de lo que la unidad de al lado enseñaba.

`ui/Pentagrama` ya dibuja una alteración que la armadura no pone, hasta el doble
sostenido. Faltaba que la melodía la llevara.

## Decisión

**En menor, desde 3.º del Elemental, el VII que sube a la tónica se alza medio
tono.** Un paso de oído lleva, junto a sus grados, cuánto se alza cada nota
(`EarNotes.alter`), y con eso suena, se escribe y se corrige.

La sensible entra solo por los giros que no dejan intervalos difíciles
(`sensiblesDe`, en `practica-del-curso.ts`):

- **Sube siempre a la tónica**, y se llega a ella desde esa misma tónica (8–7–8)
  o desde el V (5–7–8). Nunca desde el VI: sería una segunda aumentada.
- **No aparece antes de la tercera nota**, para que la tonalidad ya esté oída.
- **El VII natural solo baja**, dentro de 8–7–6. Si una melodía pidiera las dos
  formas del VII, se descarta y se saca otra: así nunca hace falta un becuadro de
  precaución, que `ui/Pentagrama` no dibuja.
- **Como mucho dos sensibles por melodía en 3.º y tres desde 4.º.**

Las melodías se sacan como antes y se descartan las que rompen esas reglas
(`melodiaConSensible`); dos de cada tres veces se busca una que la lleve. Si en
doscientos intentos no sale ninguna, hay una melodía de respaldo escrita a mano.

**En 3.º y 4.º del Elemental el enunciado avisa**: el dictado dice que lleva la
sensible y cuál es, y el de cantar recuerda que va pegada a la tónica. En el
Profesional no se avisa. La explicación de después dice siempre por qué no la
pone la armadura.

**El pentagrama en el que se escribe ofrece el doble sostenido solo donde hace
falta**: con cinco sostenidos o más en la armadura, que es donde la sensible del
menor ya lo es (Fa doble sostenido en Sol sostenido menor).

## Consecuencias

- Un dictado en menor ya no se acierta escribiendo solo con la armadura: hay que
  poner la alteración en la nota.
- El reparto por cursos y las reglas de los giros son oficio de aula, propuestos
  por el agente `teorico-de-conservatorio`; **no están contrastados línea a línea
  con una programación oficial** ni probados con alumnos.
- Las melodías en mayor no cambian. El salto de tritono entre el IV y el VII, que
  un método evitaría, se quita del Elemental en el
  [adr/0250](./0250-las-melodias-del-elemental-no-saltan-un-tritono.md).
- La cadencia que da el tono antes de un dictado en menor ya sonaba con su V
  mayor: la sensible se oía antes de esta decisión, y ahora también se escribe.
- La menor melódica ascendente entra después, desde 4.º
  ([adr/0249](./0249-la-menor-melodica-sube-en-cuarto.md)). El cromatismo en
  mayor, en el [adr/0251](./0251-el-cromatismo-entra-en-las-melodias-del-profesional.md).

## Alternativas descartadas

**La menor melódica ya en 3.º.** Dos notas alzadas a la vez y una escala que
cambia al bajar: es materia de 4.º, y entra mejor cuando la sensible sola ya se
canta.

**La sensible por cualquier giro, como en la armónica.** Deja la segunda
aumentada entre el VI y el VII, que no se entona en el Elemental.

**Mezclar el VII alzado y el natural en la misma melodía.** Pide el becuadro de
precaución al volver, y el pentagrama no lo dibuja; sin él la lectura engaña.

**Todas las alteraciones accidentales de golpe**, mayor incluido. Son reglas
distintas —floreos y notas de paso cromáticas— y cada una pide su medida.

**Ofrecer siempre el doble sostenido.** Un botón más en todos los dictados para
algo que solo existe en tres tonalidades.
