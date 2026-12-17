// Automated rule checks. Rebuilt Dec 4, 2026; updated for the afternoon decisions (A8 option A, protein sizing, waist removed). Run: node tests.js
const X=require('./dump.js');
const EX_ALL=['RT-1','RT-2','RT-3','ACT-1','LIF-1','LIF-2','LIF-3','LIF-4','LIF-5','LIF-10','LIF-14'];
const PROT=['PRO-1','PRO-2','NUT-3','NUT-12','NUT-14'];
const FOOD=Object.keys(X.RULES).filter(k=>X.RULES[k].dom==='Food');
let pass=0,fail=0;const bad=[];
const ev=(base,over)=>X.evaluate(Object.assign({},X.PRESETS[base].sel,over||{}));
const keys=r=>r.plan.map(p=>p.k);
const t=(name,cond,detail)=>{if(cond)pass++;else{fail++;bad.push(name+(detail?'  ['+detail+']':''));}};
const none=(r,ks)=>ks.filter(k=>keys(r).includes(k));
const hasLine=(r,frag)=>r.lines.some(l=>l.includes(frag));
let r;
r=ev('C',{C1:'yes'});t('pregnancy answer stops the plan',!!r.stop&&r.plan.length===0);
r=ev('C',{E6:['symptoms']});t('exertional symptoms: no exercise actions',none(r,EX_ALL).length===0,none(r,EX_ALL).join());t('exertional symptoms: level 2',r.level>=2);
r=ev('C',{E4:'yes'});t('eating-disorder history hides the four food actions',none(r,['NUT-2','NUT-5','NUT-6','NUT-13']).length===0);
r=ev('F');t('typical scan and strong habits still gives a plan',r.plan.length>=4,String(r.plan.length));t('typical scan: repeat scan is the next step',r.next.rec==='NEXT-SCAN',r.next.rec);
r=ev('D');t('one small change marks exactly one start-here',r.plan.filter(p=>p.start).length===1);
r=ev('C',{P7:'food'});t('food only: creatine never offered',!keys(r).includes('NUT-14'));
r=ev('F',{MAGE:'50'});t('impact loading not offered at 50+',!keys(r).includes('LIF-14'));
r=ev('C',{W1:['caffeine'],S4:'lt6'});t('CR-30: caffeine cutoff can appear with the answer',keys(r).includes('LIF-7'));
r=ev('C',{S4:'lt6'});t('CR-30: caffeine cutoff never without the answer',!keys(r).includes('LIF-7'));
r=ev('C',{E5:'yes'});
t('A1 no exercise action after E5 yes',none(r,EX_ALL).length===0,none(r,EX_ALL).join());
t('A2 no food-change action after E5 yes',none(r,FOOD).length===0,none(r,FOOD).join());
t('A2 protein is not held by E5',!(r.suppressed['PRO-1']&&r.suppressed['PRO-1'].type==='exc'));
t('A2 sleep is not held by E5',!(r.suppressed['SLP-1']&&r.suppressed['SLP-1'].type==='exc'));
t('A1 E5 still prompts physician review',r.level>=2);
r=ev('C',{MBMI:'under'});t('A2 no food-change action when underweight',none(r,FOOD).length===0,none(r,FOOD).join());
t('A2 underweight: protein not held',!(r.suppressed['PRO-1']&&r.suppressed['PRO-1'].type==='exc'));
for(const q of ['E3','E6']){r=ev('C',{[q]:['decl']});
 t('A3 '+q+' decl holds exercise and protein',none(r,EX_ALL.concat(PROT,['NUT-2'])).length===0,none(r,EX_ALL.concat(PROT)).join());
 t('A3 '+q+' decl prints the line',hasLine(r,'Because you preferred not to say'));}
for(const o of [{B2B:'ckd'},{E6:['kidney']}]){r=ev('C',o);const n=JSON.stringify(o);
 t('A4 kidney: no protein action '+n,none(r,PROT).length===0,none(r,PROT).join());
 t('A4 kidney: breakfast protein held '+n,r.suppressed['NUT-3']&&r.suppressed['NUT-3'].type==='exc');
 t('A4 kidney: line prints '+n,hasLine(r,'You told us you have kidney disease'));
 t('A6 kidney: calcium held '+n,!keys(r).includes('NUT-15')&&r.suppressed['NUT-15']&&r.suppressed['NUT-15'].type==='exc');
 t('vitamin D still held with kidney disease '+n,!keys(r).includes('NUT-16'));}
