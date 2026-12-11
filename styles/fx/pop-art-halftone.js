// Shift the Ben-Day screen like a slightly misregistered print layer.
export default function mount(stage) {
  function move(event) {
    const rect = stage.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - .5) * 8;
    const y = ((event.clientY - rect.top) / rect.height - .5) * 8;
    stage.style.setProperty('--bended-shift-x', `${x.toFixed(1)}px`);
    stage.style.setProperty('--bended-shift-y', `${y.toFixed(1)}px`);
  }

  function reset() {
    stage.style.removeProperty('--bended-shift-x');
    stage.style.removeProperty('--bended-shift-y');
  }

  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerleave', reset);
  return () => {
    stage.removeEventListener('pointermove', move);
    stage.removeEventListener('pointerleave', reset);
    reset();
  };
}
