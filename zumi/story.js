const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const progress = $('.progress');
function readProgress() {
  progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0,scrollY / (document.documentElement.scrollHeight - innerHeight))) + ')';
}
addEventListener('scroll',readProgress,{passive:true});
addEventListener('resize',readProgress);
readProgress();

const contents = $('.contents');
const summary = contents.querySelector('summary');
document.addEventListener('click', e=>{
  if (!contents.contains(e.target) || e.target.closest('.menu a')) contents.open=false;
});
document.addEventListener('keydown', e=>{
  if(e.key==='Escape' && contents.open){contents.open=false;summary.focus();}
});
contents.addEventListener('focusout',e=>{
  if(e.relatedTarget&&!contents.contains(e.relatedTarget)) contents.open=false;
});
function control(button,label,icon) {
  button.querySelector('span').textContent=label;
  button.querySelector('use').setAttribute('href','/zumi/icons.svg#'+icon);
  button.setAttribute('aria-label',label);
}
const copy = $('.copy');
copy.hidden = !navigator.clipboard;
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText('https://davidgabeau.com/zumi');
    control(copy,'Link copied','check');
    $('.actions').classList.add('copied');
    setTimeout(()=>$('.actions').classList.remove('copied'),2000);
    setTimeout(()=>control(copy,'Copy link','copy'),2000);
  } catch { window.prompt('Copy the link','https://davidgabeau.com/zumi'); }
};

function appear(el,offset=12) {
  if(motion.matches) el.animate([{opacity:.25,transform:'translateY('+offset+'px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'cubic-bezier(.23,1,.32,1)'});
}
const reveal = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) if(isIntersecting) {
    appear(target); reveal.unobserve(target);
  }
},{threshold:.12});
all('.chapter figure,.quiz,.cost').forEach(el=>reveal.observe(el));
if(motion.matches) {
  for (const [index,img] of all('.portrait .blue,.portrait .peach').entries()) {
    img.animate([{translate:'0 7px'},{translate:'0 -7px'},{translate:'0 0'}],{duration:3500+index*900,easing:'ease-in-out'});
  }
}

// The first-person sentences are the memories assigned by the original onboarding flow.
const memories = [
  'When Saturday arrives with no plans, I am out the door ready for anything to happen.',
  'When Saturday arrives with no plans, I prefer catching up on projects and then chilling.',
  'When Saturday arrives with no plans, I usually wait to see what my friends are doing.'
];
const choices = all('.answers button');
choices.forEach((button,i)=>button.onclick=()=>{
  choices.forEach(option=>option.setAttribute('aria-pressed',String(option===button)));
  const heading = document.createElement('b');
  heading.textContent = 'Zumi’s first memory about you';
  const trait = document.createElement('small');
  trait.textContent = 'Spontaneity / reliability · starting score ' + ['+85','−40','+20'][i];
  $('.result').replaceChildren(heading,'“'+memories[i]+'”',trait);
  $('.hatch span').textContent='!';
  appear($('.result'),5);appear($('.hatch img'),7);
});

const school = $('.school video'), hold = $('.hold'), auto = $('.auto');
$('.school-controls').hidden = false;
school.controls = false;
const sound = $('.sound');
sound.hidden=false;
sound.onclick=()=>{
  school.muted=!school.muted;
  control(sound,school.muted?'Sound off':'Sound on',school.muted?'speaker-slash':'speaker-high');
  sound.setAttribute('aria-label',school.muted?'Turn on school sounds':'Turn off school sounds');
};
const steps = ['The alarm goes off','Freshening up','Picking today’s outfit','Packing a bag','The bus pulls up!'];
function schoolStatus() {
  const done = school.ended;
  const step = Math.min(4,Math.floor(school.currentTime));
  hold.style.setProperty('--completion',done?0:school.currentTime/5);
  $('.hold span').textContent = done?'Send Zumi again':school.paused?'Hold to send Zumi to school':'Getting ready for school';
  control(auto,done?'Replay':school.paused?'Play instead':'Pause',done?'arrow-clockwise':school.paused?'play':'pause');
  $('.status').textContent = done?'Off to school. See you this afternoon.':school.currentTime===0?'Five seconds from the original app.':(step+1)+' of 5 · '+steps[step];
}
function startSchool(){
  if(school.ended) school.currentTime=0;
  school.play().catch(e=>{if(e.name!=='AbortError') school.controls=true;});
}
let pressed = false;
hold.onpointerdown = e => {
  if(e.button!==0) return;
  pressed=true; hold.setPointerCapture(e.pointerId);startSchool();
};
hold.onlostpointercapture = hold.onpointercancel = ()=>{if(pressed) school.pause();pressed=false;};
hold.oncontextmenu = e=>e.preventDefault();
hold.onclick=e=>{if(e.detail===0) school.paused?startSchool():school.pause();};
auto.onclick=()=>school.paused?startSchool():school.pause();
for(const event of ['timeupdate','play','pause','ended']) school.addEventListener(event,schoolStatus);

