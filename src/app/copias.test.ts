import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Lo que la copia diaria de la base no puede perder sin que nadie lo note
 * (docs/adr/0185).
 *
 * La copia corre de noche, en GitHub, y su guion no lo ejecuta ningún test: lo que
 * se rompa ahí se descubre el día que hace falta restaurar. Aquí se vigila lo que
 * se puede leer en los ficheros y se separa sin avisar:
 *
 * - **La imagen de Postgres del flujo es la de `compose.yml`.** Dependabot sube la
 *   de `compose.yml` y no mira las de los flujos; si se separan, la copia vuelca
 *   con un `pg_dump` de otra versión que la base, y uno más viejo se niega.
 * - **El flujo sigue el estilo de `ci.yml`**: acciones fijadas por commit, permiso
 *   de solo leer el código y sin solapar dos copias.
 * - **Los esquemas que se copian son los que puede leer el rol de las copias.** Si
 *   uno se añade al guion y no al rol, `pg_dump` falla por permiso; al revés, el
 *   esquema nuevo no entra en la copia y nada avisa.
 */

const RAIZ = resolve(import.meta.dirname, '../..');
const leer = (ruta: string) => readFileSync(resolve(RAIZ, ruta), 'utf8');

const IMAGEN = /postgres:[0-9.]+-alpine[0-9.]+@sha256:[0-9a-f]{64}/g;

describe('la copia diaria de la base', () => {
  const flujo = leer('.github/workflows/copia.yml');

  it('vuelca y restaura con la imagen de Postgres de compose.yml', () => {
    const deCompose = leer('compose.yml').match(IMAGEN) ?? [];
    expect(deCompose).toHaveLength(1);

    const delFlujo = flujo.match(IMAGEN) ?? [];
    // La del Postgres de comprobar y la que corre `pg_dump`.
    expect(delFlujo).toHaveLength(2);
    expect(new Set(delFlujo)).toEqual(new Set(deCompose));
    // Y la de los tests con base de la integración continua, que prueban la misma.
    expect(new Set(leer('.github/workflows/ci.yml').match(IMAGEN))).toEqual(new Set(deCompose));
  });

  it('fija cada acción por su commit, con la versión al lado', () => {
    const usos = [...flujo.matchAll(/^\s*-?\s*uses:\s*(\S+)(.*)$/gm)];
    expect(usos.length).toBeGreaterThan(0);
    for (const [, accion, resto] of usos) {
      expect(accion, accion).toMatch(/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/);
      expect(resto, accion).toMatch(/# v\d+/);
    }
  });

  it('solo lee el código y no deja correr dos copias a la vez', () => {
    expect(flujo).toMatch(/^permissions:\n {2}contents: read\n\n/m);
    // Ni un `write` en ninguna parte, tampoco dentro de un trabajo.
    expect(flujo).not.toMatch(/:\s*write\b/);
    expect(flujo).toMatch(/^concurrency:\n {2}group: \S+\n {2}cancel-in-progress: false$/m);
  });

  it('baja age por su versión y comprueba su huella antes de usarlo', () => {
    expect(flujo).toMatch(/AGE_VERSION: v\d+\.\d+\.\d+\n/);
    expect(flujo).toMatch(/AGE_SHA256: [0-9a-f]{64}\n/);
    expect(flujo).toContain('sha256sum --check --strict');
  });

  it('copia los mismos esquemas que el rol de las copias puede leer', () => {
    const delGuion = leer('scripts/copias-comun.sh').match(/^COPIAS_ESQUEMAS=\(([^)]*)\)$/m);
    const delRol = leer('scripts/rol-de-las-copias.mjs').match(/^const ESQUEMAS = \[([^\]]*)\];$/m);

    expect(delGuion?.[1]?.split(/\s+/)).toEqual(
      delRol?.[1]?.split(',').map((e) => e.trim().replaceAll("'", '')),
    );
  });
});
