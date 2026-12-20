import type { Metadata } from 'next';
import Link from 'next/link';

import { Tuner } from '@features/tuner';
import { enBeta } from '@server/beta';
import { estiloBoton } from '@ui/Button';
import { Disclosure } from '@ui/Disclosure';

import { AvisarDeUnFallo } from './AvisarDeUnFallo';
import { EscenaPortada } from './EscenaPortada';
import { LandingWheel } from './LandingWheel';

export const metadata: Metadata = {
  title: 'Caos ordenado — aprende música y compón con ayuda',
  description:
    'Toca o sube una grabación y sale escrita en tablatura. Aprende teoría jugando y pide ideas para acabar tu canción. En el navegador, sin cuenta y sin mandar tu audio a ninguna parte.',
};

/**
 * El marco de la portada, escrito una vez: de borde a borde, con el margen que
 * crece con la pantalla (`--margen`, en `escena-portada.css`).
 *
 * Fue `max-w-[min(90rem,92vw)]`, copiado en nueve sitios, y luego una columna de
 * 78 rem: en 2560 eso dejaba 680 píxeles vacíos a cada lado. La medida de lectura
 * no la pone el marco sino cada párrafo, con su `max-w-[68ch]`; el ancho que
 * sobra lo usan las columnas.
 */
const MARCO = 'portada-marco w-full';

/**
 * Dos columnas desde `lg`: el texto a la izquierda y **lo que se toca** a la
 * derecha. Solo la llevan las franjas con algo al lado —el afinador y la rueda—:
 * un titular a un lado y un párrafo al otro es una cabecera partida, y eran seis
 * seguidas iguales (adr/0143).
 */
/*
 * `minmax(0,1fr)` también en la columna única: una rejilla sin columnas
 * declaradas mide la suya por lo más ancho que lleva dentro, y con la letra del
 * navegador al doble el afinador pedía 473 px en un teléfono de 390. La página
 * entera se iba de lado. Con el cero, la columna es la pantalla y lo de dentro
 * se las arregla.
 */
const A_DOS =
  'grid grid-cols-[minmax(0,1fr)] gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-(--hueco)';

/** El aire vertical de cada franja. Cuatro secciones bajo el encabezado, un solo ritmo. */
const FRANJA = 'py-24 sm:py-32 2xl:py-40';

/** Lo que los botones del encabezado crecen en las pantallas grandes, donde van en un cartel. */
const BOTON_DE_CARTEL = '2xl:min-h-14 2xl:px-8 2xl:text-lg';

/**
 * Las cinco pantallas, **sin numerar** y **en una línea cada una**. Un número
 * promete un orden que aquí no existe: cada una es un sitio.
 *
 * **Componer va la primera y dice lo de hoy** (adr/0237): decía «Pulsa acordes y
 * te dice por dónde puede seguir», que es como se componía antes de entrar
 * tocando, y faltaba «Tocar». La tarjeta entera es el enlace, así que no hace
 * falta un «Abrir X» debajo de cada una.
 */
const SCREENS: ReadonlyArray<{ href: string; name: string; linea: string }> = [
  {
    href: '/componer',
    name: 'Componer',
    linea:
      'Toca, sube una grabación o parte de una idea: sale escrito en acordes y tablatura, y la IA te propone por dónde seguir.',
  },
  {
    href: '/aprender',
    name: 'Aprender',
    linea: 'Diez cursos de lecciones cortas, con racha y meta diaria. Entras por el que quieras.',
  },
  {
    href: '/profesor',
    name: 'Profesor',
    linea: 'Pregunta la teoría que no entiendes y contesta con tus acordes.',
  },
  {
    href: '/tocar',
    name: 'Tocar',
    linea: 'Una canción con su tablatura corriendo a la vez que el vídeo.',
  },
  {
    href: '/afinar',
    name: 'Herramientas',
    linea: 'Afinador con ocho afinaciones, metrónomo y cejilla.',
  },
];

