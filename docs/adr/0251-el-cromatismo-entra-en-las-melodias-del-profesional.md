# ADR 0251 — El cromatismo entra en las melodías en mayor del Profesional

Fecha: 2026-12-21 · Estado: aceptada · Completa:
[ADR 0248](./0248-la-sensible-entra-en-las-melodias-en-menor.md) y
[ADR 0249](./0249-la-menor-melodica-sube-en-cuarto.md)

## Contexto

Con la sensible y la menor melódica, las melodías en menor ya llevan notas que la
armadura no pone. Las melodías en mayor seguían saliendo solo de la escala, también
en los dos cursos de Lenguaje del Profesional, donde se entona y se dicta con
alteraciones accidentales.

## Decisión

**En el Profesional, la mitad de las melodías en mayor llevan una nota cromática,
y solo una** (`melodia.cromatismo`). Entra de tres maneras, todas a medio tono de
sus vecinas (`conCromatismo`):

- **Floreo**: en un giro que baja un tono y vuelve (5–4–5), la de en medio se
  alza. La melodía no cambia de largo.
- **Nota de paso que sube**: entre dos grados seguidos a un tono se mete la
  primera alzada (5–♯5–6). La melodía gana una nota, así que sale de una con una
  menos.
- **Nota de paso que baja**, solo en 2.º: lo mismo bajando, con la primera bajada
  (6–♭6–5).

Con tres reglas cerradas, como en los adr anteriores:

- **Nunca antes de la tercera nota.**
- **El grado alterado no vuelve natural después**: no hay becuadro de precaución.
  Por eso la tónica no se altera nunca: la melodía acaba en ella.
- **Nunca donde haría falta una doble alteración**: el segundo grado de Mi mayor
  alzado sería un Fa doble sostenido, y ese sitio se salta.

Se sacan melodías del curso hasta dar con una que tenga dónde llevarla; si en
doscientos intentos no sale, va la del curso sin tocar.

**En las unidades de cantar y de dictado del Profesional, la primera melodía de
Practica y la de Úsalo van en mayor y la llevan**, igual que la última lleva la
menor melódica. No se avisa en el enunciado; la explicación de después dice qué
nota es y por qué lleva su alteración.

El reparto por la mitad se saca de los bits altos de la semilla (`repartoDe`): con
los bajos, que salen casi siempre pares, cuatro de cada cinco la llevaban.

## Consecuencias

- Medido con seiscientas semillas por curso: de las melodías en mayor, la mitad
  no lleva nada; en 1.º el resto se reparte entre paso que sube (85) y floreo
  (69), y en 2.º entre floreo (45), paso que sube (46) y paso que baja (51).
- Las melodías en mayor del Profesional que no la llevan salen como antes; las del
  Elemental no cambian.
- El menor no lleva cromatismo aquí: entra después, junto a la dominante
  ([adr/0255](./0255-el-cromatismo-entra-en-menor-junto-a-la-dominante.md)).
- Como en los adr/0248 y adr/0249, las reglas son oficio de aula: no están
  contrastadas con una programación oficial ni probadas con alumnos.
- El reparto de la sensible (adr/0248) sigue saliendo de los bits bajos: cambiarlo
  cambiaría las melodías ya publicadas de 3.º y 4.º.

## Alternativas descartadas

**Más de una nota cromática por melodía.** Dos alteraciones distintas en siete
notas sin barras de compás piden saber hasta dónde vale cada una.

**Dejar la doble alteración.** `ui/Pentagrama` la dibuja, pero el pentagrama en el
que se escribe solo ofrece el doble sostenido con cinco sostenidos o más
(adr/0248), y no tiene doble bemol.

**Alterar cualquier nota suelta.** Una nota cromática a la que se llega o de la
que se sale de salto es un intervalo aumentado o disminuido; como floreo o de paso
siempre es un semitono.

**Avisar en el enunciado, como en el Elemental.** En el Profesional el dictado
ya no avisa de la sensible; avisar de esto sería darle la respuesta.
