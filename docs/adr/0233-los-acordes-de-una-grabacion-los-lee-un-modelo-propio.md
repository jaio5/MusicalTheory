# ADR 0233 — Los acordes de una grabación los lee un modelo propio

Fecha: 2026-12-20 · Estado: aceptada · Amplía:
[ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
y [ADR 0156](./0156-el-diferido-elige-entre-todos-los-acordes.md)

## Contexto

El punto fuerte de la aplicación es tocar y que salga escrito. Con guitarras
acústicas de verdad (GuitarSet), el análisis de una grabación escribía bien la
tríada seis o siete veces de cada diez por tiempo, y lo decía poniendo «?» en casi
todo: el 97 % de lo escrito. Los ADR 0152 y 0156 probaron lo que se puede ajustar
—el bajo, separar percusión, los costes del Viterbi, otros vocabularios, croma
NNLS, basic-pitch— y concluyeron que **subir de ahí pide otra manera de oír, no
otro ajuste**: el croma funde las octavas y los armónicos de la quinta rellenan
la tercera.

El 20 de diciembre de 2026 se decidió entrenar un modelo propio, con tres
condiciones: que corra en el navegador, que se entrene con grabaciones de licencia
abierta y que se mida a ciegas.

## Decisión

**Los acordes de una grabación de guitarra los lee una red pequeña entrenada
aquí**, y las plantillas se quedan de respaldo.

- **Lo que mira** (`audio/espectro-por-semitonos.ts`): el espectro de cada
  ventana del diferido —16 384 muestras, salto de 4096— plegado a sesenta
  semitonos, de Do2 a Si6, sin fundir octavas. La red ve la ventana y ocho a cada
  lado: algo más de un segundo y medio.
- **La red** (`audio/modelo-de-acordes.ts`): dos capas ocultas de 512 y 256 y 109
  salidas —doce fundamentales por las nueve especies que ya escribía el diferido,
  y «nada»—. Es TypeScript sin dependencias. La secuencia se elige entera,
  cobrando cada cambio de acorde.
- **Los pesos** (`public/modelo-de-acordes.bin`): 669 KB, un byte por peso. Bajan
  del propio sitio la primera vez que se lee una grabación
  (`audio/pesos-del-modelo.ts`) y viajan al worker con las muestras. **Baja el
  modelo; el audio no sube.**
- **El respaldo** (`audio/acordes-de-una-grabacion.ts`): sin pesos —no hay red, el
  fichero es de otra versión— se lee con las plantillas de `offline-chords.ts`,
  como antes. También cuando se acota entre qué especies elegir: la toma de power
  chords ([adr/0205](./0205-una-toma-de-power-chords-solo-busca-quintas.md)) y la
  mezcla con voz, que el modelo no ha visto.
- **El entrenamiento** (`scripts/modelo-de-acordes/`): `exportar.ts` saca de un
  banco anotado el mismo espectro que calcula la aplicación, `entrenar.py` entrena
  con `numpy` y nada más, y `empaquetar.ts` escribe el fichero. Los punteos entran
  enteros como «nada»: el acorde anotado es la armonía de fondo, que no suena.
  Cada ventana se transporta al azar hasta seis semitonos, que quita el sesgo
  hacia las tonalidades del banco.

Se entrenó con los cuatro guitarristas de ajuste de GuitarSet (00 a 03, los dos
micros) y con Guitar-TECHS `P1_chords` menos las tandas «Set2». Los dos son
CC BY 4.0 y el crédito va junto al fichero, en `public/modelo-de-acordes.txt`.

## Lo medido

Con `pnpm medir:tomas`, que pasa por `acordesDeUnaGrabacion` con el fichero que se
sirve. **A ciegas**: los guitarristas 04 y 05 de GuitarSet, que no entraron en el
entrenamiento ni en ninguna elección del modelo. 120 tomas por micro, la mitad
acompañamientos y la mitad punteos:

| Micro    | Motor      | Exacto | Tríada | Tiempo exacto | Tiempo tríada | Con ? | Fallos con ? | Seguro y falso/min | En punteos/min |
| -------- | ---------- | ------ | ------ | ------------- | ------------- | ----- | ------------ | ------------------ | -------------- |
| U-87     | Plantillas | 54 %   | 67 %   | 48 %          | 57 %          | 98 %  | 96 %         | 0,6                | 9,2            |
| U-87     | Modelo     | 68 %   | 77 %   | 63 %          | 70 %          | 64 %  | 85 %         | 1,0                | 0,0            |
| Pastilla | Plantillas | 65 %   | 77 %   | 55 %          | 63 %          | 97 %  | 96 %         | 0,6                | 5,9            |
| Pastilla | Modelo     | 69 %   | 79 %   | 64 %          | 71 %          | 53 %  | 80 %         | 1,2                | 0,0            |

Se lee así: por tiempo, el acorde exacto pasa de la mitad a casi dos tercios; el
micro de aire, que era el peor, se pone a la altura de la pastilla; en un punteo
ya no se escriben acordes; y el «?» deja de estar en todo: marca la mitad o dos
tercios de lo escrito y sigue cayendo en cuatro de cada cinco fallos. **Lo que
empeora**: afirma en falso algo más, de 0,6 a 1,0–1,2 acordes por minuto.

El ciego de GuitarSet se había mirado una vez con las plantillas (adr/0152); para
el modelo es la primera lectura, hecha con los pesos ya congelados. Se leyó dos
veces con los mismos pesos —con y sin el final de cada acorde—, sin tocar nada
entre una y otra; la tabla es la segunda, que es lo que hace la aplicación.

Con las tandas «Set2» de Guitar-TECHS, que tampoco entraron —la misma eléctrica y
el mismo guitarrista que sí, con otras posiciones—: 96 % exacto y 97 % de tríada
por orden por el micro, frente a 93 y 96 % de las plantillas. Es un empate arriba,
no una cifra limpia: la guitarra es la misma.

La limpia con una eléctrica se midió después, con `P2_chords`, el segundo
guitarrista de Guitar-TECHS, que no entró en nada: 97 y 96 % exacto por orden
(ampli y línea) frente a 93 % de las plantillas, la tríada igual, y 0,7–0,8
afirmados en falso por minuto frente a 0,1–0,2 ([MEDIR.md](../MEDIR.md)).

Tarda menos: unos 14 ms por segundo de sonido, frente a 20–24.

## Alternativas descartadas

- **Entrenar solo con GuitarSet.** Con el guitarrista 03 apartado ganaba más en
  acústica (67 y 71 % de tríada por tiempo, frente a 62 y 66 % de las
  plantillas), pero con la eléctrica de Guitar-TECHS se hundía: 43 % donde las
  plantillas dan 94 %. No fallaba el timbre sino las especies: GuitarSet casi no
  tiene disminuidos, aumentados ni m7b5, y la red había aprendido que no existen.
  Por eso Guitar-TECHS entra en el entrenamiento, y deja de ser la medida limpia
  que era.
- **Que la red diga solo fundamental y tercera.** Acertaba la tríada igual, pero
  el exacto caía de 47 a 32 %: las séptimas que el diferido ya escribía se
  perdían.
- **No enseñarle los punteos.** Subía dos o tres puntos en los acompañamientos y
  escribía 35 acordes por minuto en un punteo, donde las plantillas escriben 7.
- **Redes más grandes o con más contexto** (768 de ancho, doce ventanas por
  lado): lo mismo, a una décima. Lo que limita son los datos —cuatro
  guitarristas—, no la red.
- **Entrenar también con los guitarristas del ciego.** Serían la mitad más de
  datos, pero los pesos publicados no tendrían ninguna cifra medida: se publica
  exactamente lo que se midió.
- **Un modelo ya entrenado por otros.** basic-pitch se probó en el ADR 0152 y no
  ganaba lo que cuesta; los de acordes que hay publicados se entrenan con
  canciones enteras y pesan decenas de megas.
- **PyTorch o TensorFlow para entrenar, y ONNX o TF.js para leer.** Habría que
  instalarlos, y en el navegador son megas de biblioteca para tres
  multiplicaciones de matrices.
- **Llevar los pesos dentro del JavaScript.** Los pagaría quien abre `/componer`
  para escribir a mano; como fichero aparte solo baja al leer una grabación.

## Consecuencias

- El motor **en vivo** no cambia: lo que se ve mientras se toca sigue saliendo de
  `chord-engine.ts`.
- El banco de medida mide lo que hace la aplicación; las plantillas solas se miden
  con `--plantillas`.
- Guitar-TECHS ya no sirve de medida limpia, salvo «Set2» y con la reserva dicha.
  El ciego de GuitarSet queda gastado también para el modelo: lo siguiente que se
  ajuste se mide con tomas propias.
- No está medido con una guitarra de quien la usa, con el micro de un teléfono ni
  con una eléctrica distorsionada. Con una voz o una banda encima no se usa.
- Volver a entrenar pide los bancos en `~/tomas-de-guitarra/` y `numpy`; los
  pasos están en [MEDIR.md](../MEDIR.md).
