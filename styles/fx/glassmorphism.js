export default function mount(stage) {
  let currentCard = null;
  let frame = 0;
  let pointer = null;

  function clearHighlight() {
    currentCard?.classList.remove('fx-glass-highlight');
    currentCard?.style.removeProperty('--glass-specular-x');
    currentCard?.style.removeProperty('--glass-specular-y');
    currentCard = null;
  }

  function paint() {
    frame = 0;
    const card = pointer.target.closest('#view-painel .card');
    if (card !== currentCard) clearHighlight();
    if (!card) return;

    currentCard = card;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (pointer.clientX - rect.left) / rect.width * 100;
    const y = (pointer.clientY - rect.top) / rect.height * 100;
    card.style.setProperty('--glass-specular-x', `${x.toFixed(1)}%`);
    card.style.setProperty('--glass-specular-y', `${y.toFixed(1)}%`);
    card.classList.add('fx-glass-highlight');
  }

  function move(event) {
    if (event.pointerType === 'touch') return;
    pointer = event;
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function leave() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = null;
    clearHighlight();
  }

  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerleave', leave);

  return () => {
    stage.removeEventListener('pointermove', move);
    stage.removeEventListener('pointerleave', leave);
    leave();
  };
}