r=ev('C',{E1:'bone',B2B:'ckd'});t('A6 calcium line prints when calcium was wanted',hasLine(r,'left the calcium target off'));
r=ev('C',{E3:['protein']});t('A5 protein limit: no protein action',none(r,PROT).length===0);t('A5 protein limit: line prints',hasLine(r,'Protein is still important'));
r=ev('D',{E6:['diabetes'],P9:'full',W1:['drinks']});
t('A7 diabetes: activity actions stay',none(r,EX_ALL).length>0);t('A7 diabetes: activity line',hasLine(r,'being more active can lower your blood sugar'));
t('A7 diabetes: sweet-drink action stays',keys(r).includes('NUT-5'));t('A7 diabetes: food line',hasLine(r,'before you change how much carbohydrate or alcohol'));
t('A7 diabetes: fat-loss action still held',!keys(r).includes('NUT-2'));
t('A8 inactive with diabetes: line prints',hasLine(r,'Movement is good for almost everyone'));t('A8 inactive with diabetes: walking stays',keys(r).includes('ACT-1'));
// A8 option A (David, Dec 4 afternoon): actions stay for an inactive patient with a heart condition, with the line in front
r=ev('D',{E6:['heart'],P9:'full'});t('A8 inactive with a heart condition: line prints',hasLine(r,'Movement is good for almost everyone'));
t('A8 option A: strength and walking stay for a heart condition',['RT-1','ACT-1'].every(k=>keys(r).includes(k)),keys(r).join(' '));
t('A8 option A: a heart condition still holds vigorous, impact and progressive work',none(r,['LIF-3','LIF-14','RT-3']).length===0);
t('A8 heart condition still prompts a physician read',r.level>=1);
r=ev('F',{E6:['diabetes']});t('A8 line not printed for an active patient',!hasLine(r,'Movement is good for almost everyone'));
r=ev('C',{P4:'balance'});t('A9 physical therapist line',hasLine(r,'please see a physical therapist before you start balance practice'));
r=ev('D',{P4:'balance',P9:'full'});t('A9 stair breaks stay on the plan',keys(r).includes('LIF-5'),keys(r).join(' '));
t('A9 stairs caveat prints with stair breaks',hasLine(r,'Take the stairs only if you feel steady'));
r=ev('D',{P9:'full'});t('A9 no stairs caveat without balance difficulty',!hasLine(r,'Take the stairs only'));
r=ev('C',{W1:['heavy']});t('A10 alcohol action on the plan',keys(r).includes('NUT-10'));t('A10 withdrawal line',hasLine(r,'stopping suddenly can cause withdrawal'));
r=ev('C',{W1:['alcohol']});t('A10 line not printed for lighter drinking',!hasLine(r,'withdrawal'));
r=ev('C',{E3:['diet']});t('A11 fiber not held by a diet limit',!(r.suppressed['NUT-4']&&r.suppressed['NUT-4'].type==='exc'));
t('B2 sodium held with a diet limit',r.suppressed['NUT-17']&&r.suppressed['NUT-17'].type==='exc');
t('vitamin D held with a diet limit',!keys(r).includes('NUT-16'));
for(const o of [{B2B:'bari'},{E6:['wls']}]){r=ev('D',Object.assign({P9:'full'},o));t('B2 fat-loss action held after weight-loss surgery '+JSON.stringify(o),!keys(r).includes('NUT-2')&&r.suppressed['NUT-2']&&r.suppressed['NUT-2'].type==='exc');}
// A12 as built (David kept it, Dec 4 afternoon)
r=ev('F',{MAGE:'65',S2:'some'});t('A12 offered at "Some" and at 65 to 79',keys(r).includes('LIF-3'),keys(r).join(' '));t('A12 physician-confirm line at 65 to 79',hasLine(r,'confirm with your physician before you start the hard efforts'));
r=ev('F');t('A12 no confirm line under 65',!hasLine(r,'hard efforts'));
r=ev('F',{MAGE:'80'});t('vigorous minutes still not offered at 80+',!keys(r).includes('LIF-3'));
r=ev('C',{B4D1:'yes'});const rt2=r.plan.find(p=>p.k==='RT-2');t('A14 strength plus balance carries spine-sparing form',rt2&&rt2.variants.includes('Spine-sparing form'));
const b4=X.COLS.find(c=>c.key==='booking').nodes.find(n=>n.id==='B4D1').opts.find(o=>o.id==='yes');t('A14 bone note is attached to RT-2 in the rules',b4.fx.some(f=>f.t==='info'&&f.to==='RT-2'));
for(const b of ['C','D','F'])for(const p7 of ['food','open']){r=ev(b,{P7:p7});t('vitamin D check on the plan: preset '+b+', '+p7,keys(r).includes('NUT-16'),keys(r).join(' '));}
r=ev('F');const vd=r.plan.find(p=>p.k==='NUT-16');t('vitamin D has a reason sentence',vd&&vd.why.length>10,vd&&vd.why);
r=ev('C',{MAGE:'80'});t('B5 age 80 and over scores for vitamin D',r.all['NUT-16'].C>=1);
r=ev('C',{W1:['alcohol']});let a=r.plan.find(p=>p.k==='NUT-10');t('B7 alcohol reason',a&&/alcohol is part of your usual week/.test(a.why),a&&a.why);
r=ev('C',{W1:['drinks'],P6:['none']});a=r.plan.find(p=>p.k==='NUT-5');t('B7 sugary drinks reason',a&&/sugary drinks are part of your usual week/.test(a.why),a&&a.why);
r=ev('F',{W1:['sweat'],E1:'muscle'});a=r.plan.find(p=>p.k==='LIF-12');t('B7 heavy sweating reason',!a||/heavy sweating or long training sessions/.test(a.why),a&&a.why);
r=ev('F',{MVAT:'hi'});t('visceral fat higher than most: physician read (level 1)',r.level>=1);t('visceral fat higher than most: next step is the physician visit',r.next.rec==='NEXT-VISIT',r.next.rec);
r=ev('F',{MVAT:'in'});t('visceral fat under the line: no effect',r.level===0&&r.next.rec==='NEXT-SCAN');
// ---- protein sizing (David, Dec 4 afternoon): 1.2 g per kg of scan-day weight, nearest whole 25 g serving, at most 6 ----
const want=lb=>Math.max(2,Math.min(6,Math.round(1.2*lb*0.45359237/25)));
const cases=[[100,2],[138,3],[183,4],[202,4],[234,5],[275,6],[300,6],[400,6],[700,6]];
for(const [lb,n] of cases){r=ev('A',{WT:lb,MAGE:'adult'});const p=r.plan.find(q=>q.k==='PRO-1');
 t('protein: '+lb+' lb gives '+n+' servings (formula says '+want(lb)+')',want(lb)===n&&r.protein&&r.protein.servings===n);
 t('protein: sentence on PRO-1 at '+lb+' lb',!p||new RegExp('about '+n+' servings of 25 grams').test(p.amount),p&&p.amount);}
{let ok=true,det='';for(let lb=90;lb<=770;lb++){const q=X.evaluate(Object.assign({},X.PRESETS.A.sel,{WT:lb})).protein;const kg=lb*0.45359237;
  if(!q||q.servings!==want(lb)||!Number.isInteger(q.servings)||q.servings<2||q.servings>6||q.servings*25/kg>1.6+1e-9){ok=false;det=lb+' lb -> '+(q&&q.servings);break;}
  if(q.servings<6&&Math.abs(q.servings*25-1.2*kg)>12.5+1e-9){ok=false;det='rounding '+lb;break;}}
 t('protein: every weight 90 to 770 lb gives a whole serving count, 2 to 6, never above 1.6 g per kg, within half a serving of 1.2 g per kg unless capped',ok,det);}
