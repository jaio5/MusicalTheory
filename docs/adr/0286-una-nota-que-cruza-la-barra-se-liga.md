# ADR 0286 — Una nota que cruza la barra se liga en la hoja

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0064](./0064-la-partitura-se-parte-en-sistemas.md)

## Contexto

Una nota del punteo es un inicio y una duración, una de las siete que tienen
figura (`melody.ts`). La partitura la dibujaba con esa figura donde empieza,
durase lo que durase lo que le quedaba al compás: una blanca en el cuarto pulso
de un cuatro por cuatro dejaba a la vista un compás con cinco pulsos y otro con
tres. El MusicXML que se exporta ya la partía y la ligaba; la pantalla no.

## Decisión

**La hoja escribe la nota hasta la barra con la figura que cabe y la sigue al
otro lado con otra cabeza, unidas por un arco** (`trozosLigados` en `melody.ts`,
`Staff.tsx`). Se parte en cada barra que cruza; dentro del compás, cada trozo es
la figura más larga que cabe. El arco va del lado contrario a la plica y, si el
trozo cae en otro renglón, se parte: sale hasta el final del suyo y entra por el
principio del siguiente.

**Es cómo se escribe, no lo que se guarda.** La nota sigue siendo una: lo que se
nombra, se coge, se mueve y suena es la nota entera, y las cabezas ligadas son
dibujo —sin nombre para el lector de pantalla y sin recoger el puntero—.

## Alternativas descartadas

- **Guardar dos notas ligadas en el modelo.** Mover una obligaría a mover la
  otra, borrar una dejaría media nota, y el sonido, la tablatura y el MIDI
  tendrían que volver a juntarlas. La ligadura es de la escritura, no de lo que
  suena.
- **Partir también dentro del compás por pulsos** —una blanca en el segundo pulso
  y medio—. Es como se escribe con rigor, pero llena de arcos un punteo
  sincopado y aquí nadie lee a primera vista; se parte solo donde el compás
  mentía.
- **Dejarla como estaba.** Se leía, pero la cuenta del compás no salía, y lo que
  se exporta ya decía otra cosa que la pantalla.

## Consecuencias

- La cabeza que se coge es la primera, y su figura ya no dice sola cuánto dura
  la nota: lo dicen las ligadas y el nombre («2 pulsos»).
- Sigue sin haber tresillos: la rejilla es de un cuarto de pulso.
- Una nota de más de una redonda sigue sin poder guardarse; la toma la parte en
  dos iguales.
- Mirado en Chromium a 1280 de ancho con una blanca en el cuarto pulso. El arco
  partido entre renglones lo cubren las pruebas, no se ha mirado en pantalla.
