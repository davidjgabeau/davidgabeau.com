const $ = selector => document.querySelector(selector);
const media = '/primitives/media/';
const art = [
  ['reprise', 'Reprise', 'jess', 'Layers of red, violet and blue acrylic on canvas'],
  ['golden', 'Black Is Golden', 'ygyadu', 'A group portrait in yellow and ivory against ochre'],
  ['garden', 'tend to your garden', 'shneeze', 'Black flowers spilling between two vases'],
  ['invisible', 'invisible man', 'kuwamojaphi', 'A figure in a hat against a sunset'],
  ['mountain', 'A mountain drive', 'evolvingai', 'A car on a mountain road in a watercolor landscape'],
];
const selected = new Set();
const limit = 3;
let position = 0;
const card = $('#card');
const collection = $('#collection');
const hint = $('#hint');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function animate(element, event) {
  if (reduced.matches || !event?.detail || !element.animate) return;
  element.animate([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
    {duration:200,easing:'cubic-bezier(.23,1,.32,1)'});
}
function preview(index) {
  const img = new Image();
  img.src = media + art[index][0] + '.webp';
  img.alt = art[index][1] + ' by @' + art[index][2];
  return img;
}
function showArt(event) {
  const [name,title,artist,description] = art[position];
  $('#work').src = media + name + '.webp';
  $('#work').alt = description;
  $('#title').textContent = title;
  $('#artist').textContent = '@' + artist;
  $('#slots').replaceChildren();
  const items = [...selected];
  for (let i = 0; i < limit; i++) {
    const slot = document.createElement('i');
    if (items[i] !== undefined) slot.append(preview(items[i]));
    $('#slots').append(slot);
  }
  $('#counter').textContent = 'Your collection · ' + items.length + ' of 3';
  hint.textContent = 'Pick three works to make a gallery. This is a demo.';
  $('#announce').textContent = items.length + ' collected. Now showing ' + title + ' by ' + artist;
  animate(card,event);
}
function advance(event) {
  if (selected.size === limit) {
    $('#picks').replaceChildren();
    for (const index of selected) {
      const item = document.createElement('figure');
      const credit = document.createElement('span');
      credit.textContent = '@' + art[index][2];
      item.append(preview(index),credit);
      $('#picks').append(item);
    }
    card.hidden = true;
    collection.hidden = false;
    $('#tray').hidden = true;
    hint.textContent = 'Your picks stay on this page. Nothing was minted.';
    $('#announce').textContent = 'Your collection is complete.';
    $('#again').focus({preventScroll:true});
    animate(collection,event);
    return;
  }
  do { position = (position + 1) % art.length; } while (selected.has(position));
  showArt(event);
}
$('.actions').hidden = $('#tray').hidden = false;
$('#skip').onclick = advance;
$('#collect').onclick = event => { selected.add(position); advance(event); };
$('#again').onclick = event => {
  selected.clear();
  position = 0;
  card.hidden = $('#tray').hidden = false;
  collection.hidden = true;
  showArt(event);
  $('#collect').focus({preventScroll:true});
};
showArt();
const shots = [...document.querySelectorAll('[data-photo],.wall a')];
const modal = $('dialog');
let current = 0;
function display(index) {
  current = (index + shots.length) % shots.length;
  const link = shots[current];
  $('#full').src = link.href;
  $('#full').alt = link.querySelector('img').alt;
  $('#caption').textContent = (current+1) + ' / ' + shots.length + ' · ' + (link.dataset.title || link.querySelector('span').textContent) + ' · ' + (link.dataset.date || link.querySelector('small').textContent);
}
for (const link of [...shots,...document.querySelectorAll('[data-open]')]) {
  link.onclick = event => {
    if (!modal.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    display(shots.findIndex(a => a.href === link.href));
    document.querySelectorAll('video').forEach(v => v.pause());
    modal.showModal();
  };
}
$('#prev').onclick = () => display(current - 1);
$('#next').onclick = () => display(current + 1);
$('#close').onclick = () => modal.close();
modal.onclick = event => { if(event.target === modal || event.target === $('.viewer')) modal.close(); };
modal.onkeydown = event => {
  if(event.key === 'ArrowLeft') display(current - 1);
  if(event.key === 'ArrowRight') display(current + 1);
};
let touch;
modal.addEventListener('touchstart',e => {touch = e.touches.length === 1 ? e.touches[0] : null;},{passive:true});
modal.addEventListener('touchend',e => {
  if (!touch || e.touches.length) return;
  const x = e.changedTouches[0].clientX - touch.clientX;
  const y = e.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(x) > 55 && Math.abs(x) > 2*Math.abs(y)) display(current + (x < 0 ? 1 : -1));
  touch = null;
},{passive:true});
const videos = [...document.querySelectorAll('video')];
videos.forEach(v => v.addEventListener('play',() => videos.forEach(other => {if(other !== v) other.pause();})));
const copy = $('#copy');
let timer;
copy.hidden = false;
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    copy.querySelector('span').textContent='Copied';
    copy.querySelector('use').setAttribute('href','/zumi/icons.svg#check');
    clearTimeout(timer);
    timer=setTimeout(() => {
      copy.querySelector('span').textContent='Copy link';
      copy.querySelector('use').setAttribute('href','/zumi/icons.svg#copy');
    },1800);
  } catch { window.prompt('Copy this link',location.href); }
};
const progress = $('.progress');
function update() {
  const height = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = 'scaleX(' + Math.max(0,Math.min(1,scrollY/(height||1))) + ')';
}
addEventListener('scroll',update,{passive:true});
addEventListener('resize',update);
update();
