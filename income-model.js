(function(root){
'use strict';
const defaults={op_hourly:34,threshold:63,bonus_per_visit:25,daily_bookings:18,daily_hours:10,ot_multiplier:1.5,holiday_hours:10,hh_tax_reserve:.4,vehicle_per_mile:.35,facility_rate:50,home_rate:55,mileage_deduction:.76,op_tax_reserve:.25};
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const has=v=>v!==null&&v!==undefined&&v!=='';
const day=(d)=>new Date(d+'T12:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const add=(d,n)=>{let x=day(d);x.setUTCDate(x.getUTCDate()+n);return iso(x)};
const monday=d=>add(d,-((day(d).getUTCDay()+6)%7));
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const period=(d,p)=>{const m=d.slice(0,7),y=d.slice(0,4);return p==='day'?[d,d]:p==='week'?[monday(d),add(monday(d),6)]:p==='month'?[m+'-01',iso(new Date(Date.UTC(+y,+m.slice(5),0,12)))]:p==='year'?[y+'-01-01',y+'-12-31']:['1900-01-01','9999-12-31']};
const blank=()=>({booked:0,seen:0,matchedBooked:0,matchedSeen:0,cancelled:0,opHours:0,opWage:0,ot:0,productivity:0,opExtra:0,hhExtra:0,hhGross:0,hhVisits:0,hhBookings:0,hhCanceled:0,businessMiles:0,otherMiles:0,driveMin:0,careMin:0,notesMin:0,cash:0,vehicle:0,mileageDeduction:0,expenseCash:0,expenseDeduction:0,review:0,taxPayments:0});
const merge=(a,b)=>{for(const k of Object.keys(blank()))a[k]+=num(b[k]);return a};
function create(records,asOf=today()){
 const all=records.slice().sort((a,b)=>a.work_date.localeCompare(b.work_date));
 const settings={...defaults,...(all.find(r=>r.kind==='settings'&&r.payload.subtype==='defaults')?.payload||{})};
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
   const miles=num(p.business_miles),other=num(p.other_miles),vehicle=(miles+other)*settings.vehicle_per_mile,deduction=miles*rate.mileage;
   const mins=num(p.drive_min)+num(p.care_min)+num(p.notes_min),tax=Math.max(0,earned-deduction)*settings.hh_tax_reserve,net=earned-tax-vehicle;
   a.hhVisits+=visits;a.hhBookings+=legacy?visits:1;a.hhCanceled+=cancelled?1:0;a.hhGross+=earned;a.businessMiles+=miles;a.otherMiles+=other;a.driveMin+=num(p.drive_min);a.careMin+=num(p.care_min);a.notesMin+=num(p.notes_min);a.cash+=num(p.cash_received);a.vehicle+=vehicle;a.mileageDeduction+=deduction;a.hhExtra+=num(p.extra_bonus);
   hhDetails.push({...r,visits,earned,vehicle,deduction,tax,net,mins,netPerVisit:visits?net/visits:null,netHourly:mins?net/(mins/60):null});
  }
  if(r.kind==='expense'){
   const amount=num(p.amount),fraction=has(p.business_use)?num(p.business_use):1,share=Math.max(0,Math.min(1,fraction>1?fraction/100:fraction)),t=String(p.tax_treatment||'').toLowerCase();
   if(t.includes('tax payment'))a.taxPayments+=amount;else{const cost=amount*share;a.expenseCash+=cost;if(t.includes('deduct')&&!t.includes('non')&&!t.includes('not'))a.expenseDeduction+=cost;else if(t.includes('review'))a.review+=cost;}
  }
 }
 function finish(a){const opGross=a.opWage+a.ot+a.productivity+a.opExtra,hhGross=a.hhGross+a.hhExtra,hhTax=Math.max(0,hhGross-a.mileageDeduction-a.expenseDeduction)*settings.hh_tax_reserve,opTax=opGross*settings.op_tax_reserve,hhHours=(a.driveMin+a.careMin+a.notesMin)/60,net=opGross+hhGross-opTax-hhTax-a.vehicle-a.expenseCash;
 return {...a,opGross,hhGross,hhHours,opTax,hhTax,gross:opGross+hhGross,tax:opTax+hhTax,afterTax:opGross+hhGross-opTax-hhTax,hhNet:hhGross-hhTax-a.vehicle-a.expenseCash,net,hours:a.opHours+hhHours,netHourly:a.opHours+hhHours?net/(a.opHours+hhHours):null,opHourly:a.opHours?opGross/a.opHours:null,hhNetHourly:hhHours?(hhGross-hhTax-a.vehicle-a.expenseCash)/hhHours:null,hhNetPerVisit:a.hhVisits?(hhGross-hhTax-a.vehicle-a.expenseCash)/a.hhVisits:null,cancelRate:a.matchedBooked?a.cancelled/a.matchedBooked:null,estimatedTaxSavings:Math.min(Math.max(0,hhGross),a.mileageDeduction+a.expenseDeduction)*settings.hh_tax_reserve};}
 function sum(start,end){let a=blank();for(const [d,x] of days)if(d>=start&&d<=end)merge(a,x);return finish(a)}
 const lifetime=sum('1900-01-01','9999-12-31'),cancelRate=lifetime.cancelRate??0;
 function forecastWeek(d){
  const w=monday(d);let booked=0,seen=0,expected=0,expectedHours=0,expectedWage=0;
  for(let i=0;i<7;i++){const date=add(w,i),p=op.get(date)?.payload||{},a=days.get(date)||blank(),scheduled=[0,1,2,4].includes(i),off=['Paid holiday','Unpaid off'].includes(p.status);
   const actual=has(p.completed),pt=p.status==='PT clinic',working=scheduled||['PT clinic','FT clinic','Extra shift'].includes(p.status)||has(p.booked),b=has(p.booked)?num(p.booked):date>=asOf&&working&&!off?num(settings.daily_bookings)*(pt?.5:1):0;
   booked+=b;seen+=a.seen;expected+=actual?num(p.completed):date>=asOf&&!off?b*(1-cancelRate):0;
   const h=has(p.paid_hours_override)||actual||a.opHours?num(a.opHours):date>=asOf&&p.status==='Paid holiday'?num(settings.holiday_hours):date>=asOf&&working&&!off?num(settings.daily_hours)*(pt?.5:1):0; expectedHours+=h;expectedWage+=h*opRate(date);
  }
  return {booked,seen,expected,cancelRate,expectedHours,expectedWage,toBonus:Math.max(0,settings.threshold+1-seen),projectedToBonus:Math.max(0,settings.threshold+1-Math.round(expected)),bonus:Math.max(0,Math.round(expected)-settings.threshold)*settings.bonus_per_visit,actual:sum(w,add(w,6))};
 }
 return {settings,opRate,hhRate,days,op,all,hhDetails,sum,period,lifetime,forecastWeek,cancelRate};
}
const api={create,defaults,num,has,add,monday,today,period,day,iso};if(typeof module!=='undefined')module.exports=api;else root.IncomeModel=api;
})(typeof window!=='undefined'?window:globalThis);
