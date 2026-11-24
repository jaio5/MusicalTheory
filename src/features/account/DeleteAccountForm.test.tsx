// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DeleteAccountForm } from './DeleteAccountForm';

const borrar = vi.hoisted(() => vi.fn());
const cerrarSesion = vi.hoisted(() => vi.fn());
const olvidarElLienzo = vi.hoisted(() => vi.fn());
const correo = vi.hoisted(() => ({ actual: 'ana@example.com' as string | null }));
const conDeuda = vi.hoisted(() => vi.fn());
const refrescar = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: refrescar }) }));

// Cerrar la sesión pasa por `state/account`, que es quien conoce la librería.
vi.mock('@state/account', () => ({
  deleteAccount: borrar,
  signOutHere: cerrarSesion,
  useAccount: () => ({ account: { email: correo.actual } }),
}));
vi.mock('@state/dueno-del-lienzo', () => ({ olvidarElLienzoDe: olvidarElLienzo }));

/** Abre el formulario y rellena lo que haga falta. */
async function abrir() {
  await userEvent.click(screen.getByRole('button', { name: /Quiero borrar mi cuenta/ }));
}

describe('borrar la cuenta', () => {
  it('cerrado no enseña ningún campo: un botón rojo al final de los ajustes es un accidente', () => {
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);

    expect(screen.queryByLabelText(/contraseña/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quiero borrar mi cuenta/ })).toBeInTheDocument();
  });

  it('dice qué se va con la cuenta, y no «todos tus datos»', async () => {
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
    await abrir();

    expect(screen.getByText(/tus canciones guardadas/i)).toBeInTheDocument();
    expect(screen.getByText(/tu avance/i)).toBeInTheDocument();
  });

  it('no deja borrar solo con la contraseña', async () => {
    // La contraseña se escribe de memoria y sin leer. Escribir la palabra es lo
    // que obliga a haber leído qué se pierde.
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
    await abrir();

    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'la mia');

    expect(screen.getByRole('button', { name: /Borrar mi cuenta/ })).toBeDisabled();
  });

  it('no deja borrar solo con la palabra', async () => {
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
    await abrir();

    await userEvent.type(screen.getByLabelText(/Escribe/), 'borrar');

    expect(screen.getByRole('button', { name: /Borrar mi cuenta/ })).toBeDisabled();
  });

  it('con las dos cosas borra y cierra la sesión', async () => {
    borrar.mockResolvedValue({ ok: true, devolucionAMano: null });
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
    await abrir();

    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'la mia');
    await userEvent.type(screen.getByLabelText(/Escribe/), 'BORRAR');
    await userEvent.click(screen.getByRole('button', { name: /Borrar mi cuenta/ }));

    expect(borrar).toHaveBeenCalledWith('la mia');
    // La canción que componía en este navegador se va con la cuenta, y antes de
    // salir: después ya no se sabe de quién era.
    expect(olvidarElLienzo).toHaveBeenCalledWith('ana@example.com');
    expect(olvidarElLienzo.mock.invocationCallOrder[0]).toBeLessThan(
      cerrarSesion.mock.invocationCallOrder[0]!,
    );
    // La cookie sigue firmada y viva: sin cerrarla, quien acaba de borrarse se
    // queda con una sesión que apunta a una fila que ya no existe.
    expect(cerrarSesion).toHaveBeenCalledWith('/');
  });

  it('sin correo que olvidar, borra y sale igual', async () => {
    borrar.mockResolvedValue({ ok: true, devolucionAMano: null });
    olvidarElLienzo.mockClear();
    correo.actual = null;
    try {
      render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
      await abrir();
      await userEvent.type(screen.getByLabelText('Tu contraseña'), 'la mia');
      await userEvent.type(screen.getByLabelText(/Escribe/), 'borrar');
      await userEvent.click(screen.getByRole('button', { name: /Borrar mi cuenta/ }));

      expect(olvidarElLienzo).not.toHaveBeenCalled();
      expect(cerrarSesion).toHaveBeenCalledWith('/');
    } finally {
      correo.actual = 'ana@example.com';
    }
  });

  /**
   * **Con la devolución a mano** (adr/0183) no se va a la portada: el aviso se
   * perdería con la página. Se cuenta a la pantalla, se cierra la sesión aquí y
   * se vuelve a pintar.
   */
  it('si la devolución pasa a hacerse a mano, lo cuenta y cierra la sesión sin irse', async () => {
    borrar.mockResolvedValue({ ok: true, devolucionAMano: { centimos: 415 } });
    cerrarSesion.mockClear();
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
    await abrir();
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'la mia');
    await userEvent.type(screen.getByLabelText(/Escribe/), 'borrar');
    await userEvent.click(screen.getByRole('button', { name: /Borrar mi cuenta/ }));

    expect(conDeuda).toHaveBeenCalledWith({ centimos: 415 });
    expect(cerrarSesion).toHaveBeenCalledWith();
    expect(conDeuda.mock.invocationCallOrder[0]).toBeLessThan(
      cerrarSesion.mock.invocationCallOrder[0]!,
    );
    expect(refrescar).toHaveBeenCalled();
  });

  it('si el servidor dice que no, se enseña su frase y no se cierra la sesión', async () => {
    borrar.mockResolvedValue({ ok: false, message: 'La contraseña no es esa.' });
    cerrarSesion.mockClear();
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
    await abrir();

    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'otra');
    await userEvent.type(screen.getByLabelText(/Escribe/), 'borrar');
    await userEvent.click(screen.getByRole('button', { name: /Borrar mi cuenta/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña no es esa.');
    expect(cerrarSesion).not.toHaveBeenCalled();
  });

  it('«mejor no» lo cierra y olvida lo escrito', async () => {
    render(<DeleteAccountForm onBorradaConDeuda={conDeuda} />);
    await abrir();
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'la mia');
    await userEvent.click(screen.getByRole('button', { name: /Mejor no/ }));
    await abrir();

    expect(screen.getByLabelText('Tu contraseña')).toHaveValue('');
  });
});
