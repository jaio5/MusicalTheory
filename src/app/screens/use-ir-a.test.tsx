// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pararSiNoHayRed } from '@state/sin-red';

import { useIrA } from './use-ir-a';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
  pararSiNoHayRed();
});

describe('ir a otra pantalla por código', () => {
  it('con red, va', () => {
    renderHook(() => useIrA()).result.current('/aprender/repaso');
    expect(push).toHaveBeenCalledWith('/aprender/repaso');
  });

  it('sin red, no va: el navegador enseñaría su página de error', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderHook(() => useIrA()).result.current('/aprender/repaso');
    expect(push).not.toHaveBeenCalled();
  });
});
