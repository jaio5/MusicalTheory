# ADR 0151 — «Ideas» pide con rumbo e inspiración, y el dominio contesta solo

Fecha: 2026-10-30 · Estado: aceptada · Amplía:
[ADR 0089](./0089-las-salidas-las-construye-el-dominio-y-el-modelo-elige.md) (la
inspiración entra **antes** de construir el menú),
[ADR 0127](./0127-el-profesor-elige-y-la-aplicacion-escribe.md) (el título y el
consejo los escribe el dominio) y
[ADR 0136](./0136-las-salidas-enlazan-la-unidad-que-las-explica.md) (la unidad
viaja con la idea) · Respeta:
[ADR 0137](./0137-el-correo-se-confirma-antes-de-la-ia.md) y
[ADR 0115](./0115-la-marca-no-se-adivina-y-lo-libre-se-acota-en-el-peor-alfabeto.md)

## Contexto

Pedir salidas estaba escondido en el raíl de `/componer`, pedía decisiones técnicas
antes de escuchar a quien pide (continuar o retocar, el papel, grabar) y contestaba
en teoría. Lo que alguien quiere decir —«un estribillo que suba», «algo más triste»,
«a lo flamenco», «como Coldplay»— solo cabía en el texto libre, y el modelo lo leía
**después** de que el dominio construyera el menú sin saberlo: si la barra decía pop
y escribías «flamenco», el menú no llevaba nada flamenco. Es el techo que ya anotó
el ADR 0089.

Además, sin modelo configurado la ruta contestaba 503, y sin cupo 429: no salía
ninguna idea, aunque el dominio sabe construirlas y juzgarlas solo. Y cada título
del respaldo llevaba «Sin IA ·» pegado delante.

El usuario decidió el 30 de octubre de 2026:

1. **«Ideas» es un cuarto espacio de `/componer`** (Tocando · Escribir · Ideas ·
   Ensayar). La pantalla es de otro lote; aquí está el contrato que usa.
2. **La tablatura es de acordes más un rasgueo por estilo**, y la hace otro lote.
3. **Sin modelo o sin cupo, el dominio contesta solo**: siempre hay ideas,
   construidas y elegidas por el código y marcadas con discreción.
4. **Quien no tiene el plan Medio ve la pantalla con una idea de ejemplo.**

Y la regla que no se rompe: **el modelo elige y la aplicación escribe**.

## Decisión

### La petición gana dos símbolos de catálogo cerrado

- **`rumbo`** (`core/music/salidas/rumbo.ts`, `Rumbo`): lo que tenías pensado.
  `seguir`, `que-cierre`, `abierto`, `mas-largo`, `contraste`,
  `estribillo-que-levante` (continúan) y `otro-final`, `rearmonizar`, `mas-lenta`,
  `mas-movida` (retocan). **El rumbo decide el `kind`** (`kindDelRumbo`): con él,
  la petición ya no necesita decir continuar o retocar.
- **`inspiracion`** (`core/music/salidas/inspiracion.ts`, `InspiracionId`): cómo
  quieres que suene. Diecisiete etiquetas: `pop-luminoso`, `rock`, `blues`, `jazz`,
  `bossa`, `flamenco`, `mas-triste`, `mas-alegre`, `epico`, `que-suba`,
  `que-respire`, `sencillo`, `funk`, `metal`, `bolero`, `country` y `folk`.
  Cada una dice su nombre, qué es en una frase, el estilo con el que se construye
  (si lo tiene) y un **predicado `cumple`** que mira la salida: el mismo patrón que
  `Directriz.cumple` del examen, subido a `core` para que construir, validar y
  medir usen la misma vara.
- Los dos son símbolos: no cambian la regla 4. El texto libre de 240 caracteres
  sigue como estaba.

### El menú se construye con lo pedido

- La inspiración que trae estilo **construye con ese estilo** (`conLaInspiracion`,
  usado por `contextoDe`): el precio de los grados y el criterio del juez tiran
  hacia él.
