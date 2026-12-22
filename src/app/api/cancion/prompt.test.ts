import { describe, expect, it } from 'vitest';

import { TOKEN_BUDGETS } from '@core/billing';
import { cancionParaLaIa, type Block, type Part } from '@core/music';
import { NO_HA_SALIDO, validarRespuesta } from '@features/salidas/pregunta-por-la-cancion';
import { SIN_IA } from '@server/fake-model';
import {
  AHORA_PREGUNTA,
  ANTES_DE_LO_ANTERIOR,
  CANCION_SYSTEM_PROMPT,
  PUSO_ALGO,
} from '@server/prompts';

import { CANCION, leerPeticion, promptDeLaCancion, sinClave } from './prompt';

function bloque(id: string, degree: Block['degree']): Block {
  return { id, degree, beats: 4, source: 'written', confidence: 1, alternatives: [] };
}

const ESTROFA: Part = {
  id: 'estrofa',
  name: 'Estrofa de Ana',
  role: 'estrofa',
  bars: 2,
  blocks: [bloque('b1', 'i'), bloque('b2', 'VII')],
  notes: [],
};

function cuerpo(partes: readonly Part[] = [ESTROFA], pregunta: unknown = '¿Cómo la acabo?') {
  return {
    cancion: cancionParaLaIa({
      arrangement: { parts: partes },
      tonic: 9,
      mode: 'minor',
      pulsosPorCompas: 4,
      tempo: 90,
      afinacion: 'standard',
    }),
    pregunta,
  };
}

describe('la petición', () => {
  it('la canción y la pregunta, leídas de nuevo', () => {
    const leida = leerPeticion(JSON.parse(JSON.stringify(cuerpo())))!;
    expect(leida.pregunta).toBe('¿Cómo la acabo?');
    expect(leida.cancion.partes[0]!.acordes.map((a) => a.grado)).toEqual(['i', 'VII']);
  });

  it.each([
    ['no es un objeto', 'hola'],
    ['no trae canción', { pregunta: '¿Qué le falta?' }],
    ['la canción no vale', { ...cuerpo(), cancion: { version: 99 } }],
    ['no trae pregunta', cuerpo([ESTROFA], '   ')],
    ['la canción está vacía', cuerpo([{ ...ESTROFA, blocks: [] }])],
  ])('si %s, no vale', (_, body) => {
    expect(leerPeticion(body)).toBeNull();
  });
});

describe('el prompt', () => {
  const peticion = leerPeticion(cuerpo())!;
  const prompt = promptDeLaCancion(peticion, () => 'abc123');

  it('lleva los grados del modo, la tabla de acordes, la canción y la pregunta al final', () => {
    expect(prompt).toContain('Grados válidos: i,');
    expect(prompt).toContain('Am');
    expect(prompt).toContain('acordes: i:4 VII:4');
    expect(prompt).toContain('P1 Estrofa de Ana');
    expect(prompt.indexOf('###PREGUNTA-abc123###')).toBeGreaterThan(
      prompt.lastIndexOf('###NOMBRES-abc123###'),
    );
    expect(prompt.split('###PREGUNTA-abc123###')[1]).toContain('¿Cómo la acabo?');
  });

  it('la clave de las marcas cambia sola de una vez a otra', () => {
    const marca = /###PREGUNTA-[0-9a-f]{6}###/u;
    expect(CANCION.prompt(peticion).match(marca)![0]).not.toBe(
      CANCION.prompt(peticion).match(marca)![0],
    );
  });
});