/**
 * Las preguntas, contestadas en una o dos frases.
 *
 * **«¿Cuánto cuesta?» decía dos cosas falsas**: «tres planes desde 4,99 €», cuando
 * los de pago son dos (`PAID_PLANS`), y «unas preguntas al profesor al día»,
 * cuando lo gratis son quince al mes (`FREE_MONTHLY_ALLOWANCE`) y como mucho tres
 * en un día (`dailyAiRequests`). Las cifras salen de `core/billing`, y `/planes`
 * dice las mismas.
 *
 * Y la privacidad vive aquí y en la entradilla: era además un apartado entero y
 * una frase del afinador, la misma promesa tres veces en una página.
 */
const QUESTIONS: ReadonlyArray<{ q: string; a: string }> = [
  {
    q: '¿Qué necesito?',
    a: 'Un navegador. Para afinar y tocar, la guitarra y el micro del móvil o del portátil; para lo demás, ni eso.',
  },
  {
    q: '¿Hace falta saber teoría?',
    a: 'No. La primera unidad empieza por el nombre de las notas, y si ya sabes, entras por el curso que quieras.',
  },
  {
    q: '¿Reconoce acordes?',
    a: 'Sí, de lo que tocas o de una grabación. Con una guitarra acústica escribe bien el acorde exacto algo más de seis de cada diez veces, marca los que duda y se corrigen en el sitio.',
  },
  {
    q: '¿Mi audio sale de aquí?',
    a: 'No. El micro se analiza en tu navegador y no se guarda en ningún servidor. A la IA viajan símbolos —tus acordes, tus notas, la tonalidad— y lo que escribas tú; el sonido, nunca.',
  },
  {
    q: '¿Cuánto cuesta?',
    a: 'Afinar, la rueda, grabar y el Grado Elemental son gratis. Se pagan la IA y el Grado Profesional, en dos planes desde 4,99 € al mes. Con una cuenta gratis y el correo confirmado, 15 preguntas al profesor al mes y 3 al día como mucho.',
  },
];

/**
 * La portada: qué es esto y cómo funciona, con el afinador de verdad para
 * probarlo sin salir de aquí.
 *
 * Lo que se puede tocar aquí es el afinador y la rueda, que son las dos cosas
 * que se entienden solas. Lo demás vive en su pantalla, porque cada una pide
 * sitio y atención, y meterla aquí sería enseñar una foto de la aplicación en
 * vez de la aplicación.
 *
 * **Se separa por color de fondo, no por líneas.** Antes cada sección llevaba su
 * `border-b`: ocho reglas de un píxel de lado a lado, que es lo que hace que una
 * página parezca una tabla. Ahora las franjas alternan fondo y superficie —hielo,
 * blanco, hielo— así que el corte se ve sin dibujar nada, y por eso el orden de
 * las secciones no se puede tocar sin mirar: dos seguidas del mismo color se
 * funden en una.
 *
 * Y quien manda en el reparto es **lo que lleva dentro, no el orden**: una sección
 * con un panel va sobre el hielo, porque `.superficie` es casi blanco y sobre la
 * franja blanca se queda en su borde, sin elevarse. Le pasa al afinador y a las
 * tarjetas de las pantallas, y por eso el orden es afinador, rueda, pantallas y
 * preguntas: hielo, blanco, hielo, blanco. El afinador es el único que arrastra
 * una línea, porque queda pegado al encabezado, que también es hielo.
 *
 * **Cuatro apartados bajo el encabezado, y no ocho** (adr/0143): lo que se
 * prueba, lo que se ve, adónde se va y lo que se pregunta.
 */
