'use client';

/**
 * El tema: el del sistema mientras no elijas, y el tuyo desde que eliges
 * ([adr/0147](../../docs/adr/0147-el-tema-sigue-al-sistema-y-la-barra-se-queda-con-lo-suyo.md)).
 *
 * Vive en `state/` y no dentro de un componente porque lo tocan dos sitios que no
 * se conocen: el conmutador del desplegable de la cuenta y el guion que se
 * ejecuta antes de pintar. Y en `localStorage` y no en una cookie porque el guion
 * lo lee de forma síncrona en el `<head>`, antes del primer fotograma; con una
 * cookie habría que renderizar el HTML por tema y esta aplicación se sirve igual
 * para todos.
 *
 * **Tres estados guardados y dos que se ven.** Sin nada guardado manda
 * `prefers-color-scheme`, y mientras la página está abierta se sigue al sistema
 * si cambia —el portátil que pasa a claro al amanecer—. Elegir a mano guarda
 * «claro» u «oscuro», los dos: el oscuro ya no es la ausencia de preferencia,
 * porque la ausencia ahora es «lo que diga el sistema», y quien eligió oscuro
 * con el sistema en claro tiene que seguir en oscuro al volver.
 */

export type Tema = 'claro' | 'oscuro';

export const CLAVE_TEMA = 'caos-ordenado:tema';

/** Lo que se pregunta al sistema: claro sí o no. Lo demás —sin preferencia— es oscuro. */
const CONSULTA_CLARO = '(prefers-color-scheme: light)';

/**
 * El guion que se mete en el `<head>` y corre antes de pintar.
 *
 * Sin él hay **destello**: el HTML llega en oscuro, el navegador lo pinta, y al
 * arrancar React se cambia a claro. Para quien tiene el sistema en claro, o eligió
 * claro, eso es una pantalla negra de un cuarto de segundo en cada carga.
 *
 * **Pone siempre el atributo**, también en oscuro: así `color-scheme` lo lleva el
 * bloque del tema puesto y no el de partida. Y **se queda escuchando al sistema**
 * mientras no haya nada guardado: vive aquí y no en el conmutador porque el
 * conmutador está dentro de un desplegable que casi siempre está cerrado.
 *
 * Va como cadena y no como módulo porque tiene que ejecutarse antes de que cargue
 * ningún JavaScript. Sin `matchMedia` —un navegador muy viejo— sale el oscuro,
 * que es el de partida de `globals.css`.
 */
export const GUION_TEMA = `(function(){var d=document.documentElement,m=null;function g(){try{var t=localStorage.getItem('${CLAVE_TEMA}');return t==='claro'||t==='oscuro'?t:null}catch(e){return null}}try{m=matchMedia('${CONSULTA_CLARO}')}catch(e){}function s(){return m&&m.matches?'claro':'oscuro'}d.setAttribute('data-tema',g()||s());if(m&&m.addEventListener){m.addEventListener('change',function(){if(!g()){d.setAttribute('data-tema',s())}})}})()`;

let oyentes = new Set<() => void>();

function consultaDelSistema(): MediaQueryList | null {
  return typeof matchMedia === 'function' ? matchMedia(CONSULTA_CLARO) : null;
}

/** Lo que eligió quien usa este navegador, o nada si no eligió. */
export function temaGuardado(): Tema | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const guardado = localStorage.getItem(CLAVE_TEMA);
    return guardado === 'claro' || guardado === 'oscuro' ? guardado : null;
  } catch {
    return null;
  }
}

/** El que pide el sistema. Sin forma de preguntarlo, el oscuro de partida. */
export function temaDelSistema(): Tema {
  return consultaDelSistema()?.matches === true ? 'claro' : 'oscuro';
}

/** El que hay puesto: lo elegido y, si no, lo del sistema. */
export function temaElegido(): Tema {
  return temaGuardado() ?? temaDelSistema();
}

/**
 * En el servidor no hay ni preferencia ni sistema que leer: se pinta el de
 * partida, y el guion del `<head>` lo corrige antes del primer fotograma.
 */
export function temaEnServidor(): Tema {
  return 'oscuro';
}

/**
 * Avisa cuando cambia el tema puesto: al elegir, y cuando el sistema cambia y no
 * hay nada elegido. El atributo del documento ya lo cambia el guion; esto es
 * para que el conmutador diga lo que hay.
 */
export function suscribirseAlTema(oyente: () => void): () => void {
  oyentes.add(oyente);
  const sistema = consultaDelSistema();
  sistema?.addEventListener('change', oyente);
  return () => {
    oyentes = new Set([...oyentes].filter((otro) => otro !== oyente));
    sistema?.removeEventListener('change', oyente);
  };
}

export function elegirTema(tema: Tema): void {
  try {
    // Se guarda también el oscuro: sin nada guardado manda el sistema, y quien
    // pidió oscuro con el sistema en claro tiene que seguir en oscuro mañana.
    localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Sin permiso para guardar se cambia igual, solo que no se recuerda.
  }

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-tema', tema);
  }

  for (const oyente of oyentes) {
    oyente();
  }
}
