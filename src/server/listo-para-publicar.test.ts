import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_AI_MODEL } from '@core/billing';

import { configuredModel, modelProvider } from './ai-model';
import { betaEncendida, enBeta } from './beta';
import {
  caminoDe,
  comprobarEntorno,
  correoDe,
  informe,
  listoParaAbrir,
  modeloQueContesta,
  nifValido,
  VARIABLES_DE_STRIPE,
  VARIABLES_DEL_TITULAR,
  type Comprobacion,
  type Entorno,
} from './listo-para-publicar';
import { loQueFalta, titular } from './titular';

/**
 * Lo que dice `pnpm listo` de un entorno de producción.
 *
 * Se parte de uno completo y bueno, y cada prueba estropea una cosa: así cada
 * una dice qué rompe esa variable y no cuántas faltan en un entorno vacío.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

const SECRETO = 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dF';

const BUENO: Entorno = {
  DATABASE_URL: 'postgres://caos_app:x@ep-algo.eu-central-1.aws.neon.tech/caos?sslmode=require',
  AUTH_SECRET: SECRETO,
  APP_URL: 'https://caos.example.es',
  TRUSTED_PROXY_HOPS: '1',
  TITULAR_NOMBRE: 'Nombre Apellido',
  TITULAR_NIF: '12345678Z',
  TITULAR_DOMICILIO: 'Calle 1, Madrid',
  TITULAR_CORREO: 'hola@example.es',
  TITULAR_ALOJAMIENTO: 'Un proveedor, Alemania',
  ANTHROPIC_API_KEY: 'sk-ant-api-algo',
  IA_TOPE_DIARIO_USD: '10',
  IA_TOPE_MENSUAL_USD: '150',
  IA_TOPE_GRATIS_DIARIO_USD: '2',
  IA_TOPE_GRATIS_MENSUAL_USD: '30',
  MAIL_API_KEY: 're_algo',
  MAIL_FROM: 'Caos ordenado <hola@example.es>',
  METRICAS_CLAVE: 'f'.repeat(16) + 'e'.repeat(16),
  SENTRY_DSN: 'https://clavepublica1@o12.ingest.de.sentry.io/34',
  NEXT_PUBLIC_SENTRY_DSN: 'https://clavepublica1@o12.ingest.de.sentry.io/34',
};

const DOCKER: Entorno = {
  ...BUENO,
  DATABASE_URL: undefined,
  POSTGRES_PASSWORD: 'a'.repeat(48),
  POSTGRES_APP_PASSWORD: 'b'.repeat(48),
  DOMINIO: 'caos.example.es',
};

/** La comprobación de una variable; la primera si hay varias. */
function de(comprobaciones: readonly Comprobacion[], variable: string): Comprobacion {
  const hallada = comprobaciones.find((c) => c.variable === variable);
  expect(hallada, `no se comprueba ${variable}`).toBeDefined();
  return hallada!;
}

function todas(comprobaciones: readonly Comprobacion[], variable: string): Comprobacion[] {
  return comprobaciones.filter((c) => c.variable === variable);
}

function con(cambios: Entorno, base: Entorno = BUENO): Comprobacion[] {
  return comprobarEntorno({ ...base, ...cambios });
}

describe('un entorno completo', () => {
  it('está listo y no avisa de nada, por los dos caminos', () => {
    const vercel = comprobarEntorno(BUENO);
    const docker = comprobarEntorno(DOCKER);

    expect(vercel.filter((c) => c.estado !== 'bien')).toEqual([]);
    expect(docker.filter((c) => c.estado !== 'bien')).toEqual([]);
    expect(listoParaAbrir(vercel)).toBe(true);
    expect(listoParaAbrir(docker)).toBe(true);
  });

  it('no escribe el valor de ningún secreto', () => {
    const secretos = [
      SECRETO,
      'caos_app:x',
      'sk-ant-api-algo',
      're_algo',
      BUENO['METRICAS_CLAVE']!,
      DOCKER['POSTGRES_PASSWORD']!,
      '12345678Z',
      'Calle 1',
      'clavepublica1',
    ];
    const texto = [
      informe(comprobarEntorno(BUENO), 'vercel'),
      informe(comprobarEntorno(DOCKER), 'docker'),
      informe(con({ AUTH_SECRET: 'corto', METRICAS_CLAVE: 'x', TITULAR_NIF: '1' }), 'vercel'),
    ].join('\n');

    for (const secreto of secretos) {
      expect(texto).not.toContain(secreto);
    }
  });
});

