'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  useEffect,
  useId,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { AccountMenu } from '@features/account';
import { MicButton } from '@features/workspace';
import { useHayPasoQueEscucha } from '@state/micro-de-la-unidad';
import { useSessionStore } from '@state/session-store';
import { pararSiNoHayRed, useParadoSinRed } from '@state/sin-red';
import { Aviso } from '@ui/Aviso';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';
import {
  IconoAfinar,
  IconoCamino,
  IconoComponer,
  IconoMenu,
  IconoProfesor,
  IconoTocar,
} from '@ui/icons';
import { Mascota } from '@ui/Mascota';

/**
 * Las pantallas, cada una en su dirección.
 *
 * Cuatro en esta barra desde que aprender se desglosó: el camino, el profesor,
 * componer y afinar. Los planes no están, y no es un olvido: se llega a ellos desde
 * el menú de la cuenta y desde cada candado, que es donde se piensa en pagar, y no
 * es una pantalla en la que se trabaje.
 *
 * Las que tienen partes dentro —`/aprender/una-unidad`, `/aprender/repaso`,
 * `/planes/pro`— también son direcciones propias, así que el botón de atrás del
 * navegador siempre significa lo que parece.
 *
 * **Cada pantalla de la barra se precarga cuando se va a pulsar**
 * (`EnlaceDePantalla`).
 */
const SCREENS: ReadonlyArray<{
  href: string;
  name: string;
  Icono: () => React.ReactElement;
  summary: string;
}> = [
  {
    href: '/aprender',
    name: 'Aprender',
    Icono: IconoCamino,
    summary: 'El camino: diez cursos, y empiezas por donde quieras.',
  },
  {
    href: '/profesor',
    name: 'Profesor',
    Icono: IconoProfesor,
    summary: 'Pregunta teoría y te la explica con tus acordes.',
  },
  {
    href: '/componer',
    name: 'Componer',
    Icono: IconoComponer,
    summary: 'Tonalidad, acordes, la canción por bloques y grabar lo que tocas.',
  },
  {
    href: '/tocar',
    name: 'Tocar',
    Icono: IconoTocar,
    summary: 'Una canción con su tablatura pasando a la vez que el vídeo.',
  },
  {
    href: '/afinar',
    name: 'Herramientas',
    Icono: IconoAfinar,
    summary: 'Afinador, metrónomo y cejilla.',
  },
];

/**
 * Si en esta pantalla se escucha la guitarra: componer, afinar y los pasos de una
 * lección que se tocan o se cantan.
 *
 * **El micro solo sale donde sirve**
 * ([adr/0147](../../docs/adr/0147-el-tema-sigue-al-sistema-y-la-barra-se-queda-con-lo-suyo.md)).
 * En privacidad, en los planes o en el profesor era un botón que encendía algo
 * que nadie iba a usar, y la esquina más cara de la pantalla. Los pasos de oído
 * no están: suenan, pero no abren el micro —se contestan pulsando—, y un botón que
 * no cambia nada de lo que pasa en la pantalla es lo que se quita.
 *
 * **En una lección, solo en el paso que escucha**: lo dice el paso al pintarse
 * (`pasoQueEscucha`, de `state/micro-de-la-unidad.ts`), porque una unidad de tocar
 * empieza ordenando notas y una de teoría puede acabar cantando
 * ([adr/0161](../../docs/adr/0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md)).
 * La dirección sigue mirándose para que un paso que se va no lo deje encendido en
 * la pantalla que llega.
 */
function seEscuchaAqui(pathname: string, pasoQueEscucha: boolean): boolean {
  if (pathname === '/componer' || pathname === '/afinar') {
    return true;
  }
  return pasoQueEscucha && /^\/aprender\/[^/]+$/.test(pathname);
}

