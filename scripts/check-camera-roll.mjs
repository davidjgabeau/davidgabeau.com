import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { Readable } from 'node:stream';
import camera from '../api/camera-roll.js';
import photo from '../api/camera-photo.js';
import { authenticated, createSession, sessionSeconds, normalizePhone } from '../lib/camera-auth.js';
const fixturePhone = '(202) 555-0148';

process.env.CAMERA_ROLL_SECRET = 'test-fixture-only-not-a-production-secret';
async function call(handler, { method = 'GET', url = '/api/camera-roll', body, cookie, origin = 'https://davidgabeau.com' } = {}) {
  const request = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
  Object.assign(request, { method, url, headers: { host: 'davidgabeau.com', origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) } });
  const result = { headers: {} };
  const response = { setHeader: (key, value) => { result.headers[key] = value; }, end: body => { result.body = body; result.status = response.statusCode; } };
  await handler(request, response);
  assert.equal(result.headers['Cache-Control'], 'private, no-store');
  assert.equal(result.headers['X-Robots-Tag'], 'noindex, noimageindex');
  return result;
}
assert.equal(JSON.parse((await call(camera)).body).authenticated, false);
if (process.env.VERCEL_ENV === 'production') assert(normalizePhone(process.env.CAMERA_ROLL_PHONE), 'Configure CAMERA_ROLL_PHONE');
delete process.env.CAMERA_ROLL_PHONE;
assert.equal((await call(camera, { method: 'POST', body: { phone: fixturePhone } })).status, 503);
process.env.CAMERA_ROLL_PHONE = normalizePhone(fixturePhone);
assert.equal((await call(camera, { method: 'POST', body: { phone: '0000000000' } })).status, 401);
assert.equal((await call(camera, { method: 'POST', body: { phone: fixturePhone }, origin: 'https://elsewhere.example' })).status, 403);
let cookie;
for (const phone of [fixturePhone, '+1 ' + fixturePhone]) {
  const good = await call(camera, { method: 'POST', body: { phone } });
  assert.equal(good.status, 200);
  assert(good.headers['Set-Cookie'].includes('HttpOnly; SameSite=Strict; Path=/; Max-Age=604800; Secure'));
  cookie = good.headers['Set-Cookie'].split(';')[0];
  assert(!cookie.includes(fixturePhone.replace(/\D/g, '')));
  assert.equal(JSON.parse((await call(camera, { cookie })).body).authenticated, true);
}
assert.equal(authenticated({ headers: { cookie: cookie.slice(0, -1) + (cookie.endsWith('a') ? 'b' : 'a') } }), false);
const expired = createSession(Date.now() - (sessionSeconds + 1) * 1000);
assert.equal(authenticated({ headers: { cookie: 'camera_roll=' + expired } }), false);
assert.equal((await call(photo, { url: '/api/camera-photo?image=sf' })).status, 401);
assert.equal((await call(photo, { cookie, url: '/api/camera-photo?image=../../index.html' })).status, 404);
const files = await fs.readdir('private/camera-roll');
const sealed = files.filter(file => file.endsWith('.sealed'));
assert.equal(sealed.length, 6);
if (process.env.VERCEL_ENV === 'production') assert(process.env.ROLL_MEDIA_KEY, 'Production requires ROLL_MEDIA_KEY');
for (const name of sealed) {
  const id = name.replace('.sealed','');
  const url = '/api/camera-photo?image=' + id;
  assert.equal((await call(photo, {url})).status, 401);
  assert.equal((await call(photo, {url: url+'-sketch', cookie})).status, 404);
  const result = await call(photo, {cookie, url});
  if (process.env.ROLL_MEDIA_KEY) {
    assert.equal(result.status, 200);
    assert.equal(result.body.toString('ascii',8,12), 'WEBP');
    assert.equal(result.headers['Content-Type'], 'image/webp');
  } else {
    assert.equal(result.status, 404);
  }
}
for (const name of files.filter(file => !file.endsWith('.sealed'))) {
  const result = await call(photo, { cookie, url: '/api/camera-photo?image=' + name.replace('.webp', '') });
  assert.equal(result.status, 200);
  assert.equal(result.headers['Content-Type'], 'image/webp');
  assert.deepEqual(result.body, await fs.readFile('private/camera-roll/' + name));
  await assert.rejects(fs.access('images/notebook/' + name));
  await assert.rejects(fs.access('public-site/images/notebook/' + name));
}
const head = await call(photo, { method: 'HEAD', cookie, url: '/api/camera-photo?image=sf' });
assert.equal(head.status, 200); assert.equal(head.body, undefined);
assert((await call(camera, { method: 'DELETE', cookie })).headers['Set-Cookie'].includes('Max-Age=0'));
await assert.rejects(fs.access('public-site/private'));
await assert.rejects(fs.access('public-site/api'));
await assert.rejects(fs.access('public-site/lib'));
await assert.rejects(fs.access('public-site/docs-camera-roll.md'));
const html = await fs.readFile('public-site/index.html', 'utf8');
const tiles = [...html.matchAll(/data-src="\/api\/camera-photo\?image=([a-z-]+)"/g)];
assert.equal(tiles.length, 17);
assert.equal(new Set(tiles.map(tile => tile[1])).size, tiles.length);
assert.equal((html.match(/data-pencil/g)||[]).length, sealed.length);
assert(!html.includes('career-pointer'));
for (const id of ['bramble','ai-atlas']) assert(html.includes('id="'+id+'" class="project-with-film"'));
assert(!/\ssrc="\/api\/camera-photo/.test(html));
assert(!html.includes('a closer look'));
for (const [, name] of tiles) {
  if (sealed.includes(name+'.sealed')) {
    assert(html.includes('?image='+name+'" data-pencil'));
    continue;
  }
  await fs.access('private/camera-roll/'+name+'.webp');
  await fs.access('private/camera-roll/'+name+'-sketch.webp');
}
assert(!html.includes('src="/images/notebook/sf.webp"'));
console.log('Camera checks passed: wrong/valid numbers, country codes, same-origin writes, signed expiry, private photos, traversal, no static originals, logout, and camera roll media policies.');
