"""
El arte de aprender, píxel a píxel: las viñetas de cada curso, las insignias de las
medallas y la escena de la celebración.

Se ejecuta desde la raíz del proyecto:

    python3 arte/aprender/build.py                 # reescribe las imágenes y el módulo TS
    python3 arte/aprender/build.py --muestra DIR   # y además deja la hoja de contacto en DIR

Pide Pillow, porque lo que escribe son PNG, como la portada
([adr/0069](../../docs/adr/0069-la-portada-es-una-escena-de-pixel.md)).

**Por qué PNG y no rectángulos de SVG.** Por lo mismo que la portada: lo que se
dibuja aquí es la sala, y la sala es de noche en los dos temas, así que pintar con
variables no gana nada. Y son píxeles con textura —la espuma de la pared, la luz
tramada de la bombilla, la madera— que como rectángulos serían miles de números en
el JavaScript de `/aprender`. Las tres hojas pesan unos pocos kilobytes. **La
mascota sí va en SVG**, con sus variables (`arte/mascota/build.py`): la escena de
la celebración pinta su sala aquí y pone al muñeco encima.

**Solo con los colores de `src/ui/paleta-de-la-sala.ts`**: la sala de noche con la
luz de la bombilla, el latón, el verde de la válvula y el granate de la alfombra.
Ni uno más: si algo pide otro color, lo que está mal es ese algo. Eran los de la
interfaz hasta que esta cambió de aspecto (docs/adr/0201); la sala se quedó con
los suyos. La paleta de aquí abajo es el espejo de ese módulo y `ui/arte.test.tsx`
comprueba que cada píxel de las tres hojas sale de él.

Lo que escribe:

- `src/ui/_arte/vinetas.png`: una viñeta de 160×64 por curso, una debajo de otra.
- `src/ui/_arte/insignias.png`: una insignia de 16×16 por medalla, en dos filas,
  la ganada y la que falta.
- `src/ui/_arte/celebracion.png`: la sala de la celebración en fotogramas, de la
  bombilla apagada a todo encendido.
- `src/ui/arte-pixeles.ts`, con las medidas y el orden de cada hoja. No se edita a
  mano.
"""

from __future__ import annotations

import argparse
import math
import subprocess
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
CARPETA = RAIZ / 'src/ui/_arte'
MODULO = RAIZ / 'src/ui/arte-pixeles.ts'

# ---------------------------------------------------------------- la paleta

# Cada valor es uno de `src/ui/paleta-de-la-sala.ts`; el nombre es el del papel
# que hace en el dibujo, y al lado, el token de la interfaz del que salió en su día.
PALETA: dict[str, str] = {
    # La sala, de la sombra a la luz.
    'noche': '#0A0E19',  # night, background (oscuro)
    'sombra': '#131824',  # surface (oscuro)
    'pared': '#1E2432',  # surfaceRaised (oscuro)
    'borde': '#303747',  # border (oscuro)
    'gris': '#535B6C',  # textMuted (claro)
    'acero': '#788093',  # borderStrong (oscuro)
    'niebla': '#A6AEC0',  # textMuted (oscuro)
    'hielo': '#D5D9E3',  # border (claro)
    'luz': '#F4F0E7',  # bulb, text (oscuro)
    # El latón y la madera, que aquí son la misma rampa.
    'cuero': '#533A1E',  # brassDim (oscuro)
    'nogal': '#7A420A',  # brassBright (claro)
    'laton-oscuro': '#97570D',  # brass (claro)
    'laton': '#E3A04B',  # brass (oscuro)
    'laton-luz': '#F4C87E',  # brassBright (oscuro)
    'crema': '#E7CDA5',  # brassDim (claro)
    # El granate de la alfombra y el rojo del piloto.
    'granate': '#5E1927',  # oxblood (oscuro)
    'carmin': '#9D1137',  # oxbloodBright (claro)
    'rojo': '#B32130',  # oxblood (claro)
    'coral': '#FB9494',  # oxbloodBright (oscuro)
    # El verde de la válvula.
    'pino': '#166238',  # tubeBright (claro)
    'verde': '#227C45',  # tube (claro)
    'musgo': '#3D7E5D',  # tube (oscuro)
    'menta': '#85D5AB',  # tubeBright (oscuro)
}

Punto = tuple[int, int]

BAYER = (
    (0, 8, 2, 10),
    (12, 4, 14, 6),
    (3, 11, 1, 9),
    (15, 7, 13, 5),
)


def umbral(x: int, y: int) -> float:
    """El umbral de la trama ordenada en ese punto, entre 0 y 1."""
    return (BAYER[y % 4][x % 4] + 0.5) / 16


def tramado(x: int, y: int, valor: float, rampa: list[str]) -> str:
    """Un valor continuo llevado a la rampa con trama ordenada, sin bandas."""
    entero = math.floor(valor)
    if valor - entero > umbral(x, y):
        entero += 1
    return rampa[max(0, min(len(rampa) - 1, entero))]


class Lienzo:
    """Una rejilla de nombres de color; `None` es transparente."""

    def __init__(self, ancho: int, alto: int) -> None:
        self.ancho, self.alto = ancho, alto
        self.p: list[list[str | None]] = [[None] * ancho for _ in range(alto)]

    def px(self, x: int, y: int, color: str | None) -> None:
        if 0 <= x < self.ancho and 0 <= y < self.alto:
            self.p[y][x] = color

    def get(self, x: int, y: int) -> str | None:
        if 0 <= x < self.ancho and 0 <= y < self.alto:
            return self.p[y][x]
        return None

    def rect(self, x0: int, y0: int, x1: int, y1: int, color: str | None) -> None:
        """Relleno, con los dos extremos dentro."""
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, color)

    def linea(self, x0: int, y0: int, x1: int, y1: int, color: str) -> None:
        """Bresenham: nunca dobla un píxel en las esquinas."""
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        error = dx + dy
        while True:
            self.px(x0, y0, color)
            if x0 == x1 and y0 == y1:
                return
            doble = 2 * error
            if doble >= dy:
                error += dy
                x0 += sx
            if doble <= dx:
                error += dx
                y0 += sy

    def pintar(self, puntos: dict[Punto, str], dx: int = 0, dy: int = 0) -> None:
        for (x, y), color in puntos.items():
            self.px(x + dx, y + dy, color)

    def pegar(self, otro: Lienzo, dx: int, dy: int) -> None:
        for y in range(otro.alto):
            for x in range(otro.ancho):
                if otro.p[y][x] is not None:
                    self.px(x + dx, y + dy, otro.p[y][x])

    def colores(self) -> set[str]:
        return {c for fila in self.p for c in fila if c is not None}


# ---------------------------------------------------------------- formas

def rectangulo(x0: int, y0: int, x1: int, y1: int) -> set[Punto]:
    return {(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}


def elipse(cx: float, cy: float, rx: float, ry: float) -> set[Punto]:
    """Los puntos dentro de una elipse, medidos desde el centro de cada píxel."""
    return {
        (x, y)
        for y in range(math.floor(cy - ry), math.ceil(cy + ry) + 1)
        for x in range(math.floor(cx - rx), math.ceil(cx + rx) + 1)
        if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1
    }


def trapecio(y0: int, y1: int, arriba: tuple[float, float], abajo: tuple[float, float]) -> set[Punto]:
    """De `arriba` (x izquierda, x derecha) en la fila y0 a `abajo` en la y1."""
    puntos = set()
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, y1 - y0)
        izquierda = round(arriba[0] + (abajo[0] - arriba[0]) * t)
        derecha = round(arriba[1] + (abajo[1] - arriba[1]) * t)
        puntos |= {(x, y) for x in range(izquierda, derecha + 1)}
    return puntos


