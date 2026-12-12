import { initFilters } from './media-filters.js?v=20261212n';
import { photoNavigation, photoTransition, pointerClick } from './photo-navigation.js?v=20261212p';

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
  const zoom = viewer.querySelector('.viewer-zoom');
  const resetZoom = initPhotoZoom(stage, zoom, spanish);
  let group = [];
  let index = 0;
  let request = 0;
  let origin;
  let pushed = false;

  async function display(card, step, pointer) {
    const token = ++request;
    resetZoom();
    zoom.disabled = true;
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
    zoom.disabled = false;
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
    open(card, pointerClick(event));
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
    resetZoom();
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

// The original fits by default. In detail view, let the browser scroll the photo,
// including on touch screens. Zooming never edits a URL or changes the filter.
function initPhotoZoom(stage, control, spanish) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const zoomed = () => stage.classList.contains('is-zoomed');
  let animation;
  let drag;
  let skipClick = false;
  let size;

  function label(active) {
    const text = active
      ? (spanish ? 'Ver foto completa' : 'Fit full photo')
      : (spanish ? 'Ampliar foto' : 'Zoom in');
    control.setAttribute('aria-label', text);
    control.title = text;
  }

  function reset() {
    animation?.cancel();
    drag = null;
    size = null;
    stage.classList.remove('is-zoomed', 'is-dragging');
    stage.removeAttribute('tabindex');
    stage.style.removeProperty('--photo-w');
    stage.style.removeProperty('--photo-h');
    stage.scrollTo(0, 0);
    label(false);
  }

  // Account for both portrait and landscape letterboxing. Animate only the
  // image between the two fitted rectangles, never the caption or controls.
  function frame(image) {
    const rect = image.getBoundingClientRect();
    return {
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
      scale: Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight),
    };
  }

  function toggle(event) {
    const image = stage.querySelector('img');
    if (!image?.naturalWidth || control.disabled) return;

    const from = frame(image);
    const active = zoomed();
    const pointer = pointerClick(event);
    reset();
    if (!active) {
      const rect = stage.getBoundingClientRect();
      const scale = 2 * Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
      const atPoint = pointer && event.currentTarget === stage;
      const x = atPoint ? event.clientX - rect.left - rect.width / 2 : 0;
      const y = atPoint ? event.clientY - rect.top - rect.height / 2 : 0;
      size = [rect.width, rect.height];
      stage.style.setProperty('--photo-w', Math.round(image.naturalWidth * scale) + 'px');
      stage.style.setProperty('--photo-h', Math.round(image.naturalHeight * scale) + 'px');
      stage.classList.add('is-zoomed');
      stage.tabIndex = 0;
      stage.scrollTo((stage.scrollWidth - stage.clientWidth) / 2 + x,
        (stage.scrollHeight - stage.clientHeight) / 2 + y);
      label(true);
      if (!pointer) stage.focus({ preventScroll: true });
    }

    if (!pointer || reduce.matches || !image.animate) return;
    const to = frame(image);
    animation = image.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.scale / to.scale})` },
      { transform: 'none' },
    ], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
  }

  // Some browsers advance the page instead of panning a focused region.
  stage.addEventListener('keydown', (event) => {
    if (!zoomed() || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    if (!dx && !dy) return;
    event.preventDefault();
    stage.scrollBy(dx * 48, dy * 48);
  });
  control.addEventListener('click', toggle);
  stage.addEventListener('click', (event) => {
    if (skipClick || event.defaultPrevented) return;
    toggle(event);
  });
  stage.addEventListener('pointerdown', (event) => {
    skipClick = false;
    if (!event.isPrimary || event.button || !zoomed() || event.pointerType !== 'mouse') return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    if (!skipClick && Math.hypot(dx, dy) < 4) return;
    skipClick = true;
    stage.classList.add('is-dragging');
    stage.scrollTo(drag.left + dx, drag.top + dy);
  });
  stage.addEventListener('lostpointercapture', () => {
    stage.classList.remove('is-dragging');
    drag = null;
  });
  stage.addEventListener('dragstart', (event) => event.preventDefault());
  reduce.addEventListener('change', () => animation?.cancel());
  window.addEventListener('resize', () => {
    if (!size) return;
    const rect = stage.getBoundingClientRect();
    if (Math.abs(rect.width - size[0]) > 1 || Math.abs(rect.height - size[1]) > 1) reset();
  });
  label(false);
  return reset;
}
