# ADR 0217 — El oído se practica suelto, y cuenta como la práctica del día

Fecha: 2026-12-15 · Estado: aceptada · Amplía:
[ADR 0162](./0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md)
· Se apoya en: [ADR 0022](./0022-aprender-de-oido.md)

## Contexto

El oído solo se practicaba avanzando por el camino, o en los tres pasos de oído
que trae la práctica del día mezclados con leer y tocar. Quien quería un rato
solo de oído no tenía dónde. Una pantalla de entrenamiento suelto se había
descartado para no duplicar la meta diaria y la racha: si se hacía, tenía que
compartir exactamente esa racha.

## Decisión

**`/aprender/practica?solo=oido` es la práctica del día, pero solo de escuchar.**
No es otra pantalla ni otra cuenta: la misma `PracticaScreen`, la misma sesión de
pasos y el mismo final.

- **La construye el dominio** (`practicaDeOido`) con las unidades de oído
  terminadas: hasta ocho pasos de escuchar y elegir. Con pocas unidades, cada una
  da más de un ejercicio, sin repetir ninguno.
- **Cuenta igual que la del día**: la XP de un repaso y la racha, por el mismo
  `finishReview`. No hay otra meta ni otra racha.
- **«Otra distinta»** saca otra el mismo día: el oído se practica a demanda. La
  del día sigue saliendo igual cada vez que se abre.
- **Gratis, y sin la cola**: no lleva delante las preguntas del repaso guardado,
  aunque haya plan. Con plan, los aciertos y fallos se apuntan como en la del día.
- Se llega desde la práctica del día, con «Solo oído», y se vuelve con «La
  práctica del día».

## Alternativas descartadas

- **Una pantalla de entrenamiento propia**, con su ruta y su progreso. Es lo que
  se descartó en su día: otra meta que mantener y otra racha que explicar.
- **Elegir qué se practica** (intervalos, acordes, ritmo). Pide un selector y
  saber qué tiene hecho cada uno; mezclado sale de lo terminado sin preguntar.
- **Que no dé XP**, para que no se pueda sumar a base de rondas. La práctica del
  día ya se puede repetir y suma igual; tratar distinto al oído sería una regla
  más que contar.
- **Con unidades sin terminar**, para practicar desde el primer día. Preguntaría
  cosas que nadie ha explicado todavía.

## Lo que no arregla

- **Sin probar con personas**, como las unidades de oído mismas: no se sabe si
  ocho pasos seguidos de oído cansan.
- **Los dictados salen para elegir, no para escribir**: es lo que hace la práctica
  del día con el oído.
- **Cada ronda vuelve a dar la XP de un repaso.** Es lo mismo que pasa al repetir
  la práctica del día.
- Solo en Chromium con el sonido de la aplicación; no mirado en un teléfono real.
