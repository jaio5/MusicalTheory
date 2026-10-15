import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { problemasDeCabeceras } from '@core/humo-publicada';

import { proxy } from './proxy';

/**
 * Lo que `pnpm humo` espera de las cabeceras es lo que escribe el proxy. Si
 * cambia una aquí y el humo no se entera, la primera pasada contra la copia
 * publicada fallaría por algo que está bien.
 */
describe('el humo contra la copia publicada', () => {
  it('da por buenas las cabeceras del proxy, por https y por http', () => {
    const https = proxy(new NextRequest('https://caos.example.es/')).headers;
    const http = proxy(new NextRequest('http://localhost:3000/')).headers;

    expect(problemasDeCabeceras(https, true)).toEqual([]);
    expect(problemasDeCabeceras(http, false)).toEqual([]);
  });
});
