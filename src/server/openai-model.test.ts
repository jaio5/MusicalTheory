/**
 * Lo que se le manda a OpenAI y lo que se le entiende.
 *
 * Sin red: llamar de verdad costaría dinero. Lo que se comprueba es que las
 * decisiones de `ask-model.ts` —pensar lo mínimo, el tope de los cupos con su
 * reserva, el esquema, cada llamada contada— siguen traducidas, que es lo que se
 * cae en un refactor sin que falle nada más.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { RESERVA_PARA_PENSAR } from '@core/billing';

import {
  askOpenAI,
  cuerpoOpenAI,
  esquemaEstricto,
  leerRespuestaOpenAI,
  parametroRechazado,
  rebajar,
} from './openai-model';
import { ANSWER_SCHEMA } from './prompts';
import { RespuestaTruncada } from './respuesta-truncada';

const PETICION = {
  prompt: 'La tonalidad es A menor.',
  system: 'Contesta en español.',
  schema: { type: 'object', properties: { versions: { type: 'array' } } },
  maxTokens: 400,
  model: 'gpt-6.1-sol',
} as const;

/** Lo que devolvería la API. */
function contesta(contenido: unknown, fin = 'stop', usage: unknown = undefined) {
  return {
    choices: [{ finish_reason: fin, message: { content: contenido, refusal: null } }],
    ...(usage === undefined ? {} : { usage }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lo que se le manda a OpenAI', () => {
  it('a quien no deja de razonar, lo mínimo y con la reserva en el tope', () => {
    // `gpt-6.1-sol` no admite `none`: con él, la petición sería un 400.
    const cuerpo = cuerpoOpenAI(PETICION);
    expect(cuerpo['reasoning_effort']).toBe('low');
    expect(cuerpo['max_completion_tokens']).toBe(400 + RESERVA_PARA_PENSAR);
  });

  it('a un modelo que no está en la tabla, como al peor caso', () => {
    // Que es razonar en `low`, lo que aceptan todos los que razonan.
    const cuerpo = cuerpoOpenAI({ ...PETICION, model: 'gpt-que-no-existe' });
    expect(cuerpo['reasoning_effort']).toBe('low');
    expect(cuerpo['max_completion_tokens']).toBe(400 + RESERVA_PARA_PENSAR);
  });

  it('a Luna, que lo apaga, none y sin reserva', () => {
    const apaga = cuerpoOpenAI({ ...PETICION, model: 'gpt-6-luna' });
    expect(apaga['reasoning_effort']).toBe('none');
    expect(apaga['max_completion_tokens']).toBe(400);
  });

  it('a uno que no razona no le manda el campo', () => {
    // La tabla no tiene ninguno de OpenAI; se prueba la traducción con Haiku, que
    // es la misma tabla.
    expect(cuerpoOpenAI({ ...PETICION, model: 'claude-haiku-4-5' })).not.toHaveProperty(
      'reasoning_effort',
    );
  });

  it('el esquema viaja en modo estricto, y el sistema como developer', () => {
    const cuerpo = cuerpoOpenAI(PETICION);
    expect(cuerpo['response_format']).toEqual({
      type: 'json_schema',
      json_schema: { name: 'respuesta', schema: esquemaEstricto(PETICION.schema), strict: true },
    });
    expect(cuerpo['messages']).toEqual([
      { role: 'developer', content: 'Contesta en español.' },
      { role: 'user', content: 'La tonalidad es A menor.' },
    ]);
  });
});

describe('el esquema, como lo pide el modo estricto', () => {
  it('lo opcional del profesor pasa a obligatorio que admite null', () => {
    // Sin esto, el `example` opcional era un 400 en cada pregunta.
    const estricto = esquemaEstricto(ANSWER_SCHEMA) as {
      required: string[];
      properties: Record<string, Record<string, unknown>>;
    };
    expect(estricto.required).toEqual(['tema', 'answer', 'example']);
    expect(estricto.properties['example']!['type']).toEqual(['object', 'null']);
    // Lo que ya era obligatorio no cambia: el enumerado del tema sigue atando.
    expect(estricto.properties['tema']).toEqual(ANSWER_SCHEMA.properties.tema);
    // Y dentro del ejemplo, igual: sus grados ya eran obligatorios.
    expect(estricto.properties['example']!['required']).toEqual(['degrees']);
  });

  it('uno que ya era estricto, como el de leer las directrices, sale igual', () => {
    // La forma de `inspiracionSchema` (`app/api/salidas/inspiracion.ts`), que desde
    // `server/` no se puede abrir: todo obligatorio y nada de más.
    const etiqueta = {
      type: 'object',
      properties: { etiqueta: { type: 'string', enum: ['rock', 'ninguna'] } },
      required: ['etiqueta'],
      additionalProperties: false,
    };
    expect(esquemaEstricto(etiqueta)).toEqual(etiqueta);
  });

  it('un tipo que ya era lista suma el null, y lo que no es esquema pasa tal cual', () => {
    expect(
      esquemaEstricto({
        type: 'object',
        properties: { a: { type: ['string', 'integer'] } },
        additionalProperties: false,
      }),
    ).toEqual({
      type: 'object',
      properties: { a: { type: ['string', 'integer', 'null'] } },
      required: ['a'],
      additionalProperties: false,
    });
    expect(esquemaEstricto('texto')).toBe('texto');
    expect(esquemaEstricto(null)).toBeNull();
  });
});

describe('lo que vuelve', () => {
  it('el JSON del mensaje, interpretado', () => {
    expect(leerRespuestaOpenAI(contesta('{"versions":[]}'))).toEqual({ versions: [] });
  });

  it('nulo si no hay texto, si está vacío o si no es JSON', () => {
    expect(leerRespuestaOpenAI(null)).toBeNull();
    expect(leerRespuestaOpenAI({})).toBeNull();
    expect(leerRespuestaOpenAI(contesta(null))).toBeNull();
    expect(leerRespuestaOpenAI(contesta(''))).toBeNull();
    expect(leerRespuestaOpenAI(contesta('no es json'))).toBeNull();
  });

  it('una negativa se lanza, para que se distinga de una respuesta mala', () => {
    const negativa = { choices: [{ finish_reason: 'stop', message: { refusal: 'no' } }] };
    expect(() => leerRespuestaOpenAI(negativa)).toThrow('refusal');
  });

  it('cortada por el tope, como en la API de Anthropic', () => {
    expect(() => leerRespuestaOpenAI(contesta('{"vers', 'length'))).toThrow(RespuestaTruncada);
  });
});

describe('la llamada', () => {
  it('lleva la clave, tope de espera, y cuenta lo que dice usage', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json(
          contesta('{"ok":true}', 'stop', { prompt_tokens: 120, completion_tokens: 30 }),
        ),
      );
    vi.stubGlobal('fetch', fetch);
    const alUsar = vi.fn();

    expect(await askOpenAI(PETICION, 'sk-clave', alUsar)).toEqual({ ok: true });

    const [url, opciones] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect((opciones.headers as Record<string, string>)['Authorization']).toBe('Bearer sk-clave');
    expect(opciones.signal).toBeInstanceOf(AbortSignal);
    expect(alUsar).toHaveBeenCalledWith({ entrada: 120, salida: 30 });
  });

  it('sin usage cuenta el peor caso, y una cortada se cobra antes de lanzar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(contesta('{', 'length'))));
    const alUsar = vi.fn();

    await expect(askOpenAI(PETICION, 'sk-clave', alUsar)).rejects.toThrow(RespuestaTruncada);
    expect(alUsar).toHaveBeenCalledWith(null);
  });

  it('un error con estado no cobra, y se lanza con lo que dice la API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('model_not_found', { status: 404 })),
    );
    const alUsar = vi.fn();

    await expect(askOpenAI(PETICION, 'sk-clave', alUsar)).rejects.toThrow(
      'openai 404: model_not_found',
    );
    expect(alUsar).toHaveBeenCalledWith({ entrada: 0, salida: 0 });
  });

  it('sin respuesta —red cortada, tiempo agotado— cuenta el peor caso', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    const alUsar = vi.fn();

    await expect(askOpenAI(PETICION, 'sk-clave', alUsar)).rejects.toThrow('timeout');
    expect(alUsar).toHaveBeenCalledWith(null);
  });

  it('sin quien cuente, también contesta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(contesta('{"ok":1}'))));
    expect(await askOpenAI(PETICION, 'sk-clave')).toEqual({ ok: 1 });
  });
});

