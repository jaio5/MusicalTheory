import { describe, expect, it } from 'vitest';

import {
  SALTO_DEL_MODELO,
  SEMITONOS_DEL_MODELO,
  VENTANA_DEL_MODELO,
} from './espectro-por-semitonos';
import {
  SALIDAS_DEL_MODELO,
  acordesDelModelo,
  empaquetarModelo,
  leerModelo,
  loQueDiceLaRed,
  rasgosDeLaGrabacion,
  secuenciaDelModelo,
  type CapaDelModelo,
  type ModeloDeAcordes,
} from './modelo-de-acordes';

const SAMPLE_RATE = 44_100;
const NADA = SALIDAS_DEL_MODELO - 1;
/** La mayor: fundamental 9, primera especie. */
const LA_MAYOR = 9 * 9;
/** Do menor: fundamental 0, segunda especie. */
const DO_MENOR = 1;

function capa(entradas: number, salidas: number): CapaDelModelo & { pesos: Float32Array } {
  return {
    entradas,
    salidas,
    pesos: new Float32Array(entradas * salidas),
    sesgos: new Float32Array(salidas),
  };
}

/**
 * Una red de una capa que no mira alrededor y está escrita a mano: el La4 dice
 * «La mayor», el Do5 dice «Do menor» y el Mi5, «nada».
 */
function redDeJuguete(): ModeloDeAcordes {
  const unica = capa(SEMITONOS_DEL_MODELO, SALIDAS_DEL_MODELO);
  unica.pesos[33 * SALIDAS_DEL_MODELO + LA_MAYOR] = 5;
  unica.pesos[36 * SALIDAS_DEL_MODELO + DO_MENOR] = 5;
  unica.pesos[40 * SALIDAS_DEL_MODELO + NADA] = 5;
  return { contexto: 0, capas: [unica] };
}

/** Tonos seguidos, un segundo cada uno. */
function tonos(...hz: number[]): Float32Array {
  const x = new Float32Array(hz.length * SAMPLE_RATE);
  hz.forEach((f, n) => {
    for (let i = 0; i < SAMPLE_RATE; i += 1) {
      x[n * SAMPLE_RATE + i] = 0.5 * Math.sin((2 * Math.PI * f * i) / SAMPLE_RATE);
    }
  });
  return x;
}

/** Lo que diría una red de cada ventana, escrito a mano: una salida gana y las demás empatan. */
function dicho(ganadoras: readonly number[], ventaja = 3): Float32Array {
  const filas = new Float32Array(ganadoras.length * SALIDAS_DEL_MODELO).fill(-ventaja);
  ganadoras.forEach((salida, v) => {
    filas[v * SALIDAS_DEL_MODELO + salida] = 0;
  });
  return filas;
}

describe('rasgosDeLaGrabacion', () => {
  it('de una grabación más corta que una ventana no saca nada', () => {
    expect(rasgosDeLaGrabacion(new Float32Array(1000), SAMPLE_RATE)).toHaveLength(0);
  });

  it('da una fila de semitonos por ventana', () => {
    const rasgos = rasgosDeLaGrabacion(
      new Float32Array(VENTANA_DEL_MODELO + 2 * SALTO_DEL_MODELO),
      SAMPLE_RATE,
    );

    expect(rasgos).toHaveLength(3 * SEMITONOS_DEL_MODELO);
  });
});

