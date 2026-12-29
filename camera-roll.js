const roll = document.querySelector('#camera-roll');
const find = selector => roll.querySelector(selector);
const gate = find('.roll-gate');
const form = find('form');
const phone = find('#camera-phone');
const submit = find('button[type=submit]');
const grid = find('.roll-grid');
const tiles = [...grid.querySelectorAll('.roll-tile')];
const lock = find('.roll-close');
const error = find('#camera-error');
const status = find('#camera-status');
const viewer = find('dialog');
const full = find('.roll-full');
const sketch = find('.roll-sketch');
let current = 0;
let revision = 0;

function showPhoto(index, drawing = false) {
  current = (index + tiles.length) % tiles.length;
  const source = tiles[current].querySelector('img');
  sketch.setAttribute('aria-pressed', String(drawing));
  const pencil = source.hasAttribute('data-pencil');
  full.classList.toggle('pencil', drawing && pencil);
  const url = source.dataset.src + (drawing && !pencil ? '-sketch' : '');
  if (full.getAttribute('src') !== url) full.src = url;
  full.alt = drawing ? 'Sketch of ' + source.alt : source.alt;
  find('.roll-count').textContent = (current + 1) + ' of ' + tiles.length;
  find('.roll-caption').textContent = source.alt;
  if (!viewer.open) viewer.showModal();
}
tiles.forEach((tile, index) => tile.addEventListener('click', () => showPhoto(index)));
find('.roll-prev').onclick = () => showPhoto(current - 1);
find('.roll-next').onclick = () => showPhoto(current + 1);
sketch.onclick = () => showPhoto(current, sketch.getAttribute('aria-pressed') !== 'true');
find('.roll-dismiss').onclick = () => viewer.close();
viewer.addEventListener('close', () => full.removeAttribute('src'));
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(current - 1);
  if (event.key === 'ArrowRight') showPhoto(current + 1);
});
let start;
full.addEventListener('pointerdown', event => {start = event.clientX;});
full.addEventListener('pointerup', event => {
  const delta = event.clientX - start;
  if (Math.abs(delta) > 48) showPhoto(current + (delta < 0 ? 1 : -1));
});

function setOpen(open, focus = false) {
  if (viewer.open) viewer.close();
  gate.hidden = open;
  grid.inert = !open;
  grid.setAttribute('aria-hidden', String(!open));
  roll.dataset.cameraState = open ? 'open' : 'locked';
  for (const tile of tiles) {
    const image = tile.querySelector('img');
    tile.disabled = !open;
    if (open) image.src = image.dataset.src;
    else image.removeAttribute('src');
  }
  phone.value = '';
  status.textContent = open ? 'Camera roll unlocked.' : 'Camera roll locked.';
  if (focus) (open ? tiles[0] : phone).focus({preventScroll:true});
}

async function session(method, body) {
  const response = await fetch('/api/camera-roll', {
    method, cache:'no-store', credentials:'same-origin',
    ...(body && {headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Please try again.');
  return result.authenticated;
}
phone.addEventListener('input', () => {
  error.textContent = '';
  phone.removeAttribute('aria-invalid');
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const attempt = ++revision;
  error.textContent = '';
  try {
    if (!phone.value.trim()) throw new Error('Enter my number with the area code.');
    submit.disabled = phone.readOnly = true;
    form.setAttribute('aria-busy','true');
    const ok = await session('POST', {phone:phone.value});
    if (attempt !== revision) return;
    if (!ok) throw new Error('Please try again.');
    setOpen(true, true);
  } catch (reason) {
    if (attempt !== revision) return;
    error.textContent = reason instanceof TypeError ? 'Check your connection and try again.' : reason.message;
    phone.setAttribute('aria-invalid','true');
    phone.focus({preventScroll:true});
    phone.select();
  } finally {
    submit.disabled = phone.readOnly = false;
    form.removeAttribute('aria-busy');
  }
});
lock.addEventListener('click', async () => {
  ++revision;
  lock.disabled = true;
  setOpen(false, true);
  submit.disabled = true;
  try {
    await session('DELETE');
  } catch {
    error.textContent = 'Photos hidden. Reconnect and reload to end this session.';
  } finally {
    lock.disabled = submit.disabled = false;
  }
});
async function restore() {
  const attempt = ++revision;
  try {
    if (await session('GET') && attempt === revision) setOpen(true);
  } catch { /* Stay locked while offline. */ }
}
window.addEventListener('pagehide', () => { ++revision; setOpen(false); });
window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
restore();
