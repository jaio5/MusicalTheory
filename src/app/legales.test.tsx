// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * La política de privacidad, el aviso legal y las condiciones de uso: que digan
 * **lo que hace esta copia**. A quién va la pregunta depende del modelo
 * configurado, si se manda correo depende del proveedor, y quién publica depende
 * del entorno; si cambia una de las tres, la página tiene que cambiar con ella y
 * no quedarse diciendo lo de siempre.
 *
 * Y lo que prometen de la aplicación se cruza aquí con el código que lo cumple
 * —cuánto dura un vale, qué se exporta—: si el código cambia, esto se rompe antes
 * de que la página mienta.
 */

const modelProvider = vi.fn(() => 'anthropic');
const openAiBaseUrl = vi.fn(() => 'https://api.openai.com/v1');
const authAvailable = vi.fn(() => true);
const mailConfigured = vi.fn(() => false);

vi.mock('@server/ai-model', () => ({
  modelProvider: () => modelProvider(),
  openAiBaseUrl: () => openAiBaseUrl(),
}));
vi.mock('@server/auth', () => ({ authAvailable: () => authAvailable() }));
vi.mock('@server/mail', () => ({ mailConfigured: () => mailConfigured() }));

const { default: Privacidad, metadata: metaPrivacidad } = await import('./(marco)/privacidad/page');
const { default: AvisoLegal, metadata: metaAviso } = await import('./(marco)/aviso-legal/page');
const { default: Condiciones, metadata: metaCondiciones } =
  await import('./(marco)/condiciones/page');
const { VERIFICAR_TTL_MS } = await import('@server/verificar-correo');
const { RESET_TTL_MS } = await import('@server/password-reset');
const { CADA_TABLA } = await import('@server/mis-datos');

const TITULAR = {
  TITULAR_NOMBRE: 'Ana Pérez',
  TITULAR_NIF: '00000000T',
  TITULAR_DOMICILIO: 'Calle Mayor 1, Madrid',
  TITULAR_CORREO: 'hola@ejemplo.test',
  TITULAR_ALOJAMIENTO: 'Un proveedor, Alemania',
};

function conTitular(): void {
  for (const [v, valor] of Object.entries(TITULAR)) {
    vi.stubEnv(v, valor);
  }
}

