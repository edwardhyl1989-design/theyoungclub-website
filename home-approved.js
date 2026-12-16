(()=>{'use strict';
const siteLocale=new URLSearchParams(location.search).get('site')==='ko'?'ko':'en';

const $=id=>document.getElementById(id),E=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const fallback='media/what-is-a-physical-therapy-assistant-do.webp';
function initHomeCommunityTabs(){
 const tabs=['en','ko'].map(lang=>({lang,tab:$('p-community-tab-'+lang),panel:$('p-community-panel-'+lang)}));
 if(tabs.some(x=>!x.tab||!x.panel))return;
 const switcher=tabs[0].tab.closest('.p-community-language-tabs');
 const svg=switcher?.querySelector('.p-community-wave-indicator svg'),motion=matchMedia('(prefers-reduced-motion: reduce)');

 const body=svg?.querySelector('[data-liquid-rest]'),pool=svg?.querySelector('[data-liquid-pool]'),shape=svg?.querySelector('[data-liquid-shape]'),color=svg?.querySelector('[data-liquid-color]');
 const lobes=svg?[...svg.querySelectorAll('[data-liquid-lobe]')]:[],pigments=svg?[...svg.querySelectorAll('[data-liquid-pigment]')]:[];
 const xs=[0,12,24,36,49,62,74,86,98.5,101.5,114,126,138,150,162,174,186,200];
 // Heights describe one connected pigment pool. The front slumps under gravity,
 // runs over the central seam along the floor, then banks up against the far wall.
 const states=[
  [0,[40,40,40,40,40,40,40,40,40,0,0,0,0,0,0,0,0,0]],
  [.10,[34,36,38,40,40,40,38,32,24,19,7,1,0,0,0,0,0,0]],
  [.24,[21,24,28,32,35,35,31,25,21,20,18,14,9,4,1,0,0,0]],
  [.42,[8,11,15,19,23,26,27,27,26,26,28,29,25,20,14,7,2,0]],
  [.57,[2,4,6,9,12,16,20,24,26,27,30,33,35,34,29,23,15,10]],
  [.72,[0,0,0,1,3,5,8,12,16,19,26,32,36,38,39,40,40,38]],
  [.86,[0,0,0,0,0,0,0,0,2,14,31,39,40,40,40,40,39,40]],
  [.95,[0,0,0,0,0,0,0,0,0,35,40,39,40,40,40,39,40,40]],
  [1,[0,0,0,0,0,0,0,0,0,40,40,40,40,40,40,40,40,40]]
 ];
 let progress=0,mirror=false,selected='en',frame=0,running=false;
 const clamp=v=>Math.max(0,Math.min(1,v)),mix=(a,b,t)=>a+(b-a)*t;
 const fmt=n=>Number(n.toFixed(2));
 const attr=(el,props)=>{if(el)for(const [key,val] of Object.entries(props))el.setAttribute(key,String(val));};
 function area(heights){let a=0;for(let i=1;i<xs.length;i++)a+=(xs[i]-xs[i-1])*(heights[i]+heights[i-1])/2;return a;}
 const volume=3940;
 function profile(t){
  let i=1;while(i<states.length-1&&t>states[i][0])i++;
  const [a,u]=states[i-1],[b,v]=states[i],k=clamp((t-a)/(b-a)),s=k*k*(3-2*k);
  const energy=Math.sin(Math.PI*t),raw=u.map((h,n)=>{
   const base=mix(h,v[n],s),wave=Math.sin(xs[n]*.048-t*7.5)*3.0+Math.sin(xs[n]*.026+t*4)*1.2;
   return Math.max(0,Math.min(40,base+wave*energy*Math.min(1,base/5,(40-base)/4)));
  });
  // Round the crest and the leading toe without detaching the pool from the floor.
  // Preserve the exact resting halves by fading this blend in and out.
  const soften=energy*.48;
  const smooth=raw.map((h,n)=>n===0||n===raw.length-1?h:mix(h,(raw[n-1]+raw[n+1])/2,soften));
  // Preserve approximately the same volume: redistribute height only within wet cells.
  let lo=0,hi=4;for(let k=0;k<14;k++){const m=(lo+hi)/2;if(area(smooth.map(h=>Math.min(40,h*m)))<volume)lo=m;else hi=m;}
  return smooth.map(h=>Math.min(40,h*(lo+hi)/2));
 }
 function paintRest(lang,opacity){attr(body,{transform:lang==='ko'?'translate(101.5 0)':'translate(0 0)',opacity});attr(body?.querySelector('[data-flag-art]'),{href:'#p-community-flag-'+lang});}
 function points(h,offset=0){return xs.map((x,i)=>[x,Math.max(0,Math.min(40,40-h[i]+offset))]);}
 function curve(pts){
  // Midpoint quadratic splines have continuous tangents and round off
  // the pigment's crest and the nose where it meets the bottom.
  const coord=p=>p.map(fmt).join(' '),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  let d='M'+coord(pts[0])+' L'+coord(mid(pts[0],pts[1]));
  for(let i=1;i<pts.length-1;i++)d+=' Q'+coord(pts[i])+' '+coord(mid(pts[i],pts[i+1]));
  return d+' L'+coord(pts[pts.length-1]);
 }
 function render(t){
  if(!body||!shape||!pool||!color)return;
  if(t<=0||t>=1){
   const lang=(t>=1)!==mirror?'ko':'en';
   paintRest(lang,1);attr(color,{opacity:0});attr(pool,{transform:''});
   for(const item of tabs)item.tab.dataset.filled=String(item.lang===lang);
   return;
  }
  const h=profile(t),energy=Math.sin(Math.PI*t),flip=mirror?'translate(200 0) scale(-1 1)':'';
  // A single soft mask joins the pool with two low, rounded lobes. No hard
  // contour strokes or thin marble ribbons; all color blooms stay inside it.
  const d=curve(points(h))+' L204 47H-4L0 40Z';
  attr(shape,{d});attr(pool,{transform:flip});
  let front=0;for(let i=0;i<h.length;i++)if(h[i]>5)front=xs[i];
  const gate=Math.pow(Math.max(0,energy),.8);
  for(let i=0;i<lobes.length;i++){
   const rx=(i===0?15:21)*gate,ry=(i===0?10:13)*gate;
   attr(lobes[i],{cx:Math.min(200,front-(i===0?4:20)),cy:40-ry*.52,rx,ry});
  }
  const blend=Math.min(1,energy*8);
  paintRest((t>.5)!==mirror?'ko':'en',1-blend);
  attr(color,{opacity:blend});
  const koreanWeight=mirror?1-t:t;attr(color.querySelector('[data-flow-ko]'),{opacity:koreanWeight});
  // Large diffused highlights evoke thick paint under a soft studio light.
  for(let i=0;i<pigments.length;i++){
   const x=-25+245*t+i*38;
   const y=14+i*9+7*Math.sin(Math.PI*t+i*.6);
   attr(pigments[i],{cx:mirror?200-x:x,cy:y,rx:36+i*7,ry:15+i*2,opacity:energy*(i===0?.82:i===1?.64:.5)});
  }
  const heights=[h[4],h[13]];if(mirror)heights.reverse();
  tabs.forEach((item,i)=>{item.tab.dataset.filled=String(heights[i]>23);});
 }
 function settle(lang){selected=lang;mirror=false;progress=lang==='ko'?1:0;running=false;render(progress);}
 function flow(lang){
  if(lang===selected)return;
  const previous=selected;selected=lang;cancelAnimationFrame(frame);
  if(motion.matches||!body){settle(lang);return;}
  if(!running){mirror=previous==='ko';progress=0;running=true;}
  const target=(lang==='ko')!==mirror?1:0,from=progress,start=performance.now(),duration=Math.max(65,320*Math.abs(target-from));
  function animate(now){
   const t=clamp((now-start)/duration);
   // Early acceleration, a long low flowing phase, and a gentle settling tail.
   const eased=t*t*(3-2*t);progress=mix(from,target,eased);render(progress);
   if(t<1)frame=requestAnimationFrame(animate);else{settle(lang);frame=0;}
  }
  frame=requestAnimationFrame(animate);
 }
 settle('en');
 function select(lang,focus=false){
  if(switcher&&switcher.dataset.language!==lang){switcher.dataset.language=lang;flow(lang);}
  for(const {lang:key,tab,panel} of tabs){const active=key===lang;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;panel.hidden=!active;if(active&&focus)tab.focus();}
 }
 for(const {lang,tab} of tabs){
  tab.addEventListener('click',()=>select(lang));
  tab.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();select(e.key==='Home'?'en':e.key==='End'?'ko':lang==='en'?'ko':'en',true);});
 }
 select('en');
}
// Community language switcher archived; site flags now select the board.
for(const lang of ['en','ko']){const panel=$('p-community-panel-'+lang);if(panel){panel.hidden=lang!==siteLocale;panel.removeAttribute('aria-labelledby');panel.removeAttribute('role');}}
document.querySelector('.p-community-language-tabs')?.remove();
if(siteLocale==='en')document.querySelector('.p-blog')?.remove();
/* Community previews now share the public vertical scrolling controls below. */

