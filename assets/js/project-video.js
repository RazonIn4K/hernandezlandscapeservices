// Keep native controls available even when scripting or clipboard access is off.
(() => {
  const video = document.querySelector('.watch-player video');
  const play = document.querySelector('.watch-play');
  if (video && play) {
    play.hidden = !video.paused;
    play.addEventListener('click', () => {
      video.focus({ preventScroll: true });
      video.play().catch(() => { play.hidden = true; });
    });
    video.addEventListener('play', () => { play.hidden = true; });
    video.addEventListener('ended', () => { play.hidden = false; });
  }

  // The server renders a clean canonical address without tracking parameters.
  const tools = document.querySelector('.watch-tools');
  if (!tools) return;
  const button = tools.querySelector('[data-copy-link]');
  const address = tools.querySelector('input');
  const status = tools.querySelector('[role="status"]');
  const es = document.documentElement.lang === 'es';
  const label = button.textContent;
  let reset;
  button.hidden = false;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(address.value);
      address.hidden = true;
      button.textContent = status.textContent = es ? 'Enlace copiado' : 'Link copied';
      reset = setTimeout(() => {
        button.textContent = label;
        status.textContent = '';
      }, 3000);
    } catch {
      address.hidden = false;
      address.focus();
      address.select();
      status.textContent = es ? 'Copie el enlace seleccionado.' : 'Copy the selected link.';
    }
  });
})();
