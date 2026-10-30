# ADR 0144 — El afinador son las cuerdas, el profesor solo enseña lo que se puede usar y lo legal lleva índice

Fecha: 2026-10-27 · Estado: aceptada · Aplica
[ADR 0142](./0142-menos-chapa.md) a `/afinar`, `/profesor`, `/privacidad` y
`/condiciones`

## Contexto

Medido a 1440 y a 390, en los dos temas:

- **`/afinar`** iba en dos columnas: a la izquierda el selector de afinación, su
  frase y las seis cuerdas; a la derecha una tarjeta con un dibujo de micro, «Necesitamos
  oírte para afinarte», treinta palabras y el botón. Dejaba doscientos píxeles
  muertos arriba, una caja dentro de la columna y 81 palabras para una pantalla
  cuya acción es un botón. La cabecera añadía «Cuerda a cuerda, con la afinación
  que elijas».
- **`/profesor` sin cuentas** ponía un titular de 48 px, una entradilla de veinte
  palabras, el apartado «La pregunta ───» y, al lado, «Explicando en: ninguna
  tonalidad todavía», todo para decir que el profesor no estaba.
- **La privacidad y las condiciones** son 1481 y 797 palabras sin índice, y el
  primer apartado caía a unos 290 px de arriba.

## Decisión

**1. En `/afinar`, una sola columna centrada: las cuerdas, la afinación plegada y
el botón.** Las seis cuerdas (`.hueco`, sobre el fondo y no dentro de otra
tarjeta) son el aparato. Debajo, «Afinación: Estándar» en una línea que se abre
si hay que cambiarla, **plegada también parada**: se elige una vez, y así nada
cambia de forma al pulsar. Debajo, «Escuchar la guitarra», sin vacío alrededor.
Escuchando, la nota sale debajo, con el mismo ancho. `data-tour="afinar-afinador"`
pasa a la columna entera, que es lo que el paso del recorrido describe (elegir la
afinación y pulsar).

**2. `Tuner` acepta `suelto`**: sin `Panel` ni `Vacio`, solo el botón y la nota.
Lo usa `/afinar`. En la portada el afinador va solo en su franja y la tarjeta es
la pieza, así que se queda con ella; su vacío baja de treinta palabras a quince.

**3. El profesor enseña lo de al lado solo con la cuenta abierta.** La tonalidad,
el plan Medio y el cupo salen cuando se puede preguntar (`signedIn`); sin haber
entrado, la pantalla es el aviso de la IA y el formulario que pide entrar. Sin
cuentas, es una línea y «Seguir aprendiendo». Cabecera compacta, sin apartado «La
pregunta» con título: la región conserva el nombre para quien navega por ellas.
Los mensajes de `email_unverified` y `model_unavailable` no cambian
([adr/0137](./0137-el-correo-se-confirma-antes-de-la-ia.md)).

**4. La privacidad y las condiciones llevan un índice de anclas arriba**
(`app/IndiceDeApartados.tsx`), en columnas y con 44 px por enlace. Los títulos
salen de un solo objeto `APARTADOS` que leen el índice y las `Section`. **El texto
legal no cambia.** El aviso legal, de tres apartados cortos, no lo necesita.

**5. El titular de `Screen` baja un escalón de aire** (`md:pt-8`, `md:gap-10`,
`mt-2` bajo el título). Ya solo lo llevan los documentos, y debajo va el índice.

**Revisado el 30-10-2026:** el vacío del afinador de la portada ya no dice que el
sonido no sale de tu equipo: en esa página lo dicen la entradilla y la pregunta
frecuente, y era la tercera vez.

## Consecuencias

- `/afinar` pasa de 81 palabras a la vista a las de las cuerdas y el botón;
  «Escuchar la guitarra» conserva el nombre, que lo cita el recorrido.
- Quien no ha entrado ya no ve la promesa del plan Medio en `/profesor`; la ve en
  `/planes` y al entrar.
- En las condiciones hay dos enlaces llamados «Avisar de un fallo»: el del índice,
  que va al apartado, y el del correo. Los tests buscan el segundo dentro de su
  apartado.

## Alternativas descartadas

- **Quitar el `Panel` y el `Vacio` de `Tuner` para todos.** En la portada el
  botón se quedaba solo en media franja, sin nada que dijera qué era. Un prop deja
  a cada sitio con su marco.
- **Dejar la afinación abierta mientras está parado**, como antes. Abierta, la
  columna cambiaba de forma justo al pulsar «Escuchar», y el selector y su frase
  se llevaban más sitio que el botón.
- **El afinador encima de las cuerdas.** Parado, el afinador suelto es solo el
  botón: arriba quedaba la acción y debajo, lejos, lo que se iba a afinar.
- **Esconder la barra de la tonalidad solo cuando no hay tonalidad.** Con cuenta
  y sin tonalidad el formulario ofrece cuatro, y la rueda es para quien quiere
  otra: sin la barra no había dónde elegirla en esta pantalla.
- **Pasar el índice o la entradilla al cuerpo de la página para bajar la cabecera
  sin tocar `Screen`.** La entradilla quedaba a 56 px de su título, y el índice
  dentro de la cabecera habría pedido un hueco más en `Screen` para dos pantallas.
- **Índice también en el aviso legal.** Tres apartados que caben en una pantalla.
