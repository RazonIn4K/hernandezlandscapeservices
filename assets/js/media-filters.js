// Read the categories from the static cards. All projects remain accessible without JS.
export function initFilters(library, kind) {
  const filters = library.querySelector('.video-filters');
  const buttons = [...filters.querySelectorAll('[data-filter]')];
  const status = filters.querySelector('[role="status"]');
  const cards = [...library.querySelectorAll('[data-category]')];
  const languages = document.querySelectorAll('#header .lang-link');
  const spanish = document.documentElement.lang === 'es';
  const unit = kind === 'video' ? 'videos' : spanish ? 'fotos' : 'photos';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let feedback = [];

  function reset() {
    feedback.forEach((animation) => animation.cancel());
    feedback = [];
  }
  reduced.addEventListener('change', reset);
  function select(category, fragment = '', pointer = false) {
    const current = buttons.find((button) => button.dataset.filter === category) || buttons[0];
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button === current)));
    const visible = [];
    reset();
    for (const card of cards) {
      card.hidden = current.dataset.filter !== 'all' && !card.dataset.category.split(' ').includes(current.dataset.filter);
      if (card.hidden) card.querySelector('video')?.pause();
      else visible.push(card);
    }
    status.textContent = `${visible.length} ${spanish ? 'de' : 'of'} ${cards.length} ${unit}`;
    languages.forEach((link) => link.setAttribute('href', link.pathname + fragment));

    // Animate only the first row, and leave keyboard navigation immediate.
    if (pointer && !reduced.matches) {
      for (const card of visible.slice(0, 4)) {
        if (!card.animate || card.offsetTop !== visible[0].offsetTop) break;
        feedback.push(card.animate([
          { opacity: .55, transform: 'translateY(7px)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 190, delay: feedback.length * 22, fill: 'backwards', easing: 'cubic-bezier(.23,1,.32,1)' }));
      }
    }
  }

  function readSelection() {
    const hash = location.hash;
    if (hash.startsWith('#service-')) {
      select(hash.slice('#service-'.length), hash);
    } else if (kind === 'photo' && hash.startsWith('#photo-')) {
      select(history.state?.photoFilter, hash);
    } else {
      select('all', document.getElementById(hash.slice(1))?.matches('.video-card') ? hash : '');
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', (event) => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const category = button.dataset.filter;
      const hash = category === 'all' ? '' : '#service-' + category;
      history.replaceState(history.state, '', location.pathname + location.search + hash);
      select(category, hash, event.detail > 0);
    });
  }
  readSelection();
  window.addEventListener('hashchange', readSelection);
  filters.removeAttribute('inert');
}
