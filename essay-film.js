// Keep the text available without JavaScript. Contact YouTube only on request.
(() => {
  let current;
  function close() {
    if (!current) return;
    current.box.remove();
    current.link.setAttribute('aria-expanded', 'false');
    current.link.querySelector('span').textContent = 'Watch';
    current.link.setAttribute('aria-label', current.label);
    current = null;
  }
  for (const link of document.querySelectorAll('a.watch-essay')) {
    const id = link.dataset.film;
    const host = link.closest('.article-header');
    if (!host || !/^[\w-]{11}$/.test(id)) continue;
    link.setAttribute('aria-expanded', 'false');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      const same = current?.link === link;
      close();
      if (same) return;
      const box = document.createElement('div');
      box.className = 'essay-screen';
      const frame = document.createElement('iframe');
      const label = link.getAttribute('aria-label');
      frame.title = label;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.allow = "autoplay 'none'; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?playsinline=1&rel=0&autoplay=0';
      const fallback = document.createElement('a');
      fallback.href = link.href;
      fallback.target = '_blank';
      fallback.rel = 'noopener noreferrer';
      fallback.textContent = 'Open on YouTube ↗';
      box.append(frame, fallback);
      host.append(box);
      current = { link, box, label };
      link.setAttribute('aria-expanded', 'true');
      link.setAttribute('aria-label', 'Close video');
      link.querySelector('span').textContent = 'Close';
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && current) {
      current.link.focus();
      close();
    }
  });
  window.addEventListener('pagehide', close);
})();
