// The projector wash is decorative. CSS animates its compositor layer.
export default function mount(stage) {
  const projection = document.createElement('div');
  projection.className = 'fx-psych-light';
  projection.setAttribute('aria-hidden', 'true');
  stage.prepend(projection);
  return () => projection.remove();
}
