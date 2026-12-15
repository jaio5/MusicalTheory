# ADR 0214 — Quien sube un audio dice si es una canción entera

Fecha: 2026-12-15 · Estado: aceptada · Amplía:
[ADR 0154](./0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md) · Se apoya en:
[ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
y [ADR 0205](./0205-una-toma-de-power-chords-solo-busca-quintas.md) (lo que el
motor no distingue se dice antes)

## Contexto

«Subir un audio», en Ideas, lee los acordes de un fichero con el motor en
diferido, que está hecho y medido para una guitarra sola. Lo que se sube puede ser
también una canción grabada: voz, banda, piano.

Medido con voz y piano de verdad (Winterreise, `docs/MEDIR.md`), el motor de serie
escribe bien la tríada el 37 % del tiempo: el parecido mínimo de 0,7 deja sin
escribir dos tercios de la grabación y la melodía adorna lo demás con séptimas que
no están. Con el ajuste `PARA_UNA_MEZCLA` —solo mayores y menores, parecido mínimo
de 0,5— llega al 64 % en el conjunto ciego. Ese ajuste existía y no lo usaba
ninguna pantalla.

El mismo ajuste, con una guitarra sola, escribe setenta acordes por minuto en un
punteo donde el de serie escribe dieciocho.

## Decisión

**Antes de elegir el fichero se dice qué suena: «Una guitarra sola» o «Una canción
entera».** La canción entera se lee con `PARA_UNA_MEZCLA`; la guitarra, como
siempre.

- **De partida, la guitarra**: es lo que este origen leía y lo que el motor tiene
  medido con más tomas.
- **La tonalidad de la canción sigue yendo como pista en los dos casos.** Medido
  en el conjunto de ajuste con la tonalidad anotada de cada grabación: 65,8 % de
  tríada por tiempo con ella y 65,1 % sin ella. No estorba.
- **Se dice antes y no después**, porque el análisis empieza al elegir el fichero.
  Cambiar de opinión es elegir otra vez el fichero.
- «Grabarla ahora» no pregunta: lo que entra por el micro es la guitarra de quien
  toca.

## Alternativas descartadas

- **Leer siempre con el ajuste para mezclas.** Estropea lo que ya iba: un punteo
  de guitarra sale con cuatro veces más acordes.
- **Que el motor adivine qué suena.** No hay nada medido que lo separe, y
  equivocarse es elegir el peor de los dos ajustes sin que nadie lo vea. Es lo
  mismo que con los power chords (ADR 0205): lo que el croma no distingue lo dice
  quien toca.
- **Analizar con los dos y enseñar los dos.** El doble de espera —hasta un minuto
  en un teléfono con cinco minutos de audio— para que quien sube tenga que elegir
  igual, y sin saber con qué criterio.
- **Otro motor para canciones** (uno entrenado). No se ha podido medir ninguno
  aquí, y el audio no sale del dispositivo: tendría que correr en el navegador.

## Consecuencias

- Una canción con voz subida a Ideas pasa de leerse con el 37 % medido al 64 %,
  **en voz y piano**. Con pop o rock no hay cifra: no hay conjunto abierto con
  audio y acordes, y no se ha comparado con ningún otro programa.
- Lo que sale sigue pasando por la revisión de `RevisarLaCancion` antes de pedir
  ideas: un 64 % no se da por bueno sin mirarlo.
- Si quien sube se equivoca de opción, lee peor y nadie se lo dice.
