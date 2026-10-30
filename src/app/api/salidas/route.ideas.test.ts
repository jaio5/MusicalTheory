import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RespuestaDeSalidas } from '@features/salidas/contract';
import type * as AskModel from '@server/ask-model';

/**
 * **«Ideas»**: la ruta con rumbo e inspiración, y el dominio que contesta solo
 * (adr/0151).
 *
 * Lo que se defiende: sin modelo, sin cupo o con el techo de gasto hay ideas, del
 * dominio y dicho; la cuenta, el correo y el plan siguen delante; las directrices
 * se leen como una etiqueta del catálogo, con diccionario o con una llamada aparte
 * cuyo esquema solo admite una etiqueta o ninguna; y lo que se pide va delante.
 */

const spendAi = vi.fn();
const askModel = vi.fn();
let hayModelo = true;
let plan = 'medio';
let correo = 'confirmado';
let sesion = true;

vi.mock('@server/entitlements', () => ({
  spendAi: () => spendAi(),
  currentSession: async () =>
    sesion ? { userId: crypto.randomUUID(), account: { correo, plan } } : null,
}));
vi.mock('@server/ask-model', async (original) => ({
  ...(await original<typeof AskModel>()),
  modelAvailable: () => hayModelo,
  askModel: (...args: unknown[]) => askModel(...args),
}));
vi.mock('@server/mail', () => ({ mailer: () => ({ sends: true }) }));

const { POST } = await import('./route');

let direccion = 0;
function pedir(body: unknown): Request {
  direccion += 1;
  return new Request('http://x/api/salidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.6.0.${direccion}` },
    body: JSON.stringify(body),
  });
}

/** C G Am F: lo que se toca en todas las canciones. */
const CUATRO = {
  key: { tonic: 'C', mode: 'major' },
  progression: ['I', 'V', 'vi', 'IV'].map((degree) => ({ degree, beats: 4 })),
};

async function leer(res: Response): Promise<{ status: number; body: RespuestaDeSalidas }> {
  return { status: res.status, body: (await res.json()) as RespuestaDeSalidas };
}

/** El modelo de mentira: elige la primera de las salidas, y de lo demás, nada. */
function eligeLaPrimera(input: { schema: { properties: Record<string, unknown> } }) {
  return 'versions' in input.schema.properties
    ? { versions: [{ opcion: 1, title: 'Lo que yo diga', why: 'Porque sí.' }] }
    : { etiqueta: 'ninguna' };
}

beforeEach(() => {
  askModel.mockReset();
  askModel.mockImplementation(async (input) => eligeLaPrimera(input));
  spendAi.mockReset();
  spendAi.mockResolvedValue({ kind: 'ok', account: {}, leftMonth: 10, reserva: null });
  hayModelo = true;
  plan = 'medio';
  correo = 'confirmado';
  sesion = true;
});

describe('sin modelo o sin cupo, contesta el dominio solo', () => {
  it('sin modelo configurado: ideas del dominio, sin gastar cupo y dicho', async () => {
    hayModelo = false;

    const { status, body } = await leer(await POST(pedir({ ...CUATRO, rumbo: 'otro-final' })));

    expect(status).toBe(200);
    expect(body.origen).toBe('dominio');
    expect(body.motivo).toBe('sin-modelo');
    expect(body.versions.length).toBeGreaterThan(0);
    expect(body.versions.every((v) => v.origen === 'dominio')).toBe(true);
    expect(spendAi).not.toHaveBeenCalled();
    expect(askModel).not.toHaveBeenCalled();
  });

  it('sin modelo, con directrices que el diccionario no lee: «ninguna», sin preguntar', async () => {
    hayModelo = false;

    const { body } = await leer(
      await POST(pedir({ ...CUATRO, kind: 'retocar', directrices: 'como Coldplay' })),
    );

    expect(body.leidoComo).toBe('ninguna');
    expect(askModel).not.toHaveBeenCalled();
  });

  it('sin modelo y sin cuenta, 401; sin confirmar el correo, 403; sin el plan, 402', async () => {
    hayModelo = false;
    sesion = false;
    expect((await POST(pedir({ ...CUATRO, kind: 'retocar' }))).status).toBe(401);

    sesion = true;
    correo = 'por-confirmar';
    expect((await POST(pedir({ ...CUATRO, kind: 'retocar' }))).status).toBe(403);

    correo = 'confirmado';
    plan = 'gratis';
    expect((await POST(pedir({ ...CUATRO, kind: 'retocar' }))).status).toBe(402);
  });

  it('sin cupo: ideas del dominio, con su motivo', async () => {
    spendAi.mockResolvedValue({ kind: 'cupo', account: { plan: 'medio' }, scope: 'dia' });

    const { status, body } = await leer(await POST(pedir({ ...CUATRO, kind: 'retocar' })));

    expect(status).toBe(200);
    expect(body.motivo).toBe('sin-cupo');
    expect(askModel).not.toHaveBeenCalled();
  });

  it('con el techo de gasto: lo mismo, y su motivo', async () => {
    spendAi.mockResolvedValue({
      kind: 'tope-global',
      account: { plan: 'medio' },
      quien: 'todos',
      cuando: 'dia',
    });

    const { body } = await leer(await POST(pedir({ ...CUATRO, kind: 'retocar' })));

    expect(body.motivo).toBe('tope');
  });

  it('sin el plan, el 402 de siempre: se enseña una idea de ejemplo, no se regala', async () => {
    spendAi.mockResolvedValue({ kind: 'plan', account: { plan: 'gratis' }, needed: null });

    expect((await POST(pedir({ ...CUATRO, kind: 'retocar' }))).status).toBe(402);
  });
});