r=ev('A',{});t('protein: no weight, no number',!r.protein&&!r.plan.some(p=>/servings of 25 grams/.test(p.amount)));
r=ev('A',{WT:30});t('protein: implausible weight, no number',!r.protein);r=ev('A',{WT:80});t('protein: under 90 lb, no number',!r.protein);
r=ev('A',{WT:183});t('protein: goal in grams and the 1.2 per kilogram basis print (183 lb gives 100 g, 4 servings)',r.plan.some(p=>/about 100 grams a day\. That is about 4 servings of 25 grams each, spread across your meals\. Basis: 1\.2 grams of protein for each kilogram of your body weight/.test(p.amount||'')));
{let ok=true,det='';for(let lb=90;lb<=770;lb++){const q=X.evaluate(Object.assign({},X.PRESETS.A.sel,{WT:lb})).protein;const kg=lb*0.45359237;if(q.goal%5!==0||q.goal>150||Math.round(q.goal/25)!==q.servings||(q.goal<150&&Math.abs(q.goal-1.2*kg)>2.5+1e-9)){ok=false;det=lb+' lb goal '+q.goal+' servings '+q.servings;break;}}t('protein: goal grams within 2.5 g of 1.2 per kg, multiple of 5, never above 150, agrees with the serving count at every weight 90 to 770 lb',ok,det);}
r=ev('A',{WT:183});t('protein: physician line on the amount',r.plan.filter(p=>/servings of 25 grams/.test(p.amount)).every(p=>/confirm this amount with your physician/.test(p.amount)));
r=ev('C',{WT:183,MAGE:'65'});t('protein: 65 and over carries the amount once',r.plan.filter(p=>/servings of 25 grams/.test(p.amount)).length===1,r.plan.filter(p=>/servings of 25 grams/.test(p.amount)).map(p=>p.k).join());
r=ev('C',{WT:183,B6:'yes'});t('protein: weight-loss medication uses the same 1.2 per kg rule (PRO-2 carries the amount)',r.plan.some(p=>p.k==='PRO-2'&&/about 4 servings of 25 grams/.test(p.amount))&&r.plan.filter(p=>/servings of 25 grams/.test(p.amount)).length===1&&!r.plan.some(p=>/60 grams/.test(p.amount||'')));
for(const o of [{B2B:'ckd'},{E6:['kidney']},{E3:['protein']},{E3:['decl']}]){r=ev('C',Object.assign({WT:183},o));t('protein: no amount printed when protein is held '+JSON.stringify(o),!r.plan.some(p=>/servings of 25 grams/.test(p.amount)));}
// waist removed
t('waist: no waist wording in the rules',!/waist/i.test(JSON.stringify(X.COLS)));
// every patient line and amount sentence is plain prose
const seen=new Set();for(const b of Object.keys(X.PRESETS))for(const o of [{},{E5:'yes'},{E3:['decl']},{E6:['kidney','diabetes']},{E6:['heart']},{P4:'balance'},{W1:['heavy']},{MAGE:'65'}]){const rr=ev(b,Object.assign({WT:183},o));rr.lines.forEach(l=>seen.add(l));rr.plan.forEach(p=>{if(p.amount)seen.add(p.amount);});}
t('patient lines have no dashes or bullets',[...seen].every(l=>!/[–—•]|\s-\s|^\s*[-*]/.test(l)),[...seen].filter(l=>/[–—•]|\s-\s/.test(l)).join(' | '));
console.log('checks passed',pass,'failed',fail);if(bad.length)console.log('FAILED:\n  '+bad.join('\n  '));
// proteinLine: every result carries the protein amount unless held
{const X=require('./dump.js');const base=X.PRESETS.A.sel;let bad=0,n=0;
 for(let lb=90;lb<=400;lb+=7){const r=X.evaluate(Object.assign({},base,{WT:lb}));n++;const has=r.plan.some(p=>p.amount)||r.proteinLine;if(!r.stop&&!r.urgent&&!has)bad++;if(r.plan.some(p=>p.amount)&&r.proteinLine)bad++;}
 console.log(bad?'FAIL':'ok','proteinLine coverage',n,'bad',bad);
 const k=X.evaluate(Object.assign({},base,{WT:180,E6:['kidney']}));console.log(k.proteinLine===''?'ok':'FAIL','kidney holds proteinLine');
 const d=X.evaluate(Object.assign({},base,{WT:180,E3:['decl']}));console.log(d.proteinLine===''?'ok':'FAIL','decl holds proteinLine');
 const nw=X.evaluate(Object.assign({},base,{WT:null}));console.log(nw.proteinLine===''?'ok':'FAIL','no weight no line');}
