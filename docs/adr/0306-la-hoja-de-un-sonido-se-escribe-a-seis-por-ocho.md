# ADR 0306 — La hoja sacada de un sonido se escribe a seis por ocho si se pide

Fecha: 2026-12-26 · Estado: aceptada · Amplía:
[ADR 0302](./0302-la-hoja-de-un-sonido-se-escribe-a-tres.md) y
[ADR 0303](./0303-a-tres-el-tempo-se-cambia-tambien-en-tresillo.md)

## Contexto

La hoja de acordes que «Tocar» saca de un vídeo o un sonido propio se escribía a
cuatro o, pidiéndolo, a tres por cuatro (adr/0302). Una canción a seis por ocho
no tenía sitio: a cuatro salía con dos compases suyos en cada uno, y a tres con
la barra a mitad de compás si el tempo leído era el de la corchea. El ADR 0302
lo dejó fuera porque pedía decidir qué es un pulso en la hoja.

## Decisión

**«Escribirla a seis por ocho» escribe la hoja con dos pulsos por compás, y cada
pulso es una negra con puntillo.**

- **El pulso es el que se marca con el pie.** La hoja pinta un golpe por pulso,
  y en un seis por ocho son dos por compás (`CompasDeLaHoja` vale 2,
  `PULSOS_DEL_SEIS_POR_OCHO`). La barra se busca igual que en los otros
  compases, cada dos pulsos (`anacrusaDe`).
- **El fichero lleva su cifra y su figura**: `\ts (6 8)` y cada golpe con
  puntillo (`compuesto`, en `hojaDeAcordes`).
- **El tempo va de dos en dos.** El Guitar Pro guarda negras por minuto en
  números enteros —probado: un 97,5 se reabre como 97—, y una negra con
  puntillo es negra y media. Con un tempo par la cuenta sale entera y la hoja no
  se corre respecto al sonido; un tempo impar se va al par de al lado
  (`hojaDeLoOido`).
- **El mando deja de ser un interruptor**: «¿Va a otro compás?» ofrece los dos
  compases en que no está escrita, de «Escribirla a cuatro», «Escribirla a tres»
  y «Escribirla a seis por ocho».
- **El tresillo del tempo se ofrece también aquí** (adr/0303): quien saca el
  tempo de un seis por ocho sigue a veces la negra, que va una vez y media más
  deprisa que el pulso.

## Consecuencias

- Los tests cubren las cuatro piezas: los pulsos y el tempo par, la barra, el
  texto del fichero y el mando.
- Mirado en Chromium, a 1280 y a 390, con un sonido de senos a seis por ocho con
  el pulso a 80: el tempo se leyó a 120 —la negra—, «Dos tercios» lo dejó en 80
  y la hoja se pintó con su 6/8 y doce compases de dos golpes con puntillo, sin
  errores en la consola.
- La hoja pintada dice el tempo en negras (♩ = 120) y la frase de la pantalla en
  pulsos (80): son el mismo tempo dicho de dos maneras.
- Redondear al par mueve el tempo hasta un pulso por minuto, el doble que en los
  otros compases. Si la hoja se va corriendo, se corrige en «Que coincidan».
- No se ha probado con una canción de verdad a seis por ocho ni con oídos
  ajenos. El doce por ocho y el nueve por ocho no están.

## Alternativas descartadas

- **El pulso en la corchea, con seis golpes por compás.** Es lo que cifra el
  compás, pero la corchea de un seis por ocho corriente pasa de 220 por minuto,
  que es más de lo que se escribe (`TEMPO_MAXIMO`) y de lo que saca el motor, y
  seis rasgueos iguales por compás no es como se toca.
- **Escribirlo como un dos por cuatro**, con negras sin puntillo. El tempo
  quedaría entero siempre, pero la hoja diría un compás que no es, y quien lea
  la tablatura contaría en dos y no en tres.
- **Guardar el tempo con decimales.** alphaTex lo admite; el Guitar Pro que sale
  de él, no.
- **Leer el compás del sonido.** Sigue descartado por lo mismo que en el
  ADR 0302: no hay tomas con el compás anotado que el motor no haya visto.