/**
 * **Lo que se enfoca no queda debajo de la barra.** La barra es pegajosa, y al
 * tabular hacia arriba el navegador traía cada enlace justo al borde de la
 * ventana, que es donde ella está: en un teléfono el foco acababa tapado entero
 * (WCAG 2.4.11). `scroll-padding-top` en el documento, que es quien se desplaza,
 * le dice dónde empieza lo que se ve.
 *
 * **Y vale lo que mide la barra**, en `rem` para que crezca con la letra: 4,25
 * de alto con su línea de un píxel, y cuando la letra grande la parte en dos o
 * tres filas —por debajo de 17,25 y de 12,25 rem de ventana, medido al 150, 200
 * y 250 %—, 6,5 y 8,25. La pone la portada sobre `:root` porque es la única que
 * se desplaza entera: en las pantallas de trabajo el documento no se mueve.
 */
const HUECO_DE_LA_BARRA =
  '[:root:has(&)]:scroll-pt-[calc(4.25rem+1px)] max-[17.25rem]:[:root:has(&)]:scroll-pt-[calc(6.5rem+1px)] max-[12.25rem]:[:root:has(&)]:scroll-pt-[calc(8.25rem+1px)]';

export default function Portada() {
  return (
    <div className={`portada fondo-sala text-text ${HUECO_DE_LA_BARRA}`}>
      {/* Lo mismo que hace `AppShell`, y por lo mismo: sin esto, llegar al
          contenido de la portada con el teclado cuesta pasar por la marca, los
          tres enlaces de la barra y el botón de abrir. Va `fixed` y no
          `absolute` porque aquí el marco de fuera no está posicionado ni
          recorta, que es lo que allí lo mantiene escondido. */}
      <a
        href="#contenido"
        className="bg-brass text-background min-h-tap fixed top-2 left-2 z-50 inline-flex -translate-y-20 items-center rounded-md px-4 text-sm font-medium focus:translate-y-0"
      >
        Saltar al contenido
      </a>

      {/* La barra no existe hasta que se baja: arriba del todo son la marca y
          tres enlaces flotando sobre la sala, y el velo con su línea aparecen al
          primer scroll. Lo hace `.barra-portada` con `animation-timeline`, sin
          una línea de JavaScript; donde no lo haya, sale la barra opaca de
          siempre. Es de la sala en los dos temas (`.escenario-oscuro`): una
          franja clara encima de la noche partía el encabezado en dos. */}
      <header className="barra-portada escenario-oscuro sticky top-0 z-20 border-b border-transparent">
        {/* `flex-wrap`: con la letra del navegador al doble, la marca y el
            «Abrir» no caben en 390 y se salían por la derecha —493 px de
            documento—; envolviendo, el enlace baja a su fila y la página no
            se desplaza de lado. A tamaño normal no cambia nada: cabe. */}
        <div className={`${MARCO} flex flex-wrap items-center gap-x-4 gap-y-2 py-3`}>
          <span className="font-display text-text inline-flex items-center gap-2 text-lg tracking-tight">
            <span aria-hidden="true" className="bg-brass size-2 rounded-full" />
            Caos ordenado
          </span>
          {/* Todos **con alto de dedo**: la portada es donde llega quien no la
              conoce, casi siempre desde un teléfono, y no pasa por `ui/Screen`
              ni por `ui/Button`, que es donde se vigilan los 44 px.

              La navegación y el «Abrir», en el mismo grupo empujado a la
              derecha: en un teléfono la navegación no se enseña, y con el
              `ml-auto` solo en ella el «Abrir» se pegaba a la marca.

              **«Abrir» es texto y no botón.** Era un botón con borde que hacía
              lo mismo que «Empezar una canción», a un palmo: dos llamadas con la
              misma intención en la misma pantalla compiten entre sí, y la del
              encabezado es la que dice qué pasa al pulsarla. Se queda como el
              enlace de quien ya conoce la casa. */}
          <div className="ml-auto flex items-center gap-1">
            <nav
              aria-label="Secciones"
              className="text-text-muted hidden items-center gap-1 text-sm sm:flex"
            >
              <a
                href="#probar"
                className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
              >
                Afinador
              </a>
              <a
                href="#pantallas"
                className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
              >
                Pantallas
              </a>
              <a
                href="#preguntas"
                className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
              >
                Preguntas
              </a>
            </nav>
            <Link
              href="/componer"
              className="text-text hover:text-brass-bright min-h-tap inline-flex items-center px-3 text-sm font-medium transition-colors"
            >
              Abrir
            </Link>
          </div>
        </div>
      </header>

      {/* El contenido, en su marco.

          Es la única pantalla que no pasa por `AppShell`, que es quien pone el
          `<main>` y el salto en todas las demás, y se quedó sin los dos: de los
          doce destinos de la aplicación, la portada era el único sin región
          principal y sin manera de saltarse la cabecera con el teclado. Justo
          la primera que ve cualquiera. El `tabIndex` de -1 es lo que hace que el
          foco se mueva de verdad al saltar, igual que allí. */}
      <main id="contenido" tabIndex={-1} className="portada-contenedor">
        {/* El encabezado: la sala de píxel a sangre, y el titular escrito en su
          pared.

          Estuvo en una caja a la derecha del texto, y antes fue un vídeo. La caja
          la hacía una foto más de la página; a sangre es el sitio donde pasa todo,
          y el titular se lee como un cartel colgado en el local. Para que se lea,
          la sala es oscura en los dos temas —es de noche— y un velo oscurece la
          pared que queda detrás de las letras (`.hero-velo`). Sube por detrás de
          la barra, que flota encima, lo que ella mide (`--alto-barra`).

          **Titular, entradilla y dos botones, y nada más.** Debajo llevaba tres
          lemas con un punto de latón delante cada uno; puntos de adorno que no
          dicen ningún estado, y uno de los lemas repetía lo que la entradilla
          acaba de decir (adr/0143). */}
        <section className="hero-escena escenario-oscuro">
          <EscenaPortada />
          <div aria-hidden="true" className="hero-velo" />
          <div className={`${MARCO} hero-texto`}>
            {/* La columna del titular la mide la sala que tiene al lado, no una
                caja fija: el tamaño de la letra sale de su ancho (`.hero-titular`). */}
            <div className="hero-columna">
              <h1 className="font-display hero-titular entra tracking-[-0.02em] text-balance">
                {/* Dos frases, dos renglones como mínimo: con la columna ancha y la
                    letra en su mínimo, el equilibrado subía la «Y» al primero. */}
                <span className="block">Toca. Aprende.</span>{' '}
                <span className="block">Y que la canción siga.</span>
              </h1>
              <p className="text-text-muted hero-entradilla entra mt-6 max-w-[40ch] [animation-delay:120ms]">
                Toca o sube una grabación y sale escrita. Aprende la teoría jugando y pide ideas
                para acabar tu canción. Tu audio no sale de aquí.
              </p>

              {/* Con `estiloBoton`, como cualquier otro botón de la casa: escritos
                  a mano ya se separaban del de `ui/Button` —sin el filo de luz,
                  con otro peso de letra—. A todo el ancho por debajo de `sm`:
                  apilados con su ancho de texto, uno de 179 y otro de 192 píxeles
                  se leían como dos tamaños. En las pantallas grandes, un punto
                  más de alto y de letra, que el botón está en un cartel. */}
              <div className="entra mt-9 flex flex-wrap gap-3 [animation-delay:240ms]">
                <Link
                  href="/componer"
                  className={estiloBoton('primary', `w-full sm:w-auto ${BOTON_DE_CARTEL}`)}
                >
                  Empezar una canción
                </Link>
                <a
                  href="#probar"
                  className={estiloBoton('quiet', `w-full sm:w-auto ${BOTON_DE_CARTEL}`)}
                >
                  Probar el afinador
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Lo que pasa en tu equipo: el afinador para probarlo aquí mismo, y
          que en componer se graba. Eran dos apartados —uno con el afinador y otro
          de tres líneas sobre grabar— y los dos contaban lo mismo, que el sonido
          se queda en casa.

          `#probar` y no `#afinador`: ese id ya lo lleva el `Panel` del propio
          afinador, que vive dentro de esta sección. Dos elementos con el mismo id
          en el mismo documento es HTML inválido, y el salto del enlace acababa
          donde decidiera el navegador.

          Va sobre el hielo, y por eso arrastra la línea de arriba: el panel del
          afinador es casi blanco y sobre la franja blanca no se elevaría, y el
          encabezado de encima también es hielo. */}
        <section id="probar" className="border-border border-t">
          {/* El afinador a la derecha desde `xl`, y lo que lo explica a su lado.
              Debajo del texto, en 2560, era un panel de 768 píxeles pegado a la
              izquierda con dos tercios de la franja vacíos. */}
          <div
            className={`${MARCO} ${FRANJA} revelar grid grid-cols-[minmax(0,1fr)] gap-y-10 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-center xl:gap-x-(--hueco)`}
          >
            <div>
              <h2 className="font-display text-fluid-title tracking-tight">
                Un afinador de verdad, ahora
              </h2>
              <p className="text-text-muted text-fluid-body mt-4 max-w-[60ch] leading-relaxed">
                Es el mismo que hay dentro, no una demostración: dale permiso al micro y toca una
                cuerda. En componer, además, grabas lo que tocas y te escuchas al parar.
              </p>
            </div>

            <div className="w-full max-w-3xl xl:max-w-[56rem] xl:justify-self-end">
              <Tuner />
            </div>
          </div>
        </section>

        <section className="bg-surface">
          {/* La rueda en el centro de su mitad. Con `auto`, la columna medía lo que
              la rueda y se iba al borde derecho, lejos del texto que la explica. */}
          <div className={`${MARCO} ${FRANJA} revelar ${A_DOS} lg:items-center`}>
            <div>
              <h2 className="font-display text-fluid-title tracking-tight">
                La rueda gira sola hasta tu tonalidad
              </h2>
              <p className="text-text-muted text-fluid-body mt-4 max-w-[60ch] leading-relaxed">
                Toca notas sueltas y pone arriba tu tonalidad; rasgueando no, que escucha una nota
                cada vez. Lo cercano suena natural a continuación, y lo lejano es donde ir para que
                la canción se tuerza.
              </p>
            </div>

            <LandingWheel />
          </div>
        </section>

        {/* Va sobre el hielo porque las tarjetas son `.superficie`, que sobre la
          franja blanca se quedaría en su borde. */}
        <section id="pantallas">
          <div className={`${MARCO} ${FRANJA} revelar`}>
            {/* Sin contar: decía «tres pantallas» debajo de cuatro tarjetas, y
              después «cuatro» con cinco pantallas en la aplicación. Un titular
              que no lleva número no se queda viejo. */}
            <h2 className="font-display text-fluid-title tracking-tight">
              Cada cosa en su pantalla
            </h2>

            {/* **Cinco celdas para cinco pantallas, y las dos primeras más anchas**
              (adr/0237): componer y aprender son lo que se viene a hacer, y en
              cuatro columnas iguales pesaban lo que la cejilla. Seis columnas:
              dos de tres arriba y tres de dos abajo; en dos columnas, componer
              ocupa su fila y las otras cuatro van de dos en dos.

              **La tarjeta entera es el enlace.** Con el «Abrir X» debajo, la
              diana era una línea de texto al pie de una columna que parecía
              pulsable y no lo era; ahora lo es, y lo dice `.tarjeta-pulsable` al
              pasar por encima. La flecha acompaña. */}
            <ul className="mt-10 grid gap-(--hueco) sm:grid-cols-2 xl:grid-cols-6">
              {SCREENS.map((screen, indice) => (
                <li
                  key={screen.href}
                  className={`flex ${
                    indice === 0
                      ? 'sm:col-span-2 xl:col-span-3'
                      : indice === 1
                        ? 'xl:col-span-3'
                        : 'xl:col-span-2'
                  }`}
                >
                  <Link
                    href={screen.href}
                    className={`superficie tarjeta-pulsable group min-h-tap flex w-full flex-col gap-2 p-6 2xl:p-8 ${
                      indice === 0 ? 'filo-latón bg-surface-raised' : ''
                    }`}
                  >
                    <span className="font-display text-fluid-subtitle inline-flex items-center gap-2 tracking-tight">
                      {screen.name}
                      <span
                        aria-hidden="true"
                        className="text-brass-bright transition-transform group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </span>
                    <span className="text-text-muted text-fluid-body max-w-[52ch] leading-relaxed">
                      {screen.linea}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Las preguntas, con el titular encima y no a un lado: la columna de la
          izquierda solo cargaba con una palabra. Sin despedida debajo: el cierre
          «Coge la guitarra…» repetía el botón del encabezado, y dos llamadas
          iguales en una página se quitan la fuerza una a otra (adr/0143). */}
        <section id="preguntas" className="bg-surface">
          <div className={`${MARCO} ${FRANJA} revelar`}>
            <h2 className="font-display text-fluid-title tracking-tight">Preguntas</h2>
            <div className="mt-6 max-w-[68ch]">
              {QUESTIONS.map((item) => (
                <Disclosure
                  key={item.q}
                  summary={item.q}
                  tone="grande"
                  className="border-border border-b py-5"
                >
                  <p className="text-text-muted text-fluid-body mt-3 leading-relaxed">{item.a}</p>
                </Disclosure>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-border text-text-muted border-t">
        {/* Los del pie **también se pulsan con el dedo**. Eran renglones de
            veinte píxeles: en un teléfono, cinco destinos pegados y ninguno con
            alto de dedo es la manera de acabar entrando donde no querías. */}
        {/* **El texto, al canto del de las secciones.** Cada enlace lleva doce
            píxeles de relleno para su diana, y el nombre y la frase de la beta
            llevaban cuatro: al partirse la fila en un teléfono, cada renglón
            empezaba en un sitio distinto. Todos llevan el mismo relleno, y la fila
            se sale ese mismo relleno del marco para que la letra caiga en su
            borde. */}
        <div className={`${MARCO} py-6`}>
          <div className="-mx-3 flex flex-wrap items-center gap-x-1 gap-y-1">
            <span className="font-display text-text min-h-tap mr-1 inline-flex items-center px-3">
              Caos ordenado
            </span>
            <Link
              href="/aprender"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Aprender
            </Link>
            <Link
              href="/profesor"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Profesor
            </Link>
            <Link
              href="/componer"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Componer
            </Link>
            <Link
              href="/afinar"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Herramientas
            </Link>
            <Link
              href="/planes"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Planes
            </Link>
            <Link
              href="/privacidad"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Privacidad
            </Link>
            <Link
              href="/aviso-legal"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Aviso legal
            </Link>
            <Link
              href="/condiciones"
              className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors"
            >
              Condiciones
            </Link>
            {/* Sin `TITULAR_CORREO` no se pinta: no hay a quién avisar. */}
            <AvisarDeUnFallo className="hover:text-text min-h-tap inline-flex items-center px-3 transition-colors" />
            {/* Que es una versión de prueba, aquí a cualquier ancho: en la barra
              de las pantallas de trabajo solo cabe a partir de 1280. Lo apaga
              `BETA=0` (`server/beta.ts`). */}
            <span className="ml-auto flex flex-wrap gap-x-4 px-3">
              {enBeta() && <span>Versión de prueba: puede fallar y cambiar.</span>}
              <span>Hecho para tocar de noche</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
