// Las reglas de capas de ARCHITECTURE.md no se comprueban leyendo
// `eslint.config.mjs`: se comprueban pasándole a ESLint un fichero que las
// rompe y viendo que protesta. La diferencia importa. La guarda de «un feature
// no importa de otro» estuvo abierta mucho tiempo porque el patrón pedía dos
// tramos (`@features/*/*`) y el índice de un feature solo tiene uno, y ningún
// test miraba si la regla llegaba a dispararse.
//
// Queda fuera la regla 4 —el audio no sale del dispositivo—, que no es un
// import y por eso el mapa dice que es la única sin vigilar.
import { describe, expect, it, beforeAll } from 'vitest';
import { ESLint } from 'eslint';

let eslint: ESLint;

/**
 * Arrancar ESLint y **gastar el primer análisis aquí**, no en el primer test.
 *
 * Cargar la configuración de este proyecto —con la de Next dentro— y analizar el
 * primer fichero cuesta cerca de segundo y medio en una máquina libre. Con las
 * ciento ochenta y tantas hojas de tests corriendo a la vez puede costar bastante
 * más, y eso se llevó por delante al primer test con el plazo de cinco segundos
 * que traen todos por defecto: un test que falla según lo ocupado que esté el
 * equipo no vigila nada, solo hace ruido.
 *
 * Puesto aquí, con su plazo escrito, lo que se alarga es el arranque y los seis
 * tests miden lo suyo, que son unas decenas de milisegundos cada uno.
 *
 * **El fichero del calentamiento importa, por su nombre, lo que importan los
 * tests.** Lo caro no es arrancar ESLint: es `import/no-cycle`, que la primera
 * vez que ve un import recorre todo el grafo que cuelga de él —`@state/workspace`
 * arrastra media aplicación— y lo guarda para los siguientes. Calentar con un
 * fichero sin imports dejaba ese recorrido al primer test: siete segundos con la
 * suite al lado, y «regla 1» se cayó por tiempo en dos de tres pasadas. Y por su
 * nombre, no con `import '…'`: un import sin nombres no llena esa caché. Desde
 * `app/`, que puede importar de todas las capas y no da avisos que despistar.
 * `@features/recorder` no está porque no existe: los tests lo usan por el nombre.
 */
beforeAll(async () => {
  eslint = new ESLint();
  await eslint.lintText(
    [
      "import { pitchClassFromName } from '@core/music';",
      "import { workspace } from '@state/workspace';",
      "import { useAccount } from '@state/account';",
      "import { users } from '@server/db/schema';",
      "import { Aviso } from '@ui/Aviso';",
      'export const todo = [pitchClassFromName, workspace, useAccount, users, Aviso];',
      '',
    ].join('\n'),
    { filePath: 'src/app/calentar-eslint.ts' },
  );
}, 120_000);

/** Los avisos de capas que ESLint da a un fichero que no existe en el disco. */
async function capasDe(rutaFingida: string, codigo: string): Promise<readonly string[]> {
  const resultados = await eslint.lintText(`${codigo}\n`, { filePath: rutaFingida });
  return (resultados[0]?.messages ?? [])
    .filter((aviso) => aviso.ruleId === 'no-restricted-imports')
    .map((aviso) => aviso.message);
}

describe('las reglas de capas las vigila ESLint de verdad', () => {
  it('regla 1: core/ no importa de ninguna otra capa', async () => {
    const avisos = await capasDe(
      'src/core/music/prueba.ts',
      "import { workspace } from '@state/workspace';\nexport const x = workspace;",
    );
    expect(avisos.join(' ')).toContain('TypeScript puro');
  });

  it('regla 3: un feature no importa el índice de otro feature', async () => {
    const avisos = await capasDe(
      'src/features/arrange/prueba.ts',
      "import { Grabadora } from '@features/recorder';\nexport const x = Grabadora;",
    );
    expect(avisos.join(' ')).toContain('no importa de otro feature');
  });

  it('regla 3: tampoco un fichero suelto de otro feature', async () => {
    const avisos = await capasDe(
      'src/features/arrange/prueba.ts',
      "import { Grabadora } from '@features/recorder/Grabadora';\nexport const x = Grabadora;",
    );
    expect(avisos.join(' ')).toContain('no importa de otro feature');
  });

  it('regla 5: un componente no abre src/server/, ni por un fichero de dentro', async () => {
    const avisos = await capasDe(
      'src/ui/prueba.ts',
      "import { users } from '@server/db/schema';\nexport const x = users;",
    );
    expect(avisos.join(' ')).toContain('Solo app/ abre src/server/');
  });

  it('regla 5 al revés: el servidor no importa del navegador', async () => {
    const avisos = await capasDe(
      'src/server/prueba.ts',
      "import { Aviso } from '@ui/Aviso';\nexport const x = Aviso;",
    );
    expect(avisos.join(' ')).toContain('no importa del navegador');
  });

  it('adr/0157: @tauri-apps/api solo desde audio/, en cualquier otra capa protesta', async () => {
    const codigo = "import { invoke } from '@tauri-apps/api/core';\nexport const x = invoke;";
    for (const ruta of [
      'src/core/prueba.ts',
      'src/features/arrange/prueba.ts',
      'src/state/prueba.ts',
      'src/ui/prueba.ts',
      'src/server/prueba.ts',
      'src/app/prueba.ts',
      'src/media/prueba.ts',
    ]) {
      const avisos = await capasDe(ruta, codigo);
      expect(avisos.join(' '), ruta).toContain('solo se importa desde src/audio/');
    }
    expect(await capasDe('src/audio/prueba.ts', codigo)).toEqual([]);
  });

  it('y lo que sí está permitido pasa sin avisos', async () => {
    const avisos = await capasDe(
      'src/features/arrange/prueba.ts',
      "import { pitchClassFromName } from '@core/music';\nexport const x = pitchClassFromName;",
    );
    expect(avisos).toEqual([]);
  });
});

/** Los avisos de «ui/ no lee el estado»: van por otra regla, que no pisa la de capas. */
async function conexionesDe(rutaFingida: string, codigo: string): Promise<readonly string[]> {
  const resultados = await eslint.lintText(`${codigo}\n`, { filePath: rutaFingida });
  return (resultados[0]?.messages ?? [])
    .filter((aviso) => aviso.ruleId === 'no-restricted-syntax')
    .map((aviso) => aviso.message);
}

describe('ui/ no lee el estado, salvo sus tres piezas conectadas (adr/0124)', () => {
  it('una pieza de ui/ que lee el store, o carga el audio, protesta', async () => {
    const delStore = await conexionesDe(
      'src/ui/Prueba.tsx',
      "import { useAccount } from '@state/account';\nexport const x = useAccount;",
    );
    const delAudio = await conexionesDe(
      'src/ui/Prueba.tsx',
      "export const x = () => import('@audio/recorder');",
    );
    expect(delStore.join(' ')).toContain('piezas conectadas');
    expect(delAudio.join(' ')).toContain('piezas conectadas');
  });

  it('las tres con nombre sí, y los tipos de cualquiera', async () => {
    const conectada = await conexionesDe(
      'src/ui/CupoDeIA.tsx',
      "import { useAccount } from '@state/account';\nexport const x = useAccount;",
    );
    const tipo = await conexionesDe(
      'src/ui/Prueba.tsx',
      "import type { Account } from '@state/account';\nexport type X = Account;",
    );
    expect(conectada).toEqual([]);
    expect(tipo).toEqual([]);
  });
});
