"""Entrena el modelo de acordes con numpy y nada más.

    python3 -P scripts/modelo-de-acordes/entrenar.py <carpeta-exportada>[,<otra>] <pesos.json> [--validar gs-03,_Set2_]

Una red de tres capas sobre el espectro por semitonos de una ventana y las de su
alrededor. Dice, por ventana, fundamental y especie —las nueve del diferido— o «ninguno». Se transporta al vuelo —mover el
espectro n semitonos es el mismo acorde n semitonos más arriba—, que multiplica
por doce lo que hay y quita el sesgo hacia las tonalidades del banco.

Los guitarristas del conjunto ciego no se cargan. `--validar` aparta además
guitarristas o tomas para elegir cuándo parar; sin él se entrena con todo.
"""
import json
import os
import sys

import numpy as np

carpetas, salida = sys.argv[1].split(','), sys.argv[2]
# Lo que se aparta: guitarristas enteros o trozos del nombre de la toma, por comas.
validar = sys.argv[sys.argv.index('--validar') + 1].split(',') if '--validar' in sys.argv else []
SEMITONOS = 60
# Las especies del diferido, en su orden: '', m, 7, m7, maj7, 5, m7b5, dim, aug.
ESPECIES = [[0, 4, 7], [0, 3, 7], [0, 4, 7, 10], [0, 3, 7, 10], [0, 4, 7, 11], [0, 7], [0, 3, 6, 10], [0, 3, 6], [0, 4, 8]]
CLASES = 12 * len(ESPECIES) + 1


def especie_de(mascara):
    """La especie que más se parece a lo anotado: un C9 se aprende como C7 y un Csus4 como C5."""
    notas = {i for i in range(12) if mascara >> i & 1}
    return min(range(len(ESPECIES)), key=lambda e: (len(notas ^ set(ESPECIES[e])), e))


DE_MASCARA = {}
CONTEXTO = int(os.environ.get('CONTEXTO', '4'))
OCULTAS = [int(n) for n in os.environ.get('OCULTAS', '384,256').split(',')]
APAGAR = float(os.environ.get('APAGAR', '0.1'))
PESO = float(os.environ.get('PESO', '1e-5'))
ANCHO = 2 * CONTEXTO + 1
rng = np.random.default_rng(7)


def cargar(tomas):
    xs, ys, limites = [], [], []
    for toma in tomas:
        x = np.fromfile(os.path.join(toma['carpeta'], toma['nombre'] + '.f32'), dtype=np.float32).reshape(-1, SEMITONOS)
        y = np.fromfile(os.path.join(toma['carpeta'], toma['nombre'] + '.u16'), dtype=np.uint16).reshape(-1, 2)
        xs.append(np.pad(x, ((CONTEXTO, CONTEXTO), (0, 0))))
        ys.append(y)
        limites.append(len(y))
    return xs, ys, limites


def ventanas(xs, ys):
    """Índices (toma, ventana) de todo lo que hay."""
    return np.array([(t, i) for t, y in enumerate(ys) for i in range(len(y))], dtype=np.int32)


def lote(xs, ys, donde, transportar):
    n = len(donde)
    x = np.zeros((n, ANCHO, SEMITONOS), dtype=np.float32)
    y = np.zeros(n, dtype=np.int64)
    for k, (t, i) in enumerate(donde):
        trozo = xs[t][i:i + ANCHO]
        raiz, clase = (int(n) for n in ys[t][i])
        s = int(rng.integers(-5, 7)) if transportar else 0
        if s > 0:
            x[k, :, s:] = trozo[:, :-s]
        elif s < 0:
            x[k, :, :s] = trozo[:, -s:]
        else:
            x[k] = trozo
        if raiz == 65535:
            y[k] = CLASES - 1
        else:
            if clase not in DE_MASCARA:
                DE_MASCARA[clase] = especie_de(int(clase))
            y[k] = ((int(raiz) + s) % 12) * len(ESPECIES) + DE_MASCARA[clase]
    x = x.reshape(n, -1)
    x = (x - x.mean(axis=1, keepdims=True)) / (x.std(axis=1, keepdims=True) + 1e-6)
    return x, y


indice = [
    {**t, 'carpeta': carpeta}
    for carpeta in carpetas
    for t in json.load(open(os.path.join(carpeta, 'indice.json')))
    if t['conjunto'] != 'ciego'
]


def apartada(toma):
    return any(v == toma['guitarra'] or v in toma['nombre'] for v in validar)


entreno = [t for t in indice if not apartada(t)]
aparte = [t for t in indice if apartada(t)]
xe, ye, _ = cargar(entreno)
xv, yv, _ = cargar(aparte)
ie, iv = ventanas(xe, ye), ventanas(xv, yv)
print(f'{len(ie)} ventanas de entreno, {len(iv)} aparte', flush=True)

