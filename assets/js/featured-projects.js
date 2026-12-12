import { photoNavigation, photoTransition, pointerClick } from './photo-navigation.js?v=20261212p';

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

// The deep link still leads to the inline player if dialog support is absent.
// Reuse the actual player so language, captions and playback position stay intact.
function initCrewFilm() {
  const trigger = document.querySelector('.crew-watch');
  const film = document.getElementById('crew-film');
  const video = document.querySelector('#meet-the-crew video');
  if (!trigger || !film?.showModal || !video) return;

  const home = video.parentElement;
  const screen = film.querySelector('.crew-screen');
  const error = film.querySelector('.crew-error');
  const chapters = [...film.querySelectorAll('[data-at]')];
  const starts = chapters.map((button) => Number(button.dataset.at));
  let current = 0;
  let pending = null;

  function updateScene() {
    if (!film.open || pending !== null) return;
    const time = video.currentTime;
    let index = 0;
    while (index + 1 < starts.length && time >= starts[index + 1]) index++;
    if (current !== index) {
      chapters[current].removeAttribute('aria-current');
      chapters[current].style.removeProperty('--played');
      chapters[index].setAttribute('aria-current', 'true');
      current = index;
    }
    const end = starts[index + 1] ?? video.duration;
    if (end > starts[index]) {
      const progress = (time - starts[index]) / (end - starts[index]);
      chapters[index].style.setProperty('--played', Math.min(1, Math.max(0, progress)));
    }
  }

  function play() {
    error.hidden = true;
    // A single direct source makes network failures observable on Chromium,
    // which can otherwise leave play() pending after exhausting <source> tags.
    if (!video.readyState && !video.src) {
      video.src = video.querySelector('source').src;
    } else if (video.error || video.networkState === video.NETWORK_NO_SOURCE) {
      video.load();
    }
    // Native controls remain available when a browser denies scripted playback.
    video.play().catch(() => {
      if (film.open && (video.error || video.networkState === video.NETWORK_NO_SOURCE)) failed();
    });
  }

  function seek() {
    if (pending === null || !video.readyState) return;
    video.currentTime = pending;
    pending = null;
    updateScene();
  }

  function restore() {
    if (film.open || video.parentElement !== screen) return;
    pending = null;
    video.pause();
    home.prepend(video);
    error.hidden = true;
  }

  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', film.id);
  trigger.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const pointer = pointerClick(event);
    film.classList.toggle('film-pointer', pointer);
    film.classList.toggle('scene-pointer', pointer);
    // Safari doesn't always focus a tapped link before saving dialog focus.
    trigger.focus({ preventScroll: true });
    film.showModal();
    event.preventDefault();
    for (const other of document.querySelectorAll('main video')) {
      if (other !== video && !other.paused) other.pause();
    }
    if (!video.poster && video.dataset.poster) video.poster = video.dataset.poster;
    screen.append(video);
    if (video.ended) video.currentTime = 0;
    updateScene();
    play();
  });

  for (const [index, button] of chapters.entries()) {
    button.addEventListener('click', (event) => {
      film.classList.toggle('scene-pointer', pointerClick(event));
      pending = starts[index];
      seek();
      play();
    });
  }
  video.addEventListener('loadedmetadata', seek);
  video.addEventListener('timeupdate', updateScene);
  video.addEventListener('seeked', updateScene);
  function failed() {
    pending = null;
    if (film.open) error.hidden = false;
  }
  video.addEventListener('error', failed);

  film.addEventListener('click', (event) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.target === film || event.target.closest('.crew-close, a')) {
      film.close();
      restore();
    }
  });
  film.addEventListener('close', restore);
  window.addEventListener('pagehide', () => {
    if (film.open) film.close();
    restore();
  });
}

initCrewFilm();
