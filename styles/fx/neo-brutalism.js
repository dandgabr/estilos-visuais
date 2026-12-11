export default function mount(stage) {
  const badges = stage.querySelectorAll('#view-painel .badge');
  badges.forEach((badge, index) => {
    badge.classList.add(index % 2 === 0 ? 'fx-neo-sticker-left' : 'fx-neo-sticker-right');
  });

  return () => {
    badges.forEach((badge) => {
      badge.classList.remove('fx-neo-sticker-left', 'fx-neo-sticker-right');
    });
  };
}
