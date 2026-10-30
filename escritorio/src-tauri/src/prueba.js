// La prueba del afinador por la entrada nativa. `espiga.rs` la inyecta en
// `/afinar` con CAOS_ESPIGA=1. Hace lo que haría una persona: pulsar
// «Escuchar la guitarra» y mirar qué nota dice. No llama a ningún comando: lo
// que ve lo deja en el `#` de la dirección, y el programa lo lee de allí.
(async () => {
  const violaciones = [];
  document.addEventListener('securitypolicyviolation', (e) => {
    violaciones.push(`${e.violatedDirective} ${e.blockedURI}`);
  });
  const contar = (informe) => {
    location.hash = 'espiga:' + encodeURIComponent(JSON.stringify(informe));
  };
  const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));
  try {
    let boton = null;
    for (let i = 0; i < 50 && boton === null; i++) {
      boton = document.querySelector('[data-mando-del-afinador]');
      if (boton === null) await esperar(200);
    }
    if (boton === null) {
      contar({ fallo: 'no aparece el botón del afinador', violaciones });
      return;
    }
    // Con `?entrada=Nombre`, antes se elige esa entrada en el mando de la barra,
    // como lo haría una persona: la lista es la del programa.
    const parametros = new URLSearchParams(location.search);
    const pedida = parametros.get('entrada');
    let elegida = null;
    let opciones = [];
    if (pedida !== null) {
      const mando = document.querySelector('button[aria-label^="Micrófono:"]');
      mando?.click();
      for (let i = 0; i < 30 && elegida === null; i++) {
        await esperar(200);
        const botones = [...document.querySelectorAll('[popover] button[aria-pressed]')];
        opciones = botones.map((b) => b.textContent.trim());
        elegida = botones.find((b) => b.textContent.includes(pedida)) ?? null;
      }
      elegida?.click();
      await esperar(300);
    }
    const antes = performance.now();
    boton.click();
    // Lo que el afinador anuncia: la región viva con la nota y el consejo.
    const lecturas = {};
    let primera = null;
    const segundos = Number(parametros.get('segundos') ?? 8);
    const fin = performance.now() + segundos * 1000;
    while (performance.now() < fin) {
      await esperar(100);
      const viva = document.querySelector('p[aria-live="polite"].sr-only');
      const texto = viva?.textContent?.trim() ?? '';
      if (texto !== '') {
        lecturas[texto] = (lecturas[texto] ?? 0) + 1;
        primera ??= Math.round(performance.now() - antes);
      }
    }
    const alerta = document.querySelector('[role="alert"]')?.textContent ?? null;
    contar({
      origen: location.origin,
      tauri: typeof window.isTauri === 'boolean' ? window.isTauri : null,
      opciones,
      elegida: elegida?.textContent.trim() ?? null,
      mando:
        document.querySelector('button[aria-label^="Micrófono:"]')?.getAttribute('aria-label') ??
        null,
      lecturas,
      msHastaLaPrimera: primera,
      alerta,
      violaciones,
    });
  } catch (e) {
    contar({ fallo: String(e && e.message ? e.message : e), violaciones });
  }
})();
