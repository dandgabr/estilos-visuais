// Preview a sequence of locally composed blocks after the visitor asks for it.
export default function mount(stage, { strings }) {
  const trigger = stage.querySelector('.hero .btn-primary');
  const heading = stage.querySelector('#view-painel .hero .display');
  const originalContent = [...heading.childNodes];
  const originalLabel = heading.getAttribute('aria-label');
  const title = heading.textContent;
  const characters = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter(document.documentElement.lang).segment(title), ({ segment }) => segment)
    : Array.from(title);
  const blocks = [...stage.querySelectorAll('#view-painel :is(.feature, .panel)')];
  const status = document.createElement('div');
  status.className = 'fx-gen-status';
  status.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  status.append(label);
  const timers = new Set();
  let typingFrame;

  function restoreTitle() {
    if (typingFrame !== undefined) cancelAnimationFrame(typingFrame);
    typingFrame = undefined;
    if (!heading.querySelector('.fx-gen-heading-flow')) return;
    heading.replaceChildren(...originalContent);
    if (originalLabel === null) heading.removeAttribute('aria-label');
    else heading.setAttribute('aria-label', originalLabel);
  }

  function typeTitle() {
    restoreTitle();
    if (!characters.length) return;
    const flow = document.createElement('span');
    const reservation = document.createElement('span');
    const output = document.createElement('span');
    flow.className = 'fx-gen-heading-flow';
    flow.setAttribute('aria-hidden', 'true');
    reservation.className = 'fx-gen-heading-reservation';
    reservation.textContent = title;
    output.className = 'fx-gen-heading-output fx-gen-caret';
    flow.append(reservation, output);
    heading.setAttribute('aria-label', originalLabel ?? title);
    heading.replaceChildren(flow);
    const start = performance.now();
    const interval = Math.min(36, 1450 / characters.length);
    function frame(now) {
      const count = Math.floor((now - start) / interval) + 1;
      if (count >= characters.length) { restoreTitle(); return; }
      output.textContent = characters.slice(0, count).join('');
      typingFrame = requestAnimationFrame(frame);
    }
    typingFrame = requestAnimationFrame(frame);
  }

  function later(action, delay) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      action();
    }, delay);
    timers.add(timer);
  }

  function reset() {
    timers.forEach(clearTimeout);
    timers.clear();
    status.remove();
    status.classList.remove('done');
    blocks.forEach((block) => block.classList.remove('fx-gen-in'));
  }

  function compose() {
    reset();
    typeTitle();
    label.textContent = strings.loading;
    stage.prepend(status);
    blocks.forEach((block, index) => later(() => block.classList.add('fx-gen-in'), index * 120));
    later(() => {
      label.textContent = strings.complete;
      status.classList.add('done');
      later(reset, 1500);
    }, blocks.length * 120);
  }

  typeTitle();
  trigger.addEventListener('click', compose);
  return () => {
    trigger.removeEventListener('click', compose);
    restoreTitle();
    reset();
  };
}
