# ADR 0235 — En Tocando, lo que se hace va antes de lo que se prepara

Fecha: 2026-12-20 · Estado: aceptada · Ajusta:
[ADR 0191](./0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md)

## Contexto

`Tocando` es la entrada de `/componer` y tiene una acción: «Tocar». Mirando la
pantalla con la hoja en blanco, en portátil (1280×800) y en teléfono (390×844),
el orden de lectura era otro: primero «Opciones de la toma», un mando de
ajustes; después «Probar el sonido»; en tercer lugar «Tocar»; y la frase que
dice qué pasa al tocar, al final y en gris. Nada en la pantalla decía a primera
vista para qué sirve.

## Decisión

Con la hoja en blanco y sin tocar, la pantalla se lee así, de arriba abajo:

1. Un titular, «Toca algo y sale escrito», y debajo la frase «Al parar, lo
   tocado entra en la canción.».
2. «Tocar».
3. Las otras dos maneras de empezar: «Subir una grabación» y «Empezar de una
   idea».
4. Lo que prepara la toma: «Probar el sonido», «Opciones de la toma» y la
   entrada del estudio.

El titular no sale con algo ya escrito —ahí manda la lista de lo que llevas— ni
en «Solo grabar», que no escribe y no puede prometerlo. Contando y tocando,
tampoco. El orden de «Tocar» antes que los ajustes vale siempre, también con la
hoja escrita.

## Lo comprobado

- Capturas en 1280×800 (claro) y 390×844 (oscuro) con Chromium: el titular, el
  botón y las alternativas caben sin desplazar, y el orden es el de arriba.
- `TocarParaEscribir.test.tsx`: el titular está con la hoja en blanco y se va al
  elegir «Solo grabar».

No está probado con personas que el orden nuevo se entienda mejor.

## Alternativas descartadas

- **Cambiar el orden con `order-*` de CSS.** El tabulador seguiría pasando por
  los ajustes antes que por «Tocar»: lo que se ve y lo que recorre el teclado
  tienen que coincidir.
- **Meter «Probar el sonido» dentro de «Opciones de la toma».** Lo esconde a
  quien abre el micro por primera vez, que es quien lo necesita.
- **Un titular también con la hoja escrita.** Empujaría la lista de lo que
  llevas, que es lo que se mira al volver.

## Consecuencias

- Las opciones de la toma ya no se leen antes de tocar: el resumen del pliegue
  sigue diciendo qué papel y qué clic están puestos, debajo del botón.
- El rótulo de lo que suena («Suena a acordes», «Suena a punteo») sigue arriba
  mientras se toca.
