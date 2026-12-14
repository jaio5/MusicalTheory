# ADR 0208 — La IA lee la canción entera y opina; el dominio comprueba los acordes

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0127](./0127-el-profesor-elige-y-la-aplicacion-escribe.md) (aquí sí se lee prosa
del modelo) y
[ADR 0155](./0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)
(Ideas ya no es solo del dominio) · Cambia el reparto de:
[ADR 0066](./0066-las-ideas-se-retiran-y-las-salidas-bajan-a-medio.md) (una ayuda de IA
para componer entra en los tres planes)

## Contexto

El objetivo desde el 14 de diciembre de 2026 es uno: aprender como jugando y
**componer con ayuda de la IA**, y el punto fuerte es componer —tocas, la aplicación
lo reconoce y la IA te ayuda a convertirlo en canción, a tu gusto—
(`docs/ROADMAP.md`). Lo primero que eso pedía y no existía era **que la IA leyera la
canción**. Hasta aquí:

- Ideas las elige el dominio de un menú, y el modelo solo traduce el texto libre a
  una etiqueta (adr/0155). Ve **una parte**, en grados.
- El profesor elige entre frases escritas por la aplicación (adr/0127), y no ve la
  canción.

Las dos decisiones salieron de medidas: eligiendo de un menú el modelo no mejoraba
al dominio, y explicando teoría decía cosas falsas con aplomo. Ninguna de las dos
medía **lo que el dominio no sabe hacer**: mirar la canción entera —la forma, qué
parte repite a cuál, dónde se queda sin salida— y contestar a una pregunta abierta
sobre ella.

Había además una pieza hecha y archivada desde noviembre, sin ruta que la usara: la
canción escrita en símbolos para el modelo, con su tope de tokens y su lector
estricto en el servidor (`core/music/cancion-para-la-ia.ts`,
`server/cancion-para-la-ia.ts`).

## Decisión

**«Pregúntale por tu canción», en Ideas**: se manda la canción entera en símbolos y
una pregunta, y vuelve **un consejo escrito por el modelo y hasta tres variantes de
una parte**, que se pueden oír y poner en la canción.

1. **Lo que viaja** es `cancionParaLaIa`: tonalidad, compás, tempo y afinación; las
   partes en orden con su papel, vueltas y compases; los acordes en grados con sus
   pulsos, el margen de lo oído y lo que también pudo ser un dudoso; las notas del
   punteo con altura, inicio, duración, cuerda y traste. **Con tope**: 1.200 tokens
   del peor caso, y lo que no cabe se resume parte a parte sin cortar ninguna. Los
   nombres de las partes y la pregunta (240 letras) son texto libre: acotados en el
   peor alfabeto y entre marcas con clave nueva (adr/0115). **Ni una muestra de
   audio**: la regla 4 sigue como estaba.
2. **El consejo es del modelo y se dice que lo es.** Pasa los filtros de la prosa
   —no es un cebo, no copia sus instrucciones, tiene tres palabras, cabe en 500
   letras— y debajo la pantalla dice: «Es la opinión de una IA y puede equivocarse.
   Los acordes de las variantes sí están comprobados». Si el modelo declara que la
   pregunta no es de música, su texto se tira y sale una frase de la aplicación,
   como en el profesor.
3. **Las variantes las comprueba el dominio**
   (`features/salidas/pregunta-por-la-cancion.ts`): la parte existe y viajó con sus
   acordes, los grados son del modo (el esquema ya los ata), los pulsos son enteros
   y **suman lo mismo que los de la parte que cambian** —para que el punteo y los
   compases sigan en su sitio—, y no es lo que ya había ni otra variante repetida.
   La que no pasa se tira sola; el consejo se queda.
4. **Ponerla cambia solo los acordes de esa parte**, en un paso del deshacer; poner
   otra quita antes la anterior, y «Quitarla» solo deshace si la canción sigue como
   la dejó.
