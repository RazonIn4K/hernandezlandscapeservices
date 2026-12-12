// The first job and its service link work without JavaScript. No autoplay.
(() => {
  const view = document.querySelector('[data-project-view]');
  if (!view) return;
  const slides = [...view.querySelectorAll('figure')];
  const controls = view.querySelector('.project-controls');
  if (!controls || slides.length < 2) return;

  let current = 0;
  controls.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-step]');
    if (!button) return;
    slides[current].hidden = true;
    current = (current + Number(button.dataset.step) + slides.length) % slides.length;
    slides[current].hidden = false;
  });
  controls.hidden = false;
})();
