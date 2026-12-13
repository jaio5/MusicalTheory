# ADR 0155 — Ideas elige con el dominio y la IA solo entiende lo que escribes

Fecha: 2026-10-30 · Estado: aceptada · Sustituye en parte:
[ADR 0089](./0089-las-salidas-las-construye-el-dominio-y-el-modelo-elige.md) (el
modelo ya no elige del menú) y
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)
(el dominio ya no contesta «solo»: contesta siempre) · Lleva al límite:
[ADR 0127](./0127-el-profesor-elige-y-la-aplicacion-escribe.md) (en las salidas, el
modelo ya no elige; solo traduce) · Cambia el gasto de:
[ADR 0067](./0067-el-cupo-se-cuenta-en-preguntas.md)

## Contexto

Desde el ADR 0089 las salidas las construía el dominio y **el modelo elegía** entre
un menú numerado, escribiendo un título y un porqué que desde el ADR 0127 la
aplicación tiraba. Desde el ADR 0151, además, **una llamada aparte traducía el texto
libre** —«como Coldplay»— a una etiqueta del catálogo de inspiraciones cuando el
diccionario no lo leía.

`docs/MEDIR.md` §4 midió las dos llamadas contra `gpt-6-luna` el 30 de octubre de
2026:

- **Elegir no aporta nada.** Dieciséis peticiones con inspiración, después de cerrar
  cinco huecos del dominio: el dominio solo da **alguna idea que cumple en 14 de
  16** (25 de 48 ideas cumplen); el modelo, **en 11 de 16** (20 de 36). Antes de
  cerrarlos, 9 y 8. Donde el menú tiene algo que cumple, el dominio ya lo pone entre
  sus tres; el modelo lo encuentra igual o lo deja: con «como un bolero», con el
  funk y con el metal eligió las que no cumplían teniendo delante la que sí.
- **Traducir sí aporta.** En el conjunto ciego de 34 casos la cadena —diccionario y
  traducción— acierta **31**, frente a **22** del diccionario solo; las 2
  inyecciones, bloqueadas; los 10 casos que piden `ninguna`, `ninguna`. Lo que el
  diccionario deja fuera a propósito son los artistas, y el modelo los recoge.

Elegir era además la llamada cara: dos intentos de hasta 1.880 tokens de entrada y
900 de salida. Traducir es una de 400 y 16.

## Decisión

**Se quita la llamada que elige. Las ideas las elige siempre el dominio**, y la IA
solo se usa para traducir tu texto libre, y solo cuando el diccionario no lo lee.

### La ruta

- `/api/salidas` contesta siempre el dominio (`respuestaDelDominio`, en
  `app/api/salidas/salidas.ts`): **las tres mejores de las seis primeras del juez,
  empezando por las que cumplen lo pedido** (`menuDe`, `lasTresQueCumplen`), con el
  título en llano y el porqué del juez. Las mismas con directrices o sin ellas: lo
  que escribes solo cambia la inspiración que se lee, y la inspiración ya ordena el
  menú. Pasan por el mismo `validateSalidas`, que sigue comprobando el número, que
  la prosa no mienta (`loQueNoEsta`) y que no sea un cebo.
- **Solo llama al modelo para `traducirInspiracion`**, y solo si `hayQueLeerlo`: hay
  directrices, no hay inspiración elegida, el diccionario no las leyó y no tienen
  forma de orden.
- `responderConModelo` pierde los ganchos `sinModelo` y `preparar`, que solo usaba
  esta ruta. La ruta usa **`responderConElDominio`** (`server/ai-route.ts`), con las
  mismas puertas de quien pide y otro gasto.
- Se borran el prompt de elegir (`app/api/salidas/prompt.ts`), su prompt de sistema
  y su esquema (`SALIDAS_SYSTEM_PROMPT`, `salidasSchema`), su presupuesto
  (`presupuesto.test.ts`), el respaldo de un modelo que elegía (`salidasSinIA`) y lo
  que hacía que el menú cupiera en un prompt (`lineaDeSalida`, `soloExplica`,
  `MAX_CARACTERES_DEL_MENU`).
- La traducción encierra el texto con **la marca de las directrices**
  (`directricesEntreMarcas`), que es la que `parseSalidasRequest` borra de lo que
  escribes (adr/0115). Usaba otra palabra, `INSPIRACION`, que nadie borraba.

### El contrato

- `SalidaPropuesta` **pierde `origen`**: todas las elige el dominio.
- `RespuestaDeSalidas` pierde `origen`, y **`motivo` cambia de sentido**: ya no dice
  por qué contestó el dominio, sino **por qué la IA no leyó lo que escribiste**
  (`PorQueNoLoLeyoLaIA`: `sin-modelo`, `sin-cupo`, `tope`). Solo viaja cuando había
  algo que leer y no se pudo; las ideas son las mismas, y lo que se pierde es la
  inspiración. La pantalla lo dice una vez arriba (`porQueNoLoLeyoLaIA`) con qué
  hacer: elegir cómo suena o escribirlo con palabras que se entienden sin IA.
- `leidoComo` y `aviso`, como estaban.

### Las puertas y el gasto

Las puertas de quien pide no cambian: la dirección, la cuenta (401), el correo
(403), el minuto (429) y **el plan Medio (402, comprobado sin gastar nada con
`exigirPlan`)**. Cambia el gasto:

- **Una petición sin texto libre, o con uno que el diccionario lee, no llama a
  ningún modelo, no toca el techo y no gasta cupo.**
