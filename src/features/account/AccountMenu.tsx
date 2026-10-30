'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';

import { avatarInitial, displayName } from '@core/billing';
import { useAccount } from '@state/account';
import { ThemeToggle } from '@ui/ThemeToggle';

import { SignOutButton } from './SignOutButton';

/**
 * La esquina de la barra: tu cuenta y el tema, en un solo botón redondo.
 *
 * Redondo y con una letra cuando has entrado, con la silueta cuando no. Redondo
 * porque es la forma en la que todo el mundo reconoce «esto soy yo» sin leer
 * nada, que es justo lo que hace falta en una barra donde ya hay cuatro rótulos
 * compitiendo.
 *
 * **El tema vive aquí dentro y no en la barra**
 * ([adr/0147](../../../docs/adr/0147-el-tema-sigue-al-sistema-y-la-barra-se-queda-con-lo-suyo.md)).
 * Desde que sigue al sistema casi nadie lo toca, y un botón que se pulsa una vez
 * en la vida no merece la esquina más cara de cada pantalla. Por eso:
 *
 * - **Sin cuentas en esta copia** no hay desplegable que abrir para una sola
 *   opción: la esquina es el conmutador de tema, tal cual.
 * - **Con cuentas y sin haber entrado** es un desplegable con dos cosas, entrar y
 *   el tema. Antes era un enlace directo a `/registro`; se paga un clic para
 *   entrar a cambio de quitar un botón de cada pantalla.
 * - **Con cuenta**, lo de siempre —quién eres, los cuatro sitios de `/cuenta`,
 *   salir— y el tema entre los sitios y salir.
 *
 * Antes era un rótulo con el correo recortado. Cabía en pantalla ancha y en el
 * móvil se comía el sitio de la navegación.
 */
export function AccountMenu() {
  const { accounts, signedIn, account, planName } = useAccount();
  const [open, setOpen] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const idLista = useId();

  // Cambiar de pantalla cierra el menú: sin esto se queda abierto encima de la
  // pantalla nueva, porque navegar aquí no vuelve a montar la cabecera. Se
  // compara durante el render y no en un efecto, que es lo que recomienda React
  // para el estado que depende de otro y lo que ya hace el proveedor de la cuenta.
  const [ultima, setUltima] = useState(pathname);
  if (ultima !== pathname) {
    setUltima(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    function fuera(event: PointerEvent) {
      if (!contenedor.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        // El foco vuelve al botón: si se queda dentro de lo que acaba de
        // desaparecer, quien navega con teclado se queda sin sitio.
        boton.current?.focus();
      }
    }

    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  if (!accounts) {
    return <ThemeToggle />;
  }

  const nombre = displayName(account);

  return (
    <div ref={contenedor} className="relative shrink-0">
      <button
        ref={boton}
        type="button"
        onClick={() => setOpen((estaba) => !estaba)}
        aria-expanded={open}
        aria-controls={open ? idLista : undefined}
        aria-label={signedIn ? `Tu cuenta: ${nombre}, plan ${planName}` : 'Tu cuenta y el tema'}
        className={`size-tap flex cursor-pointer items-center justify-center rounded-full border ${
          signedIn
            ? 'border-brass-dim text-brass-bright hover:border-brass-bright bg-surface-raised font-mono text-sm'
            : 'border-border text-text-muted hover:border-brass-dim hover:text-text'
        }`}
      >
        {signedIn ? (
          <span aria-hidden="true">{avatarInitial(account)}</span>
        ) : (
          // La silueta de siempre. Es un adorno: quien no ve la pantalla lee el
          // nombre del botón, que dice lo mismo con palabras.
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="currentColor">
            <circle cx="12" cy="8" r="3.5" />
            <path
              d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6"
              fill="none"
              strokeWidth="2"
              stroke="currentColor"
            />
          </svg>
        )}
      </button>

      {/* **Un desplegable de navegación, no un menú.** Llevaba `role="menu"` y
          `menuitem`, que prometen lo que hace un menú de escritorio: moverse con
          las flechas, `Tab` que sale de él entero, nada que no sea una opción
          dentro. No hacía nada de eso —dentro hay un correo, un plan, cuatro
          enlaces y un botón—, y un lector de pantalla que oye «menú» cambia de
          modo y deja de leer los párrafos. Lo honrado es lo que es: un botón que
          abre y cierra una lista de enlaces, con `Tab` de siempre. Escape y la
          vuelta del foco se quedan, que no son de menú sino de todo lo que se
          despliega. */}
      {open && (
        <nav
          id={idLista}
          aria-label="Tu cuenta"
          className="superficie-alta absolute top-full right-0 z-20 mt-1 w-64 overflow-hidden"
        >
          {signedIn ? (
            <>
              <div className="border-border border-b px-3 py-2">
                <p className="text-text truncate">{nombre}</p>
                <p className="text-text-muted truncate">{account.email}</p>
                <p className="text-brass-bright font-medium">Plan {planName}</p>
              </div>

              <ul className="p-1">
                {DESTINOS.map((destino) => (
                  <li key={destino.href}>
                    <Link
                      href={destino.href}
                      className="text-text hover:bg-surface-raised hover:text-brass-bright min-h-tap flex items-center rounded-md px-3 text-sm"
                    >
                      {destino.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="p-1">
              <Link
                href="/registro"
                className="text-text hover:bg-surface-raised hover:text-brass-bright min-h-tap flex items-center rounded-md px-3 text-sm"
              >
                Entrar o crear tu cuenta
              </Link>
            </div>
          )}

          <div className="border-border border-t p-1">
            <ThemeToggle forma="fila" />
          </div>

          {signedIn && (
            <div className="border-border border-t px-3 py-2">
              <SignOutButton />
            </div>
          )}
        </nav>
      )}
    </div>
  );
}

/**
 * Lo que hay detrás del avatar.
 *
 * Cuatro secciones de la misma pantalla y no cuatro pantallas: son cosas que se
 * miran de una en una y muy de vez en cuando, y repartirlas en cuatro
 * direcciones obligaría a volver atrás para pasar de una a otra. Cada una lleva
 * su ancla, así que el desplegable deja el sitio ya abierto. Sin la línea de
 * debajo que llevaba cada uno —«Contraseña: cambiarla desde aquí»—: repetía el
 * nombre con otras palabras y a 12 px (adr/0142).
 */
const DESTINOS: ReadonlyArray<{ href: string; label: string }> = [
  { href: '/cuenta#perfil', label: 'Tu perfil' },
  { href: '/cuenta#suscripcion', label: 'Tu suscripción' },
  { href: '/cuenta#contrasena', label: 'Contraseña' },
  { href: '/cuenta#privacidad', label: 'Privacidad' },
];