beforeEach(() => {
  for (const v of Object.keys(TITULAR)) {
    vi.stubEnv(v, '');
  }
  modelProvider.mockReturnValue('anthropic');
  openAiBaseUrl.mockReturnValue('https://api.openai.com/v1');
  authAvailable.mockReturnValue(true);
  mailConfigured.mockReturnValue(false);
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('la política de privacidad', () => {
  it('lleva su título de pestaña', () => {
    expect(metaPrivacidad.title).toMatch(/Privacidad/);
  });

  it('sin titular configurado lo dice, con lo que falta, en vez de inventarlo', () => {
    render(<Privacidad />);

    expect(screen.getByText(/no dice todavía quién la publica/)).toHaveTextContent(
      'TITULAR_NOMBRE, TITULAR_NIF',
    );
    expect(screen.getAllByText('sin configurar').length).toBeGreaterThan(0);
  });

  // La mono es para el correo, que es un dato que se copia; sin él, «sin
  // configurar» es una frase y va en la letra de leer.
  it('el correo va en la mono, y su falta no', () => {
    render(<Privacidad />);
    for (const falta of screen.getAllByText('sin configurar')) {
      expect(falta).not.toHaveClass('font-mono');
    }

    cleanup();
    conTitular();
    render(<Privacidad />);
    expect(screen.getByText('hola@ejemplo.test')).toHaveClass('font-mono');
  });

  it('con titular, sus datos y ningún aviso', () => {
    conTitular();
    render(<Privacidad />);

    expect(screen.queryByText(/no dice todavía/)).not.toBeInTheDocument();
    expect(screen.getByText('hola@ejemplo.test')).toBeInTheDocument();
    expect(screen.getByText(/Un proveedor, Alemania/)).toBeInTheDocument();
  });

  it('promete lo que la aplicación cumple: el audio no sale', () => {
    render(<Privacidad />);
    expect(
      screen.getByText(/Lo que oye el micrófono se analiza en tu navegador/),
    ).toBeInTheDocument();
    // Y lo que se sube o se graba para pedir ideas (adr/0154).
    expect(
      screen.getByText(
        /Los audios que subes o grabas para pedir ideas se analizan en tu navegador y no salen de él/,
      ),
    ).toBeInTheDocument();
  });

  it('dice que se habla con una IA (AI Act, art. 50)', () => {
    render(<Privacidad />);
    expect(screen.getByText(/hablas con una IA/)).toBeInTheDocument();
  });

  it('a quién va la pregunta depende del modelo configurado', () => {
    const { unmount } = render(<Privacidad />);
    expect(screen.getByText(/Anthropic Ireland, Limited \(Irlanda\)/)).toBeInTheDocument();
    expect(screen.getByText(/cláusulas contractuales tipo/)).toBeInTheDocument();
    unmount();

    modelProvider.mockReturnValue('openai');
    const openai = render(<Privacidad />);
    expect(screen.getByText(/un modelo de OpenAI por su API/)).toBeInTheDocument();
    expect(screen.queryByText(/Anthropic/)).not.toBeInTheDocument();
    openai.unmount();

    modelProvider.mockReturnValue('local');
    const local = render(<Privacidad />);
    expect(screen.getByText(/no sale a ningún otro proveedor/)).toBeInTheDocument();
    expect(screen.queryByText(/Anthropic/)).not.toBeInTheDocument();
    local.unmount();

    modelProvider.mockReturnValue('ninguno');
    render(<Privacidad />);
    expect(screen.getByText(/no hay modelo configurado/)).toBeInTheDocument();
  });

  // Comprobado el 15 de octubre de 2026 en el registro oficial
  // (dataprivacyframework.gov): ni Anthropic ni OpenAI están en el Marco de
  // Privacidad de Datos. Los dos transfieren con cláusulas contractuales tipo, y
  // decir otra cosa era la frase falsa que tenía esta página.
  it('la transferencia a la IA va por cláusulas tipo, no por el Marco de Privacidad', () => {
    for (const proveedor of ['anthropic', 'openai']) {
      modelProvider.mockReturnValue(proveedor);
      const { unmount } = render(<Privacidad />);
      expect(screen.getByText(/cláusulas contractuales tipo/)).toBeInTheDocument();
      expect(screen.queryByText(/Marco de Privacidad/)).not.toBeInTheDocument();
      unmount();
    }
  });

  it('con OpenAI, quién lo recibe, cuánto lo guarda y la región si es la europea', () => {
    modelProvider.mockReturnValue('openai');
    const { unmount } = render(<Privacidad />);
    expect(screen.getByText(/OpenAI Ireland Ltd\. \(Irlanda\)/)).toHaveTextContent('hasta 30 días');
    expect(screen.queryByText(/región europea/)).not.toBeInTheDocument();
    unmount();

    openAiBaseUrl.mockReturnValue('https://eu.api.openai.com/v1');
    render(<Privacidad />);
    expect(screen.getByText(/región europea/)).toBeInTheDocument();
  });

  // `OPENAI_BASE_URL` puede llevar a un proxy o a Azure: entonces no es OpenAI
  // quien recibe la pregunta, y la página no puede decir que lo es.
  it('si la API de OpenAI se habla con otro servidor, no dice que sea OpenAI', () => {
    modelProvider.mockReturnValue('openai');
    openAiBaseUrl.mockReturnValue('https://mi-proxy.ejemplo.test/v1');
    const { unmount } = render(<Privacidad />);
    expect(
      screen.getByText(/a través de mi-proxy\.ejemplo\.test, que no es OpenAI/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/OpenAI Ireland/)).not.toBeInTheDocument();
    unmount();

    openAiBaseUrl.mockReturnValue('no es una dirección');
    render(<Privacidad />);
    expect(screen.getByText(/a través de no es una dirección/)).toBeInTheDocument();
  });

  it('el correo se confirma con un vale que dura lo que el código dice, y sin él no hay IA', () => {
    mailConfigured.mockReturnValue(true);
    render(<Privacidad />);
    const confirmar = screen.getByText(/Para confirmar tu correo/).closest('li')!;
    expect(VERIFICAR_TTL_MS).toBe(24 * 60 * 60 * 1000);
    expect(confirmar).toHaveTextContent('caduca en un día');
    expect(confirmar).toHaveTextContent('la IA pide el correo confirmado');

    expect(RESET_TTL_MS).toBe(60 * 60 * 1000);
    expect(screen.getByText(/caduca en una hora/)).toBeInTheDocument();
  });

  it('descargar tus datos: lo que dice que va y lo que no, como lo hace el código', () => {
    render(<Privacidad />);
    const parrafo = screen.getByText(/descargar todos tus datos en un fichero JSON/).closest('p')!;
    expect(parrafo).toHaveTextContent('RGPD arts. 15 y 20');
    expect(screen.getByRole('link', { name: 'la pantalla de la cuenta' })).toHaveAttribute(
      'href',
      '/cuenta#privacidad',
    );

    expect(parrafo).toHaveTextContent('Tampoco los intentos de entrar');

    // Lo que promete que no va, de verdad no va.
    expect(CADA_TABLA.users).toMatchObject({ se: 'exporta' });
    expect((CADA_TABLA.users as { sin: readonly string[] }).sin).toContain('passwordHash');
    expect((CADA_TABLA.passwordResets as { sin?: readonly string[] }).sin ?? []).toContain(
      'tokenHash',
    );
    // Y lo que promete que va, va.
    for (const tabla of ['users', 'progress', 'songs', 'aiUsage', 'metricasDias'] as const) {
      expect(CADA_TABLA[tabla].se).toBe('exporta');
    }
    // Los topes que salen son solo los de la cuenta: los de entrar llevan la IP
    // de quien lo intentó, y la página promete que no van.
    expect(CADA_TABLA.rateLimits.leer.toString()).toContain(':cuenta:');
    // Y los identificadores de la pasarela van con la cuenta, como dice.
    expect(CADA_TABLA.users.queEs).toMatch(/pasarela de pago/);
  });

  it('el lienzo con cuenta queda a nombre de quien lo guardó', () => {
    render(<Privacidad />);
    expect(screen.getByText(/Con cuenta, el lienzo de componer/).closest('li')).toHaveTextContent(
      'Al borrar la cuenta se borra también de ese navegador',
    );
    expect(screen.getByText(/Con cuenta, el lienzo de componer/).closest('li')).toHaveTextContent(
      'al salir de la cuenta deja de verse',
    );
  });

  it('dice lo que queda al borrar la cuenta, y por qué', () => {
    render(<Privacidad />);
    expect(
      screen.getByText(/Lo único que queda unos días al borrarla/).closest('p'),
    ).toHaveTextContent('hasta que acaba el mes');
  });

  it('los derechos: la AEPD enlazada, el plazo y las condiciones', () => {
    render(<Privacidad />);
    expect(screen.getByRole('link', { name: 'aepd.es' })).toHaveAttribute(
      'href',
      'https://www.aepd.es',
    );
    expect(screen.getByText(/en un mes como mucho/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'condiciones de uso' })).toHaveAttribute(
      'href',
      '/condiciones',
    );
  });

  it('sin correo no promete el enlace de confirmación: dice que no llega y que la IA no se abre', () => {
    render(<Privacidad />);

    expect(screen.queryByText(/Para confirmar tu correo/)).not.toBeInTheDocument();
    const sinCorreo = screen.getByText(/Esta copia no manda correo/).closest('li')!;
    expect(sinCorreo).toHaveTextContent('no puede mandarte el enlace');
    expect(sinCorreo).toHaveTextContent('la IA pide el correo confirmado');
    expect(sinCorreo).not.toHaveTextContent('caduca');
    expect(screen.queryByText(/recuperar la contraseña, otro vale/)).not.toBeInTheDocument();
  });

  it('el proveedor de correo sale solo si se manda correo', () => {
    const { unmount } = render(<Privacidad />);
    expect(screen.queryByText(/Resend/)).not.toBeInTheDocument();
    unmount();

    mailConfigured.mockReturnValue(true);
    render(<Privacidad />);
    // Resend sí está en el Marco de Privacidad de Datos (comprobado el 15 de
    // octubre de 2026), y manda los dos enlaces: confirmar y recuperar.
    expect(screen.getByText(/Resend,/)).toHaveTextContent('Marco de Privacidad de Datos');
    expect(screen.getByText(/Resend,/)).toHaveTextContent('confirmar el correo');
  });

  it('sin cuentas dice que hoy no se guarda nada de eso', () => {
    authAvailable.mockReturnValue(false);
    render(<Privacidad />);
    expect(screen.getByText(/no tiene cuentas: hoy no se guarda nada/)).toBeInTheDocument();
  });

  it('la analítica: sin cookies, y el sí o el no ahí mismo', () => {
    render(<Privacidad />);
    expect(screen.getByText(/sin cookies y sin servicios de fuera/)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Contar mis vueltas/ })).toBeInTheDocument();
  });

  it('enlaza el aviso legal y la cuenta, que es donde se borra', () => {
    render(<Privacidad />);
    expect(screen.getByRole('link', { name: 'aviso legal' })).toHaveAttribute(
      'href',
      '/aviso-legal',
    );
    expect(screen.getByRole('link', { name: 'tu cuenta' })).toHaveAttribute(
      'href',
      '/cuenta#privacidad',
    );
  });
});