// Keep the three crops synchronized to their positions in the recording.
const shots = all('.frames video'), play = $('.play'), meter = $('.playbar progress');
const lengths = [3,2.5,7.5];
let index = 0, finished = false;
shots.forEach(v=>v.controls=false);
$('.playbar').hidden=false;
function markShot(i) {
  index=i;
  shots.forEach((v,j)=>v.parentElement.classList.toggle('current',i===j));
}
function runShot(i) {
  markShot(i);
  shots[i].play().catch(e=>{
    if(e.name!=='AbortError') {
      shots.forEach(v=>v.controls=true);
      $('.playbar').hidden=true;
    }
  });
}
function lastFrame(){
  finished=true;
  markShot(2);
  shots.forEach(v=>v.pause());
  shots[2].poster='/zumi/media/twins.jpg';
  shots[2].load();
  meter.value=1;
  control(play,'Replay','arrow-clockwise');
}
shots.forEach((v,i)=>{
  v.addEventListener('timeupdate',()=>{
    if(!finished && i===index) meter.value=(lengths.slice(0,i).reduce((a,b)=>a+b,0)+v.currentTime)/13;
  });
  v.onended=()=>{if(!v.controls && !finished && index===i)i===2?lastFrame():runShot(i+1);};
  v.onplay=()=>{control(play,'Pause','pause');};
  v.onpause=()=>{if(!finished&&index===i)control(play,'Resume','play');};
});
play.onclick=()=>{
  if(finished){
    finished=false;
    shots[2].poster='/zumi/media/candy.jpg';
    shots.forEach(v=>{v.currentTime=0;});
    runShot(0);
  } else if(shots[index].paused) runShot(index);
  else shots[index].pause();
};
$('.end').onclick=lastFrame;
const leave = new IntersectionObserver(entries=>{
  for(const e of entries) if(!e.isIntersecting && !e.target.paused) e.target.pause();
});
all('video').forEach(v=>leave.observe(v));
document.addEventListener('visibilitychange',()=>{if(document.hidden) all('video').forEach(v=>v.pause());});

// Aggregate activity, Sundays from September 28, 2025 through March 1, 2026.
const first = [99,95,172,365,807,1353,1609,2562,3769,3763,4527,4695,5209,2093,4891,6438,6482,5817,6972,7794,7964,14220,14418];
const back = [0,18,26,54,123,71,119,212,295,420,478,594,483,1083,1641,2259,3843,4466,5198,4226,4821,5008,6824];
const slider = $('.bars input');
const bars = first.map((n,i)=>{
  const bar=document.createElement('div'), sum=n+back[i];
  bar.style.height=sum/21242*100+'%';
  bar.style.setProperty('--r',back[i]/sum*100+'%');
  $('.plot').append(bar);
  return bar;
});
const number = n=>n.toLocaleString('en-US');
function selectWeek(i) {
  const day=new Date(Date.UTC(2025,8,28+i*7)).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  bars.forEach((bar,j)=>bar.classList.toggle('active',i===j));
  slider.value=i;
  $('#week').textContent=day;
  $('#total').textContent=number(first[i]+back[i]);
  $('#new').textContent=number(first[i]);
  $('#returning').textContent=number(back[i]);
  slider.setAttribute('aria-valuetext',day+', '+number(first[i]+back[i])+' active, '+number(first[i])+' new, '+number(back[i])+' returning');
}
slider.oninput=()=>selectWeek(Number(slider.value));
slider.onpointermove=e=>{
  if(e.pointerType==='mouse'&&!e.buttons)selectWeek(Math.min(22,Math.max(0,Math.floor(e.offsetX/slider.clientWidth*23))));
};
selectWeek(22);