/** El 400 de la API cuando no admite un parámetro, con su forma de error. */
function rechaza(param: string): Response {
  return new Response(JSON.stringify({ error: { message: 'no', param } }), { status: 400 });
}

describe('si la API rechaza lo que se le pide', () => {
  it('lee qué parámetro, entero o con su ruta', () => {
    expect(parametroRechazado('{"error":{"param":"response_format.json_schema.schema"}}')).toBe(
      'response_format',
    );
    expect(parametroRechazado('{"error":{"param":"reasoning_effort"}}')).toBe('reasoning_effort');
    expect(parametroRechazado('{"error":{"param":"model"}}')).toBeNull();
    // Como lo contesta la API de verdad a un modelo que no razona: sin `param`.
    expect(
      parametroRechazado(
        '{"error":{"message":"Unrecognized request argument supplied: reasoning_effort","param":null}}',
      ),
    ).toBe('reasoning_effort');
    expect(parametroRechazado('{"error":{"message":"otra cosa","param":null}}')).toBeNull();
    expect(parametroRechazado('{"error":{}}')).toBeNull();
    expect(parametroRechazado('null')).toBeNull();
    expect(parametroRechazado('no es json')).toBeNull();
  });

  it('los escalones del formato, y sin razonamiento, sin el campo', () => {
    const guia = cuerpoOpenAI(PETICION, { sinRazonamiento: true, formato: 'guia' });
    expect(guia['response_format']).toEqual({
      type: 'json_schema',
      json_schema: { name: 'respuesta', schema: PETICION.schema, strict: false },
    });
    expect(guia).not.toHaveProperty('reasoning_effort');

    // El último: JSON a secas, con el esquema en las instrucciones, que es como lo
    // admite gpt-3.5-turbo.
    const json = cuerpoOpenAI(PETICION, { sinRazonamiento: false, formato: 'json' });
    expect(json['response_format']).toEqual({ type: 'json_object' });
    const [sistema] = json['messages'] as { content: string }[];
    expect(sistema!.content).toContain('objeto JSON');
    expect(sistema!.content).toContain(JSON.stringify(PETICION.schema));
  });

  it('cada rechazo baja un escalón, hasta que no queda ninguno', () => {
    const inicio = { sinRazonamiento: false, formato: 'estricto' } as const;
    expect(rebajar(inicio, 'response_format')).toEqual({ ...inicio, formato: 'guia' });
    expect(rebajar({ ...inicio, formato: 'guia' }, 'response_format')).toEqual({
      ...inicio,
      formato: 'json',
    });
    expect(rebajar({ ...inicio, formato: 'json' }, 'response_format')).toBeNull();
    expect(rebajar(inicio, 'reasoning_effort')).toEqual({ ...inicio, sinRazonamiento: true });
    expect(rebajar({ ...inicio, sinRazonamiento: true }, 'reasoning_effort')).toBeNull();
  });

  it('pregunta otra vez sin él, una vez por parámetro, y contesta', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(rechaza('response_format.json_schema'))
      .mockResolvedValueOnce(rechaza('reasoning_effort'))
      .mockResolvedValueOnce(Response.json(contesta('{"ok":true}')));
    vi.stubGlobal('fetch', fetch);
    const alUsar = vi.fn();

    expect(await askOpenAI(PETICION, 'sk-clave', alUsar)).toEqual({ ok: true });

    const cuerpos = fetch.mock.calls.map(
      ([, opciones]) =>
        JSON.parse((opciones as RequestInit).body as string) as Record<string, unknown>,
    );
    expect(cuerpos[1]!['response_format']).toMatchObject({ json_schema: { strict: false } });
    expect(cuerpos[2]).not.toHaveProperty('reasoning_effort');
    // Los dos 400 no cuestan nada.
    expect(alUsar.mock.calls.slice(0, 2)).toEqual([
      [{ entrada: 0, salida: 0 }],
      [{ entrada: 0, salida: 0 }],
    ]);
    expect(aviso).toHaveBeenCalledTimes(2);
    aviso.mockRestore();
  });

  it('si lo vuelve a rechazar, o rechaza otra cosa, se lanza', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(rechaza('response_format'))
        .mockResolvedValueOnce(rechaza('response_format'))
        .mockResolvedValueOnce(rechaza('response_format')),
    );
    await expect(askOpenAI(PETICION, 'sk-clave')).rejects.toThrow('openai 400');

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(rechaza('model')));
    await expect(askOpenAI(PETICION, 'sk-clave')).rejects.toThrow('openai 400');
    aviso.mockRestore();
  });
});
