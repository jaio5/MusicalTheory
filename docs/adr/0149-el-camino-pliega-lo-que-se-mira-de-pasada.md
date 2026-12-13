# ADR 0149 — El camino pliega lo que se mira de pasada

Fecha: 2026-10-27 · Estado: aceptada · Aplica a `/aprender`
[ADR 0142](./0142-menos-chapa.md)

## Contexto

En `/aprender`, a 1440, había quinientas cuarenta y cinco palabras a 12 px y
ciento treinta y nueve a 16. El botón de seguir —lo que se pulsa nueve de cada
diez veces— iba tercero en su columna, detrás de «Empiezo por» y de una frase que
explicaba qué pasa al elegir, y debajo tenía otro botón con borde, «Ver otra vez
el recorrido». En la misma columna, en ancho, las quince medallas abiertas con su
cómo. En el camino, una leyenda de iconos antes del primer curso; cada curso era
una tarjeta con su resumen y un rótulo que repetía de qué tipo eran sus unidades
(«9 unidades · 7 de teoría · 1 de oído · 1 con la guitarra»), diez veces; cada
unidad llevaba «· 20 XP», y la siguiente una pastilla «aquí». A 390, el muñeco
del profesor tapaba el final de los renglones del resumen del curso.

## Decisión

**Lo que se mira de pasada va plegado o fuera; lo que se pulsa, primero.**

- **El botón de seguir, lo primero debajo de la meta**, con `estiloBoton`.
  `data-tour="aprender-hoy"` sigue envolviendo la meta, el botón y «Empiezo por».
- **Las medallas, siempre en un `ui/Disclosure` «Medallas · N de 15»**, en una
  sola copia y debajo del camino en estrecho. La meta del día deja de contarlas.
- **«Ver otra vez el recorrido», enlace de texto al pie**, subrayado y con su alto
  de dedo.
- **Fuera**: la frase de «Empiezo por», la leyenda de iconos, el desglose por tipo
  de cada curso —el rótulo queda en «5 de 9 hechas», con el título oculto para el
  lector—, el XP de cada unidad y la pastilla «aquí», que ya marca el nodo grande.
- **El curso deja de ser tarjeta**: el anillo y el título sobre el fondo, y el
  resumen solo mientras el curso está abierto (lo avisa `onAbrirse`). **El grado
  es un `h2`** sin caja ni filo de latón ni su frase.
- **El resumen de la unidad de «aquí» pasa a solo lector de pantalla**: a 16 px la
  fila crecía por encima del nodo y el tramo del sendero se despegaba.
- **El muñeco**: el resumen del curso deja a su derecha el hueco del muñeco por
  debajo de `lg`; desde `lg` lo deja la columna entera del camino.

**Revisado el 30-10-2026:** el aire de cada curso **depende de si está
abierto**. Plegado lleva `py-2` y mide 64 px en ancho (eran 112 con `py-8` para
una línea); abierto conserva los 32 px que separan su sendero del de al lado.

**Matizado por [ADR 0165](./0165-el-camino-se-recorre-y-el-dia-se-abre-aparte.md):** el
botón de seguir pasa al nodo de «aquí», y la meta, «Empiezo por», las medallas y el
recorrido, a la hoja del día. `data-tour="aprender-hoy"` envuelve ahora ese nodo.

## Consecuencias

- La columna de la izquierda cabe sin desplazarse en un portátil y el camino
  empieza más arriba en un teléfono.
- Quien busca qué medalla probar da un toque más. Quien no conoce los iconos los
  aprende por el nombre que cada nodo lleva al lado.
- `cuantasDeCadaTipo` y `cuantasUnidades` (`TipoDeUnidad.tsx`) se quedaron sin
  uso en pantalla y se borraron con sus pruebas.

## Alternativas descartadas

- **Llevar las medallas a `/cuenta`.** Sin cuentas configuradas `/cuenta` no tiene
  ni botón que lleve a ella, y las medallas existen sin cuenta: se habrían quedado
  sin sitio para la mayoría.
- **Medallas abiertas en ancho y plegadas en estrecho**, como estaban. Eran dos
  copias, y en ancho seguían siendo quince renglones al lado de la acción.
- **Pasar la frase de «Empiezo por» a ayuda del campo.** Seguía siendo un párrafo
  entre la meta y el camino para algo que se ve al elegir: lo de antes sigue
  abierto en el camino.
- **Dejar los resúmenes de todos los cursos a 16 px.** Diez párrafos convertían el
  camino en un folleto; el que se lee es el del curso que tienes abierto.
- **Reservar el hueco del muñeco en toda la columna en estrecho**, como la unidad
  (`HUECO_DEL_TUTOR`). A 390 le quitaba al camino 84 px, y los títulos de las
  unidades, que van al lado de un zigzag, se cortaban a la mitad. Basta con
  apartar los renglones que se leen.
