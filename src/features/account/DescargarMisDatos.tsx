import { estiloBoton } from '@ui/Button';

/**
 * «Descargar mis datos»: todo lo que la base guarda de tu cuenta, en un JSON
 * (RGPD, artículos 15 y 20).
 *
 * **Un enlace y no un botón con `fetch`.** La ruta contesta el fichero con
 * `Content-Disposition: attachment`, así que el navegador lo baja solo, con la
 * cookie de la sesión y sin JavaScript: no hay estado que llevar, ni un `blob`
 * que crear y soltar. Si la sesión ha caducado, la ruta contesta un 401 en vez de
 * un fichero, que es lo mismo que haría el botón.
 */
export function DescargarMisDatos() {
  return (
    <div>
      <p className="text-text-muted mb-3 max-w-prose">
        Todo lo que está en tu cuenta, en un fichero JSON que puedes leer o llevarte a otro sitio.
        Sin tu contraseña: esa no sale ni cifrada.
      </p>
      <a href="/api/cuenta/datos" download className={estiloBoton('quiet', 'w-fit')}>
        Descargar mis datos
      </a>
    </div>
  );
}