def borde(mascara: set[Punto]) -> set[Punto]:
    """Lo de la máscara que toca fuera por un lado (sin diagonales)."""
    return {
        (x, y)
        for (x, y) in mascara
        if any((x + dx, y + dy) not in mascara for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    }


def solido(
    lienzo: Lienzo,
    mascara: set[Punto],
    contorno: str | None,
    sombra: str,
    medio: str,
    luz: str,
) -> None:
    """
    Un volumen con la luz de arriba a la izquierda, que es donde cuelga la bombilla.

    El filo es el contorno; dentro, la fila de arriba y la columna de la izquierda
    reciben la luz y las de enfrente se quedan en sombra. Sin contorno, el filo es
    la sombra: para lo que va pegado a otra cosa y no necesita recortarse.
    """
    filo = borde(mascara)
    dentro = mascara - filo
    filo_dentro = borde(dentro)
    for punto in mascara:
        x, y = punto
        if punto in filo:
            color = contorno if contorno is not None else sombra
        elif punto in filo_dentro and ((x - 1, y) in filo or (x, y - 1) in filo):
            color = luz
        elif punto in filo_dentro and ((x + 1, y) in filo or (x, y + 1) in filo):
            color = sombra
        else:
            color = medio
        lienzo.px(x, y, color)


# ---------------------------------------------------------------- la sala

RAMPA_PARED = ['noche', 'sombra', 'pared', 'borde']
RAMPA_SUELO = ['noche', 'sombra', 'cuero']


def sala(
    lienzo: Lienzo,
    bombilla: Punto | None,
    suelo: int,
    alcance: float = 56.0,
    encendida: bool = True,
) -> None:
    """
    La pared de espuma, el zócalo y la tarima, con la luz de la bombilla.

    La espuma es la de la portada: tejas de cuñas que cambian de sentido de una a
    otra, más pequeñas porque la viñeta se pinta a dos y no a tres. Hacia los
    cantos todo se apaga: la sala acaba en oscuro, no en un borde.
    """
    lado = 8
    ancho, alto = lienzo.ancho, lienzo.alto

    def cuanta(x: int, y: int) -> float:
        if bombilla is None or not encendida:
            return 0.0
        bx, by = bombilla
        return max(0.0, 1 - math.hypot((x - bx) / 1.3, y - by) / alcance)

    def apagado(x: int, y: int) -> float:
        dx = (x - ancho / 2) / (ancho / 2)
        dy = (y - alto / 2) / (alto / 2)
        return max(0.0, math.hypot(dx * 0.8, dy) - 0.7) * 2.2

    for y in range(alto):
        for x in range(ancho):
            luz = cuanta(x, y)
            if y < 2:
                lienzo.px(x, y, 'noche')
                continue
            if y < suelo:
                teja_x, teja_y = x // lado, (y - 2) // lado
                dentro_x, dentro_y = x % lado, (y - 2) % lado
                horizontal = (teja_x + teja_y) % 2 == 0
                fase = (dentro_y if horizontal else dentro_x) % 3
                relieve = (1, 0, -1)[fase]
                if dentro_x == 0 or dentro_y == 0:
                    relieve = -1
                valor = 1.2 + relieve * (0.35 + luz * 0.5) + luz * 2.6 - apagado(x, y)
                color = tramado(x, y, valor, RAMPA_PARED)
                # Lo más cerca de la bombilla se templa, a puntos sueltos: con el
                # cuero en manchas enteras, la pared se leía como madera.
                if color == 'borde' and luz > 0.62 and umbral(x, y) < (luz - 0.62) * 1.4:
                    color = 'cuero'
                lienzo.px(x, y, color)
            elif y == suelo:
                lienzo.px(x, y, 'borde' if luz > 0.25 else 'pared')
            elif y == suelo + 1:
                lienzo.px(x, y, 'noche')
            else:
                # Tablas de cuatro filas, con la junta a tresbolillo.
                fila = (y - suelo - 2) // 4
                junta = (y - suelo - 2) % 4 == 3 or (x + fila * 13) % 29 == 0
                valor = 0.6 + luz * 2.2 - apagado(x, y) - (0.6 if junta else 0)
                lienzo.px(x, y, tramado(x, y, valor, RAMPA_SUELO))


def bombilla(lienzo: Lienzo, x: int, y: int, encendida: bool = True) -> None:
    """La bombilla desnuda, colgada de su cable desde el techo."""
    for fila in range(0, y - 3):
        lienzo.px(x, fila, 'borde')
    lienzo.rect(x - 1, y - 3, x + 1, y - 2, 'acero')
    lienzo.px(x + 1, y - 2, 'gris')
    if encendida:
        cristal = {(x - 1, y - 1): 'laton', (x, y - 1): 'luz', (x + 1, y - 1): 'laton',
                   (x - 2, y): 'laton', (x - 1, y): 'luz', (x, y): 'luz', (x + 1, y): 'laton-luz',
                   (x + 2, y): 'laton-oscuro', (x - 1, y + 1): 'laton-luz', (x, y + 1): 'laton-luz',
                   (x + 1, y + 1): 'laton', (x, y + 2): 'laton-oscuro'}
    else:
        cristal = {(x - 1, y - 1): 'gris', (x, y - 1): 'acero', (x + 1, y - 1): 'gris',
                   (x - 2, y): 'borde', (x - 1, y): 'acero', (x, y): 'gris', (x + 1, y): 'gris',
                   (x + 2, y): 'borde', (x - 1, y + 1): 'gris', (x, y + 1): 'gris',
                   (x + 1, y + 1): 'borde', (x, y + 2): 'borde'}
    lienzo.pintar(cristal)


def sombra_en_el_suelo(lienzo: Lienzo, x0: int, x1: int, y: int) -> None:
    """La sombra de lo que apoya: dos filas de noche, la de fuera tramada."""
    for x in range(x0, x1 + 1):
        lienzo.px(x, y, 'noche')
        if (x + y) % 2 == 0:
            lienzo.px(x, y + 1, 'noche')


def alfombra(lienzo: Lienzo, x0: int, x1: int, y0: int, y1: int) -> None:
    """La alfombra persa de la portada: granate, con su orla de puntos."""
    for y in range(y0, y1 + 1):
        # Un trapecio: la fila de delante es más ancha, que es la perspectiva.
        sangria = (y1 - y) // 2
        for x in range(x0 + sangria, x1 - sangria + 1):
            orla = y in (y0 + 1, y1 - 1) or x in (x0 + sangria + 1, x1 - sangria - 1)
            if y in (y0, y1) or x in (x0 + sangria, x1 - sangria):
                color = 'noche'
            elif orla:
                color = 'crema' if (x + y) % 2 == 0 else 'granate'
            else:
                centro = abs(x - (x0 + x1) / 2) / ((x1 - x0) / 2) + abs(y - (y0 + y1) / 2) / ((y1 - y0) / 2)
                color = 'carmin' if centro < 0.45 and (x + y) % 2 == 0 else 'granate'
            lienzo.px(x, y, color)


# ---------------------------------------------------------------- piezas que se repiten

def guitarra(
    lienzo: Lienzo,
    cx: int,
    pie: int,
    madera: tuple[str, str, str, str] = ('cuero', 'nogal', 'laton-oscuro', 'laton'),
    tipo: str = 'acustica',
    alto: int = 50,
) -> None:
    """
    Una guitarra de pie, vista de frente.

    `madera` es (contorno, sombra, medio, luz). La acústica lleva boca; la eléctrica,
    pastillas y golpeador; la de cuernos, los dos cuernos arriba.
    """
    abajo = pie
    ancho = 10 if tipo == 'acustica' else 9
    cuerpo = elipse(cx + 0.5, abajo - 8, ancho, 8.5)
    if tipo == 'acustica':
        cuerpo |= elipse(cx + 0.5, abajo - 19, ancho - 3, 6.5)
    elif tipo == 'cuernos':
        cuerpo |= elipse(cx + 0.5, abajo - 14, ancho - 1, 6)
        cuerpo |= elipse(cx - 5.5, abajo - 20, 2.5, 4) | elipse(cx + 6.5, abajo - 20, 2.5, 4)
    else:
        cuerpo |= elipse(cx + 0.5, abajo - 17, ancho - 2, 6)
        cuerpo |= elipse(cx - 4.5, abajo - 22, 2, 3)
    arriba_cuerpo = min(y for _, y in cuerpo)
    # El mástil y la pala.
    cabeza = abajo - alto
    mastil = rectangulo(cx - 1, cabeza + 6, cx + 2, arriba_cuerpo + 2)
    solido(lienzo, mastil, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    pala = rectangulo(cx - 2, cabeza, cx + 3, cabeza + 5)
    solido(lienzo, pala, 'noche', madera[0], madera[1], madera[2])
    for y in (cabeza + 1, cabeza + 3):
        lienzo.px(cx - 3, y, 'acero')
        lienzo.px(cx + 4, y, 'acero')
    for y in range(cabeza + 7, arriba_cuerpo + 2, 3):
        lienzo.px(cx, y, 'laton-luz')
        lienzo.px(cx + 1, y, 'laton-luz')
    solido(lienzo, cuerpo, 'noche', madera[1], madera[2], madera[3])
    # El brillo del barniz, arriba a la izquierda del cuerpo bajo.
    for dx, dy in ((-6, -12), (-5, -13), (-7, -10), (-7, -9)):
        if (cx + dx, abajo + dy) in cuerpo and (cx + dx, abajo + dy) not in borde(cuerpo):
            lienzo.px(cx + dx, abajo + dy, 'luz' if madera[3] in ('laton', 'crema', 'hielo') else madera[3])
    if tipo == 'acustica':
        lienzo.pintar({p: 'noche' for p in elipse(cx + 0.5, abajo - 13, 3, 3)})
        lienzo.rect(cx - 3, abajo - 6, cx + 4, abajo - 5, 'noche')
    else:
        lienzo.rect(cx - 2, abajo - 16, cx + 3, abajo - 15, 'noche')
        lienzo.rect(cx - 2, abajo - 10, cx + 3, abajo - 9, 'noche')
        lienzo.px(cx - 2, abajo - 16, 'acero')
        lienzo.px(cx - 2, abajo - 10, 'acero')
        lienzo.rect(cx - 2, abajo - 6, cx + 3, abajo - 6, 'acero')
        for dx, dy in ((5, -6), (6, -4), (4, -3)):
            lienzo.px(cx + dx, abajo + dy, 'hielo')
    # Las cuerdas, una línea clara de la cejuela al puente.
    for y in range(cabeza + 6, abajo - 5):
        if lienzo.get(cx, y) not in ('noche',) or y < arriba_cuerpo:
            lienzo.px(cx + 1, y, 'niebla' if y % 2 else 'hielo')


def notas_en_pentagrama(
    lienzo: Lienzo,
    x0: int,
    x1: int,
    y0: int,
    tinta: str,
    lineas: str,
    notas: list[tuple[int, int]],
    plica_arriba: bool = True,
) -> None:
    """
    Cinco líneas, una cada dos filas, y cabezas de 2×2 con su plica.

    `paso` cuenta desde la línea de abajo, de una en una fila: 0 es la quinta
    línea, 1 el espacio de encima, 2 la cuarta línea…
    """
    for i in range(5):
        lienzo.linea(x0, y0 + 2 * i, x1, y0 + 2 * i, lineas)
    for x, paso in notas:
        fila = y0 + 8 - paso
        lienzo.rect(x, fila - 1, x + 1, fila, tinta)
        if plica_arriba:
            lienzo.linea(x + 2, fila - 1, x + 2, fila - 6, tinta)
        else:
            lienzo.linea(x - 1, fila, x - 1, fila + 5, tinta)


# ---------------------------------------------------------------- dibujos a mano

# Lo que es demasiado pequeño para sacarlo de formas —una clave, un número de
# neón, el icono de una insignia— se dibuja a mano, letra a letra. Cada letra es un
# color del mapa que se le pase y el punto es transparente.

CLAVE_DE_SOL = '''
..X..
.X.X.
.X.X.
..XX.
..X..
.XX..
X.X..
X.XXX
X.X.X
.XXX.
..X..
X.X..
.X...
'''

CLAVE_DE_FA = '''
.XXXX...
X....X.X
XX...X..
XX...X.X
.....X..
....X...
..XX....
XX......
'''


def dibujo(lienzo: Lienzo, texto: str, x: int, y: int, colores: dict[str, str]) -> None:
    for j, fila in enumerate(texto.strip('\n').splitlines()):
        for i, letra in enumerate(fila):
            if letra in colores:
                lienzo.px(x + i, y + j, colores[letra])


# ---------------------------------------------------------------- las viñetas

# Lo que mide cada viñeta: ancha y baja, para la cabecera de un curso. Se pinta a
# dos, 320×128, que cabe en un teléfono de 360 con su margen.
VINETA = (160, 64)
SUELO = 46


def lienzo_de_vineta(bombilla_x: int, bombilla_y: int = 9, alcance: float = 60.0) -> Lienzo:
    lienzo = Lienzo(*VINETA)
    sala(lienzo, (bombilla_x, bombilla_y), SUELO, alcance)
    bombilla(lienzo, bombilla_x, bombilla_y)
    return lienzo


def atril(lienzo: Lienzo, cx: int, pie: int) -> None:
    """El atril con su partitura: la bandeja inclinada y tres patas."""
    lienzo.linea(cx, pie - 2, cx - 9, pie + 2, 'gris')
    lienzo.linea(cx + 1, pie - 2, cx + 10, pie + 2, 'acero')
    lienzo.linea(cx, pie - 1, cx, pie + 3, 'gris')
    sombra_en_el_suelo(lienzo, cx - 10, cx + 11, pie + 3)
    lienzo.rect(cx, 30, cx + 1, pie - 1, 'acero')
    lienzo.rect(cx + 1, 30, cx + 1, pie - 1, 'gris')
    lienzo.rect(cx - 1, 38, cx + 2, 39, 'gris')
    bandeja = trapecio(10, 30, (cx - 17, cx + 18), (cx - 19, cx + 20))
    solido(lienzo, bandeja, 'noche', 'sombra', 'borde', 'gris')
    lienzo.rect(cx - 19, 30, cx + 20, 31, 'acero')
    lienzo.rect(cx - 19, 31, cx + 20, 31, 'gris')
    # La partitura: un papel de la luz de la bombilla, con su pentagrama.
    papel = trapecio(8, 29, (cx - 14, cx + 13), (cx - 15, cx + 15))
    solido(lienzo, papel, None, 'hielo', 'luz', 'luz')
    notas_en_pentagrama(lienzo, cx - 12, cx + 12, 12, 'noche', 'niebla', [(cx - 9, 2), (cx - 4, 4), (cx + 1, 6), (cx + 6, 3)])
    notas_en_pentagrama(lienzo, cx - 12, cx + 12, 21, 'noche', 'niebla', [(cx - 9, 5), (cx - 3, 1), (cx + 3, 3), (cx + 8, 7)])


def vineta_elemental_1() -> Lienzo:
    """1.º de Elemental, el sonido escrito: el atril con su partitura y la guitarra del primer día."""
    lienzo = lienzo_de_vineta(30)
    alfombra(lienzo, 30, 132, 49, 60)
    atril(lienzo, 64, 52)
    sombra_en_el_suelo(lienzo, 100, 121, 55)
    guitarra(lienzo, 110, 55, alto=50)
    # Su soporte, dos patas de alambre.
    lienzo.linea(104, 55, 101, 57, 'acero')
    lienzo.linea(117, 55, 120, 57, 'acero')
    # El estuche abierto en el suelo, a la derecha: el primer día.
    estuche = trapecio(51, 58, (126, 152), (124, 154))
    solido(lienzo, estuche, 'noche', 'sombra', 'pared', 'borde')
    lienzo.rect(127, 53, 151, 56, 'granate')
    lienzo.rect(127, 53, 151, 53, 'carmin')
    lienzo.rect(131, 54, 133, 55, 'noche')
    return lienzo


def metronomo(lienzo: Lienzo, cx: int, pie: int, alto: int = 30) -> None:
    """El metrónomo de pirámide, de madera, con el péndulo marcando a un lado."""
    cuerpo = trapecio(pie - alto, pie, (cx - 3, cx + 4), (cx - 11, cx + 12))
    solido(lienzo, cuerpo, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    cara = trapecio(pie - alto + 4, pie - 6, (cx - 1, cx + 2), (cx - 6, cx + 7))
    solido(lienzo, cara, None, 'laton', 'crema', 'luz')
    for y in range(pie - alto + 6, pie - 7, 3):
        lienzo.px(cx, y, 'laton-oscuro')
        lienzo.px(cx + 1, y, 'laton-oscuro')
    lienzo.linea(cx + 1, pie - 8, cx + 7, pie - alto + 2, 'gris')
    lienzo.linea(cx, pie - 8, cx + 6, pie - alto + 2, 'acero')
    lienzo.rect(cx + 3, pie - alto + 9, cx + 6, pie - alto + 11, 'laton')
    lienzo.px(cx + 3, pie - alto + 9, 'laton-luz')
    lienzo.rect(cx + 3, pie - alto + 11, cx + 6, pie - alto + 11, 'laton-oscuro')
    lienzo.rect(cx - 11, pie - 5, cx + 12, pie - 5, 'laton-oscuro')
    lienzo.rect(cx - 12, pie - 4, cx + 13, pie, 'cuero')
    lienzo.rect(cx - 12, pie - 4, cx + 13, pie - 4, 'nogal')
    lienzo.rect(cx - 12, pie, cx + 13, pie, 'noche')


def taburete(lienzo: Lienzo, x0: int, x1: int, y: int, pie: int) -> None:
    asiento = rectangulo(x0, y, x1, y + 3)
    solido(lienzo, asiento, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    for x in (x0 + 2, x1 - 3):
        lienzo.rect(x, y + 4, x + 1, pie, 'cuero')
        lienzo.px(x, y + 4, 'nogal')
    lienzo.rect(x0 + 3, pie - 4, x1 - 3, pie - 4, 'cuero')
    sombra_en_el_suelo(lienzo, x0 - 1, x1 + 1, pie + 1)


def libros(lienzo: Lienzo, x0: int, pie: int) -> None:
    """Una pila de métodos de lenguaje musical."""
    tapas = [('granate', 'carmin', 26), ('pino', 'verde', 22), ('cuero', 'nogal', 25), ('sombra', 'borde', 20)]
    y = pie
    for i, (oscuro, claro, ancho) in enumerate(tapas):
        x = x0 + (i % 2) * 2
        lienzo.rect(x, y - 3, x + ancho, y, oscuro)
        lienzo.rect(x, y - 3, x + ancho, y - 3, claro)
        lienzo.rect(x + ancho - 1, y - 2, x + ancho, y - 1, 'luz')
        lienzo.rect(x + 2, y - 1, x + ancho - 3, y - 1, claro if i % 2 else oscuro)
        y -= 4
    sombra_en_el_suelo(lienzo, x0 - 1, x0 + 28, pie + 1)


def diapason(lienzo: Lienzo, x: int, y: int) -> None:
    """El diapasón, apoyado en la pared: dos púas y su mango."""
    for dx in (0, 4):
        lienzo.rect(x + dx, y, x + dx + 1, y + 10, 'niebla')
        lienzo.px(x + dx, y, 'hielo')
    lienzo.rect(x, y + 10, x + 5, y + 12, 'acero')
    lienzo.rect(x + 2, y + 13, x + 3, y + 18, 'acero')
    lienzo.px(x + 3, y + 13, 'gris')


def vineta_elemental_2() -> Lienzo:
    """2.º de Elemental, intervalos, frases y armaduras: el metrónomo en su taburete."""
    lienzo = lienzo_de_vineta(98)
    taburete(lienzo, 64, 100, 34, 56)
    metronomo(lienzo, 82, 33, 28)
    libros(lienzo, 24, 56)
    # Un diapasón en el suelo y dos notas de neón, un intervalo, en la pared.
    neon_intervalo(lienzo, 122, 10)
    diapason(lienzo, 124, 37)
    return lienzo


def neon_intervalo(lienzo: Lienzo, x: int, y: int) -> None:
    """Dos negras de neón a una tercera: un intervalo encendido en la pared."""
    for nx, ny in ((x, y + 14), (x + 9, y + 10)):
        for dx, dy in ((0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2)):
            lienzo.px(nx + dx, ny + dy, 'menta')
        lienzo.rect(nx + 3, ny - 12, nx + 3, ny + 1, 'menta')
    lienzo.linea(x + 3, y + 2, x + 12, y - 2, 'menta')
    lienzo.linea(x + 3, y + 3, x + 12, y - 1, 'menta')
    # El resplandor sobre la pared, tramado: el neón ilumina, no flota.
    for py in range(y - 5, y + 20):
        for px in range(x - 4, x + 18):
            if lienzo.get(px, py) not in ('menta',) and (px + py) % 2 == 0:
                cerca = any(lienzo.get(px + dx, py + dy) == 'menta' for dx in (-2, -1, 1, 2) for dy in (-2, -1, 1, 2))
                if cerca:
                    lienzo.px(px, py, 'pino')


def vineta_elemental_3() -> Lienzo:
    """3.º de Elemental, el modo menor: la pizarra con la escala escrita en tiza."""
    lienzo = lienzo_de_vineta(30)
    # El caballete, detrás de la pizarra.
    lienzo.linea(56, 8, 46, 57, 'cuero')
    lienzo.linea(57, 8, 47, 57, 'nogal')
    lienzo.linea(116, 8, 126, 57, 'cuero')
    lienzo.linea(86, 8, 86, 54, 'cuero')
    sombra_en_el_suelo(lienzo, 44, 128, 57)
    marco = rectangulo(40, 5, 132, 40)
    solido(lienzo, marco, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    tablero = rectangulo(43, 8, 129, 37)
    for x, y in tablero:
        # La pizarra con el polvo de tiza mal borrado.
        borrado = ((x * 7 + y * 3) % 11 == 0) or ((x + 2 * y) % 17 == 0 and y < 22)
        lienzo.px(x, y, 'verde' if borrado else 'pino')
    lienzo.rect(43, 8, 129, 8, 'noche')
    lienzo.rect(43, 8, 43, 37, 'noche')
    # La escala de la menor en tiza: ocho notas que suben, y la tercera y la sexta
    # marcadas, que es lo que la hace menor.
    escala = [(52 + i * 9, 0 + i) for i in range(8)]
    notas_en_pentagrama(lienzo, 46, 126, 16, 'luz', 'niebla', escala)
    # La clave de sol, en tiza.
    dibujo(lienzo, CLAVE_DE_SOL, 47, 12, {'X': 'hielo'})
    # Los bemoles de la tercera y la sexta, en latón: es lo que la hace menor.
    for nota in (2, 5):
        bx, by = 52 + nota * 9 - 3, 16 + 8 - nota
        lienzo.rect(bx, by - 4, bx, by, 'laton')
        lienzo.px(bx + 1, by - 1, 'laton')
        lienzo.px(bx + 1, by, 'laton')
    lienzo.rect(48, 30, 56, 30, 'hielo')
    lienzo.rect(60, 31, 75, 31, 'niebla')
    lienzo.rect(80, 30, 88, 30, 'niebla')
    # La repisa de la tiza.
    lienzo.rect(40, 41, 132, 42, 'nogal')
    lienzo.rect(40, 42, 132, 42, 'cuero')
    lienzo.rect(60, 40, 64, 40, 'luz')
    lienzo.rect(70, 40, 72, 40, 'hielo')
    lienzo.rect(108, 39, 113, 40, 'gris')
    lienzo.rect(108, 39, 113, 39, 'acero')
    return lienzo


def combo(lienzo: Lienzo, x0: int, y0: int, x1: int, y1: int, encendido: bool = True, vumetro: int = 0) -> None:
    """
    El ampli de la portada en pequeño: tolex negro, el panel de latón con sus
    mandos y el piloto, y la rejilla de tela.
    """
    caja = rectangulo(x0, y0, x1, y1)
    solido(lienzo, caja, 'noche', 'noche', 'sombra', 'borde')
    # El panel: apagado, el latón se queda sin la luz de las válvulas.
    lienzo.rect(x0 + 2, y0 + 2, x1 - 2, y0 + 6, 'laton' if encendido else 'laton-oscuro')
    lienzo.rect(x0 + 2, y0 + 2, x1 - 2, y0 + 2, 'laton-luz' if encendido else 'laton')
    lienzo.rect(x0 + 2, y0 + 6, x1 - 2, y0 + 6, 'laton-oscuro' if encendido else 'nogal')
    for i, x in enumerate(range(x0 + 5, x1 - 8, 4)):
        lienzo.rect(x, y0 + 3, x + 1, y0 + 4, 'noche')
        lienzo.px(x, y0 + 3, 'gris')
    piloto = 'coral' if encendido else 'granate'
    lienzo.rect(x1 - 5, y0 + 3, x1 - 4, y0 + 4, piloto)
    if encendido:
        lienzo.px(x1 - 5, y0 + 3, 'luz')
    # La rejilla: tela gruesa, con la trama en diagonal.
    rejilla = rectangulo(x0 + 3, y0 + 9, x1 - 3, y1 - 3)
    for x, y in rejilla:
        lienzo.px(x, y, 'borde' if (x + y) % 3 == 0 else ('pared' if (x - y) % 3 == 0 else 'sombra'))
    lienzo.rect(x0 + 2, y0 + 8, x1 - 2, y0 + 8, 'noche')
    # La chapa con el nombre.
    lienzo.rect(x0 + 5, y1 - 6, x0 + 12, y1 - 5, 'laton')
    lienzo.rect(x0 + 5, y1 - 5, x0 + 12, y1 - 5, 'laton-oscuro')
    # Las esquineras de metal.
    for x, y in ((x0, y0), (x1 - 1, y0), (x0, y1 - 1), (x1 - 1, y1 - 1)):
        lienzo.rect(x, y, x + 1, y + 1, 'acero')
    sombra_en_el_suelo(lienzo, x0 - 1, x1 + 1, y1 + 1)


def diagrama_de_acorde(lienzo: Lienzo, x: int, y: int) -> None:
    """El cartel de un acorde en la pared: la rejilla del diagrama y sus dedos."""
    solido(lienzo, rectangulo(x, y, x + 19, y + 24), 'noche', 'hielo', 'luz', 'luz')
    lienzo.rect(x + 3, y + 3, x + 16, y + 3, 'noche')
    for i in range(6):
        lienzo.linea(x + 3 + i * 2 + (1 if i > 2 else 0), y + 4, x + 3 + i * 2 + (1 if i > 2 else 0), y + 19, 'acero')
    for j in range(1, 5):
        lienzo.linea(x + 3, y + 3 + j * 4, x + 16, y + 3 + j * 4, 'niebla')
    for cuerda, traste in ((1, 3), (2, 2), (4, 1)):
        cx = x + 3 + cuerda * 2 + (1 if cuerda > 2 else 0)
        cy = y + 3 + traste * 4 - 2
        lienzo.rect(cx - 1, cy, cx + 1, cy + 1, 'laton-oscuro')
    lienzo.rect(x + 4, y + 21, x + 15, y + 22, 'laton')


def vineta_elemental_4() -> Lienzo:
    """4.º de Elemental, los acordes de la tonalidad: el ampli, la eléctrica y el cartel del acorde."""
    lienzo = lienzo_de_vineta(24)
    alfombra(lienzo, 22, 140, 50, 61)
    combo(lienzo, 70, 22, 112, 54)
    guitarra(lienzo, 50, 56, madera=('granate', 'granate', 'rojo', 'coral'), tipo='cuernos', alto=48)
    # El cable de la guitarra al ampli, por el suelo.
    lienzo.linea(56, 53, 62, 57, 'noche')
    lienzo.linea(62, 57, 76, 57, 'noche')
    lienzo.linea(76, 57, 80, 50, 'noche')
    diagrama_de_acorde(lienzo, 124, 7)
    # Un pedal, delante del ampli.
    solido(lienzo, rectangulo(118, 51, 127, 57), 'noche', 'pino', 'verde', 'musgo')
    lienzo.rect(121, 53, 124, 54, 'noche')
    lienzo.px(120, 52, 'menta')
    return lienzo


def piano_de_pared(lienzo: Lienzo, x0: int, x1: int, arriba: int, pie: int) -> None:
    """El piano vertical: mueble de madera, la tapa de las teclas y el atril con su papel."""
    mueble = rectangulo(x0, arriba, x1, pie)
    solido(lienzo, mueble, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    # La tapa de arriba, que sobresale.
    tapa = rectangulo(x0 - 2, arriba - 2, x1 + 2, arriba + 1)
    solido(lienzo, tapa, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    # El panel de delante, con su moldura.
    panel = rectangulo(x0 + 4, arriba + 4, x1 - 4, arriba + 17)
    solido(lienzo, panel, 'cuero', 'cuero', 'nogal', 'laton-oscuro')
    # El papel en el atril.
    papel = rectangulo((x0 + x1) // 2 - 10, arriba + 6, (x0 + x1) // 2 + 10, arriba + 16)
    solido(lienzo, papel, None, 'hielo', 'luz', 'luz')
    for i in range(4):
        lienzo.linea((x0 + x1) // 2 - 8, arriba + 8 + i * 2, (x0 + x1) // 2 + 8, arriba + 8 + i * 2, 'niebla')
    # El teclado: blancas de tres, negras en grupos de dos y de tres.
    y = arriba + 20
    lienzo.rect(x0 - 3, y - 1, x1 + 3, y - 1, 'noche')
    lienzo.rect(x0 - 3, y, x1 + 3, y + 4, 'luz')
    lienzo.rect(x0 - 3, y + 4, x1 + 3, y + 4, 'niebla')
    lienzo.rect(x0 - 3, y + 5, x1 + 3, y + 6, 'cuero')
    lienzo.rect(x0 - 3, y + 6, x1 + 3, y + 6, 'noche')
    for i, x in enumerate(range(x0 - 3, x1 + 3, 3)):
        lienzo.rect(x, y, x, y + 4, 'niebla')
        if i % 7 in (0, 1, 3, 4, 5):
            lienzo.rect(x + 2, y, x + 3, y + 2, 'noche')
    # Las patas y los pedales.
    for x in (x0 + 1, x1 - 3):
        lienzo.rect(x, y + 7, x + 2, pie - 1, 'nogal')
        lienzo.px(x + 2, y + 7, 'cuero')
    for dx in (-4, 0, 4):
        lienzo.rect((x0 + x1) // 2 + dx, pie - 1, (x0 + x1) // 2 + dx + 1, pie - 1, 'laton')
    sombra_en_el_suelo(lienzo, x0 - 3, x1 + 3, pie + 1)


def vineta_profesional_1() -> Lienzo:
    """1.º de Profesional, funciones y cadencias: el piano de pared, con su banqueta y su lámpara."""
    lienzo = lienzo_de_vineta(132)
    piano_de_pared(lienzo, 36, 112, 20, 56)
    # La banqueta, delante.
    taburete(lienzo, 58, 88, 50, 60)
    # Encima, el metrónomo y una pila de partituras.
    metronomo(lienzo, 98, 17, 14)
    for i, (oscuro, claro) in enumerate((('hielo', 'luz'), ('niebla', 'hielo'), ('hielo', 'luz'))):
        lienzo.rect(44 + i, 15 - i * 2, 66 - i, 16 - i * 2, oscuro)
        lienzo.rect(44 + i, 15 - i * 2, 66 - i, 15 - i * 2, claro)
    return lienzo


def vineta_profesional_2() -> Lienzo:
    """2.º de Profesional, inversiones y enlace: el pentagrama a cuatro voces y la clave de fa de neón."""
    lienzo = lienzo_de_vineta(18)
    # El papel pautado, clavado en la pared: el sistema de piano con sus dos claves.
    papel = rectangulo(34, 5, 108, 41)
    solido(lienzo, papel, 'noche', 'hielo', 'luz', 'luz')
    for x, y in ((35, 6), (107, 6)):
        lienzo.px(x, y, 'rojo')
    lienzo.linea(38, 10, 38, 35, 'noche')
    lienzo.linea(39, 10, 38, 11, 'noche')
    lienzo.linea(39, 35, 38, 34, 'noche')
    # Soprano y contralto arriba, tenor y bajo abajo: plicas arriba la voz de
    # encima de cada pentagrama, abajo la de debajo.
    soprano = [(46, 6), (58, 7), (70, 8), (82, 7), (94, 6)]
    contralto = [(46, 2), (58, 3), (70, 3), (82, 4), (94, 2)]
    tenor = [(46, 6), (58, 5), (70, 6), (82, 6), (94, 4)]
    bajo = [(46, 0), (58, -1), (70, 2), (82, 1), (94, 0)]
    notas_en_pentagrama(lienzo, 40, 104, 10, 'noche', 'niebla', soprano)
    notas_en_pentagrama(lienzo, 40, 104, 10, 'noche', 'niebla', contralto, plica_arriba=False)
    notas_en_pentagrama(lienzo, 40, 104, 25, 'noche', 'niebla', tenor)
    notas_en_pentagrama(lienzo, 40, 104, 25, 'noche', 'niebla', bajo, plica_arriba=False)
    dibujo(lienzo, CLAVE_DE_SOL, 40, 8, {'X': 'noche'})
    dibujo(lienzo, CLAVE_DE_FA, 40, 25, {'X': 'noche'})
    for x in (52, 76, 100):
        lienzo.linea(x, 10, x, 18, 'gris')
        lienzo.linea(x, 25, x, 33, 'gris')
    # La clave de fa de neón, grande, en verde.
    neon = Lienzo(40, 40)
    clave = CLAVE_DE_FA
    for j, fila in enumerate(clave.strip('\n').splitlines()):
        for i, letra in enumerate(fila):
            if letra == 'X':
                neon.rect(i * 3, j * 3, i * 3 + 2, j * 3 + 2, 'menta')
    lienzo.pegar(neon, 120, 8)
    resplandor(lienzo, 116, 4, 152, 36, 'menta', 'pino')
    # El escritorio, con el lápiz y la goma.
    tablero = rectangulo(28, 43, 114, 46)
    solido(lienzo, tablero, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    for x in (32, 108):
        lienzo.rect(x, 47, x + 2, 58, 'cuero')
        lienzo.px(x, 47, 'nogal')
    sombra_en_el_suelo(lienzo, 30, 112, 59)
    lienzo.linea(60, 42, 74, 41, 'laton')
    lienzo.px(74, 41, 'gris')
    lienzo.rect(84, 41, 88, 42, 'coral')
    return lienzo


def resplandor(lienzo: Lienzo, x0: int, y0: int, x1: int, y1: int, foco: str, halo: str) -> None:
    """El reflejo del neón en la pared: a cuadros, alrededor de lo encendido."""
    encendidos = {(x, y) for y in range(y0, y1) for x in range(x0, x1) if lienzo.get(x, y) == foco}
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (x, y) in encendidos or (x + y) % 2:
                continue
            if any((x + dx, y + dy) in encendidos for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2)):
                lienzo.px(x, y, halo)


def saxo(lienzo: Lienzo, x: int, pie: int) -> None:
    """El saxo alto en su soporte: el tubo de latón, el codo y la campana abierta."""
    tubo = set()
    # El cuerpo baja recto y algo inclinado, de la boquilla al codo.
    for y in range(pie - 40, pie - 8):
        t = (y - (pie - 40)) / 32
        cx = x + round(t * 4)
        ancho = 2 + round(t * 2.5)
        tubo |= {(cx + d, y) for d in range(-ancho // 2, ancho - ancho // 2 + 1)}
    # El codo y la campana, que sube a la derecha.
    tubo |= elipse(x + 7, pie - 6, 6, 4.5)
    tubo |= trapecio(pie - 22, pie - 6, (x + 12, x + 18), (x + 9, x + 15))
    tubo |= elipse(x + 15.5, pie - 23, 5, 2)
    solido(lienzo, tubo, 'cuero', 'laton-oscuro', 'laton', 'laton-luz')
    # La boca de la campana, oscura por dentro.
    lienzo.pintar({p: 'nogal' for p in elipse(x + 15.5, pie - 23, 3.5, 1)})
    # Las llaves: botones de nácar a lo largo del cuerpo.
    for y in range(pie - 34, pie - 12, 4):
        cx = x + round((y - (pie - 40)) / 32 * 4)
        lienzo.px(cx, y, 'luz')
        lienzo.px(cx + 1, y, 'crema')
    # El tudel y la boquilla, que salen hacia la izquierda.
    lienzo.linea(x - 1, pie - 41, x - 5, pie - 44, 'laton')
    lienzo.linea(x, pie - 41, x - 4, pie - 44, 'laton-oscuro')
    lienzo.rect(x - 8, pie - 46, x - 5, pie - 45, 'noche')
    # El soporte: dos patas.
    lienzo.linea(x + 7, pie - 2, x + 1, pie + 2, 'acero')
    lienzo.linea(x + 7, pie - 2, x + 14, pie + 2, 'gris')
    sombra_en_el_suelo(lienzo, x - 1, x + 16, pie + 3)


def contrabajo(lienzo: Lienzo, cx: int, pie: int) -> None:
    """El contrabajo apoyado: el que pone el bajo de todos los acordes de séptima."""
    cuerpo = elipse(cx + 0.5, pie - 9, 12, 10) | elipse(cx + 0.5, pie - 25, 10, 8) | rectangulo(cx - 8, pie - 22, cx + 9, pie - 14)
    mastil = rectangulo(cx - 1, pie - 52, cx + 2, pie - 31)
    solido(lienzo, mastil, 'noche', 'noche', 'sombra', 'borde')
    voluta = elipse(cx + 1, pie - 55, 3, 3)
    solido(lienzo, voluta, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    solido(lienzo, cuerpo, 'noche', 'cuero', 'nogal', 'laton-oscuro')
    # Las efes y el puente.
    for dx in (-5, 6):
        lienzo.linea(cx + dx, pie - 18, cx + dx, pie - 12, 'noche')
        lienzo.px(cx + dx - 1, pie - 19, 'noche')
        lienzo.px(cx + dx + 1, pie - 11, 'noche')
    lienzo.rect(cx - 3, pie - 13, cx + 4, pie - 13, 'crema')
    lienzo.rect(cx - 1, pie - 10, cx + 2, pie - 3, 'noche')
    for y in range(pie - 51, pie - 13):
        lienzo.px(cx + 1, y, 'niebla' if y % 2 else 'hielo')
    lienzo.rect(cx, pie, cx + 1, pie + 2, 'acero')
    sombra_en_el_suelo(lienzo, cx - 12, cx + 13, pie + 1)


def vineta_profesional_3() -> Lienzo:
    """3.º de Profesional, acordes de séptima: el saxo, el contrabajo y un siete de neón."""
    lienzo = lienzo_de_vineta(84)
    alfombra(lienzo, 16, 120, 50, 61)
    contrabajo(lienzo, 40, 54)
    saxo(lienzo, 80, 53)
    # El taburete del que toca, con el sombrero encima.
    taburete(lienzo, 100, 116, 40, 56)
    lienzo.rect(102, 36, 114, 37, 'noche')
    lienzo.rect(104, 33, 112, 36, 'sombra')
    lienzo.rect(104, 35, 112, 35, 'rojo')
    lienzo.px(104, 33, 'borde')
    # Un siete de neón, en el rojo del piloto.
    for y in range(10, 13):
        lienzo.rect(128, y, 146, y, 'coral' if y == 11 else None)
    lienzo.linea(146, 11, 136, 34, 'coral')
    lienzo.linea(145, 11, 135, 34, 'coral')
    lienzo.rect(132, 22, 144, 22, 'coral')
    resplandor(lienzo, 124, 6, 152, 38, 'coral', 'granate')
    return lienzo


def altavoz(lienzo: Lienzo, x0: int, y0: int, x1: int, y1: int) -> None:
    """Un monitor de estudio: caja negra, el cono grande y el pequeño."""
    solido(lienzo, rectangulo(x0, y0, x1, y1), 'noche', 'noche', 'sombra', 'borde')
    cx = (x0 + x1) / 2 + 0.5
    for radio, color in ((5, 'noche'), (4, 'pared'), (2, 'borde'), (1, 'acero')):
        lienzo.pintar({p: color for p in elipse(cx, y1 - 7.5, radio, radio)})
    for radio, color in ((2, 'noche'), (1, 'gris')):
        lienzo.pintar({p: color for p in elipse(cx, y0 + 4.5, radio, radio)})


def vineta_profesional_4() -> Lienzo:
    """4.º de Profesional, dominantes secundarias y modulación: la mesa de mezclas, de una tonalidad a otra."""
    lienzo = lienzo_de_vineta(80, 7)
    # La mesa, con su superficie inclinada hacia quien mira.
    mesa = trapecio(26, 44, (30, 130), (24, 136))
    solido(lienzo, mesa, 'noche', 'sombra', 'pared', 'borde')
    canales = 12
    for i in range(canales):
        x = 31 + i * 8 + (i >= 6) * 1
        # Tres mandos por canal, de latón el de la ganancia.
        for j, y in enumerate((29, 32, 35)):
            lienzo.rect(x + 1, y, x + 2, y + 1, 'laton' if j == 0 else 'acero')
            lienzo.px(x + 1, y, 'laton-luz' if j == 0 else 'niebla')
        # La ranura del fader y su botón, cada uno a una altura: subiendo hacia la
        # derecha, como una modulación.
        lienzo.rect(x + 2, 38, x + 2, 43, 'noche')
        alto = 43 - min(5, (i * 5) // (canales - 1))
        lienzo.rect(x + 1, alto - 1, x + 3, alto, 'luz')
        lienzo.rect(x + 1, alto, x + 3, alto, 'niebla')
    # Los vúmetros, en el lomo de la mesa.
    lienzo.rect(30, 22, 130, 25, 'noche')
    for i in range(24):
        x = 33 + i * 4
        nivel = 'menta' if i < 14 else ('laton' if i < 20 else 'coral')
        lienzo.rect(x, 23, x + 2, 24, nivel if i < 21 else 'borde')
    # Las patas de la mesa.
    for x in (30, 128):
        lienzo.rect(x, 45, x + 2, 56, 'borde')
        lienzo.px(x, 45, 'acero')
    sombra_en_el_suelo(lienzo, 26, 134, 57)
    # Los dos monitores, en sus pies.
    for x0 in (6, 140):
        altavoz(lienzo, x0, 14, x0 + 14, 34)
        lienzo.rect(x0 + 6, 35, x0 + 8, 56, 'borde')
        lienzo.rect(x0 + 2, 56, x0 + 12, 57, 'gris')
        sombra_en_el_suelo(lienzo, x0 + 1, x0 + 13, 58)
    # Un cable que cae de la mesa al suelo.
    lienzo.linea(110, 45, 114, 52, 'noche')
    lienzo.linea(114, 52, 124, 58, 'noche')
    return lienzo


def pedal_de_efecto(lienzo: Lienzo, x: int, y: int, tonos: tuple[str, str, str], piloto: str) -> None:
    caja = rectangulo(x, y, x + 10, y + 13)
    solido(lienzo, caja, 'noche', tonos[0], tonos[1], tonos[2])
    for dx in (2, 7):
        lienzo.rect(x + dx, y + 2, x + dx + 1, y + 3, 'noche')
        lienzo.px(x + dx, y + 2, 'acero')
    lienzo.px(x + 5, y + 5, piloto)
    lienzo.rect(x + 3, y + 8, x + 7, y + 11, 'acero')
    lienzo.rect(x + 3, y + 8, x + 7, y + 8, 'niebla')


def vineta_profesional_5() -> Lienzo:
    """5.º de Profesional, cromatismo y armonía moderna: el sinte en su tijera y la pedalera."""
    lienzo = lienzo_de_vineta(28)
    # La tijera del teclado.
    lienzo.linea(64, 30, 104, 56, 'borde')
    lienzo.linea(65, 30, 105, 56, 'gris')
    lienzo.linea(104, 30, 64, 56, 'borde')
    lienzo.linea(103, 30, 63, 56, 'gris')
    lienzo.rect(83, 42, 85, 44, 'acero')
    sombra_en_el_suelo(lienzo, 60, 108, 57)
    # El sinte: panel de mandos y un teclado de dos octavas y media.
    cuerpo = rectangulo(44, 16, 124, 30)
    solido(lienzo, cuerpo, 'noche', 'noche', 'sombra', 'pared')
    lienzo.rect(46, 17, 122, 17, 'borde')
    for i in range(12):
        x = 48 + i * 6
        lienzo.rect(x, 19, x + 2, 21, 'acero')
        lienzo.px(x, 19, 'hielo')
        lienzo.px(x + 1, 22, ('menta', 'laton', 'coral', 'menta')[i % 4])
    lienzo.rect(48, 24, 78, 24, 'noche')
    lienzo.rect(49, 24, 49 + 18, 24, 'menta')
    y = 25
    lienzo.rect(46, y, 122, y + 4, 'luz')
    lienzo.rect(46, y + 4, 122, y + 4, 'niebla')
    for i, x in enumerate(range(46, 122, 3)):
        lienzo.rect(x, y, x, y + 4, 'niebla')
        if i % 7 in (0, 1, 3, 4, 5):
            lienzo.rect(x + 2, y, x + 3, y + 2, 'noche')
    # La pedalera, en el suelo: cinco pedales de cinco colores, todo el cromatismo.
    tabla = rectangulo(14, 50, 76, 60)
    solido(lienzo, tabla, 'noche', 'noche', 'sombra', 'borde')
    colores = [
        (('granate', 'rojo', 'coral'), 'luz'),
        (('pino', 'verde', 'musgo'), 'menta'),
        (('laton-oscuro', 'laton', 'laton-luz'), 'coral'),
        (('borde', 'gris', 'acero'), 'menta'),
        (('cuero', 'nogal', 'crema'), 'laton-luz'),
    ]
    for i, (tonos, piloto) in enumerate(colores):
        pedal_de_efecto(lienzo, 16 + i * 12, 45, tonos, piloto)
    sombra_en_el_suelo(lienzo, 14, 76, 61)
    # Los cables, en bucle, de pedal a pedal y hasta el teclado.
    for i in range(4):
        x = 26 + i * 12
        lienzo.linea(x, 47, x + 2, 44, 'noche')
        lienzo.px(x + 3, 44, 'noche')
        lienzo.linea(x + 4, 44, x + 6, 47, 'noche')
    lienzo.linea(76, 52, 90, 58, 'noche')
    lienzo.linea(90, 58, 130, 58, 'noche')
    lienzo.linea(130, 58, 134, 30, 'noche')
    # Un sostenido y un bemol de neón: lo cromático.
    for dx in (0, 4):
        lienzo.rect(136 + dx, 6, 136 + dx, 18, 'menta')
    for dy in (9, 14):
        lienzo.linea(133, dy + 1, 143, dy - 1, 'menta')
    lienzo.rect(148, 4, 148, 18, 'laton-luz')
    for p in ((149, 13), (150, 13), (151, 14), (151, 15), (150, 16), (149, 17)):
        lienzo.px(*p, 'laton-luz')
    resplandor(lienzo, 128, 0, 158, 24, 'menta', 'pino')
    resplandor(lienzo, 128, 0, 158, 24, 'laton-luz', 'cuero')
    return lienzo


def vineta_profesional_6() -> Lienzo:
    """6.º de Profesional, los modos: siete guitarras colgadas, una por modo."""
    lienzo = lienzo_de_vineta(90, 5, alcance=80)
    alfombra(lienzo, 8, 152, 51, 61)
    maderas = [
        (('cuero', 'nogal', 'laton-oscuro', 'laton'), 'acustica'),
        (('granate', 'granate', 'rojo', 'coral'), 'cuernos'),
        (('noche', 'sombra', 'borde', 'acero'), 'electrica'),
        (('laton-oscuro', 'laton-oscuro', 'laton', 'laton-luz'), 'acustica'),
        (('pino', 'pino', 'verde', 'musgo'), 'electrica'),
        (('nogal', 'laton', 'crema', 'luz'), 'cuernos'),
        (('granate', 'carmin', 'rojo', 'coral'), 'electrica'),
    ]
    for i, (madera, tipo) in enumerate(maderas):
        cx = 13 + i * 22
        # Cuelgan de la pala: el gancho en la pared y la guitarra debajo.
        lienzo.rect(cx, 6, cx + 1, 8, 'acero')
        guitarra(lienzo, cx, 47, madera=madera, tipo=tipo, alto=38)
    return lienzo


VINETAS = {
    'elemental-1': vineta_elemental_1,
    'elemental-2': vineta_elemental_2,
    'elemental-3': vineta_elemental_3,
    'elemental-4': vineta_elemental_4,
    'profesional-1': vineta_profesional_1,
    'profesional-2': vineta_profesional_2,
    'profesional-3': vineta_profesional_3,
    'profesional-4': vineta_profesional_4,
    'profesional-5': vineta_profesional_5,
    'profesional-6': vineta_profesional_6,
}


# ---------------------------------------------------------------- las insignias

# Cada insignia es un botón de esmalte de 16×16: el canto de latón, el fondo de la
# sala y el icono encima. Oscura en los dos temas, como la escena: sobre el hielo
# es un botón oscuro y sobre la noche lo separa el canto. La que falta es la misma
# en gris: se ve qué es, y se ve que no está.
INSIGNIA = 16

# Las letras de los iconos. Cada icono mide 10×10 y va en (3, 3).
LETRAS = {
    'L': 'luz', 'l': 'laton-luz', 'b': 'laton', 'o': 'laton-oscuro', 'c': 'cuero',
    'm': 'menta', 'v': 'verde', 'k': 'coral', 'r': 'rojo', 'h': 'hielo', 'i': 'niebla',
    'a': 'acero', 'g': 'gris', 'n': 'noche', 'p': 'pino', 'x': 'carmin', 'u': 'musgo',
}

ICONOS: dict[str, str] = {
    # Una escalera: el primer escalón subido.
    'primer-paso': '''
..........
......lll.
......bbo.
......bbo.
...lllbbo.
...bbbbbo.
lllbbbbbo.
bbbbbbbbo.
oooooooo..
..........
''',
    # Un trozo de mástil con dos dedos puestos.
    'primera-escala': '''
..........
hccchccchc
hiiihiiihi
hcmmhccchc
hcmmhccmmc
hiiihiimmi
hccchccchc
hiiihiiihi
..........
..........
''',
    # Un cinco con su corchea: cinco unidades de tocar.
    'cinco-escalas': '''
.lllll....
.l........
.l......m.
.llll...mm
.....l..m.
.....l..m.
.....l.mm.
.l...l.mm.
..lll.....
..........
''',    # La marca de acierto, en el verde de la válvula.
    'sin-fallar': '''
..........
........mm
.......mmu
......mmu.
mm...mmu..
umm.mmu...
.ummmu....
..umu.....
...u......
..........
''',
    # El cofre del repaso del curso, cerrado y con su cerradura.
    'curso-completo': '''
..........
..oooooo..
.ollllllo.
.obbbbbbo.
.oooccooo.
.obbnlbbo.
.obbnnbbo.
.obbbbbbo.
.oooooooo.
..........
''',
    # La clave de sol: el Lenguaje Musical del Elemental.
    'elemental-superado': '''
....l.....
...l.l....
...l.l....
....ll....
...ll.....
..l.l.....
.l..lll...
.l..l..l..
..l.l.l...
..lll.....
''',
    # La clave de fa: la armonía del Profesional.
    'profesional-superado': '''
..........
..llll....
.l....l.l.
.ll...l...
.ll...l.l.
......l...
.....l....
...ll.....
.ll.......
..........
''',
    # Una casete: la primera canción guardada.
    'primera-cancion': '''
..........
.oooooooo.
obbbbbbbbo
obnnnnnnbo
obnlnnlnbo
obnnnnnnbo
obbbbbbbbo
oboooooobo
oooooooooo
..........
''',
    # El micro que te oyó.
    'de-oido': '''
...aaaa...
..aihhia..
..aihhia..
..aiiiia..
...aaaa...
.o..gg..o.
.o..gg..o.
..ooggoo..
....gg....
...gggg...
''',
    # Un camino que se abre en dos: la salida que elegiste.
    'a-tu-manera': '''
......lll.
.......ll.
......l.l.
.....l....
lllll.....
.....b....
......b.b.
.......bb.
......bbb.
..........
''',
    # El metrónomo: ensayar de principio a fin.
    'ensayo-entero': '''
....oo..n.
...oLho.n.
...oLhon..
..oLhhno..
..oLhbbo..
.oLhhnhho.
.oLhhnhhho
.oooooooo.
.cccccccc.
..........
''',    # Una diana con el dardo clavado en el centro.
    'ensayo-limpio': '''
...rrrr..h
..rLLLLrh.
.rLrrrrh..
.rLrLLhLr.
.rLrLkLLr.
.rLrLLrLr.
.rLrrrrLr.
..rLLLLr..
...rrrr...
..........
''',
    # La válvula encendida: la racha.
    'racha-siete': '''
....hh....
...hiih...
..hmmmmh..
..hmLLmh..
..hmLLmh..
..hmmmmh..
..huuuuh..
..oooooo..
..obbbbo..
...a..a...
''',
    # La hoja del día, tachada: nada pendiente.
    'repaso-al-dia': '''
.a......a.
rrrrrrrrrr
rkkkkkkkkr
hhhhhhhhhh
hhhhhhhhvh
hhhhhhhvhh
hhvhhhvhhh
hhhvhvhhhh
hhhhvhhhhh
iiiiiiiiii
''',
    # El anillo de la meta, cerrado.
    'meta-diaria': '''
...mmmm...
..mm..mm..
.m......m.
mm..ll..mu
m..llll..u
m..llll..u
mm..ll..uu
.u......u.
..uu..uu..
...uuuu...
''',
}

# Lo que tiene luz se apaga a gris en la que falta, y lo oscuro se queda oscuro.
APAGADO = {
    'luz': 'gris', 'laton-luz': 'gris', 'laton': 'gris', 'hielo': 'gris', 'niebla': 'gris',
    'menta': 'gris', 'coral': 'gris', 'crema': 'gris', 'acero': 'gris',
    'laton-oscuro': 'borde', 'cuero': 'borde', 'rojo': 'borde', 'verde': 'borde', 'musgo': 'borde',
    'gris': 'borde', 'carmin': 'borde', 'granate': 'borde', 'pino': 'borde', 'nogal': 'borde',
    'noche': 'noche', 'sombra': 'sombra', 'pared': 'pared', 'borde': 'borde',
}


def insignia(medalla: str, ganada: bool) -> Lienzo:
    lienzo = Lienzo(INSIGNIA, INSIGNIA)
    disco = elipse(8, 8, 8, 8)
    canto = borde(disco)
    aro = borde(disco - canto)
    for x, y in disco:
        if (x, y) in canto:
            color = 'cuero' if ganada else 'borde'
        elif (x, y) in aro:
            # La luz de arriba a la izquierda, como todo lo de la sala.
            if x + y < 13:
                color = 'laton-luz' if ganada else 'acero'
            elif x + y > 17:
                color = 'laton-oscuro' if ganada else 'borde'
            else:
                color = 'laton' if ganada else 'gris'
        else:
            color = 'pared' if x + y < 13 else 'sombra'
        lienzo.px(x, y, color)
    for j, fila in enumerate(ICONOS[medalla].strip('\n').splitlines()):
        for i, letra in enumerate(fila):
            if letra in LETRAS:
                color = LETRAS[letra]
                lienzo.px(3 + i, 3 + j, color if ganada else APAGADO[color])
    return lienzo


# ---------------------------------------------------------------- la celebración

# La sala de la celebración: el ampli con el sitio del profesor encima, la
# bombilla y dos notas de neón. Se enciende en fotogramas, de todo apagado a todo
# encendido, y se queda en el último. El profesor no está aquí: es el SVG de
# siempre, puesto encima en `MASCOTA_EN_LA_CELEBRACION`.
CELEBRACION = (112, 72)
FOTOGRAMAS = 6
MASCOTA_EN_LA_CELEBRACION = (40, 4)


def celebracion(fotograma: int) -> Lienzo:
    ancho, alto = CELEBRACION
    lienzo = Lienzo(ancho, alto)
    bombilla_encendida = fotograma >= 1
    sala(lienzo, (20, 10), 52, alcance=64, encendida=bombilla_encendida)
    bombilla(lienzo, 20, 10, encendida=bombilla_encendida)
    alfombra(lienzo, 14, 98, 56, 69)
    ampli_encendido = fotograma >= 2
    combo(lienzo, 34, 36, 79, 63, encendido=ampli_encendido)
    # El vúmetro, en el panel: sube con la escena y se queda a tres cuartos.
    nivel = (0, 0, 2, 5, 8, 6)[fotograma]
    for i in range(8):
        color = ('menta' if i < 5 else ('laton-luz' if i < 7 else 'coral')) if i < nivel else 'noche'
        lienzo.px(52 + i * 2, 41, color)
    # Las notas de neón de la portada, en la pared de la derecha.
    if fotograma >= 3:
        tono = 'pino' if fotograma == 3 else 'menta'
        for nx, ny in ((88, 30), (98, 26)):
            for dx, dy in ((0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2)):
                lienzo.px(nx + dx, ny + dy, tono)
            lienzo.rect(nx + 3, ny - 12, nx + 3, ny + 1, tono)
        lienzo.linea(91, 18, 101, 14, tono)
        lienzo.linea(91, 19, 101, 15, tono)
        if fotograma >= 4:
            resplandor(lienzo, 82, 8, 106, 36, 'menta', 'pino')
    # Las corcheas que suben del ampli, las de la portada.
    if fotograma >= 4:
        sube = 0 if fotograma == 4 else 3
        for nx, ny in ((28, 30 - sube), (84, 46 - sube)):
            lienzo.rect(nx, ny, nx + 1, ny + 1, 'laton-luz')
            lienzo.rect(nx + 2, ny - 4, nx + 2, ny + 1, 'laton-luz')
            lienzo.px(nx + 3, ny - 3, 'laton-luz')
    return lienzo


# ---------------------------------------------------------------- salida

def hoja_de_insignias() -> Lienzo:
    hoja = Lienzo(INSIGNIA * len(ICONOS), INSIGNIA * 2)
    for i, medalla in enumerate(ICONOS):
        hoja.pegar(insignia(medalla, True), i * INSIGNIA, 0)
        hoja.pegar(insignia(medalla, False), i * INSIGNIA, INSIGNIA)
    return hoja


def hoja_de_celebracion() -> Lienzo:
    ancho, alto = CELEBRACION
    hoja = Lienzo(ancho * FOTOGRAMAS, alto)
    for i in range(FOTOGRAMAS):
        hoja.pegar(celebracion(i), i * ancho, 0)
    return hoja


def imagen(lienzo: Lienzo):
    """
    PNG con paleta: un índice por color y el 0 para lo transparente.

    Con paleta y no en RGBA porque cada píxel pesa un byte y no cuatro, y la
    compresión encuentra las repeticiones de la trama.
    """
    from PIL import Image

    usados = sorted(lienzo.colores())
    indice = {color: i + 1 for i, color in enumerate(usados)}
    salida = Image.new('P', (lienzo.ancho, lienzo.alto), 0)
    paleta = [0, 0, 0]
    for color in usados:
        valor = PALETA[color]
        paleta += [int(valor[1:3], 16), int(valor[3:5], 16), int(valor[5:7], 16)]
    salida.putpalette(paleta)
    salida.putdata([indice[c] if c is not None else 0 for fila in lienzo.p for c in fila])
    salida.info['transparency'] = 0
    return salida


def guardar(lienzo: Lienzo, ruta: Path) -> int:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    imagen(lienzo).save(ruta, optimize=True, transparency=0)
    return ruta.stat().st_size


def nombre_de_vineta(curso: str) -> str:
    return f'vineta-{curso}.png'


CABECERA = """\
/*
 * GENERADO por arte/aprender/build.py. No se edita a mano: se cambia el script y
 * se vuelve a ejecutar (`python3 arte/aprender/build.py`).
 *
 * Las medidas de las imágenes de `_arte/` en píxeles del dibujo, no de pantalla,
 * y el orden de lo que hay en cada hoja. Quien pinta multiplica por la escala, que
 * siempre es entera.
 */
"""


def identificador(curso: str) -> str:
    """`elemental-1` → `elemental1`: el nombre con el que se importa su imagen."""
    return curso.replace('-', '')


def escribir_ts() -> None:
    ancho, alto = VINETA
    cel_ancho, cel_alto = CELEBRACION
    mx, my = MASCOTA_EN_LA_CELEBRACION
    lineas = [CABECERA]
    # Los tipos de `import … from '….png'` los pone Next en `next-env.d.ts`, que no
    # está en el repositorio: sin la referencia, el typecheck de la integración
    # continua no los ve (lo mismo que `app/EscenaPortada.tsx`).
    lineas.insert(0, '/// <reference types="next/image-types/global" />')
    for curso in VINETAS:
        lineas.append(f"import {identificador(curso)} from './_arte/{nombre_de_vineta(curso)}';")
    lineas.append('')
    lineas.append('/**')
    lineas.append(' * Lo que mide cada viñeta. Hay una por curso y **cada una es su imagen**: se pinta')
    lineas.append(' * un curso cada vez, y la hoja entera pesaba siete veces más que una.')
    lineas.append(' */')
    lineas.append(f'export const VINETA = {{ ancho: {ancho}, alto: {alto} }} as const;')
    lineas.append('')
    lineas.append('/** La imagen de la viñeta de cada curso, con su huella en el nombre. */')
    lineas.append('export const IMAGEN_DE_LA_VINETA = {')
    lineas += [f"  '{curso}': {identificador(curso)}," for curso in VINETAS]
    lineas.append('} as const;')
    lineas.append('')
    lineas.append('export type CursoConVineta = keyof typeof IMAGEN_DE_LA_VINETA;')
    lineas.append('')
    lineas.append('/**')
    lineas.append(' * Una insignia por medalla, una al lado de otra en este orden; arriba la ganada y')
    lineas.append(' * abajo la que falta (`_arte/insignias.png`).')
    lineas.append(' */')
    lineas.append(f'export const INSIGNIA = {{ lado: {INSIGNIA} }} as const;')
    lineas.append('')
    lineas.append('export const MEDALLAS_CON_INSIGNIA = [')
    lineas += [f"  '{medalla}'," for medalla in ICONOS]
    lineas.append('] as const;')
    lineas.append('')
    lineas.append('/**')
    lineas.append(' * La sala de la celebración, en fotogramas de izquierda a derecha')
    lineas.append(' * (`_arte/celebracion.png`). El último es todo encendido, y es el que se queda.')
    lineas.append(' * `mascota` es dónde va la esquina del profesor, que no está en la hoja.')
    lineas.append(' */')
    lineas.append('export const CELEBRACION = {')
    lineas.append(f'  ancho: {cel_ancho},')
    lineas.append(f'  alto: {cel_alto},')
    lineas.append(f'  fotogramas: {FOTOGRAMAS},')
    lineas.append(f'  mascota: {{ x: {mx}, y: {my}, lado: 32 }},')
    lineas.append('} as const;')
    lineas.append('')
    MODULO.write_text('\n'.join(lineas), encoding='utf-8')
    subprocess.run(['pnpm', 'exec', 'prettier', '--write', str(MODULO)], cwd=RAIZ, check=True,
                   stdout=subprocess.DEVNULL)


def cargar_mascota():
    """El profesor de `arte/mascota/build.py`, para ponerlo en la hoja de contacto."""
    import importlib.util

    ruta = RAIZ / 'arte/mascota/build.py'
    especificacion = importlib.util.spec_from_file_location('mascota_build', ruta)
    modulo = importlib.util.module_from_spec(especificacion)
    especificacion.loader.exec_module(modulo)
    return modulo


def muestra(carpeta: Path) -> None:
    """
    La hoja de contacto: todo junto sobre cada fondo, a la escala a la que se pinta
    —las viñetas a ×2, las insignias a ×4, la celebración a ×3 con el profesor
    encima— y los fotogramas de la celebración y los gestos al lado.
    """
    from PIL import Image, ImageDraw

    mascota = cargar_mascota()
    capas = mascota.capas()

    def rgba(lienzo: Lienzo, escala: int):
        im = imagen(lienzo).convert('RGBA')
        return im.resize((lienzo.ancho * escala, lienzo.alto * escala), Image.NEAREST)

    def profesor(estado: str, tema: str, escala: int):
        im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
        for (x, y), color in mascota.estado(capas, mascota.ESTADOS[estado]).items():
            if estado == 'celebrando' and color == 'cristal':
                color = 'cristal-encendido'
            valor = mascota.PALETA[tema][color]
            im.putpixel((x, y), (int(valor[1:3], 16), int(valor[3:5], 16), int(valor[5:7], 16), 255))
        return im.resize((32 * escala, 32 * escala), Image.NEAREST)

    carpeta.mkdir(parents=True, exist_ok=True)
    margen = 24
    fondos = {'claro': '#EDF0F7', 'oscuro': '#0A0E19'}
    textos = {'claro': '#101624', 'oscuro': '#F4F0E7'}

    for tema, fondo in fondos.items():
        vinetas = [rgba(dibujar(), 2) for dibujar in VINETAS.values()]
        columnas = 2
        ancho = margen + columnas * (vinetas[0].width + margen)
        filas = math.ceil(len(vinetas) / columnas)
        alto = margen + filas * (vinetas[0].height + 30) + 2 * (64 + 14) + 30 + 230 + 30 + 2 * 80 + margen
        hoja = Image.new('RGB', (ancho, alto), fondo)
        pincel = ImageDraw.Draw(hoja)
        y = margen
        for i, (curso, im) in enumerate(zip(VINETAS, vinetas)):
            x = margen + (i % columnas) * (im.width + margen)
            y = margen + (i // columnas) * (im.height + 30)
            pincel.text((x, y), curso, fill=textos[tema])
            hoja.paste(im, (x, y + 14), im)
        y = margen + filas * (vinetas[0].height + 30)
        # Las insignias, en dos filas de ocho, a ×4: la ganada encima de la que falta.
        for i, medalla in enumerate(ICONOS):
            x = margen + (i % 8) * (64 + 22)
            fila = i // 8
            im = rgba(insignia(medalla, True), 4)
            hoja.paste(im, (x, y + fila * (64 + 14)), im)
            # La que falta, al lado y más pequeña: el mismo botón a ×2.
            im = rgba(insignia(medalla, False), 2)
            hoja.paste(im, (x + 66, y + fila * (64 + 14) + 32), im)
        y += 2 * (64 + 14) + 16
        pincel.text((margen, y), 'Celebración, último fotograma a x3 con el profesor', fill=textos[tema])
        final = rgba(celebracion(FOTOGRAMAS - 1), 3)
        mx, my = MASCOTA_EN_LA_CELEBRACION
        final.paste(profesor('celebrando', 'oscuro', 3), (mx * 3, my * 3), profesor('celebrando', 'oscuro', 3))
        hoja.paste(final, (margen, y + 14), final)
        # Los seis fotogramas, a ×1, a la derecha.
        for i in range(FOTOGRAMAS):
            im = rgba(celebracion(i), 1)
            hoja.paste(im, (margen + final.width + 16 + (i % 2) * (CELEBRACION[0] + 8),
                            y + 14 + (i // 2) * (CELEBRACION[1] + 4)), im)
        y += 14 + final.height + 16
        pincel.text((margen, y), 'El profesor: callado, contenta, pensando, celebrando (x2)', fill=textos[tema])
        for i, estado in enumerate(('callado', 'contenta', 'pensando', 'celebrando')):
            im = profesor(estado, tema, 2)
            hoja.paste(im, (margen + i * 80, y + 16), im)
        hoja.save(carpeta / f'hoja-de-contacto-{tema}.png')


def main() -> None:
    argumentos = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    argumentos.add_argument('--muestra', type=Path, help='carpeta donde dejar la hoja de contacto')
    argumentos.add_argument('--sin-salida', action='store_true', help='no reescribir las imágenes ni el módulo')
    opciones = argumentos.parse_args()
    if not opciones.sin_salida:
        pesos = {nombre_de_vineta(curso): guardar(dibujar(), CARPETA / nombre_de_vineta(curso))
                 for curso, dibujar in VINETAS.items()}
        pesos['insignias.png'] = guardar(hoja_de_insignias(), CARPETA / 'insignias.png')
        pesos['celebracion.png'] = guardar(hoja_de_celebracion(), CARPETA / 'celebracion.png')
        escribir_ts()
        for nombre, peso in pesos.items():
            print(f'{nombre}: {peso} bytes')
        print(f'en total: {sum(pesos.values())} bytes')
    if opciones.muestra:
        muestra(opciones.muestra)


if __name__ == '__main__':
    main()
