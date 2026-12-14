# ADR 0204 — Una acción principal por pantalla

Fecha: 2026-12-14 · Estado: aceptada · Completa:
[ADR 0201](./0201-recreo-la-interfaz-se-lee-como-un-juego.md) (el botón con color),
[ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md) y
[ADR 0203](./0203-aprender-es-el-camino-y-el-dia-va-en-una-esquina.md)

## Contexto

Es la tercera fase del rediseño: llevar al resto de pantallas lo que se hizo en
componer y en aprender. Antes de tocar nada se contaron, con un navegador y en
cada ruta, los botones con el color de la acción que hay a la vista, con cuenta y
sin ella.

Afinar, planes, registro, el camino, la unidad, el repaso, la práctica, el
simulacro y componer tenían uno. Tres pantallas tenían dos: el profesor con
cuenta («Preguntar» y «Ver los planes»), la cuenta («Guardar el nombre» y
«Cambiar la contraseña») y la portada («Empezar una canción» y, más abajo,
«Escuchar la guitarra»).

## Decisión

**En cada pantalla, a la vista, un solo botón lleva el color de la acción.** Lo
demás que se pueda pulsar va en el botón discreto o en un enlace.

- **Profesor**: la acción es preguntar. El apartado «Con el plan Medio» conserva
  su botón, pero discreto (`PlanLock` con `secundario`, `PlansLink` con
  `boton-discreto`).
- **Cuenta**: la acción con color es guardar el perfil, lo primero que hay.
  «Cambiar la contraseña» pasa a discreto.
- **La portada se queda con dos**, uno por tramo: es una página que se recorre
  hacia abajo, y el afinador de la portada es un tramo entero con su propia
  acción, que no se ve a la vez que la de arriba.

## Consecuencias

- La regla no la vigila un test: depende de lo que cada pantalla tenga a la vista
  en cada estado. Se comprueba contando en el navegador, como se hizo aquí.
- Donde el candado de un plan es **lo único** que hay —el repaso sin plan, las
  ideas sin plan— su botón sigue con color: ahí es la acción.
- El resto de la fase no pedía cambios de reparto: esas pantallas ya llevaban el
  aspecto de [ADR 0201](./0201-recreo-la-interfaz-se-lee-como-un-juego.md) y una
  cosa por pantalla.

## Alternativas descartadas

- **Plegar los apartados de la cuenta** (contraseña, qué se guarda, borrar). Cada
  uno es un destino del menú del avatar (`/cuenta#contrasena`,
  `/cuenta#privacidad`): quien llega por ahí encontraría una fila cerrada y
  tendría que pulsar otra vez.
- **Quitar el botón del apartado de planes en el profesor** y dejar un enlace en
  una frase. Es el contenido entero de ese apartado, y con doce palabras
  alrededor el enlace se pierde.
- **Un solo botón con color en toda la portada.** El del afinador dejaría de
  parecer lo que es: lo que pone en marcha ese tramo.
- **Un test que cuente botones con color por fichero.** Cuenta lo que hay
  escrito, no lo que se ve: una pantalla con dos estados que no coinciden nunca
  saldría como culpable.
