// Vent Master physiology. One lung compartment, real-time breaths, faster-than-life blood gases.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const satOf=p=>p<=0?0:1/(23400/(p*p*p+150*p)+1);
const paOf=s=>{let a=5,b=600;for(let i=0;i<40;i++){const m=(a+b)/2;satOf(m)<s?a=m:b=m}return a};
class Vent{
constructor(c){this.c=c;this.set={vt:500,rr:14,peep:5,fio2:60,flow:60,...c.start};
const p=this.p={sex:'m',cm:175,C:50,R:10,Rx:null,popt:8,recruit:0,shunt:.05,dead:0,vco2:200,hco3:24,map:84,hr:88,...c.pt};
this.pbw=(p.sex==='m'?50:45.5)+.91*(p.cm-152.4);this.V=0;this.t=0;this.bt=0;this.phase='E';this.hold=null;this.paw=this.set.peep;this.flow=0;
this.co2=p.co2||42;this.sat=p.sat||.95;this.map=p.map;this.lung=100;this.peak=0;this.pplat=0;this.auto=0;this.meas={plat:null,auto:null,abg:null};this.log=[];this.ev={};this.prone=false;this.dilate=0;this.dead=false;this.vtDone=0;this.abgAt=null;this.bad=0}
C(){const p=this.p;let C=p.C;if(p.recruit){const d=(this.set.peep-p.popt)/p.popt;C*=clamp(1.12-.45*d*d,.6,1.12)}if(this.prone)C*=1.05;if(this.ev.ptx)C*=.32;if(this.ev.main)C*=.5;return C/1000}
Ri(){let R=this.p.R*(1-.4*this.dilate);if(this.ev.plug)R+=38;return R}
Re(){let R=(this.p.Rx||this.p.R)*(1-.4*this.dilate);if(this.ev.plug)R+=16;return R}
ti(){return Math.min(this.set.vt/1000/(this.set.flow/60),60/this.set.rr*.8)}
truth(){const s=this.set,C=this.C(),Te=60/s.rr-this.ti(),k=Math.exp(-Te/(this.Re()*C)),a=s.vt/1000*k/(1-k)/C,pl=s.peep+a+s.vt/1000/C;return{auto:a,plat:pl,dp:s.vt/1000/C,peak:pl+this.Ri()*s.flow/60,kg:s.vt/this.pbw,mv:s.vt*s.rr/1000}}
ph(){return 6.1+Math.log10(this.p.hco3/(.0307*this.co2))}
change(k,v){this.set[k]=v;if(k!=='fio2'){this.meas.plat=null;this.meas.auto=null}if(k==='rr'||k==='vt')this.meas.abg=null}
fire(e){this.ev[e]=true;this.evT=this.t;this.examined=false;this.meas={plat:null,auto:null,abg:null}}
insp(){if(!this.hold)this.want='I'}exp(){if(!this.hold)this.want='E'}
abg(){if(this.abgAt==null)this.abgAt=this.t+4}
step(dt){if(this.dead)return;const s=this.set,C=this.C();this.t+=dt;
if(this.off>0){this.off-=dt;this.V*=Math.exp(-dt/(this.Re()*C*.6));this.paw=0;this.flow=-this.V/(this.Re()*C);this.bt=99;this.phase='E'}
else if(this.hold){this.hold.t-=dt;this.flow=0;this.paw=s.peep+this.V/C;if(this.hold.t<=0){const h=this.hold.k;if(h==='I')this.meas.plat=this.paw;else this.meas.auto=Math.max(0,this.paw-s.peep);this.hold=null;if(h==='I'){this.phase='E'}else{this.bt=1e9}}}
else{this.bt+=dt;if(this.phase==='I'){this.flow=s.flow/60;this.V+=this.flow*dt;this.paw=s.peep+this.V/C+this.Ri()*this.flow;this.pk=Math.max(this.pk,this.paw);
if(this.bt>=this.ti()){this.peak=this.pk;this.phase='E';if(this.want==='I'){this.want=null;this.hold={k:'I',t:1.1}}}}
else{const pa=this.V/C;this.flow=-pa/this.Re();this.V=Math.max(0,this.V+this.flow*dt);this.paw=s.peep+Math.max(0,-this.flow)*.8;
if(this.bt>=60/s.rr){if(this.want==='E'){this.want=null;this.hold={k:'E',t:1.4}}else{this.bt=0;this.phase='I';this.pk=0}}}}
// slow physiology
const T=this.truth(),live=this.V/C,p=this.p,auto=this.off>0?0:T.auto;
const vd=2.2*this.pbw,VA=this.off>0?.2:Math.max(.15,s.rr*Math.max(0,s.vt*(1-Math.min(.75,p.dead*(this.prone?.8:1)+auto*.024))*(this.ev.main?.8:this.ev.ptx?.72:1)-vd)/1000);
const tgt=clamp(.863*p.vco2/VA,8,190);this.co2+=(tgt-this.co2)*dt/(tgt>this.co2?22:11);
let S=p.shunt;if(p.recruit)S*=1-p.recruit*clamp((s.peep-5)/9,-.5,1);if(this.prone)S*=.72;if(this.ev.main)S+=.22;if(this.ev.ptx)S+=.2;if(this.ev.plug)S+=.12;if(this.off>0&&p.recruit)S+=.15;S=clamp(S,.02,.7);
const PA=clamp((this.off>0?21:s.fio2)/100*713-this.co2/.8,20,700),cc=16.1*satOf(PA)+.003*PA,ca=cc-S/(1-S)*4.5;let st=clamp((ca-.25)/16.1,.3,.998);if(ca>16.3)st=.998;this.sat+=(st-this.sat)*dt/7;
const tot=(this.off>0?0:s.peep+auto),ac=clamp((7.2-this.ph())*110,0,45);let m=p.map-2.2*Math.max(0,tot-9)-ac-(this.sat<.85?(.85-this.sat)*90:0)-(this.ev.ptx?38*Math.min(1,(this.t-this.evT)/28):0);this.map+=(m-this.map)*dt/5;
this.hr=clamp(p.hr+(p.map-this.map)*1.3+(this.sat<.9?(.9-this.sat)*150:0),45,170);
let hurt=0;if(this.off>0)0;else{if(T.plat>30)hurt+=(T.plat-30)*.025;if(T.dp>15)hurt+=(T.dp-15)*.02;if(T.kg>8.05)hurt+=(T.kg-8)*.09}this.lung=clamp(this.lung-hurt*dt,0,100);this.hurt=hurt;
if(this.abgAt!=null&&this.t>=this.abgAt){this.meas.abg={ph:this.ph(),co2:this.co2,o2:paOf(this.sat),hco3:p.hco3};this.abgAt=null}
this.bad=(this.map<45||this.sat<.7||this.ph()<6.85)?this.bad+dt:Math.max(0,this.bad-dt*2);if(this.bad>15||this.lung<=0)this.dead=true}
act(a){const e=this.ev,r=(ok,t)=>({ok,t});this.meas.plat=this.meas.auto=null;
if(a==='suction'){if(e.plug){e.plug=false;return r(1,'A thick plug comes up. The pressure falls straight away.')}return r(0,'Nothing much comes up. The tube was clear.')}
if(a==='neb'){if(this.p.Rx){this.dilate=Math.min(1,this.dilate+.5);return r(1,'Bronchodilators and steroids are easing the airways.')}return r(0,'No bronchospasm to treat here.')}
if(a==='tube'){if(e.main){e.main=false;return r(1,'You pull the tube back to a safe depth. Both sides rise again.')}return r(0,'The tube was already in the right place.')}
if(a==='decomp'){if(e.ptx){e.ptx=false;return r(1,'A rush of air, and the blood pressure climbs. Chest tube going in.')}return r(-1,'There was no tension pneumothorax. You have just made a hole in a chest.')}
if(a==='prone'){if(this.p.recruit){if(this.prone)return r(0,'Already prone.');this.prone=true;return r(1,'Prone. The back of the lung starts to open.')}return r(0,'Proning will not help this lung.')}
if(a==='disc'){this.off=4;if(this.truth().auto>8)return r(1,'Off the ventilator. You hear a long breath out, and the pressure recovers.');return r(this.p.recruit?-1:0,this.p.recruit?'Disconnecting has let the lung collapse.':'Disconnected briefly. No trapped air to release.')}}
exam(){const e=this.ev;if(e.ptx)return'No breath sounds on the right. The trachea is pushed to the left. Neck veins are full.';if(e.main)return'No breath sounds on the left. The tube is at 27 cm at the teeth.';if(e.plug)return'Coarse sounds on both sides. The suction catheter will not pass easily.';if(this.p.Rx)return this.truth().auto>8?'Wheeze that is still going when the next breath arrives.':'Soft wheeze, and it finishes before the next breath.';if(this.p.recruit)return'Crackles on both sides. Tube at 22 cm.';if(this.p.hco3<12)return'Clear chest. Before the tube, she was breathing deep and fast.';return'Clear and equal on both sides. Tube at 22 cm.'}}
const G={kg:(a,b)=>['Tidal volume '+a+' to '+b+' mL/kg',v=>{const k=v.set.vt/v.pbw;return k>=a-.05&&k<=b+.05}],
plat:n=>['Plateau '+n+' or lower',v=>v.meas.plat==null?null:v.meas.plat<=n+.4],dp:n=>['Driving pressure '+n+' or lower',v=>v.meas.plat==null?null:v.meas.plat-v.set.peep-(v.meas.auto||0)<=n+.4],
auto:n=>['Auto-PEEP '+n+' or lower',v=>v.meas.auto==null?null:v.meas.auto<=n+.3],ph:(a,b)=>[b?`pH ${a.toFixed(2)} to ${b.toFixed(2)}`:`pH ${a.toFixed(2)} or higher`,v=>v.meas.abg==null?null:v.ph()>=a-.004&&(!b||v.ph()<=b+.004)],
sat:(a,b)=>[`SpO2 ${a} to ${b}%`,v=>{const s=Math.round(v.sat*100);return s>=a&&s<=b}],satlo:a=>[`SpO2 ${a}% or higher`,v=>Math.round(v.sat*100)>=a],fio2:n=>['FiO2 '+n+'% or lower',v=>v.set.fio2<=n],map:n=>['MAP '+n+' or higher',v=>v.map>=n],peak:n=>['Peak pressure '+n+' or lower',v=>v.peak>0&&v.peak<=n]};
const CASES=[
{id:'c1',name:'The first ten minutes',tag:'Setting up a normal lung',who:'32-year-old woman, 165 cm. Intubated after an overdose. Her lungs are healthy.',brief:'Someone set the ventilator in a hurry. Make it fit her.',pt:{sex:'f',cm:165,C:55,R:10,shunt:.04,vco2:180,co2:44,sat:.99,map:80},start:{vt:700,rr:10,peep:5,fio2:100,flow:60},goals:[G.kg(6,8),G.plat(30),G.ph(7.35,7.45),G.fio2(40),G.satlo(92)],par:100,
learn:['Tidal volume follows height and sex, not body weight. At 165 cm she needs about 340 to 455 mL.','Turn the oxygen down once she is stable. A saturation of 100% on 100% oxygen tells you very little.','Lower tidal volume needs a higher rate to clear the same CO2.']},
{id:'c2',name:'The stiff lung',tag:'ARDS',who:'58-year-old man, 175 cm. Severe pneumonia, both lungs white on X-ray.',brief:'He is hard to oxygenate and easy to injure. Protect the lung first.',pt:{sex:'m',cm:175,C:27,R:12,popt:12,recruit:.4,shunt:.42,dead:.25,vco2:210,co2:48,sat:.87,map:80,hr:104},start:{vt:600,rr:14,peep:5,fio2:60,flow:60},goals:[G.kg(4,6.5),G.plat(30),G.dp(15),G.sat(88,95),G.ph(7.2)],par:130,
learn:['Low tidal volume saves lives in ARDS. Start at 6 mL/kg of predicted body weight.','PEEP opened this lung, so compliance rose. Past a point it would only stretch it.','Proning is proven in moderate to severe ARDS. A pH of 7.20 can be acceptable while you protect the lung.']},
{id:'c3',name:'Breathe out',tag:'Life-threatening asthma',who:'24-year-old man, 170 cm. Status asthmaticus, just intubated. His blood pressure is falling.',brief:'Air goes in faster than it can come out. Give him time.',pt:{sex:'m',cm:170,C:60,R:24,Rx:58,shunt:.06,dead:.15,vco2:200,hco3:26,co2:62,sat:.96,map:86,hr:118},start:{vt:560,rr:26,peep:5,fio2:60,flow:40},goals:[G.map(65),G.auto(5),G.plat(30),G.ph(7.15),G.satlo(92)],par:120,
learn:['The best fix for trapped air is a lower rate. Fewer breaths means more time to breathe out.','If he crashes, disconnect the ventilator first and let him exhale.','High CO2 is acceptable here. A normal CO2 is not worth a cardiac arrest.']},
{id:'c4',name:'Do not slow her down',tag:'Severe metabolic acidosis',who:'29-year-old woman, 168 cm. Diabetic ketoacidosis, HCO3 6.5. She was breathing 34 times a minute before the tube.',brief:'You took over her breathing. Now you must do the work she was doing.',pt:{sex:'f',cm:168,C:52,R:9,shunt:.04,vco2:220,hco3:6.5,co2:21,sat:.98,map:84,hr:120},start:{vt:450,rr:14,peep:5,fio2:50,flow:60},goals:[G.ph(7.1),G.kg(6,8),G.plat(30),G.auto(4),G.map(60)],par:80,
learn:['Her fast breathing was keeping her alive. Matching it is the first priority.','Set a high rate straight after intubation, then check a gas early.','Watch for trapped air as the rate climbs. Faster flow leaves more time to breathe out.']},
{id:'c5',name:'Three alarms',tag:'Troubleshooting',who:'66-year-old man, 172 cm. Stable on the ventilator after surgery, until tonight.',brief:'Three emergencies, in random order. Examine, compare peak with plateau, then act.',pt:{sex:'m',cm:172,C:48,R:11,shunt:.07,vco2:200,co2:40,sat:.97,map:82,hr:84},start:{vt:460,rr:15,peep:5,fio2:40,flow:60},events:['plug','main','ptx'],shuffle:true,goals:[G.peak(35),G.satlo(92),G.map(65)],par:120,
learn:['Peak high, plateau normal: the problem is in the airway. Think plug, kink, biting or bronchospasm.','Peak and plateau both high: the problem is the lung or chest. Think mainstem tube, pneumothorax or edema.','High pressures with a falling blood pressure is a tension pneumothorax until proven otherwise. Do not wait for the X-ray.']},
{id:'c6',name:'The long night',tag:'Final case',who:'49-year-old woman, 162 cm. Severe ARDS after influenza. You are the only one on the unit.',brief:'Protect the lung, and stay ready. This one does not stay stable.',pt:{sex:'f',cm:162,C:21,R:13,popt:13,recruit:.4,shunt:.46,dead:.25,vco2:185,co2:52,sat:.85,map:78,hr:112},start:{vt:480,rr:16,peep:5,fio2:70,flow:60},events:['ptx','plug'],mid:true,goals:[G.kg(4,6.5),G.plat(30),G.dp(15),G.sat(88,95),G.ph(7.2),G.map(62)],par:200,
learn:['When a stable patient crashes, look at the patient before the settings.','A stiff lung on high pressure is at real risk of pneumothorax.','After any event, repeat the plateau. The old number no longer applies.']}];
function coach(v,c){const T=v.truth(),s=v.set,e=v.ev,has=x=>c.goals.some(g=>g[0].startsWith(x));if(e.ptx||e.main||e.plug)return v.examined?(e.ptx?'Silent on one side, shifted trachea, low pressure. Decompress now.':e.main?'Silent on the left with a deep tube. Pull the tube back.':'Peak is high but the plateau is not. Clear the airway with suction.'):'Something changed suddenly. Examine the patient, then do an inspiratory hold.';
if(v.p.Rx&&T.auto>5)return v.map<60?'He is trapping air and his pressure is dropping. Disconnect, let him exhale, then cut the rate.':'He is still breathing out when the next breath starts. Lower the rate, and raise the flow to shorten each breath in.';
if(T.kg>8.05)return`Predicted body weight is ${Math.round(v.pbw)} kg. Aim for ${Math.round(v.pbw*6)} to ${Math.round(v.pbw*(v.p.recruit?6.5:8))} mL.`;
if(v.p.recruit&&T.kg>6.55)return`For this lung aim near 6 mL/kg. That is about ${Math.round(v.pbw*6)} mL.`;
if(v.p.hco3<12&&v.ph()<7.1)return'Her CO2 is climbing. Turn the rate up a lot, into the high 20s.';
if(v.p.recruit&&s.peep<10)return'The lung is collapsing between breaths. Try a PEEP of 10 to 14 and recheck the plateau.';
if(T.plat>30||(has('Driving')&&T.dp>15))return'The pressures are still too high. Take the tidal volume down a little, then hold again.';
if(has('SpO2 88')&&v.sat<.88)return v.prone?'Turn the FiO2 up.':'Turn up the FiO2, or prone the patient.';if(has('SpO2 88')&&v.sat>.955)return'There is room to turn the FiO2 down. 88 to 95% is enough.';if(!has('SpO2 88')&&v.sat<.92)return'Turn the FiO2 up.';
if(has('FiO2')&&s.fio2>40)return'She does not need this much oxygen. Bring the FiO2 to 40% or lower.';
if(has('pH')){const lo=v.p.hco3<12?7.1:v.p.Rx?7.15:v.p.recruit?7.2:7.35;if(v.ph()<lo)return v.p.Rx?'The pH is a little low. Raise the rate by one or two and check for trapping.':'Not enough CO2 is being cleared. Raise the rate.';if(c.id==='c1'&&v.ph()>7.45)return'You are blowing off too much CO2. Lower the rate.'}
if(T.auto>4)return'Some air is trapped. Lower the rate or raise the flow.';
if(has('MAP')&&v.map<65)return'High pressure in the chest is squeezing the heart. Bring PEEP down a little.';
const u=[];if(c.goals.some(g=>/^(Plateau|Driving)/.test(g[0]))&&v.meas.plat==null)u.push('an inspiratory hold');if(has('Auto-PEEP')&&v.meas.auto==null)u.push('an expiratory hold');if(has('pH')&&!v.meas.abg)u.push('a blood gas');return u.length?'Settings look right. Prove it with '+u.join(' and ')+'.':'All good. Hold it steady.'}
if(typeof module!=='undefined')module.exports={Vent,CASES,coach,G};
