# ADR 0241 — La IA cambia el papel de una parte y la repite en otro sitio

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0216](./0216-la-forma-son-dos-cambios-mas-ordenar-y-vueltas.md)

## Contexto

De la forma, «Pregúntale por tu canción» sabía ordenar las partes y cambiar sus
vueltas (adr/0216). No sabía hacer dos cosas que se piden igual de a menudo:
«haz que esto sea el estribillo» y «repite el estribillo después de la segunda
estrofa». Las dos quedaron descartadas allí por lo mismo: el prompt iba en su
tope, 2.300 tokens de 2.300, y subirlo es una decisión de precio. El 21 de
diciembre de 2026 se decidió subirlo.

## Decisión

**Dos operaciones más de `cambios`**, con las reglas de las otras seis: el modelo
dice cuál, el dominio la comprueba, la frase la escribe la aplicación con la
canción de ahora y nada cambia hasta «Hacerlo».

- **`papel`**, con `parte` y `papel`: uno de los ocho de `SectionRole`, distinto
  del que tiene. Al hacerlo se usa `setPartRole`, así que una parte con el nombre
  que le puso la aplicación pasa a llamarse como su papel, y la que nombró una
  persona conserva su nombre. Se lee «Que «Parte 2» haga de estribillo».
- **`repetir`**, con `parte` y `tras`: **una copia** de la parte, puesta detrás de
  otra (`copyPart`, en `core/music/arrangement.ts`). Es otra parte, con sus
  identificadores: el lienzo no tiene partes que sean la misma en dos sitios, y lo
  que se cambie luego en una no cambia la otra. No pasa detrás ni delante de sí
  misma —eso son sus vueltas— ni con el lienzo lleno. Se lee «Repetir «Coro»
  detrás de «Estrofa 2», como una parte más».
- Dos papeles de la misma parte se pisan: vale el primero.
- En el esquema, `papel` y `tras` van sin enumerar, como los grados de un cambio:
  los comprueba el contrato y el que no valga se tira.

**El tope de la entrada sube de 2.300 a 2.380 tokens**, no a 2.400. El peor prompt
medido es de 2.371 (`server/prompts.test.ts`). Y 2.380 es justo hasta donde una
pregunta por la canción sigue gastando **dos preguntas del cupo** con todos los
modelos de la tabla: con un token más gastaría tres con casi todos, también con
el que hay puesto. Así los cupos de los planes no cambian. Lo vigila
`cost.test.ts`.

## Consecuencias

- Lo que cuesta como mucho una pregunta por la canción sube lo que cuestan ochenta
  tokens de entrada: con `gpt-6-luna`, de 1.256 a 1.272 millonésimas de dólar. Los
  cupos mensuales y diarios de los tres planes son los mismos, antes y después,
  con los doce modelos de la tabla.
- Quedan nueve tokens de sitio en el prompt. La próxima frase no cabe sin pasar a
  tres preguntas del cupo.
- **Sin examinar contra un modelo de verdad**: no se sabe si propone estas dos
  cuando se le piden ni si escribe papeles que no existen. El que escriba se
  tira: sale un cambio menos, no un cambio mal hecho.
- Una canción guardada no cambia, y lo que se hace se deshace como los demás
  cambios.

## Alternativas descartadas

**Subir a 2.400, redondo.** Cabía con más holgura, y hacía que cada pregunta por
la canción gastase tres del cupo en vez de dos con casi todos los modelos: un
tercio menos de preguntas por veinte tokens de margen.

**Una parte que sea la misma en dos sitios**, de modo que cambiar el estribillo
cambie todos. Es lo que hace un programa de partituras con sus repeticiones, y es
otro modelo de canción: el lienzo, la partitura, el reproductor y lo guardado
cuentan con que cada parte está una vez (descartado ya en el adr/0216).

**Enumerar los papeles en el esquema.** Ata la respuesta y ocupa unos veinte
tokens que no hay; el contrato ya tira el que no existe.

**Recortar otras frases del prompt para no subir el tope.** Descartado en el
adr/0216: cada recorte cambia cómo contesta sin que se pueda medir sin gastar.
