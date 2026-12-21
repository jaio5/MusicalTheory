# ADR 0250 — Las melodías del Elemental no saltan un tritono

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md)

## Contexto

Las melodías de cantar y de dictado se sacan grado a grado, con un salto máximo
por curso contado en grados (adr/0169). Contar en grados no distingue una cuarta
justa de una aumentada: del IV al VII en mayor, y del II al VI en menor, hay un
tritono, y la melodía lo saltaba como cualquier otra cuarta o quinta.

Medido con quinientas melodías por curso y modo: llevaban al menos un salto de
tritono entre el 6 % y el 11 % de las del Elemental desde 2.º (31 de 500 en 2.º en
mayor, 56 de 500 en 3.º en menor). En 1.º no puede salir: solo salta terceras.

Un tritono no es un intervalo que se entone en el Elemental; una melodía que lo
pide en frío se falla por la melodía, no por quien canta.

## Decisión

**En los cuatro cursos del Elemental la melodía no salta un tritono**
(`melodia.sinTritono`). Al elegir la nota siguiente se descarta la que queda a
seis semitonos de la anterior, en cualquier octava (`esTritono`), contando sobre
la escala mayor o la menor natural según la tonalidad de la melodía.

En el Profesional no cambia nada: sus melodías lo siguen pudiendo saltar.

## Consecuencias

- Con las mismas quinientas melodías, ninguna del Elemental lo salta ya; las
  demás notas de una melodía que lo tenía cambian desde ese punto, y las que no
  lo tenían salen idénticas.
- `gradosDelNivel` recibe el modo, porque el tritono cae en grados distintos en
  mayor y en menor.
- Con la sensible o el sexto alzados no aparece ninguno nuevo: solo se llega a
  ellos por los giros de los adr/0248 y adr/0249.
- Que el tritono sea materia del Profesional es oficio de aula; no está
  contrastado con una programación oficial.

## Alternativas descartadas

**Quitarlo en todos los cursos.** El Profesional entona intervalos aumentados y
disminuidos; quitárselo sería dárselo más fácil de lo que es.

**Bajar el salto máximo a una tercera.** Quita el tritono y con él las cuartas y
quintas justas, que 2.º ya canta.

**Descartar la melodía entera y sacar otra**, como con la sensible. Aquí basta
con no elegir esa nota: no hay regla que dependa de lo que viene después.
