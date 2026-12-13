# ADR 0145 — Lo que no se puede hacer todavía no se ve

Fecha: 2026-10-27 · Estado: aceptada · Aplica a `/componer` el
[ADR 0142](./0142-menos-chapa.md) y matiza el
[ADR 0084](./0084-lo-que-trabaja-no-se-apaga-y-el-foco-se-mueve-a-mano.md)

## Contexto

Con la canción en blanco, la barra del lienzo (`features/arrange/BarraDelLienzo.tsx`)
enseñaba «Escuchar la canción», «MIDI» y la frase «sin nada todavía». Los dos
botones seguían la regla del 0084, **un botón no nace apagado por lo que falta**:
iban en `quiet`, se pulsaban y el aviso de debajo decía «todavía no hay nada que
escuchar». Eran tres cosas sin nada que hacer delante de la única que sí se
hace al llegar, que es pulsar el primer acorde de «Para empezar».

Dentro de esa misma zona había más texto del que se mira con la guitarra en las
manos: en Tocando, un párrafo de cuarenta y cinco palabras sobre tomas
separadas, el rótulo «Qué vas a tocar» encima de un segmentado que ya se explica
solo, «Volumen del clic» como una frase aparte y «El sonido no sale de tu
equipo», que ya dicen la portada y la privacidad.

## Decisión

**Lo que no tiene sobre qué actuar no se pinta hasta que lo tiene.** «Escuchar la
canción», «MIDI» y la medida en compases salen con el primer pulso de la
canción, y «Escuchar» sale ya en latón, que es cuando escuchar es la acción.

El 0084 sigue en pie para lo que **sí** está a la vista: un botón que se ve no se
apaga, se pulsa y dice qué falta. Esconder no choca con eso, porque lo que no se
ve no promete nada. La línea entre las dos cosas es si el botón puede servir con
lo que hay en la pantalla: un formulario a medias se puede terminar, y una canción
sin acordes no se puede escuchar desde la barra.

En Tocando, la explicación queda en una línea («Al parar, lo tocado entra en la
canción»), el segmentado va sin rótulo visible —el grupo conserva su nombre para
el lector— y el volumen va pegado a «Con clic» sin frase propia, con el nombre en
el deslizador.

## Alternativas descartadas

- **Dejar «Escuchar» y «MIDI» en `quiet` con su aviso**, como estaban. Cumplía el
  0084 al pie de la letra, pero era chapa: dos botones que, pulsados, solo sabían
  decir que no había nada.
- **Apagarlos con `disabled`.** Es lo que el 0084 prohibió por buenas razones: gris
  no dice qué le pasa, y un botón apagado sigue pidiendo atención.
- **Plegar la explicación de Tocando en un `Disclosure` «Cómo se graba».** Cabía,
  pero lo que contaba —primero la rítmica, luego el punteo— ya lo dice el
  segmentado con su frase de debajo. Una línea basta y no añade un mando.
- **Plegar el volumen en un desplegable al lado de «Con clic».** Un control más que
  abrir para algo que se toca tocando; pegado al conmutador, sin rótulo, ocupa lo
  mismo que la frase que se quitó.

## Consecuencias

- La barra del lienzo en blanco es el segmentado de la vista y «+ Parte».
- `ArrangeCanvas.test.tsx` comprueba que en blanco no hay «Escuchar» ni «MIDI» y
  que salen con el primer acorde.
- Si un día la barra gana otro botón que actúa sobre la canción entera, sigue la
  misma regla: nace con la canción, no antes.
