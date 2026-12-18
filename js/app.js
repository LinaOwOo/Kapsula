
(()=>{
const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const DAY=864e5, KEY='orbita365';

/* ---------- фон: звёзды и кометы ---------- */
const sky=$('#sky'), sx=sky.getContext('2d');
let stars=[], comets=[], W=0, H=0;
function sizeSky(){W=sky.width=innerWidth;H=sky.height=innerHeight;stars=Array.from({length:Math.min(220,W*H/5000)},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.4+.3,p:Math.random()*7}));if(reduced)drawSky(0)}
function drawSky(t){
 sx.clearRect(0,0,W,H);
 for(const s of stars){sx.globalAlpha=.4+.5*Math.abs(Math.sin(t/1400+s.p));sx.fillStyle='#e9e4ff';sx.beginPath();sx.arc(s.x,s.y,s.r,0,7);sx.fill()}
 if(reduced){sx.globalAlpha=1;return}
 if(comets.length<3&&Math.random()<.012)comets.push({x:Math.random()*W+150,y:-20,v:4+Math.random()*4,a:1});
 comets=comets.filter(c=>c.a>0);
 for(const c of comets){c.x-=c.v;c.y+=c.v*.7;c.a-=.008;const g=sx.createLinearGradient(c.x,c.y,c.x+90,c.y-63);g.addColorStop(0,'#bfe6ff');g.addColorStop(1,'rgba(108,196,255,0)');sx.globalAlpha=Math.max(c.a,0);sx.strokeStyle=g;sx.lineWidth=2.5;sx.beginPath();sx.moveTo(c.x,c.y);sx.lineTo(c.x+90,c.y-63);sx.stroke()}
 sx.globalAlpha=1;requestAnimationFrame(drawSky)
}
addEventListener('resize',sizeSky);sizeSky();if(!reduced)requestAnimationFrame(drawSky);

/* ---------- хранилище ---------- */
let state={capsule:null,best:0}, ref=null, mode='memory', ready=false, loadFailed=false, queue=Promise.resolve();
const valid=c=>c&&typeof c.text==='string'&&Number.isFinite(c.createdAt)&&Number.isFinite(c.openAt)&&c.openAt>c.createdAt;
function adopt(d){if(!d)return;state.best=Number(d.best)||0;state.capsule=valid(d.capsule)?d.capsule:null}
function readLocal(){try{const v=localStorage.getItem(KEY);mode='local';if(v)adopt(JSON.parse(v))}catch(e){mode='memory'}}
async function initStore(){
 if(window.claude&&window.claude.use){
  try{
   const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]);
   const id=db&&user?await user.id():null;
   if(id){
    ref=db.doc('data/users/'+id+'/capsule');
    try{const s=await Promise.race([ref.get(),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),10000))]);if(s.exists)adopt(s.data());mode='cloud'}
    catch(e){loadFailed=true}
   }
  }catch(e){}
 }
 if(mode!=='cloud'&&!loadFailed)readLocal();
 ready=true;note();render();$('#best').textContent=state.best;
}
function note(){
 $('#storeNote').textContent=loadFailed?'Хранилище сейчас не отвечает. Обнови страницу чуть позже.':
 mode==='cloud'?'Капсула сохраняется в твоём личном разделе этой страницы. Всё равно скачай резервную копию.':
 mode==='local'?'Капсула хранится только в этом браузере. Если очистить данные сайта, она пропадёт, поэтому скачай копию.':
 'Этот режим не умеет сохранять данные: после закрытия страницы капсула пропадёт. Скачай копию.';
}
function save(){
 const snap=JSON.parse(JSON.stringify(state));
 const job=queue.then(async()=>{
  if(loadFailed)throw new Error('load');
  if(mode==='cloud')await ref.set(snap);else if(mode==='local')localStorage.setItem(KEY,JSON.stringify(snap));
 });
 queue=job.catch(()=>{});
 return job;
}
const saveQuiet=()=>save().catch(()=>toast('Не получилось сохранить. Скачай копию капсулы.'));
let toastT;
function toast(t){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,5000)}