describe('loQueDiceLaRed', () => {
  it('devuelve probabilidades en logaritmos: cada ventana suma uno', () => {
    const rasgos = rasgosDeLaGrabacion(tonos(440), SAMPLE_RATE);

    const filas = loQueDiceLaRed(rasgos, redDeJuguete());

    const primera = filas.subarray(0, SALIDAS_DEL_MODELO);
    expect(primera.reduce((suma, log) => suma + Math.exp(log), 0)).toBeCloseTo(1, 4);
    expect(primera.indexOf(Math.max(...primera))).toBe(LA_MAYOR);
  });

  it('con todo a cero solo hablan los sesgos', () => {
    const unica = capa(3 * SEMITONOS_DEL_MODELO, SALIDAS_DEL_MODELO);
    unica.pesos.fill(1);
    unica.sesgos[7] = 4;

    const filas = loQueDiceLaRed(new Float32Array(2 * SEMITONOS_DEL_MODELO), {
      contexto: 1,
      capas: [unica],
    });

    expect(filas.subarray(0, SALIDAS_DEL_MODELO).indexOf(Math.max(...filas))).toBe(7);
  });

  it('no depende del volumen de la toma', () => {
    const fuerte = tonos(440);
    const floja = fuerte.map((muestra) => muestra / 4);

    const a = loQueDiceLaRed(rasgosDeLaGrabacion(fuerte, SAMPLE_RATE), redDeJuguete());
    const b = loQueDiceLaRed(rasgosDeLaGrabacion(floja, SAMPLE_RATE), redDeJuguete());

    expect(b.indexOf(Math.max(...b))).toBe(a.indexOf(Math.max(...a)));
  });

  it('entre capas se queda con lo positivo', () => {
    // La primera capa copia el La4 cambiado de signo; sin el recorte, la segunda
    // lo volvería a girar y ganaría «La mayor».
    const primera = capa(SEMITONOS_DEL_MODELO, 1);
    primera.pesos[33] = -1;
    const segunda = capa(1, SALIDAS_DEL_MODELO);
    segunda.pesos[LA_MAYOR] = -5;
    segunda.sesgos[NADA] = 1;

    const filas = loQueDiceLaRed(rasgosDeLaGrabacion(tonos(440), SAMPLE_RATE), {
      contexto: 0,
      capas: [primera, segunda],
    });

    const fila = filas.subarray(0, SALIDAS_DEL_MODELO);
    expect(fila.indexOf(Math.max(...fila))).toBe(NADA);
  });
});

describe('secuenciaDelModelo', () => {
  it('sin ventanas no hay secuencia', () => {
    expect(secuenciaDelModelo(new Float32Array(0), 12)).toHaveLength(0);
  });

  it('una ventana suelta que disiente no parte el acorde', () => {
    const filas = dicho([LA_MAYOR, LA_MAYOR, DO_MENOR, LA_MAYOR, LA_MAYOR]);

    expect([...secuenciaDelModelo(filas, 12)]).toEqual(Array(5).fill(LA_MAYOR));
  });

  it('si cambiar no cuesta, sigue a cada ventana', () => {
    const filas = dicho([LA_MAYOR, DO_MENOR, LA_MAYOR]);

    expect([...secuenciaDelModelo(filas, 0)]).toEqual([LA_MAYOR, DO_MENOR, LA_MAYOR]);
  });

  it('un cambio que dura sí se escribe', () => {
    const filas = dicho([LA_MAYOR, LA_MAYOR, LA_MAYOR, DO_MENOR, DO_MENOR, DO_MENOR], 10);

    expect([...secuenciaDelModelo(filas, 12)]).toEqual([
      LA_MAYOR,
      LA_MAYOR,
      LA_MAYOR,
      DO_MENOR,
      DO_MENOR,
      DO_MENOR,
    ]);
  });
});