/**
 * El marco: una barra arriba, la navegación abajo en el móvil.
 *
 * **Una barra, no dos.** Componer llegó a tener tres franjas fijas apiladas antes
 * de que empezara la pantalla —la de escuchar, la de grabarse con la cámara y su
 * propio encabezado— y en un portátil eso son ciento setenta píxeles gastados en
 * decir que no está pasando nada. La de la cámara se fue con la cámara
 * ([adr/0023](../../docs/adr/0023-grabar-solo-el-sonido.md)) y la de escuchar es
 * ahora un botón, no una fila.
 *
 * La marca va **a la izquierda**, que es donde se busca el nombre de algo y donde
 * lleva estando desde que hay páginas. Estuvo a la derecha, pegada a la
 * navegación, y allí parecía una pestaña más.
 *
 * Abajo en el móvil porque es donde llega el pulgar, y porque es lo que hace que
 * esto se sienta una aplicación y no una web con un menú. En pantalla grande sube
 * a la cabecera: allí abajo estorbaría y hay sitio de sobra.
 *
 * Lo que suena es de esta pestaña, no de la aplicación entera.
 *
 * **Lo monta una vez el layout de `(marco)`, no cada página.** Montado en cada
 * `page.tsx`, navegar lo desmontaba entero, y con él el botón del micro: el micro
 * se cerraba con la barra diciendo que seguía escuchando. Ahora la barra, el
 * micro abierto y lo cargado del espacio de trabajo pasan de una pantalla a otra.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const actions = useSessionStore((state) => state.actions);
  const pathname = usePathname();
  /*
    **Abierto, se queda donde vayas.** El micro es uno y sobrevive a navegar
    (adr/0079): si se escondiera al salir de componer con él abierto, seguiría
    escuchando sin un botón con el que cerrarlo.
  */
  const abierto = useSessionStore(
    (state) => state.listening === 'listening' || state.listening === 'requesting',
  );
  const pasoQueEscucha = useHayPasoQueEscucha();
  const conMicro = abierto || seEscuchaAqui(pathname, pasoQueEscucha);
  /**
   * **En componer, las pantallas van en un menú** (adr/0202): la hoja pide la
   * pantalla entera, y cuatro enlaces arriba y una barra abajo son dos franjas
   * que no escriben la canción. El botón abre la misma lista, con su línea de
   * qué es cada una, y la barra de abajo deja su sitio al transporte.
   */
  /**
   * **Y dentro de una lección, también** (adr/0236): una unidad, el repaso, la
   * práctica y el simulacro piden una cosa por pantalla, y en un teléfono la
   * barra de abajo se llevaba 65 px debajo del botón de comprobar. Se sale con
   * la equis de la lección o por el menú.
   */
  const enMenu = pathname === '/componer' || /^\/aprender\/[^/]+$/.test(pathname);
  const idPantallas = useId();
  /**
   * **Sin red, un enlace no te saca de la aplicación.** Las pantallas se generan
   * en cada petición, así que ir a otra pide al servidor; sin él, Next cae a una
   * navegación entera y el navegador enseña su página de error, con lo que
   * hubiera en pantalla perdido —una toma a medias, una pregunta escrita—.
   * Medido con el servidor de producción y la red cortada: pasaba con las cinco
   * pantallas, con la portada y con una unidad del camino. Se para el clic y se
   * dice aquí, que es donde sigue estando lo tuyo.
   *
   * **Se mira en el marco y al bajar el clic**, no enlace a enlace: los enlaces
   * los escribe cada pantalla, y uno nuevo se olvidaría. Al bajar (`capture`)
   * porque el `Link` de Next navega en su propio `onClick` salvo que alguien lo
   * haya parado antes. Lo que navega por código pregunta por su cuenta
   * (`screens/use-ir-a.ts`), y los dos acaban en el mismo aviso
   * (`state/sin-red.ts`).
   */
  const sinRed = useParadoSinRed();
  const pararSinRed = (evento: MouseEvent<HTMLElement>) => {
    const enlace = (evento.target as Element).closest('a[href]');
    if (!(enlace instanceof HTMLAnchorElement) || !cambiaDePantalla(enlace)) {
      return;
    }
    if (!pararSiNoHayRed()) {
      return;
    }
    evento.preventDefault();
    // Lo abierto con velo —el menú de componer— taparía el aviso.
    const abierto = enlace.closest('[popover]');
    if (abierto instanceof HTMLElement && typeof abierto.hidePopover === 'function') {
      abierto.hidePopover();
    }
  };

  // La configuración guardada se recupera después de pintar: leerla durante el
  // render daría un HTML distinto en servidor y en cliente. Una vez por carga, y
  // no al cambiar de pantalla: el marco ya no se vuelve a montar.
  useEffect(() => {
    actions.loadWorkspace();
  }, [actions]);

  return (
    // `relative` no es decoración: es lo que impide que la página crezca por
    // debajo de la pantalla.
    //
    // Las etiquetas `sr-only` de Tailwind son `position: absolute`, y un
    // absoluto sin ancestro posicionado se ancla al **documento**. Las de la
    // lista de acordes viven dentro de un contenedor con scroll, así que su
    // posición estática está muy por debajo de lo que se ve: se escapaban del
    // `overflow-hidden` y estiraban el documento casi mil píxeles. La aplicación
    // se iba hacia arriba y debajo quedaba una franja negra vacía.
    //
    // Con esto, cualquier absoluto de dentro se ancla aquí, y aquí se recorta.
    // Vale para los que hay y para los que se escriban.
    //
    // Y se recorta con `overflow-clip`, **no con `overflow-hidden`**, que son
    // dos cosas distintas y la diferencia se paga cara. `hidden` esconde la
    // barra de desplazamiento pero la caja **sigue siendo desplazable por
    // código**: cualquier `scrollIntoView` de dentro —el que trae a la vista el
    // acorde que acabas de poner, por ejemplo— sube el marco entero y no lo baja
    // nadie. Medido en una ventana de 700×600 con una canción escrita: la sala
    // se iba 183 px, la cabecera y la barra de pantallas desaparecían por arriba
    // y debajo quedaba una franja negra. `clip` no es un contenedor de
    // desplazamiento, así que no hay nada que subir.
    <div
      onClickCapture={pararSinRed}
      className="fondo-sala relative flex h-dvh flex-col overflow-clip pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
    >
      {/* Lo primero que se tabula, y no se ve hasta que hace falta.

          Antes de esto, llegar al contenido con el teclado costaba ocho paradas
          —el micro, la portada, las cuatro pantallas, el tema y la cuenta—, y se
          repetían en cada página. Hoy son menos (adr/0147), y siguen siendo
          demasiadas para pasar por ellas en cada pantalla. El destino es `<main>`, que lleva `tabIndex`
          de -1 porque sin eso el foco no se mueve de verdad: salta el scroll y
          la siguiente pulsación sigue en la cabecera.

          Se aparta subiéndolo y no con `sr-only`: el `not-sr-only` que lo trae
          de vuelta al enfocarlo pone `padding: 0`, se comía el relleno y dejaba
          un rótulo de 20 px de alto. Aquí el alto es el de todo lo demás, y lo
          que lo esconde es el `overflow-hidden` del marco. */}
      <a
        href="#contenido"
        className="bg-brass text-background min-h-tap absolute top-2 left-2 z-50 inline-flex -translate-y-20 items-center rounded-md px-4 text-sm font-medium focus:translate-y-0"
      >
        Saltar al contenido
      </a>

      {/* La barra deja ver la sala por detrás, con el velo justo para leer: un
          rectángulo opaco encima de la luz de la bombilla la cortaba en recto. */}
      {/* `@container`: el nombre de la marca se calla por **el ancho de la barra
          medido en rem**, no por el de la ventana. Una consulta de ventana mide
          en los rem de partida del navegador, y con la letra al 200 % la barra
          seguía creyendo que cabía: a 390 px el micro y el tema se salían por la
          derecha. Medida en la caja, la marca se calla cuando de verdad no cabe. */}
      {/* **Y envuelve antes que recortar.** El marco recorta y no desplaza, así
          que lo que no cabía en la barra dejaba de existir: con la letra del
          navegador al doble, a 1280 el micro, su mando y el tema se salían por
          la derecha. Con `flex-wrap`, lo que no cabe baja a una segunda fila y
          sigue pudiéndose pulsar. A tamaño normal no envuelve nada: la barra
          está medida para caber, y es lo que cuentan los números de abajo. */}
      <header className="border-border bg-surface/80 group/barra barra-arriba:px-4 barra-arriba:max-lg:gap-2 @container flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 backdrop-blur-md sm:gap-3">
        {/* **La marca lleva al profesor delante**, a 32 px —un píxel de pantalla
            por cada uno del dibujo—: es lo que une cada pantalla con la sala de la
            portada, y la válvula es más reconocible de reojo que dos palabras. El
            nombre lo dice el texto, así que el muñeco va decorativo.

            **Y el nombre se calla donde no cabe**, que son dos tramos: por debajo
            de 360 —21 rem de barra sin su relleno, medidos en ella y no en la
            ventana, para que la letra grande también cuente—, con los tres
            botones redondos al lado, y entre 768 y 1023, donde
            sube la navegación entera. En los dos, con la cuenta configurada, la
            barra pedía 44 px más de los que había y se llevaba el botón de la
            cuenta por la derecha —el marco recorta y no desplaza—. Ahí queda el
            muñeco solo, y el nombre sigue siendo el del enlace para quien no ve.

            **Y un tercero, mientras el micro está abierto**: la pastilla de la
            lectura pide hasta 222 px —«pidiendo permiso»—, y con ella y el
            nombre la barra no cabe por debajo de 67 rem, que a 1024 son 66 px de
            más. Medido a 390 durante una toma, la pastilla se metía 21 px debajo
            del botón del tema, y con el de la cuenta, 44. Lo dice la propia
            pastilla, que lleva `data-lectura`: la barra pregunta si la tiene
            dentro, y no hay un segundo sitio que sepa cuándo se enseña.

            **Por debajo de 20,75 rem se va también el muñeco**, solo mientras hay
            pastilla. Desde que el micro lleva al lado su mando de elegir cuál
            (`ElegirMicro`), la barra pide 44 px más, y a 320 no los hay: el
            muñeco, el micro con su mando, la pastilla más corta, el tema y la
            cuenta suman 330 para 296. Se quita el enlace entero, no se esconde:
            un enlace invisible que recibe el foco es peor que ninguno. Mientras
            se toca no se va a la portada.

            Sin pastilla, el nombre se calla ya por debajo de 22,5 rem y no de
            21: con el mando, a 375 px la barra se pasaba por tres.

            **Y a 390 se aprieta en vez de callarse.** Es el ancho de teléfono
            más común, y con la cuenta configurada la barra se pasaba: 167 de
            marca + 4 de margen + 8 de hueco + 200 de los cuatro botones redondos
            con sus huecos = 379 para 366 de caja. Sin base de datos el botón
            de la cuenta no se pinta y no se ve; se cuenta igual. Por debajo de
            `sm` la marca va sin margen, con 6 entre el muñeco y el nombre y la
            letra a 14 px —158—, y los huecos de la derecha a 6: 158 + 8 + 194 =
            360, y quedan seis. De ahí los 22,5 rem: es lo que necesita esa
            cuenta, y por debajo se calla el nombre.

            **Callado, el muñeco solo sigue midiendo 44 de ancho** (`min-w-tap`):
            el enlace era su dibujo, 32 px, y en componer y en las pantallas de
            lectura de un teléfono es lo único que queda de él. Con el nombre a la
            vista no cambia nada, que ya pasa de 44. */}
        <Link
          href="/"
          className="group text-text hover:text-brass-bright min-h-tap min-w-tap barra-arriba:max-lg:mr-0 inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap transition-colors sm:mr-1 sm:gap-2 @max-[20.75rem]:group-has-data-lectura/barra:hidden"
          title="Volver a la portada"
        >
          <Mascota decorativa className="size-8 shrink-0 filter-none" />
          <span className="titular barra-arriba:max-lg:sr-only text-sm sm:text-base @max-[67rem]:group-has-data-lectura/barra:sr-only @max-[22.5rem]:sr-only">
            Caos ordenado
          </span>
        </Link>

        {/* Desde 768 y no desde 640, que es donde estaba y no cabía.

            Entre los dos, la barra de arriba salía entera —marca, cuatro
            pantallas con su rótulo y los tres botones redondos— y pedía unos
            setecientos cincuenta píxeles. Lo que sobraba se iba por la derecha,
            y como el marco de la aplicación recorta y no desplaza, **el botón de
            la cuenta dejaba de existir**: en todo el tramo de 640 a 750 no había
            manera de abrir tu cuenta ni de cerrar la sesión. Cae ahí una tableta
            en vertical o media pantalla de un portátil, y también un 1280 con el
            zoom al 200%, que en píxeles CSS son 640.

            No hacía falta inventar nada: la barra de abajo ya es la navegación
            de lo estrecho. Solo estaba cediéndole el sitio demasiado pronto.

            **Y hasta 1023 cada pantalla se aprieta un poco** —relleno de 8 px y
            no de 12, y 6 entre el icono y el nombre—: con el mando del micro, a
            768 la barra pedía 49 px más de los que había y la pastilla de la
            lectura se metía debajo del tema. Son 40 px entre las cuatro, y los
            huecos de la barra a 8 ponen el resto. */}
        <nav
          aria-label="Pantallas"
          className={enMenu ? 'flex items-center' : 'barra-arriba:flex hidden items-center gap-1'}
        >
          {enMenu ? (
            <>
              <button
                type="button"
                popoverTarget={idPantallas}
                aria-label="Ir a otra pantalla"
                title="Ir a otra pantalla"
                className="border-border bg-surface-raised text-text canto min-h-tap min-w-tap hover:text-brass-bright inline-flex cursor-pointer items-center justify-center rounded-md border transition-colors active:translate-y-[2px]"
              >
                <IconoMenu />
              </button>
              <div
                id={idPantallas}
                popover="auto"
                // Lleva velo y parece modal: si el tabulador se sale, se cierra.
                onBlur={cerrarAlSalirElFoco}
                className="superficie-alta text-text backdrop:bg-night/50 m-auto w-[min(24rem,calc(100vw-2rem))] p-2"
              >
                <ul className="flex flex-col gap-1">
                  {SCREENS.map((screen) => (
                    <li key={screen.href}>
                      <EnlaceDePantalla
                        href={screen.href}
                        aria-current={isHere(pathname, screen.href) ? 'page' : undefined}
                        aria-label={screen.name}
                        className={`min-h-tap flex items-start gap-3 rounded-md px-3 py-2 transition-colors duration-150 ${
                          isHere(pathname, screen.href)
                            ? 'bg-surface text-brass-bright'
                            : 'text-text hover:bg-surface'
                        }`}
                      >
                        <span className="mt-0.5">
                          <screen.Icono />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="font-semibold">{screen.name}</span>
                          <span className="text-text-muted">{screen.summary}</span>
                        </span>
                      </EnlaceDePantalla>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            SCREENS.map((screen) => (
              <EnlaceDePantalla
                key={screen.href}
                href={screen.href}
                aria-current={isHere(pathname, screen.href) ? 'page' : undefined}
                title={screen.summary}
                // La pantalla en la que estás lleva su piloto encendido, como una
                // pastilla marcada: el mismo «esto es lo que hay ahora» en toda la
                // aplicación, y no un fondo de latón que se confundía con un botón.
                className={`min-h-tap barra-arriba:max-lg:gap-1.5 barra-arriba:max-lg:px-2 inline-flex items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors duration-150 ${
                  isHere(pathname, screen.href)
                    ? 'bg-surface-raised text-brass-bright piloto'
                    : 'text-text-muted hover:bg-surface-raised hover:text-text'
                }`}
              >
                <screen.Icono />
                {screen.name}
              </EnlaceDePantalla>
            ))
          )}
        </nav>

        {/* Reconocer acordes solo donde sirve: en componer. Y anunciar la nota
            donde nadie más lo hace: el afinador ya la dice con su consejo.

            **El tema ya no está aquí**: va dentro del desplegable de la cuenta,
            o es la esquina entera si esta copia no tiene cuentas (adr/0147). La
            barra tiene 44 px más de los que cuentan los números de arriba, que
            se quedan como estaban: medidos con el tema dentro, ahora sobran.

            Entre 768 y 1023 los huecos de aquí bajan a 8 px: con las cuatro
            pantallas arriba y la cuenta configurada, a 768 un acorde de seis
            letras pisaba el botón de al lado por un píxel. */}
        <div className="barra-arriba:max-lg:gap-2 ml-auto flex min-w-0 items-center gap-1.5 sm:gap-3">
          {conMicro && (
            <MicButton chords={pathname === '/componer'} anuncia={pathname !== '/afinar'} />
          )}
          <AccountMenu />
        </div>
      </header>

      {/* Se va solo al volver la red: ya no es verdad. */}
      <Aviso
        mensaje={
          sinRed
            ? 'Sin red no se puede abrir otra pantalla. Lo que tienes en esta sigue aquí.'
            : null
        }
        className="border-border bg-surface shrink-0 border-b px-4 py-2 text-center"
      />

      {/* **Por debajo de 500 px de alto, el contenido se deja desplazar.** Cada
          pantalla reparte su alto por dentro y aquí no hace falta, salvo en una
          ventana tan baja que lo que flota no cabe: el panel de la tonalidad
          tiene suelo (`ui/Disclosure`) y a 320×256 —un 1280×1024 al 400 %— pasa
          del borde. Recortado, la rueda estaba abierta y no se podía alcanzar;
          desplazable, se baja hasta ella. Por encima de 500 sigue recortando,
          que es lo que hace que cada pantalla mida lo que mide la ventana. */}
      <main
        id="contenido"
        tabIndex={-1}
        className="ventana-baja:overflow-y-auto min-h-0 grow overflow-hidden"
      >
        {children}
      </main>

      {/* La misma navegación, abajo y con icono, solo en pantalla estrecha. Va en un
          `nav` distinto con su propio nombre para que un lector de pantalla no
          anuncie dos veces la misma lista. */}
      {/* **Se pliega a solo iconos en dos casos**, y en los dos el rótulo se
          sigue leyendo para quien no ve (`sr-only`):

          - **Una ventana de menos de 500 px de alto**, que es un teléfono
            tumbado o un zoom grande. La barra medía 65 px de los 256 que quedan a
            320×256, y con el rótulo debajo de cada icono era la cuarta parte de
            la pantalla diciendo dónde ir. Plegada mide lo de un dedo, 44.
          - **La barra con menos de 16 rem de ancho**, que solo pasa con la letra
            grande: al 200 %, a 390 px, los cuatro rótulos no cabían y «Afinar»
            se salía por la derecha. Se mide en la barra (`@container`) y no en
            la ventana por lo mismo que la marca de arriba: la consulta de ventana
            no se entera de la letra. */}
      {!enMenu && (
        <nav
          aria-label="Pantallas, abajo"
          className="border-border bg-surface/90 barra-arriba:hidden @container flex shrink-0 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        >
          {SCREENS.map((screen) => (
            <EnlaceDePantalla
              key={screen.href}
              href={screen.href}
              aria-current={isHere(pathname, screen.href) ? 'page' : undefined}
              className={`min-h-tap ventana-baja:py-0 flex grow basis-auto flex-col items-center justify-center gap-1 py-2 text-xs font-medium transition-colors duration-150 ${
                isHere(pathname, screen.href) ? 'text-brass-bright piloto' : 'text-text-muted'
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex min-h-7 items-center rounded-md px-4 transition-colors duration-150 @max-[16rem]:px-2 ${
                  isHere(pathname, screen.href) ? 'bg-surface-raised' : ''
                }`}
              >
                <screen.Icono />
              </span>
              <span className="ventana-baja:sr-only @max-[16rem]:sr-only">{screen.name}</span>
            </EnlaceDePantalla>
          ))}
        </nav>
      )}
    </div>
  );
}

/**
 * Un enlace de la barra que **precarga su pantalla al ir a pulsarlo**: al pasar
 * el puntero, al tocarlo o al llegarle el foco.
 *
 * Las pantallas se generan en cada petición (`force-dynamic`), y una ruta
 * dinámica Next no la precarga sola: cada clic en la barra eran dos idas y
 * vueltas al servidor con la pantalla de antes quieta y sin decir nada. Con la
 * precarga entera, medido con el servidor de producción, el clic cambia de
 * pantalla en unos 110 ms y sin ninguna petición nueva. **Y no hace una consulta
 * por enlace**: lo que se pide es solo lo que cambia —la página—, y el layout de
 * `(marco)`, que es quien lee la cuenta, ya está puesto y no se vuelve a pintar.
 *
 * **Al ir a pulsar y no al verse**, que es lo que Next haría con `prefetch` a
 * secas: la barra está siempre a la vista, y precargar las cuatro al entrar
 * descargaba en cada pantalla el código de las otras tres —85 KB más, el lienzo
 * de componer en el afinador—. **Y no con un `loading.tsx`**, que precarga hasta
 * su espera sin el código de la página: dentro de ella, el `notFound()` de una
 * unidad o un plan inventados contestaba 200 en vez de 404
 * ([adr/0120](../../docs/adr/0120-la-primera-visita-no-se-mueve-y-cada-pantalla-trae-lo-suyo.md)).
 */
function EnlaceDePantalla(props: ComponentProps<typeof Link>) {
  const [aPunto, setAPunto] = useState(false);
  const precargar = () => setAPunto(true);
  return (
    <Link
      {...props}
      prefetch={aPunto}
      onPointerEnter={precargar}
      onTouchStart={precargar}
      onFocus={precargar}
    />
  );
}

/**
 * Si estamos en esa pantalla o en algo de dentro.
 *
 * Comparar la dirección entera dejaría «Aprender» apagado mientras se hace una
 * unidad, que es justo cuando más falta hace saber dónde estás.
 */
function isHere(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Si pulsar ese enlace cambia la pantalla de esta pestaña pidiéndosela al
 * servidor. No lo hacen: el que salta dentro de la página (`#contenido`), el que
 * descarga —una copia de la canción es un `blob:` y no necesita red—, el que abre
 * otra pestaña y el que va a otro sitio, que sin red falla allí y no aquí.
 */
function cambiaDePantalla(enlace: HTMLAnchorElement): boolean {
  if (enlace.hasAttribute('download') || (enlace.target !== '' && enlace.target !== '_self')) {
    return false;
  }
  if (enlace.origin !== window.location.origin) {
    return false;
  }
  const mismaPagina =
    enlace.pathname === window.location.pathname && enlace.search === window.location.search;
  return !(mismaPagina && enlace.hash !== '');
}
