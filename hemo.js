// Shock Master physiology. Two ventricles, one circulation, running faster than life.
// Pressures in mmHg, flows in L/min, compliances in L/mmHg, time in seconds.
const hcl=(x,a,b)=>Math.max(a,Math.min(b,x));
const CA=.0016,CV=.105,CPA=.0042,CLA=.0075;      // arterial, systemic venous, pulmonary arterial, left atrial

class Hemo{
constructor(c){
const p=this.p={Er:1,El:1,Rs:15.4,Rp:1.1,Pe:0,hr0:78,Hb:13.5,sR:.85,sL:.26,kR:5,kL:7,
  leak:0,bleed:0,shunt:.02,vo2:250,lac:1,dead:0,rvi:0,tampMax:0,clot:0,fixed:null,...c.pt};
this.Pa=88;this.Pv=6;this.Ppa=14;this.Pla=9;this.hr=p.hr0;this.lac=p.lac;this.sat=.97;this.uo=60;this.t=0;
this.d={ne:0,vp:0,epi:0,dob:0,mil:0,inh:0};        // drips
this.vol=0;this.Hb=p.Hb;this.Pe=p.Pe;this.Rpx=1;this.bled=0;this.src=false;this.drain=false;this.dead=false;this.bad=0;
this.meas={echo:null,pac:false,lab:null,plr:null};this.labAt=null;this.examined=false;this.log=[];this.hurt=0;this.wrong=0;
this.c=c;this.ev={};this.beat=0;this.pulse=40;this.ppulse=8;
}
// ---- derived properties, after drugs ----
Rs(){const d=this.d;let R=this.p.Rs*(1+1.9*d.ne/.3+.26*(d.vp>0?1:0)+1.5*d.epi/.3-.011*d.dob-.62*d.mil/.5);
  return hcl(R,2.5,70)}
Rp(){const d=this.d;let R=this.p.Rp*this.Rpx*(1+.45*d.ne/.3+.3*d.epi/.3-.3*d.mil/.5)*(d.inh?.62:1);
  return hcl(R,.5,30)}
El(){const d=this.d;return hcl(this.p.El*(1+.22*d.ne/.3+1.1*d.epi/.3+.045*d.dob+.85*d.mil/.5),.1,3)}
Er(){const d=this.p.rvi?1:1,x=this.d;return hcl(this.p.Er*(1+.18*x.ne/.3+1.0*x.epi/.3+.04*x.dob+.7*x.mil/.5),.08,3)}
// ---- one physiology step ----
step(dt){if(this.dead)return;const p=this.p,d=this.d;this.t+=dt;
// pericardial pressure fills up over time in tamponade
if(p.tampMax&&!this.drain)this.Pe=Math.min(p.tampMax,this.Pe+dt*p.tampMax/400);
// clot lyses after thrombolysis
if(p.worsen&&this.lysed==null)this.Rpx=Math.min(1.75,this.Rpx+p.worsen*dt);
if(this.lysed!=null){this.lysed+=dt;this.Rpx=hcl(this.rpx0*(1-(1-.3)*Math.min(1,this.lysed/80)),.25,1.6)}
// ongoing losses
if(p.bleed&&!this.src){const ml=p.bleed*dt/60;this.vol-=ml;this.bled+=ml;this.Hb=Math.max(5.5,this.Hb-ml*.0016)}
if(p.leak)this.vol-=p.leak*dt/60;
// volume moves the venous compartment
if(this.vol){const q=this.vol*.0025*dt*60;const take=Math.abs(q)>Math.abs(this.vol)?this.vol:q;this.Pv+=take/1000/CV;this.vol-=take}
const Rs=this.Rs(),Rp=this.Rp(),Pe=this.Pe;
// stroke volumes from Starling curves and afterload
const rvtm=Math.max(0,this.Pv-Pe),ar=hcl(1-p.sR*(this.Ppa-14)/45,.06,1.3);
let SVr=96*this.Er()*(1-Math.exp(-rvtm/p.kR))*ar;
// a dilated, struggling right ventricle pushes the septum and stiffens the left
const strain=hcl((this.Ppa-24)/32,0,1)*(p.sR>.6?1:.4)+(p.rvi?.45:0),kL=p.kL*(1+1.5*strain);
const lvtm=Math.max(0,this.Pla-Pe),al=hcl(1-p.sL*(this.Pa-78)/110,.08,1.35);
let SVl=95*this.El()*(1-Math.exp(-lvtm/kL))*al;
this.hr=hcl(p.hr0+(84-this.Pa)*.85+(this.lac-1)*4+62*d.epi/.3+1.7*d.dob+11*d.mil/.5+(p.fixed?0:0),42,178);
if(p.fixed)this.hr=p.fixed;
const Qr=this.hr*SVr/1000,Ql=this.hr*SVl/1000,
      Qs=(this.Pa-this.Pv)/Rs,Qp=(this.Ppa-this.Pla)/Rp,m=dt/60;
this.Pa+=(Ql-Qs)/CA*m;this.Pv+=(Qs-Qr)/CV*m;this.Ppa+=(Qr-Qp)/CPA*m;this.Pla+=(Qp-Ql)/CLA*m;
this.Pa=hcl(this.Pa,10,220);this.Pv=hcl(this.Pv,-2,40);this.Ppa=hcl(this.Ppa,4,90);this.Pla=hcl(this.Pla,-2,45);
this.co=Ql;this.SVr=SVr;this.SVl=SVl;
this.pulse=hcl(SVl/1000/CA,12,110);this.ppulse=hcl(SVr/1000/CPA,3,55);
// oxygen: a wet lung and dead space lower the saturation
const rec=this.lysed!=null?1-.55*Math.min(1,this.lysed/80):1,wet=hcl((this.Pla-18)/16,0,1);
const sh=hcl(p.shunt*rec+wet*.22+p.dead*.1*rec,.01,.6);
const st=hcl(.995-sh*.95,.45,.995);this.sat+=(st-this.sat)*dt/9;
// oxygen delivery, lactate, urine
const DO2=this.co*this.Hb*1.34*this.sat*10;this.DO2=DO2;
this.svo2=hcl(this.sat-p.vo2/Math.max(40,1.34*this.Hb*this.co*10),.1,.9);
const thr=p.vo2*2.3,need=hcl((thr-DO2)/thr,0,1);this.lac+=(need*.9-Math.max(0,this.lac-.9)*.055)*dt/7;this.lac=hcl(this.lac,.4,22);
this.uo+=(hcl((this.Pa-this.Pv-42)*1.9*hcl(this.co/3.2,0,1.2),0,130)-this.uo)*dt/22;
// results that take a little time to come back
if(this.labAt!=null&&this.t>=this.labAt){this.meas.lab={lac:this.lac,svo2:this.svo2,hb:this.Hb,sat:this.sat,t:this.t};this.labAt=null}
if(this.plrAt!=null){const e=this.t-this.plrAt;if(e>6&&this.meas.plr==='pending'){const r=(this.co-this.plrCo)/this.plrCo*100;
  this.meas.plr=r>10?`The output rose by about ${Math.round(r)}%. She will respond to fluid.`:`The output barely moved, about ${Math.round(Math.max(0,r))}%. More fluid will not help.`}
  if(e>12){this.vol-=300;this.plrAt=null}}
// harm: too much pressure in the lungs, or a heart left empty or overfull
let h=0;if(this.Pla>22)h+=(this.Pla-22)*.035;if(this.Pa>112)h+=(this.Pa-112)*.02;if(this.lac>4)h+=(this.lac-4)*.03;if(this.sat<.85)h+=(.85-this.sat)*13;
this.hurt=h;this.organ=hcl((this.organ==null?100:this.organ)-h*dt,0,100);
this.bad=(this.Pa<42||this.sat<.62||this.lac>17||this.organ<=0)?this.bad+dt:Math.max(0,this.bad-dt*2);
if(this.bad>18)this.dead=true}
// ---- numbers a clinician reads ----
MAP(){return this.Pa}
CI(){return this.co/this.c.bsa}
CPO(){return this.Pa*this.co/451}
PAs(){return this.Ppa+.62*this.ppulse}
PAd(){return Math.max(1,this.Ppa-.38*this.ppulse)}
PAPi(){return this.Pv<1?99:(this.PAs()-this.PAd())/this.Pv}
SVR(){return (this.Pa-this.Pv)/this.co*80}
PVRw(){return (this.Ppa-this.Pla)/this.co}
settle(s){for(let i=0;i<s*100;i++){this.step(.01);this.dead=false;this.bad=0}this.organ=100}
// ---- what the team can do ----
act(a,v){const p=this.p,r=(ok,t)=>({ok,t});
if(a==='fluid'){const ml=v||500;this.vol+=ml*(p.leak?.62:.9);
  if(p.El<.55&&this.Pla>17)return r(-1,'500 mL in. The wedge climbs, the oxygen falls. This heart had no room for it.');
  if(p.sR>.6&&this.Ppa>32&&!p.rvi)return r(-1,'Fluid into a right ventricle that is already stretched. It dilates further and the output drops.');
  if(p.rvi||this.Pv<9)return r(1,ml+' mL in. Filling pressure rises and so does the output.');
  return r(0,ml+' mL in. Watch what it does before you give more.')}
if(a==='blood'){this.vol+=280;this.Hb=Math.min(14,this.Hb+1.1);return p.bleed?r(1,'One unit of red cells. Volume and carrying capacity together.'):r(0,'One unit given. There was no major bleeding here.')}
if(a==='diur'){this.vol-=600;return (this.Pla>18&&p.El<.6)?r(1,'Diuresis. The wedge comes down and the lung starts to dry out.'):r(-1,'You have taken volume from a patient who did not have it to give.')}
if(a==='drain'){if(p.tampMax){this.drain=true;this.Pe=0;return r(1,'Straw-coloured fluid under pressure. The pressures separate and the output jumps.')}
  this.organ=Math.max(5,this.organ-12);return r(-1,'There was no effusion to drain. You have put a needle next to a beating heart.')}
if(a==='lyse'){if(p.clot){this.lysed=0;this.rpx0=this.Rpx;return r(1,'Thrombolysis running. Give it time; the right ventricle should start to recover.')}
  this.organ=Math.max(5,this.organ-18);return r(-1,'No clot here. You have given a thrombolytic to a patient who did not need one.')}
if(a==='src'){if(p.bleed){this.src=true;return r(1,'The surgeons have the bleeding controlled.')}return r(0,'There was nothing to control.')}
if(a==='plr'){this.plrAt=this.t;this.plrCo=this.co;this.vol+=300;this.meas.plr='pending';return r(0,'Legs up, trunk down. Give it a few seconds and watch the output.')}}
prime(){const c=this.c,p=this.p,lk=p.leak,bl=p.bleed,tm=p.tampMax;p.leak=0;p.bleed=0;p.tampMax=0;
 this.settle(240);if(c.drop)this.vol+=c.drop;if(c.fill)this.vol+=c.fill;
 for(let i=0;i<18000;i++){this.step(.01);this.dead=false;this.bad=0}p.leak=lk;p.bleed=bl;p.tampMax=tm;
 this.lac=this.p.lac;this.firstLac=this.p.lac;this.organ=100;this.bad=0;this.t=0;this.dead=false;return this}
set(k,v){this.d[k]=v}
echo(){const p=this.p;this.meas.echo=p.tampMax?'A large pericardial effusion with the right atrium collapsing in diastole. The inferior vena cava is full and still.':
 p.clot?'A big, poorly contracting right ventricle with a flattened septum. The left ventricle is small and underfilled. The inferior vena cava is full.':
 p.rvi?'The right ventricle is dilated and barely moves. The left ventricle squeezes well but is underfilled. The inferior vena cava is full.':
 p.El<.5?'The left ventricle is dilated and squeezing poorly, perhaps a quarter of the volume with each beat. The septum and apex barely move. B lines in both lungs.':
 p.bleed?'A small, vigorous left ventricle that nearly empties. The inferior vena cava is narrow and collapses with each breath.':
 p.El<.85?'The left ventricle is mildly impaired, maybe 35 to 40 percent. The right ventricle looks normal. The inferior vena cava is mid-sized.':
 'A small, fast, vigorous left ventricle. The right ventricle is normal. The inferior vena cava is narrow and collapsing.';return this.meas.echo}
pac(){this.meas.pac=true}
lab(){if(this.labAt==null)this.labAt=this.t+4}
exam(){const p=this.p;this.examined=true;
 if(p.tampMax)return'Neck veins up to the jaw, heart sounds hard to hear, and the pulse fades on every breath in. Warm hands.';
 if(p.clot)return'Neck veins full, the patient is anxious and breathing fast, the legs are not swollen. Cool hands.';
 if(p.rvi)return'Neck veins full, clear chest, and an inferior pattern on the ECG with the right-sided leads not yet done.';
 if(p.bleed)return'Cool mottled knees, a thin fast pulse, and the drain has filled since you last looked.';
 if(p.Rs<9)return'Warm hands, bounding pulse, flushed skin. The capillary refill is quick.';
 return'Cool hands, slow capillary refill, mottled knees. The pulse is thin.'}
}
// ---- goals ----
const H={
map:n=>['MAP '+n+' or higher',v=>v.MAP()>=n],
lac:n=>['Lactate below '+n,v=>v.meas.lab==null?null:v.meas.lab.lac<n],
lacfall:()=>['Lactate falling',v=>v.meas.lab==null?null:v.lac<v.firstLac-.6],
ci:n=>['Cardiac index '+n+' or higher',v=>!v.meas.pac?null:v.CI()>=n],
cpo:n=>['Cardiac power output '+n.toFixed(1)+' or higher',v=>!v.meas.pac?null:v.CPO()>=n],
wedge:n=>['Wedge '+n+' or lower',v=>!v.meas.pac?null:v.Pla<=n],
cvp:(a,b)=>['CVP '+a+' to '+b,v=>v.Pv>=a&&v.Pv<=b],
sat:n=>['SpO2 '+n+'% or higher',v=>Math.round(v.sat*100)>=n],
svo2:n=>['Central venous oxygen '+n+'% or higher',v=>v.meas.lab==null?null:v.svo2*100>=n],
uo:n=>['Urine '+n+' mL/h or more',v=>v.uo>=n],
echo:()=>['Look at the heart with ultrasound',v=>!!v.meas.echo],
drained:()=>['Pericardium drained',v=>v.drain],
nolyse:()=>['Right ventricle unloaded',v=>v.lysed!=null]};

