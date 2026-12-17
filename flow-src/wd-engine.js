// Wayne DEXA results engine v2 (PROPOSAL, not approved). Pure data + one pure function.
// Deterministic: the same inputs always give the same plan. No model is called at runtime.
const R=(name,dom,ev,burden,auth,x)=>Object.assign({name,dom,ev,burden,auth},x||{});
const RULES={
 'RT-1':R('Strength training 2 days/week','Strength',2,3,'T'),
 'RT-2':R('Strength + balance (65+ or aging goal)','Strength',2,3,'TS'),
 'RT-3':R('Progressive overload','Strength',2,2,'T'),
 'PRO-1':R('Protein serving at each meal','Protein',2,2,'TS'),
 'PRO-2':R('Protein during weight loss','Protein',2,2,'TS+C'),
 'ACT-1':R('Build toward 150 min/week','Movement',2,3,'T'),
 'ACT-2':R('Break up sitting','Movement',1,1,'T'),
 'NUT-1':R('Food-quality swaps','Food',1,1,'T'),
 'NUT-2':R('Modest energy reduction (no numbers)','Food',1,3,'TS'),
 'SLP-1':R('Sleep 7+ hours','Recovery',1,2,'T'),
 'MON-1':R('Maintain what is working','Maintain',1,1,'T'),
 'MON-2':R('Track one habit for 4 weeks','Support',1,1,'T'),
 'REF-PT':R('Physical therapist or trainer can tailor this','Referral',0,0,'T'),
 'REF-RD':R('Registered dietitian can personalize','Referral',0,0,'T'),
 'REF-MD':R('Review with your physician','Referral',0,0,'C'),
 'NUT-3':R('Front-load protein to breakfast','Protein',1,1,'T'),
 'NUT-4':R('Fiber to 25–38 g/day','Food',2,2,'T'),
 'NUT-5':R('Replace sugar-sweetened drinks †','Food',2,1,'T'),
 'NUT-6':R('Plate method †','Food',1,2,'T'),
 'NUT-7':R('Cut ultra-processed foods','Food',2,2,'T'),
 'NUT-8':R('Vegetables and fruit to 5+ servings','Food',2,1,'T'),
 'NUT-9':R('Mediterranean-style pattern','Food',2,3,'T'),
 'NUT-10':R('Less alcohol','Food',2,2,'T'),
 'NUT-12':R('Older-adult protein emphasis','Protein',2,2,'TS'),
 'NUT-13':R('Slower eating, fullness cues †','Food',1,1,'T'),
 'NUT-14':R('Creatine','Supplement',2,1,'C',{gated:true}),
 'NUT-15':R('Calcium from food, 1,000–1,200 mg','Food',2,1,'T'),
 'NUT-16':R('Vitamin D level check','Supplement',2,1,'C',{gated:true}),
 'NUT-17':R('Sodium under 2,300 mg','Food',1,2,'T'),
 'LIF-1':R('Daily steps +1,000','Movement',2,2,'T'),
 'LIF-2':R('Post-meal walk','Movement',1,1,'T'),
 'LIF-3':R('Vigorous minutes / intervals','Movement',2,3,'T'),
 'LIF-4':R('Balance practice or tai chi','Balance & impact',2,1,'TS'),
 'LIF-5':R('Stand and stair breaks','Movement',1,1,'T'),
 'LIF-6':R('Sleep wind-down, fixed wake time','Recovery',2,2,'T'),
 'LIF-7':R('Caffeine cutoff by 2 pm','Recovery',1,1,'T'),
 'LIF-8':R('Morning light and outdoor time','Recovery',1,1,'T'),
 'LIF-9':R('Stress reset, 5 min','Recovery',1,1,'T'),
 'LIF-10':R('Training partner, class or trainer','Support',1,2,'T'),
 'LIF-11':R('Habit stacking','Support',1,1,'T'),
 'LIF-12':R('Hydration where relevant','Recovery',0,1,'T'),
 'LIF-13':R('Tobacco: quitline, physician for meds','Tobacco',2,3,'T'),
 'LIF-14':R('Impact loading','Balance & impact',2,2,'TS',{gated:true}),
};
const ORDER=Object.keys(RULES);

// fx helpers. Three lenses: find = clinical, goal = patient priority, habit/pref = behavioral opportunity.
const F=(to,pts,note)=>({t:'find',to,pts,note}), G=(to,pts,note)=>({t:'goal',to,pts,note}),
 H=(to,pts,note)=>({t:'habit',to,pts,note}), P=(to,note)=>({t:'pref',to,pts:1,note}),
 M=(to,note)=>({t:'met',to,note}), X=(to,note)=>({t:'exc',to,note}), Q=(to,note)=>({t:'soft',to,note}),
 E=(to,note)=>({t:'esc',to,note}), S=(note)=>({t:'stop',to:'OUT-NONE',note}), I=(to,note)=>({t:'info',to,note}), A=(to,note)=>({t:'ref',to,note});
const each=(fn,ids,...rest)=>ids.map(id=>fn(id,...rest));

const SUPPORT={'LIF-10':1,'LIF-11':1,'MON-2':1};
const GOALS={
 muscle:{label:'Build muscle and strength',clause:'your main goal is to build muscle and strength',
  map:{'RT-1':3,'RT-2':3,'RT-3':3,'PRO-1':3,'PRO-2':3,'NUT-3':2,'NUT-12':2,'NUT-14':2,'SLP-1':1,'LIF-7':1,'LIF-6':1,'LIF-14':1},
  extra:[X('NUT-2','No energy restriction for a muscle-gain goal')]},
 fatloss:{label:'Lose body fat',clause:'your main goal is to lose body fat',
  map:{'NUT-2':3,'NUT-7':3,'NUT-5':3,'ACT-1':3,'RT-1':2,'RT-2':2,'RT-3':2,'PRO-1':2,'PRO-2':2,'NUT-1':2,'NUT-4':2,'NUT-6':2,'NUT-10':2,'LIF-1':2,'LIF-2':2,'LIF-3':2,'NUT-13':1,'ACT-2':1,'LIF-5':1,'SLP-1':1,'LIF-7':1,'LIF-6':1}},
 recomp:{label:'Lose fat and build muscle together',clause:'your main goal is to lose fat while building muscle',
  map:{'RT-1':3,'RT-2':3,'RT-3':3,'PRO-1':3,'PRO-2':3,'ACT-1':2,'NUT-7':2,'NUT-1':2,'NUT-3':2,'LIF-3':2,'NUT-4':1,'NUT-8':1,'LIF-1':1,'SLP-1':1,'LIF-7':1,'LIF-14':1}},
 visceral:{label:'Reduce belly (visceral) fat',clause:'your main goal is to bring down the fat around your midsection',
  map:{'LIF-3':3,'ACT-1':3,'NUT-10':3,'NUT-5':3,'NUT-7':2,'NUT-9':2,'NUT-4':2,'NUT-1':2,'NUT-2':2,'LIF-2':2,'LIF-1':2,'SLP-1':2,'LIF-7':1,'LIF-6':2,'RT-1':2,'RT-2':2,'RT-3':2,'NUT-17':1,'ACT-2':1}},
 perf:{label:'Athletic performance',clause:'your main goal is athletic performance',
  map:{'RT-3':3,'LIF-3':3,'RT-1':2,'PRO-1':2,'NUT-3':2,'LIF-12':2,'SLP-1':2,'LIF-7':1,'NUT-14':2,'LIF-6':1,'LIF-14':1},
  extra:[X('NUT-2','No fat-loss actions for a performance goal')]},
 aging:{label:'Stay strong and independent as I age',clause:'your main goal is to stay strong and independent as you age',
  map:{'RT-1':3,'RT-2':3,'RT-3':2,'LIF-4':3,'PRO-1':3,'PRO-2':3,'NUT-12':3,'NUT-9':2,'ACT-1':2,'LIF-1':2,'NUT-15':2,'NUT-8':1,'NUT-16':1,'NUT-17':1,'LIF-8':1,'SLP-1':1,'LIF-7':1,'LIF-14':1}},
 bone:{label:'Support my bone health',clause:'your main goal is to support your bone health',
  map:{'RT-1':3,'RT-2':3,'RT-3':2,'NUT-15':3,'LIF-14':3,'LIF-4':2,'NUT-16':2,'NUT-10':2,'PRO-1':2,'ACT-1':2,'LIF-13':2,'NUT-17':1,'NUT-9':1},
  extra:[I('OUT-A','Plan states that bone density results come separately, after the radiologist read')]},
 baseline:{label:'See where I stand',clause:'you came in to see where you stand',
  map:{'RT-1':1,'RT-2':1,'ACT-1':1,'PRO-1':1,'SLP-1':1,'LIF-7':1,'NUT-1':1}},
};
function goalFx(g,sec){const out=[],m=Object.assign({},SUPPORT,GOALS[g].map);
 for(const k in m){const pts=sec?m[k]-1:m[k];if(pts>0)out.push(G(k,pts,(sec?'Secondary goal: ':'Primary goal: ')+GOALS[g].label));}
 if(!sec)out.push(...(GOALS[g].extra||[]));return out;}
const goalOpts=sec=>Object.keys(GOALS).map(g=>({id:g,label:GOALS[g].label,fx:goalFx(g,sec)}));

const EX_ALL=['RT-1','RT-2','RT-3','ACT-1','LIF-1','LIF-2','LIF-3','LIF-4','LIF-5','LIF-10','LIF-14'];
const PROT=['PRO-1','PRO-2','NUT-3','NUT-12','NUT-14'];
const FOOD_ALL=['NUT-1','NUT-2','NUT-4','NUT-5','NUT-6','NUT-7','NUT-8','NUT-9','NUT-10','NUT-13','NUT-15','NUT-17'];
const UNKNOWN=EX_ALL.concat(PROT,['NUT-2']);

