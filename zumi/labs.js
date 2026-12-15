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
  const audio = $('audio'), run = $('.run'), tracks = [...document.querySelectorAll('.track')];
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
if ($('#renders')) {
  const options = [...document.querySelectorAll('.choices button')], slider = $('#stories');
  const films = [...document.querySelectorAll('.scene video')], motion = $('.motion');
  function redraw() {
    const n = Number(slider.value);
    const reuse = options[1].getAttribute('aria-pressed') === 'true';
    $('#renders').classList.toggle('reuse',reuse);
    $('#count').value = n;
    $('#class-size').textContent = n;
    $('#result').textContent = reuse ? '3 new · ' + (n - 3) + ' reused' : n + ' new videos';
    document.querySelectorAll('.dots').forEach(grid => {
      while (grid.children.length > n/3) grid.lastChild.remove();
      while (grid.children.length < n/3) grid.append(document.createElement('i'));
    });
  }
  options.forEach(option => option.onclick = () => {
    options.forEach(b => b.setAttribute('aria-pressed', String(b === option)));
    redraw();
  });
  slider.oninput = redraw;
  redraw();
  function pauseClips() {
    films.forEach(v => v.pause());
    control(motion,'Play clips','play');
  }
  motion.onclick = async () => {
    if (films.some(v => !v.paused)) return pauseClips();
    try {
      await Promise.all(films.map(v => { v.muted = true; return v.play(); }));
      control(motion,'Pause clips','pause');
    } catch { pauseClips(); control(motion,'Try again','play'); }
  };
  document.addEventListener('visibilitychange',() => { if (document.hidden) pauseClips(); });
}
