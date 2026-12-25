{const $=i=>document.getElementById(i),KEY='pt-sm';let save={};try{save=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const star=n=>'<span class="stars" aria-label="'+n+' of 3 stars">'+[0,1,2].map(i=>`<svg viewBox="0 0 24 24"><path class="${i<n?'on':''}" d="M12 2l3 6.6 7 .8-5.200 4.900 1.400 7.100L12 17.800 5.800 21.400l1.400-7.100L2 9.400l7-.8z"/></svg>`).join('')+'</span>';
const DR=[['ne','Noradrenaline','mcg/kg/min',0,.6,.05,2],['vp','Vasopressin','units/min',0,.03,.03,2],['epi','Adrenaline','mcg/kg/min',0,.3,.02,2],
          ['dob','Dobutamine','mcg/kg/min',0,20,2.5,1],['mil','Milrinone','mcg/kg/min',0,.5,.125,3],['inh','Inhaled vasodilator','off or on',0,1,1,0]];
const TX=[['f250','250 mL fluid'],['f500','500 mL fluid'],['blood','Red cells'],['diur','Diuretic'],['drain','Drain pericardium'],['lyse','Thrombolysis'],['src','Control the bleeding']];
const FREE={id:'free',name:'Open circulation',tag:'No goals',bsa:1.9,who:'Your own patient. Move the dials, change the heart, and watch where the pressures settle.',
 brief:'Nothing here can be failed.',pt:{},goals:[],free:true,learn:[]};
let v,c,hold=0,run=false,used=0,wrong=0,S=[],acc=0,last=0,snd=null,beatAt=0,mute=true,ph=0;
const total=()=>HCASES.reduce((a,x)=>a+(save[x.id]||0),0);
const pl=o=>document.body.classList.toggle('playing',o);
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
function menu(){run=false;pl(false);$('sm-play').hidden=true;$('sm-menu').hidden=false;$('sm-over').hidden=true;const t=total();
 $('sm-rank').textContent=t>=21?'Shock Master':t>=15?'Senior fellow':t>=8?'Fellow':t>=1?'Resident':'New to the unit';$('sm-total').textContent=t+' of 21 stars';
 $('sm-cases').innerHTML=HCASES.map((x,i)=>`<button data-c="${i}"><small>${x.tag}</small><b>${x.name}</b>${star(save[x.id]||0)}</button>`).join('')+'<button data-c="free"><small>No goals, no failing</small><b>Open circulation</b><span>Build any patient and explore</span></button>'}
function over(h){$('sm-over').innerHTML='<div class="card" role="dialog" aria-label="Case information">'+h+'</div>';$('sm-over').hidden=false;const b=$('sm-over').querySelector('.btn');b&&b.focus({preventScroll:true})}
function load(x){c=x;v=new Hemo(c);v.prime();hold=0;used=wrong=0;S=[];ph=0;
 $('sm-menu').hidden=true;$('sm-play').hidden=false;pl(true);$('sm-name').textContent=c.name;
 $('sm-msg').textContent=c.free?'Change anything you like.':'Numbers you have not measured stay hidden. Examine first.';
 $('sm-free').hidden=!c.free;$('sm-treat').hidden=!!c.free;$('sm-goalbox').hidden=!!c.free;
 if(c.free){v.meas.pac=true;v.meas.echo='Open circulation.'}
 drips();draw();
 over(`<small>${c.tag}</small><h3>${c.name}</h3><p>${c.who}</p><p><strong>${c.brief}</strong></p>${c.goals.length?'<ul>'+c.goals.map(g=>`<li>${g[0]}</li>`).join('')+'</ul><p class="note">Reach every goal and hold them for 12 seconds. This patient changes faster than life.</p>':''}<button class="btn" data-go="start">Start</button>`);
 $('sm-play').scrollIntoView({block:'start'})}
function drips(){$('sm-dr').innerHTML=DR.map(([k,n,u])=>`<div class="ctl"><span>${n}</span><div><button data-k="${k}" data-d="-1" aria-label="Lower ${n}">−</button><b id="d-${k}"></b><button data-k="${k}" data-d="1" aria-label="Raise ${n}">+</button></div><small>${u}</small></div>`).join('');
 $('sm-treat').querySelector('div').innerHTML=TX.map(([a,b])=>`<button data-t="${a}">${b}</button>`).join('');vals()}
const vals=()=>DR.forEach(([k,,,,,,dp])=>$('d-'+k).textContent=k==='inh'?(v.d.inh?'On':'Off'):v.d[k].toFixed(dp).replace(/\.?0+$/,'')||'0');
const say=(t,k)=>{const m=$('sm-msg');m.textContent=t;m.dataset.k=k||''};
function end(win){run=false;let n=0,why=[];
 if(win){n=3;if(v.t>c.par*1.5){n--;why.push('It took a while.')}if(v.organ<85){n--;why.push('The organs took some damage on the way.')}
  if(used>1||wrong){n--;why.push(wrong?'One treatment was not needed.':'You leaned on the coach.')}n=Math.max(1,n);
  if(n>(save[c.id]||0)){save[c.id]=n;try{localStorage.setItem(KEY,JSON.stringify(save))}catch{}}}
 const i=HCASES.indexOf(c),cause=v.MAP()<45?'The blood pressure could not be held.':v.lac>16?'The lactate kept climbing; the tissues never got what they needed.':v.sat<.65?'The oxygen fell too far.':'The organs took more than they could stand.';
 over((win?star(n)+`<h3>${n===3?'Beautifully done':'Stable'}</h3><p>${why.join(' ')||'Quick, measured and gentle on the organs.'} Time ${Math.round(v.t)} s, organ reserve ${Math.round(v.organ)}%.</p>`
  :`<h3>Cardiac arrest</h3><p>${cause} This is the place to get it wrong. Read the points, then try again.</p>`)
  +'<ul>'+c.learn.map(l=>`<li>${l}</li>`).join('')+`</ul><button class="btn" data-go="${win&&HCASES[i+1]?'next':'again'}">${win&&HCASES[i+1]?'Next case':'Try again'}</button> <button class="btn line" data-go="${win&&HCASES[i+1]?'again':'menu'}">${win&&HCASES[i+1]?'Replay':'All cases'}</button>`)}
function logic(dt){if(c.free){v.dead=false;v.organ=100;v.bad=0;return}if(v.dead)return end(false);
 const ok=c.goals.every(g=>g[1](v)===true);hold=ok?hold+dt:Math.max(0,hold-dt*2);if(hold>=12)end(true)}
function tick(dt){for(let i=0;i<Math.round(dt/.01);i++){v.step(.01);
  ph+=v.hr/60*.01;if(ph>=1){ph-=1;if(!mute&&run)beep()}
  if(i%2===0){S.push([art(ph),cvp(ph),pa(ph)]);if(S.length>520)S.shift();S.n=(S.n||0)+1}}logic(dt)}
// waveform shapes
const sh=p=>p<.14?Math.sin(p/.14*Math.PI/2):.66*Math.exp(-(p-.14)*2.6)+(p>.19&&p<.27?.09*Math.sin((p-.19)/.08*Math.PI):0);
const art=p=>{const d=v.MAP()-v.pulse/3;return d+sh(p)*v.pulse};
const pa=p=>{const d=v.PAd();return d+sh(p)*(v.PAs()-v.PAd())};
const cvp=p=>{const a=p<.12?Math.sin(p/.12*Math.PI):p>.52&&p<.78?.9*Math.sin((p-.52)/.26*Math.PI):p>.88?.6*Math.sin((p-.88)/.12*Math.PI):0;
 return v.Pv+a*(v.Pe>3?1.1:1.8)};
const CVS=$('sm-cv'),X=CVS.getContext('2d');
function draw(){const W=CVS.clientWidth,H=CVS.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!W)return;
 if(CVS.width!==W*d||CVS.height!==H*d){CVS.width=W*d;CVS.height=H*d}X.setTransform(d,0,0,d,0,0);X.clearRect(0,0,W,H);
 const R=[['Arterial','mmHg','#ff8a94',0,Math.max(150,v.MAP()+v.pulse+20),.4,65],
          ['CVP','mmHg','#7cc0ef',-2,Math.max(24,v.Pv+8),.26,null],
          ['Pulmonary artery','mmHg','#ffd76a',0,Math.max(45,v.PAs()+10),.34,null]],N=520,n=S.n||0;let y0=0;
 R.forEach(([nm,u,col,a,b,f,mark],r)=>{const h=H*f,Y=q=>y0+h-6-(q-a)/(b-a)*(h-24);
  X.strokeStyle='#ffffff22';X.lineWidth=1;X.beginPath();X.moveTo(0,Y(a<0?0:a));X.lineTo(W,Y(a<0?0:a));
  if(mark){X.setLineDash([4,5]);X.moveTo(0,Y(mark));X.lineTo(W,Y(mark))}X.stroke();X.setLineDash([]);
  X.strokeStyle=col;X.lineWidth=2.2;X.lineJoin='round';X.beginPath();let pen=false;const L=S.length;
  for(let i=0;i<L;i++){const g=n-L+i,px=(g%N)/N*W;if(L===N&&i<18||g%N===0)pen=false;const yy=Y(S[i][r]);pen?X.lineTo(px,yy):X.moveTo(px,yy);pen=true}X.stroke();
  X.fillStyle=col;X.font='700 13px "Nunito Sans",sans-serif';X.fillText(nm+', '+u,8,y0+14);
  if(mark){X.fillStyle='#ffffff88';X.font='12px "Nunito Sans",sans-serif';X.fillText(mark,W-22,Y(mark)-4)}y0+=h})}
const q=(i,t,b)=>{const e=$(i);if(!e)return;e.textContent=t;e.parentNode.classList.toggle('bad',!!b)};
function hud(){const M=v.MAP(),pac=v.meas.pac,lab=v.meas.lab;
 q('m-map',Math.round(M),M<63);q('m-bp',Math.round(M+v.pulse*2/3)+'/'+Math.round(M-v.pulse/3));
 q('m-hr',Math.round(v.hr),v.hr>130);q('m-sat',Math.round(v.sat*100)+'%',v.sat<.9);q('m-cvp',Math.round(v.Pv),v.Pv>16);
 q('m-pa',pac?Math.round(v.PAs())+'/'+Math.round(v.PAd()):'?',pac&&v.Ppa>30);
 q('m-pcw',pac?Math.round(v.Pla):'?',pac&&v.Pla>20);
 q('m-ci',pac?v.CI().toFixed(1):'?',pac&&v.CI()<2.2);
 q('m-lac',lab?lab.lac.toFixed(1):v.labAt!=null?'…':'?',lab&&lab.lac>4);
 q('m-svo',lab?Math.round(lab.svo2*100)+'%':v.labAt!=null?'…':'?',lab&&lab.svo2<.6);
 q('m-uo',Math.round(v.uo),v.uo<30);
 $('sm-extra').textContent=pac?`SVR ${Math.round(v.SVR())} · cardiac power ${v.CPO().toFixed(2)} · PAPi ${v.Pv<2?'–':v.PAPi().toFixed(1)}`:'Float a pulmonary artery catheter to see the output, the wedge and the resistances.';
 $('sm-health').style.width=v.organ+'%';$('sm-health').parentNode.setAttribute('aria-valuenow',Math.round(v.organ));
 $('sm-time').textContent=Math.floor(v.t/60)+':'+String(Math.floor(v.t%60)).padStart(2,'0');
 $('sm-goals').innerHTML=c.goals.map(g=>{const r=g[1](v);return`<li class="${r===true?'ok':r===null?'un':'no'}"><i>${r===true?'✓':r===null?'?':'✗'}</i>${g[0]}</li>`}).join('');
 $('sm-hold').style.width=Math.min(100,hold/12*100)+'%';$('sm-holdt').textContent=hold>.2?'Holding steady':'Not stable yet';
 const beat=1+.1*Math.max(0,Math.sin(ph*Math.PI*2))*cl(v.co/5,.25,1.3);
 $('sm-heart').style.transform='scale('+beat.toFixed(3)+')';
 $('sm-hb').setAttribute('fill',v.sat<.88?'#9a86c9':M<58?'#b8405a':M<65?'#e56b80':'#ff92a0');
 $('sm-hm').setAttribute('d',M<58||v.lac>5?'M190 402Q216 374 244 402':hold>1?'M186 380Q216 420 248 380':'M194 392H240');
 const al=M<58?'Low blood pressure':v.sat<.88?'Low oxygen':v.Pla>24?'High filling pressure':v.lac>5?'High lactate':'';
 $('sm-alarm').textContent=al||'No alarms';$('sm-mon').classList.toggle('al',!!al);
 if(v.meas.plr&&v.meas.plr!=='pending'&&v.plrSaid!==v.meas.plr){v.plrSaid=v.meas.plr;say(v.meas.plr,'ok')}}
function beep(){try{snd=snd||new(window.AudioContext||webkitAudioContext)();const o=snd.createOscillator(),g=snd.createGain();
 o.frequency.value=430+(v.sat-.7)*1200;g.gain.setValueAtTime(.045,snd.currentTime);g.gain.exponentialRampToValueAtTime(.0001,snd.currentTime+.11);
 o.connect(g).connect(snd.destination);o.start();o.stop(snd.currentTime+.12)}catch{}}
let lh=0;function loop(t){requestAnimationFrame(loop);if(!v||$('shock').hidden||$('sm-play').hidden)return last=t;
 const dt=Math.min(.1,(t-last)/1000);last=t;if(run){acc+=dt;const k=Math.floor(acc*100)/100;if(k>=.01){acc-=k;tick(k)}}
 draw();if(t-lh>120){lh=t;hud()}}requestAnimationFrame(loop);
$('sm-cases').onclick=e=>{const b=e.target.closest('[data-c]');if(b)load(b.dataset.c==='free'?FREE:HCASES[+b.dataset.c])};
$('sm-over').onclick=e=>{const g=e.target.closest('[data-go]')?.dataset.go;if(!g)return;$('sm-over').hidden=true;
 if(g==='start')run=true;else if(g==='again')load(c);else if(g==='next')load(HCASES[HCASES.indexOf(c)+1]);else menu()};
$('sm-dr').onclick=e=>{const b=e.target.closest('[data-k]');if(!b||!run)return;const[k,n,,lo,hi,st,dp]=DR.find(z=>z[0]===b.dataset.k);
 const val=cl(+(v.d[k]+st*b.dataset.d).toFixed(4),lo,hi);v.set(k,val);vals();hud();
 say(val?`${n} at ${k==='inh'?'on':val}`:`${n} off`)};
$('sm-acts').onclick=e=>{const a=e.target.closest('[data-a]')?.dataset.a;if(!a||!run)return;
 if(a==='exam')say(v.exam());
 if(a==='echo')say(v.echo(),'ok');
 if(a==='pac'){v.pac();say('Pulmonary artery catheter floated. Output, wedge and resistances are on the monitor now.','ok')}
 if(a==='lab'){v.lab();say('Gas and lactate sent. Back in a few seconds.')}
 if(a==='plr'){const r=v.act('plr');say(r.t)}
 if(a==='coach'){used++;say(hcoach(v,c),'co')}};
$('sm-treat').onclick=e=>{const a=e.target.closest('[data-t]')?.dataset.t;if(!a||!run)return;
 const r=a==='f250'?v.act('fluid',250):a==='f500'?v.act('fluid',500):v.act(a);
 if(r.ok<0){wrong++;v.organ=Math.max(5,v.organ-10)}say(r.t,r.ok>0?'ok':r.ok<0?'bad':'')};
$('sm-quit').onclick=menu;
$('sm-pause').onclick=()=>{if($('sm-over').hidden){run=!run;$('sm-pause').textContent=run?'Pause':'Resume'}};
$('sm-sound').onclick=()=>{mute=!mute;$('sm-sound').textContent=mute?'Sound off':'Sound on';$('sm-sound').setAttribute('aria-pressed',!mute)};
addEventListener('hashchange',()=>pl(location.hash==='#shock'&&!$('sm-play').hidden));
[['El','f-el','Left ventricle',x=>x+'%'],['Er','f-er','Right ventricle',x=>x+'%'],['Rs','f-rs','Systemic resistance',x=>x],['Rp','f-rp','Pulmonary resistance',x=>x]].forEach(([k,i])=>{
 const el=$(i);if(!el)return;el.oninput=()=>{v.p[k]=k==='El'||k==='Er'?+el.value/100:+el.value/10;$('o-'+i).textContent=el.value+(k==='El'||k==='Er'?'% of normal':'')}});
{const fv=$('f-vol');if(fv)fv.oninput=()=>{const n=+fv.value;v.vol+=(n-(v.fvol||0))*10;v.fvol=n;$('o-f-vol').textContent=(n>0?'+':'')+(n*10)+' mL'}}
menu();window.SM={get v(){return v},get run(){return run},tick,load,CASES:HCASES,menu,set run(x){run=x}}}
