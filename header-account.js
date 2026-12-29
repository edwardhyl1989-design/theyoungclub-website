/* Site audience routing. This never detects or restricts the language of text. */
(()=>{'use strict';
const page=(location.pathname.split('/').filter(Boolean).pop()||'index.html').replace(/\.html$/,'');
const query=new URLSearchParams(location.search);
let locale=page==='movement-professionals-en'?'en':page==='movement-professionals-ko'||query.get('site')==='ko'||page==='community-ko'||['blog','post','qna'].includes(page)?'ko':'en';
const home=page==='index';
const routes=new Set(['index','the-club','jobs','pta-news','shop','profile','community-explore','discussion','auth','blog','post','qna','about','privacy','terms','product','admin-users','admin-members','admin-content','admin-apparel','admin-analytics','admin-support']);
function pathFor(raw){try{const u=new URL(raw,location.href);if(u.origin!==location.origin)return null;let p=(u.pathname.split('/').filter(Boolean).pop()||'index').replace(/\.html$/,'');if(p==='movement-professionals'||p==='fitness-community'){u.pathname='/movement-professionals-'+locale+'.html';u.searchParams.delete('site');return u;}if(p==='movement-professionals-en'||p==='movement-professionals-ko'){u.searchParams.delete('site');return u;}if(p==='community'){u.pathname=u.pathname.replace(/community(?:\.html)?\/?$/,'community-'+locale+'.html');return u;}if(p==='auth'){const next=u.searchParams.get('next');if(next){const n=pathFor(next);if(n)u.searchParams.set('next',n.pathname.replace(/^\//,'')+n.search+n.hash);} }if(routes.has(p)){if(locale==='ko')u.searchParams.set('site','ko');else u.searchParams.delete('site');return u;}return null;}catch{return null;}}
function paint(){
for(const nav of document.querySelectorAll('header nav.tyc-header-nav,header nav.p-nav,header nav.shop-primary-nav,header nav.club-site-links,header nav[aria-label="Main navigation"],header nav[aria-label="Site navigation"]')){
 let a=[...nav.querySelectorAll('a[href]')].find(el=>/^(?:FITNESS COMMUNITY|MOVEMENT PROFESSIONALS|MOVEMENT COMMUNITY)$/.test(el.textContent.trim())||/(?:fitness-community|movement-professionals)(?:-en|-ko)?(?:\.html)?(?:[?#]|$)/.test(el.getAttribute('href')));
 if(!a){const links=[...nav.querySelectorAll('a[href]')];const pta=links.find(el=>el.textContent.trim().toUpperCase().startsWith('PTA COMMUNITY'));const club=links.find(el=>el.textContent.trim().toUpperCase().startsWith('THE CLUB'));const shop=links.find(el=>el.textContent.trim().toUpperCase().startsWith('SHOP'));if(!pta&&!club&&!shop)continue;a=document.createElement('a');a.textContent='MOVEMENT COMMUNITY';if(pta)pta.after(a);else (club||shop).before(a);}
 if(!Array.from(a.childNodes).some(n=>n.nodeType===3&&n.textContent.trim().toUpperCase()==='MOVEMENT COMMUNITY'))a.textContent='Movement Community';
 const href='/movement-professionals-'+locale+'.html';if(a.getAttribute('href')!==href)a.setAttribute('href',href);
 if(page==='movement-professionals-'+locale)a.setAttribute('aria-current','page');
}
// Approved mixed-case masthead labels; retain badge nodes and event handlers.
const mastheadLabels={'HOME':'Home','PTA BLOG':'PTA Blog','PTA COMMUNITY':'PTA Community','MOVEMENT COMMUNITY':'Movement Community','THE CLUB':'THE CLUB','PTA NEWS':'PTA News','JOBS':'Jobs','SHOP':'Shop'};
for(const a of document.querySelectorAll('header :is(nav.p-nav,nav.club-site-links,nav.shop-primary-nav)>a')){
 for(const n of a.childNodes){if(n.nodeType!==3)continue;const label=mastheadLabels[n.textContent.trim().toUpperCase()];if(label&&n.textContent.trim()!==label)n.textContent=n.textContent.replace(n.textContent.trim(),label);}
}
for(const a of document.querySelectorAll('a[href]:not([data-tyc-site-flag])')){const u=pathFor(a.getAttribute('href'));if(!u)continue;const original=a.getAttribute('href');if(original.startsWith('#'))continue;const next=u.pathname+u.search+u.hash;if(a.getAttribute('href')!==next)a.setAttribute('href',next);
if(locale==='en'&&/(?:^|\/)blog\.html$/.test(u.pathname)&&a.closest('header,nav,[data-account-menu]'))a.style.display='none';}
for(const el of document.querySelectorAll('[data-account-header][data-next]')){const u=pathFor(el.dataset.next);if(u)el.dataset.next=u.pathname.replace(/^\//,'')+u.search+u.hash;}
if(home||['blog','post','qna','community-en','community-ko','movement-professionals-en','movement-professionals-ko','the-club','jobs'].includes(page)){const brand=document.querySelector('header .p-brand,header .shop-brand');if(brand&&!document.getElementById('tyc-site-flags')){const wrap=document.createElement('div');wrap.className=home?'tyc-home-brand-group':'tyc-home-brand-group tyc-ko-inner-brand';brand.before(wrap);wrap.append(brand);const group=document.createElement('span');group.id='tyc-site-flags';group.setAttribute('aria-label','Choose community site');const flags={en:'<svg viewBox="0 0 60 40" aria-hidden="true"><rect width="60" height="40" fill="#fff"/><path stroke="#b22234" stroke-width="3.08" d="M0 1.54h60M0 7.69h60M0 13.85h60M0 20h60M0 26.15h60M0 32.31h60M0 38.46h60"/><rect width="24" height="21.54" fill="#3c3b6e"/>'+Array.from({length:9},(_,r)=>Array.from({length:r%2?5:6},(_,c)=>'<circle cx="'+(2+(r%2?2:0)+c*4)+'" cy="'+(2+r*2.2)+'" r=".75" fill="white"/>').join('')).join('')+'</svg>',ko:'<svg viewBox="0 0 60 40" aria-hidden="true"><rect width="60" height="40" fill="#fff"/><g transform="rotate(33.7 30 20)"><circle cx="30" cy="20" r="10" fill="#cd2e3a"/><path d="M20 20a10 10 0 0 0 20 0a5 5 0 0 0-10 0a5 5 0 0 1-10 0" fill="#0047a0"/></g><g stroke="#111" stroke-width="2.3"><path d="M12 5l-7 10M15 7l-7 10M18 9l-7 10M42 31l7-10M45 33l7-10M48 35l7-10M5 25l7 10M8 23l7 10M11 21l7 10M42 9l7 10M45 7l7 10M48 5l7 10"/><path stroke="white" stroke-width="2" d="M46 26l7 5M9 29l6-4M46 14l7-5"/></g></svg>'};for(const [lang,label] of (home?[['en','English site'],['ko','Korean site']]:(locale==='ko'?[['ko','Korean site']]:[['en','English site']]))){const a=document.createElement('a');a.dataset.tycSiteFlag=lang;a.href=lang==='en'?'/index.html':'/index.html?site=ko';a.innerHTML=flags[lang];a.setAttribute('aria-label',label);a.title=label;if(lang===locale)a.setAttribute('aria-current','page');group.append(a);}wrap.append(group);}}
}
const style=document.createElement('style');style.textContent='body.tyc-approved-home .tyc-home-brand-group{grid-column:1;grid-row:1;display:inline-flex;align-items:center;justify-self:start;gap:8px;min-width:0;white-space:nowrap}#tyc-site-flags{display:inline-flex;align-items:center;gap:4px;flex:none}#tyc-site-flags a{display:flex;align-items:center;justify-content:center;padding:2px;border-radius:3px;line-height:0;text-decoration:none;color:inherit}#tyc-site-flags svg{width:23px;height:15px;display:block;border-radius:2px;box-shadow:0 0 0 1px #0002}#tyc-site-flags a[aria-current=page]{outline:1px solid currentColor}@media(max-width:720px){body.tyc-approved-home .tyc-home-brand-group{gap:5px}#tyc-site-flags{gap:2px}#tyc-site-flags svg{width:18px;height:12px}#tyc-site-flags a{padding:1px}}';style.textContent+=' .tyc-ko-inner-brand{position:relative;grid-column:1;grid-row:1;display:inline-flex;align-items:center;justify-self:start;min-width:0;white-space:nowrap}.tyc-ko-inner-brand>#tyc-site-flags{position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);z-index:9}.tyc-ko-inner-brand>#tyc-site-flags a{outline:none}.tyc-ko-inner-brand>#tyc-site-flags svg{transform-origin:left center;animation:tycKoreanFlagWave 2.8s ease-in-out infinite}@keyframes tycKoreanFlagWave{0%,100%{transform:perspective(55px) rotateY(-12deg) skewY(-3deg)}50%{transform:perspective(55px) rotateY(12deg) skewY(3deg)}}@media(max-width:720px){.tyc-ko-inner-brand>#tyc-site-flags{left:calc(100% + 4px)}}@media(prefers-reduced-motion:reduce){.tyc-ko-inner-brand>#tyc-site-flags svg{animation:none}}';document.head.append(style);
paint();let pending=false;const linkSelector='a[href],header,nav,[data-account-header]';new MutationObserver(records=>{if(pending)return;const relevant=records.some(record=>record.target.nodeType===1&&record.target.closest('header nav')||Array.from(record.addedNodes).some(node=>node.nodeType===1&&(node.matches(linkSelector)||node.querySelector(linkSelector))));if(!relevant)return;pending=true;setTimeout(()=>{pending=false;paint()},80);}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]:not([data-tyc-site-flag])');if(a){const u=pathFor(a.getAttribute('href'));if(u&&!a.getAttribute('href').startsWith('#'))a.href=u.href;}},true);
})();
/* Shared, stable My Account dropdown: show all authorized links at once. */
(()=>{'use strict';
 const root=document.querySelector('[data-account-header]');
 if(!root)return;
 const login=root.querySelector('[data-login-link]');
 const signed=root.querySelector('[data-account-signed]');
 const trigger=root.querySelector('[data-account-trigger]');
 const menu=root.querySelector('[data-account-menu]');
 const logout=root.querySelector('[data-account-logout]');
 if(!login||!signed||!trigger||!menu||!logout)return;

 // Return to the page the visitor used BEFORE opening My Profile.
 // A per-tab session record also covers browsers that omit the Referrer header.
 const profileReturnKey='tyc-profile-return';
 const currentPage=(window.location.pathname.split('/').filter(Boolean).pop()||'index.html').toLowerCase();
 const isClubPage=/^the-club(?:\.html)?$/.test(currentPage),englishUI=!(new URLSearchParams(location.search).get('site')==='ko'||/^(community-ko|movement-professionals-ko|blog|post)(?:\.html)?$/.test(currentPage));
 const isShopPage=/^shop(?:\.html)?$/.test(currentPage);
 const isShopContext=isShopPage||/^(?:product|admin-apparel)(?:\.html)?$/.test(currentPage);
 const reportsHref=isClubPage?'the-club.html?reports=1':'admin-content.html';
 const isProfilePage=currentPage==='profile.html'||currentPage==='profile';
 const isMemberManagement=currentPage==='admin-members.html'||currentPage==='admin-members';
 const memberReturnKey='tyc-member-management-return';
 function safeProfileReturn(raw){
  if(typeof raw!=='string'||!raw)return null;
  try{
   const url=new URL(raw,window.location.href);
   if(url.origin!==window.location.origin)return null;
   const page=(url.pathname.split('/').filter(Boolean).pop()||'index.html').toLowerCase();
   // Never land on a logged-out-only, signed-in-only, or profile page.
   if(page==='profile.html'||page==='profile'||page==='auth.html'||page==='auth'
      ||page.startsWith('admin-'))return null;
   return url.pathname+url.search+url.hash;
  }catch{return null;}
 }
 function saveProfileReturn(path){
  const safe=safeProfileReturn(path);
  if(!safe)return;
  try{window.sessionStorage.setItem(profileReturnKey,JSON.stringify({path:safe,time:Date.now()}));}catch{}
 }
 function getProfileReturn(){
  try{
   const saved=JSON.parse(window.sessionStorage.getItem(profileReturnKey)||'null');
   if(saved&&typeof saved.time==='number'&&Date.now()-saved.time<86400000){
    return safeProfileReturn(saved.path)||'index.html';
   }
  }catch{}
  return 'index.html';
 }
 if(isMemberManagement){
  const previous=safeProfileReturn(document.referrer);
  if(previous){try{window.sessionStorage.setItem(memberReturnKey,previous);}catch{}}
  else if(document.referrer&&!document.referrer.startsWith(window.location.origin+'/')){try{window.sessionStorage.removeItem(memberReturnKey);}catch{}}
 }
 function memberReturn(){
  try{return safeProfileReturn(window.sessionStorage.getItem(memberReturnKey))||'index.html';}catch{return 'index.html';}
 }
 if(isProfilePage){
  // For links outside the account dropdown, the browser referrer is the fallback.
  if(document.referrer)saveProfileReturn(document.referrer);
 }else{
  // On every regular page, record its location before the visitor opens Profile.
  saveProfileReturn(window.location.href);
 }


 // Custom display:flex rules must never override the hidden HTML attribute.
 if(!document.getElementById('tyc-account-hidden-safety')){
  const style=document.createElement('style');
  style.id='tyc-account-hidden-safety';
  style.textContent='[data-account-header] [hidden]{display:none!important}';
  document.head.append(style);
 }
 login.hidden=true;signed.hidden=true;menu.hidden=true;
 trigger.setAttribute('aria-expanded','false');

 // The profile credential comes only from the approved membership row.
 // Reuse the homepage's compact green/gold shield motif, without experience years.
 const profileLink=[...menu.querySelectorAll('a[href]')].find(a=>{
  try{const u=new URL(a.getAttribute('href'),location.href);return u.origin===location.origin&&/\/profile(?:\.html)?\/?$/i.test(u.pathname);}catch{return false;}
 });
 const profileBadge=document.createElement('span');
 profileBadge.className='tyc-account-profile-badge';profileBadge.hidden=true;
 if(profileLink)profileLink.append(profileBadge);
 const verifyLicenseLink=document.createElement('a');
 verifyLicenseLink.textContent='Verify PTA License';
 verifyLicenseLink.href=(/^community-ko(?:\.html)?$/.test(currentPage)?'community-ko.html':'community-en.html')+'#ptaUpgradeCard';
 verifyLicenseLink.hidden=true;
 if(profileLink)profileLink.after(verifyLicenseLink);
 const badgeStyle=document.createElement('style');
 badgeStyle.textContent=`
 [data-account-menu] a>.tyc-account-profile-badge{display:inline-flex!important;vertical-align:middle;align-items:center;gap:3px;white-space:nowrap;margin-inline-start:8px;font:800 10px/1 Arial,sans-serif;letter-spacing:.02em;color:#34724b;pointer-events:none}
 [data-account-menu] a>.tyc-account-profile-badge[hidden]{display:none!important}
 [data-account-menu] a>.tyc-account-profile-badge.is-spta{color:#966b20}
 [data-account-menu] .tyc-account-profile-badge svg{display:block;width:15px;height:17px;flex:none;overflow:visible}
 [data-account-menu] .tyc-account-profile-shine{opacity:0;transform:translateX(-4px) skewX(-18deg)}
 @keyframes tycAccountCredentialShine{0%,55%{opacity:0;transform:translateX(-4px) skewX(-18deg)}57%{opacity:.8}78%{opacity:.65;transform:translateX(35px) skewX(-18deg)}80%,100%{opacity:0;transform:translateX(35px) skewX(-18deg)}}
 @media(prefers-reduced-motion:no-preference){[data-account-menu] .tyc-account-profile-shine{animation:tycAccountCredentialShine 5s ease-in-out infinite}}
 `;
 if(profileLink)document.head.append(badgeStyle);
 function setProfileBadge(role){
  verifyLicenseLink.hidden=true;
  profileBadge.hidden=true;profileBadge.replaceChildren();profileBadge.removeAttribute('aria-label');
  if(!profileLink||(role!=='PTA'&&role!=='SPTA'))return;
  const student=role==='SPTA',fill=student?'#b5832d':'#17533e',edge=student?'#efce80':'#54c98b',inner=student?'#fff0be':'#a9e6bd';
  const shield='M12 1.6C15 4 18.3 5.1 22 6v7.1c0 5.5-4.2 9.3-10 11.3C6.2 22.4 2 18.6 2 13.1V6c3.7-.9 7-2 10-4.4Z';
  profileBadge.classList.toggle('is-spta',student);
  profileBadge.innerHTML='<svg viewBox="0 0 24 26" aria-hidden="true" focusable="false"><defs><clipPath id="tyc-profile-shield-clip"><path d="'+shield+'"/></clipPath><linearGradient id="tyc-profile-shield-shine"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".78"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="'+shield+'" fill="'+fill+'" stroke="'+edge+'" stroke-width="1.2"/><path d="M12 4.8c2.4 1.7 5 2.7 7.5 3.4v4.9c0 4.1-3.1 7.1-7.5 8.9-4.4-1.8-7.5-4.8-7.5-8.9V8.2c2.5-.7 5.1-1.7 7.5-3.4Z" fill="none" stroke="'+inner+'" stroke-width="1.25"/><path d="m7.5 12.8 3.1 3.1 5.9-6" stroke="#fffdf7" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><g clip-path="url(#tyc-profile-shield-clip)"><rect class="tyc-account-profile-shine" x="-8" y="-5" width="8" height="36" fill="url(#tyc-profile-shield-shine)"/></g></svg>';
  profileBadge.append(document.createTextNode(role));
  profileBadge.setAttribute('aria-label','Verified '+role);profileBadge.hidden=false;
  verifyLicenseLink.hidden=!student;
 }
 let profileBadgeClient=null,profileBadgeRequest=0,profileBadgeLast=0;
 function clearProfileBadge(){++profileBadgeRequest;profileBadgeClient=null;profileBadgeLast=0;setProfileBadge(null);}
 async function refreshProfileBadge(force=false){
  const uid=currentUserId,client=profileBadgeClient;
  if(!profileLink||!uid||!client||(!force&&Date.now()-profileBadgeLast<30000))return;
  profileBadgeLast=Date.now();const request=++profileBadgeRequest,version=checkVersion;
  let role=null;
  try{const {data,error}=await client.from('pta_members').select('membership_status,member_type').eq('user_id',uid).maybeSingle();
   if(!error&&data?.membership_status==='approved')role=data.member_type;
  }catch{}
  if(request===profileBadgeRequest&&version===checkVersion&&uid===currentUserId)setProfileBadge(role);
 }

 // Normalize role links across every page before any menu becomes visible.
 const adminItems=[
  ['admin-users.html','All Users'],
  ['admin-income.html','Income & Productivity'],
  ['admin-members.html','Member Management'],
  ...(!isShopContext?[[reportsHref,'Reports']]:[]),
  ['admin-support.html','Message Inbox'],
  ['#tyc-admin-blog-comments',englishUI?'Blog Comments':'Blog Comments / 블로그 댓글'],
  ['admin-analytics.html','Visitor Analysis'],
  ...(isShopPage?[['admin-apparel.html','Shop Manager']]:[])
 ];
 const allowedAdminHrefs=new Set(adminItems.map(([href])=>href));
 for(const link of menu.querySelectorAll('a[href]')){
  const href=link.getAttribute('href');
  if((href.startsWith('admin-')||link.hasAttribute('data-admin-only'))&&!allowedAdminHrefs.has(href))link.remove();
 }
 const adminItemLinks=new Map();
 let anchor=logout;
 for(let i=adminItems.length-1;i>=0;i--){
  const [href,label]=adminItems[i];
  let link=Array.from(menu.querySelectorAll('a[href]')).find(a=>
   a.getAttribute('href')===href
  );
  if(!link){link=document.createElement('a');link.href=href;}
  link.textContent=label;
  link.setAttribute('data-admin-only','');
  link.hidden=true;
  menu.insertBefore(link,anchor);
  if(href==='admin-members.html'&&!isMemberManagement)link.addEventListener('click',()=>{const from=safeProfileReturn(window.location.href);if(from){try{window.sessionStorage.setItem(memberReturnKey,from);}catch{}}});
  adminItemLinks.set(href,link);
  anchor=link;
 }
 const adminLinks=[...menu.querySelectorAll('[data-admin-only]')];
 function setAdminLinks(permissions){
  const full=permissions?.full===true,community=full||permissions?.community===true,shop=full||permissions?.shop===true;
  for(const [href,link] of adminItemLinks){
   const allowed=(href==='admin-users.html'||href==='admin-income.html'||href==='#tyc-admin-blog-comments')?full:href==='admin-apparel.html'?shop:community;
   link.hidden=!allowed;
  }
 }
 // Pending administrator work, not general "new post" indicators.
 const attentionStyle=document.createElement('link');
 attentionStyle.rel='stylesheet';
 attentionStyle.href='admin-account-alerts.css?v=reports62';
 document.head.append(attentionStyle);
 const alertQueues=[
  {href:'admin-members.html',key:'members',name:'New member applications',table:'pta_members',status:'membership_status',column:'user_id'},
  {href:'admin-members.html#admin-nickname-requests',key:'nicknames',name:'Nickname change requests',table:'tyc_nickname_change_requests',status:'status',column:'id'},
  ...(isShopContext?[]:isClubPage?[{href:reportsHref,key:'clubReports',name:'Pending Club reports',table:'club_reports',column:'id'}]:[{href:reportsHref,key:'reports',name:'Pending PTA reports',table:'pta_content_reports',status:'status',column:'id'}]),
  {href:'admin-support.html',key:'support',name:'Unread support conversations',rpc:'tyc_support_admin_unread_count'},
  {href:'#tyc-admin-blog-comments',key:'blogComments',name:'Unread blog comments'}
 ];
 const triggerLabelBefore=trigger.getAttribute('aria-label');
 const triggerTitleBefore=trigger.getAttribute('title');
 const originalLabels=new Map([...adminItemLinks].map(([href,link])=>[href,link.getAttribute('aria-label')]));
 const originalTitles=new Map([...adminItemLinks].map(([href,link])=>[href,link.getAttribute('title')]));
 let alertClient=null,alertUid=null,alertRunning=null,lastAlertCheck=0;
 let alertCounts={members:0,nicknames:0,reports:0,clubReports:0,support:0,blogComments:0};
 let blogAlertFull=false,blogCommentDialog=null,blogInboxRequest=0;
 const BLOG_SEEN_EPOCH='1970-01-01T00:00:00.000000Z';
 let blogSeenStamp=BLOG_SEEN_EPOCH;
 // Postgres timestamps retain microseconds; JavaScript Date alone truncates
 // them to milliseconds, causing already-read comments to count as new.
 function preciseBlogStamp(stamp){
  const ms=Date.parse(stamp);
  if(!Number.isFinite(ms))return null;
  const fraction=(String(stamp).match(/\d{2}:\d{2}:\d{2}\.(\d+)/)?.[1]||'').padEnd(6,'0').slice(0,6);
  return new Date(ms).toISOString().slice(0,-1)+fraction.slice(3)+'Z';
 }
 // The server is authoritative. Memory only guards against in-flight responses
 // arriving out of order; neither browser storage nor the device clock is used.
 function blogSeenAt(uid){return uid===alertUid?blogSeenStamp:BLOG_SEEN_EPOCH;}
 function rememberBlogSeen(client,uid,version,stamp){
  if(client!==alertClient||uid!==alertUid||version!==checkVersion||!blogAlertFull)return null;
  const precise=preciseBlogStamp(stamp);
  if(!precise)throw new Error('Invalid blog read state');
  if(precise>blogSeenStamp)blogSeenStamp=precise;
  return blogSeenStamp;
 }
 async function loadBlogSeen(client,uid){
  const version=checkVersion;
  const {data,error}=await client.from('tyc_blog_comment_read_state').select('seen_at').eq('user_id',uid).maybeSingle();
  if(error)throw error;
  const seen=rememberBlogSeen(client,uid,version,data?.seen_at??BLOG_SEEN_EPOCH);
  if(!seen)throw new Error('Blog inbox session changed');
  return seen;
 }
 function blogCommentQuery(client,uid,fields,options){
  return client.from('blog_guest_comments').select(fields,options).or('member_id.is.null,member_id.neq.'+uid);
 }
 async function markBlogCommentsSeen(uid,stamp){
  const precise=preciseBlogStamp(stamp),client=alertClient,version=checkVersion;
  if(!client||uid!==alertUid||!blogAlertFull||!precise)return null;
  const {data,error}=await client.rpc('tyc_mark_blog_comments_read',{p_seen_at:precise});
  if(error)throw error;
  return rememberBlogSeen(client,uid,version,data);
 }
 const blogLink=adminItemLinks.get('#tyc-admin-blog-comments');
 if(blogLink)blogLink.addEventListener('click',e=>{e.preventDefault();if(blogAlertFull&&alertUid){hideMenu();void openBlogCommentInbox();}});
 function refreshBlogReadAlerts(){const pending=alertRunning;if(pending)void pending.finally(()=>refreshAdminAlerts(true));else void refreshAdminAlerts(true);}
 function blogInboxNode(tag,cls,value){
  const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;
 }
 async function openBlogCommentInbox(){
  if(!blogAlertFull||!alertUid||!alertClient)return;
  const uid=alertUid,client=alertClient,request=++blogInboxRequest;
  if(!blogCommentDialog){
   const d=blogInboxNode('dialog','tyc-blog-comment-inbox');d.id='tyc-admin-blog-comments';d.setAttribute('aria-labelledby','tyc-blog-inbox-title');
   const head=blogInboxNode('div','tyc-blog-inbox-head');
   const title=blogInboxNode('h2','',englishUI?'Blog Comments':'Blog Comments / 블로그 댓글');title.id='tyc-blog-inbox-title';
   const close=blogInboxNode('button','','×');close.type='button';close.setAttribute('aria-label','Close');close.onclick=()=>d.close();head.append(title,close);
   const state=blogInboxNode('p','tyc-blog-inbox-state');state.setAttribute('role','status');
   const list=blogInboxNode('div','tyc-blog-inbox-list');
   const footer=blogInboxNode('div','tyc-blog-inbox-footer');const mark=blogInboxNode('button','tyc-blog-inbox-mark','Mark all as read');mark.type='button';footer.append(mark);
   d.append(head,state,list,footer);document.body.append(d);blogCommentDialog=d;
   const style=blogInboxNode('style');style.textContent='.tyc-blog-comment-inbox{box-sizing:border-box;width:min(580px,calc(100% - 24px));max-height:85vh;padding:0;border:1px solid #dce0e4;border-radius:12px;background:#fff;color:#252a34;box-shadow:0 18px 60px #17233140;font:14px/1.45 Arial,sans-serif;overflow:auto}.tyc-blog-comment-inbox::backdrop{background:#15202a77}.tyc-blog-inbox-head{display:flex;justify-content:space-between;gap:10px;align-items:center;position:sticky;top:0;background:white;border-bottom:1px solid #e1e3e6;padding:12px 16px;z-index:1}.tyc-blog-inbox-head h2{font-size:18px;margin:0}.tyc-blog-inbox-head button{font-size:24px;min-width:34px;border:0;background:transparent;cursor:pointer}.tyc-blog-inbox-state{margin:12px 16px;color:#66717d;font-size:12px}.tyc-blog-inbox-list{padding:0 16px}.tyc-blog-inbox-list a{display:grid;gap:4px;padding:12px 3px;border-bottom:1px solid #eceef0;color:#28323f;text-decoration:none;overflow-wrap:anywhere}.tyc-blog-inbox-list a:hover{background:#faf5e9}.tyc-blog-inbox-list a[data-unread=true]{border-left:3px solid #c6a66b;padding-left:10px}.tyc-blog-inbox-list strong{font-size:13px}.tyc-blog-inbox-list small{color:#737984;font-size:11px}.tyc-blog-inbox-list span{font-size:13px}.tyc-blog-inbox-footer{position:sticky;bottom:0;background:#fff;padding:12px 16px;display:flex;justify-content:flex-end}.tyc-blog-inbox-mark{border:1px solid #d4bb89;background:#f5e9cf;color:#76551e;border-radius:6px;padding:8px 12px;font-weight:700;cursor:pointer}.tyc-blog-inbox-mark:disabled{opacity:.5;cursor:default}';document.head.append(style);
  }
  const d=blogCommentDialog,state=d.querySelector('.tyc-blog-inbox-state'),list=d.querySelector('.tyc-blog-inbox-list'),mark=d.querySelector('.tyc-blog-inbox-mark');
  if(!d.open)d.showModal();state.textContent='Loading comments…';list.replaceChildren();mark.disabled=true;mark.onclick=null;
  try{
   const [, {data,error}]=await Promise.all([
    loadBlogSeen(client,uid),
    blogCommentQuery(client,uid,'id,post_id,display_name,message,created_at').order('created_at',{ascending:false}).limit(100)
   ]);
   if(request!==blogInboxRequest||uid!==alertUid||!blogAlertFull||!d.open)return;
   if(error)throw error;
   const rows=Array.isArray(data)?data:[];
   const ids=[...new Set(rows.map(c=>c.post_id).filter(Boolean))];
   const titles=new Map();
   if(ids.length){const posts=await client.from('tyc_blog_posts').select('id,title').in('id',ids);for(const post of posts.data||[])titles.set(post.id,post.title);}
   if(request!==blogInboxRequest||uid!==alertUid||!blogAlertFull||!d.open)return;
   const latestSeen=blogSeenAt(uid);
   const unread=rows.filter(c=>preciseBlogStamp(c.created_at)>latestSeen).length;
   state.textContent=rows.length?(unread+' unread in latest '+rows.length+' comments'):'No blog comments yet.';
   for(const c of rows){
    const link=blogInboxNode('a');const url=new URL('post.html',location.href);url.searchParams.set('id',c.post_id);url.searchParams.set('site','ko');url.hash='blog-comment-'+String(c.id);link.href=url.href;
    link.dataset.unread=String(preciseBlogStamp(c.created_at)>latestSeen);
    const title=blogInboxNode('strong','',titles.get(c.post_id)||'Blog article');
    const info=blogInboxNode('small','',String(c.display_name||'Guest')+' · '+new Date(c.created_at).toLocaleString());
    const preview=blogInboxNode('span','',String(c.message||'').slice(0,180));link.append(title,info,preview);list.append(link);
   }
   mark.disabled=!unread;
   mark.onclick=async()=>{
    if(!rows.length||request!==blogInboxRequest||uid!==alertUid)return;
    mark.disabled=true;state.textContent='Saving read status…';
    try{
     // Acknowledge only the newest comment from this inbox snapshot.
     // The database keeps the newest acknowledgement across devices.
     const saved=await markBlogCommentsSeen(uid,rows[0].created_at);
     if(!saved)return;
     refreshBlogReadAlerts();
     if(d.open&&uid===alertUid&&blogAlertFull)void openBlogCommentInbox();
    }catch(error){
     if(request===blogInboxRequest&&uid===alertUid&&d.open){
      state.textContent='Could not save read status. Please try again.';
      mark.disabled=false;
     }
    }
   };
  }catch(error){if(request===blogInboxRequest&&uid===alertUid)state.textContent='Could not load blog comments. Please try again.';}
 }
 function restoreAttribute(node,key,value){
  if(value===null)node.removeAttribute(key);else node.setAttribute(key,value);
 }
 function setIndicator(node,show){
  let dot=Array.from(node.children).find(el=>el.classList?.contains('tyc-admin-alert-indicator'));
  if(show&&!dot){
   dot=document.createElement('span');
   dot.className='tyc-admin-alert-indicator';
   dot.textContent='!';
   dot.setAttribute('aria-hidden','true');
   node.append(dot);
  }else if(!show){dot?.remove();}
 }
 function paintReportsBanner(){
 const pta=alertUid&&!isClubPage&&!isShopContext?(alertCounts.reports||0):0,club=alertUid&&isClubPage?(alertCounts.clubReports||0):0,total=pta+club;
 let box=document.getElementById('tyc-reports-banner');
 if(!total){box?.remove();return;}
 if(!box){box=document.createElement('section');box.id='tyc-reports-banner';box.className='tyc-reports-banner';box.setAttribute('aria-label','Administrator reports');const icon=document.createElement('span');icon.className='tyc-reports-pulse';icon.textContent='!';icon.setAttribute('aria-hidden','true');const content=document.createElement('div');content.className='tyc-reports-summary';const title=document.createElement('strong');title.textContent=(englishUI?'Reports':'Reports / 신고 관리');const count=document.createElement('span');count.className='tyc-reports-total';content.append(title,count);const links=document.createElement('div');links.className='tyc-reports-links';const a=document.createElement('a');a.href='admin-content.html';a.dataset.reportsSource='pta';const b=document.createElement('a');b.href='the-club.html?reports=1';b.dataset.reportsSource='club';links.append(a,b);box.append(icon,content,links);const header=root.closest('header');if(header)header.insertAdjacentElement('afterend',box);else document.body.prepend(box);}
 box.querySelector('.tyc-reports-total').textContent=(englishUI?total+' pending':total+' pending · 미처리 '+total+'건');const ptaLink=box.querySelector('[data-reports-source=pta]'),clubLink=box.querySelector('[data-reports-source=club]');ptaLink.textContent='PTA COMMUNITY · '+pta;clubLink.textContent='THE CLUB · '+club;ptaLink.style.display=isClubPage?'none':'';clubLink.style.display=isClubPage?'':'none';
}
function paintAdminAlerts(){
  paintReportsBanner();
  let total=0;
  const grouped=new Map();
  for(const q of alertQueues){
   const href=q.key==='nicknames'?'admin-members.html':q.href;
   const count=alertUid?(alertCounts[q.key]||0):0;
   total+=count;
   if(!grouped.has(href))grouped.set(href,[]);
   if(count>0)grouped.get(href).push(q.name+': '+count+' pending');
  }
  for(const [href,details] of grouped){
   const link=adminItemLinks.get(href);if(!link)continue;
   const show=details.length>0;
   setIndicator(link,show);
   if(href==='#tyc-admin-blog-comments'&&show){const badge=link.querySelector('.tyc-admin-alert-indicator');if(badge){badge.textContent=String(Math.min(alertCounts.blogComments,99))+(alertCounts.blogComments>99?'+':'');badge.style.width='auto';badge.style.padding='0 4px';}}
   link.classList.toggle('tyc-admin-alert-link',show);
   if(show){
    const detail=link.textContent.replace(/!$/,'').trim()+' — '+details.join('; ');
    link.setAttribute('aria-label',detail);link.setAttribute('title',detail);
   }else{
    restoreAttribute(link,'aria-label',originalLabels.get(href)??null);
    restoreAttribute(link,'title',originalTitles.get(href)??null);
   }
  }
  setIndicator(trigger,!!alertUid&&total>0);
  if(alertUid&&total>0){
   trigger.setAttribute('aria-label','My Account — '+total+' pending administrator notifications');
   trigger.setAttribute('title','Admin notifications: '+total+(englishUI?' pending':' pending / 관리자 처리 대기 '+total+'건'));
  }else{
   restoreAttribute(trigger,'aria-label',triggerLabelBefore);
   restoreAttribute(trigger,'title',triggerTitleBefore);
  }
 }
 function clearAdminAlerts(){
  alertClient=null;alertUid=null;alertRunning=null;lastAlertCheck=0;blogAlertFull=false;blogSeenStamp=BLOG_SEEN_EPOCH;++blogInboxRequest;
  if(blogCommentDialog){blogCommentDialog.close();blogCommentDialog.querySelector('.tyc-blog-inbox-list').replaceChildren();}
  alertCounts={members:0,nicknames:0,reports:0,clubReports:0,support:0,blogComments:0};
  paintAdminAlerts();
 }
 async function refreshAdminAlerts(force=false){
  if(!alertClient||!alertUid||document.hidden)return;
  if(alertRunning)return alertRunning;
  if(!force&&Date.now()-lastAlertCheck<12000)return;
  const client=alertClient,uid=alertUid,version=checkVersion;
  lastAlertCheck=Date.now();
  const promise=Promise.all(alertQueues.map(async q=>{
   try{
    if(q.key==='blogComments'){
     if(!blogAlertFull)return {key:q.key,count:0};
     const seen=await loadBlogSeen(client,uid);
     const result=await blogCommentQuery(client,uid,'id',{count:'exact',head:true}).gt('created_at',seen);
     return {key:q.key,seen,count:result.error||!Number.isFinite(result.count)||seen!==blogSeenAt(uid)?null:result.count};
    }
    if(q.rpc){
     const result=await client.rpc(q.rpc);
     return {key:q.key,count:result.error||!Number.isFinite(result.data)?null:result.data};
    }
    let query=client.from(q.table).select(q.column,{count:'exact',head:true});if(q.status)query=query.eq(q.status,'pending');const result=await query;
    return {key:q.key,count:result.error||!Number.isFinite(result.count)?null:result.count};
   }catch{return {key:q.key,count:null};}
  })).then(results=>{
   if(uid!==alertUid||uid!==currentUserId||version!==checkVersion)return;
   for(const row of results)if(row.count!==null&&(row.key!=='blogComments'||!row.seen||row.seen===blogSeenAt(uid)))alertCounts[row.key]=row.count;
   paintAdminAlerts();
  });
  alertRunning=promise;
  try{await promise;}finally{if(alertUid===uid)alertRunning=null;}
 }
 window.setInterval(()=>{void refreshAdminAlerts(true);},45000);
 window.addEventListener('focus',()=>{void refreshAdminAlerts();});
 window.addEventListener('pageshow',()=>{void refreshAdminAlerts();});
 window.addEventListener('tyc-admin-queue-updated',()=>{void refreshAdminAlerts(true);});
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)void refreshAdminAlerts(true);
 });


 // Ban reasons are only returned to the affected authenticated user by a
 // narrow server-side RPC, then the browser is signed out immediately.
 let recentlyBannedUser=null;
 function showBanNotice(info){
  const reason=String(info?.reason||'Account access restricted');
  let dlg=document.getElementById('tyc-banned-account-dialog');
  if(!dlg){
   const style=document.createElement('link');style.rel='stylesheet';
   style.href='banned-account.css?v=1';document.head.append(style);
   dlg=document.createElement('dialog');dlg.id='tyc-banned-account-dialog';
   dlg.className='tyc-banned-account-dialog';
   dlg.setAttribute('aria-labelledby','tyc-ban-notice-title');
   const heading=document.createElement('h2');heading.id='tyc-ban-notice-title';
   heading.textContent=(englishUI?'Account Banned':'Account Banned / 계정 이용 제한');
   const explanation=document.createElement('p');
   explanation.textContent=(englishUI?'This account has been banned from THE YOUNG CLUB.':'This account has been banned from THE YOUNG CLUB. / 회원 계정이 강퇴 처리되었습니다.');
   const label=document.createElement('strong');label.textContent=(englishUI?'Reason':'Reason / 강퇴 사유');
   const detail=document.createElement('p');detail.className='tyc-banned-reason';detail.id='tyc-banned-reason';
   const next=document.createElement('p');
   next.textContent=(englishUI?'This account cannot be restored directly. An administrator must delete the old account before you can register again.':'This account cannot be restored directly. An administrator must delete the old account before you can register again. / 기존 계정을 관리자가 삭제해야 새로 가입할 수 있습니다.');
   const support=document.createElement('p');
   support.textContent=(englishUI?'You can still contact the administrator as a guest.':'You can still contact the administrator as a guest. / 비회원으로 관리자에게 문의할 수 있습니다.');
   const actions=document.createElement('div');actions.className='tyc-banned-actions';
   const contact=document.createElement('a');contact.href='blog.html';
   contact.textContent=(englishUI?'Contact Admin as Guest':'Contact Admin as Guest / 비회원 문의');
   const close=document.createElement('button');close.type='button';close.textContent=(englishUI?'Close':'Close / 닫기');
   close.addEventListener('click',()=>dlg.close());
   actions.append(contact,close);dlg.append(heading,explanation,label,detail,next,support,actions);
   document.body.append(dlg);
  }
  dlg.querySelector('#tyc-banned-reason').textContent=reason;
  if(!dlg.open)dlg.showModal();
 }
 window.TYC_SHOW_BAN_NOTICE=showBanNotice;
 async function checkBannedAccount(client,uid){
  if(recentlyBannedUser===uid){showBanNotice(window.__tycRecentlyBanned);return true;}
  const response=await client.rpc('tyc_my_ban_status');
  if(response.error)throw response.error;
  if(!response.data?.banned)return false;
  const details=response.data;
  recentlyBannedUser=uid;
  // Store the reason only within this page's lifetime, not in localStorage.
  window.__tycRecentlyBanned={user_id:uid,reason:String(details.reason||'Account restricted')};
  try{await client.auth.signOut();}catch{}
  showBanNotice(details);return true;
 }
 window.TYC_CHECK_BAN=async(client,uid)=>{
  if(window.__tycRecentlyBanned?.user_id===uid){
   showBanNotice(window.__tycRecentlyBanned);return true;
  }
  return checkBannedAccount(client,uid);
 };

 const hideMenu=()=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');};
 function showMenu(){if(!signed.hidden){menu.hidden=false;trigger.setAttribute('aria-expanded','true');void refreshProfileBadge();}}
 // Same-user auth events, including refresh, must not reset the menu.
 let currentUserId=undefined,ready=false,checkVersion=0;
 async function applyUser(user,client){
  const uid=user?.id||null;
  if(uid===currentUserId)return;
  currentUserId=uid;
  ready=false;
  const version=++checkVersion;
  hideMenu();
  login.hidden=true;signed.hidden=true;setAdminLinks(false);
  clearAdminAlerts();clearProfileBadge();
  if(!uid){ready=true;login.hidden=false;return;}
  try{
   if(await window.TYC_CHECK_BAN(client,uid)){
    if(version===checkVersion){ready=true;login.hidden=false;signed.hidden=true;}
    return;
   }
  }catch(error){
   // Fail closed when account standing cannot be verified.
   try{await client.auth.signOut();}catch{}
   if(version===checkVersion){ready=true;login.hidden=false;signed.hidden=true;}
   return;
  }
  if(version!==checkVersion||currentUserId!==uid)return;
  profileBadgeClient=client;void refreshProfileBadge(true);
  let permissions={full:false,community:false,shop:false};
  try{
   const [full,community,shop]=await Promise.all([
    client.from('job_admins').select('user_id').eq('user_id',uid).maybeSingle(),
    client.rpc('tyc_has_staff_scope',{p_scope:'community'}),
    client.rpc('tyc_has_staff_scope',{p_scope:'shop'})
   ]);
   permissions={full:!full.error&&!!full.data,community:!community.error&&community.data===true,shop:!shop.error&&shop.data===true};
  }catch{}
  if(version!==checkVersion||currentUserId!==uid)return;
  if(permissions.full||permissions.community){
   alertClient=client;alertUid=uid;blogAlertFull=permissions.full===true;
   // Prepare the badges before showing the menu. A slow connection must not
   // prevent My Account from opening, and late responses are version-guarded.
   await Promise.race([
    refreshAdminAlerts(true),
    new Promise(resolve=>setTimeout(resolve,2600))
   ]);
  }
  if(version!==checkVersion||currentUserId!==uid)return;
  // Reveal one consistent dropdown; subsequent refreshes only change badges.
  setAdminLinks(permissions);
  ready=true;signed.hidden=false;login.hidden=true;
 }
 if(!root.hasAttribute('data-account-click-only')&&window.matchMedia?.('(hover: hover) and (pointer: fine)').matches){
  signed.addEventListener('mouseenter',()=>{if(ready){showMenu();void refreshAdminAlerts();}});
  signed.addEventListener('mouseleave',hideMenu);
 }
 trigger.addEventListener('click',()=>{
  if(!ready||signed.hidden)return;
  if(menu.hidden){showMenu();void refreshAdminAlerts();}else hideMenu();
 });
 document.addEventListener('click',event=>{if(!root.contains(event.target))hideMenu();});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!menu.hidden){hideMenu();trigger.focus();}
 });
 async function init(){
  const valid=window.supabase?.createClient
   &&/^https:\/\/[\w-]+\.supabase\.co\/?$/.test(window.TYC_SUPABASE_URL||'')
   &&window.TYC_SUPABASE_PUBLISHABLE_KEY;
  if(!valid){await applyUser(null,null);return;}
  const client=window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
  let bootstrapped=false,queued=false,queuedSession=null;
  client.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION')return;
   if(!['SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED','USER_UPDATED'].includes(event))return;
   if(!bootstrapped){queued=true;queuedSession=session;return;}
   // Never query the database while inside Supabase's auth callback.
   setTimeout(()=>{void applyUser(session?.user||null,client);},0);
  });
  let firstUser=null;
  try{
   const {data,error}=await client.auth.getSession();
   if(!error)firstUser=data?.session?.user||null;
  }catch{}
  bootstrapped=true;
  if(queued)firstUser=queuedSession?.user||null;
  await applyUser(firstUser,client);
  // Ban actions must also affect accounts that were already signed in.
  // While the tab is visible, recheck standing without waiting for navigation.
  let banCheckRunning=false;
  window.setInterval(async()=>{
   if(document.hidden||!currentUserId||banCheckRunning)return;
   banCheckRunning=true;
   try{await window.TYC_CHECK_BAN(client,currentUserId);}catch{}finally{banCheckRunning=false;}
  },45000);
  logout.addEventListener('click',async()=>{
   if(!ready||signed.hidden)return;
   hideMenu();logout.disabled=true;
   const oldText=logout.textContent;
   logout.textContent='Signing out...';
   try{
    const {error}=await client.auth.signOut();
    if(error)throw error;
    await applyUser(null,client);
    if(isMemberManagement){
     const destination=memberReturn();
     try{window.sessionStorage.removeItem(memberReturnKey);}catch{}
     window.location.replace(destination);
    }else if(isProfilePage){
     const destination=getProfileReturn();
     try{window.sessionStorage.removeItem(profileReturnKey);}catch{}
     window.location.replace(destination);
    }
   }catch{window.alert((englishUI?'Could not log out. Please try again.':'Could not log out. Please try again. / 로그아웃에 실패했습니다.'));}
   finally{logout.disabled=false;logout.textContent=oldText;}
  });
 }
 init().catch(()=>{
  ++checkVersion;currentUserId=null;setAdminLinks(false);clearAdminAlerts();clearProfileBadge();hideMenu();
  signed.hidden=true;login.hidden=false;
 });
})();

/* Open the existing SPTA upgrade workflow from the shared account dropdown.
   The community script remains responsible for eligibility and pending checks. */
(()=>{'use strict';
 const card=document.getElementById('ptaUpgradeCard'),button=document.getElementById('ptaUpgradeButton');
 if(!card||!button)return;
 function openRequestedUpgrade(){
  if(location.hash!=='#ptaUpgradeCard'||card.hidden||card.closest('[hidden]'))return;
  // Consume the deep link once, so a subsequent refresh/back action cannot reopen the form.
  const url=new URL(location.href);url.hash='';
  history.replaceState(history.state,'',url.href);
  if(!button.hidden&&!button.disabled&&typeof button.onclick==='function')button.click();
  else card.scrollIntoView({block:'start'});
 }
 const observer=new MutationObserver(openRequestedUpgrade);
 observer.observe(card,{attributes:true,attributeFilter:['hidden']});
 window.addEventListener('hashchange',openRequestedUpgrade);
 openRequestedUpgrade();
})();

/* Compact, floating navigation announcements. Aggregate timestamps only. */
(()=>{'use strict';
const links=[...document.querySelectorAll('.tyc-header-nav > a, .public-topbar nav > a, .community-language-links > a, .choices > a.choice')];
const routes={'index.html':'home','blog.html':'blog','community.html':'community','community-ko.html':'community_ko','community-en.html':'community_en','pta-news.html':'news','jobs.html':'jobs','shop.html':'shop','the-club.html':'club','movement-professionals.html':'movement','movement-professionals-en.html':'movement_en','movement-professionals-ko.html':'movement_ko'};
let stamps={home:null}, seen={}, account=null, seenDb=null, authVersion=0, ready=false;
const currentPath=location.pathname.split('/').filter(Boolean).pop()||'index.html';
const audience=new URLSearchParams(location.search).get('site')==='ko'||/community-ko|movement-professionals-ko|blog/.test(currentPath)?'ko':'en';
function audienceSection(k){return ['jobs','club','community','movement'].includes(k)?k+'_'+audience:k;}
const currentSection=audienceSection(routes[currentPath.includes('.')?currentPath:currentPath+'.html']);
let openedAt=Date.now();
const guestSections=new Set(['home','news','club_en','club_ko','movement_en','movement_ko']);
const guestKey='tyc-nav-seen:guest';
function mergeSeen(section,value){const t=Date.parse(value);if(Number.isFinite(t))seen[section]=Math.max(seen[section]||0,t);}
function seenKey(){return account?'tyc-nav-seen:'+account:guestKey;}
function readCache(){try{const saved=JSON.parse(localStorage.getItem(seenKey())||'{}')||{};for(const [k,v] of Object.entries(saved))if(Number.isFinite(v))seen[k]=Math.max(seen[k]||0,v);}catch{}}
function cacheSeen(){readCache();try{localStorage.setItem(seenKey(),JSON.stringify(seen));}catch{}}
function sectionFor(href){try{const u=new URL(href,location.href);if(u.origin!==location.origin)return null;const p=u.pathname.split('/').filter(Boolean).pop()||'index.html';return audienceSection(routes[p.includes('.')?p:p+'.html']);}catch{return null;}}
function markLocal(section,at){if(!section||section==='shop'||(!account&&!guestSections.has(section)))return;seen[section]=Math.max(seen[section]||0,at);cacheSeen();paint();}

async function markCurrent(){
 if(!currentSection||currentSection==='community'||currentSection==='shop'||(!account&&!guestSections.has(currentSection)))return;
 const uid=account, section=currentSection;
 markLocal(section,openedAt);
 if(!uid||!seenDb)return;
 try{await seenDb.from('tyc_nav_seen').upsert({user_id:uid,section,seen_at:new Date(openedAt).toISOString()},{onConflict:'user_id,section'});}catch{}
}
async function loadSeen(session){
 const version=++authVersion,uid=session?.user?.id||null;
 account=uid;seen={};ready=false;
 if(!uid){try{seen=JSON.parse(localStorage.getItem(guestKey)||'{}')||{};}catch{}}
 if(uid){
  try{seen=JSON.parse(localStorage.getItem('tyc-nav-seen:'+uid)||'{}')||{};}catch{}
  try{const r=await seenDb.from('tyc_nav_seen').select('section,seen_at').eq('user_id',uid);
   if(version!==authVersion)return;
   if(!r.error)for(const row of r.data||[])mergeSeen(row.section,row.seen_at);
  }catch{}
 }
 if(version!==authVersion)return;
 ready=true;cacheSeen();await markCurrent();paint();
}
async function initSeen(){
 if(!window.supabase?.createClient||!window.TYC_SUPABASE_URL||!window.TYC_SUPABASE_PUBLISHABLE_KEY){await loadSeen(null);return;}
 seenDb=window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
 const {data}=await seenDb.auth.getSession();
 await loadSeen(data?.session);
 seenDb.auth.onAuthStateChange((event,session)=>{
  if((session?.user?.id||null)!==account)setTimeout(()=>loadSeen(session),0);
 });
}

const style=document.createElement('style');
style.textContent=`
.tyc-nav-update{position:relative;display:inline-flex!important;align-items:center;gap:3px!important}
.tyc-nav-update .tyc-nav-bubble{position:absolute;left:calc(100% - 4px);bottom:calc(100% + 1px);z-index:2;display:inline-flex;align-items:center;justify-content:center;padding:3px 5px;border-radius:6px 6px 6px 2px;background:#fff;color:#193b2d;font:800 8px/1 Arial,sans-serif;letter-spacing:.015em;white-space:nowrap;text-decoration:none;box-shadow:0 2px 6px #0003;pointer-events:none;animation:tyc-nav-float 2.8s ease-in-out infinite}
.tyc-nav-bubble:after{content:"";position:absolute;left:4px;bottom:-3px;border-top:4px solid #fff;border-right:4px solid transparent}
.tyc-nav-update .tyc-nav-bubble.is-shop-launch{background:#E76F61;color:#fff;box-shadow:0 2px 8px #e76f6140}
.tyc-nav-update .tyc-nav-bubble.is-shop-launch:after{border-top-color:#E76F61}
@keyframes tyc-nav-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@media(min-width:721px){.tyc-nav-update .tyc-nav-bubble{left:auto;right:-6px;bottom:calc(100% + 2px)}}
@media(max-width:720px){.tyc-nav-update .tyc-nav-bubble{position:relative;left:auto;bottom:auto;margin-left:7px;align-self:center}.tyc-nav-update .tyc-nav-bubble:after{bottom:-2px}}
@media(prefers-reduced-motion:reduce){.tyc-nav-update .tyc-nav-bubble{animation:none}}
`;
document.head.append(style);
const newBadgeDuration=24*60*60*1000;
let navExpiryTimer=null;
function paint(){
 readCache();
 clearTimeout(navExpiryTimer);
 const now=Date.now();let nextExpiry=Infinity;
 // Language dropdowns use the very same timestamps, seen state and 24-hour window.
 const languagePending=k=>{const t=Date.parse(stamps[k]);return ready&&Number.isFinite(t)&&t<=now&&now-t<newBadgeDuration&&(!account||t>(seen[k]||0));};
 for(const a of document.querySelectorAll('#tyc-community-nav-dropdown [data-tyc-community-section]')){
  const k=a.dataset.tycCommunitySection, show=languagePending(k);
  const badge=a.querySelector('.tyc-community-new');
  if(badge)badge.hidden=!show;
  if(show)nextExpiry=Math.min(nextExpiry,Date.parse(stamps[k])+newBadgeDuration);
 }
 for(const a of links){
  const url=new URL(a.href,location.href);if(url.origin!==location.origin)continue;
  let p=url.pathname.split('/').filter(Boolean).pop()||'index.html';if(!p.includes('.'))p+='.html';
  const k=audienceSection(routes[p]);if(!k)continue;
  const communityPending=['community_ko','community_en'].filter(key=>Date.parse(stamps[key])>(seen[key]||0));const t=k==='community'&&('community_ko' in stamps||'community_en' in stamps)?Math.max(...communityPending.map(key=>Date.parse(stamps[key]))):Date.parse(stamps[k]),age=now-t,updated=k==='home'||k==='news';
  const show=k==='shop'||(k==='community'&&('community_ko' in stamps||'community_en' in stamps)?(languagePending('community_ko')||languagePending('community_en')):(ready&&Number.isFinite(t)&&age>=0&&((!account&&!guestSections.has(k))||t>(seen[k]||0))&&(updated||age<newBadgeDuration)));
  let b=a.querySelector('.tyc-nav-bubble');
  if(!show){b?.remove();a.classList.remove('tyc-nav-update');continue;}
  if(!b){b=document.createElement('span');b.className='tyc-nav-bubble';b.textContent=k==='shop'?'2028':updated?'UPDATED':'NEW';if(k==='shop')b.classList.add('is-shop-launch');a.append(b);}
  a.classList.add('tyc-nav-update');
  if(k!=='shop'&&!updated)nextExpiry=Math.min(nextExpiry,t+newBadgeDuration);
 }
 if(Number.isFinite(nextExpiry))navExpiryTimer=setTimeout(paint,Math.max(0,nextExpiry-Date.now())+25);
}
let navActivityRunning=false,homeReleaseRunning=false;
async function refresh(){
 if(document.hidden||navActivityRunning)return;
 navActivityRunning=true;
 try{
  const url=window.TYC_SUPABASE_URL,key=window.TYC_SUPABASE_PUBLISHABLE_KEY;
  if(url&&key){const r=await fetch(url.replace(/\/$/,'')+'/rest/v1/rpc/tyc_nav_activity',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',cache:'no-store'});if(r.ok)Object.assign(stamps,await r.json());}
 }catch{}finally{navActivityRunning=false;}
 paint();
}
async function refreshHome(){
 if(document.hidden||homeReleaseRunning)return;
 homeReleaseRunning=true;
 try{
  const r=await fetch(new URL('home-content-release.json',location.origin+'/'),{cache:'no-store'});
  if(r.ok){const data=await r.json();const t=Date.parse(data.publishedAt);stamps.home=Number.isFinite(t)&&t<=Date.now()?data.publishedAt:null;}
 }catch{}finally{homeReleaseRunning=false;}
 paint();
}
// Record public navigation immediately, before the browser leaves the current page.
document.addEventListener('click',event=>{
 const a=event.target?.closest?.('a[href]');if(!a||!ready||event.defaultPrevented)return;
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.target==='_blank')return;
 const k=sectionFor(a.href);if(k&&!k.startsWith('community'))markLocal(k,Date.now());
},true);
document.addEventListener('tyc-community-dropdown-ready',paint);
window.addEventListener('storage',event=>{if(event.key===seenKey())paint();});
window.addEventListener('pageshow',event=>{if(event.persisted){openedAt=Date.now();readCache();void markCurrent();refresh();refreshHome();}});
paint();refresh();refreshHome();initSeen().catch(()=>loadSeen(null));setInterval(refresh,60000);setInterval(refreshHome,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){readCache();paint();refresh();refreshHome();}});
})();


/* Permanent tiny administrator entry point; the visitor stars are unrelated
   and remain noninteractive. The existing Log In and My Account are unchanged. */
(()=>{
 'use strict';
 if(!document.querySelector('[data-account-header]')||document.querySelector('[data-account-header][data-no-admin-star]'))return;
 if(document.querySelector('script[data-tyc-admin-star]'))return;
 const style=document.createElement('link');style.rel='stylesheet';
 style.href='admin-star.css?v=2';document.head.append(style);
 const script=document.createElement('script');script.src=document.documentElement.hasAttribute('data-english-only')?'admin-star.js?v=english-news1':'admin-star.js?v=english-ui3';
 script.dataset.tycAdminStar='';document.body.append(script);
})();

/* Member messaging is loaded independently from administrator support. */
(()=>{if(!window.supabase?.createClient||document.querySelector('script[data-tyc-dm]'))return;const s=document.createElement('script');s.src='member-dm.js?v=white-inbox-20261229';s.dataset.tycDm='';document.body.append(s);})();


/* Non-identifying account activity heartbeat for full-admin user directory.
   Runs only for signed-in sessions; does not collect IPs or device location. */
(()=>{
 'use strict';
 if(document.querySelector('script[data-tyc-member-presence]'))return;
 const script=document.createElement('script');
 script.src='member-presence.js?v=1';script.dataset.tycMemberPresence='';
 document.body.append(script);
})();

/* Shared PTA COMMUNITY navigation: open language links directly, keeping the legacy chooser as a no-JS/deep-link fallback. */
(()=>{
 'use strict';
 function initCommunityDropdown(){
  const triggers=[...document.querySelectorAll('header nav a[href], .tyc-header-nav a[href]')].filter(a=>{try{const u=new URL(a.href,location.href);return u.origin===location.origin&&/\/community(?:\.html)?\/?$/.test(u.pathname)&&!u.search&&!u.hash&&a.textContent.trim().toUpperCase().startsWith('PTA COMMUNITY');}catch{return false;}});
  if(!triggers.length||document.getElementById('tyc-community-nav-dropdown'))return;
  const style=document.createElement('style');
  style.textContent=`
#tyc-community-nav-dropdown{position:fixed;z-index:10000;box-sizing:border-box;width:190px;max-width:calc(100vw - 20px);padding:5px;border:1px solid #dcd8ca;border-radius:9px;background:#fffdf7;color:#214537;box-shadow:0 10px 27px #142b2830;font:700 12px/1.4 Arial,sans-serif}
#tyc-community-nav-dropdown[hidden]{display:none!important}
#tyc-community-nav-dropdown>a{display:flex;align-items:center;justify-content:space-between;gap:8px;box-sizing:border-box;padding:12px 11px;min-height:42px;border-radius:5px;color:#214537!important;text-decoration:none!important;background:transparent;border:0;white-space:nowrap}
#tyc-community-nav-dropdown>a+a{border-top:1px solid #e8e3d8}
#tyc-community-nav-dropdown>a:hover,#tyc-community-nav-dropdown>a:focus-visible{background:#e8eee4;color:#143e2d!important;outline:2px solid #91ad92;outline-offset:-2px}
#tyc-community-nav-dropdown>a[aria-current="page"]{background:#e8eee4}
#tyc-community-nav-dropdown .tyc-community-arrow{color:#94723b;font-size:15px;flex:none}
#tyc-community-nav-dropdown .tyc-community-label{display:inline-flex;align-items:center;gap:7px;min-width:0}
#tyc-community-nav-dropdown .tyc-community-new{display:inline-flex;align-items:center;justify-content:center;background:#d43b40;color:#fff;border-radius:5px;padding:3px 5px;font:800 9px/1 Arial,sans-serif;letter-spacing:.02em;white-space:nowrap;box-shadow:0 1px 4px #d43b4038}
#tyc-community-nav-dropdown .tyc-community-new[hidden]{display:none!important}
a[data-tyc-community-toggle]{cursor:pointer}
a[data-tyc-community-toggle] .tyc-community-chevron{display:inline-block;margin-left:4px;width:5px;height:5px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg);transition:transform .18s ease;flex:none}
a[data-tyc-community-toggle][aria-expanded="true"] .tyc-community-chevron{transform:translateY(1px) rotate(225deg)}
@media(prefers-reduced-motion:reduce){a[data-tyc-community-toggle] .tyc-community-chevron{transition:none}}
`;
  document.head.append(style);
  const menu=document.createElement('div');menu.id='tyc-community-nav-dropdown';menu.hidden=true;menu.setAttribute('role','group');menu.setAttribute('aria-label','PTA Community languages');
  for(const [label,href] of [['ENGLISH','community-en.html'],['KOREAN','community-ko.html']]){
   const a=document.createElement('a');a.href=href;a.dataset.tycCommunitySection=label==='ENGLISH'?'community_en':'community_ko';
   const title=document.createElement('span');title.className='tyc-community-label';title.append(document.createTextNode(label));
   const badge=document.createElement('span');badge.className='tyc-community-new';badge.textContent='NEW';badge.setAttribute('aria-label','New posts');badge.hidden=true;title.append(badge);a.append(title);
   const arrow=document.createElement('span');arrow.className='tyc-community-arrow';arrow.textContent='→';arrow.setAttribute('aria-hidden','true');a.append(arrow);
   if(location.pathname.replace(/\.html$/,'')===new URL(href,location.href).pathname.replace(/\.html$/,''))a.setAttribute('aria-current','page');
   menu.append(a);
  }
  document.body.append(menu);document.dispatchEvent(new Event('tyc-community-dropdown-ready'));let active=null;
  function close(restore=false){if(!active)return;const previous=active;active=null;menu.hidden=true;previous.setAttribute('aria-expanded','false');if(restore)previous.focus();}
  function position(){if(!active)return;const b=active.getBoundingClientRect();if(!b.width||!b.height||b.bottom<0||b.top>innerHeight||b.right<0||b.left>innerWidth){close();return;}
   const width=menu.offsetWidth,height=menu.offsetHeight;
   menu.style.left=Math.max(10,Math.min(b.left,innerWidth-width-10))+'px';
   menu.style.top=Math.max(8,Math.min(b.bottom+7,innerHeight-height-8))+'px';
  }
  function open(a,focus=false){if(active===a){close();return;}close();active=a;a.setAttribute('aria-expanded','true');menu.hidden=false;position();if(focus&&!menu.hidden)menu.querySelector('a').focus();}
  for(const a of triggers){a.dataset.tycCommunityToggle='';a.setAttribute('role','button');a.setAttribute('aria-expanded','false');a.setAttribute('aria-controls',menu.id);const chevron=document.createElement('span');chevron.className='tyc-community-chevron';chevron.setAttribute('aria-hidden','true');a.append(chevron);
   a.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open(a,e.detail===0);});
   a.addEventListener('keydown',e=>{if(e.key===' '||e.key==='ArrowDown'){e.preventDefault();if(active===a)menu.querySelector('a').focus();else open(a,true);}else if(e.key==='Escape'&&active===a){e.preventDefault();close(true);}});
  }
  menu.addEventListener('keydown',e=>{const links=[...menu.querySelectorAll('a')],i=links.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close(true);}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();links[(i+(e.key==='ArrowDown'?1:links.length-1))%links.length].focus();}else if(e.key==='Tab'){close(true);}});
  document.addEventListener('pointerdown',e=>{if(active&&!active.contains(e.target)&&!menu.contains(e.target))close();},true);
  document.addEventListener('focusin',e=>{if(active&&!active.contains(e.target)&&!menu.contains(e.target))close();});
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true);window.addEventListener('pageshow',()=>close());
 }
 // Archived legacy community dropdown; direct language-specific navigation is now used.
})();

/* Shared approved masthead typography — no palette or geometry changes. */
(()=>{
 const link=document.createElement('link');link.rel='stylesheet';link.href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap';document.head.append(link);
 const style=document.createElement('style');style.id='tyc-approved-masthead-font';
 style.textContent=`
html:root body header:is(.p-header,.club-top,.shop-header) :is(nav.p-nav,nav.club-site-links,nav.shop-primary-nav)>a:not(#tyc-unused-nav):not([href*='the-club']){
 font-family:Inter,Arial,'Noto Sans KR',sans-serif!important;font-weight:500!important;font-size:13px!important;letter-spacing:0!important;text-transform:none!important;
}
@media(max-width:1450px){
 html:root body header:is(.p-header,.club-top,.shop-header) :is(nav.p-nav,nav.club-site-links,nav.shop-primary-nav)>a:not(#tyc-unused-nav):not([href*='the-club']){font-size:12px!important}
}
@media(max-width:720px){
 html:root body header:is(.p-header,.club-top,.shop-header) :is(nav.p-nav,nav.club-site-links,nav.shop-primary-nav)>a:not(#tyc-unused-nav):not([href*='the-club']){font-size:12px!important}
}
`;document.head.append(style);
})();