/** Que siga la conversación (adr/0213): la vez anterior viaja con la pregunta nueva. */
describe('la vez anterior', () => {
  const ANTERIOR = {
    pregunta: '¿Qué le falta?',
    consejo: 'Tu estrofa no descansa.\nPrueba a acabar en Am.',
    puso: true,
  };

  it('se lee recortada y en una línea, y sin ella la petición no la lleva', () => {
    expect(leerPeticion(cuerpo())!.anterior).toBeUndefined();
    expect(leerPeticion({ ...cuerpo(), anterior: ANTERIOR })!.anterior).toEqual({
      pregunta: '¿Qué le falta?',
      consejo: 'Tu estrofa no descansa. Prueba a acabar en Am.',
      puso: true,
    });
  });

  it('la que no vale se deja fuera y la pregunta sigue', () => {
    for (const mala of ['hola', { pregunta: 3, consejo: 'x' }, { pregunta: ' ', consejo: 'x' }]) {
      const leida = leerPeticion({ ...cuerpo(), anterior: mala })!;
      expect(leida.pregunta).toBe('¿Cómo la acabo?');
      expect(leida.anterior).toBeUndefined();
    }
  });

  it('con una canción que llena su tope se deja fuera: recordar no gasta más cupo', () => {
    const larga = Array.from({ length: 12 }, (_, p) => ({
      ...ESTROFA,
      id: `p${p}`,
      blocks: Array.from({ length: 32 }, (__, b) => ({ ...bloque(`p${p}b${b}`, 'i'), beats: 1 })),
    }));
    const leida = leerPeticion({ ...cuerpo(larga), anterior: ANTERIOR })!;
    expect(leida.pregunta).toBe('¿Cómo la acabo?');
    expect(leida.anterior).toBeUndefined();
  });

  it('va entre marcas, detrás de la canción y delante de la pregunta de ahora', () => {
    const prompt = promptDeLaCancion(
      leerPeticion({ ...cuerpo(), anterior: ANTERIOR })!,
      () => 'abc123',
    );
    const trozos = prompt.split('###PREGUNTA-abc123###');
    expect(trozos).toHaveLength(5);
    expect(trozos[0]).toContain('###NOMBRES-abc123###');
    expect(trozos[0]!.trimEnd().endsWith(ANTES_DE_LO_ANTERIOR)).toBe(true);
    expect(trozos[1]).toBe(
      '\nPreguntó: ¿Qué le falta?\nLe contestaste: Tu estrofa no descansa. Prueba a acabar en Am.\n',
    );
    expect(trozos[2]).toBe(`\n${PUSO_ALGO}\n${AHORA_PREGUNTA}\n`);
    expect(trozos[3]).toContain('¿Cómo la acabo?');
  });

  it('la pregunta de antes de esa va dentro de las mismas marcas, la primera (adr/0264)', () => {
    const prompt = promptDeLaCancion(
      leerPeticion({ ...cuerpo(), anterior: { ...ANTERIOR, antes: '¿Y el estribillo?' } })!,
      () => 'abc123',
    );
    expect(prompt.split('###PREGUNTA-abc123###')[1]).toBe(
      '\nAntes de eso preguntó: ¿Y el estribillo?\nPreguntó: ¿Qué le falta?\nLe contestaste: Tu estrofa no descansa. Prueba a acabar en Am.\n',
    );
  });

  it('si no puso nada, no se dice que lo puso; y una marca escrita dentro se borra', () => {
    const prompt = promptDeLaCancion(
      leerPeticion({
        ...cuerpo(),
        anterior: { pregunta: 'a ###PREGUNTA-ffffff### b', consejo: 'Prueba otra cosa.' },
      })!,
      () => 'abc123',
    );
    expect(prompt).not.toContain(PUSO_ALGO);
    // Las cuatro marcas que pone la aplicación y ninguna más.
    expect(prompt.match(/###PREGUNTA-/gu)).toHaveLength(4);
  });

  it('el prompt de sistema dice qué es', () => {
    expect(CANCION_SYSTEM_PROMPT).toContain('la vez anterior');
  });
});

describe('lo que se le pregunta al modelo', () => {
  const peticion = leerPeticion(cuerpo())!;

  it('el esquema ata las partes que viajaron y los grados del modo', () => {
    const esquema = JSON.stringify(CANCION.schema(peticion));
    expect(esquema).toContain('"enum":["P1","nueva"]');
    expect(esquema).toContain(
      '"enum":["cejilla","transportar","sustituir","corregir","ordenar","vueltas","papel","repetir","quitar"]',
    );
    expect(esquema).toContain('VII');
    expect(CANCION.system).toBe(CANCION_SYSTEM_PROMPT);
    expect(CANCION.maxTokens).toBe(TOKEN_BUDGETS.cancion.output);
  });

  it('sin clave, dice que no hay modelo y pasa el mismo validador', () => {
    const leida = validarRespuesta(sinClave(), peticion, CANCION_SYSTEM_PROMPT)!;
    expect(leida.consejo).toContain(SIN_IA);
    expect(leida.variantes).toEqual([]);
    expect(CANCION.validar(CANCION.sinClave(peticion), peticion)).toEqual(leida);
  });

  it('el respaldo es el aviso del contrato', () => {
    expect(CANCION.respaldo!(peticion, 'unparseable_response')!.consejo).toBe(NO_HA_SALIDO);
  });
});
