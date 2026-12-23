# ADR 0293 — En la tab en texto, el pulso de tresillo va en tres columnas

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0291](./0291-el-tresillo-de-corcheas-se-escribe.md)

## Contexto

La tab en texto escribe cada pulso en cuatro columnas de guiones, las
semicorcheas de la rejilla. Las tres corcheas de un tresillo (adr/0291) caen en
0, 1/3 y 2/3 del pulso, y redondeadas a cuartos salían en las columnas 0, 1 y 3:
dos pegadas y un hueco, que se lee como otro ritmo.

## Decisión

- **Un pulso que lleva alguna corchea de tresillo se escribe en tres columnas**,
  una por tercio, y los demás siguen en su rejilla.
- **Debajo de las cuerdas va una fila con un «3»** donde empieza cada pulso de
  tresillo, como en las tablaturas de texto de toda la vida. Una línea sin
  tresillos no lleva esa fila.
- Una nota de las de siempre que comparta pulso con un tresillo va al tercio más
  cercano.

## Alternativas descartadas

- **Doce columnas por pulso en toda la tab cuando hay un tresillo.** Todo cae
  exacto, pero un compás pasa de 17 a 49 caracteres y una línea de cuatro no cabe
  en ningún sitio donde se pegue una tablatura.
- **Doce columnas solo en el pulso del tresillo.** Ese pulso saldría tres veces
  más ancho que sus vecinos, que es decir que dura más.
- **Dejarlo en semicorcheas y avisar.** El aviso no arregla que lo escrito se lea
  mal.

## Consecuencias

- El pulso de tresillo es una columna más estrecho que los demás: las distancias
  ya no son exactas de un pulso a otro, y el «3» es quien lo explica.
- Un pulso que mezcle tresillo y semicorcheas pierde la semicorchea, que va a un
  tercio.
- Comprobado con pruebas sobre el texto exacto; no se ha pegado en ningún foro ni
  programa de tablaturas.
