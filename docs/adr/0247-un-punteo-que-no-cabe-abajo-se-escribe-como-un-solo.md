# ADR 0247 — Un punteo que no cabe abajo se escribe como un solo

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0171](./0171-la-tablatura-del-punteo-y-el-capo.md)

## Contexto

La tablatura del punteo elige cuerda y traste con unos costes ajustados a mano
contra dos corpus escritos en una sesión, que no están en el repositorio
(adr/0171): 83,2 % a ciegas, sin manera de repetirlo.

GuitarSet grabó cada cuerda por separado, y sus anotaciones dicen en qué cuerda
sonó cada nota de 180 solos de seis guitarristas. Con eso hay por primera vez una
medida que se repite: `pnpm medir:tab` le da a `tabDelPunteo` las alturas y los
tiempos y cuenta en cuántas notas elige la cuerda del guitarrista.

La primera medida dio el 50,6 % con tres guitarristas, y el fallo tenía una
forma: en 3818 de 9462 notas elegía la cuerda de al lado más aguda, con un traste
medio de 4,7 donde ellos tocaron en el 6,9, y ponía al aire 1062 notas donde
ellos 350. Trataba un solo como una melodía de método: bajaba a la primera
posición a por las cuerdas al aire.

## Decisión

**Hay dos juegos de costes, y los elige la melodía.**

- **Si cabe entera en la primera posición** —cada nota existe entre el aire y el
  traste 4—, se escribe como hasta ahora: abajo y con las cuerdas al aire gratis.
  Es como la escribe un método y lo que fijan las pruebas de adr/0171.
- **Si no cabe, es un solo**: una cuerda al aire se cobra siempre, y cada traste
  que recorre la mano al cambiar de posición cuesta el triple (1,5 en vez de
  0,5). Lo demás no cambia.

Los dos números salieron de mirar a tres guitarristas (00, 01 y 02) y se
midieron una vez con los otros tres (03, 04 y 05), que no se habían mirado.

## Consecuencias

- **A ciegas, de 58,0 % a 65,7 %** de las notas en la cuerda del guitarrista
  (90 solos, 7399 notas). Con los tres que se miraron, de 50,6 % a 63,2 %.
- No hay una sola digitación buena: el cien por cien no existe y la cifra sirve
  para comparar un ajuste con otro, no como nota.
- **Los solos que caben abajo siguen mal**: 32 de los 90 que se miraron caben en
  la primera posición, y con los costes de método aciertan el 40 %; con los de
  solo darían el 65 %. Se quedan así a propósito: no hay manera de distinguir en
  las notas un solo que cabe abajo de una melodía de quien empieza —se probó con
  la parte de notas que son cuerdas al aire, y no separa—, y la de quien empieza
  es la que esta aplicación escribe más.
- La medida es de solos de jazz, funk, rock, bossa y cantautor tocados por
  guitarristas con oficio. No dice nada de melodías de principiante.
- Lo de adr/0171 que sigue igual: repite cuerda en los arpegios, no desliza por
  una cuerda y solo sabe la afinación estándar.

## Alternativas descartadas

**Los costes de solo para todo.** Con los tres guitarristas mirados daba el
70,2 %, siete puntos más. Rompe nueve pruebas de diseño: la escala de Do deja la
primera posición y «Estrellita» pierde su Sol al aire. Los guitarristas de
GuitarSet no son quien aprende con un método.

**Quitar además lo que cuesta pisar y subir de traste.** Medio punto más con los
tres mirados (70,8 %): no compensa tocar dos constantes más.

**Seguir ajustando contra corpus escritos a mano.** Los escribe quien ajusta, no
se pueden repetir y ya no están.
