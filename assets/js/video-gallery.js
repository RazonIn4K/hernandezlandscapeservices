(() => {
  const library = document.querySelector('.project-library');
  if (!library) return;
  const videos = [...library.querySelectorAll('.video-grid video')];
  const filters = library.querySelector('.video-filters');
  const buttons = [...filters.querySelectorAll('[data-filter]')];
  const status = filters.querySelector('[role="status"]');
  const links = document.querySelectorAll('#header .lang-link');
  const es = document.documentElement.lang === 'es';

  // A language switch keeps the selected service or the linked job. Without
  // JavaScript, all clips and service links remain available on both pages.
  function select(category, hash) {
    const current = buttons.find((button) => button.dataset.filter === category) || buttons[0];
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button === current)));
    let visible = 0;
    for (const video of videos) {
      const card = video.closest('.video-card');
      card.hidden = current.dataset.filter !== 'all' && current.dataset.filter !== card.dataset.category;
      if (!card.hidden) visible++;
      else if (!video.paused) video.pause();
    }
    status.textContent = es ? `${visible} de ${videos.length} videos` : `${visible} of ${videos.length} videos`;
    links.forEach((link) => link.setAttribute('href', link.pathname + (hash ? '#' + hash : '')));
  }

  function readSelection() {
    const hash = location.hash.slice(1);
    if (hash.startsWith('service-')) {
      select(hash.slice('service-'.length), hash);
    } else {
      const card = document.getElementById(hash);
      select('all', card?.classList.contains('video-card') ? hash : '');
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const category = button.dataset.filter;
      const hash = category === 'all' ? '' : '#service-' + category;
      history.replaceState(history.state, '', location.pathname + location.search + hash);
      select(category, hash.slice(1));
    });
  }
  readSelection();
  window.addEventListener('hashchange', readSelection);
  filters.hidden = false;

  function loadPoster(video) {
    if (!video.dataset.poster) return;
    video.poster = video.dataset.poster;
    video.removeAttribute('data-poster');
    observer?.unobserve(video);
  }

  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) loadPoster(entry.target);
      }
    }, { rootMargin: '600px 0px' })
    : null;

  for (const video of videos) {
    const card = video.closest('.video-card');
    video.addEventListener('play', () => {
      for (const other of videos) {
        if (other !== video && !other.paused) other.pause();
      }
      card.classList.add('is-playing');
    });
    video.addEventListener('pause', () => card.classList.remove('is-playing'));
    if (!video.dataset.poster) continue;
    if (!observer) loadPoster(video);
    else {
      observer.observe(video);
      video.addEventListener('focus', () => loadPoster(video), { once: true });
    }
  }
})();
