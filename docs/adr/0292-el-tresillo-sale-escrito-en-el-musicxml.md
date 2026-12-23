# ADR 0292 — El tresillo sale escrito en el MusicXML

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0197](./0197-la-partitura-sale-en-musicxml.md) y
[ADR 0291](./0291-el-tresillo-de-corcheas-se-escribe.md)

## Contexto

La corchea de tresillo se escribe en la hoja (adr/0291), pero el MusicXML la
llevaba a la semicorchea más cercana: quien abría la canción en su programa de
partituras encontraba otra música —semicorchea, semicorchea con silencio,
semicorchea— donde había escrito un tresillo. El fichero contaba cuatro
divisiones por negra (adr/0197), y un tercio de pulso no es un número entero de
esas.

## Decisión

- **La negra son doce divisiones**, siempre: la semicorchea mide tres y la corchea
  de tresillo, cuatro. Las figuras de antes miden el triple y se escriben igual.
- **Cada nota va en su rejilla**: la de tresillo se redondea a tercios de pulso y
  las demás a semicorcheas, como hasta ahora.
- **La corchea de tresillo sale como `eighth` con su `time-modification` de tres
  en dos**, y el corchete (`tuplet`) se abre en la primera figura de tresillo del
  pulso y se cierra en la última.
- **El pulso que lleva un tresillo se corta por sus dos lados**, así que el
  silencio que lo completa es de tresillo y queda dentro del corchete: una sola
  nota de tresillo sale con sus dos silencios.
- **El pico entre un tercio y una semicorchea va sin figura**: una o dos
  divisiones que ninguna figura mide —pasa si en el mismo pulso se mezclan una
  nota de tresillo y una de las de siempre— se escriben solo con su duración,
  que MusicXML admite, para que el compás siga sumando.

## Alternativas descartadas

- **Dejarlo en semicorcheas.** Es escribir otra música en el fichero que se
  lleva uno fuera, justo donde se va a leer con más cuidado.
- **Doce divisiones solo si la canción tiene algún tresillo.** Dos ficheros
  distintos para la misma canción según una nota, y dos caminos que probar; el
  número de divisiones no lo ve nadie.
- **Escribir el pico con fusas o con un grupo anidado.** Un tercio menos un
  cuarto de pulso no es ninguna figura: habría que inventar una escritura para
  un caso que en la hoja ya se ve raro.
- **Dejar que el silencio de tresillo caiga donde lo deja el reparto.** Salía al
  principio del hueco, en otro pulso que el de la nota: el corchete quedaba
  partido en dos.

## Consecuencias

- Solo el tresillo de corcheas, como en la hoja.
- La IA lo sigue leyendo en semicorcheas; la tab en texto lo escribe en tres
  columnas (adr/0293).
- Comprobado leyendo el fichero con alphaTab, que es quien lo abre en `/tocar`:
  un compás con tres corcheas de tresillo, una suelta y una corchea normal sale
  con sus figuras de tres en dos de 320 ticks cada una, los silencios de tresillo
  dentro de su pulso y el compás entero. **No se ha abierto en MuseScore ni en
  otro programa de partituras.**