5. **Es una función de IA nueva, `cancion`**, con su presupuesto
   (`TOKEN_BUDGETS.cancion`: 2.200 de entrada —2.300 desde el [ADR 0209](./0209-la-ia-corrige-la-cancion-entera-y-la-aplicacion-lo-hace.md)— y 700 de salida) y dos intentos. Con
   todos los modelos de la tabla **gasta dos preguntas del cupo** (`unidadesDe`), y
   por pregunta gastada no cuesta más que el profesor: el peor mes de un plan no
   cambia. **La tienen los tres planes**, también Gratis: con quince preguntas al
   mes son siete por la canción.
6. **La ruta es `/api/cancion`** y usa el cuerpo común (`responderConModelo`): cuenta,
   correo confirmado, minuto, plan, techo y cupo. Si el modelo no da nada que valga
   dos veces, contesta un aviso que dice que lo es (`fuente: 'aviso'`), no un 502:
   la pregunta ya está cobrada.
7. **En la pantalla va debajo de pedir ideas y sin puertas propias**: Ideas lo pinta
   solo con cuenta, correo y red, que es lo que ya dice el sitio de su botón. No
   cuelga del candado del plan Medio.

El profesor y las ideas del menú **siguen como estaban**: lo que midieron los ADR
0127 y 0155 sigue siendo verdad para lo que midieron.

## Alternativas descartadas

- **Que el modelo elija entre variantes construidas por el dominio**, como hacía
  Ideas antes del 0155. Es lo que ya se midió y no aportaba: donde el menú tiene
  algo bueno, el dominio lo pone entre sus tres. Y no contesta a una pregunta
  abierta.
- **Que el consejo también lo escriba la aplicación** con frases del catálogo, como
  el profesor. Es lo más seguro y es lo que ya hay (`consejoDe`): habla de una
  salida, no de la canción entera, y no contesta a «el estribillo no levanta». Lo
  que se quiere aquí es justo lo que el catálogo no tiene.
- **Comprobar también la prosa con `loQueNoEsVerdad`.** Lee grados en un texto
  escrito por el dominio; sobre prosa libre con cifrados daría por falso lo que no
  entiende, y la respuesta se reintentaría casi siempre. Se prefiere decir que es
  una opinión y comprobar lo que suena. **No está medido cuánto se equivoca el
  consejo**: es lo primero que hay que examinar (`docs/MEDIR.md`, pendiente).
- **Variantes de cualquier longitud**, que alarguen o acorten la parte. Dan más
  juego, pero dejan el punteo de esa parte descolocado sin que nadie lo haya oído.
  Añadir partes nuevas sigue siendo cosa de «Continuar» en las ideas del dominio.
- **Mandar el audio** para que la IA lo oiga. Sigue descartado: lo que se graba ya
  lo transcribe el equipo, y lo que la IA aporta aquí es leer, no oír. Una banda que
  toque contigo en el momento es otra decisión y no se toma aquí.
- **Solo en el plan Medio**, como las ideas. Componer con ayuda es a lo que viene la
  gente y lo que tiene que poder probar quien no paga; lo que lo acota es el cupo,
  que cuenta el dinero igual en los tres.
- **Una pantalla o un espacio propio** («Ayuda»). Ideas ya es «donde se pide ayuda
  a la IA» (adr/0153), y un quinto espacio en componer va contra la hoja y su
  transporte (adr/0202).

## Consecuencias

- **Por primera vez llega a la pantalla texto escrito por un modelo.** React lo
  escapa, va en una línea y recortado, y pasa `esUnCebo` y `copiaLasInstrucciones`;
  no se guarda ni se enseña a nadie más. Que diga algo falso de la canción es
  posible y se avisa.
- La superficie de texto libre que entra al modelo pasa de dos campos a **tres y los
  nombres de las partes** (`docs/AI.md`), con sus casos en
  `app/api/inyecciones.test.ts`.
- `docs/CUENTAS-Y-PLANES.md` y `/privacidad` dicen lo que viaja ahora: también el
  punteo en notas y los nombres de las partes.
- **Sin examinar contra un modelo de verdad**: el camino entero está probado con el
  modelo simulado. Falta un examen como el del profesor, con canciones y preguntas
  de verdad, antes de fiarse de lo que aconseja.
- La tablatura de los acordes que acompañaba a la pieza archivada no se ha traído:
  la hoja ya tiene la suya (adr/0171).
