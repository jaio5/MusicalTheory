# ADR 0223 — El oído suelto se elige por familias

Fecha: 2026-12-18 · Estado: aceptada · Amplía:
[ADR 0217](./0217-el-oido-se-practica-suelto-y-cuenta-como-la-practica-del-dia.md)

## Contexto

La práctica de oído sale mezclada de todas las unidades de oído terminadas. Quien
quiere un rato solo de ritmo, o solo de intervalos, tiene que pulsar «Otra
distinta» hasta que le toque. El ADR 0217 descartó elegir porque pedía un
selector y saber qué tiene hecho cada uno; quedó en el roadmap como lo siguiente.

## Decisión

**En «Práctica de oído» se elige de qué, entre cuatro familias, y solo las que ya
tienen algo hecho.**

- **Cuatro familias**: «Intervalos y melodías», «Ritmo», «Escalas» y «Acordes».
  Cada clase de ejercicio va a una (`FAMILIA_DE`, en
  `core/music/practica-del-dia.ts`), y una clase nueva no compila hasta decir a
  cuál.
- **«Todo» es lo que sale sin elegir**: la mezcla de siempre. Elegir no se guarda:
  al volver a entrar sale «Todo».
- **Solo se ven las familias con alguna unidad terminada**, y el mando no aparece
  con menos de dos: con una sola, elegirla es lo mismo que no elegir.
- Lo demás no cambia: hasta ocho pasos, «Otra distinta», la misma XP y la misma
  racha.

## Alternativas descartadas

- **Las diecinueve clases de ejercicio, una a una.** Es la lista del temario, no
  lo que piensa quien practica: «hoy, ritmo», no «hoy, dominantes secundarias».
  Y con una sola unidad por opción casi todas darían la misma ronda.
- **Tres familias, como decía el roadmap** (intervalos, acordes, ritmo). Las
  escalas y los modos enteros no son ni intervalos ni acordes, y metidos en
  «Acordes» esa familia sería casi todo.
- **Partir «Acordes»** en especies y progresiones. Es la mayor —doce de
  diecinueve unidades—, pero la frontera no es clara para quien empieza.
- **Guardar lo elegido** en el navegador o en la dirección. Otra cosa que
  recordar y que explicar; se elige con un toque cada vez.
- **Enseñar todas las familias y apagar las vacías.** Un mando apagado pide
  explicar por qué, y la pantalla ya dice que se practica con lo terminado.

## Lo que no arregla

- **Sin probar con personas**, ni mirado en un navegador: está comprobado con
  pruebas de componente.
- **«Con sensible y sin ella» va con las escalas** aunque suene con acordes: es
  una decisión de reparto, y un profesor podría ponerla en la otra.
- Los dictados siguen saliendo para elegir, no para escribir.