describe('acordesDelModelo', () => {
  it('escribe cada acorde con sus notas y cuándo empieza y acaba', () => {
    const tramos = acordesDelModelo(tonos(440, 523.25), SAMPLE_RATE, redDeJuguete(), 1);

    expect(tramos.map((tramo) => [tramo.root, tramo.notes])).toEqual([
      [9, [9, 1, 4]],
      [0, [0, 3, 7]],
    ]);
    expect(tramos[0]!.at).toBe(0);
    // El cambio está en el segundo uno, ventana arriba o abajo.
    expect(Math.abs(tramos[0]!.hasta - 1000)).toBeLessThan(200);
    expect(tramos[1]!.at).toBe(tramos[0]!.hasta);
    for (const tramo of tramos) {
      expect(tramo.score).toBeGreaterThan(0.5);
      expect(tramo.score).toBeLessThanOrEqual(1);
      expect(tramo.margin).toBeGreaterThan(0);
    }
  });

  it('donde la red dice «nada» no escribe', () => {
    const tramos = acordesDelModelo(tonos(659.26, 440), SAMPLE_RATE, redDeJuguete(), 1);

    expect(tramos).toHaveLength(1);
    expect(tramos[0]!.root).toBe(9);
    expect(tramos[0]!.at).toBeGreaterThan(500);
  });

  it('de una grabación demasiado corta no sale nada', () => {
    expect(acordesDelModelo(new Float32Array(100), SAMPLE_RATE, redDeJuguete())).toEqual([]);
  });
});

describe('empaquetarModelo y leerModelo', () => {
  it('lo que se empaqueta se lee igual, con cada peso en un byte', () => {
    const modelo = redDeJuguete();
    const unica = modelo.capas[0]!;

    const fichero = empaquetarModelo(modelo);
    const leido = leerModelo(fichero);

    expect(fichero.byteLength).toBe(12 + 12 + unica.pesos.length + 4 * unica.sesgos.length);
    expect(leido?.contexto).toBe(0);
    expect(leido?.capas[0]!.pesos[33 * SALIDAS_DEL_MODELO + LA_MAYOR]).toBeCloseTo(5, 5);
    expect(leido?.capas[0]!.pesos[0]).toBe(0);
  });

  it('el modelo leído escribe los mismos acordes', () => {
    const leido = leerModelo(empaquetarModelo(redDeJuguete()))!;
    const toma = tonos(440, 523.25);

    expect(acordesDelModelo(toma, SAMPLE_RATE, leido, 1)).toEqual(
      acordesDelModelo(toma, SAMPLE_RATE, redDeJuguete(), 1),
    );
  });

  it('guarda los sesgos enteros y una capa a cero sin dividir por cero', () => {
    const primera = capa(SEMITONOS_DEL_MODELO, 2);
    primera.sesgos[1] = 0.123456;
    const segunda = capa(2, SALIDAS_DEL_MODELO);
    segunda.pesos[3] = -0.5;

    const leido = leerModelo(empaquetarModelo({ contexto: 2, capas: [primera, segunda] }))!;

    expect(leido.contexto).toBe(2);
    expect(leido.capas[0]!.sesgos[1]).toBeCloseTo(0.123456, 6);
    expect([...leido.capas[0]!.pesos].every((peso) => peso === 0)).toBe(true);
    expect(leido.capas[1]!.pesos[3]).toBeCloseTo(-0.5, 5);
  });

  it('no lee lo que no es un fichero de pesos', () => {
    const bueno = empaquetarModelo(redDeJuguete());
    const otraMarca = bueno.slice(0);
    new DataView(otraMarca).setUint32(0, 1234, true);
    const otroFormato = bueno.slice(0);
    new DataView(otroFormato).setUint16(4, 99, true);

    expect(leerModelo(new ArrayBuffer(4))).toBeNull();
    expect(leerModelo(otraMarca)).toBeNull();
    expect(leerModelo(otroFormato)).toBeNull();
  });

  it('no lee un fichero cortado', () => {
    const bueno = empaquetarModelo(redDeJuguete());

    expect(leerModelo(bueno.slice(0, 16))).toBeNull();
    expect(leerModelo(bueno.slice(0, bueno.byteLength - 8))).toBeNull();
  });

  it('no lee una red que no acaba en las salidas de esta versión', () => {
    expect(leerModelo(empaquetarModelo({ contexto: 0, capas: [capa(4, 3)] }))).toBeNull();
    expect(leerModelo(empaquetarModelo({ contexto: 0, capas: [] }))).toBeNull();
  });
});
