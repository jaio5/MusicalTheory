# ADR 0230 — El tempo de una grabación sale del audio

Fecha: 2026-12-20 · Estado: aceptada · Amplía:
[ADR 0229](./0229-una-grabacion-se-escribe-en-la-cancion.md)

## Contexto

Una grabación que se sube se escribía al tempo que hubiera puesto (adr/0229). Lo
escrito se cuadra contra un tempo: con otro, los acordes salen con duraciones
que no son y un punteo, con las figuras corridas. Y quien sube una nota de voz
no sabe a cuántos pulsos por minuto tocó.

## Decisión

**El análisis de una grabación saca también su tempo, y una canción vacía se
escribe a ese tempo.**

- `tempoDeUnaGrabacion` (`audio/tempo-de-una-grabacion.ts`): cien veces por
  segundo mide cuánto crece el espectro —los ataques— y busca cada cuánto se
  repiten con la autocorrelación de esa curva, mirando a uno, dos, tres, cuatro y
  seis pulsos, y prefiriendo lo que cae cerca de 120. Entre 50 y 220.
- Va en el worker, con los acordes y el tono.
- **Solo si la canción no tiene partes.** Con algo escrito ya tiene su tempo y lo
  nuevo se cuadra contra ese.
- **Se dice y se cambia**: «A 142 pulsos por minuto», con «La mitad» y «El doble»
  a un toque, que vuelven a escribir la misma grabación. Si entra algo, ese tempo
  queda como el de la canción.

**Medido** (`pnpm medir:tempo`, [docs/MEDIR.md](../MEDIR.md)) con GuitarSet, cuyo
tempo va en el nombre de cada toma, dando por bueno un 4 %:

| Conjunto               | Bien       | Mitad o doble | Tresillo (⅔, 1½) | Otra cosa |
| ---------------------- | ---------- | ------------- | ---------------- | --------- |
| Ajuste (00 a 03), U-87 | 175 de 240 | 22            | 22               | 21        |
| **Ciego (04 y 05)**    | 79 de 120  | 14            | 18               | 9         |
| Ajuste, pastilla       | 170 de 240 | 18            | 27               | 25        |

## Alternativas descartadas

- **Seguir con el tempo puesto.** Acierta solo si coincide.
- **Normalizar la curva con su media local** antes de la autocorrelación, y otros
  repartos de pesos: entre 168 y 175 de 240, sin diferencia que defender.
- **Botones para los tresillos** (⅔ y 1½). Son tantos fallos como la mitad y el
  doble, pero cuatro botones para un número es más de lo que se lee; el tempo se
  cambia también en la barra.
- **Un seguidor de pulsos** (programación dinámica sobre la curva). Daría además
  dónde cae cada pulso; es otro trabajo, y no hay con qué medirlo aquí.
- **Cambiar el tempo de una canción que ya tiene partes.** Movería lo escrito.

## Consecuencias

- **Una de cada tres grabaciones sale a un tempo que no es**, y de esas, una de
  cada cuatro ni siquiera a un pariente. Por eso se enseña.
- Sigue sin saberse **dónde cae el compás**: el uno es el primer sonido, y el
  compás, el que hay puesto.
- Una grabación que cambia de tempo se escribe a uno solo.
- El conjunto ciego de GuitarSet queda gastado para esta pregunta.