describe('lo que vuelve con cada idea', () => {
  it('el título en llano por todos los caminos del dominio: sin modelo, sin cupo, techo, respaldo y sin clave', async () => {
    const titulos = async () => {
      const { body } = await leer(await POST(pedir({ ...CUATRO, kind: 'retocar' })));
      expect(body.origen).toBe('dominio');
      return body.versions.map((v) => v.title);
    };
    const porCamino: Record<string, string[]> = {};

    hayModelo = false;
    porCamino['sin-modelo'] = await titulos();
    hayModelo = true;

    spendAi.mockResolvedValueOnce({ kind: 'cupo', account: { plan: 'medio' }, scope: 'dia' });
    porCamino['sin-cupo'] = await titulos();

    spendAi.mockResolvedValueOnce({
      kind: 'tope-global',
      account: { plan: 'medio' },
      quien: 'todos',
      cuando: 'dia',
    });
    porCamino['tope'] = await titulos();

    // El modelo no da nada que valga las dos veces: contesta el respaldo.
    askModel.mockImplementation(async () => ({ versions: [] }));
    porCamino['respaldo'] = await titulos();

    askModel.mockImplementation(async (input: { sinClave: () => unknown }) => input.sinClave());
    porCamino['sin-clave'] = await titulos();

    // Antes, sin modelo, sin cupo o con el techo daban el nombre de oficio en grados:
    // «Su dominante delante, en el 2».
    for (const [camino, lista] of Object.entries(porCamino)) {
      expect({ camino, lista }).toEqual({ camino, lista: porCamino['sin-clave'] });
      for (const titulo of lista) {
        expect(titulo).not.toMatch(
          /(?<![\p{L}\d])[b#]?(?:VII|VI|IV|V|III|II|I|vii|vi|iv|iii|ii)°?(?![\p{L}\d])/u,
        );
        expect(titulo).not.toMatch(/delante, en el/u);
      }
    }
  });

  it('el título en llano, el consejo con acordes, los colores y quién la eligió', async () => {
    const { body } = await leer(await POST(pedir({ ...CUATRO, kind: 'retocar' })));
    const [idea] = body.versions;

    expect(body.origen).toBeUndefined();
    expect(idea!.origen).toBe('modelo');
    expect(idea!.title).not.toBe('Lo que yo diga');
    expect(idea!.title).not.toMatch(/Sin IA/u);
    expect(idea!.why).not.toBe('Porque sí.');
    expect(idea!.consejo.prueba.length).toBeGreaterThan(0);
    // Con los acordes de tu tonalidad, no en grados.
    expect(`${idea!.consejo.diagnostico ?? ''} ${idea!.consejo.prueba}`).not.toMatch(
      /\b(?:vi|IV)\b/u,
    );
    expect(idea!.colores.length).toBeGreaterThan(0);
    expect(idea!.cumple).toBe(true);
    expect(body.leidoComo).toBeUndefined();
  });

  it('sin clave, lo dice la respuesta entera por identidad', async () => {
    askModel.mockImplementation(async (input: { sinClave: () => unknown }) => input.sinClave());

    const { body } = await leer(await POST(pedir({ ...CUATRO, kind: 'retocar' })));

    expect(body.origen).toBe('dominio');
    expect(body.motivo).toBe('sin-modelo');
  });
});

describe('el rumbo y la inspiración', () => {
  it('el rumbo decide qué se pide y va delante', async () => {
    const { body } = await leer(
      await POST(pedir({ ...CUATRO, kind: 'continuar', rumbo: 'otro-final' })),
    );

    expect(body.versions[0]!.path).toBe('otro-final');
    expect(body.versions[0]!.cumple).toBe(true);
  });

  it('las directrices que lee el diccionario no van al modelo para traducirlas', async () => {
    const { body } = await leer(
      await POST(pedir({ ...CUATRO, kind: 'retocar', directrices: 'algo más triste' })),
    );

    expect(body.leidoComo).toBe('mas-triste');
    expect(askModel).toHaveBeenCalledTimes(1);
  });

  it('las que no, se traducen aparte con un esquema que solo admite la lista', async () => {
    askModel.mockImplementation(async (input) =>
      'etiqueta' in input.schema.properties ? { etiqueta: 'pop-luminoso' } : eligeLaPrimera(input),
    );

    const { body } = await leer(
      await POST(pedir({ ...CUATRO, kind: 'retocar', directrices: 'como Coldplay' })),
    );

    expect(body.leidoComo).toBe('pop-luminoso');
    const traduccion = askModel.mock.calls[0]![0] as {
      prompt: string;
      schema: { properties: { etiqueta: { enum: string[] } } };
    };
    expect(traduccion.schema.properties.etiqueta.enum).toContain('ninguna');
    expect(traduccion.prompt).toMatch(/###INSPIRACION-[0-9a-f]{6}###\ncomo Coldplay\n/u);
  });

  it('el flamenco en mayor no se cumple, y se dice', async () => {
    const { body } = await leer(
      await POST(pedir({ ...CUATRO, kind: 'retocar', inspiracion: 'flamenco' })),
    );

    expect(body.aviso).toMatch(/^En mayor no sé hacerla flamenca/u);
    expect(body.versions.every((v) => !v.cumple)).toBe(true);
  });
});
