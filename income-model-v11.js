(function(root){
'use strict';
const defaults={op_hourly:34,threshold:63,bonus_per_visit:25,daily_bookings:18,daily_hours:10,ot_multiplier:1.5,holiday_hours:10,hh_tax_reserve:.4,vehicle_per_mile:.35,facility_rate:50,home_rate:55,mileage_deduction:.76,op_tax_reserve:.25,op_auto_tax:1,alert_dollars:1,alert_percent:.1};
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const has=v=>v!==null&&v!==undefined&&v!=='';
const day=(d)=>new Date(d+'T12:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const add=(d,n)=>{let x=day(d);x.setUTCDate(x.getUTCDate()+n);return iso(x)};
const monday=d=>add(d,-((day(d).getUTCDay()+6)%7));
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const period=(d,p)=>{const m=d.slice(0,7),y=d.slice(0,4);return p==='day'?[d,d]:p==='week'?[add(d,-day(d).getUTCDay()),add(d,6-day(d).getUTCDay())]:p==='month'?[m+'-01',iso(new Date(Date.UTC(+y,+m.slice(5),0,12)))]:p==='year'?[y+'-01-01',y+'-12-31']:['1900-01-01','9999-12-31']};
const blank=()=>({booked:0,seen:0,matchedBooked:0,matchedSeen:0,cancelled:0,opHours:0,opWage:0,ot:0,productivity:0,opExtra:0,opTaxAccrued:0,opNonTaxAccrued:0,hhTaxAccrued:0,hhExtra:0,hhGross:0,hhVisits:0,hhBookings:0,hhCanceled:0,businessMiles:0,otherMiles:0,driveMin:0,careMin:0,notesMin:0,cash:0,vehicle:0,mileageDeduction:0,expenseCash:0,expenseDeduction:0,review:0,taxPayments:0});
const merge=(a,b)=>{for(const k of Object.keys(blank()))a[k]+=num(b[k]);return a};
function create(records,asOf=today()){
 const all=records.filter(r=>!(r.kind==='import'&&['paycheck','hh_payment'].includes(r.payload?.subtype))).slice().sort((a,b)=>a.work_date.localeCompare(b.work_date));
 const checks=records.filter(r=>r.kind==='import'&&r.payload?.subtype==='paycheck'&&r.work_date<=asOf).sort((a,b)=>b.work_date.localeCompare(a.work_date)||String(b.id).localeCompare(String(a.id)));
 const settings={...defaults,...(all.find(r=>r.kind==='settings'&&r.payload.subtype==='defaults')?.payload||{})};
 const eligibleChecks=checks.map(r=>{const p=r.payload,g=num(p.gross),n=num(p.net),tax=Math.round((g-n-num(p.insurance)-num(p.retirement)-num(p.other))*100)/100;return {date:r.work_date,g,n,tax,nonTax:g-n-tax,valid:has(p.gross)&&has(p.net)&&g>0&&n>=0&&n<=g&&g-n-tax>=-.005&&tax>=0&&tax<=g&&(!has(p.reported_tax)||Math.abs(num(p.reported_tax)-tax)<.011)}}).filter(x=>x.valid);
 // Use the latest six valid checks, weighted by gross. Every estimated OP
 // amount uses the same current take-home ratio, while actual deposits remain separate.
 const opTaxInfo=(d=asOf,includeToday=true)=>{
  const recent=eligibleChecks.filter(c=>includeToday?c.date<=d:c.date<d).slice(0,6),g=recent.reduce((n,x)=>n+x.g,0),tax=recent.reduce((n,x)=>n+x.tax,0),net=recent.reduce((n,x)=>n+x.n,0),observed=g?tax/g:null,observedNetRatio=g?net/g:null,auto=Number(settings.op_auto_tax)===1&&recent.length>=1;
  const rate=auto?observed:Math.max(0,Math.min(1,num(settings.op_tax_reserve))),nonTaxRate=auto?Math.max(0,1-observedNetRatio-rate):0,netRatio=auto?observedNetRatio:1-rate;
  return {rate,observed,observedNetRatio,nonTaxRate,netRatio,deductionRate:1-netRatio,count:recent.length,auto};
 };
 const currentOpInfo=opTaxInfo(asOf),currentOpTaxRate=currentOpInfo.rate,currentOpNetRatio=currentOpInfo.netRatio,currentOpNonTaxRate=currentOpInfo.nonTaxRate;
 const opTaxRateAt=d=>opTaxInfo(d,false).rate;
 const dated=(kind,d)=>all.filter(r=>r.kind==='settings'&&r.payload.subtype===kind&&r.work_date<=d).at(-1)?.payload||{};
 const opRate=d=>num(dated('op_rate',d).hourly??settings.op_hourly);
 const hhRate=d=>{let r=dated('hh_rate',d);return {facility:num(r.facility??settings.facility_rate),home:num(r.home??settings.home_rate),mileage:num(r.mileage??settings.mileage_deduction)}};
 const days=new Map, weekSeen=new Map, op=new Map, hhDetails=[];
 function at(d){if(!days.has(d))days.set(d,blank());return days.get(d)}
 for(const r of all){const d=r.work_date,p=r.payload,a=at(d);
  if(r.kind==='op'){
   op.set(d,r);const b=has(p.booked),s=has(p.completed),off=p.status==='Unpaid off',hol=p.status==='Paid holiday';
   if(b)a.booked+=num(p.booked);if(s)a.seen+=num(p.completed);
   if(b&&s){a.matchedBooked+=num(p.booked);a.matchedSeen+=num(p.completed);a.cancelled+=Math.max(0,num(p.booked)-num(p.completed))}
   const hours=has(p.paid_hours_override)?num(p.paid_hours_override):off?0:hol&&d<=asOf?num(settings.holiday_hours):s?(p.status==='PT clinic'?num(settings.daily_hours)/2:num(settings.daily_hours)):0;
   const wage=hours*opRate(d),ot=hol?0:Math.min(hours,Math.max(0,num(p.overtime_hours)))*opRate(d)*(num(settings.ot_multiplier)-1);
   a.opHours+=hours;a.opWage+=wage;a.ot+=ot;
   if(s){const w=monday(d),prev=weekSeen.get(w)||0,next=prev+num(p.completed);weekSeen.set(w,next);a.productivity+=(Math.max(0,next-settings.threshold)-Math.max(0,prev-settings.threshold))*settings.bonus_per_visit;}
   a.opExtra+=num(p.extra_bonus);
  }
  if(r.kind==='import'&&p.subtype==='bonus'){a.opExtra+=num(p.op_bonus);a.hhExtra+=num(p.hh_bonus)}
  if(r.kind==='hh'){
   const rate=hhRate(d),legacy=p.subtype==='legacy',status=String(p.status||'').toLowerCase(),completed=legacy||['completed','seen','done','visited'].includes(status),cancelled=status.includes('cancel')||status.includes('no show');
   const visits=legacy?num(p.facility)+num(p.home):completed?1:0;
   const earned=legacy?(has(p.earned)?num(p.earned):num(p.facility)*rate.facility+num(p.home)*rate.home):completed?num(p.agreed_rate??(String(p.type).toLowerCase().includes('facility')?rate.facility:rate.home)):0;
   const miles=num(p.business_miles),other=num(p.other_miles),vehicle=miles*settings.vehicle_per_mile,deduction=miles*rate.mileage;
   const mins=num(p.drive_min)+num(p.care_min)+num(p.notes_min),tax=Math.max(0,earned-deduction)*settings.hh_tax_reserve,net=earned-tax-vehicle;
   a.hhVisits+=visits;a.hhBookings+=legacy?visits:1;a.hhCanceled+=cancelled?1:0;a.hhGross+=earned;a.businessMiles+=miles;a.otherMiles+=other;a.driveMin+=num(p.drive_min);a.careMin+=num(p.care_min);a.notesMin+=num(p.notes_min);a.cash+=num(p.cash_received);a.vehicle+=vehicle;a.mileageDeduction+=deduction;a.hhExtra+=num(p.extra_bonus);
   hhDetails.push({...r,visits,earned,vehicle,deduction,tax,net,mins,netPerVisit:visits?net/visits:null,netHourly:mins?net/(mins/60):null});
  }
  if(r.kind==='expense'){
   const amount=num(p.amount),fraction=has(p.business_use)?num(p.business_use):1,share=Math.max(0,Math.min(1,fraction>1?fraction/100:fraction)),t=String(p.tax_treatment||'').toLowerCase();
   if(t.includes('tax payment'))a.taxPayments+=amount;else{const cost=amount*share;a.expenseCash+=cost;if(t.includes('deduct')&&!t.includes('non')&&!t.includes('not'))a.expenseDeduction+=cost;else if(t.includes('review'))a.review+=cost;}
  }
 }
 for(const a of days.values()){const gross=a.opWage+a.ot+a.productivity+a.opExtra;a.opTaxAccrued=gross*currentOpTaxRate;a.opNonTaxAccrued=gross*currentOpNonTaxRate;}
 // Allocate HH reserve by cumulative taxable earnings within each calendar year.
 // Expense-only days can release a previously estimated reserve; summing periods is consistent.
 let reserveYear='',taxable=0,reserved=0;
 for(const [d,a] of [...days].sort((x,y)=>x[0].localeCompare(y[0]))){const y=d.slice(0,4);if(y!==reserveYear){reserveYear=y;taxable=0;reserved=0;}taxable+=a.hhGross+a.hhExtra-a.mileageDeduction-a.expenseDeduction;const next=Math.max(0,taxable)*settings.hh_tax_reserve;a.hhTaxAccrued=next-reserved;reserved=next;}
 function finish(a){const opGross=a.opWage+a.ot+a.productivity+a.opExtra,hhGross=a.hhGross+a.hhExtra,hhTax=a.hhTaxAccrued,opTax=a.opTaxAccrued,opNonTax=a.opNonTaxAccrued,opNet=opGross-opTax-opNonTax,hhHours=(a.driveMin+a.careMin+a.notesMin)/60,net=opNet+hhGross-hhTax-a.vehicle-a.expenseCash;
 return {...a,opGross,hhGross,hhHours,opTax,opNonTax,opNet,hhTax,gross:opGross+hhGross,tax:opTax+hhTax,afterTax:opGross+hhGross-opTax-hhTax,hhNet:hhGross-hhTax-a.vehicle-a.expenseCash,net,hours:a.opHours+hhHours,netHourly:a.opHours+hhHours?net/(a.opHours+hhHours):null,opHourly:a.opHours?opGross/a.opHours:null,hhNetHourly:hhHours?(hhGross-hhTax-a.vehicle-a.expenseCash)/hhHours:null,hhNetPerVisit:a.hhVisits?(hhGross-hhTax-a.vehicle-a.expenseCash)/a.hhVisits:null,cancelRate:a.matchedBooked?a.cancelled/a.matchedBooked:null,estimatedTaxSavings:Math.min(Math.max(0,hhGross),a.mileageDeduction+a.expenseDeduction)*settings.hh_tax_reserve};}
 function sum(start,end){let a=blank();for(const [d,x] of days)if(d>=start&&d<=end)merge(a,x);return finish(a)}
 const lifetime=sum('1900-01-01','9999-12-31'),cancelRate=lifetime.cancelRate??0;
 function forecastWeek(d){
  const w=monday(d),weeklyActual=sum(w,add(w,6)),cancelRate=weeklyActual.cancelRate??lifetime.cancelRate??0;let booked=0,seen=0,expected=0,expectedHours=0,expectedWage=0;
  for(let i=0;i<7;i++){const date=add(w,i),p=op.get(date)?.payload||{},a=days.get(date)||blank(),scheduled=[0,1,2,4].includes(i),off=['Paid holiday','Unpaid off','Observation / Onboarding'].includes(p.status);
   const actual=has(p.completed),pt=p.status==='PT clinic',working=scheduled||['PT clinic','FT clinic','Extra shift'].includes(p.status)||has(p.booked),b=has(p.booked)?num(p.booked):date>=asOf&&working&&!off?num(settings.daily_bookings)*(pt?.5:1):0;
   booked+=b;seen+=a.seen;expected+=actual?num(p.completed):date>=asOf&&!off?b*(1-cancelRate):0;
   const h=has(p.paid_hours_override)||actual||a.opHours?num(a.opHours):date>=asOf&&p.status==='Paid holiday'?num(settings.holiday_hours):date>=asOf&&working&&!off?num(settings.daily_hours)*(pt?.5:1):0; expectedHours+=h;expectedWage+=h*opRate(date);
  }
  return {booked,seen,expected,cancelRate,expectedHours,expectedWage,toBonus:Math.max(0,settings.threshold+1-seen),projectedToBonus:Math.max(0,settings.threshold+1-Math.round(expected)),bonus:Math.max(0,Math.round(expected)-settings.threshold)*settings.bonus_per_visit,actual:sum(w,add(w,6))};
 }
 return {settings,opTaxInfo,opTaxRateAt,currentOpTaxRate,currentOpNetRatio,currentOpNonTaxRate,opRate,hhRate,days,op,all,hhDetails,sum,period,lifetime,forecastWeek,cancelRate};
}
// Read-only analytics. Totals use weighted denominators, not averages of daily percentages.
const ratio=(n,d)=>d>0?n/d:null;
const dayCount=(a,b)=>Math.max(0,Math.round((day(b)-day(a))/86400000)+1);
function analytics(model,selected,scope='month',asOf=today()){
 const [start,end]=period(selected,scope),r=model.sum(start,end>asOf?asOf:end),year=selected.slice(0,4);
 const hourly=[{label:'OP',gross:ratio(r.opGross,r.opHours),net:ratio(r.opNet,r.opHours),hours:r.opHours},{label:'HH',gross:ratio(r.hhGross,r.hhHours),net:r.hhNetHourly,hours:r.hhHours}];
 const months=Array.from({length:12},(_,i)=>{const d=year+'-'+String(i+1).padStart(2,'0')+'-01',x=model.sum(...period(d,'month'));return {month:d,gross:x.gross,net:x.net,op:x.opGross,hh:x.hhGross,tax:x.tax,hhCosts:x.vehicle+x.expenseCash};});
 const years=[...new Set([...model.all.filter(x=>x.kind!=='settings').map(x=>x.work_date.slice(0,4)),year])].sort().map(y=>{let x=model.sum(y+'-01-01',y+'-12-31');return {year:y,gross:x.gross,net:x.net,op:x.opGross,hh:x.hhGross};});
 const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((label,i)=>({label,i,booked:0,seen:0,cancelled:0,days:0,hours:0}));
 for(const [d,row] of model.days){if(d<start||d>end||!model.op.has(d))continue;let k=weekdays[(day(d).getUTCDay()+6)%7];if(has(model.op.get(d).payload.booked)&&has(model.op.get(d).payload.completed)){k.booked+=row.matchedBooked;k.seen+=row.matchedSeen;k.cancelled+=row.cancelled;k.days++;}k.hours+=row.opHours;}
 weekdays.forEach(k=>{k.rate=ratio(k.cancelled,k.booked);k.averageSeen=ratio(k.seen,k.days)});
 const groups=['Facility','Individual home','Legacy / other'].map(label=>({label,visits:0,bookings:0,cancelled:0,gross:0,net:0,vehicle:0,tax:0,miles:0,mins:0}));
 for(const h of model.hhDetails){if(h.work_date<start||h.work_date>end||h.work_date>asOf)continue;let label=h.payload.subtype==='legacy'?'Legacy / other':String(h.payload.type||'').toLowerCase().includes('facility')?'Facility':/home/i.test(h.payload.type||'')?'Individual home':'Legacy / other',g=groups.find(x=>x.label===label);g.visits+=h.visits;g.bookings+=h.payload.subtype==='legacy'?h.visits:1;g.cancelled+=/cancel|no show/i.test(h.payload.status||'')?1:0;g.gross+=h.earned;g.net+=h.net;g.vehicle+=h.vehicle;g.tax+=h.tax;g.miles+=num(h.payload.business_miles);g.mins+=h.mins;}
 for(const g of groups){g.netPerVisit=ratio(g.net,g.visits);g.grossPerVisit=ratio(g.gross,g.visits);g.netHourly=ratio(g.net,g.mins/60);g.milesPerVisit=ratio(g.miles,g.visits);g.minutesPerVisit=ratio(g.mins,g.visits);}
 return {r,start,end,hourly,months,years,weekdays,groups};
}
function goalPlan(model,selected,assumptions={},asOf=today()){
 const s=model.settings,y=selected.slice(0,4),start=y+'-01-01',end=y+'-12-31',cutoff=selected<asOf?selected:asOf;
 const earned=model.sum(start,cutoff),history=model.sum('1900-01-01',cutoff),futureStart=cutoff<start?start:add(cutoff,1),remainingWeeks=dayCount(futureStart,end)/7;
 const cancel=history.cancelRate??0,weeklyVisits=num(s.daily_bookings)*4*(1-cancel),opWeeklyGross=4*num(s.daily_hours)*model.opRate(cutoff)+Math.max(0,Math.round(weeklyVisits)-num(s.threshold))*num(s.bonus_per_visit),opWeeklyNet=opWeeklyGross*(1-model.currentOpTaxRate);
 const hhHistory=model.hhDetails.filter(h=>h.work_date<=cutoff&&h.visits>0),first=hhHistory[0]?.work_date,hhObserved=first?model.sum(first,cutoff):null,hhWeeks=first?Math.max(1,dayCount(first,cutoff)/7):0;
 const hhWeeklyGross=hhWeeks?hhObserved.hhGross/hhWeeks:0,hhWeeklyNet=hhWeeks?hhObserved.hhNet/hhWeeks:0,hhWeeklyVisits=hhWeeks?hhObserved.hhVisits/hhWeeks:0;
 const basis=assumptions.goal_basis==='gross'?'gross':'net',target=Math.max(0,num(assumptions.annual_goal)),actual=basis==='gross'?earned.gross:earned.net,weekly=basis==='gross'?opWeeklyGross+hhWeeklyGross:opWeeklyNet+hhWeeklyNet;
 const projected=actual+weekly*remainingWeeks,remainingGap=Math.max(0,target-projected),rate=Math.max(0,num(assumptions.goal_visit_rate??model.hhRate(cutoff).home)),miles=Math.max(0,num(assumptions.goal_visit_miles??(hhObserved?.hhVisits?hhObserved.businessMiles/hhObserved.hhVisits:10))),minutes=Math.max(0,num(assumptions.goal_visit_minutes??(hhObserved?.hhVisits?hhObserved.hhHours*60/hhObserved.hhVisits:60))),deduction=miles*model.hhRate(cutoff).mileage;
 const extraNet=rate-Math.max(0,rate-deduction)*s.hh_tax_reserve-miles*s.vehicle_per_mile,perVisit=basis==='gross'?rate:extraNet,extraVisits=target&&remainingWeeks>0&&perVisit>0?Math.ceil(remainingGap/(remainingWeeks*perVisit)):null;
 return {year:y,cutoff,remainingWeeks,actual,projected,target,basis,remainingGap,remainingToGoal:Math.max(0,target-actual),progress:target?actual/target:null,projectedProgress:target?projected/target:null,opWeeklyGross,opWeeklyNet,hhWeeklyGross,hhWeeklyNet,hhWeeklyVisits,weeklyVisits,cancel,rate,miles,minutes,extraNet,extraVisits,extraHours:extraVisits===null?null:extraVisits*minutes/60,hhHistoryWeeks:hhWeeks};
}
function rawCSV(records){
 const base=['id','work_date','kind'],keys=[...new Set(records.flatMap(r=>Object.keys(r.payload||{})))].sort();
 const clean=v=>{if(v==null)return '""';if(typeof v==='object')v=JSON.stringify(v);if(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+@-]/.test(v))v="'"+v;return '"'+String(v).replace(/"/g,'""')+'"';};
 return '\uFEFF'+[base.concat(keys.map(k=>'payload.'+k)),...records.map(r=>base.map(k=>r[k]).concat(keys.map(k=>r.payload?.[k])))].map(row=>row.map(clean).join(',')).join('\r\n');
}
// Dependency-free Excel export: inline strings prevent spreadsheet-formula injection.
// ZIP entries are stored (uncompressed); no income data leaves the browser.
function excelBackup(records){
 const encoder=new TextEncoder(),escapeXML=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const sheets=[['All records',records],['Outpatient',records.filter(r=>r.kind==='op')],['Home Health',records.filter(r=>r.kind==='hh')],['Expenses',records.filter(r=>r.kind==='expense')],['Pay and tax settings',records.filter(r=>r.kind==='settings')],['OP paychecks',records.filter(r=>r.kind==='import'&&r.payload?.subtype==='paycheck')],['HH payments',records.filter(r=>r.kind==='import'&&r.payload?.subtype==='hh_payment')],['Other records',records.filter(r=>!['op','hh','expense','settings'].includes(r.kind)&&!['paycheck','hh_payment'].includes(r.payload?.subtype))]];
 function col(n){let x='';for(n++;n;n=Math.floor((n-1)/26))x=String.fromCharCode(65+(n-1)%26)+x;return x;}
 function sheet(rows){
  const base=['id','work_date','kind'],keys=[...new Set(rows.flatMap(r=>Object.keys(r.payload||{})))].sort(),matrix=[base.concat(keys.map(k=>'payload.'+k)),...rows.map(r=>base.map(k=>r[k]).concat(keys.map(k=>r.payload?.[k])))];
  const cells=matrix.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,k)=>{const ref=col(k)+(i+1);if(v===null||v===undefined)return '';if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+ref+'"><v>'+v+'</v></c>';if(typeof v==='boolean')return '<c r="'+ref+'" t="b"><v>'+(v?1:0)+'</v></c>';if(typeof v==='object')v=JSON.stringify(v);return '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+escapeXML(v)+'</t></is></c>';}).join('')+'</row>').join('');
  return xml+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>'+cells+'</sheetData><autoFilter ref="A1:'+col(matrix[0].length-1)+matrix.length+'"/></worksheet>';
 }
 const files={'[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>',
 '_rels/.rels':xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':xml+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets.map(([name],i)=>'<sheet name="'+escapeXML(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>',
 'xl/_rels/workbook.xml.rels':xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>'};
 sheets.forEach(([,rows],i)=>files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(rows));
 const crc32=buf=>{let c=0xffffffff;for(const b of buf){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const make=(n,write)=>{let a=new Uint8Array(n),v=new DataView(a.buffer);write((o,x)=>v.setUint16(o,x,true),(o,x)=>v.setUint32(o,x,true));return a};
 const parts=[],central=[];let offset=0,csize=0;
 for(const [name,value] of Object.entries(files)){const n=encoder.encode(name),b=encoder.encode(value),crc=crc32(b);
  const local=make(30,(u,w)=>{w(0,0x04034b50);u(4,20);u(6,0x800);u(12,33);w(14,crc);w(18,b.length);w(22,b.length);u(26,n.length)});
  const dir=make(46,(u,w)=>{w(0,0x02014b50);u(4,20);u(6,20);u(8,0x800);u(14,33);w(16,crc);w(20,b.length);w(24,b.length);u(28,n.length);w(42,offset)});
  parts.push(local,n,b);central.push(dir,n);offset+=local.length+n.length+b.length;csize+=dir.length+n.length;
 }
 const count=Object.keys(files).length,footer=make(22,(u,w)=>{w(0,0x06054b50);u(8,count);u(10,count);w(12,csize);w(16,offset)});
 const out=new Uint8Array(offset+csize+footer.length);let pos=0;for(const chunk of [...parts,...central,footer]){out.set(chunk,pos);pos+=chunk.length}return out;
}
const api={create,defaults,num,has,add,monday,today,period,day,iso,analytics,goalPlan,rawCSV,excelBackup};if(typeof module!=='undefined')module.exports=api;else root.IncomeModel=api;
})(typeof window!=='undefined'?window:globalThis);
