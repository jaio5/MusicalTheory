# ADR 0159 — Los avisos de la lección son música y callan con el micro

Fecha: 2026-10-30 · Estado: aceptada · Aplica:
[ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md) (el micrófono es uno)

## Contexto

La lección nueva de `/aprender` corrige con «Comprobar» y una hoja de respuesta, y
hasta ahora no sonaba nada: ni al acertar, ni al acabar, ni al cerrar la unidad.
Un aviso sonoro refuerza el acierto sin tener que mirar, que es lo que pasa con
la guitarra en las manos. Pero esta aplicación **escucha**: en los pasos de tocar
el micro está abierto, y lo que suene por el altavoz entra por él.

## Decisión

**Tres avisos musicales, encendidos por defecto, con un interruptor; el fallo no
suena; y callan mientras el micro escucha.**

| Momento        | Suena                                      | Dura    |
| -------------- | ------------------------------------------ | ------- |
| Acierto        | Tercera mayor ascendente: tónica, mediante | ≈ 0,7 s |
| Lección hecha  | V → I, rasgueados                          | ≈ 1,3 s |
| Unidad cerrada | I → IV → V → I, rasgueados                 | ≈ 1,9 s |

- **Suenan con la cuerda pulsada de la casa** (Karplus-Strong, la de la guitarra
  sintética, que pasa a `audio/cuerda-pulsada.ts`), no con osciladores. En la
  tonalidad que se le dé (Do si no), con la tónica entre el Sol grave y el Fa
  sostenido del centro. Son giros que el temario enseña: el acierto es un
  intervalo y el final es una cadencia.
- **El volumen, por debajo de la nota de referencia** (`VOLUMEN_DE_LOS_AVISOS`,
  0,16, con el peso de cada acorde repartido entre sus cuerdas).
- **Un solo `AudioContext`** para todos, creado en el primer aviso, que viene de
  una pulsación. Si el navegador tarda más de 250 ms en dejar sonar —sin
  pulsación previa no resuelve hasta la siguiente—, el aviso ya no suena.
- **Con el micro abierto, nada.** `audio/avisos-sonoros.ts` no puede preguntar a
  `state/`, así que quien lo crea le pasa `microAbierto`: `state/avisos-sonoros.ts`
  le da `entradaActiva() !== null`, la fuente única del micro. Se mira al pedirlo
  y otra vez justo antes de programar.
- **El interruptor** se guarda en `localStorage` como el tema
  (`caos-ordenado:avisos-sonoros`), y solo se guarda el «no». Lo leen las
  pantallas con `useAvisosSonoros()`.
- **El sonido nunca es el único canal**: la hoja de respuesta dice con texto y
  forma si fue bien o mal.

## Alternativas descartadas

- **Sonidos de efecto** (un «ding», un acorde de sintetizador). Son lo de
  cualquier aplicación y no enseñan nada; aquí cada aviso es un intervalo o una
  cadencia que el alumno acabará nombrando. Y un pitido de seno corto es lo que
  más se parece a una nota afinada sin serlo.
- **Sonar también al fallar** (la tónica sola, suave). Un sonido de fallo, por
  suave que sea, se oye como castigo, y quien falla tres veces seguidas lo oye
  tres veces. El fallo ya lo dice la hoja, y lo fallado vuelve al final de la
  lección.
- **Apagados por defecto.** Casi nadie busca un interruptor para encender algo que
  no sabe que existe, y sin probarlo no se puede decidir si gusta. Se apagan con
  un toque, y se queda apagado.
- **Filtrar el aviso de lo que escucha el micro**, como se hizo con el clic del
  metrónomo. El clic es ruido y se distingue; un aviso son notas de guitarra
  afinadas, indistinguibles de las que se tocan.
- **Bajar el volumen con el micro abierto** en vez de callar. Cualquier nivel que
  se oiga llega al micro, y a un metro el motor de tono lo lee.

## Consecuencias

- En los pasos de tocar no hay aviso de acierto: lo que se toca ya suena.
- `audio/guitarra-sintetica.ts` usa la cuerda de `cuerda-pulsada.ts` y reexporta
  `aleatorio`; las tomas sintéticas no cambian.
- Lo vigilan `audio/avisos-sonoros.test.ts` (las notas de cada aviso, un solo
  contexto, el micro abierto, el navegador que tarda) y
  `state/avisos-sonoros.test.tsx` (el interruptor, encendido de partida, y que
  apagado o con el micro abierto no suena).
