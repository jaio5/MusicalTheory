# ADR 0224 — Los dictados de la práctica de oído también se escriben

Fecha: 2026-12-18 · Estado: aceptada · Amplía:
[ADR 0217](./0217-el-oido-se-practica-suelto-y-cuenta-como-la-practica-del-dia.md)

## Contexto

En la práctica de oído todo sale para escuchar y elegir, también los dictados: el
ritmo y la melodía que sonaron se reconocen entre varias opciones. En la prueba
de acceso el dictado se escribe, y las unidades ya saben pedirlo así: el ritmo
con fichas (`dictadoConstruido`) y la melodía en el pentagrama (`dictadoEscrito`).
El ADR 0217 lo dejó dicho como lo que no arreglaba.

## Decisión

**En la práctica de oído, uno de cada dos dictados se escribe.**

- **Solo los dictados**: los de ritmo —también la síncopa y el 6/8— y los de
  melodía. Lo demás no tiene qué escribir y sigue saliendo para elegir.
- **Alternan**: cada unidad da uno para elegir y otro para escribir, y el día
  decide por cuál empieza.
- **Con el mismo origen** que la pregunta de elegir: suena lo mismo, y acertarlo
  o fallarlo se apunta en la misma pregunta del repaso.
- La práctica del día no cambia: sus pasos de oído siguen siendo de elegir.

## Alternativas descartadas

- **Escribirlos siempre.** Escribir cuesta más que elegir, y una ronda de solo
  ritmo serían ocho dictados seguidos con fichas.
- **Un mando para elegir la forma.** Otro mando en una pantalla que acaba de
  ganar uno (ADR 0223), para algo que se resuelve mezclando.
- **Llevarlo también a la práctica del día.** Son cinco minutos para el día que
  no toca avanzar; el dictado escrito ya entra allí con las unidades prácticas.

## Lo que no arregla

- **Sin probar con personas**, ni mirado en un navegador: está comprobado con
  pruebas del dominio.
- El dictado melódico escrito es de alturas, en clave de sol y con todas las
  notas iguales de largas, como en su unidad.
