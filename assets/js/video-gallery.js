import { initFilters } from './media-filters.js?v=20261212m';

(() => {
  const library = document.querySelector('.project-library');
  if (!library) return;
  const videos = [...library.querySelectorAll('.video-grid video')];
  initFilters(library, 'video');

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
    if (!video.dataset.poster) continue;
    if (!observer) loadPoster(video);
    else {
      observer.observe(video);
      video.addEventListener('focus', () => loadPoster(video), { once: true });
    }
  }
})();
