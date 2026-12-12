import { initFilters } from './media-filters.js?v=20261212n';
import { photoNavigation, photoTransition } from './photo-navigation.js?v=20261212m';

const library = document.querySelector('#recent-projects');
const viewer = document.querySelector('.photo-viewer');
initFilters(library, 'photo');

// Original files remain normal links if dialog support or JavaScript isn't available.
if (viewer?.showModal) {
  const cards = [...library.querySelectorAll('[data-photo]')];
  const stage = viewer.querySelector('.viewer-stage');
  const originalLabel = viewer.querySelector('[data-viewer-original]');
  const original = document.createElement('a');
  original.className = 'viewer-original';
  const caption = viewer.querySelector('.viewer-caption');
  const transition = photoTransition(stage);
  const spanish = document.documentElement.lang === 'es';
  let group = [];
  let index = 0;
  let request = 0;
  let origin;
  let pushed = false;

  async function display(card, step, pointer) {
    const token = ++request;
    const link = card.querySelector('a');
    const thumb = link.querySelector('img');
    const image = new Image();
    image.alt = thumb.alt;
    image.src = link.href;
    stage.setAttribute('aria-busy', 'true');
    original.href = link.href;
    if (!original.isConnected) {
      originalLabel.replaceWith(original);
      original.append(originalLabel);
    }
    const number = `${index + 1} ${spanish ? 'de' : 'of'} ${group.length}`;
    const text = `${number} · ${card.querySelector('h3').textContent}`;
    // Reuse the thumbnail on first open. Never stretch or crop the original.
    if (!stage.firstChild && thumb.naturalWidth) {
      const preview = new Image();
      preview.src = thumb.currentSrc;
      preview.alt = thumb.alt;
      stage.append(preview);
    }

    try {
      await image.decode();
    } catch {
      if (token !== request) return;
      image.src = thumb.currentSrc || thumb.src;
    }
    if (token !== request || !viewer.open) return;
    const previous = stage.querySelector('img')?.src;
    stage.replaceChildren(image);
    stage.setAttribute('aria-busy', 'false');
    caption.textContent = text;
    transition(step ? previous : '', image, caption, step, pointer);
  }

  function open(card, pointer) {
    if (card.hidden) return;
    origin = card.querySelector('a');
    group = cards.filter((item) => !item.hidden);
    index = group.indexOf(card);
    viewer.classList.toggle('viewer-pointer', pointer);
    if (!viewer.open) viewer.showModal();
    display(card, 0, false);
  }

  function move(step, pointer) {
    index = (index + step + group.length) % group.length;
    const card = group[index];
    history.replaceState(history.state, '', '#photo-' + card.dataset.photo);
    display(card, step, pointer);
  }
  photoNavigation(viewer, stage, move);

  library.addEventListener('click', (event) => {
    const link = event.target.closest('.gallery-photo');
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const card = link.closest('[data-photo]');
    const photoFilter = library.querySelector('[aria-pressed="true"]').dataset.filter;
    // A single Back closes the viewer even after paging through several photos.
    history.pushState({ photoFilter }, '', '#photo-' + card.dataset.photo);
    pushed = true;
    open(card, event.detail > 0);
  });

  function close() {
    if (pushed) {
      history.back();
    } else {
      history.replaceState(history.state, '', location.pathname + location.search + '#recent-projects');
      viewer.close();
    }
  }
  viewer.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  viewer.addEventListener('click', (event) => {
    if (event.target === viewer || event.target.closest('[data-close]')) close();
  });
  viewer.addEventListener('close', () => {
    if (viewer.open) return;
    ++request;
    stage.replaceChildren();
    caption.textContent = '';
    origin?.focus({ preventScroll: pushed });
    pushed = false;
  });

  function readPhoto() {
    const card = cards.find((item) => '#photo-' + item.dataset.photo === location.hash);
    if (card) open(card, false);
    else if (viewer.open) viewer.close();
  }
  window.addEventListener('hashchange', readPhoto);
  readPhoto();
  // Initial fragment scrolling in WebKit and Chromium can move focus back to
  // the document after showModal(). Keep the close button reachable on load.
  if (viewer.open) {
    window.addEventListener('load', () => {
      if (viewer.open && document.activeElement === document.body) {
        viewer.querySelector('[data-close]').focus({ preventScroll: true });
      }
    }, { once: true });
  }
}