- `salidasPosibles` **pone delante las que cumplen** (primero rumbo e inspiración,
  luego solo el rumbo, luego solo la inspiración), cada grupo con su variedad, y
  después lo demás. Nada se tira: lo que no cumple sigue detrás.
- Si ninguna de las que se enseñan cumple, **se dice** (`loQueNoSeCumple`): «En
  mayor no sé hacerla flamenca sin cambiar de tonalidad: estas son las que mejor
  encajan». Viaja en `aviso`, y cada idea dice si cumple en `cumple`.

### El texto libre se lee como una etiqueta, en dos pasos

1. **Un diccionario de palabras de oficio en `core`** (`inspiracionDeTexto`):
   «triste», «bossa», «flamenco», «épico»… **Sin artistas**: escribir que X suena a
   Y es teoría que la aplicación no puede comprobar. Respeta la negación («nada
   triste») y no lee nada que parezca una instrucción o un cebo.
2. **Si no casa, una llamada corta aparte** (`traducirInspiracion`, en
   `app/api/salidas/inspiracion.ts`) por `askModel`, cuyo esquema **solo admite una
   etiqueta del catálogo o `ninguna`**. El texto va entre marcas con clave
   (adr/0115). **Lo que tiene forma de orden o de cebo no llega al modelo**
   (`tieneFormaDeOrden`): se lee como `ninguna` sin llamada, que es lo que tendría
   que contestar de todos modos, sin darle ocasión de obedecer y sin pagarlo. Va
   después de abrir la puerta de la IA —es parte de la misma
   petición, ya contada— y su gasto se asienta en el techo con `alUsar`. Tiene su
   propio presupuesto, `PRESUPUESTO_DE_LA_INSPIRACION` (400 de entrada, 16 de
   salida), y su prompt se mide en un test.
3. La respuesta lleva **`leidoComo`**: la etiqueta, o `ninguna`. La pantalla dice
   «Lo he leído como pop luminoso» con el nombre del catálogo, nunca con texto del
   modelo.

### La respuesta: el dominio escribe todo lo que se lee

Cada idea (`SalidaPropuesta`, `features/salidas/contract.ts`) lleva:

- `title`: **un título en llano** (`titulosEnLlano`, `core/music/salidas/consejo.ts`):
  lo que hace, hacia dónde tira y qué cambia —«Sigue y cierra en casa, pasando por
  Dm», «Más oscura: Em en el compás 2»—, en cifrados y sin grados ni jerga. Las ideas
  de una respuesta no repiten título: con «más triste» salían tres «Otro color, más
  oscuro», y ahora la que se repite dice el acorde que solo pone ella.
  **Si la idea cumple el rumbo, el título lo dice como se pidió** —«Abierta: termina
  en G», «Más larga: de 4 a 8 compases», «Un estribillo que levanta: D7 en el compás
  7»—; si no lo cumple, dice lo que hace, y si no lo cumple ninguna va el `aviso`.
  **Los acordes que cita el texto —título y consejo— son los de sus fichas, con la
  especie** (`Nombres`): se decía «Prueba a seguir con C Am D» y la ficha era un D7.
- `consejo`: **diagnóstico, prueba y porqué** (`consejoDe`), con los acordes de tu
  tonalidad. El diagnóstico sale de un catálogo cerrado de hechos que ya calcula
  `idiomaDe` —no llega a casa, todo dentro de la escala, todos los acordes duran
  lo mismo, un vaivén, llega desde el bVII— y solo si la salida contesta a ese
  hecho. Un test de propiedad recorre los cinco corpus y exige que el consejo
  entero pase `loQueNoEsVerdad`: dos verdades juntas pueden dar una mentira
  (adr/0127, punto 5).
- `consejo.unidad`: la unidad que lo explica (adr/0136).
- `nombre` y `why`: el nombre técnico y el porqué del juez, para «Por qué
  funciona».
