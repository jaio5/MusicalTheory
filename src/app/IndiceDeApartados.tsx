/**
 * El índice de una página que se lee como un documento: un enlace por apartado.
 *
 * La privacidad son unas mil quinientas palabras y las condiciones unas
 * ochocientas, y una política **no se lee de arriba abajo: se va a lo que
 * preocupa** —quién guarda el correo, qué pasa con la pregunta a la IA—. Sin
 * índice había que desplazarse leyendo títulos hasta dar con el suyo
 * ([adr/0144](../../docs/adr/0144-afinador-profesor-y-legales.md)).
 *
 * Recibe los apartados como `{ id: título }` y la página usa el mismo objeto para
 * sus `Section`: así un apartado nuevo no puede quedarse fuera del índice, ni un
 * enlace apuntar a un `id` que ya no existe.
 *
 * Los enlaces van en columnas y no en una lista de diez renglones: con 44 px de
 * alto cada uno —es lo que se pulsa— una lista seguida se comía media pantalla
 * antes del primer apartado. En la letra del cuerpo y apagados, para que el
 * índice no compita con el texto que lleva debajo; se encienden al pasar.
 */
export function IndiceDeApartados({
  apartados,
}: {
  readonly apartados: Readonly<Record<string, string>>;
}) {
  return (
    <nav aria-label="En esta página">
      <ol className="gap-x-8 sm:columns-2 xl:columns-3">
        {Object.entries(apartados).map(([id, titulo]) => (
          <li key={id} className="break-inside-avoid">
            <a
              href={`#${id}`}
              className="text-text-muted hover:text-brass-bright min-h-tap inline-flex items-center transition-colors"
            >
              {titulo}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
