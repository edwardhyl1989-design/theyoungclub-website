## Original homepage ENG/KOR switcher (archived before audience split)

Original markup:
```html
<div class="p-community-language-tabs" role="tablist" aria-label="Community language" data-language="en"><span class="p-community-wave-indicator" aria-hidden="true"><svg viewBox="0 0 200 40" preserveAspectRatio="none" focusable="false"><defs>
<clipPath id="p-community-liquid-boundary"><rect width="200" height="40" rx="13" ry="20"/></clipPath>
<clipPath id="p-community-glass-rest-clip"><path d="M13 0H85.5A13 20 0 0 1 85.5 40H13A13 20 0 0 1 13 0Z"/></clipPath>
<clipPath id="p-community-flag-canvas"><rect width="98.5" height="40"/></clipPath>
<linearGradient id="p-community-flag-pearl" x1="0%" y1="0%" x2="25%" y2="100%"><stop stop-color="#fffefa"/><stop offset=".48" stop-color="#f0ece8"/><stop offset="1" stop-color="#fff8eb"/></linearGradient>
<linearGradient id="p-community-flag-gloss" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#fff" stop-opacity=".86"/><stop offset=".14" stop-color="#fff" stop-opacity=".32"/><stop offset=".37" stop-color="#fff" stop-opacity="0"/><stop offset=".70" stop-color="#273d6a" stop-opacity=".07"/><stop offset=".9" stop-color="#fff5de" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".82"/></linearGradient>
<radialGradient id="p-community-flag-letter-shade" cx="50%" cy="50%" r="58%"><stop stop-color="#182236" stop-opacity=".15"/><stop offset=".66" stop-color="#182236" stop-opacity=".05"/><stop offset="1" stop-color="#182236" stop-opacity="0"/></radialGradient>
<linearGradient id="p-community-flag-rim" x1="0%" y1="0%" x2="8%" y2="100%"><stop stop-color="#fff"/><stop offset=".28" stop-color="#e8e4e7"/><stop offset=".55" stop-color="#969eae"/><stop offset="1" stop-color="#fff4d6"/></linearGradient>
<linearGradient id="p-community-flow-en" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#405e91"/><stop offset=".32" stop-color="#8195b9"/><stop offset=".62" stop-color="#f3e6df"/><stop offset="1" stop-color="#b74759"/></linearGradient>
<linearGradient id="p-community-flow-ko" x1="0%" y1="0%" x2="80%" y2="100%"><stop stop-color="#e7e6e4"/><stop offset=".34" stop-color="#d56870"/><stop offset=".58" stop-color="#a52c43"/><stop offset=".79" stop-color="#32679b"/><stop offset="1" stop-color="#8eb4d8"/></linearGradient>
<radialGradient id="p-community-bloom-a"><stop stop-color="#fff1da" stop-opacity=".85"/><stop offset="1" stop-color="#fff1da" stop-opacity="0"/></radialGradient>
<radialGradient id="p-community-bloom-b"><stop stop-color="#d9868f" stop-opacity=".68"/><stop offset="1" stop-color="#d9868f" stop-opacity="0"/></radialGradient>
<radialGradient id="p-community-bloom-c"><stop stop-color="#3b639e" stop-opacity=".75"/><stop offset="1" stop-color="#3b639e" stop-opacity="0"/></radialGradient>
<linearGradient id="p-community-flag-navy-silk" x1="0" y1="0" x2="1" y2=".8"><stop stop-color="#364d7a"/><stop offset=".42" stop-color="#7486ad"/><stop offset="1" stop-color="#b0b9d0" stop-opacity=".15"/></linearGradient>
<linearGradient id="p-community-flag-red-silk" x1="0%" y1="85%" x2="100%" y2="10%"><stop stop-color="#b63e4a"/><stop offset=".45" stop-color="#d3787c"/><stop offset="1" stop-color="#efd1c5" stop-opacity=".42"/></linearGradient>
<linearGradient id="p-community-taeguk-red" x1="0%" y1="0%" x2="40%" y2="100%"><stop stop-color="#f3b3a8"/><stop offset=".34" stop-color="#d65b60"/><stop offset=".72" stop-color="#a72b43"/><stop offset="1" stop-color="#c14b5c"/></linearGradient>
<linearGradient id="p-community-taeguk-blue" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#8da4c6"/><stop offset=".40" stop-color="#2e5a94"/><stop offset=".68" stop-color="#244d87"/><stop offset="1" stop-color="#98b5d0"/></linearGradient>
<radialGradient id="p-community-pearl-light" cx="72%" cy="2%" r="90%"><stop stop-color="#fffefa" stop-opacity=".94"/><stop offset=".47" stop-color="#fff7ee" stop-opacity=".40"/><stop offset="1" stop-color="#fff7ee" stop-opacity="0"/></radialGradient>
<radialGradient id="p-community-taeguk-edge" cx="100%" cy="74%" r="45%"><stop stop-color="#fffefa" stop-opacity=".93"/><stop offset="1" stop-color="#fffefa" stop-opacity="0"/></radialGradient>
<filter id="p-community-silk-softness" x="-12%" y="-25%" width="124%" height="150%"><feGaussianBlur stdDeviation=".48 .60"/></filter>
<g id="p-community-flag-en"><image width="98.5" height="40" preserveAspectRatio="none" href="data:image/webp;base64,UklGRjoEAABXRUJQVlA4IC4EAABQGwCdASrcAC8APnk0lUakoyIhMBYZ6JAPCWNqw1YH0B0ree/B/B4M0ivmPbf+9tYsPYTl38piM130YyETdX8/g3ykEw+iXXsC8UQ1Qq4aOSPiWCU4udz+KT40yO0/yKzCMx+GaoYI4K/gPJ7W7GvwbHrSLxTklbSK03yQ5Q+vijzIroLjQeBHfThLcUfcWCCxtoLw/uemU5ku9Wjf/yF+Z/6p4VEqXVKVI+yqZptgJE/28qH1LNX7giHV+Vc2loSzh5wcmELEruQ9ztnSSBwVjcbELOgNVt580eeSsXXaJGO/QAD++AOWyNwDZEd+1cYLIriD9DD5zdlVcsgKxsabAKAarngZ+E2vQVLtsA9bOMu/8WL3XGY+BKki8sArzlkkwdL4x+t8HiSC/GPXMaf3O5z7EDgvS7w7Mxt9Zs4ZpbdIfVFjpiYVOcL9uN5VQZ8cR9eJjwuH+Gzbq2Zl5kLKowW39yhE8VWKrGPGVerkdkDR8i7v+Fx6NU+EJ3nNHNYB18us10bDhx89qGbA1Wsc4dIwD8/7NYlCxXVWh6b8fKXRm8lVtWrR71GEcB1+wnNTky4b4lX2gCb0zJIHQJeVdZw0m5OXWMwQO7REkHoYMzJv6d+oQqkSBm+1di9DAO3xWR3Z5yP+t6tWokSwIqT1nFBbV7n5EqPkTYjMz8bVw42DgR1fPlc0ThXHnANOEu5KxNmukFP8Z347gHGKpFRLKLZA24rTUfD68mTHJZ6gPwTsTw1UEgKwQUe9FwO+c673OGoOpNBlxoPryiOrBh9hvz68XZirAG9vciqy1fJ80fM4tGYfWy2wuVjUW6QmrtCR41kiAJJa9wXNrDs9TMUYjPKW/iLUw9gyxQ5nBlI8BCi6GCFrHjTZ8HYHVMONd8LEu+iW9REqUvt1HPglljGaNnokAsQZr7Kzk7D0/irVhcaQ90pScS8uu7QonipBDliAloVh4mQjpDPzDBPpXtHRM32GYPE/lfxG3PJkBTOGoQ/VrI2euY0kiDRp/srGme228iy1dyLYz1gDvyspAiPP62EsXoA86Vs/ZW3FaVALGWyxUhbB/5wSsylHC9S1BMTEMuDSQWD/xZ1WCgnI7P9yIXtN5nJIrnzziTWS1PBnzvVs+hr4eBgt0FFBrzCac+9BdO93RJ58S/G4JSZTLJWnlbEfQILJg0338Tjqoh5hcrYg5yxZHDQ+1GlHDH5x1wq/8T0V76OmpDuKJOO+08OcXZMW0+Ep9TULxmhAmccDyw45eTD6MXZHjq2duX1B/HZ9wBWeAK0Xlxfud6FHt+b8e+JcsHXtneMTK9YucZ/KxQxbuX02PekkP6Lu6xWMlLmZViQXzR3Yp0fQNrhjqjkYg5UwndCggQGPYSsDLQ5G5K/K1UtFzIIx5QKXno4ZvOTBEk0KjIfDwNg2pwAAAA=="/></g>
<g id="p-community-flag-ko"><image width="98.5" height="40" preserveAspectRatio="none" href="data:image/webp;base64,UklGRsoFAABXRUJQVlA4IL4FAAAwIwCdASrcAC8APnk0lkikoqIhIxgOSJAPCUAY3YvyBDRvU0kF3e5/+oHuq/PG+l8bL1//PdvovGIJa9ywnGKghqnktyoi5RdFmJoz+QwY8lqvd6Me7iA4SxZE2VrN+g7+wViVTY5D6JdAKSFmZjiNpSTGAIDhAgXlYAerHDJ+1YAEqhhD6s/cGnRdFTRZyrnNJCm2zZRPXGyoyX7/LN6fun2skbNMelUZe6kb2KXl7EmXVM9jA+8MycF22t199cIIbxWhzCwlVVFNmbIGa3UJN538KNM5UlUUz6o65FdnZb1B0A2jmLdQvMnTVszQjUZqlDvt8F/Kxkap/a74PQlYq8UF/kqa05gFoH1f7MoKF6p4r+wZqC7QXBv59zFIQ1S2AAD++mgsU5cdIANC8U6HBsAL2Y6j0zcHQG3IJI+TrmX6gglF14Vsrn4ds/G1zoLuINp/I0XC2W8W/B2bV3SnqqXdpYyQyHfDddBtnJGWuGM+OiH3h4TfGPyIVRnLv/is88RByX+Lf1hPPupgf15jja2eLYyvkZMi6zrZSKf5w+TCszzCz+/MkUGF3u0V07R/6F6ZogDIEfUtESoqq3/yq5p+9gOLnjmEIXUwTp1BFRzzZMG916YrWeS8k37RH2qduib9aBpgJKkZT1kcUxTTNbunS19jqTyPGhT5mspZBDc+UfMO6aioee7LQUwNxGfPPu6FbQWxwigcs5Rnjghb03lje5Y+eGjuwvwTv9d4oXc5yfas0z/g/jRmfalU3NJhtLmev7YG3retNEmQUQ3Hg3IqSfZ8U2wfLI2fBB6CeFpllRWA8VC4odgBjw4kpznx9I0h1900ia235IYv0P3UL7f6g+F1Ge8OTeVoHGIDq7LhPDr0F8rD445b5Vi8U3XAPwiVQLYYZkLW9acle6Qr2h8n+YMjfHU/yA5ZVDH4MZNp7UkTFME4KPvKh3Nx1ymP/Fl9RaWO9OFqueqP91+lKGWWBFGbjdMEbbBMxmyGsVGR2OSL694l8Jv/4JhDoXbNiddaAeiCtNhYswHFRtKkbyoldfI59nrhhlmW3pM8s02v4YyFxOTY024ca+2HGE2NBAG4L5wr6Ym4SnUWse46rl6dpgy9UM5fDt4EHlwVqbggGo39JzqH0GWPVhGPLm0sYMqemea+yPvq2sYpSF07WB7J1c6DREMTr3qaFH4831E8Q/QM2cmbMh6NHAwNs+CUP0CvuXiiT3RSYSHqg7RBlHGWDDvj9q5xTfDFuFHtLgf/CSz8svGC02kQPsiAvN7t9Qub9SJVQJN8RF7NLu+EChEuSCPzSrMbFEmrb3R6YMPop+N4ny/XeR85aH94wiwan+o/DdtBUpiuC7DdazPC3frGNJopjEMp1bst4B/nMnQIUag2X+2DfBhBCy9W0Mf4kiQIANYqujwVIKMoypKEdr1bSv01LQsGLJP501uwf0ZJVrTMQnAyV82gy/xUf+TIIReJUlBeK3cetsCfip6lP2kd3CznBhOCiHwcvmg+2ycBs+HW3bQt5shRsFN2uT7C/hEuoNvSEGCVsg7rvHty/WuLh90zFDb9ISf29dORnWdWyxI6ogpoki3/P74oxrG1H3PVANyDIllE8T9o6025+mZPOfCDTBgELsSQnTRTd/ZtEA1+xKYvbpVhN1jX0hzP1p5ZS+bZ9N1kCuVi6gIjNwQCHLbiENYQtF/D1T58RTx/zey3fvgC9iSO4xceILbby+4XKxXWzZ1PGRvjEWLeGd/c3k+4rxss6NTq63P7qadZNwG14piSJq/NqKydim4i5qqlc59PjkL0wKZROhfqOiZFSrsmU0y0S3s8165fVt4KuKHi5g5dMHHlFPU4duWf61J79JebQgnTbcQgI/5R2/wY4dczUkKirtcZBBjIBrotOfHYbkUMporKwiN4BjZdRyT0FjQbFBWakGNyycON2foxQje3J028anZYAAA="/></g>
<filter id="p-community-liquid-soft-join" x="-12" y="-12" width="224" height="64" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="soft"/><feColorMatrix in="soft" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 12 -5"/></filter>
<mask id="p-community-liquid-mask" x="0" y="0" width="200" height="40" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" style="mask-type:alpha"><g filter="url(#p-community-liquid-soft-join)"><g data-liquid-pool fill="white"><path data-liquid-shape d="M13 0H85.5A13 20 0 0 1 85.5 40H13A13 20 0 0 1 13 0Z"/><ellipse data-liquid-lobe="0" rx="0" ry="0"/><ellipse data-liquid-lobe="1" rx="0" ry="0"/></g></g></mask>
</defs><g clip-path="url(#p-community-liquid-boundary)">

<g data-liquid-rest transform="translate(0 0)"><g clip-path="url(#p-community-glass-rest-clip)"><use data-flag-art href="#p-community-flag-en"/></g></g>
<g data-liquid-color opacity="0" mask="url(#p-community-liquid-mask)"><rect width="200" height="40" fill="url(#p-community-flow-en)"/><rect data-flow-ko opacity="0" width="200" height="40" fill="url(#p-community-flow-ko)"/><ellipse data-liquid-pigment="0" fill="url(#p-community-bloom-a)"/><ellipse data-liquid-pigment="1" fill="url(#p-community-bloom-b)"/><ellipse data-liquid-pigment="2" fill="url(#p-community-bloom-c)"/></g></g></svg></span><button type="button" id="p-community-tab-en" role="tab" aria-selected="true" aria-controls="p-community-panel-en" tabindex="0">ENG</button><button type="button" id="p-community-tab-ko" role="tab" aria-selected="false" aria-controls="p-community-panel-ko" tabindex="-1">KOR</button></div>
```

Original behavior:
```js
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

```

The full original CSS remains in index.html and in the pre-change Git history.