// Dec 16: hold line with its reason, protein as its own result
{const r1=X.evaluate(Object.assign({},X.PRESETS.C.sel,{E5:'yes',WT:138}));t('E5 yes: hold line says why and sends to the physician',(r1.lines||[]).some(x=>/can have a cause that a physician should check first/.test(x)&&/talk with your primary care physician or specialist first, and hold off on all three until you have been cleared/.test(x)));
const r2=X.evaluate(Object.assign({},X.PRESETS.A.sel,{WT:183}));t('E5 no: no hold line',!(r2.lines||[]).some(x=>/hold off on all three/.test(x)));t('protein shows as its own result with a valid weight',r2.proteinShow===true);
const r3=X.evaluate(Object.assign({},X.PRESETS.A.sel,{WT:183,B2B:'ckd'}));t('protein result held with kidney disease',r3.proteinShow===false);
const r4=X.evaluate(Object.assign({},X.PRESETS.A.sel));t('protein result held with no weight',r4.proteinShow===false);}

// Dec 17: balance block on the progression step at 65+ or with an aging goal; still one strength program
{const b=Object.assign({},X.PRESETS.A.sel,{S1:'2',WT:183});const k=r=>r.plan.filter(p=>/^RT-/.test(p.k));
const r1=X.evaluate(Object.assign({},b,{MAGE:'65',E1:'muscle'}));t('training at 65+: progression only, with the balance block',k(r1).length===1&&k(r1)[0].k==='RT-3'&&/balance block/.test(k(r1)[0].balance),k(r1).map(p=>p.k).join());
const r2=X.evaluate(Object.assign({},b,{MAGE:'50',E1:'aging'}));t('training with an aging goal under 65: balance block added',k(r2).length===1&&k(r2)[0].k==='RT-3'&&!!k(r2)[0].balance,k(r2).map(p=>p.k).join());
const r3=X.evaluate(Object.assign({},b,{MAGE:'50',E1:'muscle'}));t('training, under 65, other goal: no balance block',k(r3).length===1&&k(r3)[0].k==='RT-3'&&!k(r3)[0].balance,k(r3).map(p=>p.k).join());
const r4=X.evaluate(Object.assign({},b,{MAGE:'65',E1:'muscle',P4:'balance'}));t('balance difficulty: physical therapist line prints with the balance block',k(r4).some(p=>p.balance)&&(r4.lines||[]).some(x=>/physical therapist before you start balance practice/.test(x)),k(r4).map(p=>p.k).join());}