describe('el aviso legal', () => {
  it('lleva su título de pestaña', () => {
    expect(metaAviso.title).toMatch(/Aviso legal/);
  });

  it('sin titular lo dice; el alojamiento no es cosa suya', () => {
    render(<AvisoLegal />);
    const aviso = screen.getByText(/no dice todavía quién la publica/);
    expect(aviso).toHaveTextContent('TITULAR_CORREO');
    expect(aviso).not.toHaveTextContent('TITULAR_ALOJAMIENTO');
    for (const falta of screen.getAllByText('sin configurar')) {
      expect(falta).not.toHaveClass('font-mono');
    }
  });

  it('con titular, sus datos, y enlaza la privacidad', () => {
    conTitular();
    render(<AvisoLegal />);
    expect(screen.queryByText(/no dice todavía/)).not.toBeInTheDocument();
    expect(screen.getByText('00000000T')).toBeInTheDocument();
    expect(screen.getByText('hola@ejemplo.test')).toHaveClass('font-mono');
    expect(screen.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    );
    expect(screen.getByRole('link', { name: 'condiciones de uso' })).toHaveAttribute(
      'href',
      '/condiciones',
    );
  });
});

describe('las condiciones de uso', () => {
  it('lleva su título de pestaña', () => {
    expect(metaCondiciones.title).toMatch(/Condiciones de uso/);
  });

  it('sin titular lo dice, y no hay enlace para avisar de un fallo', () => {
    render(<Condiciones />);
    expect(screen.getByText(/no dice todavía quién la publica/)).toHaveTextContent(
      'TITULAR_NOMBRE',
    );
    expect(screen.getByText(/quien publica esta copia/)).toBeInTheDocument();
    expect(screen.getByText(/no tiene todavía un correo de contacto/)).toBeInTheDocument();
    // Dentro de su apartado: el índice de arriba lleva un enlace con el mismo
    // nombre, que va al apartado y no al correo.
    const apartado = screen.getByRole('region', { name: 'Avisar de un fallo' });
    expect(within(apartado).queryByRole('link', { name: 'Avisar de un fallo' })).toBeNull();
  });

  it('con titular, su nombre y el correo para avisar de un fallo', () => {
    conTitular();
    render(<Condiciones />);
    expect(screen.queryByText(/no dice todavía/)).not.toBeInTheDocument();
    expect(screen.getByText(/entre tú y Ana Pérez/)).toBeInTheDocument();
    const apartado = screen.getByRole('region', { name: 'Avisar de un fallo' });
    expect(within(apartado).getByRole('link', { name: 'Avisar de un fallo' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^mailto:hola@ejemplo\.test\?subject=/),
    );
  });

  it('dice lo que pide la beta: gratis, sin garantía, puede perder datos, sin consejo', () => {
    render(<Condiciones />);
    expect(screen.getByText(/Es una versión de prueba/)).toBeInTheDocument();
    expect(screen.getByText(/Es gratis y no se te pide ninguna tarjeta/)).toBeInTheDocument();
    expect(screen.getByText(/No se garantiza que esté siempre disponible/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tus datos pueden perderse' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No es consejo profesional' })).toBeInTheDocument();
    expect(screen.getByText(/Automatizarla/)).toBeInTheDocument();
    expect(screen.getByText(/Abusar de la IA/)).toBeInTheDocument();
  });

  // Una cláusula que quita al consumidor lo que la ley le da es nula (texto
  // refundido de consumidores, arts. 86 y 90): las condiciones no pueden
  // prometer lo contrario ni llevarse los pleitos lejos de su casa.
  it('no quita derechos de consumidor y deja reclamar en su domicilio', () => {
    render(<Condiciones />);
    expect(screen.getByText(/Nada de esto quita los derechos/)).toBeInTheDocument();
    expect(screen.getByText(/tribunales de tu domicilio/)).toBeInTheDocument();
    expect(screen.getByText(/se avisa con al menos quince días/)).toBeInTheDocument();
  });

  it('enlaza el aviso legal y la privacidad', () => {
    render(<Condiciones />);
    expect(screen.getByRole('link', { name: 'aviso legal' })).toHaveAttribute(
      'href',
      '/aviso-legal',
    );
    expect(screen.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    );
  });
});

/**
 * **Un índice arriba, y cada enlace lleva a su apartado** (adr/0144). Son unas
 * mil quinientas y ochocientas palabras, y una política no se lee de arriba
 * abajo: se va a lo que preocupa. El índice y los apartados salen del mismo
 * objeto; esto comprueba que ninguno apunta a un `id` que no está.
 */
describe('el índice de las páginas largas', () => {
  it.each([
    ['la privacidad', Privacidad, 'Quién es el responsable'],
    ['las condiciones', Condiciones, 'Quién las pone'],
  ])('%s lleva uno, y cada enlace llega a su apartado', (_, Pagina, primero) => {
    const { container } = render(<Pagina />);

    const indice = screen.getByRole('navigation', { name: 'En esta página' });
    const enlaces = [...indice.querySelectorAll('a')];
    expect(enlaces[0]).toHaveTextContent(primero);
    expect(enlaces.length).toBe(container.querySelectorAll('section[id]').length);
    for (const enlace of enlaces) {
      const destino = container.querySelector(enlace.getAttribute('href')!);
      expect(destino).toHaveAttribute('aria-label', enlace.textContent);
    }
    cleanup();
  });
});
