import { photoNavigation, photoTransition } from './photo-navigation.js?v=20261212m';

// The first job and its service link work without JavaScript. No autoplay.
function initProjects(view) {
  const slides = [...view.querySelectorAll('figure')];
  const surface = view.querySelector('.project-slides');
  const controls = view.querySelector('.project-controls');
  if (!controls || slides.length < 2) return;

  const transition = photoTransition(surface);
  let shown = 0;
  let requested = 0;
  let request = 0;
  async function move(step, pointer) {
    const token = ++request;
    requested = (requested + step + slides.length) % slides.length;
    if (shown === requested) return;
    const next = slides[requested];
    const image = next.querySelector('img');
    image.loading = 'eager';
    // Leave the old link and photo intact until the next responsive source is ready.
    // On a download failure the new caption, alt text and link are still usable.
    if (image.decode) await image.decode().catch(() => {});
    if (token !== request) return;

    const previous = slides[shown];
    const src = previous.querySelector('img').currentSrc;
    const transferFocus = previous.contains(document.activeElement);
    previous.hidden = true;
    next.hidden = false;
    shown = requested;
    if (transferFocus) next.querySelector('a').focus({ preventScroll: true });
    view.classList.toggle('project-pointer', pointer);
    view.style.setProperty('--project-index', shown);
    transition(src, image, next.querySelector('figcaption'), step, pointer);
  }
  photoNavigation(view, surface, move);
  controls.hidden = false;
}

const view = document.querySelector('[data-project-view]');
if (view) initProjects(view);
