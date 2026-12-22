import { STYLES, fontStylesheet } from './styles/registry.js?v=studio-menus-20261210';
import { resolveLocale, setLocale, currentLocale, t, localizedStyleDescription, localizedString } from './i18n/index.js?v=studio-examples-pilot';
import { previewFrame } from './studio-preview.js?v=studio-examples-pilot';
import { createExamples, defaultExample, normalizeExample } from './studio-examples.js?v=studio-examples';
import { VARIANTS, DEFAULT_VARIANT, BUILD_KIND } from './styles/variants/registry.js?v=studio-20261128';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const stage = $('#stage');
const list = $('#list');
let currentStyle = null;
let currentView = 'painel';
let currentExample = defaultExample;
let cleanup = null;
let link = null;
let fontLink = null;
let routeRequest = 0;
let pendingRoute = null;
let retryAction = null;
const feedback = new Map();
let localeRequest = 0;
let variantLink = null;
let motionObserver = null;
let activeDriver = null;
let currentVariant = 'default';
let memoryLocale = 'auto';
let memoryAutoTour = false;
let effectsPaused = false;
let filteredStyles = STYLES;
const groups = [...new Set(STYLES.map(({ group }) => group))];
const views = ['painel', 'projetos', 'equipe', 'relatorios', 'exemplos'];
const appVersion = new URL(import.meta.url).search;
let skillCatalog;
const mobileCatalog = matchMedia('(max-width: 760px)');
const catalog = $('#gallery');
const catalogDialog = $('#catalog-dialog');
const compareDialog = $('#compare-dialog');
const helpDialog = $('#help-dialog');
const guideDialog = $('#guide-dialog');
const styleTip = $('#style-tip');
const specimenPoster = stage.querySelector('.fx-3d-poster');
const fallbackLocale = document.documentElement.lang;
const escapeHash = (slug, view, example = currentExample) => {
  if (view === 'exemplos') return `#${slug}/exemplos/${example}`;
  return '#' + slug + (view === 'painel' ? '' : '/' + view);
};
const memoryAppearances = new Map();
const AUTONYMS = {
  'en-US': 'English', 'pt-BR': 'Português', 'es-ES': 'Español', 'fr-FR': 'Français',
  'de-DE': 'Deutsch', 'ru-RU': 'Русский', 'ar-SA': 'العربية', 'hi-IN': 'हिन्दी',
  'zh-CN': '简体中文', 'ja-JP': '日本語', 'ko-KR': '한국어',
};
const examples = createExamples({
  panel: $('#view-exemplos'),
  template: $('#examples-template'),
  translate: t,
  navigate: (example) => {
    const route = pendingRoute;
    void openRoute(route?.slug ?? currentStyle, 'exemplos', {
      appearance: route?.appearance, example, historyMode: 'push',
    });
  },
});

function skillUrl(slug) {
  const path = skillCatalog?.styles[slug]?.path;
  return path ? `${skillCatalog.repository}/blob/${skillCatalog.revision}/${path}` : '';
}

function appendSkillAction(description, styleObj) {
  if (!description) return;
  const link = document.createElement('a');
  if (!styleTip.contains(description)) link.id = 'style-skill-tour-link';
  link.dataset.skillSlug = styleObj.slug;
  setSkillLink(link, styleObj.slug);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'driver-skill-action';
  link.textContent = t('skill.tourAction');
  link.setAttribute('aria-label', t('skill.tourActionLabel', { name: styleObj.name }));
  description.append(link);
}

const store = {
  getStyle() { try { return localStorage.getItem('estilo'); } catch { return null; } },
  setStyle(v) { try { localStorage.setItem('estilo', v); } catch { /* ignore */ } },
  hasSeenWelcomeTour() { try { return localStorage.getItem('coacus-welcome-tour') === 'true'; } catch { return false; } },
  // Without readable storage the tour could not be remembered and would reopen on every visit.
  shouldOfferWelcomeTour() { try { return localStorage.getItem('coacus-welcome-tour') !== 'true'; } catch { return false; } },
  setSeenWelcomeTour() { try { localStorage.setItem('coacus-welcome-tour', 'true'); } catch { /* ignore */ } },
  hasSeenStyleTour(slug) { try { return localStorage.getItem(`coacus-style-tour-${slug}`) === 'true'; } catch { return false; } },
  setSeenStyleTour(slug) { try { localStorage.setItem(`coacus-style-tour-${slug}`, 'true'); } catch { /* ignore */ } },
  isAutoTourEnabled() {
    try { return (localStorage.getItem('coacus-auto-tour') ?? String(memoryAutoTour)) === 'true'; }
    catch { return memoryAutoTour; }
  },
  setAutoTourEnabled(enabled) { memoryAutoTour = enabled; try { localStorage.setItem('coacus-auto-tour', enabled ? 'true' : 'false'); } catch { /* ignore */ } },
  getLocale() { try { memoryLocale = localStorage.getItem('coacus-locale') || memoryLocale; } catch { /* session-only */ } return memoryLocale; },
  setLocale(locale) { memoryLocale = locale; try { localStorage.setItem('coacus-locale', locale); } catch { /* session-only */ } },
  normalizeAppearance(slug, value) {
    if (value === 'default') return 'default';
    const status = VARIANTS[slug]?.alternate?.status;
    const available = status === 'approved' || (BUILD_KIND === 'review' && status === 'ready_for_review');
    return value === 'alternate' && available ? 'alternate' : 'default';
  },
  getAppearance(slug) {
    const key = `coacus-appearance-${slug}`;
    let value = memoryAppearances.get(slug) ?? null;
    try { value = localStorage.getItem(key) ?? value; } catch { /* session-only */ }
    const normalized = this.normalizeAppearance(slug, value);
    if (value !== normalized) { try { localStorage.setItem(key, normalized); } catch { /* session-only */ } }
    memoryAppearances.set(slug, normalized);
    return normalized;
  },
  setAppearance(slug, variant) {
    const normalized = this.normalizeAppearance(slug, variant);
    memoryAppearances.set(slug, normalized);
    try { localStorage.setItem(`coacus-appearance-${slug}`, normalized); } catch { /* session-only */ }
  },
};

