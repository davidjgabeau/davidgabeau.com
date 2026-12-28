const $ = selector => document.querySelector(selector);
const dialog = $('dialog'), content = $('#content');
const icon = name => '<svg aria-hidden="true" class="icon"><use href="#'+name+'"/></svg>';
const pages = ['dayton','pittsburgh','kaitaia','lesson','about','contribute','pilot'];
const titles = ['Dayton','Pittsburgh','Kaitaia','Plan your workshop','About','Share your story','The 90-day pilot'];
const initialTitle = document.title;
function esc(value) {
  const node=document.createElement('span');
  node.textContent=value;
  return node.innerHTML.replaceAll('"','&quot;');
}
function display() {
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  const title=$('#title');
  title.tabIndex=-1;
  title.focus({preventScroll:true});
}
function render() {
  const page=location.hash.slice(1), i=pages.indexOf(page);
  if(i<0) {
    if(dialog.open)dialog.close();
    document.title=initialTitle;
    return;
  }
  document.title=titles[i]+' · Positive Futures';
  if(page==='lesson')return lesson();
  content.replaceChildren(document.getElementById(page).content.cloneNode(true));
  if(i<3){
    content.insertAdjacentHTML('beforeend','<div class="actions"><button class="plain" id="share">'+icon('copy')+' Copy story link</button><a class="btn" href="#'+pages[(i+1)%3]+'">Next story '+icon('arrow')+'</a></div>');
    $('#share').onclick=()=>copy(location.href,$('#share'));
  }
  display();
}
function closePage(){
  history.replaceState(null,'',location.pathname+location.search);
  render();
}
$('.close').onclick=closePage;
$('.mini').onclick=e=>{e.preventDefault();closePage()};
dialog.oncancel=e=>{e.preventDefault();closePage()};
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) closePage();
});
window.addEventListener('hashchange',render);
async function copy(text,btn){
  const original=btn.innerHTML;
  try{
    await navigator.clipboard.writeText(text);
    btn.textContent='Copied ✓';
    setTimeout(()=>btn.innerHTML=original,2000);
  }catch{
    const area=document.createElement('textarea');
    area.readOnly=true;area.value=text;area.setAttribute('aria-label','Select and copy this text');
    btn.after(area);area.select();btn.textContent='Select and copy below';
  }
}

