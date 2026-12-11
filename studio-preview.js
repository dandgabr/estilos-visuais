// Each specimen gets its own document so the existing #stage cascade stays isolated.
export function previewFrame(stage, { stylesheets, variant, name, signal }) {
  const preview = document.implementation.createHTMLDocument();
  preview.documentElement.lang = document.documentElement.lang;
  preview.documentElement.dir = document.documentElement.dir;

  for (const href of stylesheets) {
    const sheet = preview.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = new URL(href, document.baseURI).href;
    preview.head.append(sheet);
  }

  const specimen = preview.importNode(stage, true);
  const exampleVisible = stage.querySelector('#view-exemplos:not([hidden])') !== null;
  const fields = [...stage.querySelectorAll('#view-exemplos input:not(#example-password)')];
  specimen.querySelectorAll('#view-exemplos input:not(#example-password)').forEach((field, index) => {
    if (field.type === 'checkbox') field.toggleAttribute('checked', fields[index].checked);
    else field.setAttribute('value', fields[index].value);
  });
  const password = specimen.querySelector('#example-password');
  if (password) {
    password.type = 'password';
    password.removeAttribute('value');
    specimen.querySelector('#example-reveal').removeAttribute('checked');
  }
  specimen.dataset.preview = '';
  if (exampleVisible) specimen.dataset.previewExample = '';
  specimen.dataset.motionActive = 'false';
  specimen.removeAttribute('style');
  if (variant === 'alternate') specimen.dataset.variant = variant;
  else specimen.removeAttribute('data-variant');
  for (const node of [...specimen.children]) {
    if (!node.matches('.app, .fx-3d-poster')) node.remove();
  }
  specimen.querySelectorAll('dialog, script, [data-preview-exclude]').forEach((node) => node.remove());
  specimen.querySelectorAll('[href], [style], [data-motion-visible]').forEach((node) => {
    node.removeAttribute('href');
    node.removeAttribute('data-motion-visible');
    // The authored markup uses fixed layout values. Drop transient styles from effects.
    for (const property of ['transform', 'opacity', 'translate', 'rotate', 'scale']) {
      node.style.removeProperty(property);
    }
  });
  preview.body.append(specimen);
  const frame = document.createElement('iframe');
  frame.title = name;
  frame.setAttribute('aria-hidden', 'true');
  // The parent may measure example previews. Scripts and form submission stay sandboxed.
  frame.setAttribute('sandbox', exampleVisible ? 'allow-same-origin' : '');
  frame.inert = true;
  frame.tabIndex = -1;
  if (exampleVisible) frame.addEventListener('load', () => {
    if (signal?.aborted) return;
    const previewStage = frame.contentDocument?.querySelector('#stage');
    if (!previewStage) return;
    const resize = () => { frame.style.height = `${Math.ceil(previewStage.getBoundingClientRect().height) + 2}px`; };
    const observer = new ResizeObserver(resize);
    observer.observe(previewStage);
    signal?.addEventListener('abort', () => observer.disconnect(), { once: true });
    resize();
  }, { once: true });
  frame.srcdoc = '<!doctype html>' + preview.documentElement.outerHTML;
  return frame;
}