/* ---------- экраны капсулы ---------- */
const app=$('#app');
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const button=(text,fn,cls='')=>{const b=el('button',text,'btn '+cls);b.type='button';b.onclick=fn;return b};
const row=(...k)=>{const r=el('div',null,'row');r.append(...k);return r};
const fmt=t=>new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
function plusMonths(n){const d=new Date(),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.getTime()}
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
let view='', draft={name:'',text:'',dream:'',mood:'Мечтаю',term:'12',date:''};

function current(){const c=state.capsule;if(!c)return'form';if(c.openedAt)return'open';return Date.now()>=c.openAt?'arrived':'flight'}
function render(){
 app.replaceChildren();
 if(!ready)return app.append(el('p','Загрузка…'));
 if(loadFailed)return app.append(el('p','Не удалось проверить, есть ли уже капсула. Чтобы случайно не стереть её, запуск пока отключён.'),row(button('Обновить страницу',()=>location.reload())));
 view=current();({form:formView,flight:flightView,arrived:arrivedView,open:openView})[view]();
 $('#heroBtn').textContent=view==='form'?'Собрать капсулу':view==='arrived'?'Принять посадку':'К моей капсуле';
}
function field(id,label,node,key){const l=el('label',label);l.htmlFor=id;node.id=id;node.value=draft[key];node.oninput=()=>draft[key]=node.value;app.append(l,node);return node}
function chips(title,list,key,onPick){
 app.append(el('label',title));const box=el('div',null,'chips');box.setAttribute('role','group');box.setAttribute('aria-label',title);
 for(const [v,t] of list){const b=el('button',t,'chip');b.type='button';b.setAttribute('aria-pressed',draft[key]===v);b.onclick=()=>{draft[key]=v;[...box.children].forEach(x=>x.setAttribute('aria-pressed',x===b));onPick&&onPick()};box.append(b)}
 app.append(box);
}
function formView(){
 const name=field('fName','Как тебя зовут?',el('input'),'name');name.type='text';name.maxLength=40;name.placeholder='Имя пилота';
 const text=field('fText','Письмо себе в будущее',el('textarea'),'text');text.maxLength=8000;text.placeholder='Привет! Сейчас я… А ты уже…?';
 const dream=field('fDream','Что должно сбыться к возвращению капсулы? (можно пропустить)',el('input'),'dream');dream.type='text';dream.maxLength=200;
 chips('Настроение сегодня',['Мечтаю','Радуюсь','Волнуюсь','Спокойствие','Полный вперёд'].map(x=>[x,x]),'mood');
 const date=el('input');date.type='date';date.setAttribute('aria-label','Дата возвращения');date.style.marginTop='10px';date.min=iso(new Date(Date.now()+DAY));date.value=draft.date;date.oninput=()=>draft.date=date.value;
 chips('Когда капсула вернётся?',[['12','Через год'],['6','Через 6 месяцев'],['1','Через месяц'],['custom','Своя дата']],'term',()=>date.hidden=draft.term!=='custom');
 date.hidden=draft.term!=='custom';app.append(date);
 const msg=el('p','','msg');let armed=false;
 const go=button('Запустить капсулу',async()=>{
  const openAt=draft.term==='custom'?(draft.date?new Date(draft.date+'T00:00:00').getTime():NaN):plusMonths(+draft.term);
  if(!draft.text.trim()){msg.textContent='Напиши хотя бы пару строк в письме.';text.focus();return}
  if(!(openAt>Date.now())){msg.textContent='Выбери дату в будущем.';return}
  if(!armed){armed=true;go.textContent='Да, запечатать и запустить';msg.textContent='Письмо скроется до '+fmt(openAt)+' Нажми ещё раз для запуска.';return}
  go.disabled=true;
  state.capsule={name:draft.name.trim(),text:draft.text.trim(),dream:draft.dream.trim(),mood:draft.mood,createdAt:Date.now(),openAt,dust:0};
  try{await save()}catch(e){state.capsule=null;go.disabled=false;msg.textContent='Не получилось сохранить капсулу. Письмо осталось в форме, попробуй ещё раз.';return}
  show('launch',null,()=>{draft.text=draft.dream='';render()});
 });
 app.oninput=()=>{if(armed){armed=false;go.textContent='Запустить капсулу';msg.textContent=''}};
 app.append(row(go,importBtn(msg),button('Показать пример посадки',demo,'ghost')),msg);
}
function importBtn(msg){
 const input=el('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
 input.onchange=async()=>{try{const d=JSON.parse(await input.files[0].text());if(!valid(d))throw 0;state.capsule=d;try{await save()}catch(e){toast('Копия открыта, но не сохранилась.')}render()}catch(e){msg.textContent='Это не похоже на копию капсулы.'}input.value=''};
 const wrap=el('span');wrap.append(button('Загрузить копию',()=>input.click(),'ghost'),input);return wrap;
}
let dl=null;
if(window.claude&&window.claude.use)claude.use('downloads').then(d=>{dl=d}).catch(()=>{});
async function backup(){
 const data=JSON.stringify(state.capsule,null,2),filename='kapsula-vremeni.json';
 try{
  if(window.claude){if(!dl)dl=await claude.use('downloads');if(!dl)return toast('Скачивание здесь недоступно.');await dl.save({filename,data})}
  else{const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=filename;a.click()}
 }catch(e){if(e.code!=='declined')toast('Не получилось скачать копию.')}
}
function calendarLink(){
 const a=el('a','Напомнить в Google Календаре','btn ghost'),d=new Date(state.capsule.openAt),n=new Date(d);n.setDate(n.getDate()+1);
 const s=x=>iso(x).replace(/-/g,'');
 a.href='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('Капсула времени возвращается ✦')+'&dates='+s(d)+'/'+s(n)+'&details='+encodeURIComponent('Открой сайт «Kapsula» и прими посадку.');
 a.target='_blank';a.rel='noopener';return a;
}
const EVENTS=[[0,'Старт','Капсула покинула Землю'],[.25,'Пояс астероидов','Самое время проверить щит в мини-игре'],[.5,'Половина пути','Бортовой кот передаёт: полёт нормальный'],[.75,'Разворот домой','Курс на твою планету'],[.97,'Вход в атмосферу','Готовь посадочную площадку'],[1,'Посадка','Письмо ждёт тебя']];
let ui=null;
function flightView(){
 const c=state.capsule;
 app.append(el('h3',(c.name?c.name+', капсула':'Капсула')+' в полёте'),el('p','Вернётся '+fmt(c.openAt)+' До этого письмо запечатано, но капсулу можно вернуть досрочно.','small'));
 const count=el('div',null,'count');const nums=['дней','часов','минут','секунд'].map(t=>{const d=el('div'),b=el('strong','0');d.append(b,el('span',t));count.append(d);return b});
 const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 600 170');svg.setAttribute('class','route');svg.setAttribute('role','img');
 svg.innerHTML='<path id="orb" d="M60 120C130-25 470-25 540 120" fill="none" stroke="#8e8cf5" stroke-width="2" stroke-dasharray="4 7"/><circle cx="60" cy="125" r="28" fill="#6cc4ff"/><path d="M42 112q18-6 22 8t20 6" stroke="#cdf0c6" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="540" cy="125" r="28" fill="#6cc4ff"/><path d="M522 112q18-6 22 8t20 6" stroke="#cdf0c6" stroke-width="8" fill="none" stroke-linecap="round"/><g fill="#d9ceff" opacity=".75"><path d="m160 32 12-7 11 8-5 12-15-2z"/><path d="m190 12 8-3 5 7-8 6z"/></g><g id="pod"><circle r="17" fill="#cdf0c6" opacity=".22"/><path d="M-8 7Q-9-9 0-13 9-9 8 7z" fill="#fff"/><circle cy="-3" r="3" fill="#2b2394"/></g><g fill="#bcb8ea" font-size="13" text-anchor="middle"><text x="60" y="168">сегодняшняя ты</text><text x="540" y="168">будущая ты</text></g>';
 const pct=el('p','','small');pct.style.textAlign='center';
 const log=el('ul',null,'log');const items=EVENTS.map(([p,t,d])=>{const li=el('li'),i=el('i','○'),box=el('div',t);box.append(el('small',d+' · '+fmt(c.createdAt+(c.openAt-c.createdAt)*p)));li.append(i,box);log.append(li);return[p,li,i]});
 const msg=el('p','','msg');let armed=false,earlyArmed=false;
 const calm=()=>{armed=earlyArmed=false;cancel.textContent='Удалить капсулу';early.textContent='Вернуть досрочно';keep.hidden=true;msg.textContent=''};
 const early=button('Вернуть досрочно',()=>{
  if(!earlyArmed){calm();earlyArmed=true;early.textContent='Да, вернуть сейчас';keep.hidden=false;msg.textContent='Капсула ещё в пути. Если вернуть её сейчас, письмо откроется, и запечатать этот полёт снова не получится.';return}
  show('land',null,()=>{c.openedAt=Date.now();c.early=c.openedAt<c.openAt;saveQuiet();render();$('#capsule').scrollIntoView()});
 },'ghost');
 const keep=button('Пусть летит дальше',()=>calm(),'ghost');keep.hidden=true;
 const cancel=button('Удалить капсулу',()=>{if(!armed){calm();armed=true;keep.hidden=false;cancel.textContent='Точно удалить навсегда';msg.textContent='Письмо исчезнет. Нажми ещё раз, если уверена.';return}state.capsule=null;saveQuiet();render()},'ghost');
 app.append(count,svg,pct,log,row(calendarLink(),button('Скачать копию',backup,'ghost')),row(button('Репетиция посадки',demo),early,keep,cancel),msg,el('p','В репетиции показывается пример, настоящее письмо останется закрытым. В файле копии текст письма виден, так что не подглядывай.','small'));
 ui={nums,svg,pct,items};tick();
}
function tick(){
 if(!ready||loadFailed||!$('#show').hidden)return;
 if(view==='flight'&&current()==='arrived'){render();toast('📡 Входящий сигнал! Твоя капсула вернулась.');return}
 if(view!=='flight'||!ui)return;
 const c=state.capsule,left=Math.max(0,c.openAt-Date.now()),p=Math.min(1,Math.max(0,(Date.now()-c.createdAt)/(c.openAt-c.createdAt)));
 [left/DAY,left/36e5%24,left/6e4%60,left/1e3%60].forEach((v,i)=>ui.nums[i].textContent=Math.floor(v));
 const path=ui.svg.querySelector('#orb'),pt=path.getPointAtLength(path.getTotalLength()*p);
 ui.svg.querySelector('#pod').setAttribute('transform',`translate(${pt.x} ${pt.y})`);
 ui.svg.setAttribute('aria-label','Пройдено '+Math.floor(p*100)+'% пути');
 ui.pct.textContent='Пройдено '+(p*100).toFixed(1)+'% пути · звёздной пыли на борту: '+(c.dust||0);
 ui.items.forEach(([q,li,i])=>{const on=p>=q;li.classList.toggle('on',on);i.textContent=on?'✦':'○'});
}
setInterval(tick,1000);
function arrivedView(){
 const c=state.capsule;
 app.append(el('h3','📡 Входящий сигнал из прошлого'),el('p','Капсула, запущенная '+fmt(c.createdAt)+', вышла на орбиту и запрашивает посадку.'),
 row(button('Принять посадку',()=>show('land',null,()=>{c.openedAt=Date.now();saveQuiet();render();$('#capsule').scrollIntoView()}))));
}
function openView(){
 const c=state.capsule;
 app.append(el('h3',(c.name?c.name+', тебе':'Тебе')+' письмо из прошлого'),el('p',`Запущено ${fmt(c.createdAt)} · настроение: ${c.mood||'не указано'} · звёздной пыли: ${c.dust||0}`,'small'),el('div',c.text,'letter'));
 if(c.early)app.insertBefore(el('p',`Возвращена досрочно ${fmt(c.openedAt)} По плану посадка была ${fmt(c.openAt)}`,'small'),app.querySelector('.letter'));
 if(c.dream){app.append(el('p','Тогда ты загадала: '+c.dream));app.lastChild.style.marginTop='16px';
  const answer=el('p',c.answer?'Твой ответ: '+c.answer:'Сбылось?','small');
  const box=el('div',null,'chips');for(const a of['Да!','Отчасти','Ещё в пути','Мечта изменилась']){const b=el('button',a,'chip');b.type='button';b.setAttribute('aria-pressed',c.answer===a);b.onclick=()=>{c.answer=a;saveQuiet();render()};box.append(b)}
  app.append(answer,box)}
 let armed=false;const msg=el('p','','msg');
 const again=button('Новая капсула',()=>{if(!armed){armed=true;again.textContent='Заменить это письмо новым';msg.textContent='Старое письмо удалится. Сначала скачай копию, если хочешь его сохранить.';return}state.capsule=null;saveQuiet();render()});
 app.append(row(button('Скачать копию',backup,'ghost'),again),msg);
}
function demo(){show('land','Это репетиция. Настоящая капсула прилетит в свой день.')}

/* ---------- анимации запуска и посадки ---------- */
const sc=$('#showCanvas'),g=sc.getContext('2d');
function show(kind,demoText,after){
 const box=$('#show'),cap=$('#caption'),done=$('#done'),skip=$('#skip'),back=document.activeElement;
 stopGame();box.hidden=false;done.hidden=true;skip.hidden=false;document.body.style.overflow='hidden';skip.focus();
 const dur=kind==='launch'?5200:8000;let start=null,raf,parts=[],finished=false,last='';
 const say=t=>{if(t!==last)cap.textContent=last=t};
 const close=()=>{cancelAnimationFrame(raf);box.hidden=true;document.body.style.overflow='';box.onkeydown=null;after&&after();if(back&&back.isConnected)back.focus()};
 const finish=()=>{finished=true;skip.hidden=true;done.hidden=false;done.textContent=demoText?'Вернуться':kind==='launch'?'Следить за полётом':'Открыть письмо';say(demoText||(kind==='launch'?'Капсула на орбите. До встречи в будущем!':'Капсула приземлилась. Тебе письмо ✉'));done.focus()};
 done.onclick=close;
 skip.onclick=()=>{start=performance.now()-dur};
 box.onkeydown=e=>{if(e.key==='Escape'){finished?close():skip.onclick()}if(e.key==='Tab'){e.preventDefault();(finished?done:skip).focus()}};
 if(reduced)start=performance.now()-dur;
 const frame=now=>{
  if(start===null)start=now;
  const t=Math.min(1,Math.max(0,(now-start)/dur));
  const w=sc.width=sc.clientWidth,h=sc.height=sc.clientHeight,ground=h*.76,s=Math.min(1.3,w/420,h/560);
  const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#080626');bg.addColorStop(1,'#2b2394');g.fillStyle=bg;g.fillRect(0,0,w,h);
  for(let i=0;i<110;i++){const x=(i*137.5)%w,y=(i*89.3+(kind==='launch'?t*t*h*1.4:0))%h;g.fillStyle='rgba(233,228,255,'+(.35+(i%5)*.13)+')';g.fillRect(x,y,i%7?1.6:2.8,i%7?1.6:2.8)}
  g.fillStyle='rgba(108,196,255,.25)';g.beginPath();g.arc(w*.82,h*.3,50*s,0,7);g.fill();
  let x=w/2,y,rot=0,fire=0,chute=0,hatch=0,shake=0,drop=0;
  if(kind==='launch'){
   const k=Math.max(0,(t-.22)/.78);y=ground-36*s-k*k*(ground+200*s);fire=t>.15?1:0;if(t>.12&&t<.4)shake=4;drop=k*k*h*.9;
   if(!finished)say(t<.08?'3…':t<.15?'2…':t<.22?'1…':'Пуск! ✦');
  }else{
   if(t<.3){const k=t/.3;x=w*(1.05-.55*k);y=-60+k*(h*.34+60);rot=-.7*(1-k);fire=2;if(!finished)say('Вход в атмосферу…')}
   else if(t<.68){const k=(t-.3)/.38;y=h*.34+k*(ground-110*s-h*.34);chute=Math.min(1,k*5);rot=Math.sin(k*11)*.11*(1-k);x=w/2+Math.sin(k*7)*22*(1-k);if(!finished)say('Парашют раскрыт')}
   else if(t<.78){const k=(t-.68)/.1;y=ground-110*s+(1-(1-k)**2)*74*s;fire=1;if(!finished)say('Касание через 3, 2, 1…')}
   else{y=ground-36*s;if(t<.84)shake=9*(1-(t-.78)/.06);hatch=Math.min(1,Math.max(0,(t-.85)/.12));if(!finished)say('Есть посадка!')}
  }
  g.save();if(shake&&!reduced)g.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  g.save();g.translate(0,drop);
  g.fillStyle='#8e8cf5';g.beginPath();g.moveTo(-10,h+10);[[0,.74],[.14,.66],[.24,.73],[.38,.77],[.62,.77],[.76,.68],[.83,.72],[.92,.61],[1,.7]].forEach(p=>g.lineTo(p[0]*w,p[1]*h));g.lineTo(w+10,h+10);g.fill();
  g.fillStyle='#3d34b0';g.beginPath();g.moveTo(-10,h+10);g.lineTo(-10,ground+8);g.quadraticCurveTo(w/2,ground-12,w+10,ground+8);g.lineTo(w+10,h+10);g.fill();
  g.restore();
  const touching=(kind==='land'&&t>.74&&t<.9)||(kind==='launch'&&t>.15&&t<.5);
  if(touching&&!reduced)for(let i=0;i<4;i++)parts.push({x:w/2,y:ground,vx:(Math.random()-.5)*9,vy:-Math.random()*1.8,r:4+Math.random()*9,a:.7});
  parts=parts.filter(p=>p.a>0);for(const p of parts){p.x+=p.vx;p.y+=p.vy;p.r+=.35;p.a-=.016;g.fillStyle=`rgba(217,206,255,${Math.max(0,p.a)})`;g.beginPath();g.arc(p.x,p.y,p.r*s,0,7);g.fill()}
  g.save();g.translate(x,y);g.rotate(rot);g.scale(s,s);
  if(fire){const f=(fire===2?90:55)+Math.random()*22;const fg=g.createLinearGradient(0,20,0,30+f);fg.addColorStop(0,'#fff6c8');fg.addColorStop(.45,'#ff9f6b');fg.addColorStop(1,'rgba(255,90,160,0)');g.fillStyle=fg;g.save();if(fire===2){g.rotate(Math.PI+.1);g.translate(0,-4)}g.beginPath();g.moveTo(-18,24);g.quadraticCurveTo(0,40+f*1.4,18,24);g.fill();g.restore()}
  if(chute){g.save();g.translate(0,-44);g.scale(chute,chute);g.strokeStyle='#d9ceff';g.beginPath();for(const a of[-70,-25,25,70]){g.moveTo(a,-70);g.lineTo(a*.12,12)}g.stroke();for(let i=0;i<4;i++){g.fillStyle=i%2?'#cdf0c6':'#d9ceff';g.beginPath();g.moveTo(0,-70);g.ellipse(0,-70,76,56,0,Math.PI+i*Math.PI/4,Math.PI+(i+1)*Math.PI/4);g.fill()}g.restore()}
  g.fillStyle='#7770d8';g.beginPath();g.moveTo(-26,6);g.lineTo(-46,36);g.lineTo(-20,28);g.moveTo(26,6);g.lineTo(46,36);g.lineTo(20,28);g.fill();
  g.fillStyle='#f4f2ff';g.beginPath();g.moveTo(-30,28);g.bezierCurveTo(-34,-14,-18,-42,0,-50);g.bezierCurveTo(18,-42,34,-14,30,28);g.fill();
  g.fillStyle='#8e8cf5';g.fillRect(-30,14,60,7);
  g.fillStyle='#2b2394';g.beginPath();g.arc(0,-12,13,0,7);g.fill();g.strokeStyle='#6cc4ff';g.lineWidth=3;g.stroke();
  if(hatch){const lg=g.createRadialGradient(0,-48,2,0,-48,110);lg.addColorStop(0,`rgba(255,246,200,${hatch*.85})`);lg.addColorStop(1,'rgba(255,246,200,0)');g.fillStyle=lg;g.beginPath();g.arc(0,-48,110,0,7);g.fill();
   g.save();g.translate(0,-48-hatch*82+(finished?Math.sin(now/500)*4:0));g.scale(hatch,hatch);g.fillStyle='#fff';g.fillRect(-34,-23,68,46);g.strokeStyle='#8e8cf5';g.lineWidth=2;g.beginPath();g.moveTo(-34,-23);g.lineTo(0,5);g.lineTo(34,-23);g.stroke();g.fillStyle='#ff8fb8';g.beginPath();g.arc(0,5,6,0,7);g.fill();g.restore()}
  g.restore();g.restore();
  if(t>=1&&!finished)finish();
  if(!(finished&&reduced))raf=requestAnimationFrame(frame);
 };
 raf=requestAnimationFrame(frame);
}

/* ---------- мини-игра ---------- */
const cv=$('#game'),c2=cv.getContext('2d');
let G=null,gRaf=0,paused=false,keys={};
function sizeGame(){const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=r.width*d;cv.height=r.height*d;c2.setTransform(d,0,0,d,0,0);if(G){G.w=r.width;G.h=r.height;G.x=Math.min(G.x,G.w-18)}}
const hud=()=>{$('#score').textContent=G.score;$('#lives').textContent='♥'.repeat(Math.max(0,G.lives))||'0';$('#dust').textContent=G.dust;$('#best').textContent=Math.max(state.best,G.score)};
function startGame(){
 G={score:0,lives:3,dust:0,rocks:[],shots:[],gems:[],bits:[],time:0,next:.6,gem:1.5,fire:0,safe:0,last:null,x:0,w:0,h:0};
 sizeGame();G.x=G.w/2;paused=false;keys={};$('#cover').hidden=true;$('#pause').disabled=false;$('#pause').textContent='Пауза';cv.tabIndex=0;cv.focus({preventScroll:true});hud();gRaf=requestAnimationFrame(loop);
}
function setPause(v){
 if(!G||paused===v)return;paused=v;$('#pause').textContent=v?'Продолжить':'Пауза';
 if(v)cancelAnimationFrame(gRaf);else{G.last=null;keys={};gRaf=requestAnimationFrame(loop)}
}
function stopGame(){setPause(true)}
function endGame(){
 cancelAnimationFrame(gRaf);const score=G.score,dust=G.dust,rec=score>state.best;
 if(rec)state.best=score;
 const c=state.capsule,flying=c&&!c.openedAt&&Date.now()<c.openAt;if(flying)c.dust=(c.dust||0)+dust;
 if(ready&&!loadFailed&&(rec||(flying&&dust)))saveQuiet();
 G=null;$('#pause').disabled=true;$('#cover').hidden=false;$('#coverTitle').textContent=rec?'Новый рекорд: '+score:'Очки: '+score;
 $('#coverText').textContent=flying?`На борт капсулы добавлено звёздной пыли: ${dust}.`:`Собрано звёздной пыли: ${dust}.`;$('#start').textContent='Ещё раз';
}
function rock(x,y,r,vx,vy){return{x,y,r,vx,vy,a:0,va:(Math.random()-.5)*2,hp:r>34?3:1,pts:Array.from({length:10},()=>.75+Math.random()*.3)}}
function burst(x,y,col){for(let i=0;i<12;i++)G.bits.push({x,y,vx:(Math.random()-.5)*180,vy:(Math.random()-.5)*180,t:.5,col})}
function loop(now){
 const dt=G.last===null?0:Math.min(.033,(now-G.last)/1000);G.last=now;G.time+=dt;
 const {w,h}=G,py=h-52,hard=1+Math.min(1.6,G.time/50);
 if(keys.l)G.x-=380*dt;if(keys.r)G.x+=380*dt;G.x=Math.max(18,Math.min(w-18,G.x));
 if((G.next-=dt)<=0){const r=Math.random()<.15?40+Math.random()*10:13+Math.random()*16;G.rocks.push(rock(Math.random()*w,-r,r,(Math.random()-.5)*50,(80+Math.random()*80)*hard));G.next=(.85+Math.random()*.4)/hard}
 if((G.gem-=dt)<=0){G.gems.push({x:20+Math.random()*(w-40),y:-10});G.gem=1.6+Math.random()}
 if((G.fire-=dt)<=0){G.shots.push({x:G.x,y:py-22});G.fire=.38}
 G.safe=Math.max(0,G.safe-dt);
 for(const s of G.shots)s.y-=520*dt;
 const born=[];
 for(const a of G.rocks){a.x+=a.vx*dt;a.y+=a.vy*dt;a.a+=a.va*dt;
  for(const s of G.shots)if(!s.dead&&a.hp>0&&Math.hypot(a.x-s.x,a.y-s.y)<a.r+3){s.dead=true;if(--a.hp<=0){G.score+=a.r>34?50:10;burst(a.x,a.y,'#d9ceff');if(a.r>34)born.push(rock(a.x,a.y,18,-70,a.vy),rock(a.x,a.y,18,70,a.vy))}}
  if(a.hp>0&&!G.safe&&Math.hypot(a.x-G.x,a.y-py)<a.r*.85+13){a.hp=0;G.lives--;G.safe=1.5;burst(G.x,py,'#ff8fb8')}}
 for(const m of G.gems){m.y+=110*dt;if(Math.hypot(m.x-G.x,m.y-py)<26){m.dead=true;G.dust++;G.score+=5;burst(m.x,m.y,'#cdf0c6')}}
 for(const b of G.bits){b.x+=b.vx*dt;b.y+=b.vy*dt;b.t-=dt}
 G.rocks=G.rocks.filter(a=>a.hp>0&&a.y<h+60).concat(born);G.shots=G.shots.filter(s=>!s.dead&&s.y>-10);G.gems=G.gems.filter(m=>!m.dead&&m.y<h+12);G.bits=G.bits.filter(b=>b.t>0);
 c2.clearRect(0,0,w,h);
 for(let i=0;i<60;i++){c2.fillStyle='rgba(233,228,255,.45)';c2.fillRect((i*131.7)%w,(i*77.1+G.time*(18+i%3*14))%h,1.6,1.6)}
 c2.fillStyle='#6cc4ff';for(const s of G.shots)c2.fillRect(s.x-2,s.y-8,4,12);
 for(const a of G.rocks){c2.save();c2.translate(a.x,a.y);c2.rotate(a.a);c2.fillStyle=a.r>34?'#a89cf0':'#7770d8';c2.beginPath();a.pts.forEach((k,i)=>{const q=i/10*6.283;c2.lineTo(Math.cos(q)*a.r*k,Math.sin(q)*a.r*k)});c2.closePath();c2.fill();c2.strokeStyle='#d9ceff';c2.lineWidth=1.5;c2.stroke();c2.fillStyle='#4a41b8';for(const [x,y,r] of[[-.3,-.2,.22],[.3,.25,.15]]){c2.beginPath();c2.arc(x*a.r,y*a.r,r*a.r,0,7);c2.fill()}c2.restore()}
 c2.fillStyle='#cdf0c6';c2.font='22px sans-serif';c2.textAlign='center';c2.textBaseline='middle';for(const m of G.gems)c2.fillText('✦',m.x,m.y);
 for(const b of G.bits){c2.globalAlpha=Math.max(0,b.t*2);c2.fillStyle=b.col;c2.fillRect(b.x,b.y,3,3)}c2.globalAlpha=1;
 if(!G.safe||Math.floor(G.safe*10)%2){c2.save();c2.translate(G.x,py);c2.fillStyle='#ff9f6b';c2.beginPath();c2.moveTo(-7,14);c2.lineTo(0,24+Math.random()*10);c2.lineTo(7,14);c2.fill();c2.fillStyle='#f4f2ff';c2.beginPath();c2.moveTo(0,-22);c2.quadraticCurveTo(17,-4,13,16);c2.lineTo(-13,16);c2.quadraticCurveTo(-17,-4,0,-22);c2.fill();c2.fillStyle='#2b2394';c2.beginPath();c2.arc(0,-2,6,0,7);c2.fill();c2.restore()}
 hud();if(G.lives<=0)return endGame();
 gRaf=requestAnimationFrame(loop);
}
$('#start').onclick=startGame;
$('#pause').onclick=()=>{setPause(!paused);if(!paused)cv.focus({preventScroll:true})};
const aim=e=>{if(G&&!paused){const r=cv.getBoundingClientRect();G.x=e.clientX-r.left}};
cv.onpointermove=aim;cv.onpointerdown=aim;
const KEYMAP={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
addEventListener('keydown',e=>{if(!G||!$('#show').hidden)return;if(KEYMAP[e.code]&&!paused){keys[KEYMAP[e.code]]=true;e.preventDefault()}if(e.key==='Escape')setPause(!paused)});
addEventListener('keyup',e=>{if(KEYMAP[e.code])keys[KEYMAP[e.code]]=false});
addEventListener('resize',()=>{if(G)sizeGame()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopGame()});
if('IntersectionObserver'in window)new IntersectionObserver(([e])=>{if(!e.isIntersecting)stopGame()}).observe(cv);

render();initStore();
})();