function updateLocaleControl(preference) {
  const selected = $('#locale-options input[name="locale"]:checked');
  if (selected) selected.checked = false;
  const radio = $(`#locale-options input[name="locale"][value="${CSS.escape(preference)}"]`);
  if (radio) radio.checked = true;
  const effective = currentLocale();
  $('#locale-trigger-value').textContent = AUTONYMS[effective];
  $('#locale-trigger').title = preference === 'auto' ? t('locale.automatic') : effective;
  $('#locale-effective').textContent = preference === 'auto'
    ? t('locale.effective', { name: `${AUTONYMS[effective]} (${effective})` })
    : '';
}

function appearanceAvailable(slug) {
  return store.normalizeAppearance(slug, 'alternate') === 'alternate';
}

function appearanceName(id) {
  const meta = VARIANTS[currentStyle]?.[id];
  const polarity = meta?.polarity ? t(`appearance.polarity.${meta.polarity}`) : '';
  const name = meta?.nameKey ? t(meta.nameKey) : t(`studio.${id}`);
  return polarity ? `${name} · ${polarity}` : name;
}

function updateAppearanceControl() {
  const available = appearanceAvailable(currentStyle);
  $('#appearance-options').disabled = !currentStyle;
  $('#appearance-options [value="alternate"]').disabled = !available;
  $(`#appearance-options [value="${currentVariant}"]`).checked = true;
  for (const id of ['default', 'alternate']) {
    const label = $(`#appearance-${id}`);
    label.textContent = appearanceName(id);
    label.title = label.textContent;
  }
  $('#compare-trigger').disabled = !available;
}

function report(message = '', retry = null, owner = 'route') {
  if (message) feedback.set(owner, { message, retry });
  else feedback.delete(owner);
  const active = feedback.get('route') ?? feedback.get('locale') ?? feedback.get('demo');
  retryAction = active?.retry;
  $('#studio-feedback').hidden = !active;
  $('#studio-message').textContent = active ? t(active.message) : '';
  $('#studio-retry').hidden = !retryAction;
}

async function applyLocalePreference(preference, persist = true) {
  const request = ++localeRequest;
  const effective = resolveLocale(preference, navigator.languages);
  let committedPreference = preference;
  let committed = true;
  try {
    if (!await setLocale(effective, { beforeCommit: stopEffects }) || request !== localeRequest) return;
    report('', null, 'locale');
  } catch {
    if (request !== localeRequest) return;
    if (!currentStyle) {
      const recovery = effective === fallbackLocale ? 'en-US' : fallbackLocale;
      await setLocale(recovery, { beforeCommit: stopEffects }).catch(() => {});
      if (request !== localeRequest) return;
    }
    committedPreference = store.getLocale();
    report('studio.error', () => applyLocalePreference(preference, persist), 'locale');
    committed = false;
  }
  activeDriver?.destroy();
  if (guideDialog.open) guideDialog.close();
  styleTip.hidden = true;
  if (compareDialog.open) compareDialog.close();
  if (persist && committed) store.setLocale(preference);
  updateLocaleControl(committedPreference);
  updateAppearanceControl();
  examples.localize();
  renderCategories();
  renderList();
  refreshThemeDetails();
  void refreshEffects();
}

function openSelector(panelId, trigger) {
  const panel = $(`#${panelId}`);
  const button = $(`[aria-controls="${panelId}"]`);
  panel.hidden = false;
  button.setAttribute('aria-expanded', 'true');
  panel.querySelector('input:checked')?.focus();
  if (!panel.querySelector('input:checked')) trigger.focus();
}

