// Anchor the viewport-sized effect without reserving space above the content.
export function mountStickyLayer(stage, layer) {
  const viewport = document.createElement('div');
  viewport.setAttribute('aria-hidden', 'true');
  Object.assign(viewport.style, {
    position: 'sticky',
    insetBlockStart: '0',
    pointerEvents: 'none',
    overflow: 'hidden',
  });
  const resize = () => {
    const height = stage.clientHeight;
    viewport.style.blockSize = `${height}px`;
    viewport.style.marginBlockEnd = `-${height}px`;
  };
  layer.style.position = 'absolute';
  viewport.append(layer);
  stage.prepend(viewport);
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  return () => {
    observer.disconnect();
    viewport.remove();
  };
}