describe('el camino', () => {
  it('es docker con contraseñas de Postgres y sin cadena, y vercel si no', () => {
    expect(caminoDe(DOCKER)).toBe('docker');
    expect(caminoDe(BUENO)).toBe('vercel');
    expect(caminoDe({})).toBe('vercel');
    expect(caminoDe({ ...DOCKER, DATABASE_URL: 'postgres://a@b.c/d' })).toBe('vercel');
  });
});

describe('la base de datos', () => {
  it('sin cadena, o sin forma de cadena, falta', () => {
    expect(de(con({ DATABASE_URL: '  ' }), 'DATABASE_URL').estado).toBe('falta');
    expect(de(con({ DATABASE_URL: 'no es una url' }), 'DATABASE_URL').estado).toBe('falta');
    expect(de(con({ DATABASE_URL: 'mysql://a@b.c/d' }), 'DATABASE_URL').estado).toBe('falta');
  });

  it('apuntando a este equipo falta: desde Vercel no se llega', () => {
    for (const servidor of ['localhost', '127.0.0.1', '[::1]', '0.0.0.0', 'db']) {
      const c = de(con({ DATABASE_URL: `postgres://a:b@${servidor}:5432/caos` }), 'DATABASE_URL');
      expect(c.estado, servidor).toBe('falta');
    }
  });

  it('avisa si va sin cifrar o entra el dueño, y vale postgresql://', () => {
    const sinCifrar = todas(
      con({ DATABASE_URL: 'postgresql://neondb_owner:x@ep.neon.tech/caos?sslmode=disable' }),
      'DATABASE_URL',
    );
    expect(sinCifrar.map((c) => c.estado)).toEqual(['aviso', 'aviso']);
    expect(sinCifrar[1]!.nota).toContain('neondb_owner');

    const superusuario = de(con({ DATABASE_URL: 'postgres://postgres:x@b.c/d' }), 'DATABASE_URL');
    expect(superusuario.estado).toBe('aviso');
  });

  it('en docker pide las dos contraseñas, largas, y dice que la cadena sobra', () => {
    const sin = con({ POSTGRES_APP_PASSWORD: undefined }, DOCKER);
    expect(de(sin, 'POSTGRES_APP_PASSWORD').estado).toBe('falta');

    const corta = con({ POSTGRES_PASSWORD: 'caos' }, DOCKER);
    expect(de(corta, 'POSTGRES_PASSWORD').nota).toContain('4 caracteres');
    expect(de(corta, 'POSTGRES_PASSWORD').estado).toBe('falta');

    const sobra = comprobarEntorno({ ...DOCKER, DATABASE_URL: BUENO['DATABASE_URL'] }, 'docker');
    expect(de(sobra, 'DATABASE_URL').estado).toBe('aviso');
  });
});

describe('el secreto de la sesión', () => {
  it('falta sin él o corto, y avisa si no parece aleatorio', () => {
    expect(de(con({ AUTH_SECRET: undefined }), 'AUTH_SECRET').estado).toBe('falta');
    expect(de(con({ AUTH_SECRET: 'x'.repeat(31) }), 'AUTH_SECRET').estado).toBe('falta');
    expect(de(con({ AUTH_SECRET: 'abab'.repeat(10) }), 'AUTH_SECRET').estado).toBe('aviso');
  });
});