const COLS=[
 {key:'booking',head:'0 · From the booking form',sub:'The technician reads the booking form and taps these in. Nothing loads automatically',nodes:[
  {id:'C1',q:'C1 · Any chance you are pregnant?',note:'Shown to Female, age 10–55. Tech re-asks before exposure.',opts:[
   {id:'no',label:'No',fx:[]},{id:'yes',label:'Yes',cls:'stop',fx:[S('Order needs_review; scan contraindicated; no wellness actions')]},
   {id:'notsure',label:'Not sure',cls:'stop',fx:[S('Order needs_review until cleared; no wellness pathway')]},{id:'na',label:'Not shown',fx:[]}]},
  {id:'GATE',q:'Derived gates · age, order status',note:'Adult references only. Review runs on a signed order with a completed scan.',opts:[
   {id:'ok',label:'Adult · order signed',fx:[]},{id:'minor',label:'Under 18',cls:'stop',fx:[S('is_minor: physician-directed; no wellness pathway')]},
   {id:'hold',label:'needs_review / pending',cls:'stop',fx:[S('Screen 0 blocked until the order is cleared and signed')]}]},
  {id:'B6',q:'B6 · GLP-1 or weight-loss medication',note:'Medication and dose stay on the order; the flag only is read.',opts:[
   {id:'no',label:'Not checked',fx:[]},
   {id:'yes',label:'Checked',cls:'esc',fx:[F('PRO-2',3,'Protect lean mass during medicated weight loss'),F('RT-1',2,'Protect lean mass'),F('RT-2',2,'Protect lean mass'),F('LIF-2',1,'Post-meal walk'),X('NUT-2','PROPOSED: energy intake is managed with the prescriber'),E('L1','Share results with the prescriber')]}]},
  {id:'B4D1',q:'B4 · Known osteopenia/osteoporosis · D1 · Fragility fracture',note:'Exercise-modification flag only; no bone interpretation.',opts:[
   {id:'no',label:'Neither',fx:[]},
   {id:'yes',label:'Either',cls:'esc',fx:[I('RT-1','Spine-sparing form; impact capped at brisk walking; auth TS'),I('RT-3','Spine-sparing form; auth TS'),I('RT-2','Spine-sparing form; auth TS'),X('LIF-14','No jumping with known low bone density or fragility fracture'),A('REF-PT','Supervised program; PT'),F('NUT-15',2,'Calcium from food'),F('NUT-16',1,'Vitamin D level check')]}]},
  {id:'B2B',q:'B2b · Bone-loss condition pick-list',note:'Only shown when "Bone health" is ticked at booking, so it cannot be the only source for these flags (see E6).',opts:[
   {id:'none',label:'Neither pick',fx:[]},
   {id:'ckd',label:'Chronic kidney disease',cls:'esc',fx:[...each(X,['PRO-1','PRO-2','NUT-3','NUT-12','NUT-14','NUT-15','NUT-16'],'CKD: protein, calcium and supplements individualized'),A('REF-MD','Protein target set by your physician')]},
   {id:'bari',label:'Bariatric surgery',cls:'esc',fx:[X('NUT-2','After weight-loss surgery: energy changes go through the surgical team'),F('PRO-2',3,'After weight-loss surgery'),A('REF-RD','Registered dietitian'),E('L1','Share results with the surgical team')]}]},
  {id:'C3',q:'C3 · Metal in hips or spine',opts:[{id:'no',label:'No',fx:[]},{id:'yes',label:'Yes',fx:[I('MLEAN','Regional values near the implant may be affected; no asymmetry labeling')]}]},
  {id:'A5',q:'A5 · Email for the plan',opts:[{id:'given',label:'Acknowledged for plan delivery',fx:[A('EMAIL-1','Neutral subject and filename; PDF attached')]},{id:'decl',label:'Declined plan by email',fx:[A('PRINT','Print only; recorded')]}]},
 ]},
 {key:'sectionE',head:'1a · On the scanner: goals and safety',sub:'Asked aloud while the scan runs; the technician taps the patient’s answer',nodes:[
  {id:'E1',q:'E1 · What do you most want from today? (primary goal)',note:'REVISED: eight options. "On a medical weight-loss program" is no longer a goal; B6 carries it.',opts:goalOpts(false)},
  {id:'E1B',q:'E1b · Any other goals? (optional)',multi:true,note:'NEW: any number of other goals. Each counts one point less than the main goal, so the main goal still leads.',opts:goalOpts(true)},
  {id:'E2',q:'E2 · Had a DEXA scan before?',opts:[
   {id:'none',label:'No',fx:[I('MDELTA','Baseline visit; no trend')]},{id:'here',label:'Yes, at Wayne DEXA',fx:[I('MDELTA','Prior pulled by MRN; trend if same device/mode and ≥8 weeks')]},
   {id:'else',label:'Yes, somewhere else',fx:[I('MDELTA','Different scanner: not comparable, no delta')]}]},
  {id:'E3',q:'E3 · Has a clinician asked you to limit any of these?',multi:true,note:'REVISED: split into three limits so one limit no longer suppresses unrelated advice.',opts:[
   {id:'none',label:'None',solo:true,fx:[]},
   {id:'exercise',label:'Exercise or exertion',fx:[...each(X,EX_ALL,'Clinician-limited exercise'),A('REF-MD','Your clinician can say what is safe')]},
   {id:'protein',label:'Protein',fx:[...each(X,PROT,'Clinician-limited protein'),A('REF-MD','Protein target set by your clinician')]},
   {id:'diet',label:'Fluids or other diet',fx:[...each(X,['NUT-2','NUT-14','NUT-15','NUT-16','NUT-17','LIF-12'],'Clinician-limited diet or fluids'),A('REF-MD','Tailor with your clinician')]},
   {id:'decl',label:'Prefer not to say',solo:true,fx:[...each(X,UNKNOWN,'Unknown = suppressed')]}]},
  {id:'E4',q:'E4 · Ever treated for an eating disorder, or concerns about your relationship with food?',opts:[
   {id:'no',label:'No',fx:[]},
   {id:'yes',label:'Yes',fx:[...each(X,['NUT-2','NUT-5','NUT-6','NUT-13'],'Hidden with eating-disorder history'),I('MFAT','%fat shown without emphasis; no fat-loss framing'),A('REF-RD','Registered dietitian')]},
   {id:'decl',label:'Prefer not to say',fx:[...each(X,['NUT-2','NUT-5','NUT-6','NUT-13'],'Unknown = suppressed'),I('MFAT','No fat-loss framing')]}]},
  {id:'E5',q:'E5 · Past 6 months: weight loss without trying, a fall, or new weakness?',opts:[
   {id:'no',label:'No',fx:[]},
   {id:'yes',label:'Yes',cls:'esc',fx:[E('L2','Prompt physician review; same-day notice'),...each(X,EX_ALL,'New exercise waits for clearance'),X('ACT-2','Movement advice waits for clearance'),...each(X,FOOD_ALL,'Food changes wait for the physician')]}]},
  {id:'E6',q:'E6 · Do any of these apply to you?',multi:true,note:'NEW: gives four existing exclusions a reliable input. Nothing else about medical history is asked.',opts:[
   {id:'none',label:'None',solo:true,fx:[]},
   {id:'heart',label:'A heart condition',cls:'esc',fx:[...each(X,['LIF-3','LIF-14','RT-3'],'Heart condition: clinician clearance before vigorous or progressive work'),A('REF-MD','Confirm exercise plans with your physician'),E('L1','Share plan with your physician')]},
   {id:'symptoms',label:'Chest pain, unusual breathlessness or dizziness with exertion',cls:'esc',fx:[...each(X,EX_ALL,'Exertional symptoms: no exercise actions until reviewed'),A('REF-MD','See your physician before changing exercise'),E('L2','Exertional symptoms: prompt physician review')]},
   {id:'kidney',label:'Kidney disease',cls:'esc',fx:[...each(X,['PRO-1','PRO-2','NUT-3','NUT-12','NUT-14','NUT-15','NUT-16','LIF-3'],'Kidney disease: individualized by your physician'),A('REF-MD','Protein target set by your physician')]},
   {id:'diabetes',label:'Diabetes treated with insulin or pills',cls:'esc',fx:[X('NUT-2','Glucose-lowering medication: energy changes go through your clinician'),X('LIF-3','Clinician clearance before vigorous work'),A('REF-MD','Review changes with your clinician')]},
   {id:'wls',label:'Weight-loss surgery',cls:'esc',fx:[X('NUT-2','After weight-loss surgery: energy changes go through the surgical team'),F('PRO-2',3,'After weight-loss surgery'),A('REF-RD','Registered dietitian'),E('L1','Share results with the surgical team')]},
   {id:'decl',label:'Prefer not to say',solo:true,fx:[...each(X,UNKNOWN,'Unknown = suppressed')]}]},
 ]},
 {key:'prefs',head:'1c · On the scanner: preferences',sub:'Asked aloud while the scan runs. A blank answer is neutral; a preference can never unlock a held action',nodes:[
  {id:'P1',q:'P1 · Where can you exercise?',multi:true,note:'Chooses the setting variant of an action; no effect on ranking.',opts:[
   {id:'gym',label:'Gym',fx:[]},{id:'home',label:'Weights or bands at home',fx:[]},{id:'none',label:'No equipment',fx:[]},{id:'pool',label:'Pool',fx:[]}]},
  {id:'P2',q:'P2 · Time you can give exercise most weeks',opts:[
   {id:'lt1',label:'Under 1 hour',fx:[I('ENG-VAR','Starter doses; plan capped at two actions')]},{id:'1to2',label:'1–2 hours',fx:[]},{id:'3to4',label:'3–4 hours',fx:[]},{id:'5',label:'5+ hours',fx:[]}]},
  {id:'P3',q:'P3 · Movement you enjoy or would try',multi:true,opts:[
   {id:'walk',label:'Walking',fx:each(P,['ACT-1','LIF-1','LIF-2'],'Enjoys walking')},
   {id:'strength',label:'Strength training',fx:each(P,['RT-1','RT-2','RT-3'],'Enjoys strength training')},
   {id:'class',label:'Classes or group',fx:each(P,['LIF-10','RT-1','RT-2'],'Enjoys classes')},
   {id:'cycle',label:'Cycling or swimming',fx:each(P,['ACT-1','LIF-3'],'Enjoys cycling or swimming')},
   {id:'run',label:'Running or intervals',fx:each(P,['LIF-3','LIF-14'],'Enjoys running or intervals')},
   {id:'sport',label:'Sports',fx:each(P,['LIF-3'],'Enjoys sports')},
   {id:'mindbody',label:'Yoga, Pilates or tai chi',fx:each(P,['LIF-4','LIF-9'],'Enjoys mind-body movement')},
   {id:'none',label:'Nothing yet',solo:true,fx:[]}]},
  {id:'P4',q:'P4 · Anything physical that limits exercise?',opts:[
   {id:'none',label:'No',fx:[]},
   {id:'joint',label:'Joint or back pain',fx:[X('LIF-14','Joint pain: no impact loading'),A('REF-PT','PT can adapt exercises'),I('ENG-VAR','Low-impact variants')]},
   {id:'recover',label:'Recovering from injury or surgery',fx:[...each(X,['RT-1','RT-2','RT-3','LIF-3','LIF-14'],'Recovering: after clearance'),A('REF-PT','PT guides return to training')]},
   {id:'balance',label:'Balance or mobility difficulty',fx:[...each(X,['LIF-3','LIF-14'],'Balance difficulty'),A('REF-PT','PT for balance'),I('ENG-VAR','Chair-based variants')]}]},
  {id:'P5',q:'P5 · How do you eat?',note:'Chooses the food examples shown; no effect on ranking.',opts:[
   {id:'none',label:'No restrictions',fx:[]},{id:'veg',label:'Vegetarian',fx:[]},{id:'vegan',label:'Vegan',fx:[]},{id:'dairyfree',label:'Dairy-free',fx:[]},{id:'gf',label:'Gluten-free',fx:[]},{id:'kosher',label:'Kosher or halal',fx:[]}]},
  {id:'P6',q:'P6 · Eating challenges',multi:true,note:'Replaces the "patient mentions…" triggers with a recorded answer. Any number can be tapped.',opts:[
   {id:'protein',label:'Not enough protein',fx:each(P,['PRO-1','PRO-2','NUT-3','NUT-12'],'Names protein as the challenge')},
   {id:'snacks',label:'Snacking or sweets',fx:[H('NUT-7',2,'Names snacking'),P('NUT-7','Patient-named challenge'),H('NUT-1',2,'Names snacking')]},
   {id:'drinks',label:'Sugary drinks',fx:[H('NUT-5',2,'Names sugary drinks'),P('NUT-5','Patient-named challenge')]},
   {id:'alcohol',label:'Alcohol',fx:[H('NUT-10',2,'Names alcohol'),P('NUT-10','Patient-named challenge')]},
   {id:'eatingout',label:'Eating out or takeout',fx:[H('NUT-17',2,'Names eating out'),P('NUT-17','Patient-named challenge'),H('NUT-6',1,'Names eating out')]},
   {id:'portions',label:'Portions',fx:[H('NUT-6',2,'Names portions'),P('NUT-6','Patient-named challenge'),H('NUT-13',2,'Names portions')]},
   {id:'skipping',label:'Skipping meals',fx:[H('NUT-3',2,'Names skipped meals'),P('NUT-3','Patient-named challenge'),P('PRO-1','Names skipped meals')]},
   {id:'none',label:'No big challenge',solo:true,fx:[]}]},
  {id:'P7',q:'P7 · Food only, or open to supplements?',note:'Creatine was approved Nov 18, so this is asked. "Open" is what lets creatine be considered. Since Dec 4 vitamin D is a level check offered on every plan, so it no longer depends on this answer.',opts:[
   {id:'food',label:'Food only',fx:each(Q,['NUT-14'],'Patient prefers food only')},{id:'open',label:'Open to supplements',fx:each(P,['NUT-14'],'Open to supplements')}]},
  {id:'P8',q:'P8 · What gets in the way?',multi:true,note:'Any number can be tapped.',opts:[
   {id:'time',label:'Time',fx:[...each(P,['LIF-2','LIF-5','LIF-11'],'Short on time'),I('ENG-VAR','Starter doses')]},
   {id:'motivation',label:'Staying consistent',fx:[H('LIF-10',2,'Consistency is the obstacle'),H('LIF-11',2,'Consistency is the obstacle'),H('MON-2',2,'Consistency is the obstacle')]},
   {id:'knowhow',label:'Not sure what to do',fx:[H('LIF-10',2,'Wants guidance'),A('REF-PT','Trainer or PT to get started')]},
   {id:'pain',label:'Pain or physical limits',fx:[X('LIF-14','Pain: no impact loading'),A('REF-PT','PT can adapt exercises'),I('ENG-VAR','Low-impact variants')]},
   {id:'cost',label:'Cost or access',fx:[...each(P,['LIF-1','LIF-2'],'Free options'),I('ENG-VAR','Home and bodyweight variants')]},
   {id:'stress',label:'Stress or poor sleep',fx:[H('LIF-9',2,'Stress is the obstacle'),H('LIF-6',1,'Sleep is the obstacle'),H('SLP-1',1,'Sleep is the obstacle')]},
   {id:'none',label:'Nothing major',solo:true,fx:[]}]},
  {id:'P9',q:'P9 · How much do you want to take on?',note:'Sets the size of the plan.',opts:[
   {id:'one',label:'One small change',fx:[I('ENG-ASM','Full plan; one action marked Start here, starter dose')]},{id:'few',label:'A couple of changes',fx:[I('ENG-ASM','Full plan; two actions marked Start here')]},{id:'full',label:'A full plan',fx:[I('ENG-ASM','Full plan; three actions marked Start here')]}]},
 ]},
 {key:'scan',head:'1b · On the scanner: habits',sub:'Asked aloud while the scan runs',nodes:[
  {id:'S1',q:'S1 · Days a week of strength training?',opts:[
   {id:'0',label:'0',fx:[H('RT-1',2,'Not strength training yet'),H('RT-2',2,'Not strength training yet'),H('LIF-10',1,'Starting from zero'),H('LIF-11',1,'Starting from zero'),X('LIF-14','Start strength training first'),X('NUT-14','Creatine is offered alongside strength training'),X('RT-3','Not yet training')]},
   {id:'1',label:'1',fx:[H('RT-1',1,'Once a week now'),H('RT-2',1,'Once a week now'),H('LIF-11',1,'Building the habit'),X('RT-3','Build to two days first')]},
   {id:'2',label:'2 or more',fx:[M('RT-1','Already strength training twice a week'),M('RT-2','Already strength training twice a week'),H('RT-3',1,'Ready to progress')]}]},
  {id:'S2',q:'S2 · Typical day: sitting, moving some, or active?',opts:[
   {id:'sit',label:'Mostly sitting',fx:[H('ACT-1',2,'Mostly sitting'),H('ACT-2',2,'Mostly sitting'),H('LIF-1',2,'Mostly sitting'),H('LIF-5',2,'Mostly sitting'),H('LIF-2',1,'Mostly sitting'),H('LIF-8',1,'Mostly sitting'),X('LIF-3','Build a walking base first')]},
   {id:'some',label:'Some',fx:[H('ACT-1',1,'Somewhat active'),H('LIF-1',1,'Somewhat active'),H('LIF-2',1,'Somewhat active'),H('LIF-3',1,'Somewhat active')]},
   {id:'active',label:'Active (≈150 min/wk)',fx:[M('ACT-1','Already at about 150 minutes a week'),M('LIF-1','Already active'),H('LIF-3',1,'Ready for intensity')]}]},
  {id:'S3',q:'S3 · Solid protein at breakfast, lunch and dinner?',opts:[
   {id:'most',label:'Most meals',fx:[M('PRO-1','Protein at most meals already'),M('NUT-3','Protein at most meals already')]},
   {id:'some',label:'Some',fx:[H('PRO-1',1,'Protein at some meals'),H('NUT-3',2,'Protein at some meals'),H('PRO-2',1,'Protein at some meals'),H('NUT-12',1,'Protein at some meals')]},
   {id:'rare',label:'Rarely',fx:[H('PRO-1',2,'Protein is rare at meals'),H('NUT-3',2,'Protein is rare at meals'),H('PRO-2',2,'Protein is rare at meals'),H('NUT-12',2,'Protein is rare at meals'),H('NUT-6',1,'Protein is rare at meals'),H('NUT-8',1,'Protein is rare at meals')]}]},
  {id:'W1',q:'W1 · Which of these are part of your usual week?',multi:true,note:'NEW: a question the patient answers. Alcohol, sweet-drink, caffeine, tobacco and hydration actions are offered only when the patient says they apply. Smoking and three or more drinks a day are asked here, not read from the booking form (CR-16 as amended).',opts:[
   {id:'none',label:'None of these',solo:true,fx:[]},
   {id:'alcohol',label:'Alcohol most weeks',fx:[H('NUT-10',2,'Drinks alcohol most weeks')]},
   {id:'heavy',label:'Three or more alcoholic drinks most days',cls:'esc',fx:[F('NUT-10',3,'Three or more drinks a day'),E('L1','Mention to your physician')]},
   {id:'drinks',label:'Sugary drinks most days',fx:[H('NUT-5',2,'Has sugary drinks most days')]},
   {id:'caffeine',label:'Caffeine after lunch',fx:[H('LIF-7',2,'Has caffeine after lunch')]},
   {id:'tobacco',label:'Smoking or vaping',fx:[F('LIF-13',3,'Quitline script; physician for medication')]},
   {id:'sweat',label:'Heavy sweating or long sessions',fx:[H('LIF-12',2,'Sweats heavily or trains long')]}]},
  {id:'S4',q:'S4 · Usual hours of sleep?',opts:[
   {id:'lt6',label:'Under 6',fx:[H('SLP-1',2,'Under six hours'),H('LIF-6',2,'Under six hours'),H('LIF-7',1,'Under six hours'),H('LIF-8',1,'Under six hours'),H('LIF-9',1,'Under six hours'),H('NUT-10',1,'Alcohol and sleep')]},
   {id:'6to7',label:'6–7',fx:[H('SLP-1',1,'Six to seven hours'),H('LIF-6',1,'Six to seven hours'),H('LIF-7',1,'Six to seven hours'),H('NUT-10',1,'Alcohol and sleep')]},
   {id:'7',label:'7 or more',fx:[M('SLP-1','Sleeping seven hours or more'),M('LIF-6','Sleeping seven hours or more')]}]},
 ]},
 {key:'fu',head:'1d · On the scanner: returning patients',sub:'How each action on the last plan went. The map shows three families',nodes:[
  {id:'FUS',q:'F1 · Last plan’s strength action',opts:[
   {id:'na',label:'Not on last plan',fx:[]},
   {id:'sustained',label:'Doing it most weeks',fx:[M('RT-1','Kept up since the last plan'),M('RT-2','Kept up since the last plan'),H('RT-3',1,'Ready to progress'),P('RT-3','Momentum from the last plan')]},
   {id:'partial',label:'Some weeks',fx:[P('LIF-11','Make the habit stick'),I('ENG-VAR','Starter dose for strength')]},
   {id:'stopped1',label:'Tried, then stopped',fx:[P('LIF-10','Different format this time'),I('ENG-VAR','Alternative format for strength')]},
   {id:'stopped2',label:'Stopped twice',fx:[...each(Q,['RT-1','RT-2'],'Rested after two tries; a different route is offered'),H('LIF-10',2,'Guided format instead'),A('REF-PT','Trainer or PT to restart')]},
   {id:'declined',label:'Said "not for me"',fx:each(Q,['RT-1','RT-2','RT-3'],'Patient declined last time')}]},
  {id:'FUM',q:'F2 · Last plan’s movement action',opts:[
   {id:'na',label:'Not on last plan',fx:[]},
   {id:'sustained',label:'Doing it most weeks',fx:[M('ACT-1','Kept up since the last plan'),M('LIF-1','Kept up since the last plan'),P('LIF-3','Momentum from the last plan')]},
   {id:'partial',label:'Some weeks',fx:[P('LIF-11','Make the habit stick'),I('ENG-VAR','Starter dose for movement')]},
   {id:'stopped1',label:'Tried, then stopped',fx:[P('LIF-2','Smaller step this time'),I('ENG-VAR','Alternative format for movement')]},
   {id:'stopped2',label:'Stopped twice',fx:[...each(Q,['ACT-1','LIF-1'],'Rested after two tries; a different route is offered'),H('LIF-2',2,'Smaller step instead'),H('LIF-5',2,'Smaller step instead')]},
   {id:'declined',label:'Said "not for me"',fx:each(Q,['ACT-1','LIF-1','LIF-3'],'Patient declined last time')}]},
  {id:'FUF',q:'F3 · Last plan’s protein action',opts:[
   {id:'na',label:'Not on last plan',fx:[]},
   {id:'sustained',label:'Doing it most weeks',fx:[M('PRO-1','Kept up since the last plan'),M('NUT-3','Kept up since the last plan')]},
   {id:'partial',label:'Some weeks',fx:[P('LIF-11','Make the habit stick'),I('ENG-VAR','Starter dose for food')]},
   {id:'stopped1',label:'Tried, then stopped',fx:[P('NUT-3','One meal at a time'),I('ENG-VAR','Alternative format for food')]},
   {id:'stopped2',label:'Stopped twice',fx:[Q('PRO-1','Rested after two tries; a different route is offered'),H('NUT-3',2,'One meal instead'),A('REF-RD','Dietitian can help')]},
   {id:'declined',label:'Said "not for me"',fx:each(Q,['PRO-1','NUT-3'],'Patient declined last time')}]},
 ]},
 {key:'report',head:'2 · Scan results',sub:'Entered at the screen once the report is ready; the answers are already in. The technician types the numbers. The tool assigns the label from the approved cutoffs; nobody picks one',nodes:[
  {id:'MAGE',q:'Age band',opts:[
   {id:'adult',label:'18–49',fx:[]},
   {id:'50',label:'50–64',fx:[X('LIF-14','Impact loading not offered at 50+'),F('NUT-16',1,'Vitamin D level check')]},
   {id:'65',label:'65–79',fx:[F('RT-2',2,'Strength, power and balance after 65'),F('LIF-4',2,'Balance after 65'),F('NUT-12',2,'Protein emphasis after 65'),F('NUT-15',1,'Calcium from food'),F('NUT-16',1,'Vitamin D level check'),X('LIF-14','Not offered at 50+'),X('NUT-2','Weight loss at 65–79 is a clinician decision'),E('L2','With low ALMI: prompt review')]},
   {id:'80',label:'80 or older',fx:[F('RT-2',2,'Strength, power and balance'),F('LIF-4',2,'Balance'),F('NUT-12',2,'Protein emphasis'),F('NUT-15',1,'Calcium from food'),F('NUT-16',1,'Vitamin D level check'),X('NUT-2','No weight-loss framing at 80+'),X('LIF-14','Not offered'),X('LIF-3','Clinician clearance first'),E('L2','With low ALMI: prompt review')]}]},
  {id:'MBMI',q:'Measured BMI (scan-day)',note:'Never the booking BMI.',opts:[
   {id:'under',label:'Under 18.5',cls:'stop',fx:[...each(X,FOOD_ALL.concat(['LIF-14','LIF-3']),'Underweight: food and vigorous changes wait for the physician'),...each(X,['RT-1','RT-2','RT-3'],'Underweight: clinician clearance first'),A('REF-MD','Review with your physician'),E('L2','Low body weight: prompt review')]},
   {id:'normal',label:'18.5–24.9',fx:[X('NUT-2','Measured BMI under 25')]},
   {id:'over',label:'25 or higher',fx:[]}]},
  {id:'MFAT',q:'Total % fat vs age/sex reference',note:'Assigned from the percentile printed on the report: at or above the 90th is "higher than most", at or below the 10th is "lower than most" (proposed, awaiting sign-off).',opts:[
   {id:'typ',label:'Within typical range',fx:[]},
   {id:'hi',label:'Higher than most',fx:[F('RT-1',2,'Body fat higher than most'),F('RT-2',2,'Body fat higher than most'),F('PRO-1',1,'Pair protein with strength'),F('ACT-1',2,'Body fat higher than most'),F('NUT-1',2,'Body fat higher than most'),F('NUT-7',2,'Body fat higher than most')]},
   {id:'lo',label:'Lower than most',fx:[...each(X,['NUT-2','NUT-5','NUT-6'],'No fat-loss actions'),E('L1','With a performance goal: low-energy red flags')]},
   {id:'edge',label:'Near the edge (uncertain)',fx:[I('ENG-SCORE','Education only; no finding points')]},
   {id:'noref',label:'No validated reference',fx:[I('ENG-SCORE','Absolute values and trends only')]}]},
  {id:'MLEAN',q:'Limb lean mass vs height (ALMI)',note:'Computed from arm and leg lean mass and height. "Lower than most" is below the 10th percentile for age and sex (proposed). The EWGSOP2 value stays a separate physician route.',opts:[
   {id:'typ',label:'Within typical range',fx:[]},
   {id:'lo',label:'Lower than most',fx:[F('RT-1',2,'Limb lean mass lower than most'),F('RT-2',2,'Limb lean mass lower than most'),F('PRO-1',2,'Limb lean mass lower than most'),F('PRO-2',2,'Limb lean mass lower than most'),F('NUT-12',2,'Limb lean mass lower than most'),X('NUT-2','Strength before restriction when lean mass is low'),E('L2','If 65+ or E5 = yes')]}]},
  {id:'MVAT',q:'Visceral fat (CoreScan) gate',note:'Shown only for age 18–90, BMI 18.5–40, not pregnant. Since Dec 4 (David): at or above the 90th percentile for age and sex in the LEAD cohort reads "higher than most". It is a comparison, not a risk threshold.',opts:[
   {id:'in',label:'In label · typical',fx:[]},
   {id:'hi',label:'In label · higher than most (LEAD 90th percentile)',fx:[...each(F,['ACT-1','NUT-1','NUT-5','NUT-7','NUT-9','NUT-10','LIF-2','LIF-3'],2,'Visceral fat in the higher band'),...each(F,['NUT-4','NUT-17','SLP-1'],1,'Visceral fat in the higher band'),E('L1','Higher visceral fat band: the plan asks whether blood pressure, glucose and cholesterol checks are current')]},
   {id:'out',label:'Out of label / not licensed',fx:[I('ENG-SCORE','Number not shown; tech says why')]}]},
  {id:'MDELTA',q:'Change since the prior scan',note:'Computed from the stored prior values and the site’s least significant change. Needs the same device and mode, at least 8 weeks apart. The patient is told what changed, never how precise the scanner is.',opts:[
   {id:'none',label:'No comparable prior',fx:[]},
   {id:'fav',label:'Meaningful change · favorable',fx:[I('MON-1','Progress is acknowledged at the top of the plan')]},
   {id:'leanfell',label:'Meaningful change · lean fell',fx:[F('RT-1',3,'Lean mass fell by more than the LSC'),F('RT-2',3,'Lean mass fell by more than the LSC'),F('PRO-1',3,'Lean mass fell by more than the LSC'),F('PRO-2',3,'Lean mass fell by more than the LSC'),E('L1','With GLP-1: share with prescriber'),E('L2','With unintended weight loss')]},
   {id:'fatrose',label:'Meaningful change · fat rose',fx:[...each(F,['RT-1','RT-2','ACT-1','NUT-1','NUT-7'],3,'PROPOSED: fat mass rose by more than the LSC')]},
   {id:'noise',label:'No meaningful change',fx:[F('MON-2',1,'Strength logs show change sooner'),F('RT-3',1,'Progress the stimulus')]}]},
  {id:'MACUTE',q:'Acute symptom reported at any point',cls:'danger',note:'Chest pain, fainting, severe shortness of breath, acute injury, suicidal statement.',opts:[
   {id:'no',label:'No',fx:[]},{id:'yes',label:'Yes',cls:'stop',fx:[E('L3','Stop; emergency SOP')]}]},
  {id:'MEXCL',q:'Excluded from automated interpretation',note:'A/G ratio, asymmetry, RMR and every BMD output. Unchanged.',opts:[]},
 ]},
 {key:'rules',head:'3a · Action library · core',sub:'Same physician-approved scripts. T = tech script · TS = after eligibility check · C = clinician',nodes:ORDER.filter(k=>!/^(NUT-(3|4|5|6|7|8|9|10|12|13|14|15|16|17)|LIF-)/.test(k)).map(k=>({id:k,rule:true}))},
 {key:'rules2',head:'3b · Action library · nutrition and lifestyle',sub:'† hidden with eating-disorder history. Creatine, vitamin D and impact loading were approved Nov 18',nodes:ORDER.filter(k=>/^(NUT-(3|4|5|6|7|8|9|10|12|13|14|15|16|17)|LIF-)/.test(k)).map(k=>({id:k,rule:true}))},
 {key:'engine',head:'4 · Decision engine',sub:'Deterministic and versioned. No model writes or ranks advice at runtime',nodes:[
  {id:'ENG-GATE',q:'1 · Gates',eng:true,note:'Pregnancy, under 18, unsigned order or an acute symptom stop the wellness pathway. Unchanged.'},
  {id:'ENG-ELIG',q:'2 · Safety and eligibility',eng:true,note:'Every exclusion is applied before anything is scored. A goal or preference can never bring a suppressed action back.'},
  {id:'ENG-SCORE',q:'3 · Three-lens score',eng:true,note:'Clinical (0–3) + Goal (0–3) + Opportunity (0–3), plus 1 when two lenses agree and 2 when all three do. An action needs two lenses, or a 3 on one, to be offered.'},
  {id:'ENG-ASM',q:'4 · Assemble the plan',eng:true,list:['Every action that fits goes on the plan, ranked','The first one, two or three are marked “Start here”, by the patient’s own answer; under an hour a week marks two at most','Start here leads with the patient’s goal, gives a clinical priority (C = 3) a place, and takes one action per area','Ties: goal, clinical, opportunity, evidence, lower burden, library order']},
  {id:'ENG-VAR',q:'5 · Fit the action to the person',eng:true,note:'Dose (starter, standard, progress), setting (gym, home, bodyweight, class), food examples by eating pattern, and a "why this is on your plan" sentence built from approved fragments.'},
  {id:'ENG-TECH',q:'6 · Read it together',eng:true,note:'The plan is final as generated. The technician reads it with the patient and has nothing to choose, swap or approve. Alternatives print on the plan as "if this one doesn’t suit you".'},
 ]},
 {key:'esc',head:'5 · Medical follow-up',sub:'Clinical triggers only. Never a sales step',nodes:[
  {id:'L0',q:'Level 0 · Routine education',esc:true,note:'Technician reads the approved script.'},
  {id:'L1',q:'Level 1 · Worth a physician’s read',esc:true,note:'Shown under "Next steps" on the plan: your own physician, or a visit with a Wayne DEXA lifestyle medicine physician.'},
  {id:'L2',q:'Level 2 · Prompt review',esc:true,note:'Same-day notice to the Wayne DEXA physician, who closes it. The patient is asked to see their own physician. No paid service is recommended at this level.'},
  {id:'L3',q:'Level 3 · Urgent',esc:true,cls:'danger',note:'Stop the review; emergency SOP (911).'},
 ]},
 {key:'next',head:'6 · What happens next',sub:'One next step is recommended by rule; the other options are always listed. The technician chooses nothing',nodes:[
  {id:'NEXT-SCAN',q:'Come back for a repeat scan',nxt:true,note:'3 months on a weight-loss medication, after surgery or when lean mass fell; 4 to 6 months when working on a plan; 6 months when visceral fat is the focus; 6 to 12 months at 65+; 12 months when everything is typical.'},
  {id:'NEXT-VISIT',q:'Physician visit at Wayne DEXA',nxt:true,note:'A 90-minute visit with a lifestyle medicine physician. Recommended when a finding is worth a physician’s read, part of the plan needs a physician’s judgment, a result moved the wrong way, or more than one result is outside the typical range.'},
  {id:'NEXT-PROG',q:'The 6-month program',nxt:true,note:'Three scans, physician visits, labs and coaching. Recommended when an action has lapsed twice, when consistency or know-how is the obstacle and several habits need building, or on a weight-loss medication without strength training yet.'},
  {id:'NEXT-MED',q:'See your own physician first',nxt:true,cls:'danger',note:'Level 2 or 3. The Wayne DEXA physician reviews the results; no paid service is recommended until that is closed.'},
 ]},
 {key:'out',head:'7 · Print or email',sub:'The plan goes home with the patient; every path writes the MRN-keyed core record',nodes:[
  {id:'OUT-A',q:'Body Composition Action Plan',out:true,note:'Findings with context, 1–3 actions each with why, start, alternative and track; "since your last scan" strip for returning patients.'},
  {id:'OUT-B',q:'Plan + physician box',out:true,note:'Same plan with a "Next steps" box.'},
  {id:'OUT-C',q:'Maintain plan',out:true,note:'Typical range and habits in place: keep the routine.'},
  {id:'OUT-NONE',q:'No wellness plan',out:true,cls:'danger',note:'Stopped pathway: no actions; physician notified.'},
  {id:'EMAIL-1',q:'Email template 1 · standard',out:true,note:'Unchanged.'},
  {id:'EMAIL-2',q:'Email template 2 · follow-up recommended',out:true,note:'Unchanged.'},
  {id:'PRINT',q:'Print only',out:true,note:'Unchanged.'},
  {id:'CORE',q:'Core record written',out:true,note:'Numbers entered, answers tapped, every action with its three scores, the fitted versions, the next step shown and the engine version, so any plan can be rebuilt exactly.'},
 ]},
];

