# ADR 0148 — Los planes dicen la diferencia

Fecha: 2026-10-27 · Estado: aceptada · Matiza a
[ADR 0104](./0104-el-plan-pro-se-replantea.md) y
[ADR 0122](./0122-lo-que-se-lee-va-al-cuerpo.md); aplica el
[ADR 0142](./0142-menos-chapa.md)

## Contexto

`/planes` tenía unas 620 palabras a la vista para decir tres cosas: qué cuesta cada
plan, qué trae y qué hay sin pagar. Lo mismo se contaba tres veces:

- Las dos tarjetas de pago llevaban **las siete filas enteras**, con ✓ o —, y
  Medio repetía las cinco de Básico con un «nuevo» en las dos que añadía. Para
  saber qué se pagaba de más había que buscar las marcas.
- Debajo, dos párrafos —«Sin pagar nada» y «Lo que se paga»— volvían a enumerar
  lo gratis y lo de pago, y «Dudas» lo contaba una tercera vez, abierto.
- El cupo salía exacto: «1922 preguntas al profesor al mes, hasta 310 en un mismo
  día». Es una división de verdad (`monthlyAiRequests`), pero un número así suena
  a inventado justo por exacto.
- El sello «El que recomendamos» era latón relleno, la firma de la acción, encima
  de una tarjeta cuya acción era el botón de abajo.

## Decisión

1. **El gratis es la primera tarjeta**, con lo que tiene: lo que no es un permiso
   —el afinador, la rueda, componer, grabar, el Grado Elemental— y lo que sí
   (`can('gratis', …)`), y su cupo «con una cuenta». Sin haber entrado lleva a crear
   la cuenta; con la sesión abierta, o en una copia sin cuentas, es «el que tienes».
2. **Cada tarjeta de pago dice lo que añade a la de su izquierda**: «Todo lo de
   Gratis, y:» y las filas que suma; «Todo lo de Básico, y:» y las dos de Medio.
   Sale de la tabla de permisos, como antes; lo que cambia es que se resta.
3. **El cupo se redondea hacia abajo a dos cifras desde cien** (`cupoRedondo`):
   «Unas 190», «Unas 1900». Hacia abajo para no prometer una pregunta que el
   servidor no dé; por debajo de cien, entero. El tope del día sale de la tarjeta:
   lo dice el mensaje cuando se agota.
4. **Lo de pago, en una frase** debajo de las tarjetas: lo que se paga es la IA y
   por qué. Los dos párrafos se van.
5. **Las dudas, plegadas**, cada una en un `Disclosure`, como en la portada. Se
   quedan dos; «¿Hace falta pagar para probarlo?» la contesta ya la tarjeta del
   gratis.
6. **El sello del recomendado, en contorno** (borde de latón sobre la superficie).
7. La cabecera compacta, como el resto de la aplicación (0142).

Medido con el mismo guion que el diagnóstico: de unas 620 palabras a la vista a
menos de 250.

**Revisado el 30-10-2026:** en estrecho, y solo para quien no paga, **el
recomendado va primero** a la vista (`max-lg:order-first`): a 390 «Elegir Medio»
quedaba bajo el pliegue. El orden del documento sigue siendo de menos a más, que
es como se entiende «Todo lo de Básico, y:». Y la rejilla llega a 96 rem: con
`max-w-6xl` sobraban 240 px a la derecha a 1440.

## Consecuencias

- La fila fija de ✓ y —, que se puso para comparar mirando en horizontal, se va.
  Comparar ahora es leer de izquierda a derecha lo que cada una suma; ninguna
  prestación sale en dos tarjetas, y un test lo comprueba.
- Las tres tarjetas son lo único con relieve de la pantalla: aquí la caja es lo
  que se compara (decisión 3 del rediseño).
- El cupo exacto sigue a la vista donde se gasta: en la cuenta («te quedan 61 de
  67») y en el mensaje del tope.

## Alternativas descartadas

- **Dejar el gratis fuera de las tarjetas, como decía el 0104.** «La decisión es de
  dos» era verdad, pero el gratis contado en prosa ocupaba más que una tarjeta y se
  repetía en tres sitios. Como tarjeta no se elige —no tiene botón de pago— y se
  compara con las otras.
- **Mantener la lista entera en cada tarjeta, sin los «nuevo».** Sin las marcas
  no se sabe qué añade Medio, que es la pregunta de quien duda entre los dos.
- **Una tabla de comparación (filas por prestación, columnas por plan).** Es la
  forma clásica, pero a 390 px tres columnas de ✓ no caben con el nombre de la
  prestación, y la tabla vuelve a enseñar cada cosa tres veces.
- **Redondear al entero más cercano o decir «casi 200».** Hacia arriba promete
  preguntas que no hay; «casi» es igual de vago y más largo.
- **Quitar las dudas.** La del audio es la que más frena y la contesta el código
  (el sonido no sale del equipo); plegadas no estorban.
