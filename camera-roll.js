const roll = document.querySelector('#camera-roll');
if (roll) {
  const form = roll.querySelector('form');
  const input = form.querySelector('input');
  const submit = form.querySelector('button');
  const error = roll.querySelector('#camera-error');
  const status = roll.querySelector('#camera-status');
  const track = roll.querySelector('#camera-track');
  const veil = roll.querySelector('.camera-veil');
  const close = roll.querySelector('.camera-close');
  const controls = roll.querySelector('.scroll-controls');
  const hint = roll.querySelector('#camera-hint');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pending = false;

  // Souvenirs come only from the public drawings, never from the locked roll.
  const editions = [
    ['san-francisco', 'San Francisco'],
    ['nyc', 'New York'],
    ['boston', 'Boston'],
    ['nyu', 'Washington Square'],
    ['venice', 'Venice Beach'],
    ['silver-spring', 'Silver Spring']
  ];
  const shutter = veil.querySelector('.shutter');
  const print = veil.querySelector('.instant-print');
  const save = veil.querySelector('.save-print');
  const bulb = shutter.querySelector('.bulb');
  const glint = shutter.querySelector('.lens-light');
  const ease = getComputedStyle(roll).getPropertyValue('--ease-out').trim();
  let edition = 0;
  let generation = 0;

  // Play one short scene as the invitation comes into view. The poster
  // stays in place if the browser limits data, motion or inline playback.
  const film = print.querySelector('.bay-film');
  let inView = false;
  function syncFilm() {
    if (!inView || document.hidden || reduced.matches || navigator.connection?.saveData ||
        roll.dataset.cameraState !== 'locked' || veil.classList.contains('has-print')) {
      film.pause();
      return;
    }
    if (!film.src) film.src = film.dataset.src;
    film.muted = true;
    film.play().catch(() => {});
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .35;
      syncFilm();
    }, { threshold: .35 });
    observer.observe(veil.querySelector('.instant-scene'));
    document.addEventListener('visibilitychange', syncFilm);
    reduced.addEventListener('change', syncFilm);
  }

  function flash() {
    if (reduced.matches) return;
    bulb.getAnimations().forEach(animation => animation.cancel());
    bulb.animate([{ opacity: 0 }, { opacity: .95, offset: .18 }, { opacity: 0 }], { duration: 250 });
    shutter.animate([{ scale: '1' }, { scale: '.94', offset: .25 }, { scale: '1' }], { duration: 250, easing: ease });
  }

  function resetPrint() {
    generation++;
    save.hidden = true;
    if (save.href) URL.revokeObjectURL(save.href);
    save.removeAttribute('href');
    veil.classList.remove('has-print');
    print.querySelector('span').textContent = editions[0][1];
    print.getAnimations().forEach(animation => animation.cancel());
  }

  async function makePrint() {
    const id = ++generation;
    const index = edition++ % editions.length;
    const [slug, place] = editions[index];
    const picture = new Image();
    picture.src = '/images/notebook/' + slug + '.webp';
    flash();
    save.hidden = true;
    if (save.href) URL.revokeObjectURL(save.href);
    save.removeAttribute('href');
    try {
      await picture.decode();
      if (generation !== id) return;
      print.querySelector('img').src = picture.src;
      print.querySelector('span').textContent = place;
      film.pause();
      veil.classList.add('has-print');
      status.textContent = 'Your souvenir print of ' + place + ' is ready.';
      print.getAnimations().forEach(animation => animation.cancel());
      if (!reduced.matches) {
        print.animate([
          { transform: 'translate(-45%,-14%) rotate(-9deg) scale(.92)', opacity: 0 },
          { transform: 'translate(-34%,31%) rotate(-5deg)', opacity: 1, offset: .45 },
          { transform: 'translate(5%,15%) rotate(8deg)', opacity: 1 }
        ], { duration: 500, easing: ease });
      }
      // Render the paper border and caption into the keepsake itself.
      const sheet = document.createElement('canvas');
      sheet.width = 1200;
      sheet.height = 1600;
      const pen = sheet.getContext('2d');
      pen.fillStyle = '#fffef8';
      pen.fillRect(0, 0, sheet.width, sheet.height);
      pen.fillStyle = '#f2eee4';
      pen.fillRect(64, 64, 1072, 1072);
      const scale = 1030 / Math.max(picture.naturalWidth, picture.naturalHeight);
      const w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
      pen.globalCompositeOperation = 'multiply';
      pen.drawImage(picture, 600 - w / 2, 600 - h / 2, w, h);
      pen.globalCompositeOperation = 'source-over';
      pen.fillStyle = '#37362f';
      pen.textAlign = 'center';
      pen.font = 'italic 96px "Instrument Serif", Georgia, serif';
      pen.fillText(place, 600, 1250, 1050);
      pen.font = '50px "Geist", sans-serif';
      pen.fillText('Thanks for being my friend.', 600, 1354, 1040);
      pen.fillText('If it’s been a minute, text me.', 600, 1419, 1040);
      pen.fillStyle = '#8c4c38';
      pen.font = '25px "Geist Mono", monospace';
      pen.fillText('DAVID GABEAU   /   NO. 0' + (index + 1), 600, 1520);
      sheet.toBlob(blob => {
        if (generation !== id || !blob) return;
        save.href = URL.createObjectURL(blob);
        save.download = 'david-gabeau-' + slug + '.png';
        save.textContent = 'Save the ' + place + ' print';
        save.hidden = false;
      });
    } catch {
      if (generation === id) status.textContent = 'The print didn’t develop. Tap the camera to try again.';
    }
  }

  shutter.addEventListener('click', () => {
    if (!pending) makePrint();
  });

  async function openRoll(celebrate = false) {
    film.pause();
    resetPrint();
    if (celebrate) flash();
    const images = [...track.querySelectorAll('img[data-src]')];
    for (const image of images) image.src = image.dataset.src;
    // Decode the first pair before lifting the veil; the rest retain lazy loading.
    images.slice(0, 2).forEach(image => { image.loading = 'eager'; });
    await Promise.race([
      Promise.allSettled(images.slice(0, 2).map(image => image.decode())),
      new Promise(resolve => setTimeout(resolve, 3000))
    ]);
    roll.dataset.cameraState = 'open';
    track.inert = false;
    track.removeAttribute('aria-hidden');
    controls.inert = false;
    veil.inert = true;
    veil.setAttribute('aria-hidden', 'true');
    close.hidden = false;
    hint.firstChild.nodeValue = 'you’re among friends ';
    status.textContent = celebrate ? 'Camera roll unlocked. Make yourself at home. Eleven photographs to explore.' : 'Camera roll open. Eleven photographs to explore.';
    roll.dispatchEvent(new Event('camera:unlocked'));
    if (celebrate) {
      track.focus({ preventScroll: true });
      if (!reduced.matches) {
        [...track.querySelectorAll('.photo-reveal')].slice(0, 4).forEach((photo, index) => {
          photo.animate([
            { opacity: 0, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], { duration: 260, delay: index * 45, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
        });
      }
    }
  }

  function lockRoll() {
    resetPrint();
    error.textContent = '';
    input.removeAttribute('aria-invalid');
    roll.dataset.cameraState = 'locked';
    syncFilm();
    track.inert = true;
    track.setAttribute('aria-hidden', 'true');
    controls.inert = true;
    controls.querySelectorAll('button').forEach(button => { button.disabled = true; });
    veil.inert = false;
    veil.removeAttribute('aria-hidden');
    close.hidden = true;
    hint.firstChild.nodeValue = 'a closer look ';
    track.querySelectorAll('img').forEach(image => image.removeAttribute('src'));
    input.value = '';
    input.focus({ preventScroll: true });
    status.textContent = 'Camera roll closed.';
  }

  input.addEventListener('input', () => {
    if (!reduced.matches) {
      const angle = input.value.length * Math.PI / 6;
      glint.style.transform = 'translate(' + 48 * Math.cos(angle) + '%, ' + 48 * Math.sin(angle) + '%)';
    }
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    error.textContent = '';
    if (!input.value.trim()) {
      error.textContent = 'Enter my number, including the area code.';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    pending = true;
    submit.disabled = true;
    input.readOnly = true;
    form.setAttribute('aria-busy', 'true');
    submit.setAttribute('aria-label', 'Opening camera roll');
    status.textContent = 'Opening the camera roll.';
    try {
      const response = await fetch('/api/camera-roll', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: input.value })
      });
      const result = await response.json();
      if (!response.ok || !result.authenticated) {
        error.textContent = result.error || 'Couldn’t open the roll. Please try again.';
        status.textContent = '';
        if (response.status === 401) {
          error.textContent = 'Wrong number. This one’s yours anyway.';
          input.setAttribute('aria-invalid', 'true');
          input.value = '';
          makePrint();
          if (window.matchMedia('(pointer: coarse)').matches) input.blur();
        } else {
          input.focus({ preventScroll: true });
        }
      } else {
        input.value = '';
        await openRoll(true);
      }
    } catch {
      error.textContent = 'Couldn’t connect. Give it another try in a moment.';
      status.textContent = '';
    } finally {
      pending = false;
      submit.disabled = false;
      input.readOnly = false;
      form.removeAttribute('aria-busy');
      submit.setAttribute('aria-label', 'Open camera roll');
    }
  });
  close.addEventListener('click', async () => {
    close.disabled = true;
    try {
      const response = await fetch('/api/camera-roll', { method: 'DELETE', credentials: 'same-origin' });
      if (response.ok) lockRoll();
      else status.textContent = 'Couldn’t close the roll. Please try again.';
    } catch { status.textContent = 'Couldn’t connect. Please try again.'; }
    finally { close.disabled = false; }
  });
  // HttpOnly cookie remembers the visit; the phone number is never stored here.
  fetch('/api/camera-roll', { credentials: 'same-origin', cache: 'no-store' })
    .then(response => response.ok ? response.json() : null)
    .then(result => { if (result?.authenticated && !pending) return openRoll(); })
    .catch(() => {});
}