// columns in visit order: questions on the scanner, then results at the screen
{const seq=['booking','sectionE','scan','prefs','fu','report','rules','rules2','engine','esc','next','out'];COLS.sort((a,b)=>seq.indexOf(a.key)-seq.indexOf(b.key));}
const FIND_CLAUSE={'MFAT:hi':'your body fat percentage is higher than most people your age in the reference group','MLEAN:lo':'the lean mass in your arms and legs is lower than most people your age','MVAT:hi':'your estimated visceral fat is in the higher range we see','MDELTA:leanfell':'your lean mass has gone down since your last scan','MDELTA:fatrose':'your fat mass has gone up since your last scan','MDELTA:noise':'your results are about where they were at your last scan','MAGE:65':'after 65, strength, balance and protein matter more each year','MAGE:80':'strength, balance and protein matter more each year','MAGE:50':'this matters more from your fifties on','B6:yes':'you are taking a weight-loss medication, which is when protecting muscle matters most','B2B:bari':'you have had weight-loss surgery','E6:wls':'you have had weight-loss surgery','W1:tobacco':'you told us you smoke or vape','W1:heavy':'you told us you have three or more drinks most days','B4D1:yes':'you have a history of low bone density or a fracture'};
const HABIT_CLAUSE={'S1:0':'you are not strength training yet','S1:1':'you strength train about once a week','S1:2':'you already strength train twice a week or more','S2:sit':'most of your day is spent sitting','S2:some':'you are somewhat active now','S2:active':'you are already active most days','S3:some':'protein shows up at some of your meals','S3:rare':'protein is rare at your meals','S4:lt6':'you are sleeping under six hours','S4:6to7':'you are sleeping six to seven hours','W1:caffeine':'you told us caffeine after lunch is part of your usual week','W1:alcohol':'you told us alcohol is part of your usual week','W1:drinks':'you told us sugary drinks are part of your usual week','W1:sweat':'you told us heavy sweating or long training sessions are part of your usual week','P6:snacks':'you named snacking as an eating challenge','P6:drinks':'you named sugary drinks as an eating challenge','P6:alcohol':'you named alcohol as an eating challenge','P6:eatingout':'you named eating out as an eating challenge','P6:portions':'you named portions as an eating challenge','P6:skipping':'you named skipped meals as an eating challenge','P8:motivation':'you told us staying consistent is the hard part','P8:knowhow':'you told us you are not sure where to start','P8:stress':'you told us stress and sleep get in the way','FUS:sustained':'you kept up your strength training since the last scan','FUS:stopped2':'strength training on your own has not stuck','FUM:stopped2':'the walking target has not stuck','FUF:stopped2':'the protein target has not stuck'};

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function proteinFor(wtLb){
 if(typeof wtLb!=='number'||!isFinite(wtLb)||wtLb<90||wtLb>770)return null;
 const kg=wtLb*0.45359237,grams=1.2*kg,raw=Math.round(grams/25),servings=Math.max(2,Math.min(6,raw));
 const goal=Math.min(150,Math.round(grams/5)*5);
 return {kg,grams,servings,capped:raw>6,goal};}
