import { describe, expect, it } from 'vitest';

import { TOKEN_BUDGETS } from '@core/billing';
import { cancionParaLaIa, type Block, type Part } from '@core/music';
import { NO_HA_SALIDO, validarRespuesta } from '@features/salidas/pregunta-por-la-cancion';
import { SIN_IA } from '@server/fake-model';
import { CANCION_SYSTEM_PROMPT } from '@server/prompts';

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

describe('lo que se le pregunta al modelo', () => {
  const peticion = leerPeticion(cuerpo())!;

  it('el esquema ata las partes que viajaron y los grados del modo', () => {
    const esquema = JSON.stringify(CANCION.schema(peticion));
    expect(esquema).toContain('"enum":["P1"]');
    expect(esquema).toContain('"enum":["cejilla","transportar","sustituir","corregir"]');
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
