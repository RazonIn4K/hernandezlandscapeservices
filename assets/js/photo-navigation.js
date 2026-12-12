// Both photo viewers keep the standard controls available alongside swiping.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.23,1,.32,1)';

export function photoNavigation(root, surface, move) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-step]');
    if (button) move(Number(button.dataset.step), event.detail > 0);
  });
  root.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1, false);
  });

  // Let vertical scrolling, zoom and native link activation win over the gesture.
  let start;
  surface.addEventListener('pointerdown', (event) => {
    start = null;
    if (event.pointerType === 'mouse' || !event.isPrimary || event.target.closest('a,button')) return;
    start = event;
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointerup', (event) => {
    if (start?.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > 1.6 * Math.abs(dy)) move(dx < 0 ? 1 : -1, true);
  });
  surface.addEventListener('lostpointercapture', () => { start = null; });
}

// Each instance owns its animations so a rapid second action can supersede the first.
export function photoTransition(surface) {
  let animations = [];
  function clear() {
    for (const animation of animations) animation.cancel();
    surface.style.backgroundImage = '';
    animations = [];
  }
  reduced.addEventListener('change', clear);
  return (previous, image, caption, step, pointer) => {
    clear();
    if (reduced.matches || !pointer || !image.animate || !image.naturalWidth) return;
    if (previous) surface.style.backgroundImage = `url("${previous}")`;
    const slide = image.animate([
      { opacity: previous ? 0 : .65, transform: `translateX(${1.4 * step}%) scale(1.03)` },
      { opacity: 1, transform: 'none' },
    ], { duration: 230, easing: ease });
    const label = caption.animate([
      { opacity: .35, transform: `translateX(${step * 6}px)` },
      { opacity: 1, transform: 'none' },
    ], { duration: 160, easing: ease });
    animations = [slide, label];
    slide.onfinish = () => {
      if (animations[0] === slide) clear();
    };
  };
}
