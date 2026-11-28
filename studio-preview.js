// Each specimen gets its own document so the existing #stage cascade stays isolated.
export function previewFrame(stage, { stylesheets, variant, name }) {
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
  specimen.dataset.preview = '';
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
  frame.setAttribute('sandbox', '');
  frame.inert = true;
  frame.tabIndex = -1;
  frame.srcdoc = '<!doctype html>' + preview.documentElement.outerHTML;
  return frame;
}