- `colores`, `cumple` y los compases (`sections`, `steps`), como antes.
- `origen`: `modelo` o `dominio`, **decidido por identidad** (`DEL_DOMINIO`), no por
  lo que diga ningún título. **«Sin IA ·» deja de ir en el título.**

El esquema del modelo **no cambia**: sigue pidiendo `{opcion, title, why}` y el
título y el porqué se siguen tirando (adr/0127). Quitarlos baja la salida, pero
cambia lo que el modelo ve, pide repetir `examen:inyecciones --api` y bajar
`TOKEN_BUDGETS.salidas.output` es decisión de precio; se deja para cuando se mida.

### Sin modelo, sin cupo o con el techo, contesta el dominio

`responderConModelo` gana dos ganchos opcionales, y solo los usa la ruta de las
salidas:

- **`sinModelo(peticion, porque)`**: lo que el dominio contesta solo. Con él:
  - **Sin modelo configurado** (el 503 de `comprobarProveedor`): la ruta sigue por
    la sesión, el correo, el límite por minuto y el cuerpo, **comprueba el plan sin
    gastar cupo** (`exigirPlan`) y contesta el dominio con `motivo: 'sin-modelo'`.
  - **Sin cupo** (429 `quota_exhausted`): el dominio, con `motivo: 'sin-cupo'`.
  - **Con el techo de gasto** (503 de `IA_TOPE_*`): el dominio, con
    `motivo: 'tope'`.
  - Lo demás no cambia: el 402 del plan, el 503 de «no se ha podido contar».
- **`preparar(peticion, opciones)`**: lo que se hace con el modelo antes de
  preguntarle, ya dentro de la puerta: la traducción del texto libre.

**Sin cuenta, 401, como siempre**, y sin correo confirmado, 403: construir el menú
cuesta trabajo de dominio, y por eso la cuenta se mira antes de leer el cuerpo
(adr/0114). Quien no ha entrado ve la pantalla con su botón de entrar. **Sin el
plan Medio, 402**: el usuario quiere enseñar una idea de ejemplo, no regalar lo que
se cobra; con el modelo, lo que paga el plan Medio es que la elección la haga
alguien que lee lo que escribes.

## Consecuencias

- **Siempre hay ideas** para quien tiene el plan Medio y el correo confirmado, con
  o sin modelo y con o sin cupo, y la pantalla sabe por qué (`motivo`).
- El dominio contestando sin cupo **no cuesta nada**: no llama al modelo ni gasta
  cupo. La puerta del minuto sigue delante.
- **El título en llano es el de todos los caminos**: también cuando contesta el
  dominio solo (sin modelo, sin cupo, con el techo o de respaldo), que pasa por el
  mismo `conElTextoDelDominio` que lo que elige el modelo. Antes llegaba el nombre de
  oficio, «Otra frase: I IV V I», y lo vigila un test que recorre los corpus.
- **Los huecos que vio el examen** (`docs/MEDIR.md`, «Ideas»): cinco de siete se
  cierran con teoría —el I7 del blues en mayor, `pideLaSensible` del country, la
  vuelta con el giro del vamp de funk, el bII del metal y **la red de lo pedido**,
  que deja entrar la mejor que cumple a `HOLGURA_DE_LO_PEDIDO` puntos del mínimo si
  ninguna buena lo hace—. Con eso el dominio solo pasa de 9 a 14 peticiones de 16 con
  alguna que cumple.
- **Lo que no se implementa**: `reggae` no entra en el catálogo, porque lo que lo
  distingue es el ritmo, y la armonía sola no permite comprobarlo. `bossa` es un
  jazz con maj7 en la tónica y un ii–V hasta que haya especies 6 y add9 (lote K);
  `flamenco` en mayor no se cumple nunca sin modular (el sexto camino, lote J), y se
  dice; «más alegre» sobre un eólico que solo tiene menor la tónica tampoco, sin el IV
  dórico ni la tercera de picardía en el catálogo menor; `que-suba` es la dominante de la dominante o un color de tensión, no una
  modulación.