describe('la dirección pública', () => {
  it('falta sin ella, sin forma, sin https o apuntando a este equipo', () => {
    for (const v of [undefined, 'caos', 'http://caos.example.es', 'https://localhost:3000']) {
      expect(de(con({ APP_URL: v }), 'APP_URL').estado, String(v)).toBe('falta');
    }
  });

  it('con ruta avisa, y la barra final sola está bien', () => {
    expect(de(con({ APP_URL: 'https://caos.example.es/app' }), 'APP_URL').estado).toBe('aviso');
    expect(de(con({ APP_URL: 'https://caos.example.es/?a=1' }), 'APP_URL').estado).toBe('aviso');
    expect(de(con({ APP_URL: 'https://caos.example.es/' }), 'APP_URL').estado).toBe('bien');
  });

  it('en docker, el dominio de Caddy tiene que ser el mismo', () => {
    expect(de(con({ DOMINIO: undefined }, DOCKER), 'DOMINIO').estado).toBe('falta');
    expect(de(con({ DOMINIO: 'otro.example.es' }, DOCKER), 'DOMINIO').estado).toBe('falta');
    expect(de(con({ DOMINIO: 'CAOS.example.es' }, DOCKER), 'DOMINIO').estado).toBe('bien');
    expect(todas(comprobarEntorno(BUENO), 'DOMINIO')).toEqual([]);
  });
});

describe('los proxies de delante', () => {
  it('sin decirlo, mal escrito o en cero falta; más de uno avisa', () => {
    expect(de(con({ TRUSTED_PROXY_HOPS: undefined }), 'TRUSTED_PROXY_HOPS').estado).toBe('falta');
    expect(de(con({ TRUSTED_PROXY_HOPS: 'uno' }), 'TRUSTED_PROXY_HOPS').estado).toBe('falta');
    expect(de(con({ TRUSTED_PROXY_HOPS: '0' }), 'TRUSTED_PROXY_HOPS').nota).toContain('Vercel');
    expect(de(con({ TRUSTED_PROXY_HOPS: '0' }, DOCKER), 'TRUSTED_PROXY_HOPS').nota).toContain(
      'Caddy',
    );
    expect(de(con({ TRUSTED_PROXY_HOPS: '2' }), 'TRUSTED_PROXY_HOPS').estado).toBe('aviso');
  });
});

describe('quién publica', () => {
  it('son las cinco que lee el aviso legal', () => {
    for (const v of VARIABLES_DEL_TITULAR) {
      vi.stubEnv(v, '');
    }
    expect(VARIABLES_DEL_TITULAR).toEqual(loQueFalta(titular()));
  });

  it('cada una falta por su nombre, y el correo tiene que parecerlo', () => {
    const vacio = con(Object.fromEntries(VARIABLES_DEL_TITULAR.map((v) => [v, undefined])));
    for (const v of VARIABLES_DEL_TITULAR) {
      expect(de(vacio, v).estado).toBe('falta');
    }
    expect(de(con({ TITULAR_CORREO: 'Yo <hola@example.es>' }), 'TITULAR_CORREO').estado).toBe(
      'falta',
    );
  });

  it('un NIF que no cuadra avisa', () => {
    expect(de(con({ TITULAR_NIF: '12345678A' }), 'TITULAR_NIF').estado).toBe('aviso');
  });

  it('el NIF: DNI y NIE con su letra, y el de una sociedad', () => {
    expect(nifValido('12345678Z')).toBe(true);
    expect(nifValido('12.345.678-z'.replaceAll('.', ''))).toBe(true);
    expect(nifValido('X1234567L')).toBe(true);
    expect(nifValido('Y1234567X')).toBe(true);
    expect(nifValido('B12345678')).toBe(true);
    expect(nifValido('12345678A')).toBe(false);
    expect(nifValido('1234567Z')).toBe(false);
    expect(nifValido('X1234567A')).toBe(false);
    expect(nifValido('I12345678')).toBe(false);
  });

  it('el correo, suelto o entre ángulos', () => {
    expect(correoDe('hola@example.es')).toBe('hola@example.es');
    expect(correoDe('Caos <hola@example.es> ')).toBe('hola@example.es');
    expect(correoDe('Caos ordenado')).toBeNull();
    expect(correoDe('hola@local')).toBeNull();
  });
});

