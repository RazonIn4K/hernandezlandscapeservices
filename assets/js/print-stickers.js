
(() => {
  const sheet = document.querySelector('.sheet');
  const label = document.getElementById('label');
  const print = document.querySelector('.controls button');
  for (let i = 0; i < 30; i++) sheet.append(label.content.cloneNode(true));

  // Print only when every copy of the local code is ready.
  Promise.all([...sheet.querySelectorAll('img')].map((image) => image.decode())).then(() => {
    print.disabled = false;
    print.addEventListener('click', () => window.print());
  }).catch(() => {
    document.querySelector('[role="status"]').textContent =
      'The contact code could not load. Reload this page before printing.';
  });
})();
