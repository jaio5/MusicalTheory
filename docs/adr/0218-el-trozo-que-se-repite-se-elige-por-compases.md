# ADR 0218 — El trozo que se repite se elige por compases

Fecha: 2026-12-16 · Estado: aceptada · Amplía:
[ADR 0207](./0207-tocar-canciones-la-tablatura-corre-con-el-video.md)

## Contexto

En `/tocar`, repetir un trozo era pulsar «Desde aquí» y «Hasta aquí» mientras
sonaba el vídeo. El trozo empezaba y acababa donde caía el dedo: a mitad de un
compás, con el principio comido o con una nota de más al final, y no había forma
de corregirlo sin volver a marcarlo. Quien ensaya piensa en compases —«del 5 al
8»—, y la tablatura ya dice por cuál va.

## Decisión

**El trozo son compases enteros, los dos extremos dentro.**

- **«Desde este compás» y «Hasta este compás»** marcan el que suena. Con uno solo
  pulsado ya se repite ese compás; si un extremo cruza al otro, se lo lleva
  consigo. Se puede marcar antes de pedir el vídeo.
- **Cada extremo se corrige de compás en compás** con dos botones, sin escribir
  nada: en un teléfono un campo de número pide teclado y tapa la tablatura.
- **Cuándo suena cada compás lo calcula el dominio** (`tiemposDeLosCompases`, en
  `core/tutorial`) con las pasadas y los tempos que da alphaTab, y la hoja lo
  enseña como `compasesEnMs`. El fotograma sigue comparando milisegundos de la
  tablatura, como antes.
- **De un compás que el fichero repite vale la primera pasada**, y uno que no
  suena nunca no entra en el trozo.

## Alternativas descartadas

- **Dejar también «Desde aquí» y «Hasta aquí».** Dos maneras de marcar lo mismo
  en un panel que ya lleva la coincidencia, y la suelta es la que cortaba mal.
- **Escribir los números de compás.** Más rápido para un trozo lejano, pero pide
  teclado y un campo que aguante estar a medias; con los dos botones del compás
  que suena y la corrección de uno en uno se llega igual.
- **Marcar arrastrando sobre la tablatura.** Es lo que hace un editor, y alphaTab
  sabe; pero la tira corre sola bajo la marca y un arrastre sobre ella compite con
  desplazarla.

## Consecuencias

- El trozo ya no puede empezar a mitad de compás: una anacrusa se ensaya cogiendo
  el compás de antes.
- Los tiempos salen del tempo escrito en el fichero. Si la coincidencia con el
  vídeo está mal puesta, el trozo cae igual de mal que la tablatura.
- **Mirándolo con un vídeo de verdad salió un fallo que ya estaba**: al pararse,
  alphaTab le pide al medio que vuelva al golpe que sonaba, y YouTube se para un
  instante a cargar tras cada salto. El salto al principio del trozo se deshacía
  solo, y mover la barra del vídeo mientras sonaba, también. La hoja ya no le pasa
  al medio lo que alphaTab pide mientras se le para: manda el vídeo.
- Comprobado en un navegador, con YouTube sonando y un MusicXML de ocho compases
  con un cambio de tempo a mitad del tercero: los compases caen donde dice la
  cuenta, el trozo del 2 al 3 vuelve del 0:06 al 0:02 dos veces seguidas y la
  barra del vídeo obedece. Y con un Guitar Pro hecho aquí, de cuatro compases con
  los dos primeros repetidos: suenan 1, 2, 1, 2, 3 y 4, y el tercero empieza en el
  0:08, que es lo que da la cuenta. No está probado con un Guitar Pro de los que
  circulan, en un teléfono ni en Safari.
- **Un MusicXML sin tablatura —solo pentagrama— no pintaba nada** y no lo decía:
  la tira pide tablatura y esa pista no tiene cuerdas. A una pista sin cuerdas se
  le pinta ahora su pentagrama (`abrirLaHoja` lo mira antes de pintar). A la
  batería de un Guitar Pro también, que trae afinación y no por eso tiene
  tablatura: comprobado con ese mismo fichero.
