const $ = selector => document.querySelector(selector);
const copy = $('#copy');
let reset;
copy.hidden = false;
copy.onclick = async () => {
  const url = document.querySelector('link[rel=canonical]').href;
  try {
    await navigator.clipboard.writeText(url);
    copy.querySelector('span').textContent='Copied';
    clearTimeout(reset);
    reset = setTimeout(()=>copy.querySelector('span').textContent='Copy link',2000);
  } catch { window.prompt('Copy the link to this story',url); }
};
const progress = $('.progress');
function updateProgress() {
  const height = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/(height||1)))+')';
}
addEventListener('scroll',updateProgress,{passive:true});
addEventListener('resize',updateProgress);
updateProgress();

const map=$('.map'), buttons=[...map.querySelectorAll('.steps button')];
const captions=[...map.querySelectorAll('figcaption p')];
function show(index){
  map.dataset.stage=index;
  $('#count').textContent='0'+(index+1)+' / 04';
  buttons.forEach((button,i)=>{
    button.setAttribute('aria-pressed',String(i===index));
    captions[i].hidden=i!==index;
  });
}
map.classList.add('ready');
$('.steps').hidden=false;
show(0);
let timer, manual=false;
const pause=$('#pause');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function playback(paused) {
  manual=paused;
  map.classList.toggle('paused',paused);
  pause.textContent=paused?'Play':'Pause';
  advance();
}
pause.addEventListener('click',()=>{
  if (manual && map.dataset.stage==='3') show(0);
  playback(!manual);
});
motion.addEventListener('change',()=>{pause.hidden=motion.matches;playback(motion.matches)});
pause.hidden=motion.matches;
buttons.forEach((button,i)=>{
  button.onclick=()=>{show(i);playback(true)};
});
function advance(){
  const i=Number(map.dataset.stage);
  clearTimeout(timer);
  if(!manual && i<buttons.length-1 && map.classList.contains('visible') &&
     !motion.matches){
    timer=setTimeout(()=>{show(i+1);if(i===2){manual=true;pause.textContent='Replay'}else advance()},4800);
  }
}
$('.steps').addEventListener('focusin',()=>playback(true));
const faces=$('.faces');
for(let i=0;i<10;i++){
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','-36 -36 72 72');
  icon.style.setProperty('--i',i);
  const use=document.createElementNS(icon.namespaceURI,'use');
  use.setAttribute('href','#'+['sprite','bloom','bud'][i%3]);
  icon.append(use);
  faces.append(icon);
}
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
    entry.target.classList.toggle('visible',entry.isIntersecting);
    if(entry.target===map)advance();
  }
},{threshold:.45});
observer.observe(map);
observer.observe($('.stat'));
