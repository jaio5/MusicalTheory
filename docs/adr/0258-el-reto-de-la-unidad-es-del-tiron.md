# ADR 0258 — El reto de la unidad es del tirón, y la deja redonda

Fecha: 2026-12-22 · Estado: aceptada · Completa:
[ADR 0161](./0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md),
[ADR 0165](./0165-el-camino-se-recorre-y-el-dia-se-abre-aparte.md)

## Contexto

Una unidad hecha no ofrecía nada más: se podía rehacer una lección, que no suma, y
el camino la pintaba igual a quien la sacó a la primera que a quien falló la mitad.
Componer ya tiene sus ocho retos (adr/0195); dentro de las unidades no había
ninguno, y estaba apuntado como pendiente sin diseño.

Quien usa la aplicación lo decidió el 22 de diciembre de 2026: al acabar una
unidad se ofrece repetir sus preguntas seguidas y sin ayuda; si salen todas, el
nodo del camino lo dice; es opcional y fallar no quita nada.

## Decisión

**Una unidad hecha tiene un reto: los ejercicios de sus tres lecciones, seguidos,
sin las tarjetas, y el primer fallo lo acaba** (`retoDeLaUnidad`, y
`alPrimerFallo` en la máquina de la lección). Son entre cinco y diecinueve
ejercicios según la unidad, unos diez de media.

- **Se ofrece al cerrar la unidad**, en su final, y después desde arriba, junto a
  las tres lecciones («Reto»). Antes de empezar dice cuántos son y qué piden.
- **Ganado, la unidad queda redonda**: se apunta en el avance (`redondas`) y en el
  camino sus tres muescas se cierran en un aro entero, del color de acento.
- **Perdido no quita nada**: ni puntos, ni racha, ni la unidad. No hay vidas y se
  repite en el momento. Sus fallos no van al repaso.
- **No da XP.** Lo que se paga es estudiar; el reto se luce.
- **Lo saltado** con «Ahora sin guitarra» o «Ahora sin sonido» no es un fallo,
  pero no redondea: el aro pide hacerlo entero.
- La hoja de respuesta dice la buena al fallar, como siempre; no hay profesor ni
  segunda vuelta.

El avance lo lleva como un acumulado: al juntar dos aparatos se quedan las de los
dos, y de lo guardado solo se creen las que están hechas (adr/0116). Va en el
mismo `jsonb` del avance, sin migración.

## Consecuencias

- **No se llama «dorada»**, aunque así se pidió: la paleta tiene dieciséis colores
  y ninguno es oro (adr/0070); el que el código llama latón es el azul de acento.
  La marca es una forma —el aro sin huecos— y la palabra, «redonda».
- Una unidad redonda con preguntas esperando repaso sale agrietada: lo que pide
  hacer algo se dice antes.
- El reto de una unidad de oído o de tocar pide sonido o guitarra entero; quien no
  los tenga a mano no puede redondearla en ese momento.
- El reto va en la tonalidad en la que se esté estudiando, como la lección.
- Comprobado en Chromium a 1280 y 390: la entrada, las preguntas, el final al
  fallar y el nodo redondo; y a 390, el reto de «Las notas y sus alteraciones»
  contestado entero, que acaba en «Unidad redonda» y la apunta. No está probado
  con personas, ni medido si alguien lo repite.

## Alternativas descartadas

**Contrarreloj.** Premia la prisa, y leer un pentagrama o cantar un intervalo
deprisa no es saberlo mejor. Además un reloj castiga a quien usa lector de
pantalla.

**Un encargo en componer por unidad** («escribe ocho compases con esta cadencia»).
Es lo que más se parece al objetivo, pero pide escribir un encargo por cada una de
las 122 unidades y que el dominio sepa comprobarlo; los ocho retos de componer ya
cubren esa parte.

**Tres vidas en vez de un fallo.** Es contar corazones, que este proyecto no hace
(adr/0167), y «sin fallos» se entiende sin explicarlo.

**Un decimoséptimo color, dorado.** Rompe la regla de los dieciséis por una marca
que ya se distingue por su forma.

**Dar XP por ganarlo.** Convertiría repetir retos de unidades fáciles en la manera
barata de cerrar la meta del día.