describe('el modelo', () => {
  it('elige proveedor y modelo como la aplicación', () => {
    const casos: Entorno[] = [
      { ANTHROPIC_API_KEY: 'sk-ant-x' },
      { ANTHROPIC_API_KEY: 'sk-ant-x', ANTHROPIC_MODEL: 'claude-haiku-4-5' },
      { ANTHROPIC_API_KEY: 'sk-ant-x', OPENAI_API_KEY: 'sk-x' },
      { OPENAI_API_KEY: 'sk-x' },
      { OPENAI_API_KEY: 'sk-x', OPENAI_MODEL: 'gpt-6-luna' },
      { OLLAMA_URL: 'http://localhost:11434' },
      {},
    ];
    for (const caso of casos) {
      for (const v of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'OPENAI_API_KEY', 'OPENAI_MODEL']) {
        vi.stubEnv(v, caso[v] ?? '');
      }
      vi.stubEnv('OLLAMA_URL', caso['OLLAMA_URL'] ?? '');
      const quien = modeloQueContesta(caso);
      expect(quien.proveedor, JSON.stringify(caso)).toBe(modelProvider());
      if (quien.proveedor === 'anthropic' || quien.proveedor === 'openai') {
        expect(quien.modelo, JSON.stringify(caso)).toBe(configuredModel());
      }
    }
    expect(modeloQueContesta({ ANTHROPIC_API_KEY: 'k' })).toEqual({
      proveedor: 'anthropic',
      modelo: DEFAULT_AI_MODEL,
    });
  });

  it('sin clave, o solo con el de casa, falta', () => {
    const sin = con({ ANTHROPIC_API_KEY: undefined });
    expect(de(sin, 'ANTHROPIC_API_KEY').nota).toContain('503');
    const casa = con({ ANTHROPIC_API_KEY: undefined, OLLAMA_URL: 'http://localhost:11434' });
    expect(de(casa, 'ANTHROPIC_API_KEY').nota).toContain('OLLAMA_URL');
    expect(de(casa, 'ANTHROPIC_API_KEY').estado).toBe('falta');
  });

  it('un modelo fuera de MODEL_PRICES falta', () => {
    const c = de(con({ ANTHROPIC_MODEL: 'claude-inventado' }), 'ANTHROPIC_MODEL');
    expect(c.estado).toBe('falta');
    expect(c.nota).toContain('claude-inventado');
    expect(de(comprobarEntorno(BUENO), 'ANTHROPIC_MODEL').nota).toContain(DEFAULT_AI_MODEL);
  });

  it('una clave sin su prefijo avisa, y con las dos dice que gana Anthropic', () => {
    expect(de(con({ ANTHROPIC_API_KEY: 'sk-x' }), 'ANTHROPIC_API_KEY').estado).toBe('aviso');
    expect(de(con({ OPENAI_API_KEY: 'sk-x' }), 'OPENAI_API_KEY').estado).toBe('aviso');
  });

  it('con OpenAI mira su clave y su modelo', () => {
    const openai = con({ ANTHROPIC_API_KEY: undefined, OPENAI_API_KEY: 'sk-proj-x' });
    expect(de(openai, 'OPENAI_API_KEY').estado).toBe('bien');
    expect(de(openai, 'OPENAI_MODEL').estado).toBe('bien');
    const sinPrefijo = con({ ANTHROPIC_API_KEY: undefined, OPENAI_API_KEY: 'clave' });
    expect(de(sinPrefijo, 'OPENAI_API_KEY').estado).toBe('aviso');
  });

  it('el profesor libre es solo para el examen', () => {
    expect(de(con({ PROFESOR_MODO: 'libre' }), 'PROFESOR_MODO').estado).toBe('falta');
    expect(todas(con({ PROFESOR_MODO: 'verificado' }), 'PROFESOR_MODO')).toEqual([]);
  });
});

