// Themed loading indicator for the "Estados" example.
// Each style picks an archetype (kind) close to the progress UI of its era or medium;
// styles/<theme> details live in studio-loaders.css under #stage[data-style=...].

const BRAILLE = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const PIPE = ['|', '/', '-', '\\'];
// Elder Futhark subset with the widest font coverage.
const RUNES = 'ᚠᚢᚦᚱᚷᚹ';

// kind: bar | cells | ascii | dial | wavy | ring | dots | skeleton | type
const LOADERS = {
  'swiss-web-minimalism': { kind: 'bar' },
  nordic: { kind: 'bar' },
  'flat-design': { kind: 'bar' },
  'calm-quiet-ui': { kind: 'bar' },
  'linear-saas': { kind: 'bar', spin: 'pie' },
  'metro-modern-ui': { kind: 'dots', cells: 5 },
  'material-you': { kind: 'wavy' },
  'card-based-ui': { kind: 'skeleton' },
  'bento-grid': { kind: 'skeleton' },
  'dark-mode-first': { kind: 'bar' },
  'split-screen-dualism': { kind: 'bar' },
  'blueprint-cad-schematic': { kind: 'bar' },
  glassmorphism: { kind: 'bar' },
  neumorphism: { kind: 'bar' },
  claymorphism: { kind: 'bar' },
  skeuomorphism: { kind: 'bar' },
  'windows-xp': { kind: 'cells', cells: 22 },
  'frutiger-aero': { kind: 'bar' },
  'aurora-mesh-gradient': { kind: 'bar' },
  'gradient-duotone': { kind: 'bar' },
  'grain-noise-texture': { kind: 'bar' },
  'holographic-foil-iridescent': { kind: 'bar' },
  'neo-brutalism': { kind: 'bar' },
  'web-brutalism': { kind: 'cells', cells: 20, transfer: true },
  'brutalist-monochrome': { kind: 'bar' },
  'acid-anti-design': { kind: 'bar' },
  maximalism: { kind: 'bar' },
  'broken-grid': { kind: 'cells', cells: 8 },
  glitch: { kind: 'bar' },
  memphis: { kind: 'bar' },
  weirdcore: { kind: 'cells', cells: 16 },
  dreamcore: { kind: 'bar' },
  'editorial-archive-luxury': { kind: 'bar' },
  'analog-newspaper-broadsheet': { kind: 'cells', cells: 24 },
  'expressive-variable-typography': { kind: 'type' },
  'kinetic-typography': { kind: 'type' },
  risograph: { kind: 'bar' },
  'zine-independent': { kind: 'bar' },
  'collage-scrapbook': { kind: 'bar' },
  'hand-drawn-sketch': { kind: 'bar' },
  'art-deco': { kind: 'cells', cells: 15 },
  'art-nouveau': { kind: 'bar' },
  'arts-and-crafts': { kind: 'cells', cells: 10, glyph: '❦' },
  bauhaus: { kind: 'cells', cells: 9 },
  'de-stijl': { kind: 'cells', cells: 7 },
  constructivism: { kind: 'bar' },
  'agitprop-poster': { kind: 'bar' },
  'pop-art-halftone': { kind: 'bar' },
  'psychedelic-60s': { kind: 'bar' },
  'mid-century-modern': { kind: 'cells', cells: 10 },
  'y2k-revival': { kind: 'bar' },
  vaporwave: { kind: 'cells', cells: 18 },
  synthwave: { kind: 'bar' },
  'indie-web-revival': { kind: 'cells', cells: 20 },
  'retro-computing': { kind: 'ascii', flavor: 'dos', spin: 'pipe' },
  'pixel-art': { kind: 'cells', cells: 12 },
  'terminal-tui': { kind: 'ascii', flavor: 'tui', spin: 'braille', transfer: true },
  'cassette-futurism': { kind: 'cells', cells: 24 },
  cyberpunk: { kind: 'cells', cells: 16 },
  atompunk: { kind: 'dial' },
  dracula: { kind: 'ascii', flavor: 'rich', spin: 'braille' },
  'dungeon-synth': { kind: 'cells', cells: 12, glyph: 'runes' },
  'dark-fantasy': { kind: 'cells', cells: 9, glyph: 'runes' },
  biopunk: { kind: 'bar' },
  clockpunk: { kind: 'dial' },
  dieselpunk: { kind: 'bar' },
  gothicpunk: { kind: 'cells', cells: 9 },
  lunarpunk: { kind: 'cells', cells: 8 },
  nanopunk: { kind: 'cells', cells: 14 },
  sandalpunk: { kind: 'bar' },
  silkpunk: { kind: 'cells', cells: 10 },
  solarpunk: { kind: 'bar' },
  steampunk: { kind: 'dial' },
  '3d-immersive-webgl': { kind: 'ring' },
  'parallax-scrolling': { kind: 'bar' },
  scrollytelling: { kind: 'cells', cells: 6 },
  'micro-interactions': { kind: 'skeleton' },
  isometric: { kind: 'bar' },
  'fluid-liquid-morph': { kind: 'bar' },
  'ai-native-generative-ui': { kind: 'skeleton' },
  'organic-biophilic': { kind: 'bar' },
  'kawaii-pastel-soft': { kind: 'cells', cells: 10, glyph: '♥' },
};
const FALLBACK = { kind: 'bar' };
// Uneven increments with stalls, like a transfer that waits on the network.
const STEPS = [4, 7, 2, 0, 0, 9, 3, 1, 6, 0, 5, 8, 2, 0, 3, 11, 0, 0, 4, 6, 1, 7, 0, 5, 3, 9, 2, 0, 4, 8];
const TICK_MS = 150;
const STATIC_VALUE = 60;
const TOTAL_KB = 1840;

