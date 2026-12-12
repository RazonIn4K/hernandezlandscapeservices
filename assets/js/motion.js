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

    // The first observation includes layout bounds. Reading them here avoids
    // a synchronous layout on load and leaves visible or restored sections alone.
    try {
      observer = new IntersectionObserver((entries) => {
        for (const { target, isIntersecting, rootBounds, boundingClientRect } of entries) {
          if (target.classList.contains('active')) continue;
          if (!isIntersecting && rootBounds && boundingClientRect.top >= rootBounds.bottom) {
            target.classList.add('reveal-pending');
          } else {
            reveal(target);
          }
        }
      });
      elements.forEach((element) => observer.observe(element));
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
