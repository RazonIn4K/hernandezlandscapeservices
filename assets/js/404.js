// Keep known WordPress links working. Other visitors choose where to go next.
(() => {
  const legacy = ['/gallery/', '/hello-world/', '/category/uncategorized/', '/2024/11/'];
  if (legacy.some((path) => location.pathname.startsWith(path))) {
    location.replace('/#gallery');
  }
})();
