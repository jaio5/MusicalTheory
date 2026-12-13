# ADR 0153 — Ideas es un espacio de componer

Fecha: 2026-10-30 · Estado: aceptada · Completa:
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)
(la pantalla que usa su contrato) · Matiza:
[ADR 0034](./0034-tres-maneras-de-escribir-la-misma-cancion.md) (son cuatro
entradas),
[ADR 0150](./0150-el-marco-de-componer-en-un-solo-sitio.md) (Salidas sale del
raíl) y [ADR 0145](./0145-lo-que-no-se-puede-hacer-no-se-ve.md) (lo que se enseña
sin plan)

## Contexto

Pedir ideas a la IA era la quinta cosa del raíl de `/componer`, con el nombre
«Salidas», y en un teléfono vivía dentro de «Más». Se abría en el área de abajo:
a 1440 × 900, 255 px, el 28 % del alto, debajo del lienzo. Antes de ver una idea
había siete mandos y tres párrafos, y tres botones de latón seguidos. Contestaba
en teoría —grados romanos, «Sin IA ·» en cada título— y el candado prometía dos
cosas falsas: que se proponía el punteo y que se mandaba la canción entera.

El ADR 0151 dejó el contrato: `rumbo`, `inspiracion`, el texto libre, y una
respuesta escrita en llano por el dominio, con `origen`, `motivo`, `leidoComo` y
`aviso`. Faltaba la pantalla, y decidir dónde va.

El usuario decidió el 30 de octubre de 2026:

1. **Un cuarto espacio, «Ideas»**: Tocando · Escribir · Ideas · Ensayar. No es el
   de entrada, y Escribir empuja a él cuando hay cuatro compases.
2. **La tablatura es de los acordes, con un rasgueo por estilo.**
3. **Quien no tiene el plan Medio ve la pantalla y una idea de ejemplo sobre su
   canción**, construida en el navegador con el dominio, sin llamar a la ruta.

## Decisión

### El espacio

- **`EspacioDeTrabajo` gana `ideas`**, entre Escribir y Ensayar. Los atajos siguen
  a la fila: `3` es Ideas y Ensayar pasa al `4`. Lleva su reparto de fábrica como
  los otros, aunque no lo pinte, para que un atajo de plegar pulsado allí no toque
  el reparto de otro.
- **Ideas no tiene raíl ni áreas**: es una columna de lectura (`max-w-3xl`) que se
  desplaza entera, con la cabecera de componer encima. En un teléfono, lo que
  «Más» abre —A dónde ir, Acorde, el mástil, las canciones— lleva a Escribir antes
  de abrirse, porque Ideas no lo pinta.
- Se entra por Escribir (adr/0109). En Escribir, con cuatro compases o más, una
  línea bajo «Añadir otra parte»: «¿Atascado? Pide ideas». No es latón: la acción
  de Escribir sigue siendo «Escuchar la canción».
- **Lo que sale de componer**: «Salidas» del raíl y de «Más» (`EDITORES`,
  `EDITORES_DE_ABAJO`); un reparto guardado con `abajo: 'salidas'` se abre cerrado
  (`conEditorValido`). Se borran `SalidasPanel.tsx`, `Salida.tsx` y
  con ellos el «Grabar un trozo» del panel, que reanalizaba sin decir qué. Y se
  borran las dos frases falsas del candado con él.
- El recorrido de la primera visita gana un paso que señala la pestaña Ideas
  (`data-tour="componer-ideas"`).

### La pantalla

Dos pasos y una acción en cada uno (`features/salidas/Ideas.tsx`):

1. **Pedir**: tu canción por su nombre y sus cifrados —nunca en grados—, con
   «Escuchar» y «De qué parte» si hay más de una; «¿Qué tenías pensado?», los
   chips de `RUMBOS` (uno siempre puesto); el texto libre de 240 caracteres con su
   contador; «¿Cómo quieres que suene?», los de `INSPIRACIONES` partidos en
   sensaciones y estilos (uno como mucho, opcional); y **un solo latón**, «Pedir
   ideas». Va fijo abajo, en un teléfono y desde el
   [ADR 0158](./0158-tres-cabos-del-rediseno-pedir-a-la-vista-un-laton-y-la-rueda-en-44.md)
   también en escritorio. Con la canción en el tope, los rumbos que
   añaden no se pintan y se dice por qué (adr/0145).
2. **Las ideas**: una tarjeta por idea (`Idea.tsx`) con el título y el consejo en
   llano, los chips de color, **tu parte y la idea compás con compás** con lo que
   cambia resaltado, «Escuchar», «Oír la mía», «Usar esta» (`aplicarSalida`, sin
   cambios; de latón solo en la primera y mientras no hay ninguna puesta, adr/0158) y «Por qué funciona» plegado, con el nombre técnico, el porqué del
   juez y la unidad. Encima, un conmutador común —Acordes · Tablatura · Partitura—
   que se recuerda en `localStorage`; la tablatura y la partitura llegan en su
   trozo al elegirlas (`DibujoDeLaIdea.tsx`), con el rasgueo del estilo pedido o
   el de la barra. Un rasgueo sobre las graves **llega hasta la tercera** si no está
   en las tres de abajo (`cuerdasDelGolpe`): con F C F, un IV y un iv se escribían
   iguales y la tablatura no enseñaba el cambio que anunciaba el título.