function proteinText(p){return 'For you, a good daily protein goal is about '+p.goal+' grams a day'+(p.capped?' (the most we suggest in a day)':'')+'. That is about '+p.servings+' servings of 25 grams each, spread across your meals. Basis: 1.2 grams of protein for each kilogram of your body weight. The protein table in your plan shows what a serving looks like. Please confirm this amount with your physician, especially if you have not had a kidney blood test recently.';}
function evaluate(sel,opt){
 opt=opt||{};
 const has=(q,o)=>{const v=sel[q];return Array.isArray(v)?v.includes(o):v===o;};
 const picked=[];
 COLS.forEach(c=>c.nodes.forEach(n=>(n.opts||[]).forEach(o=>{if(has(n.id,o.id))picked.push({q:n.id,o:o.id,fx:o.fx});})));
 if(!picked.length)return null;
 const L={};ORDER.forEach(k=>L[k]={C:0,Cs:null,srcs:[],G:0,gap:0,gs:null,fit:0,sup:null});
 const sup=(k,type,note)=>{const rank={exc:4,met:3,soft:2,replaced:1,na:0};const cur=L[k].sup;if(!cur||rank[type]>rank[cur.type])L[k].sup={type,note};};
 const esc={},refs={},info=[];let stop=null;
 const addEsc=(lvl,why)=>{(esc[lvl]=esc[lvl]||[]).push(why);};
 picked.forEach(p=>p.fx.forEach(f=>{const src=p.q+':'+p.o,a=L[f.to];
  if(f.t==='find'&&a){a.srcs.push({src,pts:f.pts});if(f.pts>a.C)a.C=f.pts;}
  else if(f.t==='goal'&&a){if(f.pts>a.G)a.G=f.pts;}
  else if(f.t==='habit'&&a){if(f.pts>a.gap){a.gap=f.pts;a.gs=src;}}
  else if(f.t==='pref'&&a){a.fit+=1;}
  else if(f.t==='met'&&a)sup(f.to,'met',f.note);
  else if(f.t==='exc'&&a)sup(f.to,'exc',f.note);
  else if(f.t==='soft'&&a)sup(f.to,'soft',f.note);
  else if(f.t==='stop')stop=f.note;
  else if(f.t==='ref')refs[f.to]=f.note;
  else if(f.t==='info')info.push(f.note);
 }));
 // ---- derived rules (all carried over from v0.1 unless marked PROPOSED) ----
 const age65=has('MAGE','65')||has('MAGE','80'), wl=has('B6','yes')||has('B2B','bari')||has('E6','wls');
 const goal=typeof sel.E1==='string'?sel.E1:null;
 // creatine, vitamin D and impact loading were approved for the library on Nov 18; opt.gatedOut switches them off again for comparison
 if(opt.gatedOut)ORDER.filter(k=>RULES[k].gated).forEach(k=>sup(k,'soft','Switched off for comparison'));
 if(sel.MAGE&&!has('MAGE','adult'))sup('LIF-14','exc','Offered only at 18–49');
 if(!age65)sup('NUT-12','na','Offered at 65+ only');
 const inherit=(to,from)=>{const a=L[to],b=L[from];a.srcs=a.srcs.concat(b.srcs);if(b.C>a.C)a.C=b.C;if(b.G>a.G)a.G=b.G;if(b.gap>a.gap){a.gap=b.gap;a.gs=b.gs;}a.fit=Math.max(a.fit,b.fit);};
 // PRO-2 only in a weight-loss treatment context; then it replaces PRO-1
 if(!wl)sup('PRO-2','na','Only with weight-loss medication or surgery');
 else if(!L['PRO-2'].sup||L['PRO-2'].sup.type==='na'){inherit('PRO-2','PRO-1');sup('PRO-1','replaced','PRO-2 replaces PRO-1 during weight-loss treatment');}
 // RT-2 at 65+ or with an aging goal; then it replaces RT-1
 if(!(age65||goal==='aging'))sup('RT-2','na','Offered at 65+ or with an aging goal');
 else if(!L['RT-2'].sup){inherit('RT-2','RT-1');sup('RT-1','replaced','RT-2 replaces RT-1 at 65+ or with an aging goal');}
 // already training: the progression step carries the reasons forward
 if(has('S1','2')||has('FUS','sustained')){inherit('RT-3','RT-1');inherit('RT-3','RT-2');L['RT-3'].gap=Math.max(L['RT-3'].gap,1);if(!L['RT-3'].gs)L['RT-3'].gs=has('FUS','sustained')?'FUS:sustained':'S1:2';}
 // a rested action hands its reasons to the alternative route with the same purpose (PROPOSED)
 if(has('FUS','stopped2')){inherit('LIF-10','RT-1');inherit('LIF-10','RT-2');L['LIF-10'].gs='FUS:stopped2';}
 if(has('FUM','stopped2')){inherit('LIF-2','ACT-1');L['LIF-2'].gs='FUM:stopped2';}
 if(has('FUF','stopped2')){inherit('NUT-3','PRO-1');L['NUT-3'].gs='FUF:stopped2';}
 // low ALMI at 65+ is the existing Level 2 combination, so it scores as a clinical priority
 if(has('MLEAN','lo')&&age65)['RT-2','RT-3','PRO-1','PRO-2','NUT-12'].forEach(k=>{if(L[k].C>=2&&L[k].srcs.some(x=>x.src==='MLEAN:lo')){L[k].C=3;L[k].srcs.push({src:'MLEAN:lo',pts:3});}});
 // behavior-specific actions need a recorded signal that the behavior is present (PROPOSED)
 const signal={'NUT-10':has('W1','heavy')||has('P6','alcohol')||has('W1','alcohol'),'NUT-5':has('P6','drinks')||has('W1','drinks'),'LIF-7':has('W1','caffeine'),'LIF-13':has('W1','tobacco'),'LIF-12':goal==='perf'||has('W1','sweat')};
 Object.keys(signal).forEach(k=>{if(!signal[k])sup(k,'na','Offered only when the patient has told us this applies');});
 // the finding named in the "why" sentence: strongest link, then the one closest to the patient's goal
 const FOCUS={muscle:['MLEAN','MAGE'],recomp:['MLEAN','MFAT'],aging:['MLEAN','MAGE'],perf:['MLEAN'],bone:['B4D1','MLEAN','MAGE'],fatloss:['MFAT','MVAT'],visceral:['MVAT','MFAT'],baseline:[]};
 const focus=['MDELTA','B6','B2B','E6','W1'].concat(FOCUS[goal]||[]);const fidx=s=>{const i=focus.indexOf(s.split(':')[0]);return i<0?99:i;};
 ORDER.forEach(k=>{const a=L[k];const top=a.srcs.filter(x=>x.pts===a.C).sort((x,y)=>fidx(x.src)-fidx(y.src));a.Cs=top.length?top[0].src:null;});
 // ---- escalation (unchanged combinations + two longitudinal triggers) ----
 picked.forEach(p=>p.fx.forEach(f=>{if(f.t!=='esc')return;const src=p.q+':'+p.o;
  if(src==='MFAT:lo'){if(goal==='perf')addEsc(1,f.note);return;}
  if(src==='MAGE:65'||src==='MAGE:80'){if(has('MLEAN','lo'))addEsc(2,'Lower limb lean mass at 65+');return;}
  if(src==='MLEAN:lo'){if(age65||has('E5','yes'))addEsc(2,'Lower limb lean mass with age 65+ or a fall, weakness or weight loss');return;}
  if(src==='MDELTA:leanfell'){if(f.to==='L1'&&has('B6','yes'))addEsc(1,f.note);if(f.to==='L2'&&has('E5','yes'))addEsc(2,f.note);return;}
  addEsc(+f.to.slice(1),f.note);}));
 const sustained=has('FUS','sustained')||has('FUM','sustained')||has('FUF','sustained');
 if(sustained&&(has('MDELTA','leanfell')||has('MDELTA','fatrose')))addEsc(2,'PROPOSED: sustained effort with a meaningful change in the wrong direction');
 const nSust=['FUS','FUM','FUF'].filter(q=>has(q,'sustained')).length;
 if(nSust>=2&&has('MDELTA','noise'))addEsc(1,'PROPOSED: two or more habits sustained without a meaningful change');
 const level=esc[3]?3:esc[2]?2:esc[1]?1:0, urgent=!!esc[3];
 // ---- three-lens score ----
 const all={};ORDER.forEach(k=>{const a=L[k],r=RULES[k];if(r.dom==='Referral'||r.dom==='Maintain')return;
  const O=clamp(a.gap+clamp(a.fit,-1,1),0,3),n=(a.C>0)+(a.G>0)+(O>0),bonus=n===3?2:n===2?1:0;
  all[k]={k,C:a.C,G:a.G,O,bonus,pri:a.C+a.G+O+bonus,sup:a.sup,Cs:a.Cs,gs:a.gs,cand:!a.sup&&(n>=2||a.C===3||a.G===3||O===3)};});
 const one=has('P9','one');
 const cmp=(x,y)=>y.pri-x.pri||(one?RULES[x.k].burden-RULES[y.k].burden:0)||y.G-x.G||y.C-x.C||y.O-x.O||RULES[y.k].ev-RULES[x.k].ev||RULES[x.k].burden-RULES[y.k].burden||ORDER.indexOf(x.k)-ORDER.indexOf(y.k);
 const cands=Object.values(all).filter(a=>a.cand).sort(cmp);
 let cap=one?1:has('P9','few')?2:3;if(has('P2','lt1'))cap=Math.min(cap,2);
 const picks=[],doms={};const take=c=>{picks.push(c);doms[RULES[c.k].dom]=1;};
 if(!stop&&!urgent&&cands.length){
  const needGoal=goal&&goal!=='baseline'&&cands.some(c=>c.G>0);
  take(needGoal?cands.find(c=>c.G>0):cands[0]);
  if(cap>=2){const pr=cands.find(c=>c.C===3&&!picks.includes(c)&&!doms[RULES[c.k].dom]);if(pr)take(pr);}
  for(const c of cands){if(picks.length>=cap)break;if(picks.includes(c)||doms[RULES[c.k].dom])continue;take(c);}
  picks.sort(cmp);
 }
 const rest=cands.filter(c=>!picks.includes(c));
 // Dec 4 (David): the vitamin D level check goes on every plan unless it is held. It is a start-here action only when it earns that by score.
 const vd=all['NUT-16'];if(vd&&!vd.sup&&!vd.cand&&picks.length)rest.push(vd);
 const notable=Object.values(all).filter(a=>a.C===3&&!picks.includes(a)&&(!a.sup||a.sup.type==='soft'));
 const nextUp=rest.slice(0,3);
 // Nov 18: every action that fits goes on the plan. The first ones (picks) are marked "Start here"; the rest follow in rank order.
 const plan=picks.concat(rest);picks.forEach(p=>{p.start=true;});rest.forEach(p=>{p.start=false;});
 if(notable.some(n=>n.sup&&n.sup.type==='soft'&&/Rested/.test(n.sup.note)))addEsc(1,'PROPOSED: a clinical priority has not stuck after two tries; physician consult offered');
 const lvl=esc[3]?3:esc[2]?2:esc[1]?1:0;
 // ---- variants and the "why" sentence ----
 const fuOf=k=>({Strength:'FUS',Movement:'FUM',Protein:'FUF',Food:'FUF'})[RULES[k].dom];
 const variantsOf=k=>{const v=[],d=RULES[k].dom,fu=fuOf(k);
  if(k==='RT-3'||(k==='LIF-3'&&has('FUM','sustained')))v.push('Dose: progress');
  else if(one||has('P2','lt1')||has('P8','time')||(fu&&(has(fu,'partial')||has(fu,'stopped1'))))v.push('Dose: starter');else v.push('Dose: standard');
  if(d==='Strength'){v.push('Setting: '+(has('P3','class')?'class':has('P1','gym')?'gym':has('P1','home')?'home bands or weights':has('P1','none')?'bodyweight':'gym or home'));
   if(has('B4D1','yes'))v.push('Spine-sparing form');if(has('P4','balance'))v.push('Chair-based');}
  if(d==='Movement'&&(k==='ACT-1'||k==='LIF-3'||k==='LIF-1')){if(has('P4','joint')||has('P8','pain'))v.push('Low-impact: '+(has('P1','pool')?'pool':'cycling or elliptical'));else if(k==='LIF-3')v.push('Mode: '+(has('P3','run')?'running intervals':has('P3','cycle')?'cycling or swimming intervals':has('P3','sport')?'sport or intervals':'brisk hills or intervals'));else if(has('P3','cycle')&&!has('P3','walk'))v.push('Mode: cycling or swimming');else v.push('Mode: walking');}
  if((d==='Protein'||d==='Food')&&sel.P5&&sel.P5!=='none')v.push('Food examples: '+({veg:'vegetarian',vegan:'vegan',dairyfree:'dairy-free',gf:'gluten-free',kosher:'kosher or halal'})[sel.P5]);
  if(fu&&has(fu,'stopped1'))v.push('Alternative format');
  return v;};
 const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);
 const whyOf=a=>{const parts=[];if(a.Cs&&FIND_CLAUSE[a.Cs])parts.push(FIND_CLAUSE[a.Cs]);
  if(a.G>0&&goal&&GOALS[goal].map[a.k]||a.G>0&&goal&&SUPPORT[a.k])parts.push(GOALS[goal].clause);
  else if(a.G>0){const g2=[].concat(sel.E1B||[]).find(g=>GOALS[g]&&((Object.assign({},SUPPORT,GOALS[g].map)[a.k]||0)-1)>0);if(g2)parts.push(GOALS[g2].clause.replace('your main goal is','you also want'));}
  if(a.gs&&HABIT_CLAUSE[a.gs])parts.push(HABIT_CLAUSE[a.gs]);
  if(!parts.length&&a.k==='NUT-16')parts.push('we suggest this for most adults, especially in the Northeast');
 return parts.map(p=>cap1(p)+'.').join(' ');};
 plan.forEach(p=>{p.why=whyOf(p);p.variants=variantsOf(p.k);});
 // Dec 4 (David): protein amount sized to the patient. 1.2 g per kg of scan-day weight, rounded to the nearest whole 25 g serving, at most 6. The goal prints in grams with the 1.2 g per kg basis and the serving count (David, Dec 4 3:07 pm: he wants the per-kilogram figure shown).
 const protein=proteinFor(sel.WT);
 // Dec 17 (David): one strength program prints. When it is the progression step and the patient is 65+ or has an aging goal, the balance block is added to it.
 plan.forEach(p=>{p.balance=(p.k==='RT-3'&&(age65||goal==='aging'))?'Add the balance block at the end of each session. It is on your program page.':'';});
 plan.forEach(p=>{p.amount='';
  if((p.k==='NUT-12'||p.k==='PRO-2'||(p.k==='PRO-1'&&!plan.some(q=>q.k==='NUT-12')))&&protein)p.amount=proteinText(protein);
});
 // Dec 4 (David): every patient result carries the protein amount. A standalone line prints when no plan action already carries it, unless protein is held (kidney disease, clinician limit, or preferred not to say).
 const proteinHeld=has('B2B','ckd')||has('E6','kidney')||has('E6','decl')||has('E3','protein')||has('E3','decl');
 const proteinLine=(!stop&&!urgent&&protein&&!proteinHeld&&!plan.some(p=>p.amount))?proteinText(protein):'';
 const suppressed={};ORDER.forEach(k=>{const s=L[k].sup;if(s&&s.type!=='na')suppressed[k]=s;});
 let handout='OUT-A';if(stop||urgent)handout='OUT-NONE';else if(lvl>=1)handout='OUT-B';else if(!picks.length)handout='OUT-C';
 const email=has('A5','decl')?'PRINT':handout==='OUT-NONE'?null:lvl>=1?'EMAIL-2':'EMAIL-1';
 const findings=[];const fd=(q,o,t)=>{if(has(q,o))findings.push(t);};
 fd('MFAT','hi','Body fat % higher than most in the age/sex reference (a comparison, not a diagnosis)');fd('MFAT','typ','Body fat % in a typical range');fd('MFAT','lo','Body fat % lower than most');fd('MFAT','edge','Body fat % near the edge; uncertainty acknowledged');fd('MFAT','noref','No validated reference; absolute values only');
 fd('MLEAN','lo','Limb lean mass lower than most (not a muscle diagnosis by itself)');fd('MLEAN','typ','Limb lean mass in a typical range');
 fd('MVAT','hi','Visceral fat estimate in the higher band');fd('MVAT','in','Visceral fat estimate typical');fd('MVAT','out','Visceral fat not shown: outside the device label');
 fd('MDELTA','fav','Results moved in the right direction since the last scan');fd('MDELTA','leanfell','Lean mass has gone down since the last scan');fd('MDELTA','fatrose','Fat mass has gone up since the last scan');fd('MDELTA','noise','Results are about where they were at the last scan');
 const ack=[];if(has('MDELTA','fav'))ack.push('Your results have moved in the right direction since your last scan.');
 if(has('FUS','sustained'))ack.push('You kept up your strength training.');if(has('FUM','sustained'))ack.push('You kept up your movement habit.');if(has('FUF','sustained'))ack.push('You kept up your protein habit.');
 // ---- what happens next (PROPOSED). Rule-based; the technician chooses nothing ----
 const gapsN=[has('S1','0'),has('S2','sit'),has('S3','rare'),has('S4','lt6')].filter(Boolean).length;
 const offTyp=[has('MFAT','hi'),has('MFAT','lo'),has('MLEAN','lo'),has('MVAT','hi')].filter(Boolean).length;
 const lapsed2=['FUS','FUM','FUF'].some(q=>has(q,'stopped2'));
 const needsMD=(Array.isArray(sel.E3)&&sel.E3.some(x=>['exercise','protein','diet'].includes(x)))||has('E6','kidney')||has('E6','diabetes')||has('E6','heart')||has('B2B','ckd')||(age65&&(goal==='fatloss'||goal==='visceral'));
 const progWhy=[],visitWhy=[];
 if(lapsed2)progWhy.push('An action has not stuck after two tries. Scheduled coaching makes it easier to keep going.');
 if((has('P8','motivation')||has('P8','knowhow'))&&gapsN>=2&&!one)progWhy.push('You told us '+(has('P8','motivation')&&has('P8','knowhow')?'staying consistent and knowing what to do are the hard parts':has('P8','motivation')?'staying consistent is the hard part':'knowing what to do is the hard part')+', and there are several habits to build.');
 if(wl&&has('S1','0'))progWhy.push('You are on a weight-loss treatment and not strength training yet. Guided training can help you protect muscle while you lose.');
 if(has('MFAT','hi')&&has('MLEAN','lo')&&has('P9','full'))progWhy.push('You have two things to work on at once and asked for a full plan.');
 if(esc[1])visitWhy.push('One of your results or answers is worth a physician’s read.');
 if(needsMD)visitWhy.push('Part of your plan needs a physician’s judgment before we can advise on it.');
 if(has('MDELTA','leanfell')||has('MDELTA','fatrose'))visitWhy.push('A result has moved in the wrong direction since your last scan.');
 if(offTyp>=2)visitWhy.push('More than one of your results is outside the typical range.');
 const allTyp=has('MFAT','typ')&&has('MLEAN','typ')&&!has('MVAT','hi');
 const months=(wl||has('MDELTA','leanfell'))?'3':allTyp?'12':age65?'6 to 12':goal==='visceral'?'6':'4 to 6';
 const rec=(stop||urgent)?null:lvl>=2?'NEXT-MED':progWhy.length?'NEXT-PROG':visitWhy.length?'NEXT-VISIT':'NEXT-SCAN';
 const next={rec,months,progWhy,visitWhy};

 // ---- Dec 4 (David): lines that say why something was left off, or send the patient to their clinician ----
 const lines=[],inPlan=k=>plan.some(p=>p.k===k),anyIn=ks=>ks.some(inPlan),wanted=k=>L[k]&&(L[k].C>0||L[k].G>0||L[k].gap>0);
 const ckd=has('B2B','ckd')||has('E6','kidney');
 if(!stop&&!urgent){
  if(has('E5','yes'))lines.push('You told us that in the past 6 months you lost weight without trying, had a fall, or noticed new weakness. Each of these can have a cause that a physician should check first, so we have left movement, exercise and changes to how you eat off your plan. Please talk with your primary care physician or specialist first, and hold off on all three until you have been cleared.');
  if(has('E3','decl'))lines.push('Because you preferred not to say whether a clinician has asked you to limit anything, we could not suggest exercise or protein changes. Your primary care physician or specialist can tell you what is right for you.');
  if(has('E6','decl'))lines.push('Because you preferred not to say whether any of those health conditions apply to you, we could not suggest exercise or protein changes. Your primary care physician or specialist can tell you what is right for you.');
  if(ckd)lines.push('You told us you have kidney disease. Loading up on protein may not help and can be harmful with kidney disease, so please talk with your primary care physician or kidney doctor about how much protein is right for you.');
  if(has('E3','protein'))lines.push('You told us a clinician has asked you to limit protein. Protein is still important, so please ask your primary care physician or kidney doctor how much is right for you.');
  if(ckd&&wanted('NUT-15'))lines.push('Because of kidney disease, we have left the calcium target off your plan. Your primary care physician or kidney doctor can tell you how much is right for you.');
  if(has('E6','diabetes')){
   if(anyIn(EX_ALL))lines.push('Because you take insulin or pills for diabetes, being more active can lower your blood sugar. Please ask the clinician who manages your diabetes how to stay safe as you add activity.');
   if(anyIn(['NUT-5','NUT-6','NUT-10','NUT-13']))lines.push('Because you take insulin or pills for diabetes, please check with the clinician who manages your diabetes before you change how much carbohydrate or alcohol you have.');}
  if(has('S1','0')&&has('S2','sit')&&(has('E6','heart')||ckd||has('E6','diabetes')))lines.push('Movement is good for almost everyone, even a gentle walk when you feel steady and up for it. If you would like to do more, please talk with your primary care physician or specialist about any limits first.');
  if(has('P4','balance')){
   if(anyIn(['LIF-4','RT-2'])||plan.some(p=>p.balance))lines.push('Because balance or getting around is difficult for you, please see a physical therapist before you start balance practice, so it can be set up safely for you.');
   if(inPlan('LIF-5'))lines.push('Take the stairs only if you feel steady, are not dizzy and have no concerns about falling.');}
  if(has('W1','heavy')&&inPlan('NUT-10'))lines.push('At three or more drinks most days, stopping suddenly can cause withdrawal. Please talk with your physician before you cut back, and reduce gradually with their guidance. Not drinking at all is the healthiest goal to work toward.');
  if(has('MAGE','65')&&inPlan('LIF-3'))lines.push('Please confirm with your physician before you start the hard efforts in your vigorous minutes.');
 }
 return {protein,proteinLine,proteinShow:!!(!stop&&!urgent&&protein&&!proteinHeld),next,stop,urgent,level:lvl,esc,refs:Object.keys(refs).filter(k=>RULES[k]&&!(k==='REF-PT'&&!plan.some(p=>EX_ALL.indexOf(p.k)>=0||p.k==='ACT-2'))),plan:(stop||urgent)?[]:plan,picks,nextUp,notable,suppressed,all,cap,handout,email,findings,ack,goal,info,lines};
}

