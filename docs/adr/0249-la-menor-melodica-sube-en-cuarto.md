# ADR 0249 — La menor melódica sube en las melodías desde 4.º

Fecha: 2026-12-21 · Estado: aceptada · Completa:
[ADR 0248](./0248-la-sensible-entra-en-las-melodias-en-menor.md)

## Contexto

Desde el adr/0248 las melodías en menor llevan la sensible, pero solo por los
giros que evitan el sexto: 8–7–8 y 5–7–8. Subir por grados del quinto a la tónica
no se podía, porque entre el sexto natural y la sensible hay una segunda
aumentada. Es justo el giro para el que existe la menor melódica, que la teoría
explica en 3.º (`e3-melodica`) y que una prueba de acceso al Profesional da por
sabido al entonar.

## Decisión

**Desde 4.º del Elemental, una melodía en menor puede subir 5–6–7–8 con el sexto
y el séptimo alzados.** Lo decide el nivel (`sensible.melodica`): 4.º y los dos
cursos de Lenguaje del Profesional.

Las reglas, en `sensiblesDe`, siguen cerradas:

- **El sexto solo se alza dentro de ese giro**: viene del quinto, va al séptimo
  alzado y este a la tónica. Tampoco antes de la tercera nota.
- **Un sexto alzado no convive con un sexto natural** en la misma melodía, igual
  que el séptimo: no hay becuadro de precaución.
- **Las dos alzadas cuentan para el tope del curso**, que es de tres.
- Bajando no cambia nada: el menor baja natural, 8–7–6.

**Una de cada tres melodías en menor la busca, y entonces se construye**: la
melodía del curso acaba en 5–6–7–8 si la nota de antes llega al quinto con el
salto que el curso ha visto (`conLaSubidaMelodica`). Por azar el giro apenas
salía. Si en doscientos intentos no se puede, se queda una con la sensible sola.

**En cada unidad de cantar y de dictado de esos cursos, la última melodía de
Practica y la de Úsalo van en menor y la llevan**: sin eso, con las tonalidades
mayores de por medio, una unidad entera podía no enseñarla ni una vez.

En 4.º el dictado avisa de las dos notas por su nombre y dice que es la menor
melódica; en el Profesional no avisa. La explicación de después dice por qué sube
el sexto.

## Consecuencias

- Fuera de esas dos melodías fijas, con las cuarenta semillas y tres largos de la
  prueba llevan la subida melódica 16 de 120 melodías en menor de cada curso que
  la canta, y 65 de 120 alguna alzada.
- **La subida va siempre al final de la melodía** cuando se construye: quien haga
  muchos dictados puede aprender a esperarla ahí.
- Sigue sin contrastarse con una programación oficial y sin probarse con alumnos,
  como el adr/0248.
- El cromatismo en mayor entra después, en el Profesional
  ([adr/0251](./0251-el-cromatismo-entra-en-las-melodias-del-profesional.md)).

## Alternativas descartadas

**Dejarlo al azar.** Las melodías del curso casi nunca traen 5–6–7–8 seguido y
sin otro sexto: la unidad no lo enseñaría.

**Alzar el sexto en cualquier subida hacia el séptimo.** Llegar al sexto alzado
de salto deja intervalos que 4.º no entona; desde el quinto es un tono.

**La melódica también al bajar, con becuadros.** Es como se escribe una escala,
pero pide alzada y natural de la misma nota en una melodía sin barras de compás,
que es lo que el adr/0248 evita.

**Dos de cada tres melodías con ella.** Con el giro siempre al final, el dictado
se volvería adivinable.
