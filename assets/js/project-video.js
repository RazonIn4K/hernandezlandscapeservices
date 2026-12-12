// Keep native controls available even when scripting or clipboard access is off.
(() => {
  const es = document.documentElement.lang === 'es';
  const videos = [...document.querySelectorAll('main .video-wrapper video, main .watch-player video')];
  for (const video of videos) {
    const frame = video.parentElement;
    const card = video.closest('.video-card, .watch-project');
    const play = frame.querySelector('.library-play, .watch-play');
    if (!play || !card) continue;
    const name = video.getAttribute('aria-label') || card.querySelector('.video-meta span:last-child')?.textContent;
    if (!play.hasAttribute('aria-label')) play.setAttribute('aria-label', (es ? 'Reproducir ' : 'Play ') + name);
    play.hidden = !video.paused || video.currentTime > 0;
    play.addEventListener('click', () => {
      video.focus({ preventScroll: true });
      video.play().catch(() => { play.hidden = true; });
    });
    video.addEventListener('play', () => {
      for (const other of videos) {
        if (other !== video && !other.paused) other.pause();
      }
      card.classList.add('is-playing');
      play.hidden = true;
    });
    video.addEventListener('pause', () => card.classList.remove('is-playing'));
    video.addEventListener('ended', () => { play.hidden = false; });
  }

  // The server renders a clean canonical address without tracking parameters.
  const tools = document.querySelector('.watch-tools');
  if (!tools) return;
  const button = tools.querySelector('[data-copy-link]');
  const address = tools.querySelector('input');
  const status = tools.querySelector('[role="status"]');
  const label = button.textContent;
  let reset;
  button.hidden = false;
  button.addEventListener('click', async (event) => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(address.value);
      address.hidden = true;
      button.classList.toggle('copy-pointer', event.detail > 0);
      button.classList.add('copied');
      button.textContent = status.textContent = es ? 'Enlace copiado' : 'Link copied';
      reset = setTimeout(() => {
        button.classList.remove('copied');
        button.textContent = label;
        status.textContent = '';
      }, 3000);
    } catch {
      button.classList.remove('copied');
      button.textContent = label;
      address.hidden = false;
      address.focus();
      address.select();
      status.textContent = es ? 'Copie el enlace seleccionado.' : 'Copy the selected link.';
    }
  });
})();
