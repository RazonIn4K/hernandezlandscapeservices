// Keep native controls available even when scripting or clipboard access is off.
(() => {
  const es = document.documentElement.lang === 'es';
  const videos = [...document.querySelectorAll('main .video-wrapper video, main .watch-player video')];
  let stopPrevious;
  for (const video of videos) {
    const frame = video.parentElement;
    const card = video.closest('.video-card, .watch-project');
    const play = frame.querySelector('.library-play, .watch-play');
    if (!play || !card) continue;
    const name = video.getAttribute('aria-label') || card.querySelector('.video-meta span:last-child')?.textContent;
    if (!play.hasAttribute('aria-label')) play.setAttribute('aria-label', (es ? 'Reproducir ' : 'Play ') + name);
    play.hidden = !video.paused || video.currentTime > 0;

    // A paused download can still occupy a connection and stall the next clip.
    // Keep the inline crew film and fully buffered videos ready for instant replay.
    const source = video.querySelector('source');
    let resume;
    function stopOnSwitch() {
      video.pause();
      card.classList.remove('is-playing');
      if (!source || !card.closest('.video-grid') || video.ended || video.preload !== 'none') return;
      const buffered = video.buffered;
      if (buffered.length === 1 && buffered.start(0) <= 0.05 && buffered.end(0) >= video.duration - 0.05) return;
      if (video.readyState >= video.HAVE_METADATA) {
        resume = { time: video.currentTime, rate: video.playbackRate };
      }
      // Leave the poster and Play button in place. WebKit can immediately
      // refetch a source left attached during load(), even with preload=none.
      video.controls = false;
      video.removeAttribute('src');
      source.remove();
      video.load();
      play.hidden = false;
    }

    video.addEventListener('loadedmetadata', () => {
      if (!resume) return;
      video.playbackRate = resume.rate;
      if (resume.time && !video.currentTime) video.currentTime = resume.time;
      resume = null;
    });
    play.addEventListener('click', () => {
      if (source && !source.parentNode) {
        video.prepend(source);
        video.controls = true;
      }
      video.focus({ preventScroll: true });
      video.play().catch((error) => {
        if (error.name !== 'AbortError') play.hidden = true;
      });
    });
    video.addEventListener('play', () => {
      if (video.paused) return;
      if (stopPrevious && stopPrevious !== stopOnSwitch) stopPrevious();
      stopPrevious = stopOnSwitch;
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
