// Preview a sequence of locally composed blocks after the visitor asks for it.
export default function mount(stage, { strings }) {
  const trigger = stage.querySelector('.hero .btn-primary');
  const blocks = [...stage.querySelectorAll('#view-painel :is(.feature, .panel)')];
  const status = document.createElement('div');
  status.className = 'fx-gen-status';
  status.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  status.append(label);
  const timers = new Set();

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
    label.textContent = strings.loading;
    stage.prepend(status);
    blocks.forEach((block, index) => later(() => block.classList.add('fx-gen-in'), index * 120));
    later(() => {
      label.textContent = strings.complete;
      status.classList.add('done');
      later(reset, 1500);
    }, blocks.length * 120);
  }

  trigger.addEventListener('click', compose);
  return () => {
    trigger.removeEventListener('click', compose);
    reset();
  };
}
