(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('pay-form'), fields = $('pay-fieldset'), setting = $('pay-setting'), rate = $('pay-rate'), gas = $('pay-gas');
  const access = $('pay-access'), accessLink = $('pay-access-link'), feedback = $('pay-result'), status = $('pay-list-status');
  const comparison = $('pay-comparison'), rows = $('pay-rows'), table = $('pay-table-wrap'), count = $('pay-count');
  const filters = [['filter-state','state'],['filter-setting','setting'],['filter-type','employment_type']];
  const pageSize = 20, adminPageSize=25;
  let adminPage=0, adminRequest=0;
  let db, canRead = false, canWrite = false, canAdmin = false, page = 0, requestId = 0, authVersion = 0, busy = false;
  let homeHealth = false, editing = null, previousUnit = 'hour', previousHHFullTime = false;
  const employment = $('pay-type'), hhUnit = $('pay-hh-unit');
  const reportUnit = r => r.rate_unit || (r.setting === 'Home Health' ? 'visit' : 'hour');
  const experience = $('pay-experience');
  const korean = new URLSearchParams(location.search).get('site') === 'ko' || /community-ko(?:\.html)?$/.test(document.referrer.split('?')[0]);
  const community = korean ? 'community-ko.html' : 'community-en.html';
  document.querySelector('.pta-salary-back').href = community;
  const login = 'auth.html?next=pta-salary.html' + (korean ? '&site=ko' : '');
  const annualCurrency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2});

  const mapButtons = [...document.querySelectorAll('[data-map-setting]')];
  const employmentButtons = [...document.querySelectorAll('[data-map-employment]')];
  const experienceButtons = [...document.querySelectorAll('[data-map-experience]')];
  const mapNodes = [...document.querySelectorAll('[data-map-state]')];
  const mapRates = [...document.querySelectorAll('[data-map-rate]')];
  const mapPicker = $('pay-map-state'), mapNames = new Map([...mapPicker.options].map(o=>[o.value,o.textContent]));
  let mapSetting = 'ALL', mapEmployment = 'ALL', mapExperience = 'ALL', mapState = 'CA', mapStats = new Map(), mapRequest = 0, mapReady = false;
  const mapPopup=$('pay-map-popup');
  const mapVisual=document.querySelector('.pay-map-visual');
  const overlay=mapPopup?.parentElement;
  let popupAnchor=null, popupAnimation=null;
  const animatePopup=(opening)=>{ if(popupAnimation)popupAnimation.cancel(); const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches; popupAnimation=mapPopup.animate(opening?[{opacity:0,clipPath:'inset(0 0 100% 0)',transform:'translateY(-5px)'},{opacity:1,clipPath:'inset(0 0 0 0)',transform:'translateY(0)'}]:[{opacity:1,clipPath:'inset(0 0 0 0)'},{opacity:0,clipPath:'inset(0 0 100% 0)'}],{duration:reduced?0:opening?320:200,easing:'ease-in-out',fill:'both'}); return popupAnimation; };
  const mapUnit = () => mapSetting === 'ALL' ? '' : mapSetting === 'Home Health' ? (mapEmployment==='Full-time'?'hr':mapEmployment==='Per Visit'?'visit':'') : 'hr';
  function syncMapFilters(){
    const hh=mapSetting==='Home Health', part=$('pay-map-part-time');
    part.dataset.mapEmployment=hh?'Per Visit':'Part-time';
    part.textContent=hh?'Per Visit':'Part-time';
    part.title=hh?'Visit-based rates regardless of employment':'Includes Part-time, PRN and Per Diem';
    $('pay-map-employment-hint').textContent=hh?'Full-time = hourly; Per Visit = all visit-based rates.':'Part-time includes PRN & Per Diem.';
    employmentButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapEmployment===mapEmployment)));
    experienceButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapExperience===mapExperience)));
  }
  const mapMessage = message => { $('pay-map-message').textContent=message; $('pay-map-message').hidden=!message; };
  function closeMapPopup(restoreFocus=false){
    const previous=popupAnchor;
    popupAnchor=null;
    if(mapPopup&&!mapPopup.hidden){const animation=animatePopup(false);animation.onfinish=()=>{if(popupAnimation===animation&&!popupAnchor){mapPopup.hidden=true;mapPopup.style.visibility='';animation.cancel();}};}
    mapNodes.forEach(n=>n.setAttribute('aria-expanded','false'));
    if(restoreFocus&&previous)previous.focus({preventScroll:true});
  }
  function positionMapPopup(){
    if(!mapPopup||!popupAnchor||mapPopup.hidden||!overlay||!mapVisual)return;
    const view=mapVisual.getBoundingClientRect(), outer=overlay.getBoundingClientRect();
    const shape=popupAnchor.getBoundingClientRect();
    const label=mapRates.find(n=>n.dataset.mapRate===mapState&&(popupAnchor.contains(n)||n.parentElement.classList.contains('pay-map-label')));
    const candidate=label?.getBoundingClientRect();
    const visible=r=>r&&r.right>view.left&&r.left<view.right&&r.bottom>view.top&&r.top<view.bottom;
    const anchor=visible(candidate)?candidate:shape;
    if(!visible(anchor)){mapPopup.style.visibility='hidden';return;}
    mapPopup.style.visibility='';
    const leftEdge=view.left-outer.left+4,rightEdge=view.right-outer.left-4;
    const topEdge=view.top-outer.top+4,bottomEdge=view.bottom-outer.top-4;
    const aLeft=Math.max(view.left,anchor.left)-outer.left;
    const aRight=Math.min(view.right,anchor.right)-outer.left;
    const aTop=Math.max(view.top,anchor.top)-outer.top;
    const aBottom=Math.min(view.bottom,anchor.bottom)-outer.top;
    const w=mapPopup.offsetWidth,h=mapPopup.offsetHeight,gap=9;
    const clamp=(v,min,max)=>Math.max(min,Math.min(v,Math.max(min,max)));
    let x,y;
    if(aRight+gap+w<=rightEdge){x=aRight+gap;y=(aTop+aBottom-h)/2;}
    else if(aLeft-gap-w>=leftEdge){x=aLeft-gap-w;y=(aTop+aBottom-h)/2;}
    else{
      x=(aLeft+aRight-w)/2;
      y=aBottom+gap+h<=bottomEdge?aBottom+gap:aTop-gap-h;
    }
    mapPopup.style.left=clamp(x,leftEdge,rightEdge-w)+'px';
    mapPopup.style.top=clamp(y,topEdge,bottomEdge-h)+'px';
  }
  function paintMap(){
    const rates=[...mapStats.values()].map(r=>r.rate), low=Math.min(...rates), high=Math.max(...rates);
    const colors=rate=>{
      const t=high>low?(rate-low)/(high-low):.5;
      return 'rgb('+[119,112,68].map((x,i)=>Math.round(x+([255,231,162][i]-x)*t)).join(',')+')';
    };
    $('pay-map-active').textContent=mapSetting;
    $('pay-map-unit').textContent=mapUnit()?'USD / '+(mapUnit()==='hr'?'hour':'visit'):'USD · mixed rates';
    syncMapFilters();
    mapButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapSetting===mapSetting)));
    for(const node of mapNodes){
      const code=node.dataset.mapState, rec=mapStats.get(code);
      node.dataset.hasData=String(!!rec);
      if(rec)node.style.setProperty('--state-color',colors(rec.rate));else node.style.removeProperty('--state-color');
      node.setAttribute('aria-pressed',String(code===mapState));
      const label=mapNames.get(code)+': '+(rec?currency.format(rec.rate)+(mapUnit()?' per '+mapUnit():' mixed-rate average')+', '+rec.count+' '+(rec.count===1?'report':'reports'):mapReady?'No reports':'Average not available');
      node.setAttribute('aria-label',label);
      const title=node.querySelector('title');if(title)title.textContent=label;
    }
    for(const node of mapRates){
      const rec=mapStats.get(node.dataset.mapRate);
      node.textContent=rec?currency.format(rec.rate):'—';
      node.parentElement.dataset.hasData=String(!!rec);
    }
    mapPicker.value=mapState;
    const current=mapStats.get(mapState);
    $('pay-map-detail-rate').textContent=current?currency.format(current.rate)+(mapUnit()?' / '+mapUnit():''):'—';
    $('pay-map-annual').textContent=current?annualCurrency.format(current.rate*40*52):'—';
    $('pay-map-annual-formula').textContent=current?currency.format(current.rate)+' × 40 × 52':'Average rate × 40 × 52';
    if(mapPopup){
      $('pay-map-popup-state').textContent=mapNames.get(mapState);
      $('pay-map-popup-status').textContent=current?'Illustrative gross annual equivalent · mixed rates may not reflect actual earnings.':!canRead?'Log in as a verified member to see averages.':mapReady?'No reports match these filters.':'Average not available.';
      positionMapPopup();
    }
    $('pay-map-detail-count').textContent=current?'Average based on '+current.count+' '+(current.count===1?'report':'reports'):mapReady?'No reports match these filters':'Average pay · unavailable';
    const total=[...mapStats.values()].reduce((sum,r)=>sum+r.count,0);
    $('pay-map-total').textContent=mapReady?total+' '+(total===1?'report':'reports')+' · '+mapStats.size+' '+(mapStats.size===1?'jurisdiction':'jurisdictions'):'';
  }
  function resetMap(message){
    closeMapPopup();++mapRequest;mapStats=new Map();mapReady=false;paintMap();mapMessage(message);
  }
  async function readMap(){
    if(!db||!canRead){resetMap('Average pay is available to verified community members.');return;}
    resetMap('Loading state averages…');
    const request=mapRequest, selected=mapSetting;
    try{
      const {data,error}=await db.rpc('pta_pay_filtered_state_averages',{p_setting:selected,p_employment:mapEmployment,p_experience:mapExperience});
      if(request!==mapRequest||!canRead)return;
      if(error)throw error;
      const next=new Map();
      for(const row of data||[]){
        const rate=Number(row.average_rate), count=Number(row.report_count);
        if(mapNames.has(row.state)&&Number.isFinite(rate)&&rate>0&&Number.isSafeInteger(count)&&count>0)next.set(row.state,{rate,count});
      }
      mapStats=next;mapReady=true;const best=[...next].sort((a,b)=>b[1].rate-a[1].rate||a[0].localeCompare(b[0]))[0];if(best)chooseMapState(best[0]);else paintMap();mapMessage(next.size?'':'No member pay reports match these filters.');
    }catch{if(request===mapRequest&&canRead)resetMap('Could not load averages. Select a setting to retry.');}
  }
  function chooseMapState(code,anchor=null){
    if(!mapNames.has(code))return;
    anchor=anchor||mapNodes.find(n=>n.dataset.mapState===code);
    closeMapPopup();
    mapState=code;
    if(mapPopup&&anchor){
      popupAnchor=anchor;
      mapPopup.hidden=false;
      anchor.setAttribute('aria-expanded','true');
    }
    paintMap();
    if(popupAnchor){mapPopup.style.cursor='pointer';animatePopup(true);}
  }
  mapPicker.addEventListener('change',()=>chooseMapState(mapPicker.value));
  mapNodes.forEach(node=>{
    if(mapPopup){node.setAttribute('aria-controls','pay-map-popup');node.setAttribute('aria-expanded','false');}
    node.addEventListener('click',()=>chooseMapState(node.dataset.mapState,node));
    node.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();chooseMapState(node.dataset.mapState,node);}});
  });
  if(mapPopup){
    mapPopup.addEventListener('click',()=>closeMapPopup(true));
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&popupAnchor){event.preventDefault();closeMapPopup(true);}});
    mapVisual.addEventListener('scroll',positionMapPopup,{passive:true});
    window.addEventListener('resize',positionMapPopup);
    if(typeof ResizeObserver==='function')new ResizeObserver(positionMapPopup).observe(mapVisual);
  }
  mapButtons.forEach(button=>button.addEventListener('click',()=>{
    const next=button.dataset.mapSetting;
    if((next==='Home Health')!==(mapSetting==='Home Health'))mapEmployment='ALL';
    mapSetting=next;void readMap();
  }));
  employmentButtons.forEach(button=>button.addEventListener('click',()=>{mapEmployment=button.dataset.mapEmployment;void readMap();}));
  experienceButtons.forEach(button=>button.addEventListener('click',()=>{mapExperience=button.dataset.mapExperience;void readMap();}));
  paintMap();
  // Setting-level quantiles with a private marker for each of the caller's reports.
  const distributionButtons=[...document.querySelectorAll('[data-distribution-setting]')];
  const distributionTicks=[0,10,25,50,75,90,100], distributionLabels=['Min','P10','P25','P50','P75','P90','Max'];
  let distributionSetting='Outpatient',distributionData=[],distributionRequest=0,distributionReady=false,distributionChosen=false;
  function distributionMessage(message){
    const el=$('pay-distribution-status');el.textContent=message;el.hidden=!message;
  }
  function distributionEl(tag,className,txt){
    const el=document.createElement(tag);if(className)el.className=className;if(txt!==undefined)el.textContent=txt;return el;
  }
  let distributionEmp='ALL',distributionExp='ALL';
  const filterBar=distributionEl('div','pay-distribution-filters');
  for(const [label,options,change] of [['Employment',['ALL','Full-time','Part-time'],v=>distributionEmp=v],['Experience',['ALL','New Grad','1–3','4–6','7–10','11–15','16+'],v=>distributionExp=v]]){
    const wrap=distributionEl('label','',label+' '), select=distributionEl('select','');
    options.forEach(v=>{const o=distributionEl('option','',v);o.value=v;select.append(o);});
    select.addEventListener('change',()=>{change(select.value);distributionChosen=true;void readDistribution();});wrap.append(select);filterBar.append(wrap);
  }
  document.querySelector('.pay-distribution-sidebar').append(filterBar);
  const distributionPlotObservers=[];
  function paintDistribution(){
    distributionButtons.forEach(b=>{
      const key=b.dataset.distributionSetting;
      b.setAttribute('aria-pressed',String(key===distributionSetting));
      b.classList.toggle('pay-distribution-owned',distributionData.some(r=>r.setting===key&&r.my_reports.length));
      b.title=distributionData.some(r=>r.setting===key&&r.my_reports.length)?'You have a pay report in this setting':'';
    });
    const root=$('pay-distribution-charts');
    distributionPlotObservers.splice(0).forEach(observer=>observer.disconnect());
    root.replaceChildren();
    if(!distributionReady)return;
    const matches=distributionData.filter(r=>r.setting===distributionSetting);
    distributionMessage(matches.length?'':'No community pay reports in this setting yet.');
    for(const r of matches){
      const unit=r.rate_unit==='visit'?'/ visit':'/ hr', box=distributionEl('div','pay-distribution-chart');
      const top=distributionEl('div','pay-distribution-top');
      const heading=distributionEl('div','pay-distribution-heading');
      heading.append(distributionEl('span','pay-distribution-kicker','MARKET OVERVIEW'),distributionEl('strong','',distributionSetting),distributionEl('span','pay-distribution-subtitle',r.rate_unit==='visit'?'Per-visit compensation':'Hourly compensation'));
      top.append(heading);
      const owns=r.my_reports||[];
      if(owns.length){
        const personal=distributionEl('div','pay-distribution-personal');
        personal.append(distributionEl('span','pay-distribution-kicker','YOUR PAY · PRIVATE'),distributionEl('strong','',currency.format(owns[0].rate)+' '+unit));
        if(owns.length>1)personal.append(distributionEl('span','pay-distribution-extra','+'+(owns.length-1)+' more '+(owns.length===2?'report':'reports')));
        top.append(personal);
      }
      box.append(top);root.append(box);
      const counts=(r.histogram||[]).map(Number), lo=r.percentiles[0], hi=r.percentiles[6];
      const chart=distributionEl('div','pay-distribution-plot');
      box.append(chart);
      let lastWidth=0;
      const drawPlot=()=>{
      const width=Math.max(220,Math.round(chart.clientWidth||500));
      if(width===lastWidth)return;
      lastWidth=width;chart.replaceChildren();
      const height=width<430?198:242;
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.setAttribute('width','100%');svg.setAttribute('role','img');
      svg.setAttribute('aria-label','Estimated pay density from reported pay intervals');
      const draw=(tag,attrs,label)=>{const e=document.createElementNS(svg.namespaceURI,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(label!==undefined)e.textContent=label;svg.append(e);return e;};
      const x=22,w=width-44,y=height-42,h=y-33;
      // Weighted Gaussian KDE from aggregate bin centers; adaptive bandwidth for small samples.
      const total=counts.reduce((s,n)=>s+n,0), span=hi-lo;
      const centers=counts.map((n,i)=>({n,v:lo+span*(i+.5)/Math.max(1,counts.length)}));
      const mean=centers.reduce((s,p)=>s+p.n*p.v,0)/Math.max(1,total);
      const sd=Math.sqrt(centers.reduce((s,p)=>s+p.n*(p.v-mean)**2,0)/Math.max(1,total));
      const bw=Math.max(span/Math.max(1,counts.length),span*(total<15?.22:.06),1.06*sd*Math.max(1,total)**(-.2),span===0?Math.max(.5,lo*.02):.0001);
      const left=lo-2.5*bw,right=hi+2.5*bw;
      const pos=v=>x+w*Math.max(0,Math.min(1,(v-left)/(right-left)));
      const samples=Array.from({length:161},(_,i)=>{const v=left+(right-left)*i/160;return centers.reduce((s,p)=>s+p.n*Math.exp(-.5*((v-p.v)/bw)**2),0)/(Math.max(1,total)*bw*Math.sqrt(2*Math.PI));});
      const max=Math.max(...samples,1e-12);
      for(const f of [0,.5,1]){const yy=y-h*f;draw('line',{x1:x,x2:x+w,y1:yy,y2:yy,stroke:'#a5b4c1',opacity:f?.18:.35,'stroke-dasharray':f?'3 5':'none'});}
      const pts=samples.map((v,i)=>[x+w*i/160,y-h*v/max]);
      const curve=pts.map(([px,py],i)=>(i?'L ':'M ')+px.toFixed(2)+' '+py.toFixed(2)).join(' ');
      const ns=svg.namespaceURI,defs=document.createElementNS(ns,'defs'),gradient=document.createElementNS(ns,'linearGradient');
      const gid='pay-curve-'+r.rate_unit;
      gradient.setAttribute('id',gid);gradient.setAttribute('x1','0');gradient.setAttribute('x2','0');gradient.setAttribute('y1','0');gradient.setAttribute('y2','1');
      for(const [offset,opacity] of [['0%','.30'],['100%','.02']]){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color','#d6b66f');stop.setAttribute('stop-opacity',opacity);gradient.append(stop);}
      defs.append(gradient);svg.append(defs);
      draw('path',{d:curve+' L '+(x+w)+' '+y+' L '+x+' '+y+' Z',fill:'url(#'+gid+')'});
      draw('path',{d:curve,fill:'none',stroke:'#e1bf73','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round'});
      const target=width<430?3:5, raw=(right-left)/target, power=10**Math.floor(Math.log10(raw));
      const tickStep=([1,2,2.5,5,10].find(v=>v*power>=raw)||10)*power;
      const ticks=[];
      for(let k=Math.ceil(left/tickStep);k<=Math.floor(right/tickStep);k++){const v=k*tickStep;if(v>=0)ticks.push(v);}
      ticks.forEach(v=>{const px=pos(v);draw('line',{x1:px,x2:px,y1:y,y2:y+3,stroke:'#bd995c',opacity:.6});draw('text',{x:px,y:y+17,fill:'#b8c7d3','font-size':11,'text-anchor':'middle'},'$'+Number(v.toFixed(2)));});
      draw('text',{x:x+w/2,y:height-5,fill:'#a9bac9','font-size':11,'text-anchor':'middle'},r.rate_unit==='visit'?'Rate per visit':'Hourly rate');
      draw('text',{x:x,y:13,fill:'#a9bac9','font-size':10},'Pay density');
      // Preserve every private report marker; secondary reports are intentionally quieter.
      const markerColors=['#ffe0a0','#c7aa75'];
      [...owns].map((own,i)=>({own,i})).reverse().forEach(({own,i})=>{
        const px=pos(own.rate), color=markerColors[i===0?0:1], index=Math.round((px-x)/w*160), py=y-h*samples[index]/max;
        const line=draw('line',{x1:px,x2:px,y1:33,y2:y,stroke:color,'stroke-width':i===0?1.5:1,'stroke-dasharray':i===0?'4 3':'2 5',opacity:i===0?1:.55});
        const point=draw('circle',{cx:px,cy:py,r:i===0?4.5:3,fill:color,stroke:'#172b3c','stroke-width':1.5,opacity:i===0?1:.8});
        for(const marker of [line,point]){const title=document.createElementNS(ns,'title');title.textContent='Your pay: '+currency.format(own.rate);marker.append(title);}
        if(i===0){const lx=Math.max(26,Math.min(width-26,px));draw('rect',{x:lx-22,y:16,width:44,height:16,rx:8,fill:'#d6b66f'});draw('text',{x:lx,y:27.5,fill:'#142536','font-size':9,'font-weight':'bold','text-anchor':'middle'},'YOU');}
      });
      chart.append(svg);
      };
      drawPlot();
      if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(drawPlot);observer.observe(chart);distributionPlotObservers.push(observer);}
      box.append(distributionEl('p','pay-distribution-caution','Estimated pay density based on reported pay intervals.'));
      const stats=distributionEl('div','pay-distribution-stats pay-summary-stats');
      [0,3,6].forEach((i,j)=>{const cell=distributionEl('div','pay-distribution-stat');cell.append(distributionEl('span','',['Lowest','Median','Highest'][j]),distributionEl('strong','',currency.format(r.percentiles[i])));stats.append(cell);});box.append(stats);
      const detail=distributionEl('details','pay-distribution-details');detail.append(distributionEl('summary','','Detailed percentiles'));
      const extra=distributionEl('div','pay-distribution-stats');[1,2,4,5].forEach(i=>{const cell=distributionEl('div','pay-distribution-stat');cell.append(distributionEl('span','',distributionLabels[i]),distributionEl('strong','',currency.format(r.percentiles[i])));extra.append(cell);});detail.append(extra);box.append(detail);
      if(r.report_count<5)box.append(distributionEl('p','pay-distribution-caution',r.report_count===1?'Only one report so far. A relative percentile cannot be calculated.':'Small sample — percentile ranks may change substantially as more reports arrive.'));
      const yours=distributionEl('div','pay-distribution-yours');
      if(!r.my_reports.length){
        yours.append(distributionEl('p','pay-distribution-none','You have no pay report in this setting and pay basis.'));
      }else{
        yours.append(distributionEl('span','pay-distribution-private','● YOUR PAY · PRIVATE'));
        for(const own of r.my_reports){
          const ranking='Only report · rank unavailable';
          const rounded=Math.round(own.percentile);
          const ordinal=rounded%100>=11&&rounded%100<=13?'th':({1:'st',2:'nd',3:'rd'}[rounded%10]||'th');
          const rankText=own.percentile===null?ranking:'Top '+Math.max(1,Math.round(100-own.percentile))+'%';
          const line=distributionEl('div','pay-distribution-own');
          const info=distributionEl('div','pay-distribution-own-info');
          info.append(distributionEl('span','',own.state+' · '+own.employment_type),distributionEl('strong','',currency.format(own.rate)+' '+unit),distributionEl('b','',rankText));
          const rail=distributionEl('div','pay-distribution-rail');
          rail.setAttribute('role','img');rail.setAttribute('aria-label',currency.format(own.rate)+' '+unit+', '+rankText);
          const pin=distributionEl('span','pay-distribution-pin'+(own.percentile===null?' pay-distribution-single':''));
          pin.style.left=(own.percentile===null?50:own.percentile)+'%';pin.title=rankText;
          rail.append(pin);line.append(info);yours.append(line);
        }
      }
      box.append(yours);
    }
  }
  function resetDistribution(message,resetChoice=false){
    ++distributionRequest;distributionData=[];distributionReady=false;
    if(resetChoice){distributionSetting='Outpatient';distributionChosen=false;}
    paintDistribution();distributionMessage(message);
  }
  async function readDistribution(){
    if(!db||!canRead){resetDistribution('Log in as a verified community member to see pay percentiles.');return;}
    resetDistribution('Loading pay percentiles…');
    const request=distributionRequest;
    try{
      const {data,error}=await db.rpc('pta_pay_distribution_v2',{emp:distributionEmp,exp:distributionExp});
      if(request!==distributionRequest||!canRead)return;
      if(error)throw error;
      distributionData=(data||[]).map(r=>({...r,report_count:Number(r.report_count),percentiles:(r.percentiles||[]).map(Number),my_reports:(r.my_reports||[]).map(o=>({...o,rate:Number(o.rate),percentile:o.percentile===null?null:Number(o.percentile)}))})).filter(r=>r.report_count>0&&r.percentiles.length===7&&r.percentiles.every(Number.isFinite));
      if(!distributionChosen){
        const own=distributionButtons.find(b=>distributionData.some(r=>r.setting===b.dataset.distributionSetting&&r.my_reports.length));
        const first=own||distributionButtons.find(b=>distributionData.some(r=>r.setting===b.dataset.distributionSetting));
        if(first)distributionSetting=first.dataset.distributionSetting;
        distributionChosen=true;
      }
      distributionReady=true;paintDistribution();
    }catch{if(request===distributionRequest&&canRead)resetDistribution('Could not load pay percentiles. Select a setting to retry.');}
  }
  distributionButtons.forEach(b=>b.addEventListener('click',()=>{
    distributionSetting=b.dataset.distributionSetting;distributionChosen=true;
    if(distributionReady)paintDistribution();else void readDistribution();
  }));
  paintDistribution();

  const salaryBasis=$('pay-salary-basis'), salaryHours=$('pay-salary-hours');
  function convertedRate(){
    const amount=Number(rate.value), hours=Number(salaryHours.value);
    return salaryBasis.value==='hourly'?amount:Math.round((amount*({weekly:52,biweekly:26,monthly:12,annual:1}[salaryBasis.value])/(52*hours)+Number.EPSILON)*100)/100;
  }
  function syncSalary(){
    const visit=previousUnit==='visit';
    if(visit)salaryBasis.value='hourly';
    const salary=!visit&&salaryBasis.value!=='hourly';
    $('pay-salary-basis-row').hidden=visit;salaryBasis.disabled=visit;
    $('pay-salary-hours-row').hidden=!salary;salaryHours.disabled=!salary;salaryHours.required=salary;
    rate.max=salary?'9999999999.99':'1000';
    $('pay-rate-label').textContent=visit?'$ Rate / visit':salary?'Gross '+salaryBasis.value+' pay ($)':'$ Rate / hour';
    const price=convertedRate();
    $('pay-salary-preview').hidden=!salary;
    $('pay-salary-preview').textContent=salary&&Number.isFinite(price)&&price>0&&price<=1000?'Estimated hourly rate: '+currency.format(price)+' / hr':'Enter salary and weekly hours.';
  }
  salaryBasis.addEventListener('change',()=>{rate.value='';syncSalary();});
  salaryHours.addEventListener('input',syncSalary);rate.addEventListener('input',syncSalary);
  function syncSetting(preserve=false) {
    const hh=setting.value==='Home Health', hhFullTime=hh;
    if(hhFullTime&&!previousHHFullTime&&!preserve)hhUnit.value='hour';
    const unit=hh?(hhFullTime?hhUnit.value:'visit'):'hour';
    if(!preserve && (hh!==homeHealth||unit!==previousUnit))rate.value='';
    if(hh!==homeHealth&&!preserve)gas.checked=false;
    homeHealth=hh;previousHHFullTime=hhFullTime;previousUnit=unit;
    syncSalary();
    $('pay-hh-unit-row').hidden=!hhFullTime;hhUnit.disabled=!hhFullTime;
    $('pay-gas-row').hidden=!hh;gas.disabled=!hh;
  }
  setting.addEventListener('change',()=>syncSetting());
  employment.addEventListener('change',()=>syncSetting());
  hhUnit.addEventListener('change',()=>syncSetting());
  syncSetting();
  function experienceLabel(n){return n==null?'Not set':n===0?'New Grad':n===20?'20+ years':n===1?'1 year':n+' years';}
  function clearEdit(){
    editing=null; form.reset(); syncSetting();
    $('pay-register-heading').textContent='Share your pay';
    $('pay-submit').textContent='Register pay →';
    $('pay-edit-notice').hidden=true;
  }
  function editReport(r){
    if(!canWrite||busy)return;
    editing={report_slot:r.report_slot};
    $('pay-state').value=r.state; setting.value=r.setting; employment.value=r.employment_type;
    hhUnit.value=reportUnit(r); salaryBasis.value=r.salary_input_basis||'hourly'; salaryHours.value=r.salary_weekly_hours||40; syncSetting(true); rate.value=Number(r.salary_input_amount??r.rate).toFixed(2); syncSalary();
    gas.checked=r.gas_reimbursement===true; experience.value=r.experience_years==null?'':String(r.experience_years);
    $('pay-register-heading').textContent='Edit your pay';
    $('pay-submit').textContent='Save changes →'; $('pay-edit-notice').hidden=false;
    say(''); $('pay-register-heading').scrollIntoView({block:'start',behavior:'auto'});
    experience.focus({preventScroll:true});
  }
  $('pay-edit-cancel').addEventListener('click',()=>{if(!busy){clearEdit();say('');}});
  function say(message, error = false) { feedback.hidden = !message; feedback.textContent = message; feedback.dataset.error = String(error); }
  function listMessage(message) { status.textContent = message; status.hidden = !message; }
  function reportFeedback(message,error=false){
    const el=$('pay-report-feedback');
    el.textContent=message;el.hidden=!message;el.dataset.error=String(error);
  }
  async function deleteReport(r,button){
    if(!canWrite||!db||busy)return;
    if(!window.confirm('Delete your '+r.state+' · '+r.setting+' · '+r.employment_type+' pay report? This cannot be undone and will remove it from community averages.'))return;
    const version=authVersion;
    busy=true;fields.disabled=true;button.disabled=true;reportFeedback('Deleting your report…');
    try{
      const {data,error}=await db.from('pta_pay_insights').delete().eq('report_slot',r.report_slot).select('report_slot');
      if(version!==authVersion)return;
      if(error||data?.length!==1)throw error||new Error('Delete denied or report not found');
      if(editing&&editing.report_slot===r.report_slot){clearEdit();say('');}
      reportFeedback('Your pay report has been deleted.');
      await Promise.all([readReports(),readMap(),readAdmin(),readDistribution()]);
    }catch(error){
      if(version===authVersion)reportFeedback('Your report could not be deleted. Please refresh and try again.',true);
    }finally{
      busy=false;fields.disabled=!canWrite;button.disabled=!canWrite;
    }
  }
  function setAccess(message, link, label) {
    access.textContent = message; access.hidden = !message;
    accessLink.hidden = !link;
    if(link){ accessLink.href = link; accessLink.textContent = label; }
    fields.disabled = !canWrite || busy;
  }
  function resetList(message) {
    $('filter-state').closest('.pay-filters').style.display='none';
    $('pay-limit-status').hidden=true;
    ++requestId; rows.replaceChildren(); table.hidden = true; count.textContent = ''; $('pay-pages').hidden = true;
    comparison.hidden = !canRead; listMessage(message);
  }
  async function readReports() {
    const personalFilters=$('filter-state').closest('.pay-filters');
    personalFilters.style.display=canAdmin?'':'none';
    if(!canAdmin)for(const [id] of filters)$(id).value='';
    if(!db || !canRead) return;
    const id = ++requestId;
    listMessage('Loading your reports…');
    table.hidden = true; $('pay-pages').hidden = true; count.textContent = '';
    try {
      let query = db.from('pta_pay_insights').select('report_slot,state,setting,employment_type,rate,rate_unit,gas_reimbursement,report_month,experience_years,salary_input_basis,salary_input_amount,salary_weekly_hours',{count:'exact'});
      for(const [el,column] of filters) if($(el).value) query = query.eq(column,$(el).value);
      const {data,error,count:total} = await query.order('report_month',{ascending:false}).order('state').order('setting').order('employment_type').order('rate').order('gas_reimbursement').order('report_slot').range(page*pageSize,(page+1)*pageSize-1);
      if(id !== requestId || !canRead) return;
      if(error) throw error;
      const n = total ?? 0;
      if(canWrite){
        const all=filters.some(([el])=>$(el).value)?await db.from('pta_pay_insights').select('state',{count:'exact',head:true}):{count:n};
        if(id!==requestId||!canRead)return;
        const limit=$('pay-limit-status');
        if(!all.error&&Number.isInteger(all.count)){limit.textContent=canAdmin?all.count+' reports · No report limit.':all.count+' / 4 reports used.';limit.hidden=false;}
      }
      if(page > 0 && n <= page*pageSize){ page = Math.max(0,Math.ceil(n/pageSize)-1); return readReports(); }
      count.textContent = n + (n === 1 ? ' report' : ' reports');
      const frag = document.createDocumentFragment();
      for(const r of data || []){
        const tr = document.createElement('tr');
        const month = new Date(r.report_month + 'T00:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
        const cells = [r.state,r.setting,r.employment_type,currency.format(Number(r.rate))+(reportUnit(r)==='visit'?' / visit':' / hr')+(r.salary_input_basis?' ('+currency.format(Number(r.salary_input_amount))+' / '+({weekly:'wk',biweekly:'2 wks',monthly:'mo',annual:'yr'}[r.salary_input_basis])+')':''),r.setting==='Home Health'?(r.gas_reimbursement?'Yes':'No'):'—',experienceLabel(r.experience_years),month];
        for(const val of cells){ const td = document.createElement('td'); td.textContent = val; tr.append(td); }
        const action=document.createElement('td'), button=document.createElement('button');
        button.type='button';button.className='pay-edit-button';button.textContent='Edit';
        button.disabled=!canWrite;button.setAttribute('aria-label','Edit '+r.state+' '+r.setting+' '+r.employment_type+' report');
        button.addEventListener('click',()=>editReport(r));
        const remove=document.createElement('button');
        remove.type='button';remove.className='pay-delete-button';remove.textContent='Delete';
        remove.disabled=!canWrite;remove.setAttribute('aria-label','Delete '+r.state+' '+r.setting+' '+r.employment_type+' report');
        remove.addEventListener('click',()=>void deleteReport(r,remove));
        const actions=document.createElement('div');actions.className='pay-row-actions';
        actions.append(button,remove);action.append(actions);tr.append(action);
        frag.append(tr);
      }
      rows.replaceChildren(frag);
      table.hidden = !n;
      listMessage(n ? '' : (filters.some(([id])=>$(id).value)?'No matching reports yet. Try another filter.':'You have no pay reports yet. Share your pay to get started.'));
      const totalPages = Math.ceil(n/pageSize);
      $('pay-pages').hidden = totalPages <= 1;
      $('pay-prev').disabled = page === 0; $('pay-next').disabled = page+1 >= totalPages;
      $('pay-page-label').textContent = 'Page '+(page+1)+' of '+totalPages;
    } catch { if(id === requestId && canRead) listMessage('Could not load reports. Please refresh and try again.'); }
  }
  for(const [id] of filters) $(id).addEventListener('change',()=>{ page=0; void readReports(); });
  $('pay-prev').addEventListener('click',()=>{ if(page>0){page--;void readReports();} });
  $('pay-next').addEventListener('click',()=>{page++;void readReports();});
  function adminMessage(id,message,error=false){
    const el=$(id);el.textContent=message;el.hidden=!message;el.dataset.error=String(error);
  }
  function resetAdmin(){
    ++adminRequest;adminPage=0;$('pay-admin-panel').hidden=true;
    $('pay-admin-rows').replaceChildren();$('pay-admin-table-wrap').hidden=true;
    $('pay-admin-pages').hidden=true;$('pay-admin-count').textContent='';
    adminMessage('pay-admin-status','');adminMessage('pay-admin-feedback','');
  }
  async function readAdmin(){
    if(!db||!canAdmin)return;
    const request=++adminRequest;
    $('pay-admin-panel').hidden=false;$('pay-admin-table-wrap').hidden=true;$('pay-admin-pages').hidden=true;
    adminMessage('pay-admin-status','Loading community reports…');
    try{
      const {data,error}=await db.rpc('pta_pay_admin_reports',{p_offset:adminPage*adminPageSize});
      if(request!==adminRequest||!canAdmin)return;
      if(error)throw error;
      const reports=data||[];
      if(!reports.length&&adminPage>0){adminPage--;return readAdmin();}
      const n=Number(reports[0]?.total_count||0);
      const frag=document.createDocumentFragment();
      for(const r of reports){
        const tr=document.createElement('tr');
        const month=new Date(r.report_month+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
        const cells=[r.state,r.setting,r.employment_type,currency.format(Number(r.rate))+(reportUnit(r)==='visit'?' / visit':' / hr'),r.setting==='Home Health'?(r.gas_reimbursement?'Yes':'No'):'—',experienceLabel(r.experience_years),month];
        for(const value of cells){const td=document.createElement('td');td.textContent=value;tr.append(td);}
        const td=document.createElement('td'),remove=document.createElement('button');
        remove.type='button';remove.className='pay-delete-button';remove.textContent='Delete';
        remove.setAttribute('aria-label','Delete '+r.state+' '+r.setting+' '+r.employment_type+' '+currency.format(Number(r.rate))+' report');
        remove.addEventListener('click',()=>void deleteAdminReport(r,remove));td.append(remove);tr.append(td);frag.append(tr);
      }
      $('pay-admin-rows').replaceChildren(frag);
      $('pay-admin-count').textContent=n+' '+(n===1?'report':'reports');
      $('pay-admin-table-wrap').hidden=!reports.length;
      adminMessage('pay-admin-status',reports.length?'':'No community reports yet.');
      const pages=Math.ceil(n/adminPageSize);
      $('pay-admin-pages').hidden=pages<=1;
      $('pay-admin-prev').disabled=adminPage===0;
      $('pay-admin-next').disabled=adminPage+1>=pages;
      $('pay-admin-page-label').textContent='Page '+(adminPage+1)+' of '+pages;
    }catch(error){
      if(request!==adminRequest||!canAdmin)return;
      if(error?.code==='42501'){canAdmin=false;resetAdmin();void readReports();return;}
      adminMessage('pay-admin-status','Could not load community reports. Please refresh and try again.',true);
    }
  }
  async function deleteAdminReport(r,button){
    if(!canAdmin||!db||busy)return;
    if(!window.confirm('Permanently delete this '+r.state+' · '+r.setting+' · '+r.employment_type+' report ('+currency.format(Number(r.rate))+(reportUnit(r)==='visit'?' / visit':' / hr')+')? It will be removed from community averages.'))return;
    const version=authVersion;
    busy=true;fields.disabled=true;button.disabled=true;
    adminMessage('pay-admin-feedback','Deleting report…');
    try{
      const {data,error}=await db.rpc('pta_pay_admin_delete_report',{p_report_key:r.report_key});
      if(version!==authVersion||!canAdmin)return;
      if(error)throw error;
      if(data!==true){adminMessage('pay-admin-feedback','This report has changed or was already removed. Review the refreshed list.',true);await Promise.all([readAdmin(),readReports(),readMap(),readDistribution()]);return;}
      adminMessage('pay-admin-feedback','Report deleted and removed from community averages.');
      await Promise.all([readAdmin(),readReports(),readMap(),readDistribution()]);
    }catch(error){
      if(version===authVersion&&canAdmin){
        if(error?.code==='42501'){canAdmin=false;resetAdmin();void readReports();}
        else adminMessage('pay-admin-feedback','Could not delete the report. Please refresh and try again.',true);
      }
    }finally{busy=false;fields.disabled=!canWrite;button.disabled=!canAdmin;}
  }
  $('pay-admin-prev').addEventListener('click',()=>{if(!busy&&adminPage>0){adminPage--;void readAdmin();}});
  $('pay-admin-next').addEventListener('click',()=>{if(!busy){adminPage++;void readAdmin();}});
  async function refreshAccess(){
    const version = ++authVersion;
    canRead = canWrite = canAdmin = false; resetAdmin(); clearEdit(); reportFeedback(''); setAccess('Checking member access…'); resetList('Checking member access…'); resetMap('Checking member access…'); resetDistribution('Checking member access…',true);
    try {
      const {data:{user},error:authError} = await db.auth.getUser();
      if(version !== authVersion) return;
      if(!user){ setAccess('Log in to view community averages and manage your pay reports.',login,'Log in'); listMessage('Log in with verified community membership to view your own reports.'); resetMap('Log in as a verified community member to see averages.'); resetDistribution('Log in as a verified community member to see pay percentiles.'); return; }
      if(authError) throw authError;
      const [membership, allowed, admin] = await Promise.all([db.from('pta_members').select('member_type,membership_status').eq('user_id',user.id).maybeSingle(),db.rpc('pta_is_member'),db.rpc('is_job_admin')]);
      if(version !== authVersion) return;
      if(membership.error || allowed.error) throw membership.error || allowed.error;
      canRead = allowed.data === true;
      canAdmin = canRead && !admin.error && admin.data === true;
      canWrite = canRead && membership.data?.membership_status === 'approved' && membership.data?.member_type === 'PTA';
      if(canWrite) setAccess('');
      else if(canRead) setAccess('Only verified licensed PTA members can register pay. SPTA members have view-only access to community averages.');
      else setAccess('Verified community membership is required.',community,'Go to PTA Community');
      comparison.hidden = !canRead;
      if(canRead){ page=0; void readReports(); void readMap(); void readDistribution(); if(canAdmin)void readAdmin(); } else { listMessage('Log in with verified community membership to view your own reports.'); resetMap('Average pay is available to verified community members.'); resetDistribution('Pay percentiles are available to verified community members.'); }
    } catch { if(version === authVersion){ setAccess('Unable to check access. Please refresh and try again.'); listMessage('Unable to load your reports.'); resetMap('Unable to check member access. Please refresh.'); resetDistribution('Unable to check member access. Please refresh.'); } }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if(!canWrite || !db || busy || !form.reportValidity()) return;
    const price = convertedRate();
    if(!Number.isFinite(price) || price <= 0 || price > 1000){say('Enter a valid USD rate.',true);return;}
    const payload = {state:$('pay-state').value,setting:setting.value,employment_type:$('pay-type').value,rate:price,rate_unit:previousUnit,salary_input_basis:salaryBasis.value==='hourly'?null:salaryBasis.value,salary_input_amount:salaryBasis.value==='hourly'?null:Number(rate.value),salary_weekly_hours:salaryBasis.value==='hourly'?null:Number(salaryHours.value),gas_reimbursement:homeHealth?gas.checked:null,experience_years:Number(experience.value)};
    const version = authVersion, original=editing;
    busy = true; fields.disabled = true; say('Saving your report…');
    try {
      let changed=!!original;
      if(original){
        const updated=await db.from('pta_pay_insights').update(payload).eq('report_slot',original.report_slot).select('report_slot');
        if(updated.error||updated.data?.length!==1)throw updated.error||new Error('Update denied');
      }else{
        const inserted=await db.from('pta_pay_insights').insert(payload);
        if(version!==authVersion)return;
        if(inserted.error)throw inserted.error;
      }
      if(version!==authVersion)return;
      clearEdit(); say(changed?'Your pay report has been updated.':'Your pay has been registered privately. Thank you!');
      page=0; void readReports(); void readMap(); void readDistribution(); if(canAdmin){adminPage=0;void readAdmin();}
    } catch(error) { if(version===authVersion)say(error?.code==='PT004'?'Maximum 4 reports. Edit or delete an existing report before adding another.':'Your report could not be saved. Please check your membership and try again.',true); }
    finally {busy=false;fields.disabled=!canWrite;}
  });
  if(!window.supabase?.createClient || !window.TYC_SUPABASE_URL || !window.TYC_SUPABASE_PUBLISHABLE_KEY){
    setAccess('Connection unavailable. Please refresh and try again.'); listMessage('Unable to load your reports.'); resetMap('Connection unavailable. Please refresh.'); resetDistribution('Connection unavailable. Please refresh.'); return;
  }
  db = window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
  db.auth.onAuthStateChange((event)=>{ if(event==='SIGNED_IN'||event==='SIGNED_OUT'||event==='USER_UPDATED') setTimeout(()=>{say('');void refreshAccess();},0); });
  void refreshAccess();
})();