// The examples and critique are authored. Only the user's own browser receives form values.
const samples=[
  ['Job interviews','first-time job seekers','give a 30-second introduction','I helped organize our school fair. I scheduled 12 volunteers. I’d like to use those skills in this coordinator role.','an experience, a contribution and a link to the role'],
  ['Product photos','market vendors','take a clear product photo with a phone','Show two photos of the same candle, one in a dark room and one beside a window with a plain background.','a clear subject, even lighting and an uncluttered background'],
  ['Local events','neighborhood volunteers','write a clear invitation to a community event','Join our Saturday book swap at 10 am in the library courtyard. Bring a book and take one home.','a time, a meeting place and a specific action'],
  ['My own idea','','','','']
];
let step=1,selected=0,minutes=30,fields=samples[0].slice(1),method=null;
const labels=['Who are you teaching?','By the end, they’ll be able to…','What example will you show?','What should a good attempt include?'];
const hints=['e.g. New volunteers','e.g. Welcome a first-time visitor','A short example from your experience','Two or three things to look for'];
function lesson(){
  const heading=['Teach what you know','Improve the first draft','Your workshop plan'][step-1];
  content.innerHTML='<div class="track" aria-hidden="true">'+[1,2,3].map(n=>'<i class="'+(n<=step?'on':'')+'"></i>').join('')+'</div><div class="tag">Workshop lesson &nbsp; / &nbsp; '+step+' of 3</div><h2 id="title">'+heading+'</h2><div id="stage"></div>';
  if(step===1)setup();
  else if(step===2)review();
  else result();
  display();
}
function setup(){
  $('#stage').innerHTML='<p class="intro">Like <a href="#dayton">Juanita Darden</a>, you bring the expertise. Start with a sample or use your own idea. Specific examples help AI plan a better session.</p>'+
  '<div class="choices">'+samples.map(([name],i)=>'<button type="button" class="chip preset" aria-pressed="'+(i===selected)+'">'+name+'</button>').join('')+'</div>'+
  '<form id="brief">'+fields.map((v,i)=>'<label for="f'+i+'">'+labels[i]+'</label>'+(i>0?'<textarea rows="'+(i===2?'3':'2')+'" required maxlength="'+(i===2?'400':'160')+'" id="f'+i+'" placeholder="'+hints[i]+'">'+esc(v)+'</textarea>':'<input required id="f'+i+'" maxlength="160" value="'+esc(v)+'" placeholder="'+hints[i]+'">')).join('')+
  '<fieldset><legend>Session length</legend><div class="choices">'+[15,30,60].map(n=>'<button type="button" class="chip duration" aria-pressed="'+(n===minutes)+'">'+n+' min</button>').join('')+'</div></fieldset>'+
  '<p class="helper">This guided exercise runs on your device. Use made-up details. You’ll get a prompt to try in an AI chat if you choose.</p>'+
  '<div class="actions"><button type="button" class="plain" id="exit">Close</button><button class="btn">Review the draft '+icon('arrow')+'</button></div></form>';
  document.querySelectorAll('.preset').forEach((btn,i)=>btn.onclick=()=>{
    selected=i;fields=samples[i].slice(1);method=null;
    document.querySelectorAll('.preset').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    fields.forEach((v,j)=>{const input=$('#f'+j);input.value=v;input.setCustomValidity('')});
    if(i===3)$('#f0').focus();
  });
  fields.forEach((_,i)=>$('#f'+i).oninput=e=>{fields[i]=e.target.value;e.target.setCustomValidity('')});
  document.querySelectorAll('.duration').forEach((btn,i)=>btn.onclick=()=>{
    minutes=[15,30,60][i];
    document.querySelectorAll('.duration').forEach(b=>b.setAttribute('aria-pressed',b===btn));
  });
  $('#exit').onclick=closePage;
  $('#brief').onsubmit=e=>{
    e.preventDefault();
    fields=fields.map(v=>v.trim());
    const missing=fields.findIndex(v=>!v);
    if(missing!==-1){let field=$('#f'+missing);field.setCustomValidity('Add a specific example before continuing.');field.reportValidity();return}
    step=2;lesson();
  };
}
function review(){
  const [who,skill]=fields.map(esc);
  const options=['Add more slides explaining the technique.','Give everyone time to try, get feedback and try again.','Close with a quiz on key terms.'];
  $('#stage').innerHTML='<p class="intro">Imagine an AI assistant gave you this outline for '+who+'. Will learners get to show they can '+skill+'?</p>'+
    '<div class="plan"><div class="small">Sample draft · '+minutes+' minutes</div><section><span class="mins">'+minutes*2/3+' min</span><span>Explain how to '+skill+'.</span></section><section><span class="mins">'+minutes/3+' min</span><span>Take questions from the group.</span></section></div>'+
    '<h3>What would you ask it to change?</h3><div>'+options.map((t,i)=>'<button class="option" aria-pressed="'+(method===i)+'">'+t+'</button>').join('')+'</div>'+
    '<p id="feedback" role="status"></p><div class="actions"><button class="plain" id="back">Back</button><button id="next" class="btn" disabled>See my plan '+icon('arrow')+'</button></div>';
  function answer(i){
    method=i;
    document.querySelectorAll('.option').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    $('#feedback').textContent=['More information can help, but how will you see them use it? Try another change.','Exactly. A practice round lets you check the skill. Ask for a second attempt so people can use the feedback.','A quiz can check vocabulary. What would let people demonstrate the skill itself? Try again.'][i];
    $('#next').disabled=i!==1;
  }
  document.querySelectorAll('.option').forEach((btn,i)=>btn.onclick=()=>answer(i));
  if(method!==null)answer(method);
  $('#back').onclick=()=>{step=1;lesson()};
  $('#next').onclick=()=>{step=3;lesson()};
}
function result(){
  const [who,skill,example,check]=fields;
  const times={15:[2,3,4,4,2],30:[3,5,8,10,4],60:[5,10,15,20,10]}[minutes];
  const rows=[
    ['Open with a question','Ask the group, “When would you need to '+skill+'?” Take one example from the room.'],
    ['Show an example',example+'\nAsk what stands out. Look for '+check+'.'],
    ['First attempt','Give everyone a turn to '+skill+'. Let them use a situation from their own life.'],
    ['Feedback and a retry','In pairs, check for '+check+'. Name one thing that worked and suggest one change. Switch roles and repeat the task with that change.'],
    ['Take it home','Ask each person to name one thing they changed and where they will try this next.']
  ];
  const summary=minutes+' minutes for '+who+'\nLearn to '+skill;
  const agenda=summary+'\n\n'+rows.map(([name,text],i)=>times[i]+' min · '+name+'\n'+text).join('\n\n');
  const prompt='Help me teach '+who+' to '+skill+'. I have '+minutes+' minutes. Use this example from my notes. '+example+'\n\nLearners should demonstrate '+check+'.\n\nWrite a timed agenda with an opening question, a demonstration, paired practice, feedback, a second attempt and a closing reflection. Give at least half the session to practice and feedback. Include a short script for each part and one new example, clearly labeled as fictional. Check that the minutes add up. Flag anything I should verify before I teach.';
  $('#stage').innerHTML='<p class="intro">'+esc(summary).replace('\n','<br>')+'</p><div class="plan">'+rows.map(([name,text],i)=>'<section><span class="mins">'+times[i]+' min</span><div><strong>'+name+'</strong>'+esc(text).replaceAll('\n','<br>')+'</div></section>').join('')+'</div>'+
    '<div class="result-buttons"><button class="btn" id="download">Save plan &amp; prompt ↓</button><button class="secondary" id="copy-agenda">Copy plan</button></div>'+
    '<h3>Try it in an AI chat</h3><p class="intro">Copy this prompt into your preferred assistant to get a teaching script. Compare it with the plan above. Check the timing and examples, then change anything that feels wrong for your group.</p>'+
    '<p class="prompt">'+esc(prompt)+'</p><div class="result-buttons"><button class="btn" id="copy-prompt">'+icon('copy')+' Copy prompt</button><a class="secondary" target="_blank" rel="noopener" href="https://chatgpt.com/">Open ChatGPT ↗</a></div>'+
    '<p class="helper">Only paste information you’re comfortable sharing with that service.</p>'+
    '<div class="actions"><button class="plain" id="revise">Edit plan</button><button class="plain" id="reset">Start over</button><a class="plain" href="#contribute">Tell us how it went ↗</a></div>';
  $('#copy-prompt').onclick=e=>copy(prompt,e.currentTarget);
  $('#copy-agenda').onclick=e=>copy(agenda,e.currentTarget);
  $('#download').onclick=()=>{
    const file=new Blob([agenda+'\n\nPROMPT\n\n'+prompt+'\n\nPositive Futures · davidgabeau.com/positive-futures'],{type:'text/plain;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='my-workshop.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  };
  $('#revise').onclick=()=>{step=1;lesson()};
  $('#reset').onclick=()=>{step=1;selected=0;minutes=30;fields=samples[0].slice(1);method=null;lesson()};
}
render();
