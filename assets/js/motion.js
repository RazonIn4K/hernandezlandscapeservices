(() => {
  function initReveal() {
    const selector = '.reveal, .reveal-left, .reveal-right';
    const elements = [...document.querySelectorAll(selector)];
    if (!elements.length) return;

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let observer;
    function reveal(element) {
      element.classList.add('active');
      observer?.unobserve(element);
    }
    function showAll() {
      observer?.disconnect();
      elements.forEach((element) => {
        element.classList.remove('reveal-pending');
        element.classList.add('active');
      });
    }
    if (motion.matches || !('IntersectionObserver' in window)) return showAll();

    // Read geometry together. Never hide anything that has already been painted in view.
    const belowFold = elements.filter((element) => element.getBoundingClientRect().top >= innerHeight);
    try {
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) if (entry.isIntersecting) reveal(entry.target);
      });
      for (const element of belowFold) {
        observer.observe(element);
        element.classList.add('reveal-pending');
      }
      document.addEventListener('focusin', ({ target }) => {
        for (let el = target.closest(selector); el; el = el.parentElement?.closest(selector)) {
          el.classList.remove('reveal-pending');
          reveal(el);
        }
      });
      motion.addEventListener('change', showAll, { once: true });
      window.addEventListener('beforeprint', showAll, { once: true });
    } catch {
      showAll();
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReveal, { once: true });
  } else {
    initReveal();
  }
})();
