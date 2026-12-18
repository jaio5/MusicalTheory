# ADR 0226 — Se leen las siete claves, y las tres nuevas sin armadura

Fecha: 2026-12-18 · Estado: aceptada · Amplía:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) y
[ADR 0176](./0176-el-compas-compuesto-pasa-a-segundo-y-la-dorica-entra-con-las-menores.md)

## Contexto

Las claves de do en 1.ª y en 2.ª y la de fa en 3.ª se explican en 2.º del
Profesional (`p2-claves-y-transporte`), pero no se leían: el pentagrama sabía
cuatro claves. La de do y la de fa ya se dibujan plantadas en una línea, así que
las tres que faltan son las mismas dos figuras en otra línea.

## Decisión

**El pentagrama sabe las siete claves, y `p2-leer-notas` las lee.**

- **Do en 1.ª y en 2.ª** son la clave de do en la primera y la segunda línea, con
  el Do central en ella; **fa en 3.ª** es la de fa en la tercera, con el Fa de
  debajo del Do central.
- **Sin armadura.** Pedir la armadura en una de las tres es un error del
  programa: dónde se escribe cada alteración en ellas no está escrito aquí.
- **En 2.º del Profesional**, que es donde se explican. Aprende enseña una nota
  suelta en cada una de las tres y una lectura corta en la última; Practica lee
  cuatro claves —do en 4.ª y las tres nuevas— y no las siete; Úsalo, la última y
  otra de antes.

## Alternativas descartadas

- **Calcular la armadura desplazando la de sol.** Sale un sitio para cada
  alteración, pero no hay con qué comprobar que es el que se imprime; en do en
  4.ª ya hizo falta una tabla aparte.
- **Siete lecturas en Practica**, una por clave: siete lecturas de dieciséis
  notas seguidas en una lección.
- **Una unidad nueva solo para las tres.** Mueve el temario y el avance guardado
  por algo que cabe en la unidad de leer notas del curso.

## Lo que no arregla

- **Sin probar con lectores ajenos.**
- Las tres claves nuevas no salen en preguntas con armadura, ni en el dictado ni
  en cantar, que siguen en clave de sol.
- Los ejercicios de `p2-leer-notas` cambian; no tenían posición guardada.
- En Practica de ese curso ya no se leen sol, fa en 4.ª ni do en 3.ª.
