const $ = selector => document.querySelector(selector);
function control(button, label, icon) {
  button.querySelector('span').textContent = label;
  button.querySelector('use').setAttribute('href','/zumi/icons.svg#' + icon);
}
const share = $('#share');
share.onclick = async () => {
  const url = $('link[rel=canonical]').href;
  try {
    await navigator.clipboard.writeText(url);
    control(share,'Copied','check');
    setTimeout(() => control(share,'Copy link','copy'),2000);
  } catch { window.prompt('Copy this link',url); }
};
if ($('#calls')) {
  const audio = $('#calls audio'), run = $('.run'), tracks = [...document.querySelectorAll('.track')];
  // Durations of the two trimmed speech samples in compare.m4a, in milliseconds.
  const question = 905, answer = 1265, between = 960;
  let frame;
  function draw() {
    const t = audio.currentTime * 1000 - 100;
    const i = t >= question + 850 + answer + between ? 1 : 0;
    const local = i ? t - (question + 850 + answer + between) : t;
    const gap = i ? 450 : 850;
    const end = question + gap + answer;
    const waiting = local >= question && local < question + gap;
    const replying = local >= question + gap;
    tracks.forEach((track,n) => track.classList.toggle('current',n === i && local <= end));
    tracks[i].querySelector('.needle').style.left = Math.max(0,Math.min(1,local/end))*100 + '%';
    $('#speaker').textContent = waiting ? 'Waiting for Zumi' : replying ? 'Zumi' : 'You';
    $('#line').textContent = waiting ? '···' : replying ? 'My sweater won the talent show!' : 'How was school?';
    $('#calls').classList.toggle('speaking',replying && local < end && !audio.paused);
    $('#status').textContent = i ? 'Second call · 450 ms pause' : 'First call · 850 ms pause';
    if (!audio.paused) frame = requestAnimationFrame(draw);
  }
  audio.onplay = () => { control(run,'Pause','pause'); cancelAnimationFrame(frame); draw(); };
  audio.onpause = () => { cancelAnimationFrame(frame); $('#calls').classList.remove('speaking'); control(run,'Resume','play'); };
  audio.onended = () => {
    control(run,'Play again','arrow-clockwise');
    tracks.forEach(track => track.classList.remove('current'));
    $('#status').textContent = 'Zumi answered 400 ms sooner the second time.';
  };
  run.onclick = async () => {
    if (!audio.paused) return audio.pause();
    try { await audio.play(); }
    catch { $('#status').textContent = 'Audio unavailable. The second gap is 400 ms shorter.'; control(run,'Try again','play'); }
  };
  document.addEventListener('visibilitychange',() => { if (document.hidden) audio.pause(); });
}
if ($('#recall')) {
  // Cosine similarities for the two fixed questions, then the two fixed memories.
  // Xenova/all-MiniLM-L6-v2, quantized ONNX, mean pooling and L2 normalization.
  const scores = [[0.849,0.863],[0.852,0.873]];
  const records = [...document.querySelectorAll('.records > div')];
  const answer = $('.answer');
  let owner = 0, filter = false;
  function update() {
    $('#whose').textContent = owner ? 'your' : 'my';
    const index = filter ? owner : scores[owner].indexOf(Math.max(...scores[owner]));
    const correct = index === owner;
    records.forEach((row,i) => {
      row.querySelector('small').textContent = filter && i !== owner ? 'Excluded' : scores[owner][i].toFixed(3);
      row.toggleAttribute('data-skipped',filter && i !== owner);
      row.classList.toggle('hit',correct && i === index);
      row.classList.toggle('miss',!correct && i === index);
    });
    answer.classList.toggle('wrong', !correct);
    const title = document.createElement('strong');
    title.textContent = !correct ? 'Wrong play. Tuesday was Zumi’s.' : owner ? 'Zumi went onstage Tuesday.' : 'Friday is your opening night.';
    const reason = !correct ? 'Your play is Friday. Try “Check whose play.”' :
      filter ? (owner ? 'Zumi checked its own school memories.' : 'Zumi checked what you’d told it.') : 'This time, the closest match is right.';
    answer.replaceChildren(title,reason);
  }
  document.querySelectorAll('.switch').forEach(group=>{
    const choices = [...group.querySelectorAll('button')];
    choices.forEach((button,i)=>button.onclick=()=>{
      choices.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      if (group.classList.contains('subject')) owner = i;
      else filter = Boolean(i);
      update();
    });
  });
  update();
}
if ($('#continuity')) {
  const movie = $('.viewer video'), frame = $('#frame'), play = $('#roll');
  const stops = [...document.querySelectorAll('[data-frame]')];
  const fps=24, count=180;
  function paint(n) {
    frame.value = n;
    $('#frameNo').textContent = 'Frame '+n+' / '+count;
    $('#time').textContent = ((n-1)/fps).toFixed(2)+' s';
    const stage = n<132 ? 0 : n<141 ? 1 : 2;
    const note = ['Look for the red horns on the green pet.','The wizard passes in front of the other pet.','The horns are still red. The green pet is now pink.'][stage];
    if ($('#inspection').textContent!==note) $('#inspection').textContent=note;
    stops.forEach((b,i)=>b.setAttribute('aria-pressed',String(stage===i)));
  }
  function seek(n) {
    movie.pause();
    paint(n);
    if (movie.readyState>=1) movie.currentTime=(n-1+0.12)/fps;
    else movie.load();
  }
  movie.onloadedmetadata=()=>{ if (movie.paused) movie.currentTime=(Number(frame.value)-1+0.12)/fps; };
  if (movie.readyState>=1) seek(163);
  frame.oninput=()=>seek(Number(frame.value));
  stops.forEach(b=>b.onclick=()=>seek(Number(b.dataset.frame)));
  function draw() {
    if (movie.paused) return;
    paint(Math.min(count,1+Math.floor(movie.currentTime*fps)));
    requestAnimationFrame(draw);
  }
  function action(label,ic) {
    play.setAttribute('aria-label',label);
    play.querySelector('use').setAttribute('href','/zumi/icons.svg#'+ic);
  }
  play.onclick=async()=>{
    if (!movie.paused) return movie.pause();
    if (Number(frame.value)>=163) movie.currentTime=0;
    try { movie.muted=true;await movie.play(); }
    catch (e) { if(e.name!=='AbortError') movie.controls=true; }
  };
  movie.onplay=()=>{action('Pause clip','pause');draw();};
  movie.onpause=()=>action('Play clip','play');
  movie.onended=()=>{paint(count);action('Replay clip','arrow-clockwise');};
  document.addEventListener('visibilitychange',()=>{if(document.hidden) movie.pause();});
}
if ($('#interrupt')) {
  const button=$('#interrupt'), reply=$('.interrupt-box audio'), status=$('.interrupt-box p');
  const label=button.querySelector('span'), main=$('#calls audio');
  function progress(){
    $('.audio-line i').style.transform='scaleX('+(reply.currentTime/reply.duration||0)+')';
    if(!reply.paused) requestAnimationFrame(progress);
  }
  function interrupt() {
    if(reply.paused) return;
    reply.pause();
    label.textContent='Try again';
    status.textContent='Stopped at '+reply.currentTime.toFixed(1)+' s. The rest of the reply was dropped.';
  }
  $('.run').addEventListener('click',interrupt,{capture:true});
  main.addEventListener('play',interrupt);
  button.onclick=async()=>{
    if(!reply.paused) return interrupt();
    main.pause(); reply.currentTime=0;
    try {await reply.play();}
    catch(e){if(e.name!=='AbortError')status.textContent='Audio unavailable. Tap to retry.';}
  };
  reply.onplay=()=>{label.textContent='Interrupt';status.textContent='Tap now to stop Zumi mid-sentence.';progress();};
  reply.onended=()=>{label.textContent='Try again';status.textContent='You heard the entire reply.';progress();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden) interrupt();});
}
if ($('#forget')) {
  const button = $('#forget');
  button.onclick=()=>{
    const remove = button.getAttribute('aria-pressed')!=='true';
    button.setAttribute('aria-pressed',String(remove));
    button.textContent=remove?'Restore my play date':'Hide my play date';
    $('.missing p').textContent=remove?'“Mine was on Tuesday. When’s yours?”':'“Your play is on Friday.”';
  };
}

if ($('.playhouse')) {
  const stage = $('.playhouse'), steps = $('.play-steps');
  const previous = $('.prev-scene'), next = $('.next-scene');
  const beats = [...stage.querySelectorAll('.play-copy > div')];
  const labels = ['Go to school', 'Back home', 'Read again'];
  let scene = 0;
  function show(n, event) {
    scene = n;
    stage.toggleAttribute('data-motion', Boolean(event?.detail));
    stage.dataset.scene = String(scene);
    beats.forEach((beat,i)=>beat.setAttribute('aria-hidden',String(i !== scene)));
    $('.count').textContent = (scene + 1) + ' of ' + beats.length;
    control(next, labels[scene], scene === beats.length - 1 ? 'arrow-clockwise' : 'arrow-right');
    if (!scene && document.activeElement === previous) next.focus({preventScroll:true});
    previous.disabled = scene === 0;
  }
  previous.addEventListener('click',e=>show(scene - 1,e));
  next.addEventListener('click',e=>show((scene + 1) % beats.length,e));
  stage.setAttribute('data-ready','');
  show(0);
  steps.hidden = false;
}