function initVerticalNewsCeu(){
 const news=$('p-news-items'),ceu=$('p-ceu-items');if(!news||!ceu)return;
 const newsPanel=news.closest('.p-news'),ceuPanel=ceu.closest('.p-ceu');
 if(!newsPanel||!ceuPanel)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const communityLists=[$('p-community-'+siteLocale+'-items'),$('p-movement-items')].filter(Boolean);
 const lists=[news,ceu,...communityLists],controls=[];let queued=0;
 const labels=new Map([[news,'PTA News articles'],[ceu,'Continuing education courses'],...communityLists.map(list=>[list,list.id==='p-movement-items'?'Movement Community posts':'PTA Community posts'])]);
 const rows=list=>[...list.querySelectorAll(':scope > .p-row')];
 function update(list,up,down){
  const max=Math.max(0,list.scrollHeight-list.clientHeight);
  up.disabled=list.scrollTop<=1;down.disabled=max-list.scrollTop<=1;
 }
 function step(list,dir){
  const rs=rows(list),base=list.getBoundingClientRect().top-list.scrollTop;
  const offsets=rs.map(r=>r.getBoundingClientRect().top-base);
  const current=list.scrollTop;
  let target=dir>0?offsets.find(v=>v>current+2):offsets.slice().reverse().find(v=>v<current-2);
  if(target===undefined)target=dir>0?list.scrollHeight-list.clientHeight:0;
  list.scrollTo({top:Math.max(0,Math.min(list.scrollHeight-list.clientHeight,target)),behavior:reduce.matches?'auto':'smooth'});
 }
 // Desktop grab-to-scroll; touch devices retain native vertical swipe.
 function enableVerticalDrag(list){
  let press=null,suppressUntil=0;
  const refresh=()=>list.classList.toggle('p-can-drag-y',list.scrollHeight>list.clientHeight+2);
  list.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='mouse'||e.button!==0||list.scrollHeight<=list.clientHeight+2)return;
   suppressUntil=0;press={id:e.pointerId,x:e.clientX,y:e.clientY,top:list.scrollTop,dragging:false};
  });
  window.addEventListener('pointermove',e=>{
   if(!press||press.id!==e.pointerId)return;
   if(!(e.buttons&1)){finish(e);return;}
   const dx=e.clientX-press.x,dy=e.clientY-press.y;
   if(!press.dragging){
    if(Math.abs(dy)<6||Math.abs(dy)<Math.abs(dx))return;
    press.dragging=true;list.classList.add('p-dragging-y');
    try{list.setPointerCapture(e.pointerId);}catch{}
   }
   if(e.cancelable)e.preventDefault();
   list.scrollTop=press.top-dy;
  },{passive:false});
  function finish(e){
   if(!press||press.id!==e.pointerId)return;
   if(press.dragging)suppressUntil=performance.now()+400;
   press=null;list.classList.remove('p-dragging-y');
  }
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
  list.addEventListener('lostpointercapture',finish);
  window.addEventListener('blur',()=>{press=null;list.classList.remove('p-dragging-y');});
  list.addEventListener('click',e=>{if(e.detail!==0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0;}},true);
  list.addEventListener('dragstart',e=>{if(press)e.preventDefault();});
  if(typeof ResizeObserver==='function')new ResizeObserver(refresh).observe(list);
  if(typeof MutationObserver==='function')new MutationObserver(refresh).observe(list,{childList:true});
  refresh();
 }
 function button(list,dir){
  const b=document.createElement('button');b.type='button';b.className='p-vertical-list-arrow';b.setAttribute('aria-label',(dir<0?'Scroll up: ':'Scroll down: ')+labels.get(list));b.setAttribute('aria-controls',list.id);
  b.innerHTML='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(dir<0?'M4 10l4-4 4 4':'M4 6l4 4 4-4')+'"/></svg>';
  b.addEventListener('click',()=>step(list,dir));return b;
 }
 for(const list of lists){
  const up=button(list,-1),down=button(list,1);
  if(communityLists.includes(list)){
   const bar=E('div','p-community-scroll-controls');bar.setAttribute('role','group');bar.setAttribute('aria-label',labels.get(list)+' scroll controls');bar.append(up,down);list.after(bar);list.classList.add('p-community-scroll-list');
  }else{list.before(up);list.after(down);}
  list.tabIndex=0;list.setAttribute('aria-label',labels.get(list));
  list.addEventListener('scroll',()=>update(list,up,down),{passive:true});
  list.addEventListener('keydown',e=>{if(e.target===list&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();step(list,e.key==='ArrowUp'?-1:1);}});
  enableVerticalDrag(list);
  controls.push({list,up,down});
 }
 function setPreviewHeight(list){
  const rs=rows(list);if(!rs.length)return;
  const first=rs[0].getBoundingClientRect(),last=rs[Math.min(5,rs.length-1)].getBoundingClientRect();
  const height=Math.ceil(last.bottom-first.top);
  if(height>0){const value=height+'px';if(list.style.getPropertyValue('--p-preview-height')!==value)list.style.setProperty('--p-preview-height',value);}
 }
 function setCommunityHeight(list){
  const rs=rows(list),group=list.parentElement,bar=list.nextElementSibling;if(!rs.length||!group||!bar||!list.clientWidth){list.style.removeProperty('--p-community-preview-height');return;}
  const first=rs[0].getBoundingClientRect();
  const rowHeight=n=>Math.ceil(rs[n-1].getBoundingClientRect().bottom-first.top);
  const mobile=matchMedia('(max-width:560px)').matches;
  const contentSized=mobile||list.id==='p-community-ko-items';
  let count=Math.min(rs.length,list.id==='p-community-ko-items'?3:5);
  if(!contentSized){
   const style=getComputedStyle(group),barSpace=getComputedStyle(bar).position==='absolute'?0:bar.offsetHeight,available=Math.max(0,group.clientHeight-barSpace-(parseFloat(style.paddingTop)||0)-(parseFloat(style.paddingBottom)||0));
   count=0;while(count<rs.length&&rowHeight(count+1)<=available+.5)count++;
   // A constrained card still allows scrolling even when its first row must fit tightly.
   if(!count){list.style.setProperty('--p-community-preview-height',Math.max(0,available)+'px');return;}
  }
  const value=rowHeight(count)+'px';if(list.style.getPropertyValue('--p-community-preview-height')!==value)list.style.setProperty('--p-community-preview-height',value);
 }
 function sync(){
  queued=0;
  for(const list of communityLists)setCommunityHeight(list);
  setPreviewHeight(ceu);
  const n=newsPanel.getBoundingClientRect(),c=ceuPanel.getBoundingClientRect();
  const paired=c.left>=n.right-1&&Math.abs(n.top-c.top)<2&&c.height>0;
  if(paired){
   const value=(c.bottom-n.top)+'px';
   if(newsPanel.style.getPropertyValue('--p-news-ceiling')!==value)newsPanel.style.setProperty('--p-news-ceiling',value);
   if(!newsPanel.hasAttribute('data-list-aligned'))newsPanel.setAttribute('data-list-aligned','');
  }else{
   if(newsPanel.hasAttribute('data-list-aligned'))newsPanel.removeAttribute('data-list-aligned');
   setPreviewHeight(news);
  }
  for(const {list,up,down} of controls){update(list,up,down);if(communityLists.includes(list)){const bar=list.nextElementSibling,value=list.clientHeight+'px';if(bar&&bar.style.getPropertyValue('--p-scroll-rail-height')!==value)bar.style.setProperty('--p-scroll-rail-height',value);}}
 }
 function schedule(){if(!queued)queued=requestAnimationFrame(sync);}
 if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(schedule);for(const el of [ceuPanel,newsPanel,ceu,news,...communityLists,...communityLists.map(list=>list.parentElement)])ro.observe(el);}
 if(typeof MutationObserver==='function')for(const list of lists)new MutationObserver(records=>{if(records.some(r=>r.target===list))list.scrollTop=0;schedule();}).observe(list,{childList:true,subtree:communityLists.includes(list),characterData:communityLists.includes(list)});
 window.addEventListener('resize',schedule,{passive:true});document.fonts?.ready.then(schedule);
 sync();
}
initVerticalNewsCeu();
const S=(v,f='')=>typeof v==='string'&&v.trim()?v:f;
const fmt=x=>{if(!x)return '';const d=new Date(x);return Number.isNaN(+d)?'':d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/Los_Angeles'})};
const arrow=()=>{const a=E('span','p-arrow','›');a.setAttribute('aria-hidden','true');return a};
const glyphs={chat:'<path d="M20 10c0 5-4 8-9 8l-6 3 1-5C3 14 2 12 2 10c0-4 4-7 9-7s9 3 9 7Z"/>',news:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4v5H7zM14 8h4M14 11h4M7 16h11"/>',work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/>'};
function mark(k){const s=E('span','p-row-icon');s.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[k]+'</svg>';return s}
function line(k,t,sub,href,opt={}){const a=E('a','p-row');a.href=href;if(opt.thumb){const im=E('img','p-row-thumb');im.loading='lazy';im.decoding='async';im.src=opt.thumb;im.alt='';im.onerror=()=>{im.onerror=null;im.src=fallback};a.append(im)}else a.append(mark(k));const tx=E('span','p-row-text');const detail=E('small','',sub);if((k==='chat'||k==='news')&&sub.includes(' · ')){const split=sub.lastIndexOf(' · ');detail.textContent='';detail.classList.add('p-community-meta');detail.append(E('span','p-community-category',sub.slice(0,split)),E('time','p-community-date',sub.slice(split+3)));}tx.append(E('strong','',t),detail);a.append(tx);if(opt.type)a.append(E('span','p-job-type',opt.type));else a.append(arrow());return a}
function cover(raw){try{if(!raw)return fallback;const u=new URL(raw,location.href);return u.origin===location.origin||u.protocol==='https:'?u.href:fallback}catch{return fallback}}
function note(id,s){$(id)?.append(E('p','p-status',s))}
const valid=window.supabase?.createClient&&/^https:\/\/[\w-]+\.supabase\.co\/?$/.test(window.TYC_SUPABASE_URL||'')&&window.TYC_SUPABASE_PUBLISHABLE_KEY;
if(valid){
 const db=window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
 const blogMetaIcons={comments:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-4.2A8.5 8.5 0 1 1 21 11.5Z"/>',date:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',views:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',likes:'<path d="M20.8 4.8a5.3 5.3 0 0 0-7.5 0L12 6.1l-1.3-1.3a5.3 5.3 0 0 0-7.5 7.5L12 21l8.8-8.7a5.3 5.3 0 0 0 0-7.5Z"/>'};
 function blogMetaItem(kind,value,label){
  const item=E('span','p-blog-meta-item p-blog-meta-'+kind);
  const icon=E('span','p-blog-meta-icon');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+blogMetaIcons[kind]+'</svg>';
  const val=E(kind==='date'?'time':'span','p-blog-meta-value',value);item.append(icon,val);item.setAttribute('aria-label',label);item.title=label;return item;
 }
 function blogDate(value){const raw=String(value||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))return '—';const d=new Date(raw+'T00:00:00');return Number.isNaN(+d)?'—':d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'2-digit'});}
 function setBlogCount(row,kind,n){const item=row.querySelector('.p-blog-meta-'+kind);if(!item||n===null||n===undefined||!Number.isFinite(Number(n)))return;const value=Math.max(0,Number(n));const full=value.toLocaleString('en-US');const compact=value>=10000?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(value):full;item.querySelector('.p-blog-meta-value').textContent=compact;const label=full+(kind==='views'?' views':kind==='comments'?' comments':' helpful votes');item.setAttribute('aria-label',label);item.title=label;}
 const loadBlog=async()=>{
  const {data,error}=await db.from('tyc_blog_posts').select('id,title,summary,category,cover,is_featured,published_order,date').eq('published',true).order('is_featured',{ascending:false}).order('published_order',{ascending:false,nullsFirst:false}).limit(3);
  if(error)throw error;if(!data?.length){note('p-blog-items','No published posts yet.');return}
  const rows=data.map(p=>{
   const a=E('a','p-feature');a.href='post.html?id='+encodeURIComponent(p.id);
   const frame=E('div','p-feature-image'),im=E('img');im.loading='lazy';im.decoding='async';im.src=cover(p.cover);im.alt='';im.onerror=()=>{im.onerror=null;im.src=fallback};frame.append(im);
   if(p.is_featured)frame.append(E('span','p-feature-tag','★ Featured'));
   const meta=E('span','p-blog-meta'),date=blogMetaItem('date',blogDate(p.date),'Published '+(p.date||'date unavailable'));if(p.date)date.querySelector('time').dateTime=p.date;meta.append(date,blogMetaItem('views','—','View count unavailable'),blogMetaItem('likes','—','Helpful count unavailable'),blogMetaItem('comments','—','Comment count unavailable'));
   a.append(frame,E('strong','',S(p.title,'PTA Blog')),meta);return a
  });
  $('p-blog-items').replaceChildren(...rows);
  // Read existing aggregate counts; never register a view or cast a vote from HOME.
  const ids=data.map(p=>String(p.id));
  await Promise.allSettled([
   (async()=>{const {data:counts,error}=await db.rpc('tyc_view_counts',{p_type:'blog',p_ids:ids});if(error)return;const map=new Map((counts||[]).map(r=>[String(r.content_id),Number(r.views||0)]));rows.forEach((row,i)=>setBlogCount(row,'views',map.get(ids[i])));})(),
   (async()=>{const {data:counts,error}=await db.rpc('tyc_blog_comment_counts',{p_ids:ids});if(error)return;const map=new Map((counts||[]).map(r=>[String(r.post_id),Number(r.comment_count)]));rows.forEach((row,i)=>setBlogCount(row,'comments',map.get(ids[i])));})(),
   ...ids.map(async(id,i)=>{const {data:vote,error}=await db.rpc('tyc_blog_helpful',{p_article_id:id,p_visitor:null,p_helpful:null});if(!error&&vote&&vote.count!==undefined)setBlogCount(rows[i],'likes',vote.count);})
  ]);
 };
 let communityVersion=0;
 const loadCommunity=async()=>{
  const version=++communityVersion,visibleRows=[];
  // Author metadata is member-only; keep anonymous public previews exactly as before.
  for(const el of document.querySelectorAll('.p-community-author'))el.remove();
  await Promise.all([siteLocale].map(async lang=>{
   const target=$('p-community-'+lang+'-items');if(!target)return;
   const english=lang==='en';
   try{
    const {data,error}=await db.from('pta_topic_public_previews').select('topic_id,title,category,community_language,published_at,is_notice').in('community_language',[lang,'both']).or('is_notice.eq.false,notice_expires_at.is.null,notice_expires_at.gt.'+new Date().toISOString()).order('published_at',{ascending:false}).order('topic_id',{ascending:true}).limit(30);
    if(version!==communityVersion)return;
    if(error)throw error;
    const rows=(data||[]).map(p=>{
     const row=line('chat',S(p.title).replace(/\*\*/g,'').trim(),[S(p.category),fmt(p.published_at)].filter(Boolean).join(' · '),(english?'community-en.html':'community-ko.html')+'?topic='+encodeURIComponent(p.topic_id));
     visibleRows.push({id:p.topic_id,row});return row;
    });
    target.replaceChildren(...(rows.length?rows:[E('p','p-community-empty',english?'No public posts yet.':'아직 공개된 게시글이 없습니다.')]));
   }catch{if(version===communityVersion)target.replaceChildren(E('p','p-community-empty',english?'Unable to load public posts.':'게시글을 불러오지 못했습니다.'));}
  }));
  if(version!==communityVersion||!visibleRows.length)return;
  try{
   const {data:{session}}=await db.auth.getSession();
   if(!session?.user||version!==communityVersion)return;
   const ids=[...new Set(visibleRows.map(x=>x.id))];
   const [authors,profiles]=await Promise.all([
    db.from('pta_topics').select('id,author_id').in('id',ids).eq('is_hidden',false).eq('is_deleted',false),
    db.rpc('tyc_constellation_members')
   ]);
   if(version!==communityVersion||authors.error||profiles.error||!Array.isArray(profiles.data))return;
   const byTopic=new Map((authors.data||[]).map(x=>[x.id,x.author_id]));
   const byMember=new Map(profiles.data.map(x=>[x.member_id,x]));
   for(const {id,row} of visibleRows){
    const profile=byMember.get(byTopic.get(id));if(!profile?.nickname||!row.isConnected)continue;
    const info=E('span','p-community-author');
    const name=E('span','p-community-author-name',profile.nickname);name.title=profile.nickname;info.append(name);
    if(profile.member_role==='PTA'||profile.member_role==='SPTA'){
     const badge=E('span','p-community-mini-badge'+(profile.member_role==='SPTA'?' is-spta':''),profile.member_role);
     badge.setAttribute('aria-label','Verified '+profile.member_role);info.append(badge);
    }
    row.querySelector('.p-row-text')?.append(info);
   }
  }catch{/* Do not expose member information or interrupt public previews on access failure. */}
 };
 let movementVersion=0;
 const loadMovement=async()=>{
  const target=$('p-movement-items');if(!target)return;
  const version=++movementVersion,english=siteLocale==='en';
  const href='movement-professionals-'+siteLocale+'.html';
  try{
   const {data,error}=await db.from('fitness_posts').select('id,title,category,created_at').eq('audience',siteLocale).order('created_at',{ascending:false}).order('id',{ascending:true}).limit(30);
   if(version!==movementVersion)return;if(error)throw error;
   const rows=(data||[]).map(p=>line('chat',S(p.title).replace(/\*\*/g,'').trim(),[S(p.category),fmt(p.created_at)].filter(Boolean).join(' · '),href+'?topic='+encodeURIComponent(p.id)));
   target.replaceChildren(...(rows.length?rows:[E('p','p-community-empty',english?'No discussions yet.':'아직 게시글이 없습니다.')]));
  }catch{if(version===movementVersion)target.replaceChildren(E('p','p-community-empty',english?'Unable to load discussions.':'게시글을 불러오지 못했습니다.'));}
 };
 const loadNews=async()=>{const {data,error}=await db.from('pta_daily_news').select('id,title_en,category,article_published_at,source_name').eq('status','published').not('title_en','ilike','[TEST]%').order('article_published_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(50);if(error)throw error;const rows=(data||[]).slice(0,50).map(p=>line('news',S(p.title_en,'PTA News'),[S(p.source_name),fmt(p.article_published_at)].filter(Boolean).join(' · '),'pta-news.html#daily-briefing'));$('p-news-items').replaceChildren(...rows)};
 const loadJobs=async()=>{
  const target=$('p-jobs-items');if(!target)return;
  try{
   const today=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Los_Angeles'}).format(new Date());
   const {data,error}=await db.from('job_postings').select('id,title,company,location,employment_type,korean_speaking,english_speaking,chinese_speaking,japanese_speaking,spanish_speaking').eq('site_language',siteLocale).eq('status','approved').or('expires_at.is.null,expires_at.gte.'+today).order('published_at',{ascending:false,nullsFirst:false}).order('id',{ascending:true}).limit(3);
   if(error)throw error;
   const rows=(data||[]).map(p=>{const row=line('work',S(p.title,'Job opening'),[S(p.company),S(p.location),S(p.employment_type)].filter(Boolean).join(' · '),'jobs.html#publicJobs');const langs=['korean','english','chinese','japanese','spanish'].filter(lang=>p[lang+'_speaking']===true);if(langs.length){const group=E('span','job-language-flags');for(const lang of langs){const label=lang[0].toUpperCase()+lang.slice(1)+'-speaking candidates';const badge=E('span','job-korean-badge');badge.title=label;badge.setAttribute('role','img');badge.setAttribute('aria-label',label);const im=E('img');im.src='job-'+lang+'-flag.svg';im.alt='';im.width=18;im.height=12;badge.append(im);group.append(badge);}row.querySelector('strong')?.append(group)}return row});
   target.replaceChildren(...(rows.length?rows:[E('p','p-status','No approved openings right now.')]));
  }catch{target.replaceChildren(E('p','p-status','Live openings unavailable. View JOBS.'))}
 };
 let statsRunning=false;
 const refreshStats=async()=>{if(statsRunning)return;statsRunning=true;try{const {data,error}=await db.rpc('tyc_home_activity_counts');if(error||!data)return;for(const [id,key] of [['p-total-members','total_members'],['p-verified','verified_members'],['p-verified-ptas','verified_ptas'],['p-verified-sptas','verified_sptas'],['p-new-posts','new_posts'],['p-active-jobs','active_jobs']]){const n=Number(data[key]);if(data[key]!=null&&Number.isSafeInteger(n)&&n>=0){const node=$(id);if(node)node.textContent=n.toLocaleString('en-US')}}}catch{}finally{statsRunning=false;}};
 const launch=$('p-shop-items').firstElementChild.cloneNode(true);
 let shopVersion=0;
 async function loadShop(){const ver=++shopVersion;$('p-shop-items').replaceChildren(launch.cloneNode(true));$('p-shop-admin').hidden=true;try{const {data:{session}}=await db.auth.getSession();if(!session?.user||ver!==shopVersion)return;const staff=await db.rpc('tyc_has_staff_scope',{p_scope:'shop'});if(staff.error||staff.data!==true||ver!==shopVersion)return;$('p-shop-admin').hidden=false;const {data,error}=await db.from('tyc_apparel_products').select('id,title,category,image_paths').eq('is_published',true).order('created_at',{ascending:false}).limit(4);if(error||ver!==shopVersion||!data?.length)return;const items=[];for(const p of data){const path=(p.image_paths||[]).find(s=>typeof s==='string'&&/^products\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp|avif)$/i.test(s));if(!path)continue;const a=E('a','p-shop-product');a.href='shop.html';const im=E('img');im.loading='lazy';im.decoding='async';im.src=db.storage.from('tyc-apparel').getPublicUrl(path).data.publicUrl;im.alt='';a.append(im,E('strong','',S(p.title,'TYC Apparel')),E('small','','Preview · Coming 2028'));items.push(a)}if(items.length)$('p-shop-items').replaceChildren(...items)}catch{}}
 const clubBucket=db.storage.from('tyc-club-media');
 const clubMediaPath=/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp|avif|gif|mp4|webm)$/i;
 const clubImagePath=/\.(jpg|jpeg|png|webp|avif|gif)$/i;
 const clubDiscussionCategories=['Ask a PTA','Opinions','Work','Learning','Tips','Career & Education','Useful Resources'];
 const clubIsDiscussion=p=>['Discussion','Poll'].includes(p.kind)||(!['Challenge','Workout'].includes(p.kind)&&clubDiscussionCategories.includes(p.category));
 const clubIsFeed=p=>!['Challenge','Workout'].includes(p.kind)&&!clubIsDiscussion(p);
 const clubTopic=p=>({'Career & Education':'Work','Useful Resources':'Tips','Life in USA':'General'})[p.category]||p.category;
 const clubMediaURL=path=>clubBucket.getPublicUrl(path).data.publicUrl;
 const clubPresetKeys=['workout','walking','running','stretching','hydration','sleep','healthy-eating','meditation'];
 const clubStockCovers={'workout':8401194,'running':5037392,'marathon':33995260,'strength-training':13088864,'walking':9986766,'cycling':5644629,'swimming':2062708,'hiking':27776930,'stretching':4854279,'pilates':8769176,'healthy-eating':38706556,'meal-prep':30635720,'nutrition':4220141,'hydration':3124674,'sleep':7505065,'meditation':5201527,'stress-relief':2908175,'journaling':9032498,'mindfulness':32097003,'self-care':32628968};
 function clubChallengeCover(p){const key=p.challenge_cover||p.challenge_activity||'';if(clubPresetKeys.some(k=>'preset-'+k===key))return 'challenge-covers/'+key+'.webp';if(key==='workout')return 'challenge-workout.webp?v=2';const n=clubStockCovers[key];return n?'https://images.pexels.com/photos/'+n+'/pexels-photo-'+n+'.jpeg?auto=compress&cs=tinysrgb&w=400':''}
 function clubTextPreview(thumb,p){thumb.replaceChildren(E('span','p-club-preview-text',S(p.body,S(p.title,'Club post')).slice(0,120)))}
 function clubCard(p,type,count,profile){
  const a=E('a','p-club-preview-card');a.dataset.homePostId=String(p.id);a.href='the-club.html#'+(type==='challenges'?'challenges':'feed')+'/post/'+encodeURIComponent(p.id);
  const thumb=E('div','p-club-preview-thumb'),paths=Array.isArray(p.media)?p.media.filter(x=>typeof x==='string'&&clubMediaPath.test(x)):[];
  const path=type==='challenges'?paths.find(x=>clubImagePath.test(x)):paths[0];
  const src=path?clubMediaURL(path):type==='challenges'?clubChallengeCover(p):'';
  if(src){const video=path&&/\.(mp4|webm)$/i.test(path),m=E(video?'video':'img');m.src=src;if(video){m.muted=true;m.playsInline=true;m.preload='metadata';m.setAttribute('aria-hidden','true')}else{m.alt='';m.loading='lazy';m.decoding='async';const f=path&&p.media_framing?.[path];if(f&&typeof f==='object'){m.style.objectFit=f.mode==='fit'?'contain':'cover';if(f.mode!=='fit'&&Number.isFinite(f.x)&&Number.isFinite(f.y)){m.style.objectPosition=(Math.max(0,Math.min(1,f.x))*100)+'% '+(Math.max(0,Math.min(1,f.y))*100)+'%'}}}m.onerror=()=>{if(type==='challenges'&&path&&clubChallengeCover(p)&&m.getAttribute('src')!==clubChallengeCover(p)){m.src=clubChallengeCover(p)}else clubTextPreview(thumb,p)};thumb.append(m);if(video)thumb.append(E('span','p-club-preview-badge','▶ Video'))}else clubTextPreview(thumb,p);
  if(type==='challenges'&&p.is_official_challenge)thumb.append(E('span','p-club-preview-badge','★ Official'));
  const copy=E('div','p-club-preview-copy');copy.append(E('strong','',S(p.title,'Club post')));
  const meta=E('div','p-club-preview-meta');if(type==='featured'){const author=E('span','p-club-preview-author'),avatar=E('img','p-club-preview-avatar');avatar.alt='';avatar.loading='lazy';avatar.decoding='async';avatar.src=typeof profile?.avatar==='string'&&clubMediaPath.test(profile.avatar)&&clubImagePath.test(profile.avatar)?clubMediaURL(profile.avatar):'club-green-sprout.svg';avatar.onerror=()=>{avatar.onerror=null;avatar.src='club-green-sprout.svg'};const name=E('span','p-club-preview-name',S(profile?.nickname,'Club member'));name.title=name.textContent;author.append(avatar,name);meta.append(author)}else meta.append(E('span','',(Number(p.challenge_days)||30)+' days'));if(Number.isFinite(count)){const heart=E('span','p-club-preview-likes','♡ '+count);heart.setAttribute('aria-label',count+' likes');meta.append(heart)}copy.append(meta);a.append(thumb,copy);return a
 }
 function enableClubRailDrag(track,navigate){
  let press=null,suppress=false,timer=0;
  const overflow=()=>track.scrollWidth>track.clientWidth+2;
  const updateCursor=()=>track.classList.toggle('can-drag',overflow());
  track.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='mouse'||e.button!==0||!overflow())return;
   clearTimeout(timer);suppress=false;press={id:e.pointerId,x:e.clientX,y:e.clientY,left:track.scrollLeft,drag:false};
  });
  window.addEventListener('pointermove',e=>{
   if(!press||e.pointerId!==press.id)return;
   if(!(e.buttons&1)){finish(e);return}
   const dx=e.clientX-press.x,dy=e.clientY-press.y;
   if(!press.drag){if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;press.drag=true;track.classList.add('is-grabbing');try{track.setPointerCapture(e.pointerId)}catch{}}
   e.preventDefault();track.scrollLeft=press.left-dx;
  },{passive:false});
  function finish(e){
   if(!press||(e.pointerId!=null&&e.pointerId!==press.id))return;
   const p=press;press=null;
   if(p.drag){suppress=true;clearTimeout(timer);timer=setTimeout(()=>{suppress=false},350)}
   track.classList.remove('is-grabbing');
   if(track.hasPointerCapture(p.id))track.releasePointerCapture(p.id);
  }
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);window.addEventListener('blur',finish);track.addEventListener('lostpointercapture',finish);
  track.addEventListener('dragstart',e=>e.preventDefault());
  track.addEventListener('click',e=>{if(suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppress=false}},true);
  track.addEventListener('keydown',e=>{if(e.target!==track||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();navigate(e.key==='ArrowLeft'?-1:1)});
  return updateCursor;
 }
 // Scroll a repeated strip, keeping the original cards in the center.
 // All jumps are between pixel-identical copies; no reverse animation or edge.
 function clubRailControls(id){
  const track=$('p-club-'+id+'-track');if(!track)return null;
  const wrap=track.closest('.p-club-rail-wrap'),head=wrap.parentElement.querySelector('.p-club-preview-head');
  const buttons=[...document.querySelectorAll('[data-home-rail="'+id+'"]')];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pause=E('button','p-club-rail-pause');pause.type='button';pause.hidden=true;
  // The heading itself can now contain a link; only insert before a direct child.
  head.insertBefore(pause,head.querySelector(':scope > a') || null);
  let rows=[],span=0,step=0,hover=false,visible=true,manualPause=false,press=null,restUntil=0,frame=0,lastTime=0,carry=0,tween=null,lastWrite=null;
  function paintPause(){const stopped=manualPause||motion.matches;pause.textContent=stopped?'▷':'Ⅱ';pause.title=stopped?'Resume automatic scrolling':'Pause automatic scrolling';pause.setAttribute('aria-label',pause.title);pause.setAttribute('aria-pressed',String(stopped));pause.disabled=motion.matches;}
  paintPause();
  function write(x){track.scrollLeft=x;lastWrite=track.scrollLeft;}
  const loopPosition=(x,width)=>2*width+((x%width)+width)%width;
  function normalize(){if(span&&(track.scrollLeft<span||track.scrollLeft>=3*span)){write(loopPosition(track.scrollLeft,span));}}
  function focusPaused(){return !!wrap.querySelector(':focus-visible')||pause.matches(':focus-visible');}
  function autoAllowed(now){return span&&!manualPause&&!motion.matches&&!hover&&!press&&!focusPaused()&&!document.hidden&&visible&&now>=restUntil&&!track.classList.contains('is-grabbing');}
  function tick(now){
   frame=0;
   if(!span){lastTime=0;return;}
   if(document.hidden||!visible){lastTime=0;return;}
   const dt=lastTime?Math.min(50,now-lastTime):0;lastTime=now;
   if(tween){
    // Automatic transitions freeze on hover/touch/pause; manual arrows still work.
    if(!tween.auto||autoAllowed(now)){
     if(tween.auto){tween.elapsed+=dt;carry+=dt;}
     const p=Math.min(1,tween.auto?tween.elapsed/tween.duration:(now-tween.start)/tween.duration),ease=1-Math.pow(1-p,3);
     write(tween.from+(tween.to-tween.from)*ease);
     if(p>=1){const automatic=tween.auto;tween=null;normalize();if(!automatic)carry=0;}
    }
   }else if(autoAllowed(now)){
    normalize();
    // Start one card transition every 5000 ms of unpaused viewing.
    carry+=dt;
    if(carry>=5000){
     carry-=5000;
     const x=track.scrollLeft, target=(Math.floor((x+1)/step)+1)*step;
     tween={from:x,to:target,start:now,duration:450,elapsed:0,auto:true};
    }
   }else if(!press&&now>=restUntil&&!track.classList.contains('is-grabbing')&&!focusPaused())normalize();
   requestTick();
  }
  function requestTick(){if(!frame&&span&&visible&&!document.hidden)frame=requestAnimationFrame(tick);}
  function navigate(dir){
   if(!span||!step)return;
   restUntil=performance.now()+1100;carry=0;
   let x=track.scrollLeft;
   // Accumulate rapid clicks while keeping the destination within the strip.
   let base=tween?tween.to:x;tween=null;
   if(x<span||x>=3*span){const nx=loopPosition(x,span);base+=nx-x;write(nx);x=track.scrollLeft;}
   const aligned=dir>0?Math.floor((base+1)/step)+1:Math.ceil((base-1)/step)-1;
   const target=Math.max(step,Math.min(track.scrollWidth-track.clientWidth-step,aligned*step));
   if(motion.matches){write(target);normalize();return;}
   tween={from:x,to:target,start:performance.now(),duration:320};
   requestTick();
  }
  const updateCursor=enableClubRailDrag(track,navigate);
  function size(reset=false){
   if(rows.length<2){span=step=0;track.classList.remove('is-looping');buttons.forEach(b=>b.disabled=true);pause.hidden=true;updateCursor();return;}
   const first=track.children[0],next=track.children[rows.length];
   if(!first||!next)return;
   const newSpan=next.getBoundingClientRect().left-first.getBoundingClientRect().left;
   if(newSpan<=0)return;
   const oldSpan=span,changed=Math.abs(newSpan-span)>.5;
   if(reset||changed){const fraction=!reset&&oldSpan?((track.scrollLeft%oldSpan)+oldSpan)%oldSpan/oldSpan:0;tween=null;span=newSpan;step=span/rows.length;carry=0;write(2*span+fraction*span);}
   else{span=newSpan;step=span/rows.length;}
   buttons.forEach(b=>b.disabled=false);pause.hidden=false;updateCursor();requestTick();
  }
  function clone(row){
   const copy=row.cloneNode(true);copy.dataset.railClone='true';copy.setAttribute('aria-hidden','true');copy.tabIndex=-1;
   copy.querySelectorAll('a,button,input,[tabindex]').forEach(n=>n.tabIndex=-1);
   copy.querySelectorAll('img').forEach(im=>im.addEventListener('error',()=>{if(im.getAttribute('src')!==fallback)im.src=fallback;},{once:true}));
   return copy;
  }
  function set(next,empty){
   rows=next;span=step=0;tween=null;carry=0;lastTime=0;lastWrite=null;press=null;restUntil=0;
   track.classList.toggle('is-looping',rows.length>1);
   if(rows.length>1){const strip=[];for(let i=0;i<5;i++)strip.push(...(i===2?rows:rows.map(clone)));track.replaceChildren(...strip);}
   else track.replaceChildren(...(rows.length?rows:[E('p','p-status',empty)]));
   size(true);requestAnimationFrame(()=>size());
  }
  buttons.forEach(b=>b.onclick=()=>navigate(Number(b.dataset.dir)));
  pause.onclick=()=>{manualPause=!manualPause;paintPause();lastTime=0;requestTick();};
  wrap.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;carry=0;}});
  wrap.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;lastTime=0;requestTick();}});
  track.addEventListener('pointerdown',e=>{if(!span)return;press=e.pointerId;tween=null;carry=0;restUntil=performance.now()+1200;});
  function release(e){if(press===null||(e.pointerId!=null&&e.pointerId!==press))return;press=null;restUntil=performance.now()+1200;requestTick();}
  window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);window.addEventListener('blur',()=>{release({});hover=false;});
  track.addEventListener('wheel',()=>{tween=null;restUntil=performance.now()+1200;requestTick();},{passive:true});
  track.addEventListener('scroll',()=>{
   // Native swipes/drag/momentum must not fight the automatic scroll.
   if(lastWrite===null||Math.abs(track.scrollLeft-lastWrite)>1){lastWrite=null;restUntil=performance.now()+900;carry=0;}
   requestTick();
  },{passive:true});
  track.addEventListener('focusin',()=>{tween=null;carry=0;});
  track.addEventListener('focusout',()=>{restUntil=performance.now()+350;requestTick();});
  if(window.ResizeObserver)new ResizeObserver(()=>size()).observe(track);else window.addEventListener('resize',()=>size());
  if(window.IntersectionObserver)new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting!==false;lastTime=0;requestTick();}).observe(wrap);
  document.addEventListener('visibilitychange',()=>{lastTime=0;requestTick();});
  const motionChanged=()=>{tween=null;paintPause();lastTime=0;requestTick();};if(motion.addEventListener)motion.addEventListener('change',motionChanged);else motion.addListener(motionChanged);
  return {set};
 }
 // A carousel-control failure must never prevent the other homepage data requests.
 function initClubRail(id){try{return clubRailControls(id)}catch(error){console.warn('Homepage carousel controls unavailable:',id,error);const track=$('p-club-'+id+'-track');return {set(rows,empty){track?.replaceChildren(...(rows.length?rows:[E('p','p-status',empty)]))}}}}
 const clubRailUpdates={featured:initClubRail('featured'),challenges:initClubRail('challenges')};
 function clubRail(id,rows,empty){clubRailUpdates[id]?.set(rows,empty)}
 let featuredVersion=0;
 async function loadClubFeatured(){
  const version=++featuredVersion,rows=[],seen=new Set();let failed=false;
  try{const {data,error}=await db.rpc('club_daily_featured_for_site',{p_site:siteLocale});if(error)throw error;for(const r of data||[]){if(!r.post?.id||(r.post.site_language||'en')!==siteLocale||!clubIsFeed(r.post)||seen.has(r.post.id))continue;seen.add(r.post.id);rows.push({post:r.post,count:Number(r.daily_likes)||0});if(rows.length===6)break}}catch{failed=true}
  if(rows.length<6){try{
   const {data,error}=await db.from('club_posts').select('id,author_id,title,body,kind,category,media,media_framing,created_at').eq('site_language',siteLocale).in('kind',['Photo','Video','Journal']).not('category','in','("Ask a PTA","Opinions","Work","Learning","Tips","Career & Education","Useful Resources")').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(12);
   if(error)throw error;
   for(const p of data||[]){if(!clubIsFeed(p)||seen.has(p.id))continue;seen.add(p.id);rows.push({post:p,count:NaN});if(rows.length===6)break}
   failed=false;
  }catch{failed=true}}
  if(version!==featuredVersion)return;
  // Render the cards immediately; profile and like metadata must not block titles.
  clubRail('featured',rows.map(r=>clubCard(r.post,'featured',r.count)),failed?'Featured posts are temporarily unavailable.':'No Feed posts yet.');
  if(!rows.length)return;
  const authors=new Map(),authorIds=[...new Set(rows.map(r=>r.post.author_id).filter(Boolean))];
  const cards=()=>[...($('p-club-featured-track')?.querySelectorAll('[data-home-post-id]')||[])];
  await Promise.allSettled([
   (async()=>{if(!authorIds.length)return;const {data,error}=await db.from('club_profiles').select('user_id,nickname,avatar').in('user_id',authorIds);if(error||version!==featuredVersion)return;
    for(const profile of data||[])authors.set(profile.user_id,profile);
    const byId=new Map(rows.map(r=>[String(r.post.id),authors.get(r.post.author_id)]));
    for(const card of cards()){const profile=byId.get(card.dataset.homePostId);if(!profile)continue;const name=card.querySelector('.p-club-preview-name'),avatar=card.querySelector('.p-club-preview-avatar');if(name){name.textContent=S(profile.nickname,'Club member');name.title=name.textContent}if(avatar&&typeof profile.avatar==='string'&&clubMediaPath.test(profile.avatar)&&clubImagePath.test(profile.avatar))avatar.src=clubMediaURL(profile.avatar)}
   })(),
   (async()=>{const ids=rows.map(r=>r.post.id),counts=new Map();for(let offset=0;;offset+=500){const {data,error}=await db.from('club_likes').select('post_id').in('post_id',ids).order('post_id',{ascending:true}).order('user_id',{ascending:true}).range(offset,offset+499);if(error||version!==featuredVersion)return;for(const row of data||[])counts.set(String(row.post_id),(counts.get(String(row.post_id))||0)+1);if(!data||data.length<500)break}
    for(const card of cards()){const count=counts.get(card.dataset.homePostId)||0,meta=card.querySelector('.p-club-preview-meta');if(!meta)continue;let heart=meta.querySelector('.p-club-preview-likes');if(!heart){heart=E('span','p-club-preview-likes');meta.append(heart)}heart.textContent='♡ '+count;heart.setAttribute('aria-label',count+' likes')}
   })()
  ]);
 }
 async function loadClubChallenges(){try{
  const now=Date.now(),cutoff=new Date(now-365*86400000).toISOString(),posts=[];
  for(let offset=0;;offset+=500){const {data,error}=await db.from('club_posts').select('id,title,body,kind,category,media,media_framing,challenge_days,challenge_activity,challenge_cover,created_at,is_official_challenge').eq('site_language',siteLocale).eq('kind','Challenge').gte('created_at',cutoff).order('created_at',{ascending:false}).order('id',{ascending:true}).range(offset,offset+499);if(error)throw error;posts.push(...(data||[]));if(!data||data.length<500)break}
  const active=posts.filter(p=>Date.parse(p.created_at)+(Number(p.challenge_days)||30)*86400000>now),counts=new Map();let ranked=true;
  for(let i=0;i<active.length&&ranked;i+=50){const ids=active.slice(i,i+50).map(p=>p.id);for(let offset=0;;offset+=500){const {data,error}=await db.from('club_likes').select('post_id').in('post_id',ids).order('post_id',{ascending:true}).order('user_id',{ascending:true}).range(offset,offset+499);if(error){ranked=false;break}for(const row of data||[])counts.set(row.post_id,(counts.get(row.post_id)||0)+1);if(!data||data.length<500)break}}
  active.sort((a,b)=>(ranked?(counts.get(b.id)||0)-(counts.get(a.id)||0):0)||Date.parse(b.created_at)-Date.parse(a.created_at)||String(b.id).localeCompare(String(a.id)));
  clubRail('challenges',active.slice(0,6).map(p=>clubCard(p,'challenges',ranked?counts.get(p.id)||0:NaN)),'No active challenges yet.');
 }catch{clubRail('challenges',[],'Challenges are temporarily unavailable.')}}
 async function loadClubDiscussions(){const target=$('p-club-discussions-list');try{const {data,error}=await db.from('club_posts').select('id,title,category,kind,created_at').eq('site_language',siteLocale).or('kind.in.(Discussion,Poll),and(kind.not.in.(Challenge,Workout),category.in.("Ask a PTA","Opinions","Work","Learning","Tips","Career & Education","Useful Resources"))').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(4);if(error)throw error;const rows=(data||[]).filter(clubIsDiscussion).map(p=>line('chat',S(p.title,'Discussion'),[S(clubTopic(p)),fmt(p.created_at)].filter(Boolean).join(' · '),'the-club.html#discussions/'+encodeURIComponent(p.id)));target.replaceChildren(...(rows.length?rows:[E('p','p-status','No discussions yet.')]))}catch{target.replaceChildren(E('p','p-status','Discussions are temporarily unavailable.'))}}
 async function loadClubPreviews(){await Promise.allSettled([loadClubFeatured(),loadClubChallenges(),loadClubDiscussions()])}
 let memberVersion=0;
 function setMember(label,description,action,href){const badge=$('p-member-label');badge.textContent=label;badge.classList.toggle('tyc-credential-status',label==='PTA'||label==='SPTA');badge.classList.toggle('is-spta',label==='SPTA');if(label==='PTA'||label==='SPTA')badge.setAttribute('aria-label','Verified '+label);else badge.removeAttribute('aria-label');$('p-member-note').textContent=description;const a=$('p-member-action');a.href=href;a.replaceChildren(document.createTextNode(action+' '),arrow())}
 async function membership(){
  const v=++memberVersion,box=document.querySelector('.p-community .p-membership');
  setMember('VERIFIED MEMBERS','Full discussions and resources for approved PTA and SPTA members.','Explore membership','community.html');
  try{
   const {data:{session},error}=await db.auth.getSession();
   if(v!==memberVersion)return;
   if(error||!session?.user){if(box)box.hidden=false;return}
   const uid=session.user.id;
   const [m,staff]=await Promise.all([db.from('pta_members').select('membership_status,member_type').eq('user_id',uid).maybeSingle(),db.rpc('tyc_has_staff_scope',{p_scope:'community'})]);
   if(v!==memberVersion)return;
   if(!staff.error&&staff.data===true){if(box)box.hidden=true;return}
   if(box)box.hidden=false;
   if(m.error)return;
   const member=m.data;
   if(member?.membership_status==='approved'){setMember(member.member_type==='SPTA'?'SPTA':'PTA','Your membership is active in both communities.','My membership','profile.html')}
   else if(member?.membership_status==='pending'){setMember('VERIFICATION PENDING','Your application is awaiting administrator review.','Check status','profile.html')}
   else{setMember('BECOME A VERIFIED MEMBER','Apply as a licensed PTA or PTA student. One membership, two communities.','Get verified','community-en.html#verifyArea')}
  }catch{if(v===memberVersion&&box)box.hidden=false}
 }
 Promise.allSettled([siteLocale==='ko'?loadBlog().catch(()=>note('p-blog-items','Live posts unavailable. View the blog.')):Promise.resolve(),loadCommunity().catch(()=>note('p-community-items','Live previews unavailable. Open the community.')),loadMovement(),loadNews().catch(()=>{$('p-news-items')?.replaceChildren(E('p','p-status','Live news unavailable. Open PTA NEWS to retry.'))}),refreshStats(),loadJobs(),loadShop(),loadClubPreviews(),membership()]);let lastHomeUser=null;db.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id||null;if(event==='INITIAL_SESSION'){lastHomeUser=next;return}if(next===lastHomeUser&&event!=='USER_UPDATED')return;lastHomeUser=next;setTimeout(()=>{void membership();void loadShop();void loadClubPreviews();void loadCommunity();void loadMovement()},0);});setInterval(()=>{if(!document.hidden)void refreshStats()},120000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshStats();});
}else{for(const id of ['featured-track','challenges-track','discussions-list'])$('p-club-'+id)?.replaceChildren(E('p','p-status','Live content unavailable. Open THE CLUB.'));note('p-blog-items','Live content is unavailable. Open the blog to explore.');$('p-jobs-items')?.replaceChildren(E('p','p-status','Live openings unavailable. View JOBS.'));}
 // Give the header sprout the same live dialogue without recording another visit.
 // The visitor constellation is now in the HOME header.
 const brand=document.querySelector('.p-brand'),header=document.querySelector('.p-header-inner');
 if(brand&&header){const bubble=E('div','tyc-sprout-dialogue');bubble.setAttribute('aria-hidden','true');const star=E('span','tyc-sprout-dialogue-star','✦'),line=E('span','tyc-sprout-dialogue-line');bubble.append(star,line);header.append(bubble);let hover=false,focus=false,active=false,version=0;const sleep=ms=>new Promise(r=>setTimeout(r,ms));const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const current=v=>active&&version===v;async function write(s,v){if(!current(v))return;line.textContent='';if(reduced){line.textContent=s;return}for(const c of Array.from(s)){if(!current(v))return;line.textContent+=c;await sleep(c===' '?40:63)}}async function talk(v){await write('Let’s see how many stars are shining today…',v);await sleep(1100);let host=document.querySelector('.p-header .tyc-visitor-constellation[data-star-count]');for(let i=0;!host&&i<15&&current(v);i++){await sleep(250);host=document.querySelector('.p-header .tyc-visitor-constellation[data-star-count]')}const raw=host?.getAttribute('data-star-count'),n=raw==null||raw===''?null:Number(raw),count=Number.isSafeInteger(n)&&n>=0?n:null;await write(count===null?'Still counting the stars…':count===0?'No stars yet. Check back soon!':count===1?'One star and counting!':count.toLocaleString('en-US')+' stars and counting!',v)}function sync(){const next=hover||focus;if(next===active)return;active=next;version++;bubble.classList.toggle('is-visible',next);if(next)void talk(version);else line.textContent=''}brand.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;sync()}});brand.addEventListener('pointerleave',()=>{hover=false;sync()});brand.addEventListener('focus',()=>{focus=true;sync()});brand.addEventListener('blur',()=>{focus=false;sync()});window.addEventListener('pagehide',()=>{hover=focus=false;sync()})}
})();