const HCASES=[
{id:'h1',name:'Warm and empty',tag:'Septic shock',bsa:1.9,
 who:'64-year-old woman, pyelonephritis. Blood pressure 78/40, lactate 4.8, warm to the touch. Antibiotics are running.',
 brief:'The tank is low and the pipes are wide open. Fill her, then squeeze.',
 pt:{El:1.05,Er:1,Rs:8.4,Rp:1,hr0:110,Hb:11.5,leak:70,lac:4.8,shunt:.04,vo2:290},
 drop:-550,
 goals:[H.map(65),H.lacfall(),H.uo(30)],par:150,
 learn:['Norepinephrine is first line in septic shock, and waiting for fluids to fail only delays perfusion.','Fluids and vasopressors work together: volume fills the tank, the vasopressor restores the tone sepsis took away.','Lactate and urine tell you whether the organs are getting blood. A number on the monitor is not perfusion.']},

{id:'h2',name:'Cold and wet',tag:'Cardiogenic shock',bsa:1.95,
 who:'71-year-old man, two days of chest pain, now an anterior infarct. Blood pressure 76/58, cold hands, crackles to the top of both lungs.',
 brief:'This pump cannot move what it already holds. Do not fill it.',
 pt:{El:.34,Er:.8,Rs:15.5,Rp:2.4,hr0:104,sL:.4,Hb:12.5,lac:5.2,shunt:.05},
 fill:150,
 goals:[H.map(65),H.cpo(.6),H.wedge(20),H.sat(92)],par:180,
 learn:['Cardiac power output, mean pressure times output divided by 451, is the strongest single haemodynamic predictor of death in cardiogenic shock.','Norepinephrine is the first-line vasopressor here. An inotrope is added for output, not for pressure.','A fluid bolus in a congested left ventricle buys nothing and floods the lung. Look before you fill.']},

{id:'h3',name:'The forgotten ventricle',tag:'Right ventricular infarct',bsa:1.85,
 who:'58-year-old man, inferior infarct. Blood pressure 80/52, neck veins full, lungs completely clear.',
 brief:'Clear lungs and a low pressure. That combination should make you look right.',
 pt:{El:1,Er:.4,Rs:16,Rp:1.3,hr0:74,sR:.9,rvi:1,Hb:13,lac:3.4,shunt:.02},
 drop:-250,
 goals:[H.echo(),H.map(65),H.ci(2.2)],par:170,
 learn:['A right ventricular infarct is preload dependent. It needs filling, and nitrates or diuretics can cause an arrest.','Clear lungs with a high venous pressure and a low blood pressure is the classic triad. Do right-sided ECG leads.','When fluid alone is not enough, an inotrope supports the right ventricle. Bradycardia makes it worse, since output is rate dependent.']},

{id:'h4',name:'Squeezed',tag:'Cardiac tamponade',bsa:1.8,
 who:'46-year-old woman on dialysis, short of breath for two days. Blood pressure 84/66, neck veins full, a small quiet heart on the chest film.',
 brief:'The pressures are rising together. Nothing you infuse will fix the cause.',
 pt:{El:1.05,Er:1,Rs:16,Rp:1.1,hr0:118,Pe:15.5,tampMax:20,Hb:10.5,lac:3.6,shunt:.02},
 fill:900,
 goals:[H.echo(),H.drained(),H.map(65),H.ci(2.2)],par:140,
 learn:['In tamponade the filling pressures equalise, because the sac, not the heart, sets them.','Fluids and vasopressors only buy minutes. Drainage is the treatment.','Positive pressure ventilation can stop the heart in tamponade. Drain first if you possibly can.']},

{id:'h5',name:'The clot',tag:'High-risk pulmonary embolism',bsa:1.9,
 who:'54-year-old man, collapsed at home three hours after a long flight. Blood pressure 82/58, oxygen 88% on a mask, a big strained right ventricle on the scan.',
 brief:'The right ventricle is failing against a wall. Support it and open the vessel.',
 pt:{El:1,Er:.5,Rs:15,Rp:5.6,hr0:122,sR:1,clot:1,worsen:.012,Hb:13.5,lac:4.5,shunt:.1,dead:.4},
 goals:[H.map(65),H.nolyse(),H.ci(2.2),H.sat(92)],par:200,
 learn:['Large fluid boluses distend a failing right ventricle, push the septum across, and lower output. Use 250 to 500 mL at most, then reassess.','Norepinephrine is the vasopressor of choice: it raises the pressure feeding the right coronary without the pulmonary rise seen with some alternatives.','Supporting the right ventricle buys time, but only reperfusion fixes the cause.']},

{id:'h6',name:'Running out',tag:'Haemorrhagic shock',bsa:1.75,
 who:'34-year-old woman, four hours after a caesarean. Blood pressure 80/46, heart rate 134, the abdominal drain keeps filling.',
 brief:'She is losing what you are replacing. Give what is being lost, and stop the loss.',
 pt:{El:1.15,Er:1.05,Rs:18,Rp:1,hr0:126,Hb:7.2,bleed:240,lac:4.2,shunt:.02},
 drop:-1200,
 goals:[H.map(65),H.lacfall(),H.uo(30)],par:160,
 learn:['Vasopressors squeeze an empty circulation. They raise the number on the monitor without moving more blood.','In bleeding, blood products replace what is lost. Crystalloid dilutes the carrying capacity you have left.','Nothing works until the bleeding stops. Haemodynamic support is a bridge to the operating room.']},

{id:'h7',name:'Two problems at once',tag:'Final case',bsa:1.9,
 who:'69-year-old man, pneumonia and septic shock, with a known ejection fraction of 25%. Blood pressure 74/44, cold peripheries, lactate 6.',
 brief:'Low tone and a weak pump together. Each treatment for one can worsen the other.',
 pt:{El:.5,Er:.78,Rs:9.8,Rp:1.9,hr0:112,sL:.4,Hb:11,leak:55,lac:6,shunt:.06,vo2:265},
 drop:-300,
 goals:[H.map(65),H.ci(2.2),H.svo2(60),H.wedge(20),H.lacfall()],par:230,
 learn:['Not all septic shock is warm. When the pressure and the output are both low, you need tone and contractility.','Central venous oxygen saturation tells you whether delivery is meeting demand. A low value with a good pressure means the output is too low.','Treating only the number on the arterial line can leave the tissues starved. Follow lactate, urine and the venous saturation.']}];

