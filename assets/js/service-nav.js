// Shared across the home, project, service and town pages in both languages.
(() => {
  const header = document.querySelector('.site-header');
  const main = document.querySelector('main');
  if (!header || !main) return;

  const spanish = document.documentElement.lang.startsWith('es');
  main.id ||= 'main-content';
  if (!document.querySelector('a.skip-link[href="#main-content"]')) {
    const link = document.createElement('a');
    link.className = 'skip-link';
    link.href = '#main-content';
    link.textContent = spanish ? 'Saltar al contenido principal' : 'Skip to main content';
    document.body.prepend(link);
  }

  const button = header.querySelector('#mobileMenuButton');
  const menu = header.querySelector('#mobileMenu');
  if (!button || !menu) return;

  const desktop = matchMedia('(min-width: 1024px)');
  const label = button.getAttribute('aria-label');
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';

  function setOpen(open, { pointer = false, restore = false } = {}) {
    header.classList.toggle('menu-pointer', pointer);
    button.setAttribute('aria-expanded', String(open));
    // The homepage uses a translated, state-independent "toggle" label.
    if (!button.hasAttribute('data-i18n-aria-label')) {
      const close = spanish ? 'Cerrar menú de navegación' : 'Close navigation menu';
      button.setAttribute('aria-label', open ? close : label);
    }
    if (restore) button.focus({ preventScroll: true });
    menu.inert = !open;
    menu.classList.toggle('hidden', !open);
    menu.setAttribute('aria-hidden', String(!open));
    if (open) {
      menu.scrollTop = 0;
      menu.querySelector('a')?.focus({ preventScroll: true });
    }
  }

  function toggle(event) {
    setOpen(!isOpen(), { pointer: event?.detail > 0, restore: isOpen() });
  }

  window.toggleMobileMenu = toggle;
  setOpen(false);
  button.addEventListener('click', toggle);
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  function dismissOutside({ target }) {
    if (isOpen() && !menu.contains(target) && !button.contains(target)) setOpen(false);
  }
  document.addEventListener('click', dismissOutside);
  document.addEventListener('focusin', dismissOutside);
  document.addEventListener('keydown', (event) => {
    if (isOpen() && event.key === 'Escape') setOpen(false, { restore: true });
  });
  desktop.addEventListener('change', () => {
    if (desktop.matches && isOpen()) setOpen(false);
  });
  window.addEventListener('pagehide', () => setOpen(false));
})();
