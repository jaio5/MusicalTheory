# ADR 0280 — Las capas suenan también con una parte suelta, y se apagan con ella

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0278](./0278-las-capas-se-graban-encima-de-la-cancion.md)

## Contexto

El adr/0278 dejó las capas sonando solo con la canción entera: se graban sobre
ella, y su principio no es el de una parte. Pero lo que se hace al trabajar una
canción es escuchar una parte muchas veces, y ahí la voz grabada desaparecía.

## Decisión

**Al escuchar una parte suelta, cada capa entra por donde esa parte cae en la
canción entera** (`use-arrangement-player.ts`): el desfase de la capa más lo que
tarda la canción en llegar a esa parte (`tramosDe`).

**Y toda capa se apaga con lo que suena**, con un fundido de 0,4 s al acabar
(`FUNDIDO_DE_LA_CAPA_S`): sin él, tras una parte suelta la grabación seguía con
el resto de la canción. El fundido va en una ganancia aparte de la del volumen,
para que callar una capa a mitad no lo pise.

## Consecuencias

- La capa suena con la parte aunque la parte no sea la primera.
- Si la canción ha cambiado desde que se grabó —se movió una parte, se le
  añadieron compases—, la capa entra por donde la parte cae **ahora**, que puede
  no ser donde se tocó. No se detecta; se quita o se vuelve a grabar.
- La cola de la última nota de una capa dura como mucho 0,4 s más que la canción.
- Comprobado con tests sobre el reproductor de mentira; no está oído.

## Alternativas descartadas

- **Dejarlo como estaba.** La capa no se oye justo cuando más se repite una
  parte.
- **Cortar la capa en seco al acabar.** Chasca.
- **Guardar con la capa qué parte había en cada sitio.** Detectaría lo que ha
  cambiado, pero pide una identidad de lo grabado que hoy no hay (adr/0279).
