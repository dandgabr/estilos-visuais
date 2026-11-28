// The transcript remains readable while the ornamental caret plays beside it.
export default function mount(stage) {
  const heading = stage.querySelector('.display');
  if (!heading) return;
  const cursor = document.createElement('span');
  cursor.className = 'tui-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  heading.append(cursor);
  return () => cursor.remove();
}