// Dec 17: after a fall, weakness or unplanned weight loss no movement advice and no trainer line; trainer line only when an exercise action is on the plan
{const MOVE=['RT-1','RT-2','RT-3','ACT-1','ACT-2','LIF-1','LIF-2','LIF-3','LIF-4','LIF-5','LIF-10','LIF-14'];let ok=true,det='';
for(const pk of Object.keys(X.PRESETS)){const r=X.evaluate(Object.assign({},X.PRESETS[pk].sel,{E5:'yes',WT:160,W1:['sit']}));if(r.stop||r.urgent)continue;if(r.plan.some(p=>MOVE.includes(p.k))||r.refs.includes('REF-PT')){ok=false;det=pk+' '+r.plan.map(p=>p.k).join()+' '+r.refs.join();}}
t('E5 yes: no movement or exercise action and no trainer line, on every preset',ok,det);
const r5=X.evaluate(Object.assign({},X.PRESETS.A.sel,{WT:183,C1:'yes'}));t('trainer line never prints without an exercise action on the plan',!r5.refs.includes('REF-PT')||r5.plan.some(p=>MOVE.includes(p.k)));}

console.log('all checks passed',pass,'failed',fail);if(bad.length)console.log('FAILED:\n  '+bad.join('\n  '));
process.exit(fail?1:0);