export function loaderSpec(slug) {
  return LOADERS[slug] ?? FALLBACK;
}

function asciiBar(width, value, fill, empty, head = '') {
  const done = Math.round((value / 100) * width);
  if (!head || done === 0 || done >= width) return fill.repeat(done) + empty.repeat(width - done);
  return fill.repeat(done - 1) + head + empty.repeat(width - done);
}

function transferText(value) {
  const kb = Math.round((value / 100) * TOTAL_KB);
  return `${String(kb).padStart(4, ' ')}/${TOTAL_KB} KB`;
}

export function createLoader({ root, label, onComplete }) {
  const el = document.createElement('div');
  el.className = 'example-loader';
  el.setAttribute('role', 'progressbar');
  el.setAttribute('aria-valuemin', '0');
  el.setAttribute('aria-valuemax', '100');
  el.hidden = true;
  el.innerHTML = `
    <div class="loader-meta" aria-hidden="true"><span class="loader-spin"></span><span class="loader-value"></span><span class="loader-transfer"></span></div>
    <div class="loader-track" aria-hidden="true"><span class="loader-fill"></span><span class="loader-cells"></span><svg class="loader-wave" viewBox="0 0 240 16" preserveAspectRatio="none" focusable="false"><path class="loader-wave-on"/><path class="loader-wave-off"/><circle class="loader-wave-stop" cx="237" cy="8" r="2"/></svg><span class="loader-needle"></span></div>
    <pre class="loader-ascii" aria-hidden="true"></pre>
    <div class="loader-skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`;
  const find = (selector) => el.querySelector(selector);
  const cellsBox = find('.loader-cells');
  const ascii = find('.loader-ascii');
  const spin = find('.loader-spin');
  const valueText = find('.loader-value');
  const transfer = find('.loader-transfer');
  const waveOn = find('.loader-wave-on');
  const waveOff = find('.loader-wave-off');
  let spec = null;
  let slug = '';
  let value = 0;
  let step = 0;
  let frame = 0;
  let hold = 0;
  let timer = 0;
  let cells = [];

  const stage = () => root.closest('#stage');
  const ticking = () => stage()?.dataset.motionActive === 'true';

  function build() {
    const nextSlug = stage()?.dataset.style ?? '';
    if (nextSlug === slug && spec) return;
    slug = nextSlug;
    spec = loaderSpec(slug);
    el.dataset.kind = spec.kind;
    el.dataset.flavor = spec.flavor ?? '';
    el.toggleAttribute('data-transfer', Boolean(spec.transfer));
    const count = spec.cells ?? 0;
    cellsBox.replaceChildren(...Array.from({ length: count }, (_, index) => {
      const cell = document.createElement('i');
      if (spec.glyph === 'runes') cell.textContent = RUNES[index % RUNES.length];
      else if (spec.glyph) cell.textContent = spec.glyph;
      return cell;
    }));
    cells = [...cellsBox.children];
    el.style.setProperty('--cells', String(count || 1));
  }

  function wavePath(from, to, amplitude, phase) {
    if (to <= from) return '';
    let d = `M${from.toFixed(1)} ${8 + amplitude * Math.sin(phase + from / 6)}`;
    for (let x = from + 2; x <= to; x += 2) d += ` L${x.toFixed(1)} ${(8 + amplitude * Math.sin(phase + x / 6)).toFixed(2)}`;
    return d;
  }

  function render() {
    build();
    const ratio = value / 100;
    el.style.setProperty('--p', ratio.toFixed(3));
    el.setAttribute('aria-valuenow', String(value));
    el.setAttribute('aria-label', label());
    el.dataset.ticking = String(ticking());
    valueText.textContent = `${value}%`;
    transfer.textContent = spec.transfer ? transferText(value) : '';
    if (spec.spin === 'braille') spin.textContent = value >= 100 ? '✔' : BRAILLE[frame % BRAILLE.length];
    else if (spec.spin === 'pipe') spin.textContent = value >= 100 ? '*' : PIPE[frame % PIPE.length];
    else spin.textContent = '';
    if (spec.kind === 'cells') {
      const lit = Math.floor(ratio * cells.length + 1e-6);
      cells.forEach((cell, index) => {
        cell.toggleAttribute('data-on', index < lit);
        cell.toggleAttribute('data-next', index === lit && value < 100);
      });
    }
    if (spec.kind === 'ascii') {
      const pct = `${String(value).padStart(3, ' ')}%`;
      if (spec.flavor === 'dos') {
        const bar = asciiBar(26, value, '█', '░');
        ascii.textContent = `╔${'═'.repeat(26)}╗\n║${bar}║ ${pct}\n╚${'═'.repeat(26)}╝`;
      } else if (spec.flavor === 'rich') {
        const width = 20;
        const done = Math.round(ratio * width);
        const seconds = Math.max(0, Math.round(((100 - value) / 100) * 6));
        ascii.innerHTML = '';
        const on = document.createElement('span');
        on.className = 'ascii-on';
        on.textContent = '━'.repeat(done);
        const off = document.createElement('span');
        off.className = 'ascii-off';
        off.textContent = (done < width ? '╺' : '') + '━'.repeat(Math.max(0, width - done - 1));
        ascii.append(on, off, ` ${pct} 0:00:0${seconds}`);
      } else {
        ascii.textContent = `[${asciiBar(24, value, '█', '░')}] ${pct}`;
      }
    }
    if (spec.kind === 'wavy') {
      const end = Math.max(0, ratio * 232);
      const amplitude = value >= 100 || value <= 0 ? 0 : 3;
      waveOn.setAttribute('d', wavePath(2, end, amplitude, frame * 0.6));
      waveOff.setAttribute('d', end + 8 < 232 ? `M${(end + 8).toFixed(1)} 8 L232 8` : '');
    }
  }

  function tick() {
    if (ticking()) {
      frame += 1;
      if (value >= 100) {
        hold += 1;
        if (hold > 5) { value = 0; hold = 0; }
      } else {
        value = Math.min(100, value + STEPS[step % STEPS.length]);
        step += 1;
        if (value >= 100) onComplete?.();
      }
    } else if (value === 0 || hold) {
      value = STATIC_VALUE;
      hold = 0;
    }
    render();
  }

  return {
    element: el,
    start(from = 0) {
      clearInterval(timer);
      value = ticking() ? from : STATIC_VALUE;
      step = 0;
      hold = 0;
      el.hidden = false;
      render();
      timer = setInterval(tick, TICK_MS);
    },
    stop() {
      clearInterval(timer);
      timer = 0;
      el.hidden = true;
    },
    refresh() { if (!el.hidden) render(); },
  };
}
