import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as AskModel from '@server/ask-model';

import { FUERA_DE_TEMA, piezasDelProfesor } from '@features/learn/teacher-contract';
import { TEACHER_SELECCION_SYSTEM_PROMPT } from '@server/prompts';

/**
 * El profesor verificado, el de serie (adr/0127): el modelo elige números de un
 * menú y la aplicación escribe la respuesta con lo elegido. Lo que se prueba aquí
 * es eso, de punta a punta por la ruta: que el menú llega al modelo, que lo que
 * sale a pantalla son las piezas del menú y nada que haya escrito él, y que lo que
 * no señala una pieza no llega a ninguna parte.
 */

const spendAi = vi.fn(async () => ({ kind: 'ok', account: {}, leftMonth: 10 }) as never);
const askModel = vi.fn();

vi.mock('@server/entitlements', () => ({
  spendAi: () => spendAi(),
  currentSession: async () => ({ userId: crypto.randomUUID(), account: { correo: 'confirmado' } }),
}));
vi.mock('@server/ask-model', async (original) => ({
  ...(await original<typeof AskModel>()),
  modelAvailable: () => true,
  askModel: (...args: unknown[]) => askModel(...args),
}));

const { POST } = await import('./route');

let direccion = 0;
function pedir(body: unknown): Request {
  direccion += 1;
  return new Request('http://x/api/teacher', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.3.0.${direccion}` },
    body: JSON.stringify(body),
  });
}

const PREGUNTA = {
  key: { tonic: 'D', mode: 'major' },
  question: '¿Qué es una cadencia perfecta? ¿Y qué pongo después del A?',
} as const;

const MENU = piezasDelProfesor({ key: PREGUNTA.key, question: PREGUNTA.question });

async function contesta(res: Response) {
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

beforeEach(() => {
  askModel.mockReset();
  delete process.env['PROFESOR_MODO'];
});

describe('el profesor verificado', () => {
  it('le enseña al modelo el menú entero, numerado, con el prompt de elegir', async () => {
    askModel.mockResolvedValue({ tema: 'musica', piezas: [1] });

    await POST(pedir(PREGUNTA));

    const { prompt, system, schema } = askModel.mock.calls[0]![0] as {
      prompt: string;
      system: string;
      schema: { properties: { piezas: { items: { enum: number[] } } } };
    };
    expect(system).toBe(TEACHER_SELECCION_SYSTEM_PROMPT);
    MENU.forEach((pieza, i) => expect(prompt).toContain(`${i + 1}. ${pieza.texto}`));
    // Solo puede señalar las que hay.
    expect(schema.properties.piezas.items.enum).toEqual(MENU.map((_, i) => i + 1));
  });

  it('lo que sale son las piezas elegidas, en su orden, y ni una palabra del modelo', async () => {
    // El menú lleva la cadencia perfecta, a dónde va el A y los acordes de Re.
    expect(MENU.map((pieza) => pieza.titulo)).toContain('Qué suele ir después de A');
    askModel.mockResolvedValue({
      tema: 'musica',
      piezas: [2, 1],
      answer: 'La cadencia perfecta es D → G.',
    });

    const { status, body } = await contesta(await POST(pedir(PREGUNTA)));

    expect(status).toBe(200);
    expect(body['answer']).toBe(`${MENU[1]!.texto} ${MENU[0]!.texto}`);
    expect(body['answer']).not.toContain('D → G');
  });

  it('el ejemplo en grados sale con sus acordes calculados', async () => {
    askModel.mockResolvedValue({ tema: 'musica', piezas: [1], ejemplo: { degrees: ['V', 'I'] } });

    const { body } = await contesta(await POST(pedir(PREGUNTA)));

    expect(body['example']).toEqual({ degrees: ['V', 'I'], chords: ['A', 'D'] });
  });

  it('un «fuera» contesta nuestra frase', async () => {
    askModel.mockResolvedValue({ tema: 'fuera', piezas: [] });

    const { body } = await contesta(
      await POST(pedir({ ...PREGUNTA, question: '¿Cuál es la capital de Francia?' })),
    );

    expect(body['answer']).toBe(FUERA_DE_TEMA);
  });

  it('lo que no señala ninguna pieza se reintenta, y si insiste contesta el respaldo', async () => {
    askModel.mockResolvedValue({ tema: 'musica', piezas: [99] });

    const { status, body } = await contesta(await POST(pedir(PREGUNTA)));

    expect(askModel).toHaveBeenCalledTimes(2);
    expect(status).toBe(200);
    expect(body['fuente']).toBe('glosario');
  });
});