const BASE={W1:['none'],C1:'na',GATE:'ok',B6:'no',B4D1:'no',B2B:'none',C3:'no',A5:'given',E2:'none',E3:['none'],E4:'no',E5:'no',E6:['none'],P4:'none',MACUTE:'no',MDELTA:'none'};
const SCANX={MAGE:'50',MBMI:'over',MFAT:'hi',MLEAN:'lo',MVAT:'hi'};
const mk=(...o)=>Object.assign({},BASE,...o);
const PRESETS={
 A:{label:'A · wants strength',sel:mk(SCANX,{E1:'muscle',S1:'1',S2:'some',S3:'some',S4:'7',P1:['gym'],P2:'3to4',P3:['strength'],P5:'none',P6:['none'],P7:'food',P8:['none'],P9:'few'})},
 B:{label:'B · belly fat, trains already, food is the struggle',sel:mk(SCANX,{E1:'visceral',S1:'2',S2:'active',S3:'most',S4:'6to7',P1:['gym'],P2:'3to4',P3:['run','strength'],P5:'none',P6:['snacks'],P7:'food',P8:['none'],P9:'few'})},
 C:{label:'C · independence as I age',sel:mk(SCANX,{E1:'aging',S1:'0',S2:'some',S3:'rare',S4:'7',P1:['home'],P2:'1to2',P3:['walk','mindbody'],P5:'none',P6:['protein'],P7:'food',P8:['knowhow'],P9:'full'})},
 D:{label:'D · overwhelmed, one small change',sel:mk(SCANX,{E1:'fatloss',S1:'0',S2:'sit',S3:'some',S4:'lt6',P1:['none'],P2:'lt1',P3:['none'],P5:'none',P6:['drinks'],P7:'food',P8:['time'],P9:'one'})},
 E:{label:'E · trains hard, short on protein',sel:mk(SCANX,{E1:'recomp',S1:'2',S2:'active',S3:'rare',S4:'7',P1:['gym'],P2:'5',P3:['strength','class'],P5:'veg',P6:['protein'],P7:'food',P8:['none'],P9:'full'})},
 F:{label:'F · typical scan, great habits, optimizing',sel:mk({MAGE:'adult',MBMI:'normal',MFAT:'typ',MLEAN:'typ',MVAT:'in',E1:'perf',S1:'2',S2:'active',S3:'most',S4:'7',P1:['gym'],P2:'5',P3:['run','strength','sport'],P5:'none',P6:['none'],P7:'open',P8:['none'],P9:'full'})},
 GLP:{label:'GLP-1 · same scan, on medication',sel:mk(SCANX,{B6:'yes',E1:'fatloss',S1:'0',S2:'some',S3:'some',S4:'7',P1:['home'],P2:'1to2',P3:['walk'],P5:'none',P6:['portions'],P7:'food',P8:['motivation'],P9:'full'})},
 R1:{label:'A returns · kept it up, improved',sel:mk(SCANX,{MLEAN:'lo',E2:'here',MDELTA:'fav',FUS:'sustained',FUM:'na',FUF:'partial',E1:'muscle',S1:'2',S2:'some',S3:'some',S4:'7',P1:['gym'],P2:'3to4',P3:['strength'],P5:'none',P6:['none'],P7:'food',P8:['none'],P9:'few'})},
 R2:{label:'C returns · protein stuck, strength did not',sel:mk(SCANX,{E2:'here',MDELTA:'noise',FUS:'stopped2',FUM:'partial',FUF:'sustained',E1:'aging',S1:'0',S2:'some',S3:'most',S4:'7',P1:['home'],P2:'1to2',P3:['walk','mindbody'],P5:'none',P6:['none'],P7:'food',P8:['knowhow'],P9:'full'})},
};
if(typeof module!=='undefined')module.exports={RULES,ORDER,COLS,GOALS,evaluate,PRESETS,BASE,SCANX,mk};
/* Wayne DEXA results tool: shared prototype logic for the screen-option artboards.
   Sits on top of the tested rules engine (core.js). Sample data only; nothing is saved or sent. */