describe('los topes de gasto', () => {
  it('sin poner o sin número falta; cero avisa', () => {
    expect(de(con({ IA_TOPE_DIARIO_USD: undefined }), 'IA_TOPE_DIARIO_USD').nota).toContain('10 $');
    expect(de(con({ IA_TOPE_MENSUAL_USD: 'diez' }), 'IA_TOPE_MENSUAL_USD').estado).toBe('falta');
    expect(de(con({ IA_TOPE_MENSUAL_USD: '-1' }), 'IA_TOPE_MENSUAL_USD').estado).toBe('falta');
    expect(de(con({ IA_TOPE_GRATIS_DIARIO_USD: '0' }), 'IA_TOPE_GRATIS_DIARIO_USD').estado).toBe(
      'aviso',
    );
  });

  it('un mensual muy alto se pregunta', () => {
    expect(de(con({ IA_TOPE_MENSUAL_USD: '5000' }), 'IA_TOPE_MENSUAL_USD').estado).toBe('aviso');
    expect(de(con({ IA_TOPE_MENSUAL_USD: '1000' }), 'IA_TOPE_MENSUAL_USD').estado).toBe('bien');
  });

  it('avisa si uno pasa del que debería contenerlo', () => {
    const diarioDeMas = todas(con({ IA_TOPE_DIARIO_USD: '200' }), 'IA_TOPE_DIARIO_USD');
    expect(diarioDeMas.map((c) => c.estado)).toEqual(['bien', 'aviso']);

    const gratis = con({ IA_TOPE_GRATIS_DIARIO_USD: '40', IA_TOPE_GRATIS_MENSUAL_USD: '20' });
    expect(todas(gratis, 'IA_TOPE_GRATIS_DIARIO_USD').map((c) => c.estado)).toEqual([
      'bien',
      'aviso',
      'aviso',
    ]);
    const mensual = con({ IA_TOPE_GRATIS_MENSUAL_USD: '200' });
    expect(todas(mensual, 'IA_TOPE_GRATIS_MENSUAL_USD').map((c) => c.estado)).toEqual([
      'bien',
      'aviso',
    ]);
  });

  it('con uno mal escrito no compara ese', () => {
    const roto = con({ IA_TOPE_MENSUAL_USD: 'x', IA_TOPE_DIARIO_USD: '999' });
    expect(todas(roto, 'IA_TOPE_DIARIO_USD').map((c) => c.estado)).toEqual(['bien']);
  });
});

describe('el correo', () => {
  it('sin clave o sin remitente falta', () => {
    expect(de(con({ MAIL_API_KEY: undefined }), 'MAIL_API_KEY').estado).toBe('falta');
    expect(de(con({ MAIL_FROM: undefined }), 'MAIL_FROM').estado).toBe('falta');
    expect(de(con({ MAIL_FROM: 'Caos ordenado' }), 'MAIL_FROM').estado).toBe('falta');
  });

  it('una clave que no es de Resend avisa', () => {
    expect(de(con({ MAIL_API_KEY: 'SG.algo' }), 'MAIL_API_KEY').estado).toBe('aviso');
  });

  it('un remitente de otro dominio avisa; el padre o un hijo, no', () => {
    expect(de(con({ MAIL_FROM: 'hola@otro.com' }), 'MAIL_FROM').estado).toBe('aviso');
    expect(de(con({ MAIL_FROM: 'hola@example.es' }), 'MAIL_FROM').estado).toBe('bien');
    expect(de(con({ MAIL_FROM: 'hola@correo.caos.example.es' }), 'MAIL_FROM').estado).toBe('bien');
    expect(de(con({ MAIL_FROM: 'hola@otro.com', APP_URL: undefined }), 'MAIL_FROM').estado).toBe(
      'bien',
    );
  });
});

