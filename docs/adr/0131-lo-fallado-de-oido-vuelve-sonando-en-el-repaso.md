# ADR 0131 — Lo fallado de oído vuelve sonando en el repaso

Fecha: 2026-10-15 · Estado: aceptada · Corrige:
[ADR 0022](./0022-aprender-de-oido.md)

## Contexto

El repaso de lo fallado mezcla preguntas de teoría, de oído y de tocar en una cola.
Las de oído llegaban **escritas y sin sonido**, y esto se dejó anotado como
carencia en `docs/ROADMAP.md`. Con el dictado de intervalos y el melódico se
volvió absurdo: la pregunta pide oír dos notas o una melodía, y sin oírlas no se
puede contestar. [ADR 0022](./0022-aprender-de-oido.md) decía que el oído se
entrena en su unidad; no lo decía por este caso, y pedía además que el sonido no
saliera solo.

## Decisión

**Una pregunta de oído del repaso suena igual que en su unidad.** El gesto de
escuchar se saca a una pieza, `features/learn/Escuchar.tsx` (`useEscuchar` y el
botón), que usan la unidad de oído y `ReviewSession`: mismo reproductor, mismo
programa (`programaDe`) y mismo pulso. El reproductor se pide una vez por repaso,
no una por pregunta.

**Sin sonar solo, tampoco al pasar a la siguiente.** En la unidad, «Siguiente» suena
en el mismo gesto porque quien lo pulsa está pidiendo oír. En el repaso la cola
mezcla tipos y quien pulsa «Siguiente» no sabe qué viene: que suene sin pedirlo es
el ruido que el ADR 0022 no quiere al entrar en una pantalla. El botón no se gasta,
como allí.

El aviso al fallar una de oído dice qué hacer: volver a pulsar escuchar con la
respuesta delante.

## Consecuencias

- Se cierra la entrada del ROADMAP que lo anotaba.
- El repaso necesita una tonalidad para sonar; sin ella se ofrecen las cuatro
  tonalidades antes de empezar, como ya hacía.
- La cola vieja guardada en el navegador sigue valiendo: no cambia la posición de
  ninguna pregunta.

## Alternativas descartadas

- **Dejar el repaso sin sonido y quitar de él las preguntas de oído.** Lo que se
  falla de oído es justo lo que más conviene repasar, y sacarlo del repaso lo
  dejaba fuera de la repetición espaciada.
- **Que suene solo al llegar a cada pregunta.** Es el ruido sin pedirlo del ADR
  0022, y peor aquí: la cola mezcla tipos y se oiría algo ante una pregunta que
  quizá es de teoría.
- **Copiar el reproductor en el repaso.** Dos copias de la misma reproducción se
  separan; con una pieza, el sonido de una pregunta es el mismo en los dos sitios.