El papel de la parte no se pregunta: se lee de la parte. El estilo de la barra
viaja como antes; elegir un estilo en los chips lo pide por la inspiración.

Los estados dicen lo que falta en el sitio del botón: sin cuenta, «Entrar para
pedir ideas» (o que esta copia no tiene cuentas); sin el plan, «Pedir ideas es del
plan Medio», los planes y «A dónde ir» gratis; sin el correo confirmado, el enlace
otra vez; sin red, que se pedirán cuando vuelva. Pidiendo, tres tarjetas en
esqueleto y la cabecera «Buscando ideas…». Lo que contestó el dominio solo se dice
**una vez arriba**, con la frase de su `motivo`; `leidoComo` se dice con
«Cambiar», que vuelve con esa inspiración puesta; y el `aviso`, cuando ninguna
cumple. Los textos viven en `textos.ts`.

**Accesible**: al pedir, el foco va a la cabecera de las ideas; al fallar, al
aviso; al volver, al título de lo que se cambia. Una región `aria-live` montada
siempre anuncia lo que llega.

### Otros orígenes de la canción: el hueco

El usuario pidió después que a Ideas se llegue también **con lo que se graba en la
aplicación o con un audio que se sube**. Lo construye otro lote; aquí queda el
hueco. `Ideas` acepta `origenes` (`OrigenDeLaCancion`: `id` `grabada` o `subida`,
su nombre y su `Panel`). Con alguno, «Tu canción» lleva el selector «De dónde
sale» —«Lo escrito» delante, corto para que el selector quepa en un renglón a 390— y el `Panel` del elegido va en
`data-hueco="analisis-de-la-cancion"`. El panel hace el análisis **en el equipo** y
la revisión de acordes, y llama a `onLista` con una `CancionAnalizada` —un nombre
que no viaja y `CapturedStep[]`—; hasta entonces no hay botón de pedir. Lo que
viaja son grados, pulsos y la marca `heard` de lo dudoso (`pasosDeLoGrabado`), y
la idea usada entra al final de la canción (`aplicarSalida` con `tipo: 'grabado'`).
Sin nada escrito y con algún origen, se empieza por el primero en vez del vacío.

### La idea de ejemplo

`idea-de-ejemplo.ts` construye **una** idea con `salidasDe` y la pasa por
`validateSalidas`, como la ruta. **Es fija** —seguirla, o cambiar el final si ya no
cabe nada detrás— y no sigue a los chips: con ellos sería pedir ideas gratis, que
el ADR 0151 decidió no regalar. Se escucha y se mira, pero no tiene «Usar esta».
El módulo trae el generador y el juez al navegador, así que se pide con `import()`
y solo cuando no hay plan.

## Consecuencias

- Pedir ideas pasa de una franja del 28 % a la pantalla entera, y a una pestaña
  con nombre en la fila de arriba. A 390, la fila de espacios lleva uno más y se
  desplaza de lado como antes.
- `use-en-linea.ts` sube de `features/learn` a `state/`: lo usan el profesor e
  Ideas, y un feature no importa de otro.
- `auditar-componer.mjs` mide un escenario más, «ideas».
- Quien tenía la costumbre del `3` para Ensayar la pierde.
- **Queda fuera**: los diagramas de «Acordes nuevos para ti» que proponía el
  diseño (la tablatura ya dice cómo se toca), la melodía propuesta y el «Te quedan
  N hoy» al lado del botón (ya está en la cabecera, `CupoDeIA`).
- **Los orígenes grabar y subir los llena el
  [ADR 0154](./0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)**: se leen en el
  navegador y se revisan antes de pedir. El hueco sigue probado con paneles de
  prueba (`Ideas.test.tsx`).

## Alternativas descartadas

1. **Una ruta propia, `/componer/ideas`.** Rompe «una canción, varias entradas»
   (adr/0034): volver a componer perdía lo pedido, y es otra página que mantener.
2. **Seguir en el área de abajo, simplificada.** Lo más barato, pero seguía siendo
   la quinta cosa del raíl y el 28 % de la pantalla.
3. **Ideas como espacio de entrada cuando la canción tiene algo.** Contradice el
   ADR 0109, y quien vuelve a escribir se encontraría otra pantalla.
4. **Dejar Ensayar en el `3` e Ideas en el `4`.** Conserva una costumbre, pero los
   números dejan de seguir a la fila, y eso hay que aprendérselo para siempre.
5. **La idea de ejemplo según los chips.** Enseña más, pero es el dominio entero
   gratis, que es lo que el ADR 0151 descartó.
6. **La idea de ejemplo pedida a la ruta.** La ruta pide cuenta y plan antes de
   construir nada (adr/0114); abrirle una puerta sin plan es lo mismo que el punto
   anterior, con un viaje más.
7. **Grabar dentro de Ideas, en el mismo componente.** Mezclaba el micro, el
   análisis y la revisión con pedir; con el hueco, cada origen trae su panel y
   Ideas solo recibe acordes.