describe('las métricas', () => {
  it('sin clave falta, y corta avisa', () => {
    expect(de(con({ METRICAS_CLAVE: undefined }), 'METRICAS_CLAVE').estado).toBe('falta');
    expect(de(con({ METRICAS_CLAVE: 'corta' }), 'METRICAS_CLAVE').estado).toBe('aviso');
  });
});

describe('Stripe', () => {
  it('son las seis que pide el cobro', () => {
    expect(VARIABLES_DE_STRIPE).toEqual([
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'STRIPE_PRICE_BASICO',
      'STRIPE_PRICE_BASICO_ANUAL',
      'STRIPE_PRICE_MEDIO',
      'STRIPE_PRICE_MEDIO_ANUAL',
    ]);
  });

  it('a medias falta y nombra las que faltan; las seis avisan de que cobra', () => {
    const medias = de(con({ STRIPE_SECRET_KEY: 'sk_live_x' }), 'STRIPE_*');
    expect(medias.estado).toBe('falta');
    expect(medias.nota).toContain('STRIPE_WEBHOOK_SECRET');
    expect(medias.nota).not.toContain('sk_live_x');

    const todasPuestas = Object.fromEntries(VARIABLES_DE_STRIPE.map((v) => [v, 'x']));
    expect(de(con(todasPuestas), 'STRIPE_*').estado).toBe('aviso');
  });
});

/**
 * Sentry no se exige (adr/0184): sin él se avisa, no falta. Lo que falta es uno
 * que no sea un DSN o que no sea de la UE, que es lo que promete la política.
 */
describe('Sentry', () => {
  const sin = { SENTRY_DSN: undefined, NEXT_PUBLIC_SENTRY_DSN: undefined };

  it('sin ninguno avisa, y deja abrir', () => {
    const hechas = con(sin);
    expect(de(hechas, 'SENTRY_DSN').estado).toBe('aviso');
    expect(listoParaAbrir(hechas)).toBe(true);
  });

  it('con uno solo, avisa del otro', () => {
    expect(
      de(con({ ...sin, SENTRY_DSN: BUENO['SENTRY_DSN'] }), 'NEXT_PUBLIC_SENTRY_DSN'),
    ).toMatchObject({
      estado: 'aviso',
      nota: expect.stringContaining('del navegador'),
    });
  });

  it('uno que no es DSN, o que no es de la UE, falta', () => {
    expect(de(con({ SENTRY_DSN: 'https://o12.ingest.de.sentry.io/34' }), 'SENTRY_DSN').estado).toBe(
      'falta',
    );
    const eeuu = 'https://k@o12.ingest.us.sentry.io/34';
    expect(de(con({ SENTRY_DSN: eeuu, NEXT_PUBLIC_SENTRY_DSN: eeuu }), 'SENTRY_DSN')).toMatchObject(
      {
        estado: 'falta',
        nota: expect.stringContaining('región de la UE'),
      },
    );
  });

  it('dos distintos avisan, y las trazas encendidas también', () => {
    const otro = con({ NEXT_PUBLIC_SENTRY_DSN: 'https://k@o12.ingest.de.sentry.io/99' });
    expect(todas(otro, 'NEXT_PUBLIC_SENTRY_DSN').map((c) => c.estado)).toEqual(['bien', 'aviso']);
    expect(de(con({ SENTRY_TRAZAS: '0.1' }), 'SENTRY_TRAZAS').estado).toBe('aviso');
    expect(todas(con({ NEXT_PUBLIC_SENTRY_TRAZAS: '0' }), 'NEXT_PUBLIC_SENTRY_TRAZAS')).toEqual([]);
  });

  it('el del navegador solo, si no es de la UE, falta igual que el del servidor', () => {
    const eeuu = con({ NEXT_PUBLIC_SENTRY_DSN: 'https://k@o12.ingest.us.sentry.io/34' });
    expect(todas(eeuu, 'NEXT_PUBLIC_SENTRY_DSN')[0]).toMatchObject({
      estado: 'falta',
      nota: expect.stringContaining('región de la UE'),
    });
    expect(listoParaAbrir(eeuu)).toBe(false);
  });

  it('en Docker, el del navegador va al construir y sus trazas no encienden nada', () => {
    const docker = comprobarEntorno({ ...DOCKER, NEXT_PUBLIC_SENTRY_TRAZAS: '0.1' }, 'docker');
    expect(todas(docker, 'NEXT_PUBLIC_SENTRY_DSN')[0]).toMatchObject({
      estado: 'bien',
      nota: expect.stringContaining('--build-arg'),
    });
    expect(de(docker, 'NEXT_PUBLIC_SENTRY_TRAZAS').nota).toContain('no tiene `ARG`');
    const eeuu = comprobarEntorno(
      { ...DOCKER, NEXT_PUBLIC_SENTRY_DSN: 'https://k@o12.ingest.us.sentry.io/34' },
      'docker',
    );
    expect(de(eeuu, 'NEXT_PUBLIC_SENTRY_DSN')).toMatchObject({
      estado: 'falta',
      nota: expect.stringContaining('--build-arg'),
    });
  });
});

