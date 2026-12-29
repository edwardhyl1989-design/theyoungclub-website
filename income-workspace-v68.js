(async function(){
'use strict';
const $=s=>document.querySelector(s), M=window.IncomeModel,access=$('#access'),workspace=$('#workspace'),content=$('#content');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(v);
const qty=v=>v==null?'—':new Intl.NumberFormat('en-US',{maximumFractionDigits:1}).format(v);
const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
const card=(label,value,dark=false,sub='')=>'<div class="metric '+(dark?'dark':'')+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>';
const table=(headers,rows)=>'<div class="tablewrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const inp=(label,key,value,type='number',extra='')=>'<label>'+esc(label)+'<input data-field="'+key+'" type="'+type+'" value="'+esc(value)+'" '+(type==='number'?'min="0" '+(extra.includes('step=')?'':'step="any" '):'')+extra+'></label>';
const sel=(label,key,value,options)=>'<label>'+esc(label)+'<select data-field="'+key+'">'+options.map(v=>'<option '+(v===value?'selected ':'')+'value="'+esc(v)+'">'+esc(v||'Select…')+'</option>').join('')+'</select></label>';
let db,user,records=[],model,date=M.today(),period='month',page='overview',calMonth=date.slice(0,7),queue=Promise.resolve(),locked=false,nonce=0;
const pending=new Map(),failed=new Set(),drafts=new Map(),manualBusy=new Set(),hhExpanded=new Set();
let destroyInvoice;
const groups={invoice:['invoice'],overview:['overview'],entry:['entry'],performance:['op','hh'],finance:['paychecks','hhpayments','cashflow'],reports:['analytics','expenses'],planning:['forecast','simulator','goals'],settings:['settings']};
const names={invoice:'Invoice',overview:'Overview',entry:'Daily Entry',op:'Outpatient',hh:'Home Health',analytics:'Income report',paychecks:'OP Paychecks',hhpayments:'HH Payments',cashflow:'Cash Flow',forecast:'Forecast',simulator:'Simulator',goals:'Goals',expenses:'Business expenses',settings:'Settings'};
const primary=()=>Object.keys(groups).find(k=>groups[k].includes(page))||'overview';
let includeExtra=true, trendSelection=null,overviewIncomeMode='earned',forecastIncomeMode='gross';
let goalScenario=null;
let planningTaxScenario={filing:'joint',children:1,nonTax:0,spouseNonTax:0,spouseExpenses:0,job1Type:'W-2',job1Rate:0,job1Hours:0,job1Weeks:52,job2Type:'W-2',job2Rate:0,job2Hours:0,job2Weeks:52};
function spouseJobs(p){const n=k=>Math.max(0,Number(p[k])||0), jobs=[1,2].map(i=>{const type=p['job'+i+'Type']==='1099'?'1099':'W-2',rate=n('job'+i+'Rate'),hours=n('job'+i+'Hours'),weeks=Math.min(52,n('job'+i+'Weeks'));return {type,rate,hours,weeks,gross:rate*hours*weeks};});return {jobs,wages:jobs.filter(j=>j.type==='W-2').reduce((a,j)=>a+j.gross,0),self:jobs.filter(j=>j.type==='1099').reduce((a,j)=>a+j.gross,0),total:jobs.reduce((a,j)=>a+j.gross,0)};}
function spouseJobControls(){const p=planningTaxScenario,totals=spouseJobs(p), job=(i,name)=>{const k='job'+i,j=totals.jobs[i-1], number=(field,value,max)=>'<input type="number" min="0" '+(max?'max="'+max+'" ':'')+'step="any" aria-label="'+name+' '+field+'" data-field="'+k+field+'" value="'+esc(value)+'">';return '<tr><th scope="row">'+name+'</th><td><select aria-label="'+name+' tax type" data-field="'+k+'Type"><option value="W-2" '+(j.type==='W-2'?'selected':'')+'>W-2</option><option value="1099" '+(j.type==='1099'?'selected':'')+'>1099</option></select></td><td>'+number('Rate',j.rate)+'</td><td>'+number('Hours',j.hours)+'</td><td>'+number('Weeks',j.weeks,52)+'</td><td class="spouse-job-total" data-spouse-preview="job'+i+'">'+money(j.gross)+'</td></tr>';};return '<section class="spouse-jobs"><h3>Spouse · employment</h3><div class="spouse-job-scroll"><table><thead><tr><th>Job</th><th>Tax type</th><th>Hourly rate $</th><th>Paid hours / wk</th><th>Weeks / yr</th><th>Annual gross</th></tr></thead><tbody>'+job(1,'Pilates Instructor')+job(2,'Other Job')+'</tbody></table></div><div class="spouse-job-foot"><div><small>Annual W-2</small><strong data-spouse-preview="wages">'+money(totals.wages)+'</strong></div><div><small>Annual 1099</small><strong data-spouse-preview="self">'+money(totals.self)+'</strong></div><div><small>Annual spouse gross</small><strong data-spouse-preview="total">'+money(totals.total)+'</strong></div><div><small>Monthly spouse gross</small><strong data-spouse-preview="monthly">'+money(totals.total/12)+'</strong></div></div><div class="spouse-job-expense">'+inp('Annual 1099 business expenses $ (if any)','spouseExpenses',p.spouseExpenses)+'</div><p class="muted">Each job uses its own paid hours and working weeks. For 1099, enter deductible cash business expenses; these reduce taxable profit and estimated cash net. Income is included in the household estimate when married filing jointly.</p></section>';}
function refreshSpouseJobs(p){const s=spouseJobs(p), values={job1:s.jobs[0].gross,job2:s.jobs[1].gross,wages:s.wages,self:s.self,total:s.total,monthly:s.total/12};document.querySelectorAll('[data-spouse-preview]').forEach(el=>{el.textContent=money(values[el.dataset.spousePreview]);});}
function planningTaxControls(){const p=planningTaxScenario, options=[['joint','Married filing jointly'],['single','Single'],['head','Head of household'],['separate','Married filing separately (approx.)']];return spouseJobControls()+'<section class="planning-tax"><h3>Tax assumptions · 2026 US + California</h3><div class="planning-tax-fields"><label>Filing status<select data-field="filing">'+options.map(([v,l])=>'<option value="'+v+'" '+(v===p.filing?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+inp('Qualifying children under 17','children',p.children,'number','step="1"')+inp('Your annual after-tax payroll deductions $','nonTax',p.nonTax)+inp('Spouse annual after-tax payroll deductions $','spouseNonTax',p.spouseNonTax)+'</div><p class="muted">Progressive annual tax estimate, not historical paycheck withholding. Spouse W-2 and 1099 income are calculated from the employment table above. Your income and household income are shown separately; joint income tax is allocated by adjusted income share, while W-2 payroll taxes and 1099 self-employment taxes are calculated for each spouse. Default: joint filing, one qualifying child, $0 spouse income until entered.</p></section>';}
function planningTax(p,values){const s=spouseJobs(p);return window.IncomeTax2026.estimate({...values,filing:p.filing,spouseWages:s.wages,spouse1099:s.self,spouseExpenses:p.spouseExpenses,children:p.children,nonTax:values.nonTax??p.nonTax,spouseNonTax:p.spouseNonTax});}
function updatePlanningTax(p){const n=k=>Math.max(0,Number(p[k])||0);planningTaxScenario={filing:p.filing,children:n('children'),nonTax:n('nonTax'),spouseNonTax:n('spouseNonTax'),spouseExpenses:n('spouseExpenses')};for(const i of [1,2]){const k='job'+i;planningTaxScenario[k+'Type']=p[k+'Type']==='1099'?'1099':'W-2';planningTaxScenario[k+'Rate']=n(k+'Rate');planningTaxScenario[k+'Hours']=n(k+'Hours');planningTaxScenario[k+'Weeks']=Math.min(52,n(k+'Weeks'));}refreshSpouseJobs(p);}
function householdSummary(t){if(!t.joint)return '<section class="household-summary"><h3>Household income · you + spouse</h3><p class="muted">Household estimates are available with married filing jointly. Your personal estimate is shown above.</p></section>';const rate=(tax,gross)=>gross>0?pct(tax/gross):'—', lines=[['You · OP + HH',t.ownGross,t.tax,t.net],['Spouse · '+(t.spouseWages&&t.spouse1099?'W-2 + 1099':t.spouse1099?'1099':'W-2'),t.spouseGross,t.spouseTax,t.spouseNet],['Household total',t.householdGross,t.householdTax,t.householdNet]];return '<section class="household-summary"><h3>Household income · you + spouse</h3><div class="household-hero"><div><small>Annual household gross</small><strong>'+money(t.householdGross)+'</strong></div><div><small>Annual household net</small><strong>'+money(t.householdNet)+'</strong></div><div><small>Monthly household net</small><strong>'+money(t.householdNet/12)+'</strong></div></div>'+table(['Income source','Annual gross','Est. annual tax','Effective tax %','Annual net','Monthly net'],lines.map(([name,gross,tax,net])=>[name,money(gross),money(tax),rate(tax,gross),money(net),money(net/12)]))+'<p class="muted">Monthly household gross: <b>'+money(t.householdGross/12)+'</b> · Effective tax rate = estimated taxes ÷ gross, before business costs or non-tax deductions. Joint income taxes are allocated by adjusted income share, not separate tax returns; W-2 payroll taxes and self-employment tax are calculated individually.</p><details class="sim-advanced"><summary>Spouse tax breakdown</summary>'+dataRows([['Income tax (allocated federal + CA)',money(t.spouseIncomeTax)],['W-2 payroll taxes',money(t.spousePayrollTax)],['1099 self-employment tax',money(t.spouseSE)],['Additional Medicare tax',money(t.spouseAddMed)],['1099 business expenses',money(t.spouseExpenses)],['Other payroll deductions',money(t.spouseNonTax)]])+'</details></section>';}
function planningTaxRows(t){return [['Federal income tax (your share)',money(t.federalTax)],['California income tax (your share)',money(t.caTax)],['Social Security (W-2)',money(t.ss)],['Medicare (W-2)',money(t.medicare)],['CA SDI (W-2)',money(t.sdi)],['Self-employment tax (HH)',money(t.se)],['Additional Medicare tax',money(t.additionalMedicare)],['Federal marginal bracket',pct(t.federalMarginal)],['CA marginal bracket',pct(t.caMarginal)],['Taxable household income · federal',money(t.fedTaxable)]];}
const planningTaxNote='2026 rates and standard deductions; assumes full-year California residency. Includes nonrefundable qualifying child credits, W-2 payroll taxes and HH self-employment tax. HH business losses are not applied against W-2. Does not include QBI, refundable credits, itemized deductions, pretax benefit contributions, AMT or separate-filing community property rules; high-income CA credit phase-out is approximate. Mileage and other deductible expenses reduce taxable HH profit; actual vehicle cost and other expenses reduce cash net. Planning estimate only.';

let remembered={performance:'op',finance:'paychecks',reports:'analytics',planning:'forecast'},calendarOpen=true;
let viewReady=false,scrollTimer;
const viewKey=()=> 'tyc-income-view-v2:'+user.id;
function persistView(){if(!viewReady||locked||!user)return;try{localStorage.setItem(viewKey(),JSON.stringify({page,period,date,calMonth,remembered,calendarOpen,includeExtra,overviewIncomeMode,forecastIncomeMode,scrollY:window.scrollY}));}catch(e){}}
function restoreView(){try{const v=JSON.parse(localStorage.getItem(viewKey())||'null');if(!v)return 0;if(Object.values(groups).flat().includes(v.page))page=v.page;if(['day','week','month','year','all'].includes(v.period))period=v.period;if(typeof v.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&v.date>='2026-10-21'&&Number.isFinite(Date.parse(v.date)))date=v.date;calMonth=date.slice(0,7);if(typeof v.calMonth==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v.calMonth))calMonth=v.calMonth;for(const k of ['performance','finance','reports','planning'])if(groups[k].includes(v.remembered?.[k]))remembered[k]=v.remembered[k];calendarOpen=page==='overview'||(typeof v.calendarOpen==='boolean'?v.calendarOpen:page==='entry'&&window.matchMedia('(min-width: 1050px)').matches);if(typeof v.includeExtra==='boolean')includeExtra=v.includeExtra;if(['earned','actual'].includes(v.overviewIncomeMode))overviewIncomeMode=v.overviewIncomeMode;if(['gross','net'].includes(v.forecastIncomeMode))forecastIncomeMode=v.forecastIncomeMode;return Math.max(0,Number(v.scrollY)||0);}catch(e){return 0;}}
window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(persistView,100)},{passive:true});
window.addEventListener('pagehide',persistView);
function openPage(next){if(!Object.values(groups).flat().includes(next))return;const changed=page!==next;page=next;if(['performance','finance','reports','planning'].includes(primary()))remembered[primary()]=page;if(changed){calendarOpen=next==='entry'&&window.matchMedia('(min-width: 1050px)').matches;if(['paychecks','hhpayments','cashflow','overview','analytics','expenses'].includes(next))period='month';else if(['op','hh'].includes(next))period='week';trendSelection=null;}if(next==='overview')calendarOpen=true;render();if(changed)window.scrollTo(0,0);}
function dateLabel(d){return new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(M.day(d));}
function scopeLabel(){const [a,b]=page==='op'&&period==='week'?[M.monday(date),M.add(M.monday(date),6)]:M.period(date,period);return period==='all'?'All records':periodTitle()+' · '+(a===b?dateLabel(a):a+' – '+b);}
function details(title,body,open=false,source=''){return '<details class="card disclosure'+(source?' source-'+source:'')+'"'+(open?' open':'')+'><summary>'+esc(title)+'</summary><div class="disclosure-body">'+body+'</div></details>';}
function dataRows(rows){return '<dl class="stat-list">'+rows.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';}

function status(s){$('#saveStatus').textContent=s}
function meaningfulRecord(r){const p=r.payload||{};if(r.kind==='op')return ['booked','completed','status','schedule_note','paid_hours_override','overtime_hours','extra_bonus'].some(k=>M.has(p[k]));if(r.kind==='hh'){if(p.subtype==='legacy')return ['facility','home','earned','business_miles','other_miles','drive_min','care_min','notes_min','cash_received','extra_bonus'].some(k=>M.num(p[k])!==0);return M.has(p.type)||M.has(p.scheduled_time)||['completed','seen','done','visited','cancelled','canceled','no show'].includes(String(p.status||'').toLowerCase())||['agreed_rate','business_miles','other_miles','drive_min','care_min','notes_min','cash_received','extra_bonus'].some(k=>M.num(p[k])!==0)||Boolean(String(p.purpose||'').trim());}if(r.kind==='import'&&p.subtype==='bonus')return M.num(p.op_bonus)!==0||M.num(p.hh_bonus)!==0;return true;}
function filteredModel(list=records){return M.create(list.filter(meaningfulRecord))}
function rebuild(){model=filteredModel();render()}
function report(){return model.sum(...M.period(date,period))}
function visualModel(){return includeExtra?model:filteredModel(records.map(r=>['op','hh','import'].includes(r.kind)?{...r,payload:{...r.payload,extra_bonus:0,...(r.kind==='import'&&r.payload.subtype==='bonus'?{op_bonus:0,hh_bonus:0}:{})}}:r));}
function bonusToggle(){return '<div class="section-head bonus-control"><span>Additional bonuses</span><button type="button" class="secondary" data-bonus-toggle aria-pressed="'+includeExtra+'">'+(includeExtra?'Included ✓':'Excluded')+'</button></div>';}
function getRec(id){return records.find(r=>r.id===id)}

function isPaycheck(r){return r?.kind==='import'&&r.payload?.subtype==='paycheck'}
let payDraft=null,payEditId=null,payNewId=null,payDraftDirty=false,paySaving=false,payError='';
const cents=n=>Math.round(Number(n)*100);
function payValues(p){
 const g=cents(p.gross||0),n=cents(p.net||0),insurance=cents(p.insurance||0),retirement=cents(p.retirement||0),other=cents(p.other||0),match=cents(p.employer_match||0),deductions=g-n,tax=deductions-insurance-retirement-other;
 return {gross:g/100,net:n/100,insurance:insurance/100,retirement:retirement/100,other:other/100,employer_match:match/100,tax:tax/100,deductions:deductions/100,rate:g>0?tax/g:null,deductionRate:g>0?deductions/g:null,netRatio:g>0?n/g:null,hours:M.has(p.hours)?Number(p.hours):null};
}
function payDateValid(d){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(+M.day(d))&&M.iso(M.day(d))===d}
function validatePay(p){
 if(![p.start,p.end,p.pay_date].every(payDateValid))return 'Enter valid pay-period and payment dates.';
 if(p.start>p.end||p.end>p.pay_date)return 'Pay period must end on or before the payment date.';
 if(p.pay_date>M.today())return 'Enter a payment already received, not a future date.';
 if(!M.has(p.gross)||!M.has(p.net)||Number(p.gross)<=0)return 'Enter gross pay greater than zero and actual net pay.';
 if(['gross','net','insurance','retirement','other','employer_match','hours','reported_tax'].some(k=>M.has(p[k])&&(!Number.isFinite(Number(p[k]))||Number(p[k])<0||Number(p[k])>10000000)))return 'Enter valid nonnegative amounts.';
 const v=payValues(p);if(v.tax<0)return 'Net plus employee deductions cannot exceed gross. Recheck amounts or exclude reimbursements.';
 if(M.has(p.reported_tax)&&cents(p.reported_tax)!==cents(v.tax))return 'Reported tax does not reconcile. Check gross, net and deductions.';
 return '';
}
function payRecords(a='1900-01-01',b=M.today()){
 const end=b>M.today()?M.today():b;
 return records.filter(r=>isPaycheck(r)&&r.work_date>=a&&r.work_date<=end).sort((x,y)=>y.work_date.localeCompare(x.work_date)||y.id.localeCompare(x.id));
}
function payTotals(rows){
 const keys=['gross','net','insurance','retirement','other','employer_match','tax','deductions'],out=Object.fromEntries(keys.map(k=>[k,0]));let hours=0,hourNet=0,reported=0;
 for(const r of rows){const v=payValues(r.payload);for(const k of keys)out[k]+=cents(v[k]);if(v.hours>0){hours+=v.hours;hourNet+=cents(v.net)}if(M.has(r.payload.reported_tax))reported++}
 for(const k of keys)out[k]/=100;
 return {...out,count:rows.length,reported,hours,hourly:hours?hourNet/100/hours:null,rate:out.gross?out.tax/out.gross:null,deductionRate:out.gross?out.deductions/out.gross:null,netRatio:out.gross?out.net/out.gross:null};
}
function payFor(a,b){return payTotals(payRecords(a,b))}
function recentPay(asOf=M.today()){return payTotals(payRecords('1900-01-01',asOf).slice(0,6))}
function paySummaryCard(a,b){
 const t=payFor(a,b),hh=hhPaidFor(a,b);return '<section class="card paycheck-links"><div class="section-head"><h2>Actual OP paychecks</h2><button class="secondary" data-open-page="paychecks">Paychecks</button></div><div class="grid key-grid">'+card('Net received',t.count?money(t.net):'—',true)+card('Gross paid',t.count?money(t.gross):'—')+card('Payroll tax withheld*',t.count?money(t.tax):'—')+card('Insurance deducted',t.count?money(t.insurance):'—')+'</div><p class="muted">Payment-date basis · OP only · '+t.count+' paycheck(s). *Inferred unless confirmed from the pay stub. Not added to earned income.</p></section><section class="card source-hh"><div class="section-head"><h2>Actual HH payments</h2><button class="secondary" data-open-page="hhpayments">HH payments</button></div><div class="grid key-grid">'+card('HH actual deposits (before tax)',hh.count?money(hh.actual):'—',true)+card('HH payments received',qty(hh.count))+'</div><p class="muted">Payment-date basis · separate from OP and earned income.</p></section>';
}
function paycheckForm(){
 if(!payDraft)return '';const p=payDraft;
 return '<section class="card"><div class="section-head"><h2>'+(payEditId?'Edit paycheck':'Add paycheck')+'</h2><button class="secondary" type="button" id="payCancel" '+(paySaving?'disabled':'')+'>Cancel</button></div><form id="payForm" class="forms"><div class="pay-form-section">Pay period &amp; payment</div>'+inp('Period start','start',p.start,'date','required')+inp('Period end','end',p.end,'date','required')+inp('Paycheck date','pay_date',p.pay_date,'date','required max="'+M.today()+'"')+'<div class="pay-fill"><button type="button" class="secondary" id="payFill">Use saved OP gross &amp; hours</button><small>Verify against the actual pay stub.</small></div><div class="pay-form-section">Actual paycheck amounts</div>'+inp('Gross pay $','gross',p.gross,'number','required step=".01"')+inp('Actual net pay $','net',p.net,'number','required step=".01"')+inp('Paid hours (optional)','hours',p.hours,'number','step=".01"')+inp('Health insurance $','insurance',p.insurance,'number','step=".01"')+inp('Employee 401(k) $','retirement',p.retirement,'number','step=".01"')+inp('Other deductions $','other',p.other,'number','step=".01"')+inp('Employer 401(k) match $','employer_match',p.employer_match,'number','step=".01"')+inp('Total tax from pay stub (optional) $','reported_tax',p.reported_tax,'number','step=".01"')+'<div id="payPreview" class="pay-preview" aria-live="polite"></div><div class="pay-form-actions"><button class="action" type="submit" '+(paySaving?'disabled':'')+'>'+(paySaving?'Saving…':'Save paycheck')+'</button><span id="payError" role="status">'+esc(payError)+'</span></div></form></section>';
}
function paycheckPage(){
 const [a,b]=M.period(date,period),rows=payRecords(a,b),t=payTotals(rows),fmt=x=>t.count?money(x):'—',info=model.opTaxInfo();
 return '<section class="card acct-pay-summary"><div class="section-head"><div><h2>OP Paychecks · W-2</h2><small>'+esc(scopeLabel())+' · Payment date</small></div><button type="button" class="action" id="addPaycheck" '+(payDraft||paySaving?'disabled':'')+'>+ Add Paycheck</button></div><div class="acct-kpis"><div><small>Gross paid</small><strong>'+fmt(t.gross)+'</strong></div><div class="acct-primary"><small>Actual net received</small><strong>'+fmt(t.net)+'</strong></div></div>'+dataRows([['Payroll tax withheld*',fmt(t.tax)],['Non-tax employee deductions',fmt(t.insurance+t.retirement+t.other)],['Checks received',qty(t.count)]])+'<div class="acct-basis"><span>Active take-home estimate <b>'+pct(info.netRatio)+'</b> · '+(info.auto?'Auto ('+info.count+' checks)':'Manual fallback')+'</span><button class="secondary" data-open-page="settings">Settings</button></div><details class="acct-inline-detail"><summary>Deduction details</summary>'+dataRows([['Effective payroll tax',pct(t.rate)],['Total deduction rate',pct(t.deductionRate)],['Health insurance',fmt(t.insurance)],['Employee 401(k)',fmt(t.retirement)],['Employer match (not withheld)',fmt(t.employer_match)],['Other deductions',fmt(t.other)],['Actual net / paid hour',money(t.hourly)]])+'</details><small>*Inferred unless confirmed from pay stub.</small></section>'+paycheckForm()+opForecastCard()+paymentAlertsCard('OP')+opCompareCard(rows)+'<section class="card"><div class="section-head"><h2>Paycheck history</h2><span class="pill">'+rows.length+' recorded</span></div>'+(rows.length?'<div class="pay-history">'+rows.map(r=>{const x=payValues(r.payload),p=r.payload;return '<article class="pay-history-row"><div><strong>'+esc(r.work_date)+'</strong><small>Period: '+esc(p.start)+' – '+esc(p.end)+'</small><small>'+(M.has(p.reported_tax)?'Tax confirmed from stub':'Tax inferred')+'</small></div><div><small>Gross</small><b>'+money(x.gross)+'</b></div><div class="pay-net"><small>Actual net</small><b>'+money(x.net)+'</b></div><div><small>Tax</small><b>'+money(x.tax)+' · '+pct(x.rate)+'</b></div><div><small>Insurance</small><b>'+money(x.insurance)+'</b></div><div><small>401(k) / match</small><b>'+money(x.retirement)+' / '+money(x.employer_match)+'</b></div><div class="pay-row-actions"><button type="button" class="secondary" data-edit-pay="'+esc(r.id)+'">Edit</button><button type="button" class="danger" data-delete="'+esc(r.id)+'">Delete</button></div></article>'}).join('')+'</div>':'<div class="empty-state">No paychecks recorded for this period.</div>')+'</section>';
}
function paycheckRecordsCard(){
 const all=payRecords(),t=payTotals(all),sorted=[...all].sort((a,b)=>payValues(b.payload).net-payValues(a.payload).net),diff=all.length>1?payValues(all[0].payload).net-payValues(all[1].payload).net:null,prior=all.length>1?payValues(all[1].payload).net:null;
 return '<section class="card pay-all-records '+(all.length>1?'has-extrema':'')+'"><h2>Paycheck records · All time</h2><div class="grid key-grid">'+(all.length>1?card('Highest actual net',money(payValues(sorted[0].payload).net),false,sorted[0].work_date)+card('Lowest actual net',money(payValues(sorted.at(-1).payload).net),false,sorted.at(-1).work_date):'')+card('Average net / check',all.length?money(t.net/t.count):'—')+card('Latest vs previous check',diff===null?'—':(diff>0?'+':'')+money(diff),false,diff===null?'Need two checks':prior>0?pct(diff/prior):'')+card('Average effective tax',pct(t.rate))+'</div><small>All recorded OP checks, including partial checks. '+(all.length<2?'Highest/lowest appear after two checks.':'Amounts are per deposit, not normalized by hours.')+'</small></section>';
}
function bindPaychecks(){
 const show=()=>{payError='';render();$('#payForm')?.scrollIntoView({block:'nearest',behavior:'smooth'})};
 $('#addPaycheck').onclick=()=>{if(paySaving||payDraft)return;payEditId=null;payNewId=crypto.randomUUID();payDraft={start:'',end:'',pay_date:M.today(),gross:null,net:null,hours:null,insurance:0,retirement:0,other:0,employer_match:0,reported_tax:null};payDraftDirty=false;show()};
 content.querySelectorAll('[data-log-payday]').forEach(b=>b.onclick=()=>{if(paySaving||payDraft)return;const [start,end]=opPayPeriod(b.dataset.logPayday);payEditId=null;payNewId=crypto.randomUUID();payDraft={start,end,pay_date:M.today(),gross:null,net:null,hours:null,insurance:0,retirement:0,other:0,employer_match:0,reported_tax:null};payDraftDirty=false;show()});
 content.querySelectorAll('[data-edit-pay]').forEach(b=>b.onclick=()=>{if(paySaving||payDraftDirty&&!confirm('Discard unsaved paycheck changes?'))return;const r=getRec(b.dataset.editPay);if(!isPaycheck(r))return;payEditId=r.id;payDraft={...r.payload,pay_date:r.work_date};payDraftDirty=false;show()});
 const el=$('#payForm');if(!el)return;
 const preview=()=>{const p=readForm(el),v=payValues(p),error=validatePay(p);if(error){$('#payPreview').innerHTML='<small>'+esc(error)+'</small>';return}const hypothetical=M.create([...records.filter(r=>r.id!==payEditId),{id:payEditId||payNewId||'preview',kind:'import',work_date:p.pay_date,payload:{...p,subtype:'paycheck'}}]).opTaxInfo();$('#payPreview').innerHTML=dataRows([['Total deductions',money(v.deductions)],['Payroll tax '+(M.has(p.reported_tax)?'(confirmed)':'(inferred)'),money(v.tax)],['This check · payroll tax rate',pct(v.rate)],['This check · net retention',pct(v.netRatio)],['New estimated OP payroll tax after save',pct(hypothetical.rate)],['New estimated OP net retention after save',pct(hypothetical.netRatio)+(hypothetical.auto?' · Auto':' · Manual')],['Expected gross for this work period',money(opSnapshot(p,payEditId?getRec(payEditId)?.payload:null).expected_gross)],['Actual net / paid hour',money(v.hours>0?v.net/v.hours:null)],['Total retirement incl. match',money(v.retirement+v.employer_match)]])};
 el.oninput=()=>{payDraft=readForm(el);payDraftDirty=true;payError='';$('#payError').textContent='';preview()};
 $('#payCancel').onclick=()=>{if(paySaving||payDraftDirty&&!confirm('Discard unsaved paycheck changes?'))return;payDraft=null;payEditId=null;payDraftDirty=false;payError='';render()};
 $('#payFill').onclick=()=>{const p=readForm(el);if(!payDateValid(p.start)||!payDateValid(p.end)||p.start>p.end){$('#payError').textContent='Select the pay-period dates first.';return}const r=model.sum(p.start,p.end);el.querySelector('[data-field="gross"]').value=r.opGross.toFixed(2);el.querySelector('[data-field="hours"]').value=r.opHours.toFixed(2);el.oninput()};
 el.onsubmit=e=>{e.preventDefault();if(paySaving||locked)return;const p=readForm(el),error=validatePay(p);if(error){$('#payError').textContent=error;return}
 const same=records.some(r=>isPaycheck(r)&&r.id!==payEditId&&r.work_date===p.pay_date&&r.payload.start===p.start&&r.payload.end===p.end&&cents(r.payload.gross)===cents(p.gross)&&cents(r.payload.net)===cents(p.net));
 if(same&&!confirm('An identical paycheck exists. Save a separate check anyway?'))return;
 const payDate=p.pay_date;delete p.pay_date;const existing=payEditId?getRec(payEditId):null;if(payEditId&&!existing){$('#payError').textContent='Paycheck not found. Cancel and reopen.';return}
 const record={...(existing||{id:payNewId||=crypto.randomUUID(),kind:'import',user_id:user.id}),work_date:payDate,payload:{...p,...opSnapshot(p,existing?.payload),subtype:'paycheck'}};
 paySaving=true;payDraft={...p,pay_date:payDate};payDraftDirty=true;payError='';render();
 queue=queue.catch(()=>{}).then(async()=>{if(locked)return;const {data,error}=await db.from('tyc_income_records').upsert({...record,updated_at:new Date().toISOString()},{onConflict:'id'}).select('id').single();if(error||data?.id!==record.id)throw Error('Save not confirmed');if(locked)return;const i=records.findIndex(r=>r.id===record.id);if(i<0)records.push(record);else records[i]=record;paySaving=false;payDraft=null;payEditId=null;payDraftDirty=false;payError='';if(page==='paychecks'){date=payDate;calMonth=date.slice(0,7)}rebuild();status('Paycheck saved ✓')}).catch(()=>{paySaving=false;payError='Save failed. Entries retained; please retry.';if(!locked){render();status(payError)}});
 };
 preview();if(paySaving)el.querySelectorAll('input,button').forEach(x=>x.disabled=true);
}


function paymentDelta(expected,actual){
 const delta=Math.round((actual-expected)*100)/100,limit=Math.max(M.num(model.settings.alert_dollars),Math.abs(expected)*M.num(model.settings.alert_percent)/100);
 return {delta,label:Math.abs(delta)<=limit?'Matched':delta<0?'Underpaid':'Overpaid',tone:Math.abs(delta)<=limit?'matched':delta<0?'underpaid':'overpaid'};
}

function opPayPeriod(d){return [M.add(d,-18),M.add(d,-5)]}
function opForecastForPayday(d){
 const [start,end]=opPayPeriod(d),today=M.today(),r=model.sum(start,end),info=model.opTaxInfo();
 let extra=0,extraBonus=0,plannedHours=0;
 for(let w=M.monday(start);w<=end;w=M.add(w,7)){
  const fw=model.forecastWeek(w);let expectedVisits=0;
  for(let i=0;i<7;i++){
   const day=M.add(w,i);if(day<start||day>end||day<today)continue;
   const p=model.op.get(day)?.payload||{},actual=model.sum(day,day),scheduled=[0,1,2,4].includes(i),pt=p.status==='PT clinic',off=p.status==='Unpaid off',holiday=p.status==='Paid holiday',working=scheduled||['PT clinic','FT clinic','Extra shift'].includes(p.status)||M.has(p.booked);
   if(M.has(p.completed)||off)continue;
   const hours=M.has(p.paid_hours_override)?M.num(p.paid_hours_override):holiday?M.num(model.settings.holiday_hours):working?M.num(model.settings.daily_hours)*(pt?.5:1):0;
   const added=Math.max(0,hours-actual.opHours);plannedHours+=added;extra+=added*model.opRate(day);
   if(!holiday&&working){const booked=M.has(p.booked)?M.num(p.booked):M.num(model.settings.daily_bookings)*(pt?.5:1);expectedVisits+=booked*(1-fw.cancelRate)}
  }
  if(expectedVisits>0)extraBonus+=Math.max(0,Math.max(0,Math.round(fw.seen+expectedVisits)-model.settings.threshold)*model.settings.bonus_per_visit-fw.actual.productivity);
 }
 const gross=r.opGross+extra+extraBonus,tax=gross*info.rate,deductions=gross*info.nonTaxRate;
 return {d,start,end,gross,tax,deductions,net:gross*info.netRatio,hours:r.opHours+plannedHours,plannedHours,forecast:extra>0||extraBonus>0,auto:info.auto,count:info.count,netRatio:info.netRatio};
}
function nextOPForecasts(){
 const today=M.today(),pays=payRecords(),future=[],overdue=[];
 for(let d=PAYDAY_FIRST;d<=M.add(today,35);d=M.add(d,14)){
  const [a,b]=opPayPeriod(d);
  if(pays.some(x=>x.work_date===d||(x.payload.start===a&&x.payload.end===b)))continue;
  if(d<today){if(model.sum(a,b).opGross>0)overdue.push(d)}
  else if(future.length<2)future.push(d);
 }
 return [...overdue.slice(-2),...future].map(opForecastForPayday);
}
function paymentPair(expected,actual,expectedLabel='Expected net',actualLabel='Actual net'){
 const max=Math.max(1,Math.abs(expected),Math.abs(actual??0));
 return '<div class="payment-pair">'+[[expectedLabel,expected,'expected'],[actualLabel,actual,'received']].map(([label,value,tone])=>'<div><span>'+esc(label)+'</span><b>'+money(value)+'</b><div class="payment-pair-track"><i class="'+tone+'" style="width:'+Math.max(0,Math.min(100,(value??0)/max*100))+'%"></i></div></div>').join('')+'</div>';
}
function opForecastCard(compact=false){
 const upcoming=nextOPForecasts(),today=M.today(),list=compact?upcoming.filter(x=>x.d>=today).slice(0,1):upcoming;
 return '<section class="card paycheck-forecast-card"><div class="section-head"><h2>OP · Expected paychecks</h2>'+(compact?'<button class="secondary" data-open-payments="paychecks">OP Paychecks</button>':'<span class="pill">Every other Friday</span>')+'</div>'+(list.length?list.map(x=>'<article class="pay-period-card"><div class="section-head"><strong>Payday '+esc(x.d)+'</strong><span class="payment-badge '+(x.d<today?'underpaid':'pending')+'">'+(x.d<today?'Not recorded':x.d===today?'Due today':'Upcoming')+'</span></div><small>Work period '+esc(x.start)+' – '+esc(x.end)+'</small><div class="pay-preview-hero"><small>Estimated take-home</small><strong>'+money(x.net)+'</strong></div>'+dataRows([['Expected gross',money(x.gross)],['Estimated tax · '+pct(model.currentOpTaxRate),money(x.tax)],['Estimated non-tax deductions',money(x.deductions)],['Estimated net retention',pct(x.netRatio)]])+ '<small>'+(x.auto?'Based on '+x.count+' recent actual paycheck(s), weighted by gross.':'Manual tax fallback; non-tax deductions not estimated.')+' '+(x.forecast?'Includes expected future scheduled hours/visits.':'Based on saved work records.')+'</small>'+(!compact&&x.d<=today?'<div class="pay-row-actions"><button class="action" data-log-payday="'+esc(x.d)+'">Record received check</button></div>':'')+'</article>').join(''):'<p class="muted">No upcoming paychecks in range.</p>')+'<small>Dates follow the payroll schedule; confirm the period with your pay stub. Estimates are not guaranteed deposits.</small></section>';
}

function opSnapshot(p,previous=null){
 if(previous&&previous.start===p.start&&previous.end===p.end&&M.has(previous.expected_gross)&&M.has(previous.expected_tax))return {expected_gross:previous.expected_gross,expected_tax:previous.expected_tax,expected_at:previous.expected_at};
 const existing=records.find(r=>isPaycheck(r)&&r.payload.start===p.start&&r.payload.end===p.end&&M.has(r.payload.expected_gross)&&M.has(r.payload.expected_tax));
 if(existing)return opSnapshot(p,existing.payload);
 const r=model.sum(p.start,p.end);return {expected_gross:r.opGross,expected_tax:r.opGross*model.currentOpTaxRate,expected_at:M.today()};
}
function opReconciliation(rows){
 const groups=new Map(),wanted=new Set(rows.map(r=>r.payload.start+'|'+r.payload.end));
 for(const r of payRecords()){const p=r.payload,k=p.start+'|'+p.end;if(!wanted.has(k))continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return [...groups.values()].map(list=>{
 const p=list[0].payload,total=payTotals(list),gross=model.sum(p.start,p.end).opGross,g=paymentDelta(gross,total.gross);
 return {start:p.start,end:p.end,gross,actualGross:total.gross,actualNet:total.net,actualRate:total.rate,nonTax:total.insurance+total.retirement+total.other,g,count:list.length,paidDates:[...new Set(list.map(r=>r.work_date))].sort()};
 });
}
function opCompareCard(rows){
 const r=opReconciliation(rows);
 return '<section class="card"><div class="section-head"><h2>Gross pay verification</h2><span class="pill">Work periods of selected checks</span></div>'+(r.length?table(['Work period','Expected gross','Paid gross','Difference','Status'],r.map(x=>[x.start+' – '+x.end,money(x.gross),money(x.actualGross),money(x.g.delta),x.g.label==='Matched'?'Matched':'Review'])):'<div class="empty-state">No paycheck to verify in this period.</div>')+'<small>Expected gross uses current saved work records; actual net calibrates estimated take-home, not discrepancy alerts.</small></section>';
}
function isHHReceipt(r){return r?.kind==='import'&&r.payload?.subtype==='hh_payment'}
function hhReceipts(){return records.filter(isHHReceipt).sort((a,b)=>b.work_date.localeCompare(a.work_date))}
function hhPaidFor(a,b){const rows=hhReceipts().filter(r=>r.payload.received===true&&r.payload.pay_date>=a&&r.payload.pay_date<=b&&r.payload.pay_date<=M.today());return {count:rows.length,actual:rows.reduce((n,r)=>n+cents(r.payload.actual),0)/100}}
function hhVisitAmount(h){return Math.round((M.num(h.earned)+M.num(h.payload.extra_bonus))*100)/100}
function hhUnlinked(excludeId=null){const used=new Set(hhReceipts().filter(r=>r.id!==excludeId).flatMap(r=>r.payload.visit_ids||[]));return model.hhDetails.filter(h=>h.visits>0&&h.work_date<=M.today()&&!used.has(h.id)).sort((a,b)=>b.work_date.localeCompare(a.work_date))}
// HH invoices: work on days 1–15 is processed on next month's 10th;
 // work on days 16–end is processed on next month's 25th.
function hhScheduledDate(d){
 const n=M.day(d);n.setUTCDate(1);n.setUTCMonth(n.getUTCMonth()+1);n.setUTCDate(Number(d.slice(-2))<=15?10:25);return M.iso(n);
}
function hhInvoicePeriod(d){
 if(!d||!['10','25'].includes(d.slice(-2)))return null;
 const prev=M.day(d);prev.setUTCDate(0);const last=M.iso(prev),month=last.slice(0,7);
 return d.endsWith('-10')?[month+'-01',month+'-15']:[month+'-16',last];
}
function hhSelectedDue(ids){
 const dates=[...new Set(ids.map(id=>model.hhDetails.find(h=>h.id===id)?.work_date).filter(Boolean).map(hhScheduledDate))];
 return dates.length===1?dates[0]:null;
}
function hhReceiptDue(p){return p.due||hhSelectedDue(p.visit_ids||[])}
// Received or manually linked visits never get counted a second time.
function hhDepositSchedule(){
 const byDate=new Map();
 const at=d=>{if(!byDate.has(d))byDate.set(d,{d,linked:0,unlinked:0,visitIds:[],linkedCount:0,expected:0});return byDate.get(d)};
 for(const h of hhUnlinked()){const x=at(hhScheduledDate(h.work_date));x.unlinked+=cents(hhVisitAmount(h));x.visitIds.push(h.id)}
 for(const r of hhReceipts().filter(r=>!r.payload.received)){const p=r.payload,x=at(hhReceiptDue(p)||'');x.linked+=cents(M.num(p.expected));x.linkedCount++}
 return [...byDate.values()].map(x=>({...x,expected:(x.linked+x.unlinked)/100,linked:x.linked/100,unlinked:x.unlinked/100})).sort((a,b)=>a.d.localeCompare(b.d));
}
function hhDueFor(a,b,schedule=hhDepositSchedule()){return schedule.filter(x=>x.d&&x.d>=a&&x.d<=b).reduce((n,x)=>n+cents(x.expected),0)/100}
function hhExpected(p){return Math.round(((p.visit_ids||[]).reduce((n,id)=>n+hhVisitAmount(model.hhDetails.find(x=>x.id===id)||{payload:{}}),0)+M.num(p.adjustment))*100)/100}
function hhBaseline(p,prior){
 const ids=[...(p.visit_ids||[])].sort().join('|'),priorIds=[...(prior?.visit_ids||[])].sort().join('|');
 return prior&&ids===priorIds&&M.num(p.adjustment)===M.num(prior.adjustment)&&M.has(prior.expected)?{expected:prior.expected,expected_at:prior.expected_at}:{expected:hhExpected(p),expected_at:M.today()};
}
function hhReceiptState(r){const p=r.payload;if(!p.received)return {label:hhReceiptDue(p)&&hhReceiptDue(p)<M.today()?'Overdue':'Pending',tone:hhReceiptDue(p)&&hhReceiptDue(p)<M.today()?'underpaid':'pending',delta:null};return paymentDelta(M.num(p.expected),M.num(p.actual))}
let hhDraft=null,hhEditId=null,hhNewId=null,hhDirty=false,hhSaving=false,hhError='';
function validateHHReceipt(p){
 if(!String(p.company||'').trim())return 'Enter the staffing company.';
 if(p.due&&!payDateValid(p.due))return 'Enter a valid due date.';
 if(!p.due&&(p.visit_ids||[]).length&&!hhSelectedDue(p.visit_ids))return 'Select visits from one invoice period or enter an explicit payment date.';
 if(p.received&&(!payDateValid(p.pay_date)||p.pay_date>M.today()||!M.has(p.actual)||!Number.isFinite(Number(p.actual))||Number(p.actual)<0))return 'Enter a valid received date and deposit amount.';
 if(!(p.visit_ids||[]).length&&!M.has(p.adjustment))return 'Select completed visits or enter an expected adjustment.';
 if(M.has(p.adjustment)&&(!Number.isFinite(Number(p.adjustment))||Number(p.adjustment)<0))return 'Enter a nonnegative expected adjustment.';
 const available=new Set(hhUnlinked(hhEditId).map(h=>h.id));if((p.visit_ids||[]).some(id=>!available.has(id)))return 'One or more visits are unavailable or already linked to another payment.';
 if(p.received&&(p.visit_ids||[]).some(id=>model.hhDetails.find(h=>h.id===id)?.work_date>p.pay_date))return 'Payment date cannot precede selected visits.';
 return '';
}
function hhReceiptForm(){
 if(!hhDraft)return '';const p=hhDraft,choices=hhUnlinked(hhEditId);
 return '<section class="card"><div class="section-head"><h2>'+(hhEditId?'Edit HH payment':'Add HH payment')+'</h2><button class="secondary" id="hhPayCancel" type="button" '+(hhSaving?'disabled':'')+'>Cancel</button></div><form id="hhPayForm" class="forms">'+inp('Staffing company','company',p.company,'text','required')+inp('Payment date override (optional)','due',p.due,'date')+sel('Payment status','state',p.received?'Received':'Pending',['Pending','Received'])+inp('Actual payment date','pay_date',p.pay_date,'date','max="'+M.today()+'"')+inp('Actual deposit (before your taxes) $','actual',p.actual,'number','step=".01"')+inp('Additional expected pay / bonus $','adjustment',p.adjustment,'number','step=".01"')+'<div class="payment-visit-picker"><strong>Completed visits included in this payment</strong><small>Automatic processing date: 1–15 → following month 10; 16–end → following month 25. Override only if necessary. Each visit can be linked to one payment.</small><div class="payment-visit-list">'+(choices.length?choices.map(h=>'<label><input type="checkbox" data-hh-visit="'+esc(h.id)+'" '+((p.visit_ids||[]).includes(h.id)?'checked':'')+'><span>'+esc(h.work_date)+' · '+esc(h.payload.type||'HH')+' · '+qty(h.visits)+' visit(s)</span><b>'+money(hhVisitAmount(h))+'</b></label>').join(''):'<small>No unlinked completed visits.</small>')+'</div></div><div id="hhPayPreview" class="pay-preview" aria-live="polite"></div><div class="pay-form-actions"><button type="submit" class="action" '+(hhSaving?'disabled':'')+'>'+(hhSaving?'Saving…':'Save HH payment')+'</button><span class="payment-error" id="hhPayError">'+esc(hhError)+'</span></div></form></section>';
}
function hhScheduleCard(a,b,canLog=false){
 const schedule=hhDepositSchedule(),today=M.today(),selected=schedule.filter(x=>x.d&&x.d>=a&&x.d<=b),next=schedule.filter(x=>x.d>=today&&x.expected>0).slice(0,2);
 const overdue=canLog?schedule.filter(x=>x.d&&x.d<today&&x.expected>0):[];
 const list=[...new Map([...overdue,...selected,...next].map(x=>[x.d,x])).values()].sort((a,b)=>a.d.localeCompare(b.d));
 return '<section class="card"><div class="section-head"><div><h2>HH scheduled deposits</h2><small>Processing date · before tax</small></div><span class="pill hh-schedule-pill">10th / 25th</span></div>'+
 '<div class="acct-kpis"><div><small>Outstanding due in selected period</small><strong>'+money(hhDueFor(a,b,schedule))+'</strong></div><div><small>Next expected deposit'+(next[0]?' · '+esc(next[0].d):'')+'</small><strong>'+money(next[0]?.expected??null)+'</strong></div></div>'+
 (list.length?list.map(x=>{const range=hhInvoicePeriod(x.d);return '<article class="pay-period-card"><div class="section-head"><strong>'+esc(x.d)+'</strong><span class="payment-badge '+(x.d<today?'underpaid':'pending')+'">'+(x.d<today?'Not recorded':x.d===today?'Processing today':'Scheduled')+'</span></div>'+
 (range?'<small>Standard invoice period '+esc(range.join(' – '))+'</small>':'<small>Manually scheduled processing date</small>')+
 dataRows([['Expected outstanding (pre-tax)',money(x.expected)],['Pending linked invoice(s)',money(x.linked)],['Completed unlinked visits',money(x.unlinked)]])+
 (canLog&&x.visitIds.length?'<div class="pay-row-actions"><button type="button" class="action" data-log-hh-due="'+esc(x.d)+'" '+(hhDraft||hhSaving?'disabled':'')+'>Link / record '+qty(x.visitIds.length)+' completed visit record(s)</button></div>':'')+'</article>'}).join(''):'<div class="empty-state">No outstanding scheduled deposits in this period or upcoming.</div>')+
 '<small>Invoices from the 1st–15th are processed on the 10th of the following month; invoices from the 16th–month end on the 25th. Estimates use completed visits and pending invoices only; future visits are excluded. Actual bank arrival may differ; received deposits must be recorded separately.</small></section>';
}
function hhPaymentPage(){
 const [a,b]=M.period(date,period),t=hhPaidFor(a,b),all=hhReceipts(),paid=all.filter(r=>r.payload.received&&r.payload.pay_date>=a&&r.payload.pay_date<=b),pending=all.filter(r=>!r.payload.received),unlinked=hhUnlinked();
 const item=r=>{const p=r.payload,v=hhReceiptState(r);return '<article class="payment-compare"><div class="section-head"><strong>'+esc(p.company)+'</strong><span class="payment-badge '+v.tone+'">'+v.label+'</span></div>'+dataRows([['Expected linked visits',money(p.expected)],['Actual deposit',p.received?money(p.actual):'—'],['Difference',v.delta===null?'—':money(v.delta)],['Scheduled processing date',hhReceiptDue(p)||'Not specified'],['Payment date',p.received?p.pay_date:'Not received'],['Linked visit records',qty((p.visit_ids||[]).length)]])+'<div class="pay-row-actions"><button class="secondary" type="button" data-edit-hhpay="'+esc(r.id)+'">Edit</button><button class="danger" type="button" data-delete="'+esc(r.id)+'">Delete</button></div></article>';};
 return '<section class="card"><div class="section-head"><div><h2>HH Payments · 1099</h2><small>'+esc(scopeLabel())+' · Payment date</small></div><button type="button" class="action" id="addHHReceipt" '+(hhDraft||hhSaving?'disabled':'')+'>+ Add HH payment</button></div><div class="acct-kpis"><div class="acct-primary"><small>Actual deposits before tax</small><strong>'+money(t.actual)+'</strong></div><div><small>Payments received</small><strong>'+qty(t.count)+'</strong></div></div><small>HH income after estimated expenses and taxes is in the income report, not this deposit ledger.</small></section>'+hhReceiptForm()+hhScheduleCard(a,b,true)+'<section class="card"><h2>Outstanding · all time</h2>'+dataRows([['Pending linked invoices',money(pending.reduce((n,r)=>n+M.num(r.payload.expected),0))],['Completed visits not linked',money(unlinked.reduce((n,h)=>n+hhVisitAmount(h),0))]])+(pending.length?pending.map(item).join(''):'<small>No pending linked payments.</small>')+'</section>'+paymentAlertsCard('HH')+'<section class="card"><h2>Received payments · selected period</h2>'+(paid.length?paid.map(item).join(''):'<div class="empty-state">No HH payments received in this period.</div>')+'</section>';
}
function bindHHPayments(){
 const show=()=>{hhError='';render();$('#hhPayForm')?.scrollIntoView({block:'nearest',behavior:'smooth'})};
 content.querySelectorAll('[data-log-hh-due]').forEach(b=>b.onclick=()=>{if(hhDraft||hhSaving)return;const group=hhDepositSchedule().find(x=>x.d===b.dataset.logHhDue);if(!group?.visitIds.length)return;hhEditId=null;hhNewId=crypto.randomUUID();hhDraft={company:'',due:null,pay_date:M.today(),actual:null,adjustment:null,received:group.d<=M.today(),visit_ids:group.visitIds};hhDirty=false;show()});
 $('#addHHReceipt').onclick=()=>{if(hhDraft||hhSaving)return;hhEditId=null;hhNewId=crypto.randomUUID();hhDraft={company:'',due:'',pay_date:M.today(),actual:null,adjustment:null,received:false,visit_ids:[]};hhDirty=false;show()};
 content.querySelectorAll('[data-edit-hhpay]').forEach(b=>b.onclick=()=>{if(hhSaving||hhDirty&&!confirm('Discard unsaved HH changes?'))return;const r=getRec(b.dataset.editHhpay);if(!isHHReceipt(r))return;hhEditId=r.id;hhDraft={...r.payload};hhDirty=false;show()});
 const el=$('#hhPayForm');if(!el)return;
 const read=()=>{const p=readForm(el);p.received=p.state==='Received';delete p.state;p.visit_ids=[...el.querySelectorAll('[data-hh-visit]:checked')].map(x=>x.dataset.hhVisit);return p};
 const preview=()=>{const p=read(),baseline=hhBaseline(p,hhEditId?getRec(hhEditId)?.payload:null),state=p.received&&M.has(p.actual)?paymentDelta(baseline.expected,p.actual):null;for(const k of ['pay_date','actual'])el.querySelector('[data-field="'+k+'"]').disabled=hhSaving||!p.received;$('#hhPayPreview').innerHTML=dataRows([['Scheduled processing date',hhReceiptDue(p)||'Select visits from one invoice period'],['Expected payment',money(baseline.expected)],['Actual deposit',p.received?money(p.actual):'—'],['Difference',state?money(state.delta)+' · '+state.label:'Pending']])};
 el.oninput=()=>{hhDraft=read();hhDirty=true;hhError='';$('#hhPayError').textContent='';preview()};el.onchange=el.oninput;
 $('#hhPayCancel').onclick=()=>{if(hhSaving||hhDirty&&!confirm('Discard unsaved HH changes?'))return;hhDraft=null;hhEditId=null;hhDirty=false;hhError='';render()};
 el.onsubmit=e=>{e.preventDefault();if(hhSaving||locked)return;const p=read(),error=validateHHReceipt(p);if(error){$('#hhPayError').textContent=error;return}const prior=hhEditId?getRec(hhEditId):null;if(hhEditId&&!prior){$('#hhPayError').textContent='Record not found.';return}
 const d=p.received?p.pay_date:(hhReceiptDue(p)||M.today()),baseline=hhBaseline(p,prior?.payload),record={...(prior||{id:hhNewId||=crypto.randomUUID(),kind:'import',user_id:user.id}),work_date:d,payload:{...p,...baseline,actual:p.received?p.actual:null,pay_date:p.received?p.pay_date:null,subtype:'hh_payment'}};
 hhSaving=true;hhDraft=p;hhDirty=true;render();
 queue=queue.catch(()=>{}).then(async()=>{if(locked)return;const {data,error}=await db.from('tyc_income_records').upsert({...record,updated_at:new Date().toISOString()},{onConflict:'id'}).select('id').single();if(error||data?.id!==record.id)throw Error('Save not confirmed');if(locked)return;const i=records.findIndex(r=>r.id===record.id);if(i<0)records.push(record);else records[i]=record;hhSaving=false;hhDirty=false;hhDraft=null;hhEditId=null;hhError='';if(page==='hhpayments'){date=d;calMonth=d.slice(0,7)}rebuild();status('HH payment saved ✓')}).catch(()=>{hhSaving=false;hhError='Save failed. Entries retained; please retry.';if(!locked){render();status(hhError)}});
 };
 preview();if(hhSaving)el.querySelectorAll('input,select,button').forEach(x=>x.disabled=true);
}
function paymentAlerts(){
 const out=[],today=M.today(),pays=payRecords(),recs=opReconciliation(pays);
 for(const x of recs)if(x.g.label!=='Matched')out.push({source:'OP',title:x.start+' – '+x.end+' · Gross difference',detail:'Paid minus recorded gross '+money(x.g.delta),tone:x.g.tone,page:'paychecks'});
 for(let d=PAYDAY_FIRST;d<today;d=M.add(d,14)){const [a,b]=opPayPeriod(d),clip=a<PAYDAY_WORK_START?PAYDAY_WORK_START:a;if(model.sum(clip,b).opGross<=0)continue;const found=pays.some(r=>r.work_date===d||r.payload.end===b&&r.payload.start<=clip);if(!found)out.push({source:'OP',title:d+' · Paycheck not recorded',detail:'Scheduled payday passed; verify the actual deposit.',tone:'pending',page:'paychecks'})}
 for(const r of hhReceipts()){const s=hhReceiptState(r);if(s.label==='Matched'||s.label==='Pending')continue;out.push({source:'HH',title:r.payload.company+' · '+s.label,detail:s.delta===null?'Due '+hhReceiptDue(r.payload):'Deposit difference '+money(s.delta),tone:s.tone,page:'hhpayments'})}
 for(const x of hhDepositSchedule())if(x.d&&x.d<today&&x.visitIds.length&&x.unlinked>0)out.push({source:'HH',title:x.d+' · Deposit not recorded',detail:money(x.unlinked)+' in completed unlinked visits; verify actual deposit.',tone:'pending',page:'hhpayments'});
 return out;
}
function paymentAlertsCard(source=null){
 const alerts=paymentAlerts().filter(x=>!source||x.source===source);return '<section class="card"><div class="section-head"><h2>Payment alerts'+(source?' · '+source:'')+'</h2><span class="payment-badge '+(alerts.length?'underpaid':'matched')+'">'+alerts.length+' notification(s)</span></div>'+(alerts.length?'<div class="payment-alert-list">'+alerts.map(x=>'<div class="payment-alert"><span class="payment-badge '+x.tone+'">'+x.source+'</span><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail)+'</small></div><button class="secondary" data-open-page="'+x.page+'">Review</button></div>').join('')+'</div>':'<p class="muted">No payment discrepancies or overdue records detected.</p>')+'<small>In-app alerts · based on saved income, actual payments and configured thresholds; an unrecorded paycheck is not proof of nonpayment.</small></section>';
}

function newRecord(kind,payload={},d=date){return {id:crypto.randomUUID(),kind,work_date:d,payload,user_id:user.id}}
function save(record,{rerender=false}={}){
 if(locked)return Promise.resolve();
 const singleton=record.kind==='op'||(record.kind==='import'&&record.payload.subtype==='bonus')||(record.kind==='settings'&&record.payload.subtype==='defaults');
 const prior=singleton?records.find(x=>x.kind===record.kind&&x.work_date===record.work_date&&(record.kind==='op'||x.payload.subtype===record.payload.subtype)):records.find(x=>x.id===record.id);
 if(prior)record={...record,id:prior.id,payload:{...prior.payload,...record.payload}};
 const i=records.findIndex(x=>x.id===record.id);if(i<0)records.push(record);else records[i]=record;
 pending.set(record.id,record);failed.delete(record.id);model=filteredModel();
 if(rerender)render();else refreshDerived();
 return enqueue(record);
}
function saveStatus(){
 const box=$('#saveStatus');box.textContent=failed.size?'Unsaved changes — retry required':pending.size?'Saving '+pending.size+' record(s)…':'Saved';
 if(failed.size){const b=document.createElement('button');b.className='secondary';b.type='button';b.textContent='Retry';b.onclick=()=>{for(const id of [...failed]){const r=pending.get(id);if(r){failed.delete(id);enqueue(r)}}};box.append(' ',b);}
}
function enqueue(record){
 saveStatus();queue=queue.catch(()=>{}).then(async()=>{
  if(locked||pending.get(record.id)!==record)return;
  const {data,error}=await db.from('tyc_income_records').upsert({...record,updated_at:new Date().toISOString()},{onConflict:'id'}).select('id').single();
  if(error||data?.id!==record.id)throw error||Error('Save not confirmed');
  if(pending.get(record.id)===record){pending.delete(record.id);failed.delete(record.id);}
 }).catch(e=>{console.error('Save failed',e?.code||e?.message);if(pending.get(record.id)===record)failed.add(record.id)}).finally(()=>{if(!locked)saveStatus()});
 return queue;
}
function refreshDerived(){
 if(!model||locked)return;
 if(!['entry','expenses','settings','goals'].includes(page)){render();return;}
 const tmp=document.createElement('div');tmp.innerHTML=({entry,expenses,settings:settingsPage,goals:goalPage}[page])();
 const old=content.querySelectorAll('[data-live]'),next=tmp.querySelectorAll('[data-live]');
 old.forEach((el,i)=>{if(next[i])el.innerHTML=next[i].innerHTML});
 renderCalendar();
}
window.addEventListener('beforeunload',e=>{if(hhDirty||hhSaving||payDraftDirty||paySaving||pending.size||[...drafts.keys()].some(key=>!key.startsWith('op:'))||manualBusy.size){e.preventDefault();e.returnValue='';}});
function remove(r){if(!r||locked)return;if(isPaycheck(r)&&paySaving||isHHReceipt(r)&&hhSaving)return;const key=isPaycheck(r)||isHHReceipt(r)?'payment:'+r.id:r.kind==='op'?opKey(r.work_date):r.kind==='import'?bonusKey(r.work_date):'hh:'+r.id;if(pending.has(r.id)||manualBusy.has(key)){status('Wait until this record is saved before deleting it.');return;}if(!confirm('Delete this entry? This will remove it from the calendar and statistics.'))return;manualBusy.add(key);status('Deleting…');queue=queue.catch(()=>{}).then(async()=>{if(locked)return;const {data,error}=await db.from('tyc_income_records').delete().eq('id',r.id).eq('user_id',user.id).select('id').single();if(error||data?.id!==r.id)throw error||Error('Delete not confirmed');if(locked)return;records=records.filter(x=>x.id!==r.id);if(isHHReceipt(r)&&hhEditId===r.id){hhEditId=null;hhDraft=null;hhDirty=false;}if(isPaycheck(r)&&payEditId===r.id){payEditId=null;payDraft=null;payDraftDirty=false;}drafts.delete(key);hhExpanded.delete(r.id);manualBusy.delete(key);rebuild();status('Deleted ✓');}).catch(()=>{manualBusy.delete(key);if(!locked)status('Delete failed. Record retained.');});}
function readForm(el){const p={};for(const x of el.querySelectorAll('[data-field]'))p[x.dataset.field]=x.value===''?null:x.type==='number'?Number(x.value):x.value;return p;}
function auto(el,r){el.addEventListener('submit',e=>{e.preventDefault();document.activeElement?.blur()});el.addEventListener('change',()=>{if(el.tagName==='FORM'&&!el.checkValidity()){el.reportValidity();status('Correct the highlighted field before saving.');return;}const p=readForm(el);if(r.kind==='op'&&M.has(p.booked)&&M.has(p.completed)&&p.completed>p.booked){status('Completed cannot exceed booked. Correct booked or completed before saving.');return;}if(r.kind==='op'&&M.has(p.overtime_hours)&&M.has(p.paid_hours_override)&&p.overtime_hours>p.paid_hours_override){status('Overtime cannot exceed paid hours.');return;}if(r.kind==='settings'&&['op_tax_reserve','hh_tax_reserve'].some(k=>M.has(p[k])&&p[k]>1)){status('Enter tax reserve as a decimal from 0 to 1.');return;}if(r.kind==='expense'&&M.has(p.business_use)){if(p.business_use>100){status('Business use must be 0–100%.');return;}p.business_use=p.business_use/100;}save({...r,payload:{...r.payload,...p}});});}
function earningsPeriod(d,unit){
 if(unit!=='week')return M.period(d,unit);
 const start=M.add(d,-M.day(d).getUTCDay());return [start,M.add(start,6)];
}
function earningsScope(vm,a,b,today=M.today()){
 const current=vm.sum(a,b>today?today:b),projected=vm.sum(a,b);
 const remaining={gross:projected.gross-current.gross,net:projected.net-current.net,tax:projected.tax-current.tax};
 return {current,projected,remaining};
}
function effectiveTax(r){return r.gross>0?pct(r.tax/r.gross):'—'}
function earningsSummary(scope){
 const rows=[['Logged through today',scope.current],['Future saved entries',scope.remaining],['Total incl. future entries',scope.projected]];
 return '<div class="earn-summary" role="table" aria-label="Current and projected earnings"><div role="row" class="earn-summary-head"><span role="columnheader">Earnings</span><span role="columnheader">Gross</span><span role="columnheader">Est. net</span></div>'+rows.map(([label,r])=>'<div role="row"><span role="cell">'+label+'</span><b role="cell" class="earn-gross">'+money(r.gross)+'</b><b role="cell" class="earn-net">'+money(r.net)+'</b></div>').join('')+'</div>';
}
// Six major US holidays only; actual dates, independent from paid time off.
function majorHolidays(year){
 const holidays=new Map();
 const fixed=(month,day)=>year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
 const nth=(month,weekday,n)=>{const first=fixed(month,1);return M.add(first,(weekday-M.day(first).getUTCDay()+7)%7+7*(n-1));};
 const last=(month,weekday)=>{const end=M.add(fixed(month+1,1),-1);return M.add(end,-((M.day(end).getUTCDay()-weekday+7)%7));};
 holidays.set(fixed(1,1),'New Year’s Day');
 holidays.set(last(5,1),'Memorial Day');
 holidays.set(fixed(7,4),'Independence Day');
 holidays.set(nth(9,1,1),'Labor Day');
 holidays.set(nth(11,4,4),'Thanksgiving');
 holidays.set(fixed(12,25),'Christmas Day');
 return holidays;
}
// OP paydays: every other Friday, including the first observation-period payday.
// A scheduled date never creates or implies an actual paycheck record.
const PAYDAY_ANCHOR='2026-11-13', PAYDAY_FIRST='2026-10-30', PAYDAY_WORK_START='2026-10-21';
function scheduledPayday(d){
 if(d<PAYDAY_FIRST)return false;
 return Math.round((+M.day(d)-+M.day(PAYDAY_ANCHOR))/86400000)%14===0;
}
function paydayLabel(d){return 'Scheduled OP payday · pay period '+opPayPeriod(d).join(' – ')}
function calendarHolidays(start,end){
 const holidays=new Map();
 for(let y=Number(start.slice(0,4))-1;y<=Number(end.slice(0,4))+1;y++){
  for(const [d,name] of majorHolidays(y))if(d>=start&&d<=end)holidays.set(d,name);
 }
 return holidays;
}
// Cash flow is based on payment dates, not work-date earnings.
function monthlyCashValues(a,b,hhSchedule=hhDepositSchedule()){
 const today=M.today(),pays=payRecords(),op=payFor(a,b),hh=hhPaidFor(a,b),pending=[];
 for(let d=a;d<=b;d=M.add(d,1)){
  if(!scheduledPayday(d))continue;
  const [start,end]=opPayPeriod(d),clip=start<PAYDAY_WORK_START?PAYDAY_WORK_START:start;
  if(pays.some(r=>r.work_date===d||r.payload.end===end&&r.payload.start<=clip))continue;
  const f=opForecastForPayday(d);
  if(f.gross>0)pending.push({d,source:'OP',gross:cents(f.gross)/100,amount:cents(f.net)/100,overdue:d<today});
 }
 for(const x of hhSchedule)if(x.d&&x.d>=a&&x.d<=b&&(x.expected>0||x.linkedCount>0))
  pending.push({d:x.d,source:'HH',gross:x.expected,amount:x.expected,overdue:x.d<today});
 const amount=(source,overdueOnly=false,field='amount')=>pending.filter(x=>x.source===source&&(!overdueOnly||x.overdue)).reduce((n,x)=>n+cents(x[field]),0)/100;
 return {received:[op.gross,op.net,hh.actual],outstanding:[amount('OP',false,'gross'),amount('OP'),amount('HH')],overdue:[amount('OP',true,'gross'),amount('OP',true),amount('HH',true)],pending:pending.sort((x,y)=>x.d.localeCompare(y.d)||x.source.localeCompare(y.source))};
}
function calendarCashSummary(a,b,schedule){
 const v=monthlyCashValues(a,b,schedule),sum=xs=>xs.reduce((n,x)=>n+cents(x),0)/100;
 const received=sum(v.received.slice(1)),remaining=sum(v.outstanding.slice(1)),total=sum([received,remaining]),receivedGross=sum([v.received[0],v.received[2]]),remainingGross=sum([v.outstanding[0],v.outstanding[2]]);
 const progress=total>0?Math.min(100,Math.max(0,received/total*100)):0,month=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(M.day(a));
 const metric=(label,value,gross,kind)=>'<div class="cal-dash-stat '+kind+(kind==='remaining'&&value>0?' has-balance':'')+'"><span class="cal-dash-label"><i aria-hidden="true">'+(kind==='received'?'✓':'◷')+'</i>'+esc(label)+'</span><strong>'+money(value)+'</strong><small>Gross: '+money(gross)+'</small></div>';
 const sourceRow=(label,index)=>{const rec=v.received[index],pending=v.outstanding[index];return '<div role="row" class="cal-dash-source-row"><span role="cell">'+esc(label)+'</span><b role="cell" class="cal-cash-paid">'+money(rec)+'</b><b role="cell" class="'+(pending>0?'cal-cash-missing':'')+'">'+money(pending)+'</b><b role="cell">'+money(sum([rec,pending]))+'</b></div>'};
 const pastDue=sum(v.overdue.slice(1));
 return '<div class="cal-month-heading cal-dash-heading">Monthly cash flow <small>'+esc(month)+'</small></div>'+
 '<div class="cal-dash-hero"><small>Total expected cash</small><strong>'+money(total)+'</strong><div class="cal-dash-progress" role="progressbar" aria-label="Received share of expected cash" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+progress.toFixed(1)+'"><i style="width:'+progress.toFixed(2)+'%"></i></div><span>'+(total>0?progress.toFixed(1)+'% received':'No deposits recorded or expected')+'</span></div>'+
 '<div class="cal-dash-stats">'+metric('Actual received',received,receivedGross,'received')+metric('Remaining payment',remaining,remainingGross,'remaining')+'</div>'+
 '<div class="cal-dash-sources" role="table" aria-label="Monthly payment breakdown"><div class="cal-dash-source-row cal-dash-source-head" role="row"><span role="columnheader">Source</span><span role="columnheader">Received</span><span role="columnheader">Remaining</span><span role="columnheader">Total</span></div>'+sourceRow('OP gross',0)+sourceRow('OP net',1)+sourceRow('HH pre-tax',2)+'</div>'+
 (pastDue>0?'<div class="cal-dash-pastdue"><span>Past due · not entered</span><b class="cal-cash-missing">'+money(pastDue)+'</b></div>':'')+
 (v.pending.length?'<details class="cal-cash-details"><summary>Unrecorded payment dates ('+v.pending.length+')</summary>'+v.pending.map(x=>'<div><span>'+esc(x.d)+' · '+x.source+' · '+(x.overdue?'Past due':x.d===M.today()?'Due today':'Upcoming')+'</span><b class="cal-cash-missing">'+money(x.amount)+'</b></div>').join('')+'</details>':'')+
 '<small class="cal-dash-note">Cash = OP net + HH pre-tax deposits. Red amounts have not been recorded as received. Gross cards include OP gross + HH pre-tax.</small>';
}
function calendarEarningsDashboard(scope){
 const r=scope.projected;
 return '<div class="cal-month-heading cal-dash-work-heading">Monthly earnings <small>Work date</small></div><div class="cal-dash-stats cal-dash-earnings"><div class="cal-dash-stat"><span class="cal-dash-label">Projected gross</span><strong>'+money(r.gross)+'</strong></div><div class="cal-dash-stat"><span class="cal-dash-label">Estimated net</span><strong class="cal-cash-paid">'+money(r.net)+'</strong></div></div><small class="cal-dash-note">Logged gross: '+money(scope.current.gross)+' · Future saved: '+money(scope.remaining.gross)+'</small><details class="cal-cash-details cal-work-breakdown"><summary>Earnings breakdown</summary>'+earningsSummary(scope)+'<small>Estimates use current OP paycheck retention and saved future entries only. Weekly rows may span adjacent months.</small></details>';
}
function calendarCellCount(first){const days=Number(M.period(first,'month')[1].slice(-2));return Math.ceil((M.day(first).getUTCDay()+days)/7)*7}
function calendar(){const vm=model,first=calMonth+'-01',start=M.add(first,-M.day(first).getUTCDay()),cellCount=calendarCellCount(first),holidays=calendarHolidays(start,M.add(start,cellCount-1)),hhSchedule=hhDepositSchedule(),hhByDate=new Map(hhSchedule.map(x=>[x.d,x])),a=[];for(let i=0;i<cellCount;i++){let d=M.add(start,i),holiday=holidays.get(d),payday=scheduledPayday(d),hhDue=hhByDate.get(d),hhPayday=d>='2027-01-25'&&(['10','25'].includes(d.slice(-2))||!!hhDue),hhLabel='Scheduled HH processing'+(hhDue?' · outstanding '+money(hhDue.expected):'')+(hhInvoicePeriod(d)?' · invoice '+hhInvoicePeriod(d).join(' – '):''),paid=payFor(d,d),hhPaid=hhPaidFor(d,d),op=model.op.get(d),finished=op&&M.has(op.payload.completed),orientation=op?.payload.status==='Observation / Onboarding',scheduleNote=op?.payload.schedule_note||'',hh=model.all.some(r=>r.work_date===d&&r.kind==='hh'),ex=records.some(r=>r.work_date===d&&r.kind==='expense'&&Number(r.payload?.amount)>0);a.push('<button class="date '+(d===date?'selected ':'')+(d.slice(0,7)!==calMonth?'out ':'')+(op?(finished?'recorded ':'planned '):'')+(hh?'hh-recorded ':'')+(holiday?'major-holiday ':'')+(paid.count?'paycheck-day ':'')+(payday?'scheduled-payday ':'')+(hhPayday?'scheduled-hh-payday ':'')+'" data-date="'+d+'" aria-label="'+esc(d+(scheduleNote?' · '+scheduleNote:'')+(holiday?' · '+holiday:'')+(payday?' · '+paydayLabel(d):'')+(hhPayday?' · '+hhLabel:'')+(paid.count?' · OP net received '+money(paid.net):'')+(hhPaid.count?' · HH deposit received '+money(hhPaid.actual):''))+'"'+(holiday?' data-holiday="'+esc(holiday)+'"':'')+(holiday||scheduleNote&&!(payday||hhPayday||paid.count||hhPaid.count)?(holiday?' data-holiday-detail="':' title="')+esc([holiday,scheduleNote,payday?paydayLabel(d):'',hhPayday?hhLabel:'',paid.count?'Actual OP net received '+money(paid.net):'',hhPaid.count?'Actual HH deposit '+money(hhPaid.actual):''].filter(Boolean).join(' · '))+'"':'')+' aria-pressed="'+(d===date)+'" '+(d<'2026-10-21'?'disabled':'')+'><span class="date-head"><span>'+Number(d.slice(-2))+'</span>'+'<span class="payday-icons">'+((payday||paid.count)?'<span class="money-emoji" data-pay-tooltip="op" aria-hidden="true">💸</span>':'')+((hhPayday||hhPaid.count)?'<span class="money-emoji hh-money-emoji" data-pay-tooltip="hh" aria-hidden="true">💸</span>':'')+'</span>'+'</span><small>'+esc(orientation?'Obs.':op?((op.payload.completed??'–')+'/'+(op.payload.booked??'–')):'')+'</small><span class="markers">'+(op?'<i class="dot"></i>':'')+(hh?'<i class="dot hh"></i>':'')+(ex?'<i class="dot exp"></i>':'')+(paid.count?'<i class="paycheck-marker" aria-hidden="true">$</i>':'')+(hhPaid.count?'<i class="hh-payment-marker" aria-hidden="true">$</i>':'')+'</span></button>');if(i%7===6){const week=Array.from({length:7},(_,j)=>model.op.get(M.add(d,j-6))?.payload||{}),hasBooked=week.some(p=>M.has(p.booked)),hasCompleted=week.some(p=>M.has(p.completed)),booked=week.reduce((n,p)=>n+(M.has(p.booked)?M.num(p.booked):0),0),completed=week.reduce((n,p)=>n+(M.has(p.completed)?M.num(p.completed):0),0);a.push('<div class="week-total" aria-label="Weekly total: '+(hasCompleted?completed:'not recorded')+' completed, '+(hasBooked?booked:'not recorded')+' booked"><strong>'+(hasCompleted?completed:'–')+' / '+(hasBooked?booked:'–')+'</strong><small>Completed / booked</small></div>');const totals=earningsScope(vm,M.add(d,-6),d).projected,oh=M.num(totals.opHours),hh=M.num(totals.hhHours),hv=M.num(totals.hhVisits);a.push('<div class="week-total week-hours"><strong>'+qty(oh+hh)+' h</strong><small>OP '+qty(oh)+'h<br>HH '+qty(hh)+'h</small></div>','<div class="week-total week-earnings" aria-label="Weekly gross earnings '+esc(money(totals.gross))+'"><strong>'+money(totals.gross)+'</strong><small>OP '+money(totals.opGross)+'<br>HH '+money(totals.hhGross)+'</small></div>')}}
 const monthDates=earningsPeriod(calMonth+'-01','month'),monthScope=earningsScope(vm,...monthDates);
 return '<section class="card"><div class="toolbar"><button class="secondary" data-month="-1" aria-label="Previous month">‹</button><h3>'+new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(M.day(calMonth+'-01'))+'</h3><button class="secondary" data-month="1" aria-label="Next month">›</button><button class="secondary" data-today>Today</button></div><div class="cal">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat','OP Total','Total Hours','Projected Earnings'].map(x=>'<div class="weekday">'+x+'</div>').join('')+a.join('')+'</div><div class="legend"><span><i class="dot"></i> OP</span><span><i class="dot hh"></i> HH</span><span><i class="dot exp"></i> Expense</span><span><i class="outline-dot"></i> Booking only</span><span><i class="holiday-glow-dot"></i> Major holiday</span><span><i class="payday-legend" aria-hidden="true">💸</i> OP payday</span><span><i class="payday-legend hh-money-emoji" aria-hidden="true">💸</i> HH processing date</span><span><i class="paycheck-marker">$</i> OP paid</span><span><i class="hh-payment-marker">$</i> HH paid</span></div><div class="cal-month-earnings cal-month-dashboard"><section class="cal-dashboard-body">'+calendarCashSummary(...monthDates,hhSchedule)+calendarEarningsDashboard(monthScope)+'</section></div></section>'}
function bars(r){let max=Math.max(1,r.opGross,r.hhGross,r.tax,r.net);return [['OP gross',r.opGross],['HH gross',r.hhGross],['Tax reserve',r.tax],['Net after costs',r.net]].map(([l,v],i)=>'<div class="line"><span>'+l+'</span><div class="bar"><span class="'+(i===3?'gold':'')+'" style="width:'+Math.max(0,v)/max*100+'%"></span></div><strong>'+money(v)+'</strong></div>').join('')}
function visualStack(items){const sum=items.reduce((a,x)=>a+Math.max(0,M.num(x[1])),0);return '<div class="visual-stack" role="img" aria-label="'+esc(items.map(x=>x[0]+': '+qty(x[1])).join(', '))+'">'+(sum?items.map(([l,v,c])=>'<span class="'+c+'" style="width:'+Math.max(0,M.num(v))/sum*100+'%"></span>').join(''):'')+'</div>';}
function visualLegend(items,fmt=money){return '<div class="visual-legend">'+items.map(([l,v,c])=>'<div><span><i class="swatch '+c+'"></i>'+esc(l)+'</span><strong>'+esc(fmt(v))+'</strong></div>').join('')+'</div>';}
function ring(value,label,sub,color='gold'){const n=value==null?0:Math.max(0,Math.min(100,value));return '<div class="visual-ring '+color+(value==null?' empty':'')+'" style="--arc:'+n+'%" role="img" aria-label="'+esc(label+' '+sub)+'"><div><strong>'+esc(label)+'</strong><small>'+esc(sub)+'</small></div></div>';}
function incomeBreakdown(r){const total=r.opGross+r.hhGross,share=total>0?r.opGross/total*100:0,fmt=v=>money(v)+' ('+(total>0?pct(v/total):'—')+')',opNet=r.opNet,hhNet=r.hhNet,net=r.net,netShare=net>0&&opNet>=0&&hhNet>=0,netFmt=v=>money(v)+' ('+(netShare?pct(v/net):'—')+')';return '<section class="card visual-card"><div class="section-head"><h2>Income breakdown</h2><button class="secondary" data-open-page="analytics">View trends</button></div><div class="ring-layout">'+ring(total>0?share:null,money(total),'Gross total','navy')+visualLegend([['Outpatient',r.opGross,'navy'],['Home Health',r.hhGross,'hh']],fmt)+'</div><div class="visual-separator"></div><div class="ring-layout">'+ring(netShare?opNet/net*100:null,money(net),'Net total','navy')+visualLegend([['Outpatient net',opNet,'navy'],['Home Health net',hhNet,'hh']],netFmt)+'</div>'+((opNet<0||hhNet<0)?'<p class="muted">Net share chart is unavailable when a category has a net loss.</p>':'')+'<div class="visual-separator"></div>'+dataRows([['Estimated tax reserve',fmt(r.tax)],['HH costs',fmt(r.vehicle+r.expenseCash)],['OP non-tax payroll deductions',fmt(r.opNonTax)],['After estimated taxes (before other deductions)',fmt(r.afterTax)]])+'<p class="muted">Gross and tax/cost percentages use gross income; net shares use net income.</p></section>';}

function effTile(label,value){return '<div class="eff-tile"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';}
function workTimeCard(r,source){
 const hh=source==='hh',hours=hh?r.hhHours:r.opHours,visits=hh?r.hhVisits:r.seen;
 const [a,b]=source==='op'&&period==='week'?[M.monday(date),M.add(M.monday(date),6)]:M.period(date,period),logged=[...model.days.keys()].filter(d=>d>=a&&d<=b&&d<=M.today()).map(d=>model.sum(d,d)).filter(x=>(hh?x.hhHours:x.opHours)>0).length;
 return '<section class="card visual-card source-'+source+'"><h2>Work time &amp; visit efficiency</h2><div class="eff-grid">'+effTile('Recorded work hours',qty(hours)+' hrs')+effTile('Days with recorded hours',qty(logged))+effTile('Average hours / workday',logged?qty(hours/logged)+' hrs':'—')+effTile('Completed visits / hour',hours>0?qty(visits/hours):'—')+'</div><div class="eff-highlight">'+effTile('Average work time per completed visit',visits>0?qty(hours*60/visits)+' min':'—')+'</div><p class="muted">'+(hh?'Includes care, driving and documentation.':'Uses paid hours, including paid holidays where recorded. Minutes per visit is not treatment duration.')+'</p></section>';
}
function grossComparison(r){
 const total=r.opGross+r.hhGross, valid=total>0&&r.opGross>=0&&r.hhGross>=0;
 const bonus=r.productivity+r.opExtra+r.hhExtra;
 const sources=[['op','Outpatient (OP)',r.opGross],['hh','Home Health (HH)',r.hhGross]];
 const rows=[['combined','Combined',total],...sources];
 const peak=Math.max(1,...rows.map(row=>Math.abs(row[2])));
 const legend=sources.map(([key,name,value])=>`<div class="inc-${key}"><span>${name}</span><b>${money(value)} ${valid?'('+pct(value/total)+')':''}</b></div>`).join('');
 const bars=rows.map(([key,name,value])=>`<div class="inc-bar inc-${key}"><span>${name}</span><i aria-hidden="true"><em style="width:${100*Math.abs(value)/peak}%"></em></i><b>${money(value)}</b></div>`).join('');
 return `<section class="inc-compare" aria-label="Gross income comparison">
 <div class="inc-share"><div class="inc-ring" style="--fill:${valid?'conic-gradient(var(--inc-blue) '+100*r.opGross/total+'%,var(--inc-mint) 0)':'#354860'}"><div>Gross income<b>${money(total)}</b></div></div>
 <div class="inc-key">${legend}<div class="inc-combined"><span>Total bonuses · included</span><b>${money(bonus)}</b></div></div></div>
 <div class="inc-bars"><h2>Gross Income Comparison</h2>${bars}</div></section>`;
}
function overviewMetrics(title,gross,net,hourly,bonus,labels,source='combined',hours=0){
 return '<section class="overview-income-group source-'+source+'"><h2>'+esc(title)+'</h2><div class="visual-kpis">'+card('Gross income',money(gross),true,labels[0])+card('Estimated net',money(net),true,labels[1])+card('Effective net hourly',money(hourly),true,labels[2])+card('Total bonuses',money(bonus),true,labels[3])+card('Recorded work hours',qty(hours)+' hrs',true,source==='hh'?'Care + drive + notes':source==='op'?'Paid hours':'OP paid + HH total hours').replace('class="metric dark"','class="metric dark work-hours-metric"')+'</div></section>';
}
function accountingStatement(r){
 const f=v=>money(v);
 return '<div class="accounting-statement">'+table(['Work-date income','OP · W-2','HH · 1099','Combined'],[
 ['Gross earnings',f(r.opGross),f(r.hhGross),f(r.gross)],
 ['Estimated tax / reserve',f(-r.opTax),f(-r.hhTax),f(-r.tax)],
 ['Non-tax payroll deductions',f(-r.opNonTax),'—',f(-r.opNonTax)],
 ['Business costs / vehicle reserve','—',f(-(r.vehicle+r.expenseCash)),f(-(r.vehicle+r.expenseCash))],
 ['Estimated take-home / net',f(r.opNet),f(r.hhNet),f(r.net)]
 ])+'</div>';
}
// Overview charts use a separate 100% scale per source so HH remains legible.
function overviewIncomeChart(r,a,b,mode=overviewIncomeMode){
 const actual=mode==='actual',op=actual?payFor(a,b):null,hh=actual?hhPaidFor(a,b):null;
 const earnedItems=(net,tax,deductions,costs)=>[['Estimated net',net,'net'],['Est. tax',tax,'tax'],['Payroll deductions',deductions,'deductions'],['Business costs',costs,'costs']];
 const opOther=actual?op.insurance+op.retirement+op.other:0;
 const rows=actual?[
  {name:'Outpatient · W-2',gross:op.gross,grossLabel:'Gross paid',items:[['Actual net',op.net,'net'],['Payroll tax*',op.tax,'tax'],['Payroll deductions',opOther,'deductions']]},
  {name:'Home Health · 1099',gross:hh.actual,grossLabel:'Deposits (pre-tax)',items:[['Actual deposits (pre-tax)',hh.actual,'hhcash']]},
  {name:'Combined',gross:op.gross+hh.actual,grossLabel:'Gross paid + HH deposits',cash:op.net+hh.actual,items:[['OP actual net',op.net,'net'],['HH deposits (pre-tax)',hh.actual,'hhcash'],['Payroll tax*',op.tax,'tax'],['Payroll deductions',opOther,'deductions']]}
 ]:[
  {name:'Outpatient · W-2',gross:r.opGross,items:earnedItems(r.opNet,r.opTax,r.opNonTax,0)},
  {name:'Home Health · 1099',gross:r.hhGross,items:earnedItems(r.hhNet,r.hhTax,0,r.vehicle+r.expenseCash)},
  {name:'Combined',gross:r.gross,items:earnedItems(r.net,r.tax,r.opNonTax,r.vehicle+r.expenseCash)}
 ];
 const key=actual?[['OP actual net','net'],['HH deposits (pre-tax)','hhcash'],['Payroll tax*','tax'],['Payroll deductions','deductions']]:[['Estimated net','net'],['Est. tax','tax'],['Payroll deductions','deductions'],['Business costs','costs']];
 const control='<div class="ov-chart-switch" role="group" aria-label="Income breakdown basis">'+[['earned','Earned · Estimated'],['actual','Received · Actual']].map(([id,label])=>'<button type="button" class="secondary '+(id===mode?'ov-mode-active':'')+'" data-overview-income-mode="'+id+'" aria-pressed="'+(id===mode)+'">'+label+'</button>').join('')+'</div>';
 return '<section class="ov-income-chart" aria-label="'+(actual?'Actual payments':'Gross to estimated net income')+'"><div class="ov-chart-heading"><h3>Income breakdown</h3><small>% of gross · '+(actual?'payment date':'work date')+'</small></div>'+control+'<div class="ov-chart-key">'+key.map(([l,c])=>'<span><i class="ov-segment '+c+'"></i>'+l+'</span>').join('')+'</div>'+rows.map(({name,gross,grossLabel='Gross',items,cash},i)=>{
  const share=v=>gross>0?pct(v/gross):'—',valid=gross>0&&items.every(([,v])=>M.num(v)>=-0.005),total=items.reduce((s,[,v])=>s+Math.max(0,M.num(v)),0);
  const bar=valid&&total>0?'<div class="ov-chart-bar" role="img" aria-label="'+esc(items.map(([l,v])=>l+' '+money(v)+' ('+share(v)+')').join(', '))+'">'+items.map(([l,v,c])=>v>0?'<span class="ov-segment '+c+'" style="width:'+(v/total*100)+'%" title="'+esc(l+' '+money(v))+'"></span>':'').join('')+'</div>':'<div class="ov-chart-empty">'+(items.some(([,v])=>v<-.005)?'Net loss or reserve credit · see amounts below':actual?'No payments recorded':'No gross earnings')+'</div>';
  return '<div class="ov-chart-row '+(i===2?'ov-chart-total':'')+'"><div class="ov-chart-top"><strong>'+esc(name)+'</strong><span>'+grossLabel+' <b>'+money(gross)+'</b></span></div>'+(M.has(cash)?'<div class="ov-cash-total">Cash received <strong>'+money(cash)+'</strong></div>':'')+bar+'<div class="ov-chart-values">'+items.map(([l,v,c])=>'<div><small><i class="ov-segment '+c+'"></i>'+l+'</small><div class="ov-chart-amount"><b>'+money(v)+'</b><span class="ov-chart-percent">'+share(v)+'</span></div></div>').join('')+'</div></div>';
 }).join('')+(actual?'<small class="ov-chart-note">Actual = recorded payments only. *Payroll tax is inferred unless confirmed from a pay stub. HH deposits are before tax and business costs; combined cash received is OP net + HH deposits, not after-tax HH net.</small>':'')+'</section>';
}
function hhReserveSnapshot(vm,year,today,receipts){
 const first=year+'-01-01',last=year+'-12-31',cutoff=today<last?today:last;
 const y=vm.sum(first,cutoff),rate=Math.max(0,Math.min(1,M.num(vm.settings.hh_tax_reserve))),miles=M.num(y.mileageDeduction),expenses=M.num(y.expenseDeduction),deductions=miles+expenses,earned=M.num(y.hhGross),received=M.num(receipts.actual),taxPaid=Math.max(0,M.num(y.taxPayments)),earnedTaxable=Math.max(0,earned-deductions),cashTaxable=Math.max(0,received-deductions),earnedReserve=earnedTaxable*rate,cashTax=cashTaxable*rate;
 return {year,cutoff,earned,received,rate,miles,expenses,businessMiles:M.num(y.businessMiles),review:M.num(y.review),earnedTaxable,cashTaxable,earnedReserve,cashTax,taxPaid,cashReserve:Math.max(0,cashTax-taxPaid),taxSavings:Math.max(0,earned*rate-earnedReserve)};
}
function overviewHHReserve(){
 const year=date.slice(0,4),today=M.today(),s=hhReserveSnapshot(model,year,today,hhPaidFor(year+'-01-01',year+'-12-31')),tile=(label,value,sub='',kind='')=>'<div class="ov-hh-tile '+kind+'"><small>'+label+'</small><strong>'+money(value)+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
 return '<section class="card ov-hh-reserve"><div class="section-head"><div><h2>HH tax reserve</h2><small>'+esc(year)+' · Annual totals through today</small></div><button class="secondary" data-open-page="expenses">Expenses</button></div><div class="ov-hh-grid">'+tile('HH gross earned',s.earned,'Work date')+tile('Reserve on earned work',s.earnedReserve,'Estimated at '+pct(s.rate),'ov-hh-plan')+tile('Actual HH deposits',s.received,'Payment date · before tax')+tile('Remaining cash tax reserve',s.cashReserve,'After logged estimated tax payments','ov-hh-primary')+'</div><div class="ov-hh-deductions"><div class="ov-hh-detail"><span>Mileage deduction <small>'+qty(s.businessMiles)+' business miles</small></span><b>'+money(s.miles)+'</b></div><div class="ov-hh-detail"><span>Other deductible expenses</span><b>'+money(s.expenses)+'</b></div><div class="ov-hh-detail"><span>Estimated taxable earnings · work date</span><b>'+money(s.earnedTaxable)+'</b></div><div class="ov-hh-detail ov-hh-savings"><span>Estimated tax savings on earned work</span><b>'+money(s.taxSavings)+'</b></div></div><details class="ov-hh-more"><summary>Cash reserve calculation</summary>'+dataRows([['Actual deposits (before tax)',money(s.received)],['Mileage + eligible expenses',money(s.miles+s.expenses)],['Estimated taxable cash income',money(s.cashTaxable)],['Estimated tax at '+pct(s.rate),money(s.cashTax)],['Logged estimated tax payments',money(s.taxPaid)],['Remaining cash reserve',money(s.cashReserve)]])+'</details>'+(s.review>0?'<small class="ov-hh-warning">'+money(s.review)+' of expenses marked Review are not included in the tax deduction estimate.</small>':'')+'<small class="ov-hh-note">Planning estimate, not tax owed. Unpaid work is included only in the work-date estimate. Cash reserve assumes same-year logged deductions and estimated tax payments belong to HH. Mileage deduction is not reimbursement; separate unrecorded reimbursements are not included. Do not also deduct mileage-covered vehicle expenses.</small></section>';
}
function cashSummary(a,b){
 const op=payFor(a,b),hh=hhPaidFor(a,b);
 return '<div class="accounting-cash-grid"><div class="cash-tile"><small>OP · actual net received</small><strong>'+money(op.count?op.net:0)+'</strong><small>'+qty(op.count)+' paycheck(s)</small></div><div class="cash-tile hh"><small>HH · actual deposits before tax</small><strong>'+money(hh.count?hh.actual:0)+'</strong><small>'+qty(hh.count)+' payment(s)</small><small>Scheduled outstanding: '+money(hhDueFor(a,b))+'</small></div></div>';
}
function overviewHours(r){
 const hours=n=>qty(M.num(n))+' h',total=M.num(r.opHours)+M.num(r.hhHours);
 return '<section class="acct-hours" aria-label="Logged total work hours"><div class="acct-hours-title">Work hours <small>Logged through today</small></div><div class="acct-hours-grid"><div class="acct-hours-total"><small>Total hours · OP + HH</small><strong>'+hours(total)+'</strong></div><div><small>OP paid hours</small><strong>'+hours(r.opHours)+'</strong></div><div class="acct-hours-hh"><small>HH total hours</small><strong>'+hours(r.hhHours)+'</strong></div></div><div class="acct-hours-detail"><span>HH breakdown:</span><b>Care '+hours(M.num(r.careMin)/60)+'</b><b>Drive '+hours(M.num(r.driveMin)/60)+'</b><b>Notes '+hours(M.num(r.notesMin)/60)+'</b></div></section>';
}
function overview(){
 const [a,b]=M.period(date,period),scope=earningsScope(model,a,b),r=scope.current,info=model.opTaxInfo(),alerts=paymentAlerts(),next=nextOPForecasts().find(x=>x.d>=M.today()),hhSchedule=hhDepositSchedule(),nextHH=hhSchedule.find(x=>x.d>=M.today()&&x.expected>0);
 const pending=money(hhSchedule.reduce((n,x)=>n+M.num(x.expected),0));
 const forecastSaved=Math.abs(scope.remaining.gross)>.005||Math.abs(scope.remaining.net)>.005;
 return '<div class="accounting-overview"><section class="card acct-hero"><div class="section-head"><div><h2>Income summary</h2><small>'+esc(scopeLabel())+' · Work date</small></div><button class="secondary" data-open-page="analytics">View report</button></div><div class="acct-kpis"><div><small>Logged gross earnings</small><strong>'+money(r.gross)+'</strong></div><div class="acct-primary"><small>Estimated net</small><strong>'+money(r.net)+'</strong></div></div>'+overviewHours(r)+overviewIncomeChart(r,a,b)+'<div class="acct-basis"><span>OP net retention <b>'+pct(info.netRatio)+'</b> · '+(info.auto?'Auto from '+info.count+' checks':'Manual fallback')+'</span><span>HH tax reserve <b>'+pct(model.settings.hh_tax_reserve)+'</b></span></div>'+(forecastSaved?'<div class="acct-projection"><span>Future saved entries <b>'+money(scope.remaining.gross)+' gross</b><small>Estimated net '+money(scope.remaining.net)+'</small></span><span>Total including saved future entries <b>'+money(scope.projected.gross)+' gross</b><small>Estimated net '+money(scope.projected.net)+'</small></span></div>':'')+'<p class="muted">All saved bonuses included. Logged earnings are through today. HH tax reserve is allocated within each year and may decrease when deductions are logged; estimates are not actual deposits or final tax liability.</p></section>'+overviewHHReserve()+'<section class="card"><div class="section-head"><div><h2>Cash received</h2><small>Selected period · Payment date</small></div><button class="secondary" data-open-page="cashflow">Cash flow</button></div>'+cashSummary(a,b)+'<small>OP is after payroll deductions; HH is before your taxes and expenses. These are not the same work-period totals.</small></section><section class="card"><div class="section-head"><h2>Payment watchlist</h2><span class="payment-badge '+(alerts.length?'pending':'matched')+'">'+alerts.length+' to review</span></div><div class="acct-watch"><div><small>Next OP paycheck · estimate</small><strong>'+money(next?.net??null)+'</strong><small>'+esc(next?.d||'No upcoming check')+'</small><button class="secondary" data-open-page="paychecks">OP paychecks</button></div><div><small>Next HH processing · estimate</small><strong>'+money(nextHH?.expected??null)+'</strong><small>'+esc(nextHH?.d||'No upcoming completed visits')+' · '+pending+' outstanding before tax</small><button class="secondary" data-open-page="hhpayments">HH payments</button></div></div>'+(alerts.length?'<div class="acct-alerts">'+alerts.slice(0,3).map(x=>'<div><span class="payment-badge '+x.tone+'">'+esc(x.source)+'</span><span><b>'+esc(x.title)+'</b><small>'+esc(x.detail)+'</small></span><button class="secondary" data-open-page="'+x.page+'">Review</button></div>').join('')+(alerts.length>3?'<small>Additional alerts are listed on the payment pages.</small>':'')+'</div>':'<small>No recorded discrepancies or overdue payment reminders.</small>')+'</section></div>';
}
function cashFlowPage(){
 const [a,b]=M.period(date,period);
 return '<section class="card"><div class="section-head"><h2>Cash received · selected period</h2><small>'+esc(scopeLabel())+'</small></div>'+cashSummary(a,b)+'<p class="muted">Deposits recorded by payment date. HH deposits are before tax; no combined net is calculated from these unlike amounts.</p></section>'+hhScheduleCard(a,b)+'<section class="card" id="cashFlowHistory" aria-label="Cash flow history"></section>';
}

function periodTitle(){return ({day:'Daily',week:'Weekly',month:'Monthly',year:'Yearly',all:'All-time'})[period]}
function periodBuckets(vm,d,scope){
 const [start,end]=M.period(d,scope),rows=[],fmt=(v,o)=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',...o}).format(M.day(v));
 const add=(a,b,label)=>{const r=vm.sum(a,b);rows.push({d:a,end:b,label,gross:r.gross,net:r.net,logged:[...vm.days.keys()].some(x=>x>=a&&x<=b)})};
 if(scope==='day'||scope==='week'){for(let a=start;a<=end;a=M.add(a,1))add(a,a,fmt(a,{weekday:'short',month:'short',day:'numeric'}))}
 else if(scope==='month'){for(let a=start;a<=end;){const weekEnd=M.period(a,'week')[1],b=weekEnd<end?weekEnd:end;add(a,b,fmt(a,{month:'short',day:'numeric'})+'–'+fmt(b,{day:'numeric'}));a=M.add(b,1)}}
 else if(scope==='year'){for(let i=1;i<=12;i++){const a=d.slice(0,4)+'-'+String(i).padStart(2,'0')+'-01';add(a,M.period(a,'month')[1],fmt(a,{month:'short'}))}}
 else {const years=[...new Set([...vm.days.keys()].map(x=>x.slice(0,4)).concat(d.slice(0,4)))].sort();for(const y of years)add(y+'-01-01',y+'-12-31',y)}
 return rows;
}
function trendHeading(){return ({day:'Daily income',week:'Daily income · selected week',month:'Weekly income · selected month',year:'Monthly income · '+date.slice(0,4),all:'Annual income · all records'})[period]}
function trend(vm=visualModel()){const rows=periodBuckets(vm,date,period),selected=rows.find(x=>x.d===trendSelection)||rows.find(x=>date>=x.d&&date<=x.end)||rows[0],shown=rows;const pos=Math.max(1,...shown.flatMap(x=>[x.gross,x.net])),neg=Math.max(0,...shown.flatMap(x=>[-x.gross,-x.net])),scale=(pos+neg)*1.18,baseline=(neg+(neg?0.09*(pos+neg):0))/scale*100;
 const column=(v,color)=>{const bottom=v>=0?baseline:baseline-Math.abs(v)/scale*100,top=bottom+Math.abs(v)/scale*100;return '<span class="trend-column '+color+'" style="bottom:'+bottom+'%;height:'+Math.abs(v)/scale*100+'%"></span><span class="trend-amount '+color+'" style="bottom:'+(v>=0?top:bottom)+'%;'+(v<0?'transform:translateY(100%);':'')+'">'+esc(money(v))+'</span>';};
 return '<div class="trend-chart visual-trend" style="--months:'+shown.length+';--desktop-cols:'+Math.min(6,shown.length)+';--mobile-cols:'+Math.min(3,shown.length)+'">'+shown.map(x=>'<button type="button" data-trend="'+x.d+'" class="trend-item '+(x===selected?'current':'')+'" aria-pressed="'+(x===selected)+'" aria-label="'+esc(x.label+': '+(x.logged?'gross '+money(x.gross)+', net '+money(x.net):'No records'))+'"><div class="trend-pair">'+(x.logged?column(x.gross,'gross')+column(x.net,'net'):'')+'<span class="zero-line" style="bottom:'+baseline+'%"></span></div><span>'+x.label+'</span>'+(x.logged?'<div class="trend-values"><span class="gross">'+esc(money(x.gross))+'</span><span class="net">'+esc(money(x.net))+'</span></div>':'<small class="trend-values">No records</small>')+'</button>').join('')+'</div><div class="legend"><span><i class="dot"></i> Gross</span><span><i class="dot gold"></i> Estimated net</span></div><div class="chart-selection">'+esc(selected.label)+' · '+(selected.logged?money(selected.gross)+' gross / '+money(selected.net)+' net':'No records')+'</div>';}
function opKey(d=date){return 'op:'+d}
function bonusKey(d=date){return 'bonus:'+d}
function newHHKey(d=date){return 'hh:new:'+d}
function draftPayload(key,p){return {...p,...(drafts.get(key)?.payload||{})}}
function manualActions(key,label,saved){return '<div class="manual-actions"><span class="manual-state" data-manual-state aria-live="polite">'+(manualBusy.has(key)?'Saving…':drafts.has(key)?'Unsaved changes':saved?'Saved ✓':'Not saved')+'</span><button type="submit" class="action" '+(manualBusy.has(key)?'disabled':'')+'>'+esc(label)+'</button></div>'}
function previewError(kind,p){if(Object.values(p).some(v=>typeof v==='number'&&(!Number.isFinite(v)||v<0)))return 'Enter valid nonnegative values.';if(kind==='op'&&['booked','completed'].some(k=>M.has(p[k])&&!Number.isInteger(p[k])))return 'Enter whole patient counts.';if(kind==='op'&&M.has(p.booked)&&M.has(p.completed)&&p.completed>p.booked)return 'Completed cannot exceed booked.';if(kind==='op'&&M.has(p.overtime_hours)&&M.has(p.paid_hours_override)&&p.overtime_hours>p.paid_hours_override)return 'Overtime cannot exceed paid hours.';if(kind==='hh'&&(!p.type||!p.status))return 'Select visit type and status to preview.';return '';}
function previewModel(kind,existing,d,p){const base=existing||{id:'local-preview-'+kind+'-'+d,kind,work_date:d,payload:kind==='hh'?{subtype:'visit'}:{}};const r={...base,payload:{...base.payload,...p}},list=records.filter(x=>kind==='op'?!(x.kind==='op'&&x.work_date===d):x.id!==base.id);return {vm:filteredModel([...list,r]),id:r.id};}
function remainingBonusPlan(vm,d,asOf=M.today()){const w=M.monday(d),f=vm.forecastWeek(d),days=[];for(let i=0;i<7;i++){const day=M.add(w,i),p=vm.op.get(day)?.payload||{};if(day<asOf||M.has(p.completed)||['Paid holiday','Unpaid off','Observation / Onboarding'].includes(p.status))continue;const working=[0,1,2,4].includes(i)||['FT clinic','PT clinic','Extra shift'].includes(p.status)||M.has(p.booked);if(working)days.push(day);}return {days,needed:f.toBonus,average:f.toBonus===0?0:days.length?f.toBonus/days.length:null};}
function remainingBonusRows(vm,d){const r=remainingBonusPlan(vm,d);return [['Remaining OP workdays',qty(r.days.length)],['Avg. visits needed / workday',r.average===null?'— (no shifts left)':qty(r.average)+' / day']]}
function opValues(vm,d,p){const x=vm.sum(d,d),f=vm.forecastWeek(d);return [['Cancelled',M.has(p.booked)&&M.has(p.completed)?qty(x.cancelled):'—'],['Cancellation rate',pct(x.cancelRate)],['Daily gross',money(x.opGross)],['To first weekly bonus',qty(f.toBonus)],...remainingBonusRows(vm,d),['Weekly productivity bonus',money(f.actual.productivity)]]}
function hhValues(detail){
 const gross=detail?.earned;
 const share=(amount,part=amount)=>amount==null?'—':money(amount)+(Number.isFinite(gross)&&gross>0&&Number.isFinite(part)?'\n('+pct(part/gross)+')':'');
 return [['Income',share(gross)],['Net / visit',share(detail?.netPerVisit,detail?.net)],['Net / hour',money(detail?.netHourly)],['Vehicle reserve',share(detail?.vehicle)],['Est. tax reserve',share(detail?.tax)]];
}
function previewComparison(saved,proposed,error){if(!proposed&&!error)return '<small>Saved results</small>'+dataRows(saved);if(error)return '<div class="preview-heading"><b>Live preview · not saved</b></div><p class="preview-warning" role="status">'+esc(error)+'</p><small>Saved results</small>'+dataRows(saved);return '<div class="preview-heading"><b>Live preview · not saved</b><small>Save to apply to dashboard</small></div><div class="preview-compare"><div class="preview-colhead"><span>Result</span><span>Saved</span><span>Preview</span></div>'+saved.map(([label,value],i)=>'<div class="preview-row"><span>'+esc(label)+'</span><span>'+esc(value)+'</span><strong class="'+(value!==proposed[i][1]?'preview-changed':'')+'">'+esc(proposed[i][1])+'</strong></div>').join('')+'</div>'}
function previewResults(kind,existing,d,p,dirty,invalid=false){if(kind==='op'&&!dirty)return '';const savedPayload=existing?.payload||{},saved=kind==='op'?opValues(model,d,savedPayload):hhValues(existing&&model.hhDetails.find(x=>x.id===existing.id));const note=kind==='hh'?'<p class="muted hh-share-note">Percentages are shares of gross visit income.</p>':'';if(!dirty)return kind==='hh'&&!existing?'<small>Visit calculation will appear as you enter details.</small>':previewComparison(saved,null,'')+note;const error=invalid?'Correct the highlighted input before calculating.':previewError(kind,p);if(error)return previewComparison(saved,null,error)+note;const {vm,id}=previewModel(kind,existing,d,p),proposed=kind==='op'?opValues(vm,d,p):hhValues(vm.hhDetails.find(x=>x.id===id));return previewComparison(saved,proposed,'')+note;}
function savedLine(items){return '<div class="saved-entry-values" tabindex="0" aria-label="'+esc(items.join(' · '))+'" title="'+esc(items.join(' · '))+'">'+items.map((x,i)=>'<span class="'+(i===0?'saved-entry-primary':'')+'">'+esc(x)+'</span>').join('')+'</div>'}
function opSavedSummary(op,d){
 if(!op)return '';const p=op.payload,r=model.sum(d,d),value=x=>M.has(x)?qty(x):'—';
 return '<div class="saved-entry-row saved-op-row" aria-label="Saved outpatient record">'+savedLine(['✓ Saved OP','Booked '+value(p.booked),'Completed '+value(p.completed),p.status||'No status',...(p.schedule_note?[p.schedule_note]:[]),qty(r.opHours)+' paid h','OT '+value(p.overtime_hours)+' h','Add. bonus '+money(M.num(p.extra_bonus)),'Gross '+money(r.opGross),'Est. net '+money(r.opNet)])+'</div>';
}
function hhSavedSummary(r,i,detail){
 const p=r.payload,key='hh:'+r.id,state=hhStatus(p.status),statusText=state==='No show'?'No-show':state||'Saved',value=(x,suffix='')=>M.has(x)?qty(x)+suffix:'—',busy=manualBusy.has(key),legacy=p.subtype==='legacy';
 const rate=M.has(p.agreed_rate)?money(p.agreed_rate):detail?.visits>0?money(detail.earned/detail.visits):'—';
 const items=legacy?['Imported totals',qty(detail?.visits)+' visits',money(detail?.earned)]:['Visit '+(i+1),hhScheduledTime(p.scheduled_time)||'Unscheduled',p.type==='Individual home'?'Home':p.type||'HH',rate+'/visit','Miles '+value(p.business_miles,' mi'),'Drive '+value(p.drive_min,'m'),'Care '+value(p.care_min,'m'),'Notes '+value(p.notes_min,'m'),'Gross '+money(M.num(detail?.earned)+M.num(p.extra_bonus))];
 return '<div class="saved-entry-row saved-hh-row" data-saved-hh="'+esc(r.id)+'">'+savedLine(items)+'<div class="saved-entry-actions"><span class="hh-state hh-state-'+esc(state.toLowerCase().replace(' ','-'))+'">'+esc(statusText)+'</span>'+(!legacy?'<button type="button" class="secondary" data-edit-hh-visit="'+esc(r.id)+'" '+(busy?'disabled':'')+'>Edit</button>':'')+'</div></div>';
}
function entry(){const op=model.op.get(date),p=draftPayload(opKey(),op?.payload||{}),saved=op?.payload||{},bonus=records.find(r=>r.kind==='import'&&r.payload.subtype==='bonus'&&r.work_date===date),bp=draftPayload(bonusKey(),bonus?.payload||{}),hh=records.filter(r=>r.kind==='hh'&&r.work_date===date),savedHH=hh.filter(meaningfulRecord),incomplete=hh.filter(r=>!meaningfulRecord(r)),f=model.forecastWeek(date),d=model.sum(date,date);
 return '<div class="entry-stack"><div class="section-head entry-day"><h2>'+esc(dateLabel(date))+'</h2><span class="pill">Manual saving</span></div>'+
 '<section class="card entry-card source-op"><div class="section-head"><h2>Outpatient</h2><div class="row">'+(op?'<button type="button" class="danger" data-delete="'+esc(op.id)+'">Delete OP</button>':'')+'<button class="secondary" data-open-page="op">Performance</button></div></div><form id="opForm" class="forms entry-forms" data-manual-key="'+esc(opKey())+'">'+inp('Booked','booked',p.booked,'number','step="1"')+inp('Completed','completed',p.completed,'number','step="1"')+sel('Work status','status',p.status||'',['','FT clinic','PT clinic','Paid holiday','Unpaid off','Extra shift','Observation / Onboarding'])+inp('Schedule / note','schedule_note',p.schedule_note,'text')+inp('Paid hours override','paid_hours_override',p.paid_hours_override)+inp('OT hours (included)','overtime_hours',p.overtime_hours)+inp('Additional OP bonus $','extra_bonus',p.extra_bonus)+manualActions(opKey(),'Save OP',!!op)+'</form><div data-live data-manual-preview class="inline-results">'+previewResults('op',op,date,p,drafts.has(opKey()))+'</div>'+opSavedSummary(op,date)+'</section>'+
 '<section class="card entry-card source-hh"><div class="section-head"><h2>Home Health</h2><div class="row"><span class="pill">'+savedHH.length+' saved record(s)</span><button type="button" class="secondary" data-open-page="hh">Performance</button></div></div><div class="hh-day-summary" aria-live="polite"><span><b>'+qty(d.hhVisits)+'</b> completed</span><span><b>'+qty(savedHH.filter(r=>hhStatus(r.payload.status)==='Booked').length)+'</b> booked</span><span><b>'+qty(savedHH.filter(r=>hhStatus(r.payload.status)==='Cancelled').length)+'</b> cancelled</span><span><b>'+qty(savedHH.filter(r=>hhStatus(r.payload.status)==='No show').length)+'</b> no-show</span><span><b>'+qty(d.hhBookings)+'</b> total logged</span></div><p class="muted">Book ahead or complete an unscheduled visit. Complete opens care and note times; Complete &amp; Save records earnings. Cancel visit and No-show save immediately. Do not enter patient identifiers.</p>'+visit(incomplete[0]||null,savedHH.length)+savedHH.map((r,i)=>visit(r,i)).join('')+incomplete.slice(1).map((r,i)=>visit(r,savedHH.length+i)).join('')+'<form id="hhBonus" class="bonus-form" data-manual-key="'+esc(bonusKey())+'">'+inp('Additional HH bonus $','hh_bonus',bp.hh_bonus)+manualActions(bonusKey(),'Save HH Bonus',!!bonus)+'</form></section></div>';
}
function hhStatus(value){const v=String(value||'').toLowerCase().trim().replace(/[-_]/g,' ');return ['completed','seen','done','visited'].includes(v)?'Completed':['cancelled','canceled'].includes(v)?'Cancelled':v==='no show'?'No show':v==='booked'?'Booked':'';}
function hhScheduledTime(value){const m=/^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(String(value||''));if(!m)return '';const hour=Number(m[1]);return (hour%12||12)+':'+m[2]+' '+(hour<12?'AM':'PM');}

function visit(r,i){const key=r?'hh:'+r.id:newHHKey(),p=draftPayload(key,r?.payload||{}),resume=r&&!meaningfulRecord(r),detail=r&&model.hhDetails.find(x=>x.id===r.id);if(r&&(p.subtype==='legacy'||!resume&&!hhExpanded.has(r.id)&&!drafts.has(key)&&!manualBusy.has(key)))return hhSavedSummary(r,i,detail);
 const state=hhStatus(r?.payload.status),draft=drafts.get(key),completing=draft?.completing===true||state==='Completed',busy=manualBusy.has(key),disabled=busy?' disabled':'',statusText=state==='No show'?'No-show':state||'Not saved';
 const button=(id,label,cls='secondary')=>'<button type="button" data-hh-action="'+id+'" class="'+cls+'"'+disabled+'>'+esc(label)+'</button>';
 const label=resume?'Resume incomplete visit':r?'Visit '+(i+1):'New visit',scheduled=hhScheduledTime(r?.payload.scheduled_time);
 const timing=completing?'<div class="hh-completion"><h4>'+(state==='Completed'?'Treatment & documentation':'Complete visit · enter actual time')+'</h4><div class="forms hh-timing">'+inp('Care min','care_min',p.care_min,'number','required')+inp('Notes min','notes_min',p.notes_min,'number','required')+'</div><small class="muted">Enter 0 if no time was needed.</small></div>':'';
 return '<div class="visit '+(r&&!resume?'':'new-visit')+'"><div class="visithead"><h3 class="hh-visit-title">'+esc(label)+(scheduled?' <span class="hh-scheduled-time">· '+esc(scheduled)+'</span>':'')+'</h3><div class="hh-visit-head"><span class="hh-state hh-state-'+(state.toLowerCase().replace(' ','-')||'new')+'">'+esc(statusText)+'</span>'+(r&&!resume?'<button type="button" class="secondary" data-close-hh-visit="'+esc(r.id)+'"'+disabled+'>Close</button>':'')+(r?'<button type="button" class="danger" data-delete="'+esc(r.id)+'"'+disabled+'>Delete</button>':'')+'</div></div><form class="forms hhForm" data-id="'+esc(r?.id||'')+'" data-manual-key="'+esc(key)+'">'+sel('Visit type','type',p.type||'',['','Facility','Individual home'])+inp('Visit Rate ($)','agreed_rate',p.agreed_rate)+inp('Scheduled time','scheduled_time',p.scheduled_time,'time')+inp('Business miles','business_miles',p.business_miles)+inp('Drive min','drive_min',p.drive_min)+timing+'<p class="hh-form-error" data-hh-error role="alert" hidden></p><div class="hh-workflow"><span class="manual-state" data-manual-state aria-live="polite">'+(busy?'Saving…':draft?'Unsaved changes':state?'Saved ✓':'Not saved')+'</span><div class="hh-workflow-buttons">'+(completing?button('finish',state==='Completed'?'Save completed visit':'Complete & Save','action')+(state==='Completed'?'':button('back','Back')):button('book',state==='Booked'?'Save booking':'Book visit')+button('start','Complete','action'))+(!completing||state==='Completed'?button('cancel','Cancel visit','danger')+button('no-show','No-show','secondary'):'')+'</div></div></form></div>';
}
function bindHH(el,existing,workDate){
 const key=el.dataset.manualKey,notice=el.querySelector('[data-manual-state]'),box=el.querySelector('[data-hh-error]'),oldState=hhStatus(existing?.payload.status);
 const showError=msg=>{box.hidden=!msg;box.textContent=msg;notice.textContent=msg?'Not saved':'Unsaved changes';};
 const setBusy=busy=>el.querySelectorAll('input,select,button').forEach(x=>x.disabled=busy);
 setBusy(manualBusy.has(key));
 const capture=()=>{if(locked||manualBusy.has(key))return;const old=drafts.get(key);drafts.set(key,{...old,payload:{...old?.payload,...readForm(el)}});showError('');};
 el.addEventListener('input',capture);el.addEventListener('change',capture);
 el.addEventListener('submit',e=>e.preventDefault());
 if(!existing){
 const trigger=document.createElement('button');trigger.type='button';trigger.className='secondary';trigger.textContent='Copy from History';el.closest('.visit').querySelector('.hh-visit-head').prepend(trigger);
 trigger.onclick=()=>{
 if(locked||manualBusy.has(key))return;
 const history=records.filter(r=>r.kind==='hh'&&r.payload?.subtype==='visit'&&['Facility','Individual home'].includes(r.payload.type)&&r.work_date<=workDate).sort((a,b)=>b.work_date.localeCompare(a.work_date)||String(b.payload.scheduled_time||'').localeCompare(String(a.payload.scheduled_time||'')));
 const dialog=document.createElement('dialog');dialog.className='hh-history-dialog';
 dialog.innerHTML='<div class="hh-history-head"><h2>Copy from HH History</h2><button type="button" class="secondary" data-close>Close</button></div><input type="search" placeholder="Search date, type, rate or time" aria-label="Search visit history"><div class="hh-history-list"></div>';
 const list=dialog.querySelector('.hh-history-list'),search=dialog.querySelector('input');
 const draw=()=>{const q=search.value.toLowerCase().trim();list.replaceChildren();const matches=history.filter(r=>[r.work_date,r.payload.type,r.payload.agreed_rate,hhScheduledTime(r.payload.scheduled_time),r.payload.business_miles,r.payload.drive_min,hhStatus(r.payload.status)].join(' ').toLowerCase().includes(q));if(!matches.length){list.textContent='No matching visit history.';return;}for(const r of matches){const p=r.payload,row=document.createElement('div');row.className='hh-history-row';for(const v of [r.work_date,p.type,M.has(p.agreed_rate)?money(p.agreed_rate):'—',hhScheduledTime(p.scheduled_time)||'—',M.has(p.business_miles)?p.business_miles+' mi':'—',M.has(p.drive_min)?p.drive_min+' min':'—',hhStatus(p.status)||'—']){const span=document.createElement('span');span.textContent=v;row.append(span);}const copy=document.createElement('button');copy.type='button';copy.className='action';copy.textContent='Copy';copy.onclick=()=>{if(locked||manualBusy.has(key)||!el.isConnected){dialog.close();return;}for(const field of ['type','agreed_rate','scheduled_time','business_miles','drive_min']){const input=el.querySelector('[data-field="'+field+'"]');if(input)input.value=p[field]??'';}capture();dialog.close();};row.append(copy);list.append(row);}};
 search.oninput=draw;dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);draw();dialog.showModal();
 };
 }
 const openTiming=()=>{const old=drafts.get(key);drafts.set(key,{...old,payload:{...old?.payload,...readForm(el)},completing:true});render();const form=[...content.querySelectorAll('.hhForm')].find(x=>x.dataset.manualKey===key);form?.querySelector('[data-field="care_min"]')?.focus();};
 const commit=next=>{
  const p=readForm(el),prior=drafts.get(key);
  if(!p.type){showError('Select Visit type before continuing.');el.querySelector('[data-field="type"]')?.focus();return;}
  if(!el.checkValidity()&&(next==='Completed'||[...el.querySelectorAll('[data-field]')].some(x=>!['care_min','notes_min'].includes(x.dataset.field)&&!x.checkValidity()))){showError('Enter valid non-negative values in the highlighted fields.');if(next==='Completed')el.reportValidity();else [...el.querySelectorAll('[data-field]')].find(x=>!['care_min','notes_min'].includes(x.dataset.field)&&!x.checkValidity())?.reportValidity();return;}
  if(next==='Completed'&&(!M.has(p.care_min)||!M.has(p.notes_min))){showError('Enter both Care min and Notes min (0 is allowed).');return;}
  if(oldState==='Completed'&&next!=='Completed'&&!confirm('Change this completed visit to '+(next==='No show'?'No-show':next)+'? Treatment and note times will be cleared; rate, mileage, scheduled time and drive time will remain.'))return;
  const base=existing||prior?.record||newRecord('hh',{subtype:'visit'},workDate),payload={...base.payload,...p,status:next};
  if(next!=='Completed'){payload.care_min=null;payload.notes_min=null;}
  if(!String(payload.purpose||'').trim())payload.purpose='Home Health patient visit';
  const r={...base,payload};drafts.set(key,{...prior,payload:{...prior?.payload,...p},record:base,completing:next==='Completed'});manualBusy.add(key);notice.textContent='Saving…';setBusy(true);status('Saving…');
  queue=queue.catch(()=>{}).then(async()=>{if(locked)return;const {data,error}=await db.from('tyc_income_records').upsert({...r,updated_at:new Date().toISOString()},{onConflict:'id'}).select('id').single();if(error||data?.id!==r.id)throw error||Error('Save not confirmed');if(locked)return;
   const i=records.findIndex(x=>x.id===r.id);if(i<0)records.push(r);else records[i]=r;drafts.delete(key);hhExpanded.delete(r.id);manualBusy.delete(key);model=filteredModel();if(page==='entry')render();else refreshDerived();status((next==='No show'?'No-show':next)+' saved ✓');
  }).catch(err=>{console.error('HH status save failed',err?.code||err?.message);manualBusy.delete(key);if(locked)return;status('Save failed — entries retained. Try again.');if(page==='entry'){render();const current=[...content.querySelectorAll('.hhForm')].find(x=>x.dataset.manualKey===key);if(current){current.querySelector('[data-manual-state]').textContent='Save failed — retry';const b=current.querySelector('[data-hh-error]');b.hidden=false;b.textContent='Save was not confirmed. Your entries were retained; try the same action again.';}}});
 };
 el.querySelectorAll('[data-hh-action]').forEach(btn=>btn.onclick=()=>{if(locked||manualBusy.has(key))return;const action=btn.dataset.hhAction;if(action==='start'){const type=el.querySelector('[data-field="type"]');if(!type.value){showError('Select Visit type before continuing.');type.focus();return;}if(!el.checkValidity()){el.reportValidity();return;}openTiming();}else if(action==='back'){const prior=drafts.get(key);drafts.set(key,{...prior,payload:{...prior?.payload,...readForm(el)},completing:false});render();}else if(action==='book')commit('Booked');else if(action==='finish')commit('Completed');else if(action==='cancel')commit('Cancelled');else if(action==='no-show')commit('No show');});
}

function bindManual(el,kind,existing,workDate){const key=el.dataset.manualKey,notice=el.querySelector('[data-manual-state]');
 const setBusy=busy=>{el.querySelectorAll('input,select,button[type=submit]').forEach(x=>x.disabled=busy);};
 setBusy(manualBusy.has(key));
 const hhError=el.querySelector('[data-hh-error]');const showHHError=(msg)=>{if(hhError){hhError.hidden=!msg;hhError.textContent=msg;}notice.textContent=msg||'Unsaved changes';};
 const capture=()=>{if(locked||manualBusy.has(key))return;if(hhError){hhError.hidden=true;hhError.textContent='';}const old=drafts.get(key),p=readForm(el);drafts.set(key,{...old,payload:p});notice.textContent='Unsaved changes';const preview=el.nextElementSibling;if(preview?.hasAttribute('data-manual-preview')&&kind==='op')preview.innerHTML=previewResults(kind,existing,workDate,p,true,!el.checkValidity());};
 el.addEventListener('input',capture);el.addEventListener('change',capture);
 el.addEventListener('submit',e=>{e.preventDefault();if(locked||manualBusy.has(key))return;if(!el.checkValidity()){if(kind==='hh')showHHError('Correct the highlighted field before saving.');el.reportValidity();return;}const p=readForm(el);
  if(kind==='op'&&M.has(p.booked)&&M.has(p.completed)&&p.completed>p.booked){notice.textContent='Completed cannot exceed booked.';return}
  if(kind==='op'&&M.has(p.overtime_hours)&&M.has(p.paid_hours_override)&&p.overtime_hours>p.paid_hours_override){notice.textContent='Overtime cannot exceed paid hours.';return}
  if(kind==='hh'&&(!p.type||!p.status)){const missing=!p.type?'type':'status';showHHError('Select '+(!p.type?'Visit type':'Status')+' before saving.');el.querySelector('[data-field="'+missing+'"]')?.focus();return}
  if(!existing&&kind!=='hh'&&!Object.values(p).some(M.has)){notice.textContent='Enter a value before saving.';return}
  const old=drafts.get(key),base=existing||old?.record||newRecord(kind,kind==='import'?{subtype:'bonus'}:kind==='hh'?{subtype:'visit'}:{},workDate),r={...base,payload:{...base.payload,...p}};
  if(kind==='hh'&&!String(r.payload.purpose||'').trim())r.payload.purpose='Home Health patient visit';
  const clearing=kind!=='hh'&&!meaningfulRecord(r);if(clearing&&!existing){drafts.delete(key);notice.textContent='No record to save.';return;}if(clearing&&!confirm('All values are empty. Delete the saved entry?'))return;
  drafts.set(key,{payload:p,record:base});manualBusy.add(key);notice.textContent='Saving…';setBusy(true);status('Saving…');
  queue=queue.catch(()=>{}).then(async()=>{if(locked)return;const {data,error}=clearing?await db.from('tyc_income_records').delete().eq('id',r.id).eq('user_id',user.id).select('id').single():await db.from('tyc_income_records').upsert({...r,updated_at:new Date().toISOString()},{onConflict:'id'}).select('id').single();if(error||data?.id!==r.id)throw error||Error('Save not confirmed');if(locked)return;
   const i=records.findIndex(x=>x.id===r.id);if(clearing){if(i>=0)records.splice(i,1);}else if(i<0)records.push(r);else records[i]=r;
   drafts.delete(key);manualBusy.delete(key);model=filteredModel();if(page==='entry')render();else refreshDerived();status(clearing?'Deleted ✓':'Saved ✓');
  }).catch(err=>{console.error('Manual save failed',err?.code||err?.message);manualBusy.delete(key);if(locked)return;status('Save failed — your changes are still in the form. Try again.');if(page==='entry'){render();const current=[...content.querySelectorAll('[data-manual-key]')].find(x=>x.dataset.manualKey===key);if(current){current.querySelector('[data-manual-state]').textContent='Save failed — retry';const errBox=current.querySelector('[data-hh-error]');if(errBox){errBox.hidden=false;errBox.textContent='Save was not confirmed. Your entries are retained; try Save Visit again.';}}}});
 });
}
function weeklyHero(f){
 const threshold=M.num(model.settings.threshold)+1,max=Math.max(threshold,f.booked,f.seen,f.expected,1),actualWidth=f.seen/max*100,expectedWidth=Math.max(0,f.expected-f.seen)/max*100,mark=threshold/max*100,pace=remainingBonusPlan(model,date),gap=f.projectedToBonus===0?'Projected first bonus reached':qty(f.projectedToBonus)+' more visits projected to first bonus';
 const booked=period==='week'?[['Bookings incl. forecast',qty(f.booked)]]:[['Saved weekly bookings',qty(f.actual.booked)],['Bookings incl. forecast',qty(f.booked)]];
 return '<section class="card weekly-card"><h2>Weekly bonus progress · selected week</h2><p class="muted weekly-date">'+esc(M.monday(date))+' – '+esc(M.add(M.monday(date),6))+'</p><div class="bonus-actual"><div class="bonus-remaining"><small>Visits to first bonus</small><b>'+qty(f.toBonus)+'</b><small>'+(f.toBonus===0?'Bonus reached ✓':'Based on actual visits')+'</small></div><div><small>Avg. visits needed / workday</small><b>'+(pace.average===null?'—':qty(pace.average)+' <span>/ day</span>')+'</b><small>'+qty(pace.days.length)+' remaining OP workdays'+(pace.average===null?' · No shifts left':'')+'</small></div></div><div class="section-head"><span>Actual completed / first bonus</span><strong>'+qty(f.seen)+' / '+qty(threshold)+'</strong></div><div class="progress-rail"><span class="actual" style="width:'+actualWidth+'%"></span><span class="projected" style="width:'+expectedWidth+'%"></span><i style="left:'+Math.min(99.5,mark)+'%"></i></div><div class="legend"><span><i class="dot"></i> Actual</span><span><i class="dot gold"></i> Projected remaining</span></div>'+dataRows([['Expected total visits',qty(f.expected)],['Earned bonus',money(f.actual.productivity)],['Est. bonus',money(f.bonus)],...booked,['Visits above base',qty(Math.max(0,f.seen-model.settings.threshold))]])+'<div class="weekly-message">Forecast: '+esc(gap)+'</div></section>';
}
function outlook(open=false){const month=date.slice(0,7),start=M.monday(month+'-01'),end=M.period(date,'month')[1],weeks=[];for(let d=start;d<=end;d=M.add(d,7)){const f=model.forecastWeek(d),max=Math.max(M.num(model.settings.threshold)+1,f.booked,f.expected,f.seen,1),label=d+' – '+M.add(d,6);
 weeks.push('<details class="op-week-detail"><summary><span><b>'+esc(label)+'</b><small>'+qty(f.seen)+' actual · '+qty(f.expected)+' projected</small></span><strong>'+money(f.actual.productivity)+'</strong></summary><div class="op-week-body"><div class="progress-rail"><span class="actual" style="width:'+f.seen/max*100+'%"></span><span class="projected" style="width:'+Math.max(0,f.expected-f.seen)/max*100+'%"></span></div><div class="legend"><span><i class="dot"></i> Actual</span><span><i class="dot gold"></i> Projected remaining</span></div>'+dataRows([['Booked (saved)',qty(f.actual.booked)],['Bookings incl. forecast',qty(f.booked)],['Completed',qty(f.seen)],['Expected total',qty(f.expected)],['Earned bonus',money(f.actual.productivity)],['Forecast bonus',money(f.bonus)],['Actual gap',qty(f.toBonus)],['Projected gap',qty(f.projectedToBonus)]])+'</div></details>');}
 return details('Weekly outlook · '+month,'<p class="muted op-outlook-caption">Full Monday–Sunday weeks overlapping the selected month, including boundary days. Tap a week for details.</p>'+weeks.join(''),open);
}
function weekdayAnalysis(){const rows=M.analytics(model,date,period).weekdays.filter(k=>k.days>0),valid=rows.filter(k=>k.booked>0),high=valid.length?valid.reduce((a,b)=>a.rate>=b.rate?a:b):null,low=valid.length?valid.reduce((a,b)=>a.rate<=b.rate?a:b):null;return '<section class="card"><h2>Cancellation by weekday</h2><p class="muted">Cancellation rate across the selected period</p>'+(high?'<div class="eff-grid">'+effTile('Highest cancellation',high.label+' · '+pct(high.rate))+effTile('Lowest cancellation',low.label+' · '+pct(low.rate))+'</div>':'')+rows.map(k=>'<div class="cancel-visual"><div class="eff-line"><b>'+esc(k.label)+'</b><strong>'+pct(k.rate)+'</strong></div><div class="cancel-track"><span style="width:'+Math.min(100,Math.max(0,Number(k.rate)||0)*100)+'%;background:'+(k===high?'#b38c47':'#203b56')+'"></span></div><small>Avg. '+qty(k.seen/k.days)+' completed / '+qty(k.booked/k.days)+' booked · '+qty(k.cancelled)+' cancelled / '+qty(k.booked)+' booked · '+k.days+' logged days</small></div>').join('')+(!rows.length?'<p class="muted">No completed logs in this period.</p>':'')+'<p class="muted">Future bookings and unfinished logs are excluded.</p></section>';}
function opDayStandard(vm,d){
 const p=vm.op.get(d)?.payload||{},i=(M.day(d).getUTCDay()+6)%7,off=['Paid holiday','Unpaid off','Observation / Onboarding'].includes(p.status),work=[0,1,2,4].includes(i)||['FT clinic','PT clinic','Extra shift'].includes(p.status)||M.has(p.booked)||M.has(p.completed);
 return off||!work?0:M.num(vm.settings.daily_bookings)*(p.status==='PT clinic'?.5:1);
}
function scopedOPPerformance(vm,selected,scope){
 const [start,end]=scope==='week'?[M.monday(selected),M.add(M.monday(selected),6)]:M.period(selected,scope),r=vm.sum(start,end>M.today()?M.today():end),logged=[...vm.op.entries()].filter(([d,x])=>d>=start&&d<=end&&d<=M.today()&&M.has(x.payload.completed)),first=M.num(vm.settings.threshold)+1;
 const weekly=scope==='week',working=logged.filter(([d])=>opDayStandard(vm,d)>0);
 const weeks=[...new Set(working.map(([d])=>M.monday(d)))],reached=weeks.filter(w=>vm.sum(w,M.add(w,6)).seen>=first).length;
 const target=weekly?first:scope==='day'?opDayStandard(vm,selected):working.reduce((n,[d])=>n+opDayStandard(vm,d),0);
 const completed=weekly?r.seen:working.reduce((n,[,x])=>n+M.num(x.payload.completed),0);
 return {r,first,completed,target,rate:target>0&&(weekly||working.length)?completed/target:null,loggedDays:logged.length,weekly,weeks:weeks.length,reached};
}
function volumeRows(vm,selected){
 const w=M.monday(selected);
 return Array.from({length:7},(_,i)=>{
  const d=M.add(w,i),p=vm.op.get(d)?.payload||{},off=['Paid holiday','Unpaid off','Observation / Onboarding'].includes(p.status),work=[0,1,2,4].includes(i)||['FT clinic','PT clinic','Extra shift'].includes(p.status)||M.has(p.booked)||M.has(p.completed);
  const target=opDayStandard(vm,d),actual=M.has(p.completed)?M.num(p.completed):null,booked=M.has(p.booked)?M.num(p.booked):null;
  const cancelled=actual!==null&&booked!==null?Math.max(0,booked-actual):null;
  return {d,p,off,work,target,actual,booked,cancelled,cancelRate:cancelled!==null&&booked>0?cancelled/booked:null};
 });
}
function dailyVolume(single=false){
 const w=M.monday(date),rows=volumeRows(model,date).filter(x=>!single||x.d===date),max=Math.max(1,...rows.map(x=>Math.max(x.actual??0,x.booked??0,x.target||0))),sum=k=>rows.reduce((n,x)=>n+(x[k]??0),0);
 const total=k=>rows.some(x=>x[k]!==null)?qty(sum(k)):'—';
 return '<section class="card visual-card patient-volume"><h2>Daily patient volume · '+(single?'selected day':'selected week')+'</h2><p class="muted">'+(single?date:w+' – '+M.add(w,6))+' · Saved records</p><div class="eff-grid volume-kpis">'+effTile('Booked',total('booked'))+effTile('Completed',total('actual'))+effTile('Cancelled',total('cancelled'))+'</div><div class="volume-columns" style="grid-template-columns:repeat('+rows.length+',minmax(0,1fr))">'+rows.map(x=>{
 const day=new Intl.DateTimeFormat('en',{weekday:'short',timeZone:'UTC'}).format(M.day(x.d)),actual=x.actual??0,cancel=x.cancelled??0,planned=x.actual===null?(x.booked??0):0;
 return '<div class="volume-column"><b>'+qty(x.actual)+' / '+qty(x.booked)+'</b><div class="volume-column-track" role="img" aria-label="'+esc(day+': '+qty(x.actual)+' completed, '+qty(x.booked)+' booked, '+qty(x.cancelled)+' cancelled')+'"><span class="vc-completed" style="height:'+actual/max*100+'%"></span><span class="vc-cancelled" style="bottom:'+actual/max*100+'%;height:'+cancel/max*100+'%"></span><span class="vc-planned" style="height:'+planned/max*100+'%"></span></div><strong>'+day+'</strong><small>'+ (x.cancelRate===null?(x.off||!x.work?'Off / no log':'—'):pct(x.cancelRate))+'</small></div>';
 }).join('')+'</div><div class="legend"><span><i class="dot"></i> Completed</span><span><i class="dot gold"></i> Cancelled</span><span><i class="outline-dot"></i> Booked only</span></div></section>';
}
function scopedPatientVolume(){
 if(period==='day'||period==='week')return dailyVolume(period==='day');
 const rows=periodBuckets(model,date,period).map(b=>{
  const logs=[...model.op.entries()].filter(([d])=>d>=b.d&&d<=b.end),actualLogs=logs.filter(([,x])=>M.has(x.payload.completed)),bookedLogs=logs.filter(([,x])=>M.has(x.payload.booked)),r=model.sum(b.d,b.end);
  const target=actualLogs.reduce((sum,[d])=>sum+opDayStandard(model,d),0);
  return {...b,actual:actualLogs.length?r.seen:null,booked:bookedLogs.length?r.booked:null,target,cancel:r.cancelRate};
 });
 const max=Math.max(1,...rows.map(x=>Math.max(x.target,x.actual??0,x.booked??0))),width=n=>Math.max(0,n)/max*100;
 return '<section class="card visual-card patient-volume"><h2>'+({month:'Weekly',year:'Monthly',all:'Annual'})[period]+' patient volume</h2><p class="muted">Completed / booked (saved) · standard uses completed log days</p>'+rows.map(x=>{
  const detail='Standard: '+qty(x.target||null)+' · Cancel rate: '+pct(x.cancel);
  return '<div class="volume-row patient-volume-row aggregate-volume-row"><span class="volume-day">'+esc(x.label)+'</span><div class="viz-track" role="img" aria-label="'+esc(x.label+': completed '+qty(x.actual)+', booked '+qty(x.booked)+', '+detail)+'">'+(x.booked!==null?'<span class="forecast" style="width:'+width(x.booked)+'%"></span>':'')+(x.actual!==null?'<span class="navy" style="width:'+width(x.actual)+'%"></span>':'')+(x.target?'<i style="left:'+Math.min(99.5,width(x.target))+'%"></i>':'')+'</div><b>'+qty(x.actual)+' / '+qty(x.booked)+'</b><small class="volume-detail">'+esc(detail)+'</small></div>';
 }).join('')+'<div class="legend"><span><i class="dot"></i> Completed</span><span><i class="outline-dot"></i> Booked</span><span>│ Logged standard</span></div></section>';
}
function opDisclosure(title,html){const body=html.replace(/<h2>[^<]*<\/h2>/,'');return '<div class="op-fold">'+details(title,body)+'</div>';}
function opPage(){const perf=scopedOPPerformance(model,date,period),r=perf.r,f=model.forecastWeek(date),target=perf.target,rate=perf.rate,longRange=['month','year','all'].includes(period);
 const goalLabel=perf.weekly?'Weekly completed / first bonus':'Completed / productivity standard';
 const scopeMetrics=[[goalLabel,qty(perf.completed)+' / '+qty(target)]];
 scopeMetrics.push(['Completed visits',qty(r.seen)],['Booked visits (through today)',qty(r.booked)],['Cancelled visits',qty(r.cancelled)],['Cancellation rate',pct(r.cancelRate)]);
 if(longRange)scopeMetrics.push(['Weeks reaching first bonus / logged weeks',qty(perf.reached)+' / '+qty(perf.weeks)],['Earned productivity bonus',money(r.productivity)],['Completed log days',qty(perf.loggedDays)]);
 const caption=perf.weekly?'100% = first weekly bonus at '+qty(perf.first)+' completed visits. Cancellation uses completed logs only.':'100% = productivity standard for completed workday logs (FT daily standard, PT half standard; holidays and off days excluded). Unfinished logs are excluded. Cancellation is calculated separately.';
 const summary='<div class="scope-summary"><h2>'+esc(scopeLabel())+' · Outpatient</h2></div><section class="card visual-card"><h2>Outpatient performance · '+esc(periodTitle().toLowerCase())+'</h2><div class="ring-layout">'+ring(rate==null?null:rate*100,rate==null?'—':(rate*100).toFixed(1)+'%',perf.weekly?'Weekly bonus goal':'Productivity rate')+dataRows(scopeMetrics)+'</div><p class="muted">'+esc(caption)+'</p></section>';
 if(period==='day')return summary+workTimeCard(r,'op');
 if(period==='week'){
 const hero=weeklyHero(f).replace(/<h2>[^<]*<\/h2>/,'').replace(/<p class="muted weekly-date">[^<]*<\/p>/,'');
 const body=hero.replace(/^<section[^>]*>/,'').replace(/<\/section>$/,'');
 return summary.replace(/<\/section>$/,body+'</section>')+workTimeCard(r,'op')+dailyVolume(false);
 }
 if(period==='month')return summary+workTimeCard(r,'op')+outlook(true)+weekdayAnalysis();
 const [start,end]=M.period(date,period),keys=[...new Set([...model.op.keys()].filter(d=>d>=start&&d<=end).map(d=>d.slice(0,period==='year'?7:4)))].sort();
 const rows=keys.map(k=>{const [a,b]=M.period(k+(period==='year'?'-01':'-01-01'),period==='year'?'month':'year'),x=model.sum(a,b);return [k,qty(x.seen),qty(x.booked),pct(x.cancelRate),money(x.productivity)];});
 return summary+workTimeCard(r,'op')+'<section class="card"><h2>'+ (period==='year'?'Monthly performance trend':'Annual performance trend')+'</h2>'+table(['Period','Completed','Booked','Cancel rate','Bonus'],rows)+'</section>'+weekdayAnalysis();
}
function hhTypeAnalysis(){const rows=M.analytics(model,date,period,M.today()).groups.filter(x=>x.bookings||x.visits);return '<section class="card"><h2>Profitability by visit type</h2>'+(rows.length?compareBars(rows.map(x=>({label:x.label,gross:x.grossPerVisit,net:x.netPerVisit})))+table(['Type','Visits','Avg miles','Avg work min','Net / visit'],rows.map(x=>[x.label,qty(x.visits),qty(x.milesPerVisit),qty(x.minutesPerVisit),money(x.netPerVisit)])):'<div class="empty-state">No HH visits in the selected period.</div>')+'<p class="muted">Visit-type net includes estimated visit-level tax and vehicle cost, excluding shared equipment and general bonuses.</p></section>';}
function hourlyComparison(r){const op=r.opHours?(r.opNet)/r.opHours:null,hh=r.hhNetHourly,max=Math.max(1,op??0,hh??0);return '<section class="card visual-card"><h2>OP vs. HH · effective hourly</h2>'+[['Outpatient',op,r.opHourly,'navy'],['Home Health',hh,r.hhHours?r.hhGross/r.hhHours:null,'hh']].map(([l,v,g,c])=>'<div class="net-compare source-'+(c==='navy'?'op':'hh')+'"><div><span>'+l+'</span><strong>'+money(v)+(v==null?'':'/hr net')+'</strong></div><div class="viz-track"><span class="'+c+'" style="width:'+Math.max(0,v??0)/max*100+'%"></span></div><small class="muted">Gross / hour: '+money(g)+'</small></div>').join('')+'<p class="muted">OP: paid hours; net uses observed paycheck retention. HH: driving, care and notes; net includes estimated taxes and tracked costs.</p></section>';}
function hhShare(value,gross){return money(value)+(value!=null&&Number.isFinite(gross)&&gross>0?' ('+pct(value/gross)+')':'')}
function hhEarningsBreakdown(r){
 const gross=r.hhGross,items=[['Net after costs',r.hhNet,'navy'],['Estimated tax reserve',r.hhTax,'gold'],['Vehicle reserve',r.vehicle,'slate'],['Other business expenses',r.expenseCash,'pale']];
 return '<section class="card visual-card source-hh"><h2>HH earnings breakdown</h2><div class="section-head"><span>Gross income</span><strong>'+money(gross)+'</strong></div>'+(gross>0&&r.hhNet>=0?visualStack(items):'')+visualLegend(items,v=>hhShare(v,gross))+dataRows([['After estimated tax (before costs)',money(gross-r.hhTax)],['Additional bonus (included in gross)',money(r.hhExtra)]])+'<p class="muted">Percentages use gross HH income for the selected period, including bonuses.</p></section>';
}
function hhHourlyDetails(vm){
 const [a,b]=M.period(date,period),rows=vm.hhDetails.filter(x=>x.work_date>=a&&x.work_date<=b&&x.work_date<=M.today()),groups=M.analytics(vm,date,period,M.today()).groups.filter(x=>x.bookings||x.visits);
 return details('HH hourly earnings detail','<h3>By visit type</h3>'+table(['Type','Visits','Net / hour'],groups.map(x=>[x.label,qty(x.visits),money(x.netHourly)]))+'<h3>By visit</h3>'+table(['Date','Type','Status','Work time (hrs)','Net / hour'],rows.map(x=>[x.work_date,x.payload.type||'Legacy',x.payload.status||'Imported',qty(x.mins/60),money(x.netHourly)]))+'<p class="muted">Per-visit hourly rates exclude general bonuses and shared costs. Work time includes driving, care and notes. Blank rates mean no logged time.</p>',false,'hh');
}
function hhPage(){let [a,b]=M.period(date,period),r=earningsScope(model,a,b).current,rows=model.hhDetails.filter(x=>x.work_date>=a&&x.work_date<=b&&x.work_date<=M.today()),mins=r.driveMin+r.careMin+r.notesMin;return '<div class="scope-summary"><h2>'+esc(scopeLabel())+' · Home Health</h2></div><div class="visual-kpis hh-kpis">'+card('Net after costs',money(r.hhNet),true)+card('Net per visit',money(r.hhNetPerVisit))+card('Completed visits',qty(r.hhVisits))+card('Bookings / logged',qty(r.hhBookings),false,qty(r.hhCanceled)+' cancelled')+card('Business mileage',qty(r.businessMiles)+' mi')+card('Total work time',qty(r.hhHours)+' hrs',false,'Care + drive + notes')+'</div><section class="card visual-card"><h2>Time distribution</h2>'+visualStack([['Treatment',r.careMin,'navy'],['Driving',r.driveMin,'gold'],['Notes',r.notesMin,'slate']])+visualLegend([['Treatment',r.careMin,'navy'],['Driving',r.driveMin,'gold'],['Notes',r.notesMin,'slate']],v=>qty(v/60)+' hrs · '+(mins?pct(v/mins):'—'))+'</section>'+workTimeCard(r,'hh')+hhEarningsBreakdown(r)+hhTypeAnalysis()+details('Per-visit net earnings',table(['Date','Type','Status','Gross','Miles','Work hours','Vehicle ($ / %)','Tax reserve ($ / %)','Net ($ / %)','Net / visit'],rows.map(x=>[x.work_date,x.payload.type||'Legacy',x.payload.status||'Imported',money(x.earned),qty(x.payload.business_miles),qty(x.mins/60),hhShare(x.vehicle,x.earned),hhShare(x.tax,x.earned),hhShare(x.net,x.earned),money(x.netPerVisit)]))+'<p class="muted">Percentages use gross visit income. Individual visits exclude shared expenses and general bonuses.</p>');}
function expenses(){let r=report(),list=records.filter(x=>x.kind==='expense'&&x.work_date>=M.period(date,period)[0]&&x.work_date<=M.period(date,period)[1]).sort((a,b)=>b.work_date.localeCompare(a.work_date));return '<div data-live class="grid key-grid">'+card('Business mileage',qty(r.businessMiles))+card('Mileage deduction est.',money(r.mileageDeduction))+card('Business costs',money(r.expenseCash))+card('Potential tax savings',money(r.estimatedTaxSavings),true)+'</div><details class="card disclosure"><summary>Detailed cost and deduction estimates</summary><div class="disclosure-body" data-live>'+dataRows([['Vehicle reserve',money(r.vehicle)],['Expense deduction estimate',money(r.expenseDeduction)],['Needs review',money(r.review)],['Estimated tax payments logged',money(r.taxPayments)]])+'</div></details><div><section class="card"><div class="toolbar"><h2>Expenses · selected period</h2><button class="action" id="addExpense">+ Expense for '+esc(date)+'</button></div>'+list.map(x=>'<div class="visit"><div class="visithead"><strong>Expense · '+esc(x.work_date)+'</strong><button class="danger" data-delete="'+x.id+'">Delete</button></div><form class="forms expenseForm" data-id="'+x.id+'">'+inp('Category','category',x.payload.category,'text')+inp('Item / purpose','item',x.payload.item,'text')+inp('Amount $','amount',x.payload.amount)+inp('Business use %','business_use',(M.has(x.payload.business_use)?(x.payload.business_use<=1?x.payload.business_use*100:x.payload.business_use):100))+sel('Tax treatment','tax_treatment',x.payload.tax_treatment||'Review',['Review','Deductible','Non-deductible','Tax payment'])+inp('Receipt reference','receipt',x.payload.receipt,'text')+'</form></div>').join('')+'<p class="muted">Tax estimates use your editable reserve rates. No separate vehicle expense deduction is included with mileage.</p></section></div>'}
function forecast(){
 const today=M.today(),year=date.slice(0,4),s=model.settings;
 // In planning only, extend saved entries with future schedule and observed HH pace.
 const recentStart=M.add(today,-89),history=model.sum(recentStart,today),first=model.hhDetails.filter(h=>h.visits>0&&h.work_date>=recentStart&&h.work_date<=today).map(h=>h.work_date).sort()[0],days=first?Math.max(1,Math.round((Date.parse(today)-Date.parse(first))/86400000)+1):0;
 const hhGrossDay=days?(history.hhGross-history.hhExtra)/days:0,hhNetDay=days?(history.hhNet-history.hhExtra+Math.min(history.hhTax,history.hhExtra*s.hh_tax_reserve))/days:0;
 function project(a,b){
  const saved=model.sum(a,b),earned=model.sum(a,b>today?today:b);let opExtra=0,hhExtra=0,hhNetExtra=0;
  for(let w=M.monday(a);w<=b;w=M.add(w,7)){
   const fw=model.forecastWeek(w);let seen=fw.seen;
   for(let i=0;i<7;i++){
    const d=M.add(w,i);if(d<today)continue;
    const p=model.op.get(d)?.payload||{},x=model.sum(d,d),off=p.status==='Unpaid off',holiday=p.status==='Paid holiday',pt=p.status==='PT clinic',working=[0,1,2,4].includes(i)||['FT clinic','PT clinic','Extra shift'].includes(p.status)||M.has(p.booked);
    if(off||M.has(p.completed))continue;
    const hours=M.has(p.paid_hours_override)?M.num(p.paid_hours_override):holiday?M.num(s.holiday_hours):working?M.num(s.daily_hours)*(pt?.5:1):0;
    const extra=Math.max(0,hours-x.opHours)*model.opRate(d),prior=seen;
    if(!holiday&&working)seen+=(M.has(p.booked)?M.num(p.booked):M.num(s.daily_bookings)*(pt?.5:1))*(1-fw.cancelRate);
    const bonus=(Math.max(0,Math.round(seen)-s.threshold)-Math.max(0,Math.round(prior)-s.threshold))*s.bonus_per_visit;
    if(d>=a&&d<=b)opExtra+=extra+bonus;
   }
  }
  for(let d=a>today?a:M.add(today,1);d<=b;d=M.add(d,1)){const x=model.sum(d,d);if(x.hhVisits||x.hhGross-x.hhExtra>0)continue;hhExtra+=hhGrossDay;hhNetExtra+=hhNetDay}
  const og=saved.opGross+opExtra,on=saved.opNet+opExtra*model.currentOpNetRatio,hg=saved.hhGross+hhExtra,hn=saved.hhNet+hhNetExtra;
  return {og,on,hg,hn,gross:og+hg,net:on+hn,earned};
 }
 const netMode=forecastIncomeMode==='net',buckets=[['Annual outlook',...M.period(date,'year')],['Monthly outlook',...M.period(date,'month')],['Weekly outlook',...M.period(date,'week')]];
 const switcher='<div class="ov-chart-switch forecast-view-switch" role="group" aria-label="Forecast income basis">'+[['gross','Gross'],['net','Estimated net']].map(([id,label])=>'<button type="button" class="secondary '+(forecastIncomeMode===id?'ov-mode-active':'')+'" data-forecast-income-mode="'+id+'" aria-pressed="'+(forecastIncomeMode===id)+'">'+label+'</button>').join('')+'</div>';
 const cards=buckets.map(([label,a,b],i)=>{
  const x=project(a,b),logged=x.earned,opEarned=netMode?logged.opNet:logged.opGross,hhEarned=netMode?logged.hhNet:logged.hhGross,opTotal=netMode?x.on:x.og,hhTotal=netMode?x.hn:x.hg;
  const total=opTotal+hhTotal,earned=opEarned+hhEarned,remaining=total-earned,valid=total>0&&earned>=0&&remaining>=-0.005,remainingShare=valid?Math.max(0,remaining/total*100):0,earnedShare=valid?100-remainingShare:0;
  const bar=valid?'<div class="forecast-progress" role="img" aria-label="'+esc('Earned '+money(earned)+'; remaining forecast '+money(remaining))+'"><span class="forecast-earned" style="width:'+earnedShare+'%"></span><span class="forecast-remaining" style="width:'+remainingShare+'%"></span></div>':'<div class="forecast-progress-empty">'+(total===0&&earned===0&&remaining===0?'No earnings or forecast':'Reserve or cost adjustment · see amounts below')+'</div>';
  const item=(name,e,t,totalRow=false)=>'<tr class="'+(totalRow?'forecast-total-row':'')+'"><th scope="row">'+name+'</th><td>'+money(e)+'</td><td class="forecast-remaining-value">'+money(t-e)+'</td><td><b>'+money(t)+'</b></td></tr>';
  const range=paymentDateText(a,true)+' – '+paymentDateText(b,true);
  return '<section class="forecast-period-card '+(i===0?'forecast-year-card':'')+'"><div class="forecast-period-head"><div><h3>'+label+'</h3><small>'+esc(range)+'</small></div><div class="forecast-hero-amount"><small>Projected '+(netMode?'net':'gross')+'</small><strong>'+money(total)+'</strong></div></div>'+bar+'<div class="forecast-split"><div><span><i class="forecast-dot earned"></i>Already earned</span><strong>'+money(earned)+'</strong>'+(valid?'<small>'+pct(earnedShare/100)+' of projection</small>':'')+'</div><div><span><i class="forecast-dot remaining"></i>Remaining forecast</span><strong>'+money(remaining)+'</strong>'+(valid?'<small>'+pct(remainingShare/100)+' of projection</small>':'')+'</div></div><div class="forecast-table-wrap"><table class="forecast-breakdown"><thead><tr><th scope="col">Source</th><th scope="col">Earned</th><th scope="col">Remaining</th><th scope="col">Projected total</th></tr></thead><tbody>'+item('OP',opEarned,opTotal)+item('HH',hhEarned,hhTotal)+item('Combined',earned,total,true)+'</tbody></table></div></section>';
 }).join('');
 return '<section class="card forecast-dashboard"><div class="section-head"><h2>Income outlook</h2><div class="row">'+[...new Set([...model.all.filter(r=>r.kind!=='settings').map(r=>r.work_date.slice(0,4)),today.slice(0,4),year])].sort().map(y=>'<button type="button" class="'+(y===year?'primary':'secondary')+'" data-forecast-year="'+y+'">'+y+'</button>').join('')+'</div></div><small>Work-date income · logged through '+esc(today)+' · forecast includes future saved entries and planning assumptions.</small>'+switcher+cards+'<section class="forecast-assumptions"><h3>Forecast assumptions</h3><div class="forecast-assumption-grid"><div><small>OP estimated net retention</small><strong>'+pct(model.currentOpNetRatio)+'</strong></div><div><small>HH estimated gross pace</small><strong>'+money(hhGrossDay*7)+'/week</strong><small>'+ (days?qty(days)+' calendar day(s) of observed history':'No completed HH history')+'</small></div></div>'+(days>0&&days<14?'<div class="forecast-caution">Limited HH history: this estimate is based on only '+qty(days)+' calendar days and may change substantially.</div>':'')+'<small>OP projects remaining scheduled shifts and productivity. HH uses up to 90 days of recent history, excluding one-time bonuses. Net values are estimates after modeled taxes and costs; earned amounts are not actual cash deposits.</small></section></section>';
}
function simulator(){let s=model.settings;return '<section class="card sim-redesign"><h2>Annual income simulator</h2><p class="muted">Planning assumptions · saved records are unchanged.</p><div id="simHero"></div><div id="sim" class="sim-redesign-controls"><section class="sim-group"><h3>Outpatient</h3><div class="sim-fields">'+simInput('OP hourly rate $','oprate',model.opRate(date),0,150,1)+simInput('OP weekly paid hours','hours',4*s.daily_hours,0,70,1)+simInput('OP days / week','days',4,0,7,1)+simInput('OP bookings / day','bookings',s.daily_bookings,0,40,1)+simInput('Cancellation %','cancel',model.cancelRate*100,0,100,.1)+'</div><div id="simOP"></div></section><section class="sim-group hh-group"><h3>Home Health</h3><div class="sim-fields">'+simInput('HH rate / visit $','rate',model.hhRate(date).home,0,150,1)+simInput('HH visits / week','visits',0,0,60,1)+simInput('Total minutes / HH visit','minutes',60,0,240,5)+simInput('Business miles / visit','miles',10,0,100,1)+simInput('Actual vehicle cost / mile $','vehicle',s.vehicle_per_mile,0,3,.01)+'</div><div id="simHH"></div></section><details class="sim-advanced"><summary>Advanced settings</summary><div class="sim-fields">'+simInput('Mileage deduction / mile $','deduction',model.hhRate(date).mileage,0,3,.01)+simInput('Other deductible expenses / week $','other',0,0,1000,1)+simInput('Working weeks / year','weeks',52,1,52,1)+'</div></details>'+planningTaxControls()+'</div><div id="simResult"></div></section>';}
function simInput(label,key,value,min,max,step){const source=['oprate','hours','days','bookings','cancel'].includes(key)?'op':['rate','visits','miles','minutes','vehicle','deduction','other'].includes(key)?'hh':'combined';return '<div class="sim-field source-'+source+'"><label for="sim-'+key+'">'+esc(label)+'</label><input id="sim-'+key+'" type="number" data-field="'+key+'" min="'+min+'" max="'+Math.max(max,value)+'" step="'+step+'" value="'+esc(Number(Number(value).toFixed(2)))+'"><input type="range" data-slider="'+key+'" aria-label="'+esc(label)+'" min="'+min+'" max="'+Math.max(max,value)+'" step="'+step+'" value="'+esc(value)+'"></div>';}
const settingLabels={threshold:'Weekly bonus threshold',bonus_per_visit:'Productivity bonus / added visit $',daily_bookings:'Standard bookings / day',daily_hours:'Standard paid hours / day',ot_multiplier:'Overtime multiplier',holiday_hours:'Paid holiday hours',hh_tax_reserve:'HH tax reserve (0–1)',op_tax_reserve:'OP manual tax reserve (0–1)',alert_dollars:'Payment alert minimum $',alert_percent:'Payment alert minimum %',vehicle_per_mile:'Vehicle cost / mile $'};
function paySettingsComparison(){const t=recentPay(),info=model.opTaxInfo();return '<section class="pay-forecast"><h3>Observed OP payroll deductions</h3>'+dataRows([['Manual fallback',pct(model.settings.op_tax_reserve)],['Effective OP tax reserve',pct(info.rate)+(info.auto?' · Auto':' · Manual / fallback')],['Estimated OP non-tax deduction rate',pct(info.nonTaxRate)],['Estimated OP net retention',pct(info.netRatio)],['Observed payroll tax (inferred or confirmed)',pct(t.rate)],['Observed total deductions',pct(t.deductionRate)],['Checks in recent average',qty(t.count)]])+'<button class="secondary" data-open-page="paychecks">Manage paychecks</button><small>Auto mode recalculates every OP net estimate using the last 6 valid checks, starting with the first. Tax and non-tax deductions are tracked separately and weighted by gross. Manual fallback is used until a valid check is available. HH reserve is independent.</small></section>'}
function settingsPage(){let r=records.find(x=>x.kind==='settings'&&x.payload.subtype==='defaults'),s=model.settings,rates=records.filter(x=>x.kind==='settings'&&['op_rate','hh_rate'].includes(x.payload.subtype));return '<section class="card"><h2>Pay &amp; tax assumptions</h2><form class="forms" id="defaults">'+Object.entries(settingLabels).map(([k,label])=>inp(label,k,s[k])).join('')+sel('OP tax estimate mode','op_auto_tax',String(s.op_auto_tax),['1','0']).replace('>1</option>','>Auto (from first check)</option>').replace('>0</option>','>Manual</option>')+'</form><p class="muted">Planning estimates only, not actual tax liability.</p>'+paySettingsComparison()+'</section><section class="card"><h2>Effective-dated rates</h2>'+table(['Effective date','Type','OP hourly','Facility','Home','Mileage'],rates.map(r=>[r.work_date,r.payload.subtype,money(r.payload.hourly),money(r.payload.facility),money(r.payload.home),money(r.payload.mileage)]))+'<form id="rateForm" class="forms" style="margin-top:14px">'+inp('Effective date','effective',date,'date')+sel('Rate type','subtype','op_rate',['op_rate','hh_rate'])+inp('OP hourly $','hourly',model.opRate(date))+inp('HH facility $','facility',model.hhRate(date).facility)+inp('HH home $','home',model.hhRate(date).home)+inp('Mileage $/mi','mileage',model.hhRate(date).mileage)+'<button class="action" type="submit">Add new rate</button></form></section>'+backupPanel()}
function simDonut(title,center,items,warning=''){const total=items.reduce((n,x)=>n+Math.max(0,x[1]),0);let offset=0;const stops=items.map(([label,value,color])=>{const start=offset;offset+=total?Math.max(0,value)/total*100:0;return color+' '+start+'% '+offset+'%';});return '<section class="sim-donut-card"><h3>'+esc(title)+'</h3><div class="sim-donut" style="background:'+(total&&!warning?'conic-gradient('+stops.join(',')+')':'#e5e9ed')+'"><div><small>'+esc(center)+'</small><strong>'+money(total)+'</strong></div></div>'+(warning?'<p class="muted">'+esc(warning)+'</p>':'')+items.map(([label,value,color])=>'<div class="sim-donut-line"><i style="background:'+color+'"></i><span>'+esc(label)+(total&&!warning?' · '+pct(value/total):'')+'</span><b>'+money(value)+'</b></div>').join('')+'</section>';}
function sim(){let p=readForm($('#sim')),s=model.settings,a=Math.max(0,Math.min(7,p.days||0)),visits=Math.max(0,p.visits||0),weeks=Math.max(1,Math.min(52,p.weeks||1)),seen=a*Math.max(0,p.bookings||0)*(1-Math.max(0,Math.min(100,p.cancel||0))/100),opHours=Math.max(0,p.hours||0),opBase=opHours*Math.max(0,p.oprate||0),opBonus=Math.max(0,Math.round(seen)-s.threshold)*s.bonus_per_visit,op=opBase+opBonus,hh=visits*Math.max(0,p.rate||0),mi=visits*Math.max(0,p.miles||0),vehicleCost=mi*Math.max(0,p.vehicle||0),deduction=mi*Math.max(0,p.deduction||0),other=Math.max(0,p.other||0),hours=opHours+visits*Math.max(0,p.minutes||0)/60;updatePlanningTax(p);const values={opGross:op*weeks,hhGross:hh*weeks,mileageDeduction:deduction*weeks,otherDeduction:other*weeks,vehicleCost:vehicleCost*weeks}, annual=planningTax(p,values), without=planningTax(p,{...values,mileageDeduction:0,otherDeduction:0}), taxSavings=Math.max(0,without.tax-annual.tax),opTax=annual.opTax/weeks,hhTax=annual.hhTax/weeks,opNonTax=annual.nonTax/weeks,tax=annual.tax/weeks,net=annual.net/weeks,gross=op+hh,cost=vehicleCost,share=(v,total)=>pct(total?v/total:0),hhHours=hours-opHours,opNet=annual.opNet/weeks,hhNet=annual.hhNet/weeks,split=(o,h)=>'<div style="margin-top:10px;padding-top:8px;border-top:1px solid #e1e6e9;font-size:12px;line-height:1.6"><div style="display:flex;justify-content:space-between;gap:5px;color:#15283f"><span>OP</span><b>'+money(o)+'</b></div><div style="display:flex;justify-content:space-between;gap:5px;color:#397f82"><span>HH</span><b>'+money(h)+'</b></div></div>',pair=(label,g,n,og,hg,on,hn)=>'<div class="sim-period"><h3>'+label+'</h3><div class="sim-pair"><div><small>Gross</small><strong class="sim-gross">'+money(g)+'</strong>'+split(og,hg)+'</div><div><small>Net</small><strong class="sim-net">'+money(n)+'</strong>'+split(on,hn)+'</div></div></div>';const tile=(l,v)=>'<div><small>'+l+'</small><strong>'+v+'</strong></div>',hr=(v,h)=>h?money(v/h)+'/hr':'—';
$('#simHero').innerHTML=tile('Your annual gross',money(gross*weeks))+tile('Your annual estimated net',money(net*weeks))+tile('Your monthly estimated net',money(net*weeks/12));
$('#simOP').innerHTML='<div class="sim-group-results">'+tile('Expected hourly · incl. bonus',hr(op,opHours))+tile('Annual productivity bonus',money(opBonus*weeks))+tile('Expected visits / week',qty(seen))+tile('Weekly bonus',money(opBonus))+'</div>';
$('#simHH').innerHTML='<div class="sim-group-results">'+tile('Expected gross hourly',hr(hh,hhHours))+tile('Expected net hourly',hr(hhNet,hhHours))+tile('Weekly work hours',qty(hhHours)+' hrs')+tile('Annual gross',money(hh*weeks))+'</div>';
const row=(label,g,n)=>[label,money(g),money(n)];
const open=$('#simResult > details')?.open;
$('#simResult').innerHTML='<div class="sim-summary"><section><h3>Your income · OP + HH</h3>'+table(['Period','Gross','Estimated net'],[row('Annual',gross*weeks,net*weeks),row('Monthly',gross*weeks/12,net*weeks/12),row('Weekly',gross,net),row('Hourly',hours?gross/hours:null,hours?net/hours:null)])+'</section><section><h3>Annual income by source</h3>'+visualStack([['Outpatient',op*weeks,'navy'],['Home Health',hh*weeks,'hh']])+visualLegend([['OP base',opBase*weeks,'navy'],['OP bonus',opBonus*weeks,'gold'],['Home Health',hh*weeks,'hh']])+'<div class="sim-group-results">'+tile('Weekly total hours',qty(hours)+' hrs')+tile('Net retained',share(net,gross))+tile('Effective tax rate',share(tax,gross))+tile('Annual estimated tax',money(annual.tax))+'</div></section></div>'+householdSummary(annual)+'<details class="sim-advanced" '+(open?'open':'')+'><summary>Estimated tax &amp; cost breakdown</summary><div class="sim-tax-charts">'+simDonut('Annual tax breakdown','Estimated tax',[['OP tax',opTax*weeks,'#172e48'],['HH tax',hhTax*weeks,'#397f82']])+simDonut('HH income distribution','HH gross',[['Net income',hhNet*weeks,'#397f82'],['Tax reserve',hhTax*weeks,'#c29d51'],['Vehicle costs',cost*weeks,'#a16d4b'],['Other expenses',other*weeks,'#8796a5']],hhNet<0?'Net loss: proportions unavailable.':'')+simDonut('HH deductions · tax savings','Total tax before deductions',[['Tax after deductions',annual.tax,'#172e48'],['Estimated savings',taxSavings,'#c29d51']])+'</div>'+dataRows([['Annual tax reserve',money(tax*weeks)],['OP tax',money(opTax*weeks)],['OP non-tax payroll deductions',money(opNonTax*weeks)],['HH tax',money(hhTax*weeks)],['Annual business miles',qty(mi*weeks)],['Actual vehicle costs',money(cost*weeks)],['Mileage deduction',money(deduction*weeks)],['Other deductible expenses',money(other*weeks)],['HH taxable income',money(Math.max(0,hh-deduction-other)*weeks)],['HH deductions · estimated tax savings',money(taxSavings)],['HH net / visit',money(visits?hhNet/visits:null)],...planningTaxRows(annual)])+'<p class="muted">'+planningTaxNote+' Standard mileage method: exclude mileage-covered expenses from other deductions.</p></details>';}
function bindSim(){const el=$('#sim');el.oninput=e=>{const t=e.target;if(t.dataset.slider){el.querySelector('[data-field="'+t.dataset.slider+'"]').value=t.value;}else if(t.dataset.field){const slider=el.querySelector('[data-slider="'+t.dataset.field+'"]');if(slider){if(Number(t.value)>Number(slider.max))slider.max=t.value;slider.value=t.value;}}sim()};el.onchange=el.oninput;sim()}
function meter(value,max,color='navy'){return '<div class="analysis-meter" aria-hidden="true"><span class="'+color+'" style="width:'+Math.min(100,Math.max(0,M.num(value)/Math.max(max,1)*100))+'%"></span></div>'}
function compareBars(rows,fmt=money){
 const max=Math.max(1,...rows.flatMap(r=>[r.gross??0,r.net??0]));return '<div class="compare-chart">'+rows.map(r=>'<div class="compare-row"><strong>'+esc(r.label)+'</strong><div class="compare-pair"><div>'+meter(r.gross,max)+'<span>'+esc(fmt(r.gross))+'</span></div><div>'+meter(r.net,max,'gold')+'<span>'+esc(fmt(r.net))+'</span></div></div></div>').join('')+'</div><div class="legend"><span><i class="dot"></i> Gross</span><span><i class="dot gold"></i> Net after payroll deductions, HH taxes &amp; tracked costs</span></div>'}
function signed(v){return v>0?'+'+money(v):money(v)}
function goalSummary(g){
 const max=Math.max(1,g.target,g.actual,g.projected);
 const progress=g.target?'<div class="goal-tracks"><div><strong>Actual</strong>'+meter(g.actual,max)+'<b>'+money(g.actual)+' · '+pct(g.progress)+'</b></div><div><strong>Projected</strong>'+meter(g.projected,max,'gold')+'<b>'+money(g.projected)+' · '+pct(g.projectedProgress)+'</b></div><div><strong>Target</strong>'+meter(g.target,max,'outline')+'<b>'+money(g.target)+'</b></div></div>':'<p class="notice">Enter your annual income goal to see your progress and how many additional visits may be needed.</p>';
 return '<div class="grid">'+card('Earned through '+g.cutoff,money(g.actual))+card('Projected year-end · '+g.basis,money(g.projected),true)+card('Remaining to goal',g.target?money(g.remainingToGoal):'—')+card('Projected goal gap',g.target?money(g.remainingGap):'—')+'</div>'+progress+'<div class="goal-callout"><div><small>Extra completed HH visits / week</small><strong>'+qty(g.extraVisits)+'</strong><small>'+qty(g.extraHours)+' additional hours / week</small></div><div><small>Estimated net / extra visit</small><strong>'+money(g.extraNet)+'</strong><small>Based on entered rate, mileage and tax reserve.</small></div></div><p class="muted">Projection: '+money(g.opWeeklyGross)+' OP gross/week + '+money(g.hhWeeklyGross)+' HH gross/week based on '+qty(g.hhHistoryWeeks)+' observed HH weeks. '+qty(g.remainingWeeks)+' weeks remaining. Assumes a typical four-day OP schedule without additional unpaid leave; extra visits are in addition to the observed HH pace. Estimates exclude untracked costs.</p>';
}
function analyticsPage(){
 const [a,b]=M.period(date,period),r=earningsScope(model,a,b).current;
 return '<section class="card"><div class="section-head"><h2>Income report · work date</h2><small>'+esc(scopeLabel())+'</small></div>'+accountingStatement(r)+'<div class="acct-basis"><span>OP net retention <b>'+pct(model.currentOpNetRatio)+'</b></span><span>HH tax reserve <b>'+pct(model.settings.hh_tax_reserve)+'</b></span></div><small>Logged through today. All saved bonuses included. HH tax reserve adjusts cumulatively within each year, so totals reconcile across dates; deductions can release prior estimated reserves.</small></section><section class="card" id="earningsHistory" aria-label="Income history"></section>'+hourlyComparison(r)+details('Pay breakdown and bonus details',dataRows([['OP regular wages',money(r.opWage)],['OP overtime premium',money(r.ot)],['OP productivity bonus',money(r.productivity)],['OP additional bonuses',money(r.opExtra)],['HH additional bonuses',money(r.hhExtra)],['OP paid hours',qty(r.opHours)],['HH work hours',qty(r.hhHours)]]))+details('HH visit profitability',hhHourlyDetails(model));
}

function goalPage(){const s=model.settings;const p=goalScenario||{target:100000,basis:'gross',period:'annual',rate:model.opRate(date),hours:40,days:4,bookings:18,cancel:10,hhRate:model.hhRate(date).home,miles:10,minutes:60,weeks:52};return '<section class="card"><h2>Income goal simulator</h2><p class="muted">Independent planning scenario. No recorded income or remaining calendar-year dates are used.</p><form class="forms" id="goalForm">'+inp('Your target income $','target',p.target)+sel('Target period','period',p.period,['annual','monthly','weekly'])+sel('Goal basis','basis',p.basis,['gross','net'])+inp('OP base hourly $','rate',p.rate)+inp('OP paid hours / week','hours',p.hours)+inp('OP days / week','days',p.days)+inp('OP bookings / day','bookings',p.bookings)+inp('OP cancellation %','cancel',p.cancel)+inp('HH rate / visit $','hhRate',p.hhRate)+inp('HH business miles / visit','miles',p.miles)+inp('HH total minutes / visit','minutes',p.minutes)+inp('Working weeks / year','weeks',p.weeks)+planningTaxControls()+'</form><div class="goal-result" data-live></div></section>';}
function bindGoalSimulator(){const el=$('#goalForm');const update=()=>{const p=readForm(el),s=model.settings;goalScenario=p;updatePlanningTax(p);const n=k=>Math.max(0,Number(p[k])||0),weeks=Math.min(52,Math.max(1,n('weeks'))),target=n('target')*(p.period==='monthly'?12:p.period==='weekly'?weeks:1),weekly=target/weeks,base=n('rate')*n('hours'),seen=Math.min(7,n('days'))*n('bookings')*(1-Math.min(100,n('cancel'))/100),bonus=Math.max(0,Math.round(seen)-s.threshold)*s.bonus_per_visit,op=base+bonus,hh=n('hhRate'),isNet=p.basis==='net',scenario=(visits,opWeekly=op)=>planningTax(p,{opGross:opWeekly*weeks,hhGross:visits*hh*weeks,mileageDeduction:visits*n('miles')*model.hhRate(date).mileage*weeks,vehicleCost:visits*n('miles')*s.vehicle_per_mile*weeks}),opOnly=scenario(0),opNet=opOnly.net/weeks,gap=Math.max(0,weekly-(isNet?opNet:op));let visits=null,result=null;if(gap===0){visits=0;result=opOnly;}else if(hh>0){for(let i=1;i<=1000;i++){const candidate=scenario(i);if((isNet?candidate.net/weeks:op+i*hh)+1e-8>=weekly){visits=i;result=candidate;break;}}}const gross=visits===null?null:op+visits*hh,net=result?result.net/weeks:null,hhNet=visits?result.hhNet/weeks/visits:scenario(1).hhNet/weeks;let bonusOnly=Math.max(0,weekly-base);if(isNet){let lo=0,hi=Math.max(1,weekly);const meets=v=>scenario(0,base+v).net>=target;if(meets(0))bonusOnly=0;else{while(!meets(hi)&&hi<1e7)hi*=2;if(!meets(hi))bonusOnly=null;else{for(let j=0;j<48;j++){const mid=(lo+hi)/2;if(meets(mid))hi=mid;else lo=mid;}bonusOnly=Math.ceil(hi*100)/100;}}}el.nextElementSibling.innerHTML='<div class="grid key-grid">'+card('Weekly target',money(weekly))+card('Monthly target',money(target/12))+card('Annual target',money(target),true)+'</div><h3>Outpatient · weekly</h3><div class="grid">'+card('Base pay',money(base))+card('Expected completed visits',qty(seen))+card('Expected productivity bonus',money(bonus))+card('OP gross / week',money(op))+card('OP net / week',money(opNet))+card('Bonus needed if OP only (gross)',money(bonusOnly))+'</div><div class="goal-callout"><div><small>Required HH completed visits / week</small><strong>'+(visits===null?'Not reached':qty(visits))+'</strong><small>'+(visits===null?'Target not reached within 1,000 visits/week':qty(visits*n('minutes')/60)+' HH hours / week')+'</small></div><div><small>Remaining weekly income gap</small><strong>'+money(gap)+'</strong><small>Estimated HH net / visit '+money(hhNet)+'</small></div></div><h3>Your income at required HH volume</h3>'+table(['Period','Gross','Estimated net'],[['Weekly',money(gross),money(net)],['Monthly',money(gross===null?null:gross*weeks/12),money(net===null?null:net*weeks/12)],['Annual',money(gross===null?null:gross*weeks),money(net===null?null:net*weeks)]])+(result?householdSummary(result)+'<div class="grid">'+card('Effective tax rate',pct(gross?result.tax/(gross*weeks):0))+card('Annual estimated tax',money(result.tax))+'</div><details class="sim-advanced"><summary>Estimated tax breakdown</summary>'+dataRows(planningTaxRows(result))+'</details>':'')+'<p class="muted">'+planningTaxNote+' Required HH visits are recalculated at each volume using annual taxes, rather than a fixed net rate. Uses configured mileage and vehicle costs.</p>';};el.oninput=update;el.onchange=update;update();}
function backupPanel(){return '<section class="card backup"><div><h2>Download your data</h2><p class="muted">Export saved records and rate history privately. Excel contains separate record tabs; JSON preserves the original structure.</p></div><div class="row"><button class="action" id="xlsxBackup">Download Excel (.xlsx)</button><button class="secondary" id="csvBackup">Download CSV</button><button class="secondary" id="jsonBackup">Download JSON</button></div></section>';}
function downloadBackup(type){
 if(locked||!user)return;
 if(pending.size){status('Wait for all changes to save before exporting.');return;}
 const rows=records.map(({id,work_date,kind,payload})=>({id,work_date,kind,payload})).sort((a,b)=>a.work_date.localeCompare(b.work_date)||a.kind.localeCompare(b.kind));
 const json=type==='json',xlsx=type==='xlsx',body=json?JSON.stringify({format:'TYC income workspace',version:1,exported_at:new Date().toISOString(),records:rows},null,2):xlsx?M.excelBackup(rows):M.rawCSV(rows);
 const url=URL.createObjectURL(new Blob([body],{type:json?'application/json':xlsx?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='TYC_Income_Backup_'+M.today()+'.'+type;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 status('Backup download started.');
}
const calcState={expr:'',history:'',evaluated:false};let calculatorOpen=false;
function calcEvaluate(source){
 const tokens=source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[+\-*/%()]/gi)||[];
 if(tokens.join('')!==source||!tokens.length)throw Error('Invalid expression');let i=0;
 function atom(){let v,t=tokens[i++];if(t==='('){v=add();if(tokens[i++]!==')')throw Error('Missing )');}else if(t==='+'||t==='-'){v=atom()*(t==='-'?-1:1)}else if(t&&/^(?:\d|\.)/.test(t))v=Number(t);else throw Error('Invalid expression');while(tokens[i]==='%'){i++;v/=100}return v;}
 function mul(){let v=atom();while(tokens[i]==='*'||tokens[i]==='/'){const op=tokens[i++],r=atom();if(op==='/'&&r===0)throw Error('Cannot divide by zero');v=op==='*'?v*r:v/r;}return v;}
 function add(){let v=mul();while(tokens[i]==='+'||tokens[i]==='-'){const op=tokens[i++],r=mul();v=op==='+'?v+r:v-r;}return v;}
 const result=add();if(i!==tokens.length||!Number.isFinite(result))throw Error('Invalid or too large');return Number(result.toPrecision(12)).toString();
}
function calcPress(key){const st=calcState;if(key==='AC'){st.expr='';st.history='';st.evaluated=false;return}if(key==='Backspace'){st.expr=st.expr.slice(0,-1);st.history='';st.evaluated=false;return}if(key==='='){if(!st.expr)return;try{const old=st.expr;st.expr=calcEvaluate(old);st.history=old+' =';st.evaluated=true;}catch(e){st.history=e.message;st.evaluated=false;}return}if(!/^[0-9.+\-*/%()]$/.test(key))return;if(st.evaluated&&/^[0-9.(]$/.test(key))st.expr='';st.evaluated=false;st.history='';if(st.expr.length<100)st.expr+=key;}
function calcPretty(v){return String(v).replaceAll('*','×').replaceAll('/','÷').replaceAll('-','−')}
function calculator(){const keys=[['AC','AC','clear'],['Backspace','⌫','clear'],['%','%','op'],['/','÷','op'],['7','7',''],['8','8',''],['9','9',''],['*','×','op'],['4','4',''],['5','5',''],['6','6',''],['-','−','op'],['1','1',''],['2','2',''],['3','3',''],['+','+','op'],['0','0','zero'],['.', '.',''],['=','=','equals']];return '<details class="card calc-card" id="localCalculator" aria-label="Calculator"'+(calculatorOpen?' open':'')+'><summary class="calc-title"><h3>Calculator</h3><small class="cal-calc-toggle"></small></summary><div class="calc-screen"><small id="calcHistory" aria-live="polite">'+esc(calcPretty(calcState.history))+'</small><input id="calcDisplay" type="text" inputmode="none" readonly aria-label="Calculator display" value="'+esc(calcPretty(calcState.expr)||'0')+'"></div><div class="calc-keys">'+keys.map(([key,label,cls])=>'<button type="button" class="calc-key '+cls+'" data-calc-key="'+key+'"'+(key==='Backspace'?' aria-label="Backspace"':key==='AC'?' aria-label="Clear all"':'')+'>'+label+'</button>').join('')+'</div></details>'}
function bindCalculator(panel){const card=panel.querySelector('#localCalculator');if(!card)return;card.addEventListener('toggle',()=>{calculatorOpen=card.open});const display=card.querySelector('#calcDisplay'),history=card.querySelector('#calcHistory');const update=()=>{display.value=calcPretty(calcState.expr)||'0';history.textContent=calcPretty(calcState.history);display.scrollLeft=display.scrollWidth;};card.addEventListener('click',e=>{const k=e.target.closest('[data-calc-key]');if(!k)return;calcPress(k.dataset.calcKey);update();display.focus({preventScroll:true});});card.addEventListener('keydown',e=>{if(e.target.closest('summary')||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key==='Enter'?'=':e.key==='Escape'||e.key==='Delete'?'AC':e.key;if(!/^[0-9.+\-*/%()=]$/.test(k)&&!['Backspace','AC'].includes(k))return;e.preventDefault();calcPress(k);update();});}
let earningsUnit='week', earningsPage=0, earningsDate='', earningsAnchor='', earningsBasis='current';
const earningsUnits={day:'Daily',week:'Weekly',month:'Monthly',year:'Yearly'};
function historyLabel(a,b,unit){
 const md=d=>d.slice(5).replace('-','/');
 if(unit==='year')return a.slice(0,4);
 if(unit==='month')return M.day(a).toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
 if(unit==='day')return md(a)+'/'+a.slice(0,4);
 return md(a)+(a.slice(0,4)!==b.slice(0,4)?'/'+a.slice(0,4):'')+' – '+md(b)+'/'+b.slice(0,4);
}
function historyPeriod(vm,a,b,unit,basis='current'){
 const scope=earningsScope(vm,a,b);
 const {gross,net,tax}=scope[basis];
 return {a,b,label:historyLabel(a,b,unit),gross,net,tax,scope};
}
function earningsRows(vm,anchor,unit,pageIndex,basis='current'){
 const rows=[],count=unit==='day'?7:6;
 let end=anchor;
 for(let i=0;i<(pageIndex+1)*count;i++){
  const [a,b]=earningsPeriod(end,unit);
  if(i>=pageIndex*count)rows.unshift(historyPeriod(vm,a,b,unit,basis));
  end=M.add(a,-1);
 }
 return rows;
}
function historyRecords(vm,unit,today){
 const periods=new Map();
 for(const [d,x] of vm.days){
  if(d>today||!(x.opHours||x.opWage||x.ot||x.productivity||x.opExtra||x.hhExtra||x.hhGross||x.hhVisits||x.vehicle||x.expenseCash))continue;
  const [a,b]=earningsPeriod(d,unit);
  periods.set(a,b);
 }
 const best={gross:{},net:{}};
 for(const [a,b] of periods){
  const row=historyPeriod(vm,a,b,unit);
  for(const key of ['gross','net']){
   const rec=best[key],cents=r=>Math.round(r[key]*100);
   if(!rec.high||cents(row)>cents(rec.high)||(cents(row)===cents(rec.high)&&a>rec.high.a))rec.high=row;
   if(!rec.low||cents(row)<cents(rec.low)||(cents(row)===cents(rec.low)&&a>rec.low.a))rec.low=row;
  }
 }
 return best;
}
function bindEarnings(panel){
 const el=panel.querySelector('#earningsHistory');
 if(earningsDate!==date){earningsDate=date;earningsAnchor=date;earningsPage=0}
 const vm=model,cache={};
 function draw(){
  const rows=earningsRows(vm,earningsAnchor,earningsUnit,earningsPage,earningsBasis),selected=rows.at(-1);
  const values=rows.flatMap(r=>[r.gross,r.net]);
  const low=Math.min(0,...values),high=Math.max(0,...values),span=high-low||1;
  const bar=(key,value)=>`<i class="eh-${key}" style="bottom:${100*(Math.min(0,value)-low)/span}%;height:${100*Math.abs(value)/span}%"></i>`;
  const today=M.today();
  const best=cache[earningsUnit]??=historyRecords(vm,earningsUnit,today);
  const mark=(key,kind)=>{
   const r=best[key][kind];
   return `<div class="eh-${key}"><span>${key==='gross'?'Gross':'Net'}</span><b>${r?money(r[key]):'—'}</b><small>${r?r.label:'No records'}</small></div>`;
  };
  el.innerHTML=`<div class="eh-title"><h3>OP + HH earnings · work date</h3><button type="button" data-eh-today>Today</button></div>
   <div class="eh-switch" role="group" aria-label="Earnings interval">${Object.entries(earningsUnits).map(([u,l])=>`<button type="button" data-interval="${u}" aria-pressed="${u===earningsUnit}">${l}</button>`).join('')}</div>
   <div class="eh-basis" role="group" aria-label="Earnings basis"><button type="button" data-eh-basis="current" aria-pressed="${earningsBasis==='current'}">Current</button><button type="button" data-eh-basis="projected" aria-pressed="${earningsBasis==='projected'}">Projected</button></div>
   <div class="eh-key"><b class="eh-gross">Gross</b><b class="eh-net">Estimated net</b></div>
   <div class="eh-tax-settings"><span>Tax estimates</span><b>OP ${pct(vm.currentOpTaxRate)} tax / ${pct(vm.currentOpNetRatio)} net</b><b>HH ${pct(vm.settings.hh_tax_reserve)} tax</b></div>
   <div aria-live="polite" class="eh-scroll" tabindex="0" role="region" aria-label="Earnings by period">
    <div class="eh-columns" style="--base:${-100*low/span}%;--count:${rows.length}">${rows.map(r=>`<div class="eh-column" title="${r.label} · Gross ${money(r.gross)} · Net ${money(r.net)} · Tax ${money(r.tax)} (${effectiveTax(r)})">
     <div class="eh-plot" aria-hidden="true">${bar('gross',r.gross)}${bar('net',r.net)}</div>
     <strong>${r.label}</strong><b class="eh-gross" aria-label="Gross ${money(r.gross)}">${money(r.gross)}</b><b class="eh-net" aria-label="Net ${money(r.net)}">${money(r.net)}</b><small class="eh-effective-tax">Tax ${effectiveTax(r)}</small>
    </div>`).join('')}</div>
   </div>
   <div class="eh-nav"><button type="button" data-shift="1" ${rows[0].a.slice(0,4)<='1906'?'disabled':''}>‹ Earlier</button><small>${'All saved bonuses included'}</small><button type="button" data-shift="-1" ${earningsPage===0?'disabled':''}>Later ›</button></div>
   <h4>${selected.label} · Earnings summary</h4>
   ${earningsSummary(selected.scope)}
   <small>Work dates only. OP net uses observed paycheck retention; HH net includes estimated taxes and tracked costs, including adjustments to the year's HH tax reserve. Projection includes saved future entries only.</small>
   <details class="acct-inline-detail"><summary>${earningsUnits[earningsUnit]} records · All time</summary>
   <div class="eh-records">${['high','low'].map(k=>`<section><strong>${k==='high'?'↑ Highest':'↓ Lowest'}</strong>${mark('gross',k)}${mark('net',k)}</section>`).join('')}</div>
   <small>Logged earnings only · Includes the current period</small></details>`;
  const scroller=el.querySelector('.eh-scroll');
  scroller.scrollLeft=scroller.scrollWidth;
 }
 el.onclick=e=>{
  const btn=e.target.closest('button');if(!btn||btn.disabled)return;
  let focus;
  if(btn.hasAttribute('data-eh-today')){earningsAnchor=M.today();earningsPage=0;focus='[data-eh-today]'}
  else if(btn.dataset.interval){earningsUnit=btn.dataset.interval;earningsPage=0;focus='[data-interval="'+earningsUnit+'"]'}
  else if(btn.dataset.ehBasis){earningsBasis=btn.dataset.ehBasis;focus='[data-eh-basis="'+earningsBasis+'"]'}
  else{earningsPage=Math.max(0,earningsPage+Number(btn.dataset.shift));focus='[data-shift="'+btn.dataset.shift+'"]'}
  draw();
  el.querySelector(focus)?.focus({preventScroll:true});
 };
 draw();
}

let cashUnit='month',cashAnchor='',cashDate='',cashPage=0;
function bindCashFlow(panel){
 const el=panel.querySelector('#cashFlowHistory');
 if(cashDate!==date){cashDate=date;cashAnchor=date;cashPage=0}
 function draw(){
  let end=cashAnchor,rows=[],count=cashUnit==='day'?7:6;
  for(let i=0;i<(cashPage+1)*count;i++){const [a,b]=earningsPeriod(end,cashUnit);if(i>=cashPage*count)rows.unshift({a,b,label:historyLabel(a,b,cashUnit),op:payFor(a,b),hh:hhPaidFor(a,b)});end=M.add(a,-1)}
  const max=Math.max(1,...rows.flatMap(r=>[r.op.net,r.hh.actual])),last=rows.at(-1),bar=(type,value)=>'<i class="eh-'+type+'" style="bottom:0;height:'+100*Math.max(0,value)/max+'%"></i>';
  el.innerHTML='<div class="eh-title"><h3>Cash flow · payment date</h3><button type="button" data-cash-today>Today</button></div><div class="eh-switch" role="group" aria-label="Cash flow interval">'+Object.entries(earningsUnits).map(([u,l])=>'<button type="button" data-cash-interval="'+u+'" aria-pressed="'+(u===cashUnit)+'">'+l+'</button>').join('')+'</div><div class="eh-key"><b class="eh-paid">OP net received</b><b class="eh-hh-paid">HH deposit (pre-tax)</b></div><div class="eh-scroll" tabindex="0" role="region" aria-label="Actual deposits by payment date"><div class="eh-columns" style="--base:0%;--count:'+rows.length+'">'+rows.map(r=>'<div class="eh-column"><div class="eh-plot" aria-hidden="true">'+bar('paid',r.op.net)+bar('hh-paid',r.hh.actual)+'</div><strong>'+esc(r.label)+'</strong><b class="eh-paid" aria-label="OP net received">'+(r.op.count?money(r.op.net):'—')+'</b><b class="eh-hh-paid" aria-label="HH deposit">'+(r.hh.count?money(r.hh.actual):'—')+'</b></div>').join('')+'</div></div><div class="eh-nav"><button type="button" data-cash-shift="1" '+(rows[0].a.slice(0,4)<='1906'?'disabled':'')+'>‹ Earlier</button><small>Actual deposits only</small><button type="button" data-cash-shift="-1" '+(!cashPage?'disabled':'')+'>Later ›</button></div><div class="payment-source-grid"><div><b>OP · '+esc(last.label)+'</b><small>Net received '+money(last.op.net)+'</small></div><div><b>HH · '+esc(last.label)+'</b><small>Pre-tax deposits '+money(last.hh.actual)+'</small></div></div><small>Payment dates only. These amounts do not represent earnings from the same work period.</small>';
  const scroller=el.querySelector('.eh-scroll');scroller.scrollLeft=scroller.scrollWidth;
 }
 el.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;let focus;if(b.hasAttribute('data-cash-today')){cashAnchor=M.today();cashPage=0;focus='[data-cash-today]'}else if(b.dataset.cashInterval){cashUnit=b.dataset.cashInterval;cashPage=0;focus='[data-cash-interval="'+cashUnit+'"]'}else if(b.dataset.cashShift){cashPage=Math.max(0,cashPage+Number(b.dataset.cashShift));focus='[data-cash-shift="'+b.dataset.cashShift+'"]'}else return;draw();el.querySelector(focus)?.focus({preventScroll:true})};
 draw();
}
function sidebarHHForecast(){
 const rows=hhReceipts().filter(x=>!x.payload.received),unlinked=hhUnlinked();
 return '<section class="card paycheck-forecast-card"><div class="section-head"><h2>HH · Expected deposits</h2><button class="secondary" data-open-payments="hhpayments">HH Payments</button></div>'+dataRows([['Pending linked visits',money(rows.reduce((n,x)=>n+M.num(x.payload.expected),0))],['Completed visits not linked',money(unlinked.reduce((n,x)=>n+hhVisitAmount(x),0))]])+'<small>Before tax. Link completed visits to an expected payment, then enter its actual deposit to check the difference.</small></section>';
}

let holidayTooltip=null,holidayCelebration=null,holidayCelebrationTimer=null;
const holidayEffects={
 'New Year’s Day':{theme:'newyear',icons:['🎆','🎉','✨','🥳','🎇','⭐']},
 'Memorial Day':{theme:'memorial',icons:['🇺🇸','🕯️','🌺','⭐','🕊️','🇺🇸']},
 'Independence Day':{theme:'independence',icons:['🇺🇸','🎆','⭐','🎇','✨','🇺🇸']},
 'Labor Day':{theme:'labor',icons:['🛠️','⚙️','💪','🔧','⭐','⚙️']},
 'Thanksgiving':{theme:'thanksgiving',icons:['🦃','🍁','🥧','🍂','🌽','🍁']},
 'Christmas Day':{theme:'christmas',icons:['🎄','🎅','🎁','❄️','⛄','🔔']}
};
function holidayFXLayer(theme){
 const layer=document.createElement('div');layer.className='holiday-fx-effects';layer.setAttribute('aria-hidden','true');
 const add=(cls,style={},glyph='',parent=layer)=>{const el=document.createElement('span');el.className=cls;if(glyph)el.textContent=glyph;for(const [k,v] of Object.entries(style))el.style.setProperty(k,String(v));parent.append(el);return el};
 if(theme==='christmas'){
  for(let i=0;i<22;i++)add('holiday-fx-snow',{'--left':(i*43%100)+'%','--size':(3+(i*7%9))+'px','--duration':(2.7+(i%6)*.42)+'s','--delay':(-((i*37%95)/23))+'s','--drift':((i%2?1:-1)*(8+i%5*5))+'px'},i%4===0?'❄':'•');
 }else if(theme==='newyear'||theme==='independence'){
  const patriotic=theme==='independence',colors=patriotic?['#ff4255','#fff9ed','#4f9dff']:['#fff6c5','#ffd04f','#ffac38','#f7baed','#aee8ff'];
  const groupPositions=patriotic?[[19,31],[79,28],[53,40]]:[[25,25],[75,22],[50,72]];
  groupPositions.forEach(([x,y],g)=>{
   const delay=g*.72,duration=patriotic?2.85:2.4;
   const burst=add('holiday-fx-firework '+(patriotic?'holiday-firework-independence':'holiday-firework-newyear'),{'--left':x+'%','--top':y+'%','--delay':delay+'s','--duration':duration+'s','--color':colors[g%colors.length]});
   if(patriotic)add('holiday-fx-rocket',{},'',burst);
   const n=patriotic?12:18;
   for(let i=0;i<n;i++){
    const angle=i/n*Math.PI*2+(g*.3),radius=patriotic?29+(i%3)*11:24+(i%4)*9;
    add('holiday-fx-spark',{'--dx':Math.round(Math.cos(angle)*radius)+'px','--dy':Math.round(Math.sin(angle)*radius)+'px','--spark':colors[patriotic?(g+i)%colors.length:i%colors.length],'--size':(patriotic?4+i%3:2+i%4)+'px','--rotation':Math.round(angle*180/Math.PI)+'deg'},'',burst);
   }
  });
 }else if(theme==='thanksgiving'){
  for(let i=0;i<14;i++)add('holiday-fx-leaf',{'--left':(i*37%96+2)+'%','--delay':(-((i*31%80)/20))+'s','--duration':(3.5+i%4*.55)+'s','--drift':((i%2?1:-1)*(15+i%4*8))+'px','--size':(10+i%4*3)+'px'},['🍂','🍁','🍃'][i%3]);
 }else if(theme==='labor'){
  [[12,18,29],[88,68,25],[79,10,18]].forEach(([x,y,size],i)=>add('holiday-fx-gear',{'--left':x+'%','--top':y+'%','--size':size+'px','--duration':(4+i*2)+'s','--direction':i%2?'reverse':'normal'},'⚙'));
  for(let i=0;i<15;i++)add('holiday-fx-weld',{'--left':(i*41%100)+'%','--top':(i*23%100)+'%','--delay':(i%5*.3)+'s','--dx':((i%2?1:-1)*(12+i%7*5))+'px','--dy':(-18-i%6*7)+'px'});
 }else if(theme==='memorial'){
  for(let i=0;i<13;i++)add('holiday-fx-remembrance',{'--left':(i*39%94+3)+'%','--top':(i*31%90+5)+'%','--size':(5+i%4*3)+'px','--delay':(-i*.23)+'s'},i%3===0?'✦':'✧');
  add('holiday-fx-candle-glow',{'--left':'50%'});
 }
 return layer;
}
function hideHolidayCelebration(){
 if(holidayCelebrationTimer!==null){clearTimeout(holidayCelebrationTimer);holidayCelebrationTimer=null}
 if(holidayCelebration){holidayCelebration.remove();holidayCelebration=null}
}
function showHolidayCelebration(name,rect,autoDismiss=true){
 hideHolidayTooltip();hideHolidayCelebration();
 const effect=holidayEffects[name]||{theme:'newyear',icons:['✨','⭐','🎉','✨','⭐','🎉']};
 const fx=document.createElement('div');fx.className='holiday-celebration';fx.dataset.theme=effect.theme;fx.dataset.mode=autoDismiss?'timed':'hover';fx.setAttribute('role','status');fx.setAttribute('aria-label',name);
 const icons=document.createElement('div');icons.className='holiday-fx-icons';icons.setAttribute('aria-hidden','true');
 const spots=[[10,19],[39,12],[82,16],[12,79],[55,88],[89,76]];
 effect.icons.forEach((emoji,i)=>{const el=document.createElement('span');el.className='holiday-fx-emoji';el.textContent=emoji;el.style.setProperty('--left',spots[i][0]+'%');el.style.setProperty('--top',spots[i][1]+'%');el.style.setProperty('--delay',i*65+'ms');icons.append(el)});
 const title=document.createElement('div');title.className='holiday-fx-title';title.setAttribute('aria-hidden','true');let index=0;
 name.split(' ').forEach(word=>{const w=document.createElement('span');w.className='holiday-fx-word';Array.from(word).forEach(letter=>{const char=document.createElement('span');char.className='holiday-fx-char';char.textContent=letter;char.style.setProperty('--letter-delay',index++*45+'ms');w.append(char)});title.append(w)});
 fx.append(holidayFXLayer(effect.theme),icons,title);document.body.append(fx);holidayCelebration=fx;
 const width=fx.offsetWidth,height=fx.offsetHeight,x=Math.max(8,Math.min(window.innerWidth-width-8,rect.left+rect.width/2-width/2));
 const above=rect.top>=height+20,y=above?rect.top-height-14:Math.min(window.innerHeight-height-10,rect.bottom+14);
 fx.style.left=x+'px';fx.style.top=Math.max(8,y)+'px';
 if(autoDismiss)holidayCelebrationTimer=setTimeout(hideHolidayCelebration,4200);
}
function hideHolidayTooltip(){if(holidayTooltip){holidayTooltip.remove();holidayTooltip=null}}
function showHolidayTooltip(cell){
 hideHolidayTooltip();if(holidayCelebration)return;
 if(!cell.dataset.holiday)return;
 const tip=document.createElement('div');tip.className='income-holiday-tooltip';tip.setAttribute('role','tooltip');
 const title=document.createElement('strong');title.textContent=cell.dataset.holiday;tip.append(title);
 const detail=cell.dataset.holidayDetail?.split(' · ').slice(1).join(' · ');
 if(detail){const subtitle=document.createElement('small');subtitle.textContent=detail;tip.append(subtitle)}
 document.body.append(tip);holidayTooltip=tip;
 const r=cell.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 const x=Math.max(8,Math.min(window.innerWidth-w-8,r.left+r.width/2-w/2)),above=r.top>=h+14;
 const y=above?r.top-h-10:Math.min(window.innerHeight-h-8,r.bottom+10);
 tip.style.left=x+'px';tip.style.top=Math.max(8,y)+'px';tip.dataset.placement=above?'above':'below';
 tip.style.setProperty('--holiday-arrow',Math.max(12,Math.min(w-12,r.left+r.width/2-x))+'px');
}
window.addEventListener('scroll',hideHolidayTooltip,true);
window.addEventListener('resize',hideHolidayTooltip);
window.addEventListener('scroll',hideHolidayCelebration,true);
window.addEventListener('resize',hideHolidayCelebration);
window.addEventListener('keydown',e=>{if(e.key==='Escape')hideHolidayCelebration()});
let paymentTooltip=null,paymentTooltipCell=null;
function paymentDateText(d,year=false){return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).format(M.day(d))}
function paymentPeriodText(pair){return pair?.length===2?paymentDateText(pair[0])+' – '+paymentDateText(pair[1]):'';}
function paymentTooltipData(d,source){
 const today=M.today(),paid=source==='op'?payFor(d,d):hhPaidFor(d,d),received=paid.count>0;
 const expected=source==='op'?(received?null:opForecastForPayday(d)):hhDepositSchedule().find(x=>x.d===d);
 const due=source==='op'?expected?.net:expected?.expected,hasDue=due!=null&&due>0;
 const status=received?'Received':hasDue?(d<today?'Not recorded':d===today?'Due today':'Upcoming'):'Scheduled';
 const tone=received?'received':hasDue&&d<today?'overdue':'scheduled';
 const title=source==='op'?'OP paycheck':'HH payment',label=source==='op'?(received?'Actual net received':'Expected net'):(received?'Actual deposit · before tax':'Expected deposit · before tax');
 const amount=received?(source==='op'?paid.net:paid.actual):(hasDue?due:null);
 const rows=[];let amountShare=null;
 if(source==='op'){
  const checks=received?payRecords(d,d):[],actualPairs=checks.filter(r=>r.payload.start&&r.payload.end).map(r=>[r.payload.start,r.payload.end]),actualPeriods=[...new Set(actualPairs.map(paymentPeriodText))];
  rows.push(['Work period',actualPeriods.length?actualPeriods.join(' / '):paymentPeriodText(opPayPeriod(d))]);
  const pairs=actualPairs.length?actualPairs:[opPayPeriod(d)],workDates=new Set();
  for(const [a,b] of pairs)for(let day=a;day<=b&&day<=today;day=M.add(day,1))workDates.add(day);
  const loggedHours=[...workDates].reduce((n,day)=>n+M.num(model.sum(day,day).opHours),0);
  if(received){
   rows.push(['Logged work hours',qty(loggedHours)+' h']);
   if(checks.length&&checks.every(r=>M.has(r.payload.hours))&&Math.abs(paid.hours-loggedHours)>.005)rows.push(['Paycheck paid hours',qty(paid.hours)+' h']);
  }else if(expected?.hours!=null)rows.push([expected.forecast?'Expected work hours':'Logged work hours',qty(expected.hours)+' h']);
  const gross=received?paid.gross:expected?.gross,tax=received?paid.tax:expected?.tax,other=received?paid.insurance+paid.retirement+paid.other:expected?.deductions;
  const share=v=>gross>0&&v!=null?pct(v/gross):null;
  amountShare=share(amount);
  if(gross!=null&&gross>0)rows.push([received?'Gross paid':'Expected gross',money(gross),'100%']);
  if(tax!=null&&gross>0)rows.push([received?'Payroll tax'+(paid.reported===paid.count?'':' (inferred)'):'Estimated payroll tax',money(tax),share(tax)]);
  if(other>0&&gross>0)rows.push(['Other payroll deductions',money(other),share(other)]);
 }else{
  const invoice=hhInvoicePeriod(d);
  if(invoice)rows.push(['Scheduled invoice period',paymentPeriodText(invoice)]);
  const receiptRows=hhReceipts().filter(r=>received?r.payload.received===true&&r.payload.pay_date===d:!r.payload.received&&hhReceiptDue(r.payload)===d);
  const ids=new Set(receiptRows.flatMap(r=>r.payload.visit_ids||[]));
  if(!received)for(const id of expected?.visitIds||[])ids.add(id);
  const visits=model.hhDetails.filter(v=>ids.has(v.id));
  if(visits.length)rows.push(['Logged total hours',qty(visits.reduce((n,v)=>n+M.num(v.mins),0)/60)+' h']);
  if(received&&expected?.expected>0)rows.push(['Outstanding estimate',money(expected.expected)]);
 }
 return {source,title,label,status,tone,amount,amountShare,rows,received};
}
function paymentTooltipMarkup(data,d){
 const item=(label,value,share)=>'<div class="income-paytip-row"><span>'+esc(label)+'</span><b>'+esc(value)+(share?'<span class="income-paytip-percent">'+esc(share)+'</span>':'')+'</b></div>';
 return '<div class="income-paytip-source '+esc(data.source)+' '+esc(data.tone)+'"><div class="income-paytip-head"><span class="income-paytip-title"><i aria-hidden="true">💸</i>'+esc(data.title)+'</span><span class="income-paytip-status">'+esc(data.received?'✓ '+data.status:data.status)+'</span></div><div class="income-paytip-date">'+esc(paymentDateText(d,true))+'</div><div class="income-paytip-amount"><small>'+esc(data.label)+'</small><div class="income-paytip-amount-line"><strong>'+money(data.amount)+'</strong>'+(data.amountShare?'<span class="income-paytip-net-share">'+esc(data.amountShare)+'<small>of gross</small></span>':'')+'</div></div><div class="income-paytip-detail">'+data.rows.map(([label,value,share])=>item(label,value,share)).join('')+'</div></div>';
}
function hidePaymentTooltip(){
 if(paymentTooltip){paymentTooltip.remove();paymentTooltip=null;}
 if(paymentTooltipCell){paymentTooltipCell.removeAttribute('aria-describedby');paymentTooltipCell=null;}
}
function showPaymentTooltip(anchor,cell,sources){
 hidePaymentTooltip();hideHolidayTooltip();hideHolidayCelebration();
 const d=cell.dataset.date;if(!d||!sources.length)return;
 const tip=document.createElement('div');tip.className='income-payment-tooltip';tip.id='income-payment-tooltip';tip.setAttribute('role','tooltip');
 tip.innerHTML=sources.map(source=>paymentTooltipMarkup(paymentTooltipData(d,source),d)).join('');
 document.body.append(tip);paymentTooltip=tip;paymentTooltipCell=cell;cell.setAttribute('aria-describedby',tip.id);
 const r=anchor.getBoundingClientRect(),width=tip.offsetWidth,height=tip.offsetHeight,margin=8;
 const x=Math.max(margin,Math.min(window.innerWidth-width-margin,r.left+r.width/2-width/2));
 const above=r.top>=height+14||r.top>window.innerHeight-r.bottom;
 const y=above?r.top-height-10:r.bottom+10;
 tip.style.left=x+'px';tip.style.top=Math.max(margin,Math.min(window.innerHeight-height-margin,y))+'px';tip.dataset.placement=above?'above':'below';
 tip.style.setProperty('--paytip-arrow',Math.max(14,Math.min(width-14,r.left+r.width/2-x))+'px');
}
window.addEventListener('scroll',hidePaymentTooltip,true);
window.addEventListener('resize',hidePaymentTooltip);
window.addEventListener('keydown',e=>{if(e.key==='Escape')hidePaymentTooltip()});
function renderCalendar(){
 hidePaymentTooltip();hideHolidayTooltip();hideHolidayCelebration();
 const panel=$('#calendarPanel');if(!panel||!calendarOpen)return;panel.innerHTML=calendar()+calculator();bindCalculator(panel);
 panel.querySelectorAll('[data-holiday]').forEach(cell=>{
  const show=()=>showHolidayCelebration(cell.dataset.holiday,cell.getBoundingClientRect(),false);
  const leave=()=>{if(holidayCelebration?.dataset.mode==='hover')hideHolidayCelebration()};
  cell.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'||e.pointerType==='pen')show()});
  cell.addEventListener('pointerleave',leave);
  cell.addEventListener('focus',()=>{if(cell.matches(':focus-visible'))show()});
  cell.addEventListener('blur',leave);
  cell.addEventListener('keydown',e=>{if(e.key==='Escape')hideHolidayCelebration()});
 });
 panel.querySelectorAll('[data-pay-tooltip]').forEach(icon=>{
  const cell=icon.closest('[data-date]');if(!cell)return;
  icon.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'||e.pointerType==='pen')showPaymentTooltip(icon,cell,[icon.dataset.payTooltip])});
  icon.addEventListener('pointerleave',hidePaymentTooltip);
 });
 panel.querySelectorAll('[data-date]:has([data-pay-tooltip])').forEach(cell=>{
  cell.addEventListener('focus',()=>{if(cell.matches(':focus-visible'))showPaymentTooltip(cell,cell,[...cell.querySelectorAll('[data-pay-tooltip]')].map(x=>x.dataset.payTooltip))});
  cell.addEventListener('blur',hidePaymentTooltip);
 });
 panel.querySelectorAll('[data-date]').forEach(x=>x.onclick=e=>{
  const holiday=x.dataset.holiday,oldRect=holiday?x.getBoundingClientRect():null,touchOrKeyboard=e.pointerType==='touch'||e.detail===0||!window.matchMedia('(hover: hover)').matches;
  date=x.dataset.date;trendSelection=null;calMonth=date.slice(0,7);if(page!=='overview'&&window.matchMedia('(max-width: 1049px)').matches)calendarOpen=false;render();
  if(holiday&&touchOrKeyboard){const selected=panel.querySelector('[data-date="'+date+'"]');showHolidayCelebration(holiday,selected&&selected.getClientRects().length?selected.getBoundingClientRect():oldRect)}
 });
 panel.querySelectorAll('[data-month]').forEach(x=>x.onclick=()=>{let d=M.day(calMonth+'-01');d.setUTCMonth(d.getUTCMonth()+Number(x.dataset.month));calMonth=M.iso(d).slice(0,7);renderCalendar();persistView();if(page==='op')render()});
 panel.querySelector('[data-today]')?.addEventListener('click',()=>{date=M.today();trendSelection=null;calMonth=date.slice(0,7);render()});
}
let lastRenderedEntryDate=null;
function render(){
 hidePaymentTooltip();hideHolidayTooltip();hideHolidayCelebration();
 document.onclickForecastYear ||= document.addEventListener('click',e=>{const y=e.target.closest('[data-forecast-year]')?.dataset.forecastYear;if(y){date=y===M.today().slice(0,4)?M.today():y+'-12-31';calMonth=date.slice(0,7);render();}}) || true;
 if(!model||locked)return;
 if(lastRenderedEntryDate!==null&&(page!=='entry'||date!==lastRenderedEntryDate)){
  const key=opKey(lastRenderedEntryDate);
  if(!manualBusy.has(key))drafts.delete(key);
 }
 lastRenderedEntryDate=page==='entry'?date:null;
 persistView();
 const group=primary(),secondary=$('#subtabs');
 document.querySelectorAll('[data-group]').forEach(x=>{const active=x.dataset.group===group;x.classList.toggle('active',active);x.setAttribute('aria-current',active?'page':'false')});
 secondary.hidden=groups[group].length===1;secondary.innerHTML=groups[group].length>1?groups[group].map(p=>'<button type="button" data-subpage="'+p+'" class="'+(p===page?'active':'')+'" aria-pressed="'+(p===page)+'">'+esc(names[p])+'</button>').join(''):'';
 secondary.querySelectorAll('[data-subpage]').forEach(x=>x.onclick=()=>openPage(x.dataset.subpage));
 $('#reportDate').value=date;$('#period').value=period;$('#scopeText').textContent=page==='entry'?dateLabel(date):page==='forecast'?'Selected week · '+M.monday(date)+' – '+M.add(M.monday(date),6):page==='goals'?'Annual goal · '+date.slice(0,4):page==='settings'?'Settings':['paychecks','hhpayments','cashflow'].includes(page)?'Payment date · '+scopeLabel():scopeLabel();
 $('#periodControls').hidden=!['overview','op','hh','analytics','expenses','paychecks','hhpayments','cashflow'].includes(page);document.querySelectorAll('[data-period]').forEach(x=>{const active=x.dataset.period===period;x.classList.toggle('active',active);x.setAttribute('aria-pressed',active)});
 $('#calendarToggle').setAttribute('aria-expanded',calendarOpen);$('#calendarToggle').textContent=calendarOpen?'Hide calendar':'Calendar';
 $('#workspaceBody').classList.toggle('calendar-open',calendarOpen);$('#calendarPanel').hidden=!calendarOpen;
 content.dataset.page=page;
 const invoicing=page==='invoice',invoiceHost=$('#invoiceHost');
 $('.context-bar').hidden=invoicing;
 $('#workspaceBody').hidden=invoicing;
 invoiceHost.hidden=!invoicing;
 if(invoicing){
  if(!destroyInvoice){
   if(window.TherapyInvoice)destroyInvoice=window.TherapyInvoice.mount(invoiceHost,user,M.today(),db);
   else invoiceHost.textContent='Invoice tools could not load. Refresh to retry.';
  }
  content.replaceChildren();$('#calendarPanel').replaceChildren();
  return;
 }
 content.innerHTML=({overview,entry,op:opPage,hh:hhPage,paychecks:paycheckPage,hhpayments:hhPaymentPage,cashflow:cashFlowPage,expenses,forecast,simulator,analytics:analyticsPage,goals:goalPage,settings:settingsPage}[page])();if(calendarOpen)renderCalendar();else $('#calendarPanel').innerHTML='';if(page==='analytics')bindEarnings(content);if(page==='cashflow')bindCashFlow(content);
 if(page==='entry'){bindManual($('#opForm'),'op',records.find(r=>r.kind==='op'&&r.work_date===date),date);const b=records.find(r=>r.kind==='import'&&r.payload.subtype==='bonus'&&r.work_date===date);bindManual($('#hhBonus'),'import',b,date);content.querySelectorAll('.hhForm').forEach(el=>bindHH(el,getRec(el.dataset.id),date));
  content.querySelectorAll('[data-edit-hh-visit]').forEach(b=>b.onclick=()=>{const id=b.dataset.editHhVisit;if(manualBusy.has('hh:'+id)||!getRec(id))return;hhExpanded.add(id);render();content.querySelector('.hhForm[data-id="'+CSS.escape(id)+'"]')?.querySelector('[data-field="type"]')?.focus({preventScroll:true})});
  content.querySelectorAll('[data-close-hh-visit]').forEach(b=>b.onclick=()=>{const id=b.dataset.closeHhVisit,key='hh:'+id;if(manualBusy.has(key)||drafts.has(key)&&!confirm('Discard unsaved changes to this visit?'))return;drafts.delete(key);hhExpanded.delete(id);render();content.querySelector('[data-edit-hh-visit="'+CSS.escape(id)+'"]')?.focus({preventScroll:true})});}
 if(page==='expenses'){$('#addExpense').onclick=()=>save(newRecord('expense',{subtype:'expense',tax_treatment:'Review',business_use:1}),{rerender:true});content.querySelectorAll('.expenseForm').forEach(el=>auto(el,getRec(el.dataset.id)));}
 content.querySelectorAll('[data-open-page]').forEach(el=>el.onclick=()=>openPage(el.dataset.openPage));
 content.querySelectorAll('[data-overview-income-mode]').forEach(el=>el.onclick=()=>{overviewIncomeMode=el.dataset.overviewIncomeMode;render();content.querySelector('[data-overview-income-mode="'+overviewIncomeMode+'"]')?.focus({preventScroll:true})});
 content.querySelectorAll('[data-forecast-income-mode]').forEach(el=>el.onclick=()=>{forecastIncomeMode=el.dataset.forecastIncomeMode;render();content.querySelector('[data-forecast-income-mode="'+forecastIncomeMode+'"]')?.focus({preventScroll:true})});
 if(page==='paychecks')bindPaychecks();if(page==='hhpayments')bindHHPayments();
 if(page==='goals')bindGoalSimulator();
 content.querySelectorAll('[data-delete]').forEach(el=>el.onclick=()=>remove(getRec(el.dataset.delete)));
 if(page==='simulator')bindSim();
 content.querySelectorAll('[data-bonus-toggle]').forEach(x=>x.onclick=()=>{includeExtra=!includeExtra;render()});
 content.querySelectorAll('[data-trend]').forEach(x=>x.onclick=()=>{trendSelection=x.dataset.trend;render();content.querySelector('[data-trend="'+trendSelection+'"]')?.focus({preventScroll:true})});
 if(page==='settings'){
  $('#xlsxBackup').onclick=()=>downloadBackup('xlsx');$('#csvBackup').onclick=()=>downloadBackup('csv');$('#jsonBackup').onclick=()=>downloadBackup('json');
  auto($('#defaults'),records.find(r=>r.kind==='settings'&&r.payload.subtype==='defaults')||newRecord('settings',{subtype:'defaults'},'2026-10-26'));$('#rateForm').onsubmit=e=>{e.preventDefault();let p=readForm(e.target),d=p.effective;if(!d)return;delete p.effective;if(records.some(x=>x.kind==='settings'&&x.work_date===d&&x.payload.subtype===p.subtype)){status('Rate already exists for this effective date. Use a new date.');return;}save(newRecord('settings',p,d),{rerender:true});}
 }
}
try{db=window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);const auth=await db.auth.getUser();if(auth.error||!auth.data.user)throw Error('access');user=auth.data.user;const admin=await db.from('job_admins').select('user_id').eq('user_id',user.id).maybeSingle();if(admin.error||!admin.data)throw Error('access');db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session?.user&&session.user.id!==user.id)){locked=true;destroyInvoice?.();pending.clear();failed.clear();payDraft=null;payEditId=null;payDraftDirty=false;paySaving=false;hhDraft=null;hhEditId=null;hhDirty=false;hhSaving=false;drafts.clear();manualBusy.clear();hhExpanded.clear();records=[];model=null;content.textContent='';$('#calendarPanel').textContent='';workspace.hidden=true;access.hidden=false;access.textContent='Administrator access required.';}});
 for(let from=0;;from+=500){const {data,error}=await db.from('tyc_income_records').select('id,user_id,work_date,kind,payload').eq('user_id',user.id).order('work_date').order('id').range(from,from+499);if(error)throw error;records.push(...data);if(data.length<500)break;}
 $('#reportDate').onchange=e=>{if(e.target.value&&e.target.validity.valid){date=e.target.value;trendSelection=null;calMonth=date.slice(0,7);render()}};$('#period').onchange=e=>{period=e.target.value;trendSelection=null;render()};$('#tabs').onclick=e=>{const k=e.target.closest('[data-group]')?.dataset.group;if(k){openPage(remembered[k]||groups[k][0])}};$('#periodControls').onclick=e=>{const p=e.target.closest('[data-period]')?.dataset.period;if(p){period=p;trendSelection=null;render()}};$('#calendarToggle').onclick=()=>{hideHolidayTooltip();hideHolidayCelebration();calendarOpen=!calendarOpen;$('#workspaceBody').classList.toggle('calendar-open',calendarOpen);$('#calendarPanel').hidden=!calendarOpen;$('#calendarToggle').setAttribute('aria-expanded',calendarOpen);$('#calendarToggle').textContent=calendarOpen?'Hide calendar':'Calendar';if(calendarOpen)renderCalendar();else $('#calendarPanel').innerHTML='';persistView()};const restoredScroll=restoreView();rebuild();access.hidden=true;workspace.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>{window.scrollTo(0,restoredScroll);viewReady=true;persistView();}));
}catch(e){access.textContent=e.message==='access'?'Administrator access required.':'Unable to load private records. Please reload and try again.';console.error('Private workspace load failed',e.code||e.message);}
})();