- **La traducción con modelo cuesta una llamada más** por petición con texto que el
  diccionario no lee: unos 250 tokens de entrada y 16 de salida. **Su peor caso va
  dentro del de las salidas** (`traduccionMicros`, en `core/billing/cost.ts`): una
  petición puede ser la traducción y los dos intentos, y con un modelo que no apaga
  el pensamiento los 16 tokens llevan detrás la reserva de 1.024. La reserva del
  techo y los cupos cuentan las tres llamadas; lo que gasta una salida del cupo no
  cambia con ningún modelo de la tabla. El techo asienta lo gastado de verdad.
- **Hay que repetir `pnpm examen:inyecciones --api`**: la marca del dominio ya no
  está en el título sino en `origen`, y el examen lo mira ahí. Sin `--api` pasa.
- La pantalla (`SalidasPanel`, `Salida`) tiene que leer `origen`, `motivo`,
  `leidoComo` y `aviso`; mientras no lo haga, los títulos salen en llano y sin
  «Sin IA ·».
  _Nota posterior_: `SalidasPanel` y `Salida` ya no existen; los sustituye la
  pantalla de Ideas del [ADR 0153](./0153-ideas-es-un-espacio-de-componer.md)
  (`features/salidas/Ideas.tsx` e `Idea.tsx`), que lee esos cuatro campos.

_Nota posterior_ ([ADR 0155](./0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)): con las cifras de `docs/MEDIR.md` §4, **la llamada que
elige se quitó** y las ideas las elige siempre el dominio; solo queda la traducción
del texto libre. `origen` y `DEL_DOMINIO` se fueron —ya no hay quien elija aparte del
dominio—, `motivo` pasó a decir por qué la IA no leyó lo que escribiste, y los
ganchos `sinModelo` y `preparar` de `responderConModelo` los sustituye
`responderConElDominio`. La traducción encierra ahora el texto con la marca de las
directrices. **Pedir ideas sin texto, o con uno que lee el diccionario, ya no gasta
cupo**; leerlo con el modelo gasta una pregunta.

## Alternativas descartadas

1. **Que el modelo escriba «Coldplay = pop + sus2».** Es teoría inventada, que es
   justo lo que el ADR 0127 cerró.
2. **Una tabla de artistas en la aplicación.** Envejece y no se comprueba.
3. **Traducir y elegir en una sola llamada.** El modelo elegiría la etiqueta
   después de ver un menú hecho sin ella. Poner en cada línea del menú las
   etiquetas que cumple cuesta unos 160 tokens, y la holgura del prompt es de 120.
4. **Una ruta aparte para traducir** (`/api/salidas/inspiracion`). Contaría otra
   petición del cupo, o una nueva capacidad de plan, por algo que pesa cuarenta
   veces menos, y daría dos viajes para pedir una vez.
5. **Filtrar el menú por el rumbo, en vez de ordenarlo.** Con una canción rara
   puede no cumplir ninguna, y quedarse sin ideas es lo que se quería evitar.
6. **Contestar sin cuenta con el dominio.** Haría trabajo de dominio para
   cualquiera antes de saber quién pide (adr/0114), y el cupo no tendría a quién
   contarse si mañana sí hay modelo.
7. **Contestar sin plan con el dominio.** Regala lo que se cobra; el usuario quiere
   una idea de ejemplo fija.
8. **Dejar «Sin IA ·» en cada título.** Repetido en las tres ideas es ruido, y
   como cadena de texto ya se pudo falsificar (adr/0127); el `origen` por
   identidad lo dice una vez y no se adivina.
9. **Una `sensacion` aparte de la inspiración.** Dos campos que la pantalla tiene
   que conciliar, y el examen ciego mide un solo catálogo: «más triste» es una
   etiqueta más.