describe('los puertos de compose', () => {
  it('abiertos a todo el mundo faltan; en el equipo, nada que decir', () => {
    const abierto = con({ APP_ESCUCHA_EN: '0.0.0.0', POSTGRES_ESCUCHA_EN: '127.0.0.1' }, DOCKER);
    expect(de(abierto, 'APP_ESCUCHA_EN').estado).toBe('falta');
    expect(todas(abierto, 'POSTGRES_ESCUCHA_EN')).toEqual([]);
    expect(todas(con({ APP_ESCUCHA_EN: '0.0.0.0' }), 'APP_ESCUCHA_EN')).toEqual([]);
  });
});

describe('el aviso de versión de prueba', () => {
  it('está encendido salvo que se apague a propósito', () => {
    expect(betaEncendida(undefined)).toBe(true);
    expect(betaEncendida('1')).toBe(true);
    expect(betaEncendida('')).toBe(true);
    for (const apagado of ['0', 'no', 'FALSE', ' 0 ']) {
      expect(betaEncendida(apagado), apagado).toBe(false);
    }
    expect(de(con({ BETA: '0' }), 'BETA').estado).toBe('aviso');
  });

  it('lo lee del entorno en cada petición', () => {
    vi.stubEnv('BETA', '0');
    expect(enBeta()).toBe(false);
    vi.stubEnv('BETA', '');
    expect(enBeta()).toBe(true);
  });
});

describe('el informe', () => {
  it('dice el camino, una línea por variable y si está lista', () => {
    const texto = informe(comprobarEntorno(BUENO), 'vercel');
    expect(texto).toMatch(/^Camino: vercel/);
    expect(texto).toMatch(/^bien +AUTH_SECRET +32 caracteres\.$/m);
    expect(texto).toMatch(/Lista para abrir la beta por vercel\.$/);
  });

  it('cuenta los avisos y lo que falta, en singular y en plural', () => {
    expect(informe(con({ BETA: '0' }), 'vercel')).toMatch(/con 1 aviso que leer\.$/);
    expect(informe(con({ BETA: '0', METRICAS_CLAVE: 'x' }), 'vercel')).toMatch(
      /con 2 avisos que leer\.$/,
    );
    expect(informe(con({ AUTH_SECRET: undefined }), 'vercel')).toMatch(/falta 1 y hay 0 avisos\.$/);
    expect(
      informe(con({ AUTH_SECRET: undefined, APP_URL: undefined, BETA: '0' }), 'vercel'),
    ).toMatch(/faltan 2 y hay 1 aviso\.$/);
    expect(listoParaAbrir(con({ AUTH_SECRET: undefined }))).toBe(false);
  });
});