capas = [ANCHO * SEMITONOS, *OCULTAS, CLASES]
W = [rng.normal(0, np.sqrt(2 / a), (a, b)).astype(np.float32) for a, b in zip(capas, capas[1:])]
B = [np.zeros(b, dtype=np.float32) for b in capas[1:]]
m = [np.zeros_like(p) for p in W + B]
v = [np.zeros_like(p) for p in W + B]


def pasar(x):
    activas = [x]
    for k in range(len(W)):
        z = activas[-1] @ W[k] + B[k]
        activas.append(np.maximum(z, 0) if k < len(W) - 1 else z)
    return activas


def medir(xs, ys, donde):
    bien = 0
    for a in range(0, len(donde), 4096):
        x, y = lote(xs, ys, donde[a:a + 4096], False)
        bien += int((pasar(x)[-1].argmax(axis=1) == y).sum())
    return bien / max(1, len(donde))


def alisada(xs, ys, cambiar):
    """Lo mismo, eligiendo la secuencia entera de cada toma: cambiar de acorde cuesta."""
    bien = total = 0
    for t, y in enumerate(ys):
        donde = np.array([(t, i) for i in range(len(y))], dtype=np.int32)
        x, clase = lote(xs, ys, donde, False)
        z = pasar(x)[-1].astype(np.float64)
        z -= z.max(axis=1, keepdims=True)
        z -= np.log(np.exp(z).sum(axis=1, keepdims=True))
        coste = np.zeros(CLASES)
        atras = np.zeros((len(y), CLASES), dtype=np.int32)
        for i in range(len(y)):
            mejor = coste.max()
            de_donde = np.where(coste >= mejor - cambiar, np.arange(CLASES), coste.argmax())
            atras[i] = de_donde
            coste = np.maximum(coste, mejor - cambiar) + z[i]
        k = int(coste.argmax())
        camino = np.zeros(len(y), dtype=np.int64)
        for i in reversed(range(len(y))):
            camino[i] = k
            k = int(atras[i][k])
        bien += int((camino == clase).sum())
        total += len(y)
    return bien / max(1, total)


EPOCAS, TAM, paso = int(os.environ.get('EPOCAS', '30')), 256, 0
mejor = (0.0, None)
for epoca in range(EPOCAS):
    rng.shuffle(ie)
    lr = 1e-3 * (0.5 ** (epoca // 10))
    perdida = 0.0
    for a in range(0, len(ie), TAM):
        x, y = lote(xe, ye, ie[a:a + TAM], True)
        # Apagar entradas al azar: que no se fíe de una sola casilla.
        x *= (rng.random(x.shape) > APAGAR) / (1 - APAGAR)
        activas = pasar(x)
        z = activas[-1]
        z = z - z.max(axis=1, keepdims=True)
        p = np.exp(z)
        p /= p.sum(axis=1, keepdims=True)
        perdida += float(-np.log(p[np.arange(len(y)), y] + 1e-9).sum())
        d = p
        d[np.arange(len(y)), y] -= 1
        d /= len(y)
        gW, gB = [None] * len(W), [None] * len(W)
        for k in reversed(range(len(W))):
            gW[k] = activas[k].T @ d + PESO * W[k]
            gB[k] = d.sum(axis=0)
            if k > 0:
                d = (d @ W[k].T) * (activas[k] > 0)
        paso += 1
        for j, (param, grad) in enumerate(zip(W + B, gW + gB)):
            m[j] = 0.9 * m[j] + 0.1 * grad
            v[j] = 0.999 * v[j] + 0.001 * grad * grad
            param -= lr * (m[j] / (1 - 0.9 ** paso)) / (np.sqrt(v[j] / (1 - 0.999 ** paso)) + 1e-8)
    acierto = medir(xv, yv, iv) if aparte else 0.0
    print(f'época {epoca + 1}: pérdida {perdida / len(ie):.3f}, aparte {acierto:.3f}', flush=True)
    # Con ULTIMA=1 se queda la última época: lo apartado mide, no elige.
    if not aparte or os.environ.get('ULTIMA') or acierto >= mejor[0]:
        mejor = (acierto, ([w.copy() for w in W], [b.copy() for b in B]))

W, B = mejor[1]
json.dump(
    {
        'semitonos': SEMITONOS,
        'contexto': CONTEXTO,
        'especies': ESPECIES,
        'aparte': validar,
        'acierto': mejor[0],
        'capas': [{'w': np.round(w, 4).tolist(), 'b': np.round(b, 4).tolist()} for w, b in zip(W, B)],
    },
    open(salida, 'w'),
)
print(f'mejor aparte: {mejor[0]:.3f} → {salida}')
for guitarra in sorted({t['guitarra'] for t in aparte}):
    xg, yg, _ = cargar([t for t in aparte if t['guitarra'] == guitarra])
    print(f'{guitarra}: {medir(xg, yg, ventanas(xg, yg)):.3f} por ventana, {alisada(xg, yg, 12):.3f} alisada')
if aparte:
    print('alisada:', ', '.join(f'{c}: {alisada(xv, yv, c):.3f}' for c in (2, 4, 8, 12)))