function hcoach(v,c){const p=v.p,d=v.d,g=x=>c.goals.some(q=>q[0].startsWith(x));
if(!v.examined&&!v.meas.echo)return'Start with the patient. Examine, then look at the heart with ultrasound before you commit to a treatment.';
if(p.tampMax&&!v.drain)return v.meas.echo?'Equalised pressures and an effusion. Drain the pericardium; everything else is a holding measure.':'The venous pressure is high with clear lungs and a quiet heart. Put the ultrasound on the chest.';
if(p.bleed&&!v.src)return'She is still bleeding. Give blood and get the bleeding controlled, or nothing you do will hold.';
if(p.bleed&&v.Hb<9)return'The haemoglobin is low and she has lost volume. Transfuse rather than reaching for more pressor.';
if(p.clot&&v.lysed==null&&v.MAP()>=62)return'The pressure is holding. Now unload the right ventricle: this is the moment for reperfusion.';
if(p.clot&&v.MAP()<62&&d.ne<.2)return'Start noradrenaline. The failing right ventricle needs its own coronary perfusion before anything else.';
if(p.rvi&&v.Pv<11)return'This right ventricle is preload dependent. Give fluid and watch the output climb.';
if(p.rvi&&v.Pv>13&&v.CI()<2.2)return'Filling has reached its limit. Add an inotrope to support the right ventricle.';
if(v.MAP()<60&&d.ne<.1&&!p.bleed)return'The pressure is too low. Start noradrenaline now; it is first line in almost every shock on this unit.';
if(p.El<.5&&v.Pla>19)return'The wedge is high and the lung is wet. Stop filling, and use an inotrope to move what is already there.';
if(p.El<.5&&v.meas.pac&&v.CPO()<.6&&d.dob<5&&d.mil<.2)return'Pressure without output. Add dobutamine or milrinone and watch the power output.';
if(p.leak&&v.Pv<7&&v.MAP()<66)return'She is still underfilled. Another bolus, then reassess rather than running it in blindly.';
if(!v.meas.pac&&c.goals.some(q=>/index|power|Wedge/.test(q[0])))return'You cannot steer by the arterial line alone here. Float a catheter and see the filling pressures and the output.';
if(v.meas.lab==null&&g('Lactate'))return'Send a gas. Lactate and the venous saturation tell you if this is working.';
if(d.ne>.42&&d.vp===0)return'You are high on noradrenaline. Adding vasopressin spares catecholamine without raising pulmonary pressure.';
if(v.MAP()>100&&(d.ne>0||d.epi>0))return'The pressure is higher than it needs to be. Come down on the vasopressor; 65 is the target, not 100.';
if(v.MAP()>=65&&v.lac>3)return'The pressure is there but the tissues are not happy yet. Give it time, and check the output rather than pushing the pressure higher.';
return'Reasonable. Hold it steady and let the numbers catch up.'}
if(typeof module!=='undefined')module.exports={Hemo,HCASES,hcoach,H};
