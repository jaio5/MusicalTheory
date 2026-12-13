import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Mail } from '../mail/port';
import type { Contrato } from '../contratos';

/**
 * La confirmación del contrato (TRLGDCU art. 98.7): qué lleva y que sale una vez.
 * Que la marca de «mandada» no se repita lo prueba la base en `contratos.test.ts`;
 * aquí, qué se hace con lo que conteste.
 */

const enviados: Mail[] = [];
const correo = {
  name: 'correo de pruebas',
  sends: true,
  send: vi.fn(async (mail: Mail) => {
    enviados.push(mail);
    return true;
  }),
};
vi.mock('../mail', () => ({ mailer: () => correo }));
vi.mock('../app-url', () => ({ appUrl: () => 'https://caos.test' }));
const reclamarConfirmacion = vi.fn<(id: string, ahora: Date) => Promise<boolean | null>>();
const soltarConfirmacion = vi.fn<(id: string) => Promise<void>>();
vi.mock('../contratos', () => ({
  reclamarConfirmacion: (id: string, ahora: Date) => reclamarConfirmacion(id, ahora),
  soltarConfirmacion: (id: string) => soltarConfirmacion(id),
}));

const { cartaDeConfirmacion, confirmarElContrato } = await import('./confirmacion');

const ALTA = new Date('2026-11-17T09:00:00Z');
const CONTRATO: Contrato = {
  id: 'p1',
  userId: 'u1',
  email: 'paga@b.c',
  plan: 'medio',
  periodo: 'anual',
  condiciones: '2026-11-17',
  aceptadasEn: ALTA,
  empezarYaEn: ALTA,
  mayorDeEdadEn: ALTA,
  suscripcion: 'sub_1',
  contratadoEn: ALTA,
  confirmadoEn: null,
  desistidoEn: null,
};

beforeEach(() => {
  enviados.length = 0;
  correo.sends = true;
  correo.send.mockClear();
  reclamarConfirmacion.mockReset();
  reclamarConfirmacion.mockResolvedValue(true);
  soltarConfirmacion.mockReset();
  vi.stubEnv('TITULAR_NOMBRE', 'Ana Pérez');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('lo que dice', () => {
  it('el plan con el IVA, las fechas de lo declarado, el plazo y las condiciones enteras', () => {
    const carta = cartaDeConfirmacion({ ...CONTRATO, contratadoEn: ALTA });

    expect(carta.to).toBe('paga@b.c');
    expect(carta.subject).toContain('Medio');
    expect(carta.text).toContain('99,90 € al año, IVA incluido');
    expect(carta.text).toContain('versión 2026-11-17');
    expect(carta.text).toContain('Pediste que el plan empezara ya');
    expect(carta.text).toContain('Declaraste ser mayor de edad');
    // Catorce días desde el alta, en la hora de Madrid.
    expect(carta.text).toContain('Puedes desistir hasta el 1 de diciembre de 2026');
    expect(carta.text).toContain('DERECHO DE DESISTIMIENTO');
    expect(carta.text).toContain('MODELO DE FORMULARIO DE DESISTIMIENTO');
    expect(carta.text).toContain('A la atención de Ana Pérez');
    expect(carta.text).toContain('https://caos.test/contratacion');
  });
});

describe('que sale una vez', () => {
  it('se reclama, se manda y se dice', async () => {
    expect(await confirmarElContrato(CONTRATO, ALTA)).toBe('mandada');
    expect(reclamarConfirmacion).toHaveBeenCalledWith('p1', ALTA);
    expect(enviados).toHaveLength(1);
  });

  it('ya mandada, o reclamada por otro, no se repite', async () => {
    expect(await confirmarElContrato({ ...CONTRATO, confirmadoEn: ALTA })).toBe('ya-mandada');
    expect(await confirmarElContrato({ ...CONTRATO, contratadoEn: null })).toBe('ya-mandada');
    reclamarConfirmacion.mockResolvedValue(false);
    expect(await confirmarElContrato(CONTRATO)).toBe('ya-mandada');
    expect(enviados).toHaveLength(0);
  });

  it('si el correo no sale, se suelta para el reintento', async () => {
    correo.send.mockResolvedValueOnce(false);
    expect(await confirmarElContrato(CONTRATO)).toBe('no-ha-salido');
    expect(soltarConfirmacion).toHaveBeenCalledWith('p1');
  });

  it('sin base o sin correo, no sale', async () => {
    reclamarConfirmacion.mockResolvedValue(null);
    expect(await confirmarElContrato(CONTRATO)).toBe('no-ha-salido');
    correo.sends = false;
    expect(await confirmarElContrato(CONTRATO)).toBe('sin-correo');
    expect(correo.send).not.toHaveBeenCalled();
  });
});
