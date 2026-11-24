// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SE_APAGO_SOLO, sePuedeOirPor, useOirme } from './oirme';
import { VOLUMEN_DE_OIRME_DE_FABRICA } from './workspace';

const guardado = () => JSON.parse(localStorage.getItem('caos-ordenado:workspace')!);

beforeEach(() => {
  localStorage.clear();
  useOirme.setState({
    encendido: false,
    volumen: VOLUMEN_DE_OIRME_DE_FABRICA,
    porConfirmar: false,
    confirmadoPara: null,
    disponible: true,
    cargado: false,
    anuncio: '',
  });
});

afterEach(() => {
  delete (globalThis as { isTauri?: unknown }).isTauri;
});

describe('oírse al tocar (adr/0189)', () => {
  it('se guarda el volumen y no el interruptor: al recargar empieza apagado', () => {
    const { acciones } = useOirme.getState();
    acciones.encender(null);
    acciones.ponerVolumen(0.4);

    expect(guardado().volumenDeOirme).toBe(0.4);
    expect(Object.keys(guardado()).filter((clave) => /oirme/i.test(clave))).toEqual([
      'volumenDeOirme',
    ]);

    // Como al recargar: el almacén nace de cero y lee lo guardado.
    useOirme.setState({ encendido: false, volumen: VOLUMEN_DE_OIRME_DE_FABRICA, cargado: false });
    useOirme.getState().acciones.cargar();
    expect(useOirme.getState()).toMatchObject({ encendido: false, volumen: 0.4, cargado: true });
  });

  it('el volumen se queda entre 0 y 1', () => {
    useOirme.getState().acciones.ponerVolumen(4);
    expect(useOirme.getState().volumen).toBe(1);
    useOirme.getState().acciones.ponerVolumen(-1);
    expect(useOirme.getState().volumen).toBe(0);
  });

  it('en el escritorio no se ofrece', () => {
    (globalThis as { isTauri?: unknown }).isTauri = true;
    useOirme.getState().acciones.cargar();
    expect(useOirme.getState().disponible).toBe(false);
  });

  it('confirmar y apagar', () => {
    const { acciones } = useOirme.getState();
    acciones.pedirConfirmacion();
    expect(useOirme.getState()).toMatchObject({ porConfirmar: true, encendido: false });

    acciones.encender('Micrófono integrado');
    expect(useOirme.getState()).toMatchObject({
      porConfirmar: false,
      encendido: true,
      confirmadoPara: 'Micrófono integrado',
    });

    acciones.apagar();
    expect(useOirme.getState()).toMatchObject({ encendido: false, confirmadoPara: null });
  });

  it('apagarse solo lo dice, y solo si estaba encendido', () => {
    const { acciones } = useOirme.getState();
    acciones.apagarSolo();
    expect(useOirme.getState().anuncio).toBe('');

    acciones.encender(null);
    acciones.apagarSolo();
    expect(useOirme.getState()).toMatchObject({ encendido: false, anuncio: SE_APAGO_SOLO });

    // Encenderlo otra vez borra el aviso.
    acciones.encender(null);
    expect(useOirme.getState().anuncio).toBe('');
  });

  it('por la del propio ordenador solo si se confirmó con esa misma', () => {
    expect(sePuedeOirPor('Scarlett Solo USB', null)).toBe(true);
    expect(sePuedeOirPor(null, null)).toBe(true);
    expect(sePuedeOirPor('Micrófono integrado', null)).toBe(false);
    expect(sePuedeOirPor('Micrófono integrado', 'Micrófono integrado')).toBe(true);
    expect(sePuedeOirPor('Built-in Microphone', 'Micrófono integrado')).toBe(false);
  });
});