(function(){
var X={RULES:RULES,COLS:COLS,GOALS:GOALS,evaluate:evaluate,PRESETS:PRESETS};
var C={on:'var(--accent, #1F5FBF)',onFg:'var(--on-accent, #FFFFFF)',off:'var(--panel, #FFFFFF)',offFg:'var(--ink, #16181D)',line:'var(--line-strong, #C5CAD3)'};
var QTEXT={E1:'What do you most want from today?',E1B:'Any other goals? (tap any)',E2:'Have you had a DEXA scan before?',
 E3:'Has a clinician asked you to limit any of these? (tap any)',E4:'Have you ever been treated for an eating disorder, or do you have concerns about your relationship with food?',
 E5:'In the past 6 months, have you lost weight without trying, had a fall, or noticed new weakness?',E6:'Do any of these apply to you? (tap any)',
 S1:'How many days a week do you strength train?',S2:'What is a typical day like?',S3:'Do you have a solid protein food at breakfast, lunch and dinner?',
 W1:'Which of these are part of your usual week? (tap any)',S4:'How many hours do you usually sleep?',
 P1:'Where can you exercise? (tap any)',P2:'How much time can you give exercise most weeks?',P3:'What movement do you enjoy, or would you try? (tap any)',
 P4:'Does anything physical limit your exercise?',P5:'How do you eat?',P6:'What are your eating challenges? (tap any)',
 P7:'Food only, or open to supplements?',P8:'What gets in the way? (tap any)',P9:'How much do you want to take on?'};
var BOOK=[
 {id:'C1',text:'Pregnancy answer on the booking form',opts:[['no','No'],['yes','Yes'],['notsure','Not sure'],['na','Not asked']]},
 {id:'B6',text:'Weight-loss medication listed',opts:[['no','No'],['yes','Yes']]},
 {id:'B4D1',text:'Known low bone density or a fragility fracture',opts:[['no','No'],['yes','Yes']]},
 {id:'B2B',text:'Kidney disease or weight-loss surgery listed',opts:[['none','Neither'],['ckd','Kidney disease'],['bari','Weight-loss surgery']]},
 {id:'C3',text:'Metal in the hip or spine',opts:[['no','No'],['yes','Yes']]},
 {id:'A5',text:'Plan by email',opts:[['given','Yes, email it'],['decl','Print only']]}];
var TITLE={'RT-1':'Strength training, two days a week','RT-2':'Strength with balance, twice a week','RT-3':'Progress your strength training','PRO-1':'Protein at each meal','PRO-2':'Protein during weight loss',
 'ACT-1':'Walking toward 150 minutes a week','ACT-2':'Sit less','NUT-1':'Food quality swaps','NUT-2':'Slow, steady fat loss','SLP-1':'Sleep seven hours or more','MON-2':'Track one habit for four weeks',
 'NUT-3':'Protein earlier in the day','NUT-4':'More fiber','NUT-5':'Fewer sweetened drinks','NUT-6':'The plate method','NUT-7':'Fewer ultra-processed foods','NUT-8':'More vegetables and fruit',
 'NUT-9':'Mediterranean-style eating','NUT-10':'Less alcohol','NUT-12':'Protein after 65','NUT-13':'Slower eating','NUT-14':'Creatine','NUT-15':'Calcium from food','NUT-16':'Vitamin D check','NUT-17':'Less sodium',
 'LIF-1':'Daily steps','LIF-2':'Walk after meals','LIF-3':'Vigorous minutes','LIF-4':'Balance practice','LIF-5':'Stand and stair breaks','LIF-6':'Sleep wind-down','LIF-7':'Caffeine cutoff',
 'LIF-8':'Morning light','LIF-9':'Five-minute stress reset','LIF-10':'A class, partner or trainer','LIF-11':'Attach it to a habit you already have','LIF-12':'Hydration','LIF-13':'Quitting tobacco','LIF-14':'Impact loading'};
var FIRST={'RT-1':'This week, pick two days that are not back to back and do one set of 10 to 12 of each of the six movements.',
 'RT-2':'This week, pick two days that are not back to back and do one set of 10 of each movement, then the balance block.',
 'RT-3':'This week, write down the weight and reps for three of your main lifts each session.',
 'PRO-1':'This week, add one protein food to the meal that has the least, which for most people is breakfast.',
 'PRO-2':'This week, eat the protein on your plate first at your lowest-protein meal.',
 'ACT-1':'This week, find your row on the walking page and start there.',
 'ACT-2':'This week, set a phone timer for every hour of your workday and walk for two or three minutes.',
 'NUT-5':'This week, swap one sweetened drink a day for water, sparkling water or unsweetened tea or coffee.',
 'NUT-7':'This week, replace one packaged snack a day with a whole food.',
 'NUT-6':'This week, use the plate method at dinner: half vegetables, a quarter protein, a quarter starch.',
 'NUT-10':'This week, make two weekdays alcohol-free.',
 'NUT-14':'Take 3 to 5 grams a day alongside your training. Please confirm it suits you with your physician.',
 'NUT-16':'Ask about a vitamin D level at your next physician visit.',
 'LIF-1':'This week, find your daily step average. Next week, add 1,000.',
 'LIF-2':'This week, walk for 10 to 15 minutes after dinner on three days.',
 'LIF-3':'This week, do one session of four hard two-minute efforts with two minutes easy between each.',
 'LIF-4':'This week, stand on each leg for one minute a day beside a counter.',
 'LIF-10':'This week, book one class or one session with a trainer.',
 'LIF-13':'This week, call the quitline or ask your physician about medication that makes quitting easier.',
 'LIF-14':'This week, do 10 two-foot jumps on three days, landing softly with your knees bent.',
 'SLP-1':'This week, set a fixed wake time and keep it every day.',
 'NUT-1':'Make one swap a day from the swap list.','NUT-2':'Start with step 1: replace sweetened drinks with water, sparkling water or unsweetened tea or coffee.',
 'NUT-3':'Add one protein food to the breakfast you already eat.','NUT-4':'Make one high-fiber swap a day, such as oats for cereal or beans in a salad.',
 'NUT-8':'Add one serving of vegetables or fruit to lunch.','NUT-9':'Make olive oil your main cooking fat, and have fish twice a week.',
 'NUT-12':'Have a full palm-sized protein serving at breakfast.','NUT-13':'Have one unhurried meal a day, at a table, with the screen away.',
 'NUT-15':'Add one calcium-rich food at breakfast.','NUT-17':'Read the labels on three foods you buy often, and switch one to a lower-sodium brand.',
 'LIF-5':'Always take the stairs, and stand for every call.','LIF-7':'Have your last caffeine by 2 pm.',
 'LIF-11':'Attach your first action to something you already do every day, such as right after your morning coffee.','MON-2':'Pick one habit and tick it off each day for four weeks.'};
var AREA={'Strength':'Strength','Protein':'Protein','Movement':'Movement','Food':'Food','Recovery':'Sleep and recovery','Support':'Making it stick','Supplement':'Supplements and vitamin D','Balance & impact':'Balance and impact','Tobacco':'Tobacco'};
var P10={m:[7.9,7.7,7.3,7.4,7.4,7.1],f:[5.8,5.7,5.7,5.5,5.6,5.3]};
var FATBAND={f:[[22.1,43.2],[21.4,50.7],[24.5,51.0],[30.3,51.8],[32.5,52.2],[30.5,50.1]],m:[[11.0,31.8],[11.2,39.9],[15.8,41.0],[20.0,40.8],[21.0,40.7],[23.0,39.6]]};
var VATLMS={ages:[18,20,25,30,35,40,45,50,55,60,65,70,75,80,81],
 m:[[.352,164.402,1.163],[.362,215.556,1.099],[.385,348.315,.955],[.408,504.977,.844],[.431,682.589,.773],[.455,879.984,.716],[.478,1088.381,.661],[.501,1294.367,.614],[.525,1485.814,.580],[.548,1652.621,.542],[.571,1796.054,.502],[.594,1920.537,.468],[.618,2035.508,.453],[.641,2152.572,.454],[.646,2176.451,.455]],
 f:[[.242,137.633,1.090],[.248,146.029,1.081],[.261,167.825,1.057],[.274,203.256,1.032],[.287,255.221,1.002],[.300,322.79,.959],[.313,407.497,.895],[.327,512.956,.821],[.340,644.199,.751],[.353,778.692,.693],[.366,895.594,.647],[.379,984.534,.607],[.392,1057.257,.577],[.406,1123.21,.553],[.408,1135.92,.548]]};
function lmsAt(tab,age){var A=VATLMS.ages,i=0;if(age<=A[0])return tab[0];if(age>=A[A.length-1])return tab[A.length-1];while(A[i+1]<age)i++;var t=(age-A[i])/(A[i+1]-A[i]),a=tab[i],b=tab[i+1];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
function lmsVal(p,z){return p[1]*Math.pow(1+p[0]*p[2]*z,1/p[0]);}
function lmsZ(p,y){return (Math.pow(y/p[1],p[0])-1)/(p[0]*p[2]);}
function cdf(z){var t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),q=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-q:q;}
var STEPS=['Booking form','Goals and safety','Habits','Preferences','Results','Your plan','What happens next','Take it home'];
var BASESEL={C1:'na',GATE:'ok',B6:'no',B4D1:'no',B2B:'none',C3:'no',A5:'given',E2:'none',MACUTE:'no',MDELTA:'none'};
var LIVESEL={GATE:'ok',MACUTE:'no',MDELTA:'none'},BOOKNO={C1:'no',B6:'no',B4D1:'no',B2B:'none',C3:'no'};
function num(v){var n=parseFloat(v);return isNaN(n)?null:n;}
function has(sel,q,o){var v=sel[q];return Array.isArray(v)?v.indexOf(o)>=0:v===o;}
function col(key){for(var i=0;i<X.COLS.length;i++)if(X.COLS[i].key===key)return X.COLS[i];return {nodes:[]};}
function labels(st){
 var L={fat:null,lean:null},age=num(st.age),pct=num(st.pct),almi=num(st.almi);
 if(num(st.fat)!==null)L.fat=pct===null?'noref':pct>=94?'hi':pct>=85?'up':pct<=6?'lo':pct<=15?'low':'typ';
 if(almi!==null&&age!==null){var d=Math.min(5,Math.max(0,Math.floor(age/10)-2)),c=P10[st.sex==='m'?'m':'f'][d];L.lean=almi<c*0.958?'lo':almi<=c*1.042?'low':'typ';}
 return L;}
function vatHi(st){if(!vatChartOn(st))return false;var p=lmsAt(VATLMS[st.sex==='m'?'m':'f'],num(st.age));return lmsZ(p,Math.max(num(st.vat),1))>=1.2816;}
function derive(st,lineOn){
 var s={},k;for(k in st.sel)s[k]=st.sel[k];
 var age=num(st.age),bmi=num(st.bmi),vat=num(st.vat),L=labels(st);
 if(age!==null){s.GATE=age<18?'minor':(s.GATE||'ok');s.MAGE=age>=80?'80':age>=65?'65':age>=50?'50':'adult';}
 if(bmi!==null)s.MBMI=bmi<18.5?'under':bmi<25?'normal':'over';
 if(L.fat)s.MFAT=L.fat==='up'||L.fat==='low'?'edge':L.fat;
 if(L.lean)s.MLEAN=L.lean==='lo'?'lo':'typ';
 var w0=num(st.weight);if(w0!==null)s.WT=w0;s.MVAT=vat===null?'out':(lineOn&&vatHi(st))?'hi':'in';
 ['E3','E6','W1'].forEach(function(q){if(!s[q]||!s[q].length)s[q]=['none'];});
 if(!s.E4)s.E4='no';if(!s.E5)s.E5='no';if(!s.P4)s.P4='none';
 return s;}
function ready(st,s){return !!(s.E1&&s.MAGE&&s.MBMI&&s.MFAT&&s.MLEAN&&num(st.weight)!==null);}
var TAG={hi:'Higher than most',up:'Upper end of typical',typ:'Typical',low:'Lower end of typical',lo:'Lower than most',noref:'No comparison group'};
function pctLine(p,who){return p>=50?'Higher than '+p+' of 100 '+who+' your age.':'Lower than '+(100-p)+' of 100 '+who+' your age.';}
function cardsOf(st){
 var who=st.sex==='m'?'men':'women',L=labels(st),out=[],FT={hi:'That is higher than most '+who+' your age. This is a comparison, not a diagnosis.',up:'That is at the upper end of the typical range for '+who+' your age.',typ:'That is in the typical range for '+who+' your age.',low:'That is at the lower end of the typical range for '+who+' your age.',lo:'That is lower than most '+who+' your age. Low by itself isn\'t a problem. What matters is eating enough to fuel your training.',noref:'We don\'t have a comparison group that fits you well, so we\'ll look at your own numbers and how they change over time.'};
 var LT={lo:'That is lower than most '+who+' your age. By itself this isn\'t a muscle diagnosis. Strength and walking tests tell us more.',low:'That is at the lower end of the typical range for '+who+' your age.',typ:'That is in the typical range for '+who+' your age.'};
 if(L.fat){var p=num(st.pct);out.push({key:'fat',lab:L.fat,label:'Body fat',value:st.fat+'%',tag:TAG[L.fat],text:'Your body fat is '+st.fat+'%. '+FT[L.fat],hasBar:p!==null,noBar:p===null,left:(p===null?50:Math.max(1,Math.min(99,p)))+'%',pctLine:p===null?'':pctLine(p,who)});}
 if(L.lean){var q=num(st.almiPct);out.push({key:'lean',lab:L.lean,label:'Limb lean mass, for your height',value:st.almi,tag:TAG[L.lean],text:'Your limb lean mass compared with your height is '+st.almi+'. '+LT[L.lean],hasBar:q!==null,noBar:q===null,left:(q===null?50:Math.max(1,Math.min(99,q)))+'%',pctLine:q===null?'The report did not print a percentile for this, so it is compared with the cutoff for your age and sex.':pctLine(q,who)});}
 return out;}
var SIG={good:{word:'Within reference range',tone:'var(--good)',bg:'var(--good-bg)',on:'var(--good-on)'},watch:{word:'Near the limit',tone:'var(--watch)',bg:'var(--watch-bg)',on:'var(--watch-on)'},focus:{word:'Outside reference range',tone:'var(--focus)',bg:'var(--focus-bg)',on:'var(--focus-on)'},none:{word:'Tracked from today',tone:'var(--muted)',bg:'var(--panel)',on:'var(--panel)'}};
function statusOf(key,lab){if(lab==='noref'||!lab)return 'none';if(key==='fat')return lab==='hi'?'focus':(lab==='up'||lab==='lo')?'watch':'good';if(key==='lean')return lab==='lo'?'focus':lab==='low'?'watch':'good';if(key==='vat')return lab==='hi'?'focus':'none';return 'none';}
function dress(c,impact){var k=statusOf(c.key,c.lab),S=SIG[k],sig=impact&&k!=='none';
 c.impact=!!impact;c.status=S.word;c.tone=S.tone;c.toneOn=S.on;c.isGood=k==='good';c.isWatch=k==='watch';c.isFocus=k==='focus';c.isNone=k==='none';
 c.cardBg=impact?S.bg:'var(--panel)';c.cardBd=impact?(k==='focus'?'2px solid '+S.tone:k==='none'?'1px solid var(--line)':'1px solid '+S.tone):'1px solid var(--line)';
 c.numSize=impact?'76px':'48px';c.numColor=sig?S.tone:'inherit';c.lineSize=impact?'24px':'20px';
 c.barH=impact?'36px':'28px';c.trH=impact?'14px':'8px';c.trTop=impact?'11px':'10px';c.trBg=impact?'var(--sig-track)':'var(--track)';c.bandBg=impact?'var(--sig-band)':'var(--band-strong)';
 c.mkW=impact?'36px':'4px';c.mkH=impact?'36px':'28px';c.mkML=impact?'-18px':'-2px';c.mkR=impact?'999px':'2px';c.mkBg=sig?S.tone:'var(--marker)';c.mkBd=impact?'5px solid '+S.bg:'0 solid transparent';
 c.dotSize=impact?'28px':'18px';c.dotOff=impact?'-14px':'-9px';c.dotBd=impact?'4px solid '+S.bg:'3px solid var(--panel)';c.chBand=impact?'var(--sig-band)':'var(--band)';c.tagBg=impact?'transparent':'var(--tag-bg)';c.tagFg=impact?'var(--ink)':'var(--accent-ink)';c.tagBd=impact?'1px solid '+S.tone:'1px solid transparent';
 return c;}
function glanceOf(st,cards,vHi){var out=cards.map(function(c){return {measure:c.key==='lean'?'Limb lean mass':c.label,value:c.value,status:c.status,tone:c.tone,toneOn:c.toneOn,bg:c.cardBg,bd:c.cardBd,isGood:c.isGood,isWatch:c.isWatch,isFocus:c.isFocus,isNone:c.isNone};});
 if(num(st.vat)!==null){var S=vHi?SIG.focus:SIG.none;out.push({measure:'Visceral fat',value:st.vat+' g',status:S.word,tone:S.tone,toneOn:S.on,bg:S.bg,bd:vHi?'2px solid '+S.tone:'1px solid var(--line)',isGood:false,isWatch:false,isFocus:!!vHi,isNone:!vHi});}
 return out;}
function vatChartOn(st){var a=num(st.age),b=num(st.bmi),v=num(st.vat);return v!==null&&a!==null&&a>=18&&a<=81&&(b===null||(b>=18.5&&b<=40));}
function trackedOf(st){var out=[];
 if(num(st.fatMass)!==null)out.push({label:'Fat mass',value:st.fatMass+' lb',text:'Your total fat mass. This is one of the numbers we compare at your next scan.'});
 if(num(st.leanMass)!==null)out.push({label:'Lean mass',value:st.leanMass+' lb',text:'Lean mass includes muscle, organs and water, so it shifts a little with how hydrated you are.'});
 if(num(st.vat)!==null&&!vatChartOn(st))out.push({label:'Visceral fat',value:st.vat+' g',text:'The fat around your organs. We don\'t yet have a comparison group for this number, so we\'ll track how it changes for you.'});
 return out;}
function stoodOf(st,vHi){var who=st.sex==='m'?'men':'women',W={hi:'higher than most '+who+' your age',up:'at the upper end of the typical range',low:'at the lower end of the typical range',lo:'lower than most '+who+' your age'};
 var out=cardsOf(st).filter(function(c){return W[c.lab];}).map(function(c){return {text:(c.key==='lean'?'Limb lean mass':c.label)+' '+c.value+': '+W[c.lab]+'.',tag:c.tag};});if(vHi)out.push({text:'Visceral fat '+st.vat+' g: '+W.hi+'.',tag:TAG.hi});return out;}
function statements(st,s){
 var out=cardsOf(st).map(function(c){return {label:c.label,value:c.value,tag:c.tag,text:c.text};});
 if(num(st.vat)!==null){var vh=s&&s.MVAT==='hi',vr=vatChartOn(st),vw=st.sex==='m'?'men':'women';out.push({label:'Visceral fat',value:st.vat+' g',tag:vh?'Higher than most':vr?'Compared by age':'Tracked over time',text:'Your estimated visceral fat, the fat around your organs, is '+st.vat+' g. '+(vh?'That is higher than most '+vw+' your age. It is an estimate and a comparison, not a diagnosis.':vr?'The graph shows where that sits among '+vw+' of each age.':'We don\'t yet have a comparison group for this number, so we\'ll track how it changes for you.')});}
 if(out.length)out.push({label:'Baseline',value:'Today',tag:'First scan',text:'This is your baseline. Everything from here is measured against today.'});
 return out;}
function nextStep(r){
 var n=r.next||{},m=n.months||'4 to 6',scan=m==='12'?'A repeat scan in about 12 months is a good time to check in.':m==='3'?'A repeat scan in about 3 months will show whether you are holding on to lean mass.':'Check your habits at 4 to 6 weeks. A repeat scan in '+m+' months is when changes from this plan should show.';
 var o={scan:scan,title:'Come back for a repeat scan',body:scan,others:['We also offer a 90-minute visit with a lifestyle medicine physician and a 6-month program. Ask at the desk.']};
 if(n.rec==='NEXT-PROG'){o.title='Consider the 6-month program';o.body='It includes three scans, at the start, middle and end, physician visits at the same three points, lab work at the start and end, and training and nutrition coaching throughout. Today\'s scan counts as your first. '+(n.progWhy[0]||'')+' It is optional, and your plan from today stands on its own either way.';o.others=[scan,'If you\'d rather start smaller, a single 90-minute physician visit is also available.'];}
 else if(n.rec==='NEXT-VISIT'){o.title='Consider a visit with one of our lifestyle medicine physicians';o.body='It is a 90-minute appointment that goes deeper than we can today. '+(n.visitWhy[0]||'')+' It is optional. Your plan from today stands on its own, and you are always welcome to take it to your own physician instead.';o.others=[scan,'We also offer a 6-month program if you\'d like ongoing support.'];}
 else if(n.rec==='NEXT-MED'){o.title='See your own physician first';o.body='Before anything else, please see your own physician about what we flagged today. One of our physicians will also review your results and may contact you.';o.others=[scan];}
 return o;}
var PATIENTS=[
 {id:'maria',name:'Maria, 58',blurb:'Wants to stay independent as she ages. Not strength training yet.',preset:'C',over:{},n:{age:'58',sex:'f',bmi:'31.0',fat:'52.4',pct:'95',almi:'5.1',almiPct:'6',fatMass:'95.4',leanMass:'82.0',weight:'183',android:'55.0',gynoid:'52.0',vat:'1450'}},
 {id:'james',name:'James, 34',blurb:'Trains five days a week and wants to perform better.',preset:'F',over:{},n:{age:'34',sex:'m',bmi:'23.8',fat:'18.5',pct:'40',almi:'8.9',almiPct:'70',fatMass:'32.0',leanMass:'135.0',weight:'173',android:'20.0',gynoid:'22.0',vat:'320'}},
 {id:'linda',name:'Linda, 46',blurb:'On a weight-loss medication. Walks, but no strength training.',preset:'GLP',over:{},n:{age:'46',sex:'f',bmi:'33.5',fat:'46.0',pct:'88',almi:'6.3',almiPct:'30',fatMass:'92.0',leanMass:'104.0',weight:'202',android:'50.0',gynoid:'47.0',vat:'1100'}},
 {id:'dan',name:'Dan, 41',blurb:'Short on time and feeling overwhelmed. Wants one small change.',preset:'D',over:{},n:{age:'41',sex:'m',bmi:'33.8',fat:'41.5',pct:'95',almi:'8.6',almiPct:'55',fatMass:'97.0',leanMass:'131.0',weight:'234',android:'46.0',gynoid:'38.0',vat:'2300'}},
 {id:'ruth',name:'Ruth, 72',blurb:'Had a fall this year. Wants to stay strong and steady.',preset:'C',over:{E5:'yes',P9:'few'},n:{age:'72',sex:'f',bmi:'22.4',fat:'38.0',pct:'45',almi:'4.9',almiPct:'5',fatMass:'52.0',leanMass:'80.0',weight:'138',android:'36.0',gynoid:'40.0',vat:'620'}}];
var DS=[['Booking form','tech'],['Goals and safety','tech'],['Habits','tech'],['Preferences','tech'],['Scan results','tech'],['At a glance','pt'],['Across ages','pt'],['Your own numbers','pt'],['Start here','pt'],['The rest of your plan','pt'],['What happens next','pt']];
function chip(on){return {bg:on?C.on:C.off,fg:on?C.onFg:C.offFg,bd:on?C.on:C.line};}
function vals(comp){
 var st=comp.state||{},pr0=comp.props||{};
 if(!st.sel&&pr0.patient){var P0=PATIENTS.filter(function(P){return P.id===pr0.patient;})[0];if(P0){var q0=X.PRESETS[P0.preset].sel,z0={},j0;for(j0 in q0)if(j0.charAt(0)!=='M')z0[j0]=q0[j0];for(j0 in P0.over)z0[j0]=P0.over[j0];st=Object.assign({sel:z0,step:0,pid:P0.id,ds:(pr0.start!=null&&!isNaN(+pr0.start))?+pr0.start:0,printed:false,emailed:false,confirm:false},P0.n);}}
 if(!st.sel&&pr0.demo&&pr0.demo!=='Off'){var p0=X.PRESETS.C.sel,s0={},k0;for(k0 in p0)if(k0.charAt(0)!=='M')s0[k0]=p0[k0];
  var mx=pr0.demo==='Results page, mixed';st={sel:s0,step:pr0.demo==='Plan page'?6:5,age:'58',sex:'f',bmi:'31.0',fat:'52.4',pct:'95',almi:mx?'6.4':'5.1',almiPct:mx?'62':'6',fatMass:'95.4',leanMass:'82.0',weight:'183',android:'55.0',gynoid:'52.0',vat:'1450',printed:false,emailed:false,confirm:false};}if(!st.sel)st={sel:Object.assign({},pr0.live?LIVESEL:BASESEL),step:0,age:'',sex:'f',bmi:'',fat:'',pct:'',almi:'',vat:'',almiPct:'',fatMass:'',leanMass:'',weight:'',android:'',gynoid:'',printed:false,emailed:false,confirm:false};
 function set(patch){comp.setState(Object.assign({},st,patch));}
 function pick(q,o,multi,solo){return function(){var sel=Object.assign({},st.sel);
  if(!multi)sel[q]=o;else{var a=(sel[q]||[]).slice(),i=a.indexOf(o);if(solo)a=i>=0?[]:[o];else{a=a.filter(function(v){return v!=='none'&&v!=='decl';});if(i>=0)a=a.filter(function(v){return v!==o;});else a.push(o);}sel[q]=a;}
  set({sel:sel});};}
 function field(name){return function(e){var p={};p[name]=e&&e.target?e.target.value:'';set(p);};}
 function qFromNode(n){var multi=!!n.multi;return {text:QTEXT[n.id]||String(n.q).replace(/^[^·]*·\s*/,''),answered:multi?!!(st.sel[n.id]&&st.sel[n.id].length):st.sel[n.id]!==undefined,
  opts:n.opts.map(function(o){var on=has(st.sel,n.id,o.id),c=chip(on);return {label:o.label,pick:pick(n.id,o.id,multi,!!o.solo||o.id==='none'||o.id==='decl'),bg:c.bg,fg:c.fg,bd:c.bd};})};}
 var book={title:'From the booking form',sub:'Read the booking form and tap these in',qs:BOOK.map(function(b){return {text:b.text,answered:st.sel[b.id]!==undefined,opts:b.opts.map(function(o){var c=chip(has(st.sel,b.id,o[0]));return {label:o[1],pick:pick(b.id,o[0],false,false),bg:c.bg,fg:c.fg,bd:c.bd};})};})};
 function sec(key,title,sub){return {title:title,sub:sub,qs:col(key).nodes.filter(function(n){return n.opts&&n.opts.length;}).map(qFromNode)};}
 var sections=[book,sec('sectionE','Goals and safety','Asked aloud on the scanner'),sec('scan','Habits','Asked aloud on the scanner'),sec('prefs','Preferences','Asked aloud on the scanner')];
 var asked=0,total=0;sections.slice(1).forEach(function(s){s.qs.forEach(function(q){total++;if(q.answered)asked++;});});
 var lineOn=pr0.vatLine!=='Off',s=derive(st,lineOn),r=null,err='';try{r=ready(st,s)?X.evaluate(s):null;}catch(e){err=String(e&&e.message||e);}
 var stopped=!!(r&&(r.stop||r.urgent)),actions=[],groups=[],moreTitle='',nextUp='',goalLine='',sizeLine='',refs=[],nx={title:'',body:'',others:[],scan:''},med='';
 if(r&&!stopped){
  var card=function(p,i){return {n:String(i+1),title:TITLE[p.k]||X.RULES[p.k].name,why:'Why this is on your plan: '+p.why.charAt(0).toLowerCase()+p.why.slice(1),first:(p.k==='NUT-10'&&s.W1&&s.W1.indexOf('heavy')>=0)?'Book a visit with your physician to plan how to cut back safely.':(FIRST[p.k]||'Your program page has the first step and the weekly schedule.')+(p.balance?' '+p.balance:'')};};
  var plan=r.plan||[],nStart=plan.filter(function(p){return p.start;}).length,byArea={};
  actions=plan.filter(function(p){return p.start;}).map(card);
  plan.forEach(function(p,i){if(p.start)return;var a=AREA[X.RULES[p.k].dom]||X.RULES[p.k].dom;if(!byArea[a]){byArea[a]={area:a,items:[]};groups.push(byArea[a]);}byArea[a].items.push(card(p,i));});
  if(groups.length)moreTitle='The rest of your plan: '+(plan.length-nStart)+' more, for when '+(nStart===1?'the first one feels':'the first ones feel')+' easy';
  goalLine='Your goal: '+String((X.GOALS[s.E1]||{}).label||'').toLowerCase().replace(/\bi\b/g,'I')+'.';
  sizeLine='Your plan has '+plan.length+' actions. '+(actions.length===1?'You asked for one small change, so start with the first one this week.':'Start with the first '+(actions.length===2?'two':'three')+' this week.')+' Small, steady changes add up more than changing everything at once.';
  
  (r.lines||[]).forEach(function(t){refs.push(t);});
  if(r.refs.indexOf('REF-PT')>=0)refs.push('A trainer or physical therapist can show you the movements in one or two sessions.');
  if(r.refs.indexOf('REF-RD')>=0)refs.push('A registered dietitian can personalize this to your health needs.');
  if(r.refs.indexOf('REF-MD')>=0)refs.push('Please review these results with your physician, who knows your health history and can say what is right for you.');
  if(r.level>=2)med='Please schedule a visit with your own physician about what we flagged today. One of our physicians will also review your results and may contact you.';
  nx=nextStep(r);}
 var cvAge=num(st.age),cvFat=num(st.fat),cvOn=cvAge!==null&&cvFat!==null&&cvAge>=20&&cvAge<80,cvLo=st.sex==='m'?5:15,cvHi=st.sex==='m'?50:60,cvR=cvHi-cvLo;
 var cvCols=FATBAND[st.sex==='m'?'m':'f'].map(function(b,i){return {label:(i+2)+'0s',bottom:((b[0]-cvLo)/cvR*100).toFixed(1)+'%',height:((b[1]-b[0])/cvR*100).toFixed(1)+'%'};});
 var vOn=vatChartOn(st),vTab=VATLMS[st.sex==='m'?'m':'f'],vMax=st.sex==='m'?4000:2500,vY=num(st.vat),vP=vOn?lmsAt(vTab,cvAge):null,vPct=vOn?Math.max(1,Math.min(99,Math.round(cdf(lmsZ(vP,Math.max(vY,1)))*100))):50,vLineOn=vOn&&lineOn,vHi=vLineOn&&lmsZ(vP,Math.max(vY,1))>=1.2816;
 var vCols=[25,35,45,55,65,75].map(function(a,i){var p=lmsAt(vTab,a),lo=lmsVal(p,-1.2816),hi=lmsVal(p,1.2816);return {label:(i+2)+'0s',bottom:(lo/vMax*100).toFixed(1)+'%',height:((hi-lo)/vMax*100).toFixed(1)+'%',top:(hi/vMax*100).toFixed(1)+'%',lineH:vLineOn?'3px':'0px'};});
 var impact=pr0.signals==='Clear signals',dCards=cardsOf(st).map(function(c){return dress(c,impact);}),glance=impact?glanceOf(st,dCards,vHi):[],fatCard=dCards.filter(function(c){return c.key==='fat';})[0],who0=st.sex==='m'?'men':'women',fc=dress({key:'fat',lab:labels(st).fat,value:(st.fat||'')+'%',pctLine:num(st.pct)===null?'':pctLine(num(st.pct),who0)},impact),vc=dress({key:'vat',lab:vHi?'hi':null,value:(st.vat||'')+' g',pctLine:vOn?pctLine(vPct,who0):''},impact);cvCols.forEach(function(b){b.bg=fc.chBand;});vCols.forEach(function(b){b.bg=vc.chBand;});
 var rp=st.rp!=null?st.rp:Math.max(0,Math.min(2,(parseInt(pr0.screen,10)||1)-1)),TVN=['At a glance','Across ages','Your own numbers'];
 var tvTabs=TVN.map(function(l,i){var on=i===rp;return {n:String(i+1),label:l,go:function(){set({rp:i});},weight:on?'700':'500',color:on?'var(--ink)':'var(--muted)',line:on?'var(--ink)':'transparent'};});
 var NW=['no','one','two','three','four','five'],nG=dCards.filter(function(c){return c.isGood;}).length,nW=dCards.filter(function(c){return c.isWatch;}).length,nF=dCards.filter(function(c){return c.isFocus;}).length+(vHi?1:0),hp=[];
 function hpart(n,one,many){var first=hp.length===0;hp.push((n===1?(first?'one result is ':'one is '):(NW[n]||n)+(first?' results are ':' are '))+(n===1?one:many));}
 if(nG)hpart(nG,'within the reference range','within the reference range');if(nW)hpart(nW,'near the limit','near the limit');if(nF)hpart(nF,nG?'outside it':'outside the reference range',nG?'outside it':'outside the reference range');
 var tvHeadline=hp.length===0?'Here are your results from today.':(hp.length===1?hp[0]:hp.length===2?hp[0]+', and '+hp[1]:hp[0]+', '+hp[1]+', and '+hp[2])+'.';tvHeadline=tvHeadline.charAt(0).toUpperCase()+tvHeadline.slice(1);
 var tvCols=dCards.map(function(c){var k=c.isGood?'good':c.isWatch?'watch':c.isFocus?'focus':'none',S=SIG[k];return {measure:c.key==='lean'?'Limb lean mass':'Body fat',sub:c.key==='lean'?'compared with your height':'as a share of your total weight',value:c.value,status:S.word,tone:S.tone,bg:S.bg,numColor:k==='none'?'var(--ink)':S.tone,dot:k==='none'?'var(--marker)':S.tone,ring:'5px solid '+S.bg,hasBar:c.hasBar,left:c.left,line:c.pctLine||c.text};});
 var VS=vHi?SIG.focus:SIG.none;if(num(st.vat)!==null)tvCols.push({measure:'Visceral fat',sub:'the fat around your organs',value:st.vat+' g',status:VS.word,tone:VS.tone,bg:VS.bg,numColor:vHi?VS.tone:'var(--ink)',dot:vHi?VS.tone:'var(--marker)',ring:'5px solid '+VS.bg,hasBar:vOn,left:vPct+'%',line:vOn?pctLine(vPct,who0):'We will track how this changes for you.'});
 var ds=Math.max(0,Math.min(DS.length-1,st.ds!=null?st.ds:0));
 var bookMissing=!!pr0.live&&BOOK.some(function(b){return st.sel[b.id]===undefined;});
 var dSegs=DS.map(function(d,i){var on=i===ds;return {label:d[0]+(d[1]==='tech'?', technician screen':', patient screen'),go:function(){if(bookMissing&&i>0)return;set({ds:i});},bg:on?'var(--ink)':i<ds?'var(--muted)':'var(--line-strong)',w:on?'44px':'22px',ml:i===5?'18px':'0'};});
 var dPhase=ds===0?'Technician, before the scan':ds<4?'Technician, asked aloud on the scanner':ds===4?'Technician, typed from the report':'With the patient';
 function loadPatient(P){return function(){var p=X.PRESETS[P.preset].sel,sel={},k;for(k in p)if(k.charAt(0)!=='M')sel[k]=p[k];for(k in P.over)sel[k]=P.over[k];comp.setState(Object.assign({},st,P.n,{sel:sel,pid:P.id,almiPct:P.n.almiPct,printed:false,emailed:false,confirm:false}));};}
 var dPatients=PATIENTS.map(function(P){var c=chip(st.pid===P.id);return {name:P.name,blurb:P.blurb,load:loadPatient(P),bg:c.bg,fg:c.fg,bd:c.bd};});
 var dPatientName=(PATIENTS.filter(function(P){return P.id===st.pid;})[0]||{name:'No test patient loaded'}).name;
 var dFields=[['Age','age'],['Total weight, lb','weight'],['BMI','bmi'],['Body fat, %','fat'],['Body fat percentile','pct'],['Limb lean index','almi'],['Limb lean percentile','almiPct'],['Fat mass, lb','fatMass'],['Lean mass, lb','leanMass'],['Belly (android) fat, %','android'],['Hip (gynoid) fat, %','gynoid'],['Visceral fat, g','vat']].map(function(f){return {label:f[0],value:st[f[1]]||'',set:field(f[1])};});
 var step=st.step||0,sx=st.sex==='m'?'m':'f',xb=num(st.bmi),xf=num(st.fatMass),xl=num(st.leanMass),xa=num(st.android),xg=num(st.gynoid);
 var stepList=STEPS.map(function(l,i){var on=i===step;return {n:String(i+1),label:l,go:function(){set({step:i});},bg:on?C.on:'transparent',fg:on?'#FFFFFF':i<step?'#16181D':'#5B6270',weight:on?'600':'400'};});
 // Dec 17 (David): no patient screen may scroll. Each long screen picks a tighter layout when its text is long.
 var FT=(typeof window!=='undefined'&&window.WDFIT)||{};
 var lv=function(f,T){var n=0;for(var i=0;i<T.length;i++)if(f>T[i])n=i+1;return n;};
 var ln=function(t,cpl){return Math.max(1,Math.ceil(String(t||'').length/cpl));};
 var nA=Math.max(1,actions.length),wA=3/nA;
 var f9=0;actions.forEach(function(a){f9=Math.max(f9,ln(a.title,24*wA)*30+ln(a.why,46*wA)*25+ln(a.first,40*wA)*28);});
 f9+=(med?ln(med,125)*28+50:0)+ln(goalLine+' '+sizeLine,125)*29;
 var L9=lv(f9,FT.l9||[350,500]);
 var pc=[{pad:'24px 28px',gap:'10px',num:'34px',title:'24px',why:'17px',first:'19px',lab:'15px'},{pad:'18px 24px',gap:'8px',num:'26px',title:'22px',why:'15px',first:'17px',lab:'13px'},{pad:'14px 22px',gap:'6px',num:'22px',title:'20px',why:'14px',first:'16px',lab:'12px'}][L9];
 var nI=0,cI=0,nG=groups.length;groups.forEach(function(g){g.items.forEach(function(a){nI++;cI+=ln(a.title,30)*25+ln(a.first,36)*24+15;});});
 var f10=cI+nG*96,f10t=nI*30+nG*90;
 var L10=lv(f10,FT.l10||[1200,1600]);if(L10===2&&f10t>(FT.l10t||1350))L10=3;
 var rc=[{cols:'3',colGap:'24px',pad:'20px 24px',mb:'20px',gap:'12px',h2:'24px',title:'19px',first:'17px'},{cols:'3',colGap:'20px',pad:'14px 18px',mb:'14px',gap:'8px',h2:'20px',title:'17px',first:'15px'},{cols:'3',colGap:'24px',pad:'18px 22px',mb:'18px',gap:'9px',h2:'22px',title:'19px',first:'17px'},{cols:'4',colGap:'18px',pad:'12px 16px',mb:'12px',gap:'6px',h2:'19px',title:'16px',first:'15px'}][L10];
 var restFull=L10<2,restBrief=L10>=2&&nI>0;
 var f11=String(nx.title||'').length*1.6+String(nx.body||'').length;(nx.others||[]).forEach(function(t){f11+=String(t).length+40;});refs.forEach(function(t){f11+=String(t).length+40;});
 var L11=lv(f11,FT.l11||[1060,1470,1850]);
 var nc=[{pad:'30px 36px',gap:'16px',h1:'38px',body:'20px',other:'18px',ref:'18px'},{pad:'24px 30px',gap:'12px',h1:'32px',body:'18px',other:'16px',ref:'16px'},{pad:'20px 28px',gap:'9px',h1:'28px',body:'16px',other:'15px',ref:'15px'},{pad:'18px 26px',gap:'7px',h1:'24px',body:'15px',other:'14px',ref:'14px'}][L11];
 return {ok:true,err:err,themeClass:({'Website':'wd-site','Quiet clinic':'wd-clinic','Evening':'wd-evening','Evening slate':'wd-slate'})[pr0.theme]||'wd-site',steps:stepList,entrySteps:stepList.slice(0,5),cIsQ:step<4,cIsResults:step>=4,
  stepLabel:STEPS[step],stepNum:String(step+1),isQ:step<4,cur:sections[Math.min(step,3)],isResults:step===4,isPlan:step===5,isNext:step===6,isSend:step===7,
  isEntry:step<5,isPresent:step>=5,isResultsPage:step===5,isPlanPage:step>=6,toResults:function(){set({step:5});},toPlanPage:function(){set({step:6});},
  bTabs:[['Sheet',0,step<5],['Your results',5,step===5],['Your plan',6,step>=6]].map(function(t){return {label:t[0],go:function(){set({step:t[1]});},bg:t[2]?C.on:C.off,fg:t[2]?C.onFg:C.offFg,bd:t[2]?C.on:C.line};}),
  impact:impact,fc:fc,vc:vc,tvTabs:tvTabs,tvCols:tvCols,tvHeadline:tvHeadline,pc:pc,rc:rc,nc:nc,restFull:restFull,restBrief:restBrief,fitInfo:{f9:f9,f10:f10,f10t:f10t,f11:f11,L9:L9,L10:L10,L11:L11},hasProtein:!!(r&&r.proteinShow),proteinGrams:(r&&r.proteinShow)?'About '+r.protein.goal+' grams a day':'',proteinServ:(r&&r.proteinShow)?'That is about '+r.protein.servings+' servings of 25 grams each, spread across your meals'+(r.protein.capped?'. This is the most we suggest in a day.':'.')+' The protein table in your plan shows what a serving looks like.':'',proteinNote:(r&&r.proteinShow)?'Basis: 1.2 grams of protein for each kilogram of your body weight. Please confirm this amount with your physician, especially if you have not had a kidney blood test recently.':'',isTv1:rp===0,isTv2:rp===1,isTv3:rp===2,tvHasBack:rp>0,tvHasNext:rp<2,tvBack:function(){set({rp:Math.max(0,rp-1)});},tvNext:function(){set({rp:Math.min(2,rp+1)});},tvNextLabel:rp<2?'Next: '+TVN[rp+1].toLowerCase():'',glance:glance,hasGlance:glance.length>0,patients:dPatients,dSegs:dSegs,dPhase:dPhase,dTitle:DS[ds][0],dCount:(ds+1)+' of '+DS.length,dTech:ds<5,dPt:ds>=5,dBook:ds===0,dQ:ds<4,dSec:sections[Math.min(ds,3)],dEntry:ds===4,dGlance:ds===5,dAges:ds===6,dOwn:ds===7,dStart:ds===8,dRest:ds===9,dNextPg:ds===10,dPlanPg:ds>=8,dHasBack:ds>0,dHasNext:ds<DS.length-1,dBack:function(){set({ds:Math.max(0,ds-1)});},dNext:function(){if(bookMissing&&ds===0)return;set({ds:Math.min(DS.length-1,ds+1)});},dNextOpacity:(bookMissing&&ds===0)?'0.45':'1',bookHint:bookMissing?'Tap an answer for every question to continue.':'',bookAllNo:function(){set({sel:Object.assign({},st.sel,BOOKNO)});},dNextLabel:ds<DS.length-1?(ds===4?'Show the patient':'Next: '+DS[ds+1][0].toLowerCase()):'',fields:dFields,dPatientName:dPatientName,dClear:function(){comp.setState({sel:Object.assign({},BASESEL),step:0,ds:ds,pid:null,age:'',sex:'f',bmi:'',fat:'',pct:'',almi:'',vat:'',almiPct:'',fatMass:'',leanMass:'',weight:'',android:'',gynoid:'',printed:false,emailed:false,confirm:false});},dRestNone:groups.length===0,curveDot:impact&&fatCard&&!fatCard.isNone?fatCard.tone:'var(--marker)',curveDotSize:impact?'26px':'18px',curveDotOff:impact?'-13px':'-9px',cards:dCards,hasCards:cardsOf(st).length>0,noCards:cardsOf(st).length===0,tracked:trackedOf(st),hasTracked:trackedOf(st).length>0,stood:stoodOf(st,vHi),hasStood:stoodOf(st).length>0,stoodNone:stoodOf(st).length===0&&cardsOf(st).length>0,
  android:st.android||'',gynoid:st.gynoid||'',setAndroid:field('android'),setGynoid:field('gynoid'),
  bmiShow:xb!==null,bmiLeft:(xb===null?50:Math.max(1,Math.min(99,(xb-15)/25*100))).toFixed(1)+'%',bmiValue:st.bmi||'',bmiText:'Your BMI is '+(st.bmi||'')+'. BMI compares weight with height and cannot tell fat from muscle, which is what the scan adds.',
  compShow:xf!==null&&xl!==null,compFatW:(xf!==null&&xl!==null?xf/(xf+xl)*100:50).toFixed(1)+'%',compLeanW:(xf!==null&&xl!==null?xl/(xf+xl)*100:50).toFixed(1)+'%',compFatLabel:'Fat '+(st.fatMass||'')+' lb',compLeanLabel:'Lean '+(st.leanMass||'')+' lb',
  distShow:xa!==null&&xg!==null,androidW:(xa===null?0:Math.max(2,Math.min(100,xa/60*100))).toFixed(1)+'%',gynoidW:(xg===null?0:Math.max(2,Math.min(100,xg/60*100))).toFixed(1)+'%',androidVal:(st.android||'')+'%',gynoidVal:(st.gynoid||'')+'%',
  ratioLine:xa!==null&&xg!==null&&xg>0?'Belly-to-hip fat ratio: '+(xa/xg).toFixed(2)+'. There is no comparison group for this yet, so we track how it changes for you.':'',
  moreShow:xb!==null||(xf!==null&&xl!==null)||(xa!==null&&xg!==null),
  curveShow:cvOn,curveCols:cvCols,curveLeft:(cvOn?(cvAge-20)/60*100:50).toFixed(1)+'%',curveBottom:(cvOn?Math.max(0,Math.min(100,(cvFat-cvLo)/cvR*100)):50).toFixed(1)+'%',curveTop:cvHi+'%',curveMid:((cvHi+cvLo)/2)+'%',curveLow:cvLo+'%',
  curveNote:'The shaded band is where 8 in 10 '+(st.sex==='m'?'men':'women')+' of each age fall. The dot is you.',curveSource:'Sample reference band from Imboden 2017 (GE Lunar scanners, ages 20 to 79). In the built tool the band comes from the scanner\'s own reference, so it always agrees with the percentile.',
  vatShow:vOn,vatCols:vCols,vatLeft:(vOn?Math.max(0,Math.min(100,(cvAge-20)/60*100)):50).toFixed(1)+'%',vatBottom:(vOn?Math.max(0,Math.min(100,vY/vMax*100)):50).toFixed(1)+'%',vatTop:vMax.toLocaleString('en-US')+' g',vatMid:(vMax/2).toLocaleString('en-US')+' g',vatValue:(st.vat||'')+' g',
  vatPctLine:vOn?pctLine(vPct,st.sex==='m'?'men':'women'):'',vatNote:'The shaded band is where 8 in 10 '+(st.sex==='m'?'men':'women')+' of each age fall. The dot is you.'+(vLineOn?' Above the line is higher than 9 in 10.':''),vatRef:vLineOn?'Reference: LEAD cohort (Ofenheimer 2020). Draft for physician sign-off. The line marks the 90th percentile for age and sex. It is a comparison, not a risk threshold.':'Reference: LEAD cohort (Ofenheimer 2020). Shown here without the line, as it was before Dec 4.',
  vatSource:'Reference: LEAD cohort (Ofenheimer 2020), 10,299 adults aged 18 to 81 measured on a Lunar Prodigy with CoreScan. The line marks the 90th percentile for age and sex. It is a comparison, not a risk threshold.',
  trendNote:'This is your baseline. After a repeat scan, this page will show how each number has moved since today.',notFirst:step>0,notLast:step<7,
  back:function(){set({step:Math.max(0,step-1)});},fwd:function(){set({step:Math.min(7,step+1)});},toPlan:function(){set({step:5});},toEntry:function(){set({step:0});},
  sections:sections,progress:asked+' of '+total+' questions answered',
  age:st.age,bmi:st.bmi,fat:st.fat,pct:st.pct,almi:st.almi,vat:st.vat,
  setAge:field('age'),setWeight:field('weight'),setBmi:field('bmi'),setFat:field('fat'),setPct:field('pct'),setAlmi:field('almi'),setVat:field('vat'),almiPct:st.almiPct||'',fatMass:st.fatMass||'',leanMass:st.leanMass||'',setAlmiPct:field('almiPct'),setFatMass:field('fatMass'),setLeanMass:field('leanMass'),
  sexOpts:[['f','Female'],['m','Male']].map(function(o){var c=chip(sx===o[0]);return {label:o[1],pick:function(){set({sex:o[0]});},bg:c.bg,fg:c.fg,bd:c.bd};}),
  results:statements(st,s),hasResults:!!(s.MFAT||s.MLEAN),noResults:!(s.MFAT||s.MLEAN),
  hasPlan:!!(r&&!stopped),stopped:stopped,waiting:!r,waitText:'The plan appears when the main goal, age, BMI, body fat with its percentile, and limb lean mass are in.',
  stopText:'This visit does not produce a plan. '+(r&&r.urgent?'Urgent symptoms were reported, so the technician follows the emergency steps.':'The booking answers hold the visit for a physician.'),
  goalLine:goalLine,sizeLine:sizeLine,actions:actions,groups:groups,hasMore:groups.length>0,moreTitle:moreTitle,nextUp:nextUp,hasNextUp:!!nextUp,refs:refs.map(function(t){return {text:t};}),med:med,hasMed:!!med,
  nextTitle:nx.title,nextBody:nx.body,nextOthers:nx.others.map(function(t){return {text:t};}),
  printed:!!st.printed,emailed:!!st.emailed,confirm:!!st.confirm&&!st.emailed,canEmail:!pr0.live&&has(st.sel,'A5','given')&&!st.confirm&&!st.emailed,printOnly:!pr0.live&&!has(st.sel,'A5','given'),
  live:!!pr0.live,dTest:!pr0.live,visitLine:pr0.live?('Record number '+(pr0.mrn||'')+' · Technician '+(pr0.tech||'')):'',helpLine:pr0.live?(pr0.saveLine||''):'Demo only. Print opens the print window with the plan. Nothing is emailed from this prototype.',finish:function(){if(typeof pr0.onFinish==='function')pr0.onFinish();},
  saveRec:r?{outcome:r.urgent?'urgent':r.stop?'stop':'plan',level:r.level,actions:(r.plan||[]).map(function(p){return p.k;}),handout:r.handout||'',next:(r.next&&r.next.rec)||'',months:(r.next&&r.next.months)||'',protein:r.proteinShow?r.protein.goal:''}:null,
  doPrint:function(){try{printPlan(vals(comp));}catch(e){}set({printed:true});if(typeof pr0.onPrint==='function')pr0.onPrint();},askEmail:function(){set({confirm:true});},sendEmail:function(){set({emailed:true,confirm:false});},cancelEmail:function(){set({confirm:false});},
  sample:function(){var p=X.PRESETS.C.sel,sel={},k;for(k in p)if(k.charAt(0)!=='M')sel[k]=p[k];comp.setState({sel:sel,step:st.step||0,age:'58',sex:'f',bmi:'31.0',fat:'52.4',pct:'95',almi:'5.1',almiPct:'6',fatMass:'95.4',leanMass:'82.0',weight:'183',android:'55.0',gynoid:'52.0',vat:'1450',printed:false,emailed:false,confirm:false});},
  reset:function(){comp.setState({sel:Object.assign({},BASESEL),step:0,age:'',sex:'f',bmi:'',fat:'',pct:'',almi:'',vat:'',almiPct:'',fatMass:'',leanMass:'',weight:'',android:'',gynoid:'',printed:false,emailed:false,confirm:false});}};
}

// ---- Printed plan (Dec 17, David): the Print button prints the plan. Same words and values as the screens. ----
function pEsc(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function planCss(){var R='#wd-print-root';var rules=[
 ['','font-family:Manrope,system-ui,-apple-system,"Segoe UI",sans-serif;color:#262C2A;font-size:11.5pt;line-height:1.5;background:#fff;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact'],
 [' *','box-sizing:border-box'],
 [' .top','overflow:hidden;border-bottom:2px solid #2C3F3F;padding-bottom:8px'],[' .brand','font-size:15pt;font-weight:800;letter-spacing:-0.02em;color:#2C3F3F'],[' .date','float:right;margin-top:6px;font-size:10pt;color:#4F5551'],
 [' h1','font-size:22pt;font-weight:800;letter-spacing:-0.02em;line-height:1.15;margin:18px 0 4px;color:#2C3F3F'],
 [' section','break-inside:avoid;page-break-inside:avoid;margin:0;padding:1px 0 0'],
 [' h2','font-size:14pt;font-weight:800;letter-spacing:-0.01em;line-height:1.25;margin:22px 0 8px;color:#2C3F3F;break-after:avoid;page-break-after:avoid'],
 [' h3','font-size:11.5pt;font-weight:800;margin:0 0 4px;break-after:avoid;page-break-after:avoid'],[' p','margin:0 0 6px'],
 [' .lead','font-size:12.5pt;font-weight:600'],[' .muted','color:#4F5551'],[' .small','font-size:9.5pt;color:#4F5551'],
 [' table','width:100%;border-collapse:collapse;margin:6px 0 8px'],[' th','text-align:left;font-size:9pt;text-transform:uppercase;letter-spacing:0.08em;color:#4F5551;font-weight:700;border-bottom:1px solid #2C3F3F;padding:4px 8px 4px 0'],
 [' td','vertical-align:top;border-bottom:1px solid #D9D2C5;padding:7px 8px 7px 0'],[' td.v','font-weight:800;white-space:nowrap'],[' td.s','font-weight:700;white-space:nowrap'],[' tr','break-inside:avoid;page-break-inside:avoid'],
 [' .box','border:1px solid #2C3F3F;border-radius:4px;padding:12px 16px;margin:8px 0'],[' .big','font-size:16pt;font-weight:800;letter-spacing:-0.02em;color:#2C3F3F'],
 [' .act','display:grid;grid-template-columns:30px 1fr;gap:0 8px;margin:0 0 12px;break-inside:avoid;page-break-inside:avoid'],[' .n','font-size:16pt;font-weight:800;line-height:1.2;color:#2C3F3F'],[' .t','font-weight:800;font-size:12.5pt'],
 [' .lab','font-size:8.5pt;text-transform:uppercase;letter-spacing:0.1em;font-weight:700;color:#4F5551;margin-top:4px'],
 [' .cols','column-count:2;column-gap:30px'],[' .grp','break-inside:avoid;page-break-inside:avoid;margin:0 0 12px;display:inline-block;width:100%'],[' .it','margin:0 0 7px'],[' .it b','font-weight:700'],
 [' .note','background:#F3EDE3;border-radius:4px;padding:10px 14px;margin:8px 0;break-inside:avoid;page-break-inside:avoid'],[' .foot','margin-top:22px;padding-top:8px;border-top:1px solid #D9D2C5']];
 return '@page{size:letter;margin:0.6in}'+rules.map(function(r){return R+r[0]+'{'+r[1]+'}';}).join('');}
function planBody(v){
 var h=[],P=function(x){h.push(x);},E=pEsc;
 var today='';try{today=new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});}catch(e){}
 P('<section><div class="top"><span class="date">'+E(today)+'</span><span class="brand">Wayne DEXA</span></div>');
 P('<h1>Your results and plan</h1>');
 var cols=v.tvCols||[];
 if(cols.length){P('<h2>Your results from today</h2>');if(v.tvHeadline)P('<p class="lead">'+E(v.tvHeadline)+'</p>');
  P('<table><thead><tr><th>Measure</th><th>Result</th><th>Status</th><th>Compared with others</th></tr></thead><tbody>');
  cols.forEach(function(c){P('<tr><td><b>'+E(c.measure)+'</b><br><span class="small">'+E(c.sub)+'</span></td><td class="v">'+E(c.value)+'</td><td class="s">'+E(c.status)+'</td><td>'+E(c.line)+'</td></tr>');});
  P('</tbody></table><p class="small">Within reference range means the result is in the typical range for your age and sex. Near the limit means it sits at the edge of that range. Outside reference range means it sits outside it. These are comparisons, not diagnoses.</p>');}
 P('</section>');
 var tr=v.tracked||[];
 if(tr.length||v.bmiShow){P('<section><h2>Your own numbers from today</h2><table><tbody>');
  tr.forEach(function(t){P('<tr><td><b>'+E(t.label)+'</b></td><td class="v">'+E(t.value)+'</td><td>'+E(t.text)+'</td></tr>');});
  if(v.bmiShow)P('<tr><td><b>BMI</b></td><td class="v">'+E(v.bmiValue)+'</td><td>'+E(v.bmiText)+'</td></tr>');
  P('</tbody></table>');if(v.ratioLine)P('<p class="small">'+E(v.ratioLine)+'</p>');if(v.trendNote)P('<p class="small">'+E(v.trendNote)+'</p>');P('</section>');}
 if(v.hasProtein){P('<section><h2>Your daily protein goal</h2><div class="box"><div class="big">'+E(v.proteinGrams)+'</div><p>'+E(v.proteinServ)+'</p><p class="small">'+E(v.proteinNote)+'</p></div></section>');}
 if(v.stopped){P('<section><h2>Your plan</h2><div class="note">'+E(v.stopText)+'</div></section>');}
 else if(v.waiting){P('<section><h2>Your plan</h2><div class="note">'+E(v.waitText)+'</div></section>');}
 else if(v.hasPlan){
  P('<section><h2>Your plan starts here</h2>');var gl=((v.goalLine||'')+' '+(v.sizeLine||'')).replace(/^\s+|\s+$/g,'');if(gl)P('<p class="muted">'+E(gl)+'</p>');
  if((v.stood||[]).length)P('<p><b>What stood out:</b> '+(v.stood||[]).map(function(x){return E(x.text);}).join(' ')+'</p>');
  if(v.hasMed)P('<div class="note">'+E(v.med)+'</div>');
  (v.actions||[]).forEach(function(a){P('<div class="act"><div class="n">'+E(a.n)+'</div><div><div class="t">'+E(a.title)+'</div><p class="muted">'+E(a.why)+'</p><div class="lab">First step</div><p>'+E(a.first)+'</p></div></div>');});
  P('</section>');
  var gs=v.groups||[];if(gs.length){P('<section><h2>'+E(v.moreTitle||'The rest of your plan')+'</h2>');
   P('<div class="cols">');gs.forEach(function(g){P('<div class="grp"><h3>'+E(g.area)+'</h3>');(g.items||[]).forEach(function(a){P('<p class="it"><b>'+E(a.title)+'.</b> '+E(a.first)+'</p>');});P('</div>');});P('</div></section>');}
 }
 P('<section>');
 if(v.nextTitle||v.nextBody){P('<h2>What happens next</h2>');if(v.nextTitle)P('<p class="lead">'+E(v.nextTitle)+'</p>');if(v.nextBody)P('<p>'+E(v.nextBody)+'</p>');
  (v.nextOthers||[]).forEach(function(o){P('<p class="muted">'+E(o.text)+'</p>');});(v.refs||[]).forEach(function(r){P('<p>'+E(r.text)+'</p>');});}
 P('<p class="small foot">Wayne DEXA. Printed '+E(today)+'. These results are comparisons, not diagnoses.</p></section>');
 return h.join('');
}
function planDoc(v){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Wayne DEXA: your results and plan</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap"><style>html,body{margin:0;background:#fff}'+planCss()+'</style></head><body><div id="wd-print-root">'+planBody(v)+'</div></body></html>';}
// Prints in the same window, straight from the click, so the browser treats it as the user's own action.
function printPlan(v){
 if(typeof document==='undefined'||typeof window==='undefined')return false;
 var html=planDoc(v);
 try{
  var st=document.getElementById('wd-print-style');if(!st){st=document.createElement('style');st.id='wd-print-style';document.head.appendChild(st);}
  st.textContent=planCss()+'@media screen{#wd-print-root{display:none!important}}@media print{html,body{background:#fff!important;height:auto!important;min-height:0!important;overflow:visible!important;margin:0!important;padding:0!important}body>*:not(#wd-print-root){display:none!important}#wd-print-root{display:block!important;position:static!important;width:auto!important}}';
  var root=document.getElementById('wd-print-root');if(!root){root=document.createElement('div');root.id='wd-print-root';document.body.appendChild(root);}
  root.innerHTML=planBody(v);
  window.print();return true;
 }catch(e){try{var nw=window.open('','_blank');if(nw){nw.document.open();nw.document.write(html);nw.document.close();nw.focus();nw.print();return true;}}catch(e2){}}
 return false;
}
window.WDFlow={planDoc:function(comp){return planDoc(vals(comp));},vals:function(comp){try{return vals(comp);}catch(e){return {ok:false,err:String(e&&e.message||e),steps:[],sections:[],results:[],actions:[],groups:[],cards:[],tracked:[],stood:[],bTabs:[],refs:[],nextOthers:[],sexOpts:[],cur:{title:'',sub:'',qs:[]}};}}};
})();
