/**
 * La accesibilidad, medida con un navegador y no supuesta.
 *
 *     pnpm build && PORT=3210 DATABASE_URL= pnpm start &
 *     node .claude/skills/arrancar/auditar-accesibilidad.mjs
 *
 * Pasa axe (WCAG 2.2 A y AA, y las buenas prácticas) por cada ruta en teléfono
 * y portátil, en los dos temas, y además **por lo que no se ve al cargar**: abre
 * cada cosa que se abre (`aria-expanded`, `popovertarget`, `summary`) y pulsa
 * cada pieza de cada conmutador, y vuelve a pasar axe. Después recorre la
 * pantalla con el tabulador y apunta lo que recibe el foco sin anillo, fuera de
 * la ventana o midiendo cero.
 *
 * Existe porque un test de jsdom no ve colores ni tamaños: los dos fallos que
 * encontró la primera pasada —un `h3` colgando de un `h1` en `/planes` y un gris
 * a 4,42:1 sobre el tinte del primer acorde propuesto, solo en el tema claro—
 * estaban en verde en todo lo demás.
 *
 * **Lo que no mide**: un lector de pantalla de verdad, Safari, Firefox, ni si lo
 * que se anuncia tiene sentido. Cero hallazgos aquí no es «accesible»: es «sin
 * los fallos que una máquina sabe ver».
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { chromium } from 'playwright';

const BASE = process.env['BASE'] ?? 'http://localhost:3210';
// axe llega con las dependencias de desarrollo; se inyecta en cada página.
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const RUTAS = [
  '/',
  '/aprender',
  '/aprender/e1-notas',
  '/aprender/repaso',
  '/aprender/practica',
  '/aprender/simulacro',
  '/componer',
  '/afinar',
  '/tocar',
  '/profesor',
  '/planes',
  '/planes/basico',
  '/registro',
  '/cuenta',
  '/olvidada',
  '/privacidad',
  '/aviso-legal',
  '/condiciones',
];
// `CHROMIUM=/ruta/al/chrome` si el Chromium del Playwright del proyecto no está bajado.
const nav = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
);
const todo = {};
const sinFoco = {};
const errores = new Set();
const axe = async (page, donde) => {
  await page.evaluate(AXE);
  const r = await page.evaluate(() =>
    window.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'],
    }),
  );
  for (const v of r.violations)
    for (const n of v.nodes) {
      const k =
        `${v.id} | ${n.target.join(' ')} | ${(n.failureSummary ?? '').split('\n')[1] ?? ''}`.slice(
          0,
          300,
        );
      (todo[k] ??= new Set()).add(donde);
    }
};
for (const tema of ['oscuro', 'claro'])
  for (const [w, h] of [
    [390, 844],
    [1280, 800],
  ]) {
    const ctx = await nav.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem('caos-ordenado:recorrido', 'visto');
        localStorage.setItem('caos-ordenado:tema', t);
      } catch {}
    }, tema);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errores.add('pageerror ' + e.message.slice(0, 160)));
    page.on(
      'console',
      (m) => m.type() === 'error' && errores.add('console ' + m.text().slice(0, 160)),
    );
    for (const ruta of RUTAS) {
      const ir = async () => {
        await page.goto(BASE + ruta, { waitUntil: 'load' });
        await page.waitForTimeout(600);
      };
      await ir();
      await axe(page, `${ruta} ${w} ${tema}`);
      // 1) cada cosa que se abre
      const abridores = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'button[aria-expanded="false"], button[popovertarget], summary',
          ),
        ]
          .filter((b) => b.checkVisibility() && !b.disabled)
          .map((b, i) => {
            b.dataset.sonda = 'a' + i;
            return {
              id: 'a' + i,
              nombre: (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 40),
            };
          }),
      );
      for (const a of abridores) {
        try {
          await page.locator(`[data-sonda="${a.id}"]`).click({ timeout: 1500 });
          await page.waitForTimeout(250);
          await axe(page, `${ruta} ${w} ${tema} abierto «${a.nombre}»`);
          await page.keyboard.press('Escape');
          await page
            .locator(`[data-sonda="${a.id}"]`)
            .click({ timeout: 800 })
            .catch(() => {});
          await page.keyboard.press('Escape');
        } catch {
          /* tapado o ya no está */
        }
      }
      // 2) cada pieza de un conmutador
      await ir();
      const piezas = await page.evaluate(() =>
        [...document.querySelectorAll('[role="group"] button[aria-pressed="false"]')]
          .filter((b) => b.checkVisibility() && !b.disabled)
          .slice(0, 8)
          .map((b, i) => {
            b.dataset.sonda = 'p' + i;
            return {
              id: 'p' + i,
              nombre: (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 40),
            };
          }),
      );
      for (const p of piezas) {
        try {
          await page.locator(`[data-sonda="${p.id}"]`).click({ timeout: 1500 });
          await page.waitForTimeout(500);
          await axe(page, `${ruta} ${w} ${tema} puesto «${p.nombre}»`);
        } catch {}
      }
      // 3) el foco con teclado se ve
      if (tema === 'oscuro') {
        await ir();
        for (let i = 0; i < 60; i++) {
          await page.keyboard.press('Tab');
          const f = await page.evaluate(() => {
            const e = document.activeElement;
            if (!e || e === document.body) return null;
            const s = getComputedStyle(e);
            const r = e.getBoundingClientRect();
            return {
              n: `${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)}»`,
              ve:
                (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) ||
                s.boxShadow !== 'none',
              fuera: r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth,
              cero: r.width === 0 || r.height === 0,
            };
          });
          if (f && (!f.ve || f.fuera || f.cero))
            (sinFoco[
              `${f.n} ${!f.ve ? 'SIN-ANILLO' : ''} ${f.fuera ? 'FUERA' : ''} ${f.cero ? 'CERO' : ''}`
            ] ??= new Set()).add(`${ruta} ${w}`);
        }
      }
    }
    await ctx.close();
  }
await nav.close();
const fmt = (o) =>
  Object.entries(o)
    .map(([k, s]) => `${s.size}x  ${k}\n      ${[...s].slice(0, 3).join(' ; ')}`)
    .join('\n');
console.log(`== AXE (${Object.keys(todo).length})\n${fmt(todo)}`);
console.log(`== FOCO (${Object.keys(sinFoco).length})\n${fmt(sinFoco)}`);
console.log(`== CONSOLA (${errores.size})\n${[...errores].join('\n')}`);
process.exitCode =
  Object.keys(todo).length + Object.keys(sinFoco).length + errores.size > 0 ? 1 : 0;