function closeSelector(panelId, returnFocus = false) {
  const panel = $(`#${panelId}`);
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  const trigger = $(`[aria-controls="${panelId}"]`);
  trigger.setAttribute('aria-expanded', 'false');
  if (returnFocus) trigger.focus();
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let stageVisible = true;
let effectGeneration = 0;
let effectStarted = false;
let motionTargets = [];
let themeTransition = null;

function cancelThemeTransition() {
  if (!themeTransition) return;
  const { layer, animation } = themeTransition;
  themeTransition = null;
  animation.cancel();
  layer.remove();
}

function animateTheme(previous) {
  if (!previous || effectsPaused || reduceMotion.matches || document.hidden || !stageVisible) return;
  const { top, left, width, height } = stage.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'theme-transition';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px`,
    background: previous,
  });
  document.body.append(layer);
  const animation = layer.animate([{ opacity: .28 }, { opacity: 0 }], { duration: 150, easing: 'ease-out' });
  themeTransition = { layer, animation };
  animation.onfinish = () => {
    if (themeTransition?.layer === layer) cancelThemeTransition();
  };
}
window.addEventListener('resize', cancelThemeTransition);

function stopEffects() {
  cancelThemeTransition();
  ++effectGeneration;
  effectStarted = false;
  motionObserver?.disconnect();
  motionObserver = null;
  motionTargets.forEach((target) => target.removeAttribute('data-motion-visible'));
  motionTargets = [];
  stage.dataset.motionActive = 'false';
  try { cleanup?.(); } catch (error) { console.warn(error); }
  cleanup = null;
}

function effectsAllowed() {
  return currentStyle && typeof IntersectionObserver === 'function'
    && stageVisible && !document.hidden && !effectsPaused
    && !reduceMotion.matches && !compareDialog.open;
}

function setupCssEffects(meta) {
  const selector = meta?.motionTarget?.replace(/::(?:before|after)\b/g, '');
  motionTargets = selector
    ? [...stage.querySelectorAll(selector)].filter((target) => !target.closest('.view-pane[hidden]'))
    : [];
  if (!motionTargets.length || !window.IntersectionObserver) return;
  motionObserver = new IntersectionObserver((entries) => {
    if (!effectsAllowed()) return;
    for (const entry of entries) {
      if (motionTargets.includes(entry.target)) entry.target.dataset.motionVisible = String(entry.isIntersecting);
    }
  }, { root: stage });
  motionTargets.forEach((target) => motionObserver.observe(target));
}

async function refreshEffects() {
  if (!effectsAllowed()) { stopEffects(); return; }
  if (effectStarted) return;
  effectStarted = true;
  stage.dataset.motionActive = 'true';
  const style = STYLES.find(({ slug }) => slug === currentStyle);
  setupCssEffects(VARIANTS[currentStyle]?.[currentVariant]);
  if (!style.fx || currentView !== 'painel') return;
  const generation = ++effectGeneration;
  try {
    const mod = await import(`./styles/fx/${style.slug}.js${appVersion}`);
    if (generation !== effectGeneration || !effectsAllowed()) return;
    const tokens = ['--bg', '--surface', '--accent', '--warn', '--cy', '--mint', '--vio', '--moon'];
    const computed = getComputedStyle(stage);
    const colors = Object.fromEntries(tokens.map((token) => [token, computed.getPropertyValue(token).trim()]));
    cleanup = mod.default(stage, {
      variantId: currentVariant, colors,
      strings: { loading: t('studio.loading'), complete: t('studio.demo') },
    });
  } catch (error) {
    if (generation === effectGeneration) console.warn(`FX: ${style.slug}`, error);
  }
}

try { effectsPaused = localStorage.getItem('coacus-effects-paused') === 'true'; } catch { /* session-only */ }
const effectsToggle = $('#effects-toggle');
function updateEffectControl() {
  effectsToggle.setAttribute('aria-pressed', String(effectsPaused || reduceMotion.matches));
  effectsToggle.disabled = reduceMotion.matches;
}
updateEffectControl();
effectsToggle.onclick = () => {
  effectsPaused = !effectsPaused;
  try { localStorage.setItem('coacus-effects-paused', String(effectsPaused)); } catch { /* session-only */ }
  updateEffectControl();
  void refreshEffects();
};
reduceMotion.addEventListener('change', () => { updateEffectControl(); void refreshEffects(); });
document.addEventListener('visibilitychange', refreshEffects);
if (window.IntersectionObserver) {
  const stageObserver = new IntersectionObserver(([entry]) => {
    stageVisible = entry.isIntersecting;
    void refreshEffects();
  });
  stageObserver.observe(stage);
}

function stylesheetUrl(slug, variant = DEFAULT_VARIANT) {
  if (variant === DEFAULT_VARIANT) return `styles/${slug}.css${appVersion}`;
  const url = new URL(VARIANTS[slug].alternate.css, document.baseURI);
  url.search = appVersion;
  url.searchParams.set('variant', variant);
  return url.href;
}

function loadOptionalFontSheet(href) {
  if (fontLink?.href === href) return;
  fontLink?.remove();
  fontLink = null;
  if (!href) return;
  const fonts = document.createElement('link');
  // A pending stylesheet can delay later CSS loads even with an inactive media query.
  fonts.rel = 'preload';
  fonts.as = 'style';
  fonts.href = href;
  fonts.onload = () => {
    if (fontLink !== fonts) return;
    fonts.onload = null;
    fonts.rel = 'stylesheet';
  };
  fonts.onerror = () => {
    if (fontLink === fonts) fontLink = null;
    fonts.remove();
  };
  fontLink = fonts;
  document.head.append(fonts);
}

function prepareStylesheet(href, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.media = 'not all';
    sheet.href = href;
    const settle = (error) => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      sheet.onload = sheet.onerror = null;
      if (error) { sheet.remove(); reject(error); }
      else resolve(sheet);
    };
    const abort = () => settle(signal.reason);
    const fail = () => {
      // A failed optional @import can emit error even when the local sheet is parsed.
      try {
        if (sheet.sheet?.cssRules.length) { settle(); return; }
      } catch { /* the main sheet was unavailable */ }
      settle(new Error(href));
    };
    const timeout = setTimeout(fail, 8000);
    signal.addEventListener('abort', abort, { once: true });
    sheet.onload = () => settle();
    sheet.onerror = fail;
    document.head.append(sheet);
  });
}

const normalize = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function renderCategories() {
  const select = $('#category');
  const selected = select.value;
  select.replaceChildren(new Option(t('studio.all'), ''), ...groups.map((group) => new Option(localizedString(group), group)));
  select.value = selected;
}

function renderList() {
  const query = normalize($('#search').value);
  const category = $('#category').value;
  const fragment = document.createDocumentFragment();
  filteredStyles = STYLES.filter(({ name, slug, group }) => (!category || group === category)
    && normalize(`${name} ${slug} ${group} ${localizedString(group)}`).includes(query));

  let previousGroup = null;
  for (const style of filteredStyles) {
    if (style.group !== previousGroup) {
      const heading = document.createElement('h2');
      heading.textContent = localizedString(style.group);
      fragment.append(heading);
      previousGroup = style.group;
    }
    const anchor = document.createElement('a');
    anchor.textContent = style.name;
    anchor.dataset.slug = style.slug;
    fragment.append(anchor);
  }
  const focused = list.contains(document.activeElement) ? document.activeElement.dataset.slug : null;
  list.replaceChildren(fragment);
  syncCatalogSelection();
  if (focused) list.querySelector(`[data-slug="${focused}"]`)?.focus({ preventScroll: true });
  $('#count').textContent = t('studio.count', { shown: filteredStyles.length, total: STYLES.length });
  $('#empty-results').hidden = filteredStyles.length !== 0;
  $('#clear-filters').hidden = !query && !category;
}

function syncCatalogSelection() {
  for (const anchor of list.querySelectorAll('a[data-slug]')) {
    anchor.href = escapeHash(anchor.dataset.slug, currentView);
    if (anchor.dataset.slug === currentStyle) anchor.setAttribute('aria-current', 'true');
    else anchor.removeAttribute('aria-current');
  }
  for (const control of [$('#prev'), $('#next')]) {
    control.disabled = !filteredStyles.length || (filteredStyles.length === 1 && filteredStyles[0].slug === currentStyle);
  }
}

// Keep the active mockup tab visible when the tab row scrolls sideways on phones.
function revealTab(tab) {
  const row = tab.parentElement;
  if (row.scrollWidth <= row.clientWidth) return;
  const tabBox = tab.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  const left = tabBox.left - rowBox.left - 4;
  const right = tabBox.right - rowBox.right + 4;
  if (left < 0 || right > 0) row.scrollBy({ left: left < 0 ? left : right, behavior: 'instant' });
}

function commitView(view) {
  currentView = view;
  examples.show(view === 'exemplos' ? currentExample : null);
  $$('.nav-tab').forEach((tab) => {
    const selected = tab.dataset.view === view;
    tab.tabIndex = selected ? 0 : -1;
    tab.classList.toggle('is-active', selected);
    tab.setAttribute('aria-selected', String(selected));
    if (selected) revealTab(tab);
  });
  $$('.view-pane').forEach((pane) => {
    pane.hidden = pane.id !== `view-${view}`;
    pane.classList.toggle('is-active', !pane.hidden);
  });
}

function refreshThemeDetails() {
  const style = STYLES.find(({ slug }) => slug === currentStyle);
  if (!style) return;
  $('#cur-name').textContent = style.name;
  $('#cur-desc').textContent = localizedStyleDescription(style.slug, style.desc);
  refreshSkillLinks();
  const skillLink = $('#style-skill-link');
  skillLink.setAttribute('aria-label', t('skill.open', { name: style.name }));
  skillLink.title = t('skill.title', { name: style.name });
  document.title = `${style.name} · Estilos Coacus`;
}

function setSkillLink(link, slug) {
  const href = skillUrl(slug);
  link.hidden = !href;
  if (href) link.href = href;
  else link.removeAttribute('href');
}

function refreshSkillLinks() {
  for (const link of $$('#style-skill-link, [data-theme-skill], [data-skill-slug]')) {
    setSkillLink(link, link.dataset.skillSlug ?? currentStyle);
  }
}

void fetch(new URL(`./styles/coacus-catalog.json${appVersion}`, import.meta.url))
  .then((response) => response.ok ? response.json() : null)
  .then((catalog) => {
    if (!catalog?.styles || !catalog.repository || !catalog.revision) return;
    skillCatalog = catalog;
    refreshSkillLinks();
  })
  .catch(() => { /* The catalog link is optional while the gallery loads. */ });

function setRouteHash(slug, view, historyMode) {
  const hash = escapeHash(slug, view);
  if (location.hash !== hash) history[historyMode === 'push' ? 'pushState' : 'replaceState'](null, '', hash);
}

async function openRoute(rawSlug, rawView, { appearance, example = currentExample, historyMode = 'replace', focus = false } = {}) {
  const slug = (STYLES.find((style) => style.slug === rawSlug) ?? STYLES[0]).slug;
  const view = views.includes(rawView) ? rawView : 'painel';
  example = normalizeExample(example);
  const requested = appearance ? store.normalizeAppearance(slug, appearance)
    : (slug === currentStyle ? currentVariant : store.getAppearance(slug));
  if (compareDialog.open && (slug !== currentStyle || view !== currentView || example !== currentExample || appearance)) compareDialog.close();
  const request = ++routeRequest;
  cancelThemeTransition();
  pendingRoute?.controller.abort();
  const controller = new AbortController();
  pendingRoute = { slug, view, example, controller, appearance, historyMode, focus };
  const changedStyle = slug !== currentStyle;
  const changedView = currentView !== view;
  const changedExample = view === 'exemplos' && example !== currentExample;
  let nextBase;
  let nextAlternate;
  let resolved = requested;
  let failedAlternate = false;
  const retry = () => openRoute(slug, view, { appearance, example, historyMode, focus });

  if (changedStyle || requested !== currentVariant) {
    feedback.delete('demo');
    report('studio.loading');
  }
  try {
    if (changedStyle) nextBase = await prepareStylesheet(stylesheetUrl(slug), controller.signal);
    if (requested === 'alternate' && (changedStyle || currentVariant !== requested)) {
      try {
        nextAlternate = await prepareStylesheet(stylesheetUrl(slug, requested), controller.signal);
      } catch (error) {
        if (!changedStyle || controller.signal.aborted) throw error;
        failedAlternate = true;
        resolved = DEFAULT_VARIANT;
      }
    }
    if (request !== routeRequest) return false;
    const changedScene = changedStyle || currentVariant !== resolved || changedView || changedExample;
    const restoreReadingPosition = changedScene && !changedView && !changedExample
      ? examples.captureReadingPosition(stage) : null;
    const previousColor = changedStyle && currentStyle
      ? getComputedStyle(stage).getPropertyValue('--bg').trim() : null;
    if (changedScene) stopEffects();
    if (nextBase) {
      link?.remove();
      link = nextBase;
      link.media = 'all';
      loadOptionalFontSheet(fontStylesheet(slug));
    }
    if (changedStyle || currentVariant !== resolved) {
      variantLink?.remove();
      variantLink = nextAlternate ?? null;
      if (variantLink) {
        variantLink.media = 'all';
        variantLink.dataset.variantStylesheet = resolved;
      }
      else stage.removeAttribute('data-variant');
    }
    currentStyle = slug;
    currentVariant = resolved;
    if (view === 'exemplos') currentExample = example;
    stage.dataset.style = slug;
    if (resolved === 'alternate') stage.dataset.variant = resolved;
    specimenPoster.hidden = slug !== '3d-immersive-webgl';
    if (changedView || changedExample || (changedStyle && view !== 'exemplos')) stage.scrollTop = 0;
    commitView(view);
    setRouteHash(slug, view, historyMode);
    store.setStyle(slug);
    if (appearance && !failedAlternate) store.setAppearance(slug, resolved);
    report(failedAlternate ? 'studio.error' : '', failedAlternate ? () => openRoute(slug, view, { appearance: requested, example }) : null);
    refreshThemeDetails();
    updateAppearanceControl();
    $('#start-style-tour-btn').disabled = false;
    $('#appearance-live').textContent = appearanceName(resolved);
    syncCatalogSelection();
    if (changedScene) refreshEffects();
    if (focus) $('#cur-name').focus({ preventScroll: true });
    if (changedStyle) {
      styleTip.hidden = true;
      if (store.isAutoTourEnabled() && !store.hasSeenStyleTour(slug)) {
        showStyleTip(STYLES.find((style) => style.slug === slug));
      }
    }
    restoreReadingPosition?.();
    animateTheme(previousColor);
    return !failedAlternate;
  } catch {
    if (request !== routeRequest) return false;
    if (currentStyle) setRouteHash(currentStyle, currentView, 'replace');
    if (currentView === 'exemplos') examples.show(currentExample);
    updateAppearanceControl();
    report('studio.error', retry);
    return false;
  } finally {
    if (nextBase !== link) nextBase?.remove();
    if (nextAlternate !== variantLink) nextAlternate?.remove();
    if (request === routeRequest) pendingRoute = null;
  }
}

function go(delta) {
  const view = pendingRoute?.view ?? currentView;
  const index = filteredStyles.findIndex((style) => style.slug === (pendingRoute?.slug ?? currentStyle));
  const count = filteredStyles.length;
  if (!count) return;
  const next = index < 0 ? (delta < 0 ? count - 1 : 0) : (index + delta + count) % count;
  void openRoute(filteredStyles[next].slug, view, { example: pendingRoute?.example, historyMode: 'push' });
}

function handleHashChange() {
  const [slug, view, example] = location.hash.slice(1).split('/');
  return openRoute(slug || store.getStyle(), view, { example: example ?? defaultExample });
}

let driverAssets;

function loadTourDriver() {
  if (driverAssets) return driverAssets;
  const controller = new AbortController();
  const script = document.createElement('script');
  script.src = 'vendor/driver.js' + appVersion;
  let stylesheet;
  const loadScript = new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Driver.js unavailable'));
    script.onload = () => {
      if (typeof window.driver?.js?.driver === 'function') resolve(window.driver.js.driver);
      else fail();
    };
    script.onerror = fail;
    controller.signal.addEventListener('abort', fail, { once: true });
    document.head.append(script);
  });
  const loadStylesheet = prepareStylesheet('vendor/driver.css' + appVersion, controller.signal)
    .then((sheet) => { stylesheet = sheet; });
  const timeout = setTimeout(() => controller.abort(), 2000);
  driverAssets = Promise.all([loadScript, loadStylesheet]).then(([createDriver]) => {
    stylesheet.media = 'all';
    return createDriver;
  }).catch(() => {
    controller.abort();
    script.remove();
    // Clean up a sheet that finished just before the script failed.
    void loadStylesheet.then(() => stylesheet.remove()).catch(() => {});
    driverAssets = null;
    return null;
  }).finally(() => {
    clearTimeout(timeout);
    script.onload = script.onerror = null;
  });
  return driverAssets;
}

function welcomeTourSteps() {
  return [
    {
      element: mobileCatalog.matches ? '#toggle' : '#gallery',
      popover: {
        title: t('tour.galleryTitle'),
        description: t('tour.galleryDescription'),
        side: mobileCatalog.matches ? 'bottom' : 'right',
        align: 'start',
      },
    },
    {
      element: '.stage-bar',
      popover: {
        title: t('tour.barTitle'),
        description: t('tour.barDescription'),
        side: 'bottom',
        align: 'center',
      },
    },
    {
      element: '.topbar .nav',
      popover: {
        title: t('tour.viewsTitle'),
        description: t('tour.viewsDescription'),
        side: 'bottom',
        align: 'center',
      },
    },
    {
      element: '#style-skill-link:not([hidden]), .stage-title:has(+ #style-skill-link[hidden])',
      popover: {
        title: t('skill.tourTitle'),
        description: t('skill.tourDescription'),
        side: 'bottom',
        align: 'center',
      },
    },
    {
      element: '#locale-trigger',
      popover: {
        title: t('tour.localeTitle'),
        description: t('tour.localeDescription'),
        side: 'bottom',
        align: 'start',
      },
    },
    {
      element: '#appearance-options',
      popover: {
        title: t('tour.appearanceTitle'),
        description: t('tour.appearanceDescription'),
        side: 'bottom',
        align: 'start',
      },
    },
    {
      element: '#stage',
      popover: {
        title: t('tour.stageTitle'),
        description: t('tour.stageDescription'),
        side: 'top',
        align: 'center',
      },
    },
    {
      element: '#tour-btn',
      popover: {
        title: t('tour.helpTitle'),
        description: t('tour.helpDescription'),
        side: 'bottom',
        align: 'end',
      },
    },
  ];
}

function styleTourStep(style) {
  return {
    element: '.stage-title',
    popover: {
      title: t('tour.styleTitle', { name: style.name }),
      description: t('tour.styleDescription', { description: localizedStyleDescription(style.slug, style.desc) }),
      side: 'bottom',
      onPopoverRender: ({ description }) => appendSkillAction(description, style),
    },
  };
}

function showStyleTip(style) {
  const { title, description, onPopoverRender } = styleTourStep(style).popover;
  $('#style-tip-title').textContent = title;
  const body = $('#style-tip-description');
  body.textContent = description;
  onPopoverRender({ description: body });
  styleTip.hidden = false;
  store.setSeenStyleTour(style.slug);
}

$('#style-tip-close').onclick = () => {
  styleTip.hidden = true;
  $('#cur-name').focus({ preventScroll: true });
};

function openGuideDialog(steps, labels) {
  let index = 0;
  const previous = $('#guide-prev');
  previous.textContent = labels.previous;
  const next = $('#guide-next');
  const description = $('#guide-description');
  const render = () => {
    const popover = steps[index].popover;
    $('#guide-title').textContent = popover.title;
    description.textContent = popover.description;
    popover.onPopoverRender?.({ description });
    previous.hidden = index === 0;
    next.textContent = index === steps.length - 1 ? labels.done : labels.next;
  };
  previous.onclick = () => {
    --index;
    render();
    if (previous.hidden) next.focus();
  };
  next.onclick = () => {
    if (index === steps.length - 1) guideDialog.close();
    else { ++index; render(); }
  };
  render();
  guideDialog.showModal();
  next.focus();
}

$('#guide-close').onclick = () => guideDialog.close();
guideDialog.addEventListener('close', () => $('#tour-btn').focus({ preventScroll: true }));

let tourRequest = 0;
async function startHelpTour(styleOnly, { fromHelp = true } = {}) {
  const request = ++tourRequest;
  if (fromHelp) helpDialog.setAttribute('aria-busy', 'true');
  const createDriver = await loadTourDriver();
  if (request !== tourRequest) return;
  if (fromHelp) {
    if (!helpDialog.open) return;
    helpDialog.removeAttribute('aria-busy');
  } else if (activeDriver || document.querySelector('dialog[open]')) return;
  const style = styleOnly && STYLES.find(({ slug }) => slug === currentStyle);
  const steps = style ? [styleTourStep(style)] : welcomeTourSteps();
  const labels = {
    next: t('tour.next'),
    previous: t('tour.previous'),
    done: t(style ? 'tour.understood' : 'tour.done'),
  };
  helpDialog.close();
  styleTip.hidden = true;
  if (createDriver) {
    try {
      activeDriver = createDriver({
        animate: !reduceMotion.matches,
        showProgress: !style,
        doneBtnText: labels.done,
        nextBtnText: labels.next,
        prevBtnText: labels.previous,
        onDestroyed: () => {
          activeDriver = null;
          $('#tour-btn').focus({ preventScroll: true });
        },
        steps,
      });
      activeDriver.drive();
    } catch {
      activeDriver?.destroy();
      openGuideDialog(steps, labels);
    }
  } else openGuideDialog(steps, labels);
  if (style) store.setSeenStyleTour(style.slug);
  else store.setSeenWelcomeTour();
}

let comparisonRequest = null;
let comparisonScroll;
const comparison = $('#compare-results');
$('#compare-trigger').onclick = async () => {
  const slug = currentStyle;
  if (!appearanceAvailable(slug)) return;
  const request = new AbortController();
  comparisonRequest = request;
  comparisonScroll = { slug, view: currentView, top: stage.scrollTop };
  compareDialog.showModal();
  stopEffects();
  comparison.textContent = t('studio.loading');
  let loaded;
  try {
    if (!variantLink) {
      loaded = await prepareStylesheet(stylesheetUrl(slug, 'alternate'), request.signal);
    }
    if (comparisonRequest !== request) return;
    const files = ['shell.css' + appVersion, 'styles/base.css' + appVersion, 'studio-loaders.css' + appVersion, stylesheetUrl(slug)];
    const fonts = fontStylesheet(slug);
    if (fonts) files.push(fonts);
    const cards = ['default', 'alternate'].map((variant) => {
      const card = document.createElement('section');
      const heading = document.createElement('h3');
      const description = document.createElement('p');
      const open = document.createElement('button');
      const meta = VARIANTS[slug][variant];
      const name = appearanceName(variant);
      heading.textContent = name;
      const style = STYLES.find((item) => item.slug === slug);
      description.textContent = meta.descriptionKey ? t(meta.descriptionKey) : localizedStyleDescription(slug, style.desc);
      open.type = 'button';
      open.className = 'shell-btn';
      open.textContent = t('studio.open');
      open.setAttribute('aria-label', `${open.textContent}: ${name}`);
      open.onclick = () => {
        compareDialog.close();
        void openRoute(slug, currentView, { appearance: variant });
      };
      const stylesheets = variant === 'alternate' ? [...files, stylesheetUrl(slug, variant)] : files;
      card.append(heading, description, open, previewFrame(stage, {
        stylesheets, variant, name, signal: request.signal,
      }));
      return card;
    });
    comparison.replaceChildren(...cards);
  } catch {
    if (comparisonRequest === request) comparison.textContent = t('studio.error');
  } finally {
    loaded?.remove();
  }
};
$('#compare-close').onclick = () => compareDialog.close();
compareDialog.addEventListener('close', () => {
  comparisonRequest?.abort();
  comparisonRequest = null;
  comparison.replaceChildren();
  $('#compare-trigger').focus({ preventScroll: true });
  const saved = comparisonScroll;
  comparisonScroll = null;
  if (saved?.slug === currentStyle && saved.view === currentView) {
    stage.scrollTo({ top: saved.top, behavior: 'instant' });
  }
  void refreshEffects();
});

function updateCatalogLayout() {
  if (mobileCatalog.matches) {
    catalogDialog.append(catalog);
  } else {
    if (catalogDialog.open) catalogDialog.close();
    catalogDialog.after(catalog);
  }
  $('#catalog-close').hidden = !mobileCatalog.matches;
  $('#toggle').setAttribute('aria-expanded', String(catalogDialog.open));
}

mobileCatalog.addEventListener('change', updateCatalogLayout);
updateCatalogLayout();
$('#toggle').addEventListener('click', () => {
  catalogDialog.showModal();
  $('#toggle').setAttribute('aria-expanded', 'true');
  $('#search').focus();
});
function closeCatalog() {
  catalogDialog.close();
  $('#toggle').setAttribute('aria-expanded', 'false');
  $('#toggle').focus({ preventScroll: true });
}
$('#catalog-close').onclick = closeCatalog;
catalogDialog.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { event.preventDefault(); closeCatalog(); }
});
catalogDialog.addEventListener('close', () => $('#toggle').setAttribute('aria-expanded', 'false'));
$('#search').addEventListener('input', renderList);
$('#category').addEventListener('change', renderList);
$('#clear-filters').onclick = () => {
  $('#search').value = '';
  $('#category').value = '';
  renderList();
  $('#search').focus();
};
$('#prev').onclick = () => go(-1);
$('#next').onclick = () => go(1);
list.addEventListener('click', (event) => {
  const anchor = event.target.closest('a[data-slug]');
  if (!anchor || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const focus = catalogDialog.open;
  if (focus) closeCatalog();
  const route = pendingRoute;
  void openRoute(anchor.dataset.slug, route?.view ?? currentView, { example: route?.example, historyMode: 'push', focus });
});

const tabs = [...$$('.nav-tab')];
const chooseTab = (tab) => {
  const route = pendingRoute;
  void openRoute(route?.slug ?? currentStyle, tab.dataset.view, {
    appearance: route?.appearance,
    example: route?.example,
    historyMode: route?.historyMode ?? 'replace',
    focus: route?.focus,
  });
};
tabs.forEach((tab) => {
  tab.addEventListener('click', () => chooseTab(tab));
  tab.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const visibleTabs = tabs.filter((item) => !item.hidden);
    const right = document.documentElement.dir === 'rtl' ? -1 : 1;
    const position = visibleTabs.indexOf(tab);
    const target = { Home: 0, End: visibleTabs.length - 1, ArrowRight: position + right, ArrowLeft: position - right }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = visibleTabs[(target + visibleTabs.length) % visibleTabs.length];
    next.focus();
    chooseTab(next);
  });
});

$('#mock-login').onclick = () => {
  const slug = pendingRoute?.slug ?? currentStyle;
  void openRoute(slug, 'exemplos', {
    appearance: pendingRoute?.appearance, example: 'login', historyMode: 'push',
  });
};

const autoTourToggle = $('#auto-tour-toggle');
$('#tour-btn').onclick = () => {
  ++tourRequest;
  helpDialog.removeAttribute('aria-busy');
  autoTourToggle.checked = store.isAutoTourEnabled();
  helpDialog.showModal();
};
$('#locale-trigger').addEventListener('click', (event) => {
  if ($('#locale-panel').hidden) openSelector('locale-panel', event.currentTarget);
  else closeSelector('locale-panel');
});
$('#appearance-options').addEventListener('change', (event) => {
  const appearance = event.target.value;
  if (appearance === 'default' || appearance === 'alternate') {
    const route = pendingRoute;
    void openRoute(route?.slug ?? currentStyle, route?.view ?? currentView, {
      appearance, example: route?.example, historyMode: route?.historyMode, focus: route?.focus,
    });
  }
});
$('#locale-options').addEventListener('change', (event) => {
  if (event.target.matches('input[name="locale"]')) {
    closeSelector('locale-panel', true);
    void applyLocalePreference(event.target.value);
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.selector')) closeSelector('locale-panel');
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('#locale-panel').hidden) {
    event.preventDefault();
    closeSelector('locale-panel', true);
  }
});
$('#close-help-btn').onclick = $('#dismiss-help-btn').onclick = () => helpDialog.close();
$('#accept-help-btn').onclick = () => {
  store.setAutoTourEnabled(autoTourToggle.checked);
  if (!autoTourToggle.checked) styleTip.hidden = true;
  helpDialog.close();
};
$('#start-style-tour-btn').onclick = () => { void startHelpTour(true); };
$('#start-welcome-tour-btn').onclick = () => { void startHelpTour(false); };

$('#studio-retry').onclick = () => retryAction?.();
const modal = $('#modal');
$('#open-modal').onclick = () => modal.showModal();
$('#close-modal').onclick = () => modal.close();
$('#ok-modal').onclick = () => { modal.close(); report('studio.demo', null, 'demo'); };
stage.addEventListener('submit', (event) => {
  if (event.target.closest('#view-exemplos')) return;
  event.preventDefault();
  report('studio.demo', null, 'demo');
});
stage.addEventListener('click', (event) => {
  if (event.target.closest('button.btn:not([id]):not([type=submit]):not(:disabled)')) report('studio.demo', null, 'demo');
});

stage.querySelectorAll('.card').forEach((card) => { if (!card.hasAttribute('data-label-card')) card.dataset.labelCard = 'cartão'; });
stage.querySelectorAll('.panel').forEach((panel) => { if (!panel.hasAttribute('data-label-panel')) panel.dataset.labelPanel = 'painel'; });
await applyLocalePreference(store.getLocale(), false);
const initialRoute = handleHashChange();
// First visit on this browser: walk the visitor through the studio once.
if (store.shouldOfferWelcomeTour()) {
  void initialRoute.finally(() => setTimeout(() => {
    if (store.shouldOfferWelcomeTour()) void startHelpTour(false, { fromHelp: false });
  }, 600));
}
addEventListener('hashchange', handleHashChange);
addEventListener('languagechange', () => {
  if (store.getLocale() === 'auto') void applyLocalePreference('auto', false);
});
