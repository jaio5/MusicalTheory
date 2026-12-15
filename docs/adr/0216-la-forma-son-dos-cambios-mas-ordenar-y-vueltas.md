# ADR 0216 — La forma son dos cambios más: ordenar las partes y sus vueltas

Fecha: 2026-12-15 · Estado: aceptada · Amplía:
[ADR 0209](./0209-la-ia-corrige-la-cancion-entera-y-la-aplicacion-lo-hace.md) · Se
apoya en: [ADR 0215](./0215-la-ia-propone-una-parte-nueva-como-una-variante-mas.md)
(el presupuesto no crece)

## Contexto

«Pregúntale por tu canción» lee el orden de las partes, su papel y sus vueltas,
y podía opinar de la forma en el consejo, pero no hacer nada con ella: a «¿en qué
orden las pondrías?» o «¿repito el estribillo?» contestaba prosa, y mover las
partes y cambiar las vueltas quedaba a mano.

Las correcciones a toda la canción ya son operaciones cerradas que escribe y hace
la aplicación ([adr/0209](./0209-la-ia-corrige-la-cancion-entera-y-la-aplicacion-lo-hace.md)).
Y el prompt va en su tope: 2.300 tokens de 2.300
([adr/0215](./0215-la-ia-propone-una-parte-nueva-como-una-variante-mas.md)).

## Decisión

**La forma entra como dos operaciones más de `cambios`**, con las mismas reglas
que las otras cuatro: el modelo dice cuál, el dominio la comprueba, la frase la
escribe la aplicación con la canción de ahora y nada cambia hasta «Hacerlo».

- **`ordenar`**, con `orden`: **todas** las partes (`P2`, `P1`…), una vez cada
  una, en un orden distinto del que tienen. No quita partes ni las repite. Se lee
  «Poner las partes en este orden: Coro, Estrofa».
- **`vueltas`**, con `parte` y `veces` (1 a `MAX_REPEATS`), distintas de las que
  ya tiene. Se lee «Tocar «Coro» 2 veces seguidas».
- Dos órdenes se pisan, y dos vueltas de la misma parte también: vale el primero.
- Al hacerlo, `ordenar` solo actúa si las partes siguen siendo las que se
  ordenaron; con una de más o de menos, la fila dice que ya no son las de la
  canción y no lleva botón.

**El sitio sale del esquema, no del presupuesto.** Los grados de un cambio (`de`,
`a`, `grado`) dejan de ir enumerados: eran tres copias de la lista de grados, unos
sesenta tokens, lo que ocupan los dos tipos nuevos, sus dos campos y su frase en
el prompt. Los grados de las variantes siguen enumerados. El peor prompt medido
sigue en 2.300 de 2.300.

## Alternativas descartadas

- **Una forma libre**, con partes repetidas a lo largo de la canción (estrofa,
  estribillo, estrofa, estribillo). El lienzo no lo tiene: una parte está una vez
  y se repite seguida. Sería otro modelo de canción, no otra operación.
- **Subir el presupuesto o bajar el tope de la canción**: descartadas ya en el
  [ADR 0215](./0215-la-ia-propone-una-parte-nueva-como-una-variante-mas.md), por lo
  mismo.
- **Recortar más frases del prompt.** Ya se recortaron tres para la parte nueva, y
  cada recorte cambia cómo contesta sin que se pueda medir.
- **Un `$defs` con la lista de grados**, referida desde los cuatro campos: ahorra
  lo mismo sin soltar nada, pero depende de cómo trate cada proveedor las
  referencias en una salida atada, y no se puede examinar contra la API sin
  gastar.
- **Que el papel de una parte también se pueda cambiar.** Cambia su nombre
  (`setPartRole`), y es otra frase de prompt que no cabe.

## Lo que no arregla

- **Sin examinar contra un modelo de verdad**: no se sabe si propone la forma
  cuando se le pide, ni si sin la lista de grados en los cambios escribe más
  grados que no existen. El que escriba se tira: sale un cambio menos, no un
  cambio mal hecho.
- **No repite una parte en dos sitios** ni le cambia el papel.
- La parte nueva del ADR 0215 sigue entrando al final; ordenarla después es otra
  pregunta.