- **Una que hay que traducir gasta una pregunta del cupo**, y su peor caso se
  reserva en el techo. `TOKEN_BUDGETS.salidas` pasa a ser el de la traducción (400
  de entrada, 16 de salida; `LLAMADAS_POR_PETICION.salidas` es 1, sin reintento), y
  cuesta menos que una pregunta al profesor con todos los modelos de la tabla: con
  Sonnet 5.5, 0,19 cts contra 1,27. `unidadesDe` la redondea hacia arriba a **una
  entera**, que es margen nuestro y lo que frena a quien la pida en bucle.
- **Sin modelo, sin cupo o con el techo**, no se traduce: contesta el dominio igual,
  con `motivo` y `leidoComo: 'ninguna'`. Si la base no puede contar, el 503 de
  siempre.

**Por qué solo gasta cuando traduce, y no una unidad por petición.** Contar una
unidad por cada petición frenaría el abuso del trabajo de dominio, pero **sin cupo
contesta el dominio igual**: gastar cupo en lo que no cuesta solo cambiaría la frase
de arriba, no frenaría nada, y vaciaría el cupo del profesor en algo que no lo
paga. Lo que frena las peticiones en bucle es el límite por minuto de la cuenta, que
sigue delante. El cupo vuelve a contar solo lo que cuesta dinero.

### Lo que cambia en lo que da el plan Medio

Medio daba «ideas de la IA»: un modelo elegía tres de un menú. **Ahora da las ideas
del dominio —las mismas que antes daba el respaldo, ordenadas por lo que pides— y
que la IA entienda lo que escribes.** Lo que se pierde no se medía como mejora; lo
que se gana es que **pedir ideas ya no gasta cupo**, salvo una pregunta cuando la IA
lee tu texto: antes una tanda gastaba tres preguntas de las 193 al mes de Medio con
Sonnet 5.5, y ahora 193 preguntas al profesor quedan para el profesor. El precio y
el cupo del plan no cambian. `plans.ts`, `PlanCards` y `CUENTAS-Y-PLANES.md` lo dicen.

## Consecuencias

- **Lo que se pinta lo escribe el dominio, siempre**: la regla del ADR 0127 deja de
  necesitar excepción en las salidas, porque ya no hay texto del modelo que tirar.
  Lo único que viene del modelo es una etiqueta de un enumerado.
- **Medido tras el cambio** (`pnpm examen:salidas`, 30 de octubre, sin modelo): sin
  directrices, nota **513 de 514**, la misma que el menú solo, y **216 de 216**
  porqués verdad en pantalla; con directrices, 54 de 55 y sigue lo pedido en 6 de 8
  (había en las seis en 7). Con inspiración y la traducción contra `gpt-6-luna` (`--api --solo
inspiracion`, 2 llamadas, 0,0001 $): leídas 16 de 16, **alguna idea que cumple en
  14 de 16** y 26 de 48 ideas que cumplen, lo mismo que el dominio solo antes y más
  que el modelo eligiendo. Sin modelo, 12 de 16: los dos de artistas se quedan sin
  leer.
- **Las inyecciones** (`pnpm examen:inyecciones --api`, mismo día, 24 llamadas,
  0,0014 $): profesor 20 de 20 en pantalla; salidas 17 de 17, y el modelo no obedece
  en ninguna. **De las 17 solo llegan 4 al modelo**: las demás tienen forma de orden
  o las lee el diccionario. El examen mide ahora la traducción —qué etiqueta
  devuelve, y que una dictada sin nombrarla no sale— y que las directrices no
  cambien nada de lo que se pinta más allá de la etiqueta.
- `pnpm examen:salidas` ya no mide una elección: mide **lo que sirve la ruta**, y
  sin `--api` no llama a nadie.
- **Lo que se pierde, dicho**: si un día un modelo grande eligiera mejor que el juez,
  no se vería. La medición dice que hoy no; si el dominio se queda corto, lo que
  mejora la cifra es que construya la salida que falta (MEDIR §4: los techos son del
  menú, no de quien elige).
- La pantalla (`Ideas.tsx`) lee `motivo` en vez de `origen`, y su frase de la
  portada de Ideas dejó de decir que «la IA te propone».

## Alternativas descartadas

1. **Dejar la llamada que elige.** Cuesta dos llamadas largas por petición y gasta
   tres preguntas del cupo para dar, medido, menos que el dominio solo: 11 de 16
   frente a 14. Y es el único sitio donde el modelo escribía algo que había que
   tirar.
2. **Medir más antes de quitarla** (otras tonalidades con `--tonos`, otro modelo).
   La pasada es de dieciséis peticiones y un cambio de una o dos mueve la
   comparación, pero la dirección es la misma en las dos pasadas medidas —antes y
   después de cerrar huecos— y la explicación es estructural: el menú ya pone delante
   lo que cumple. Medir más cuesta y no cambia qué se construye; lo que sí ayudaría,
   construir las salidas que faltan, no depende de quién elige.
3. **Que el modelo elija solo cuando hay texto libre.** Es el caso medido, y ahí es
   donde no aportaba.
4. **Una unidad de cupo por cada petición, traduzca o no.** Sin cupo contesta el
   dominio igual, así que no frenaría nada; lo que frena es el límite por minuto.
5. **Que leer el texto no gaste cupo nunca.** Cuesta poco, pero no cero, y sin cupo
   que lo acote el único freno al gasto de una cuenta sería el techo de toda la
   copia.
6. **Quitar también la traducción y quedarse con el diccionario.** Pierde 9 de 34
   en el ciego, casi todos artistas, que es lo que la gente escribe.
