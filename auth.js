(()=>{'use strict';
const siteParams=new URLSearchParams(location.search);const koreanSite=siteParams.get('site')==='ko'||/(?:community-ko|movement-professionals-ko|blog)\.html/.test(siteParams.get('next')||'')||/[?&]site=ko(?:&|$)/.test(siteParams.get('next')||'');
const $=id=>document.getElementById(id);
const msg=(s,error=false,kind='')=>{
 const el=$('authMessage');el.replaceChildren();el.classList.toggle('error',error);el.classList.toggle('auth-verification-notice',kind==='verify');
 if(kind!=='verify'){el.textContent=s;return;}
 const icon=document.createElement('span');icon.className='auth-verification-icon';icon.setAttribute('aria-hidden','true');icon.textContent='✉';
 const content=document.createElement('div');content.className='auth-verification-content';
 const label=document.createElement('span');label.className='auth-verification-label';label.textContent='EMAIL VERIFICATION';
 const title=document.createElement('strong');title.className='auth-verification-title';title.textContent=(koreanSite?'인증 이메일을 보냈습니다!':"Verification email sent!");
 const detail=document.createElement('p');detail.textContent=(koreanSite?'가입하신 이메일의 받은편지함을 확인하고, 인증 링크를 누른 후 로그인해 주세요.':"Check your inbox and click the verification link before logging in.");
 const english=document.createElement('p');english.className='auth-verification-english';english.textContent='Check your inbox and click the verification link before logging in.';
 const tip=document.createElement('p');tip.className='auth-verification-tip';tip.textContent=(koreanSite?'메일이 보이지 않나요? 스팸함 또는 프로모션함도 확인해 주세요.':"Can't find the email? Check your spam or promotions folder.");
 const login=document.createElement('button');login.type='button';login.className='auth-verification-login';login.textContent=(koreanSite?'Go to Log In / 로그인하기':"Go to Log In");
 login.addEventListener('click',()=>{mode='login';view();$('authPassword').value='';$('authEmail').focus();});
 content.append(label,title,detail);if(koreanSite)content.append(english);content.append(tip,login);el.append(icon,content);
};
const allowed=new Set(['pta-salary.html','blog.html','post.html','community.html','community-ko.html','community-en.html','the-club.html','fitness-community.html','movement-professionals-en.html','movement-professionals-ko.html','jobs.html','index.html','profile.html','admin-users.html','admin-members.html','admin-content.html','admin-apparel.html','admin-analytics.html','admin-support.html','shop.html']);
const url=new URL(location.href);let next=url.searchParams.get('next')||'community.html';
// Never redirect to an external URL or unsafe path.
const embeddedTopic=new URLSearchParams(next.split('?')[1]||'').get('topic');next=next.split('?')[0];if(!allowed.has(next))next='community.html';if(next==='community.html')next=koreanSite?'community-ko.html':'community-en.html';
const requestedTopic=url.searchParams.get('topic')||embeddedTopic;
const safeTopic=requestedTopic&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedTopic)?requestedTopic:null;
const communityRoute=['community.html','community-ko.html','community-en.html'].includes(next);
const returnParams=new URLSearchParams();if(koreanSite)returnParams.set('site','ko');if(communityRoute&&safeTopic)returnParams.set('topic',safeTopic);const returnUrl=next+(returnParams.size?'?'+returnParams:'');
$('continueLink').href=returnUrl;
const communityJoin=communityRoute&&!!safeTopic;
if($('tycJoinContext'))$('tycJoinContext').hidden=!communityJoin;
if(next==='admin-apparel.html'){
 const context=$('auth-context');
 if(context)context.textContent=(koreanSite?'Use your existing The Young Club account to access Apparel Management. Administrator permission is required. / 기존 계정으로 로그인하세요. 관리자 권한이 필요합니다.':"Use your existing The Young Club account to access Apparel Management. Administrator permission is required.");
}
let mode=url.searchParams.get('mode')==='signup'?'signup':'login',client=null,user=null;
function view(){const signup=mode==='signup';document.querySelector('.auth-card')?.classList.toggle('is-signup',signup);$('authHeading').textContent=signup?'Welcome to TYC':'Welcome Back';$('authEyebrow').textContent=signup?'THE YOUNG CLUB / CREATE AN ACCOUNT':'THE YOUNG CLUB / MEMBER ACCESS';const context=$('auth-context');if(context&&next!=='admin-apparel.html')context.textContent=communityJoin
 ?(signup?'Create an account to continue to the discussion. Community verification is required to read the full post.':'Log in to continue to the discussion. Verified PTA/SPTA membership is required.')
 :(signup?'Create your account to connect, share, and grow.':'One account for Job Postings, PTA Community and Shop Management.');$('loginTab').classList.toggle('active',!signup);$('signupTab').classList.toggle('active',signup);$('loginTab').setAttribute('aria-pressed',String(!signup));$('signupTab').setAttribute('aria-pressed',String(signup));$('confirmWrap').hidden=!signup;$('authConfirm').required=signup;$('authPassword').autocomplete=signup?'new-password':'current-password';$('submitBtn').textContent=signup?'Create Account':'Log In';$('resetBtn').hidden=signup;msg('')}
$('loginTab').onclick=()=>{mode='login';view()};$('signupTab').onclick=()=>{mode='signup';view()};
const nicknameUI=$('nicknameSetup');
let nicknameState='unknown',nicknameUid=null,nicknamePromise=null,epoch=0,checkVersion=0,checkTimer=null,available=false,saving=false;
function nicknameStatus(text,state=''){
 if(!nicknameUI)return;
 $('nicknameStatus').textContent=text;$('nicknameStatus').dataset.state=state;
}
function renderNickname(){
 if(!nicknameUI)return;
 const active=!!user&&nicknameState!=='complete'&&nicknameState!=='unknown';
 document.querySelector('.auth-card').classList.toggle('is-nickname-step',active);
 nicknameUI.hidden=!active;
 $('nicknameForm').hidden=nicknameState!=='needed';
 $('nicknameLoading').hidden=nicknameState!=='checking';
 $('nicknameRetry').hidden=nicknameState!=='error';
 $('signedIn').hidden=!user||nicknameState!=='complete';
 $('nicknameSubmit').disabled=!available||saving;
 $('nicknameInput').disabled=saving;
}
function sessionView(current){
 user=current;
 $('signedIn').hidden=!user;$('authForm').hidden=!!user;$('resetBtn').hidden=!!user||mode==='signup';$('loginTab').disabled=!!user;$('signupTab').disabled=!!user;$('signedInEmail').textContent=user?'Signed in as '+user.email:'';
 if(!nicknameUI)return;
 const uid=user?.id||null;
 if(nicknameUid!==uid){
  nicknameUid=uid;epoch++;checkVersion++;clearTimeout(checkTimer);nicknamePromise=null;available=false;saving=false;
  $('nicknameInput').value='';$('nicknameCount').textContent='0 / 40';nicknameStatus('');
  nicknameState=user?'checking':'unknown';
 }
 renderNickname();
 if(user&&nicknameState==='checking'){const account=user;setTimeout(()=>{if(user?.id===account.id)void resolveNickname(account);},0);}
}
function resolveNickname(account,force=false){
 if(!nicknameUI)return Promise.resolve('complete');
 if(!account||user?.id!==account.id)return Promise.resolve('error');
 if(!force&&nicknamePromise)return nicknamePromise;
 if(!force&&['needed','complete'].includes(nicknameState))return Promise.resolve(nicknameState);
 const version=++epoch;nicknameState='checking';renderNickname();
 nicknamePromise=(async()=>{
  try{
   const [member,club]=await Promise.all([
    client.from('pta_members').select('display_name').eq('user_id',account.id).maybeSingle(),
    client.from('club_profiles').select('nickname,nickname_changed_at').eq('user_id',account.id).maybeSingle()
   ]);
   if(version!==epoch||user?.id!==account.id)return 'error';
   if(member.error||club.error)throw member.error||club.error;
   const fallback='Member_'+account.id.replace(/-/g,'').slice(0,8);
   const existing=String(club.data?.nickname||'').trim();
   const hasName=!!String(member.data?.display_name||'').trim()||!!(existing&&(club.data?.nickname_changed_at||existing.toLowerCase()!==fallback.toLowerCase()));
   nicknameState=hasName?'complete':'needed';
   if(!hasName){
    msg('');nicknameStatus('');
    const prefill=String(account.user_metadata?.display_name||'').trim();
    if(prefill&&prefill.length<=40&&prefill.toLowerCase()!==fallback.toLowerCase())$('nicknameInput').value=prefill;
    queueNicknameCheck();
   }
   renderNickname();return nicknameState;
  }catch(err){
   if(version===epoch){nicknameState='error';renderNickname();}
   return 'error';
  }finally{if(version===epoch)nicknamePromise=null;}
 })();
 return nicknamePromise;
}
function queueNicknameCheck(){
 if(!nicknameUI)return;
 clearTimeout(checkTimer);const version=++checkVersion;available=false;
 const raw=$('nicknameInput').value,name=raw.trim(),uid=user?.id;
 $('nicknameCount').textContent=raw.length+' / 40';renderNickname();
 if(!name){nicknameStatus('');return;}
 if(name.length<2||name.length>40){nicknameStatus('Use 2–40 characters.','error');return;}
 if(window.TYC_NicknameRules?.isReserved(name)){nicknameStatus('Please choose a different nickname.','error');return;}
 nicknameStatus('Checking availability…');
 checkTimer=setTimeout(async()=>{
  try{
   const result=await client.rpc('tyc_nickname_available',{p_nickname:name});
   if(version!==checkVersion||uid!==user?.id||nicknameState!=='needed')return;
   if(result.error)throw result.error;
   available=result.data===true;nicknameStatus(available?'✓ Nickname available':'Nickname unavailable. Try another. ',available?'success':'error');renderNickname();
  }catch{if(version===checkVersion){nicknameStatus('Could not check availability. Try again.','error');renderNickname();}}
 },300);
}
if(nicknameUI){
 $('nicknameInput').addEventListener('input',queueNicknameCheck);
 $('nicknameRetry').addEventListener('click',()=>{if(user)void resolveNickname(user,true);});
 $('nicknameLogout').addEventListener('click',()=>$('logoutBtn').click());
 $('nicknameForm').addEventListener('submit',async event=>{
  event.preventDefault();if(!user||nicknameState!=='needed'||!available||saving)return;
  const name=$('nicknameInput').value.trim(),uid=user.id;
  saving=true;renderNickname();nicknameStatus('Saving nickname…');
  try{
   const result=await client.rpc('tyc_update_own_display_name',{new_display_name:name});
   if(result.error)throw result.error;
   if(user?.id!==uid)return;
   nicknameState='complete';available=false;renderNickname();
   try{await client.auth.updateUser({data:{display_name:name}});}catch{}
   if(user?.id===uid)location.replace(returnUrl);
  }catch(err){if(user?.id===uid){available=false;nicknameStatus(err.code==='23505'?'Nickname already taken. Try another.':(err.message||'Could not save your nickname. Please retry.').split(' / ')[0],'error');}}
  finally{if(user?.id===uid){saving=false;renderNickname();}}
 });
}
async function init(){if(!window.supabase?.createClient||!/^https:\/\/[\w-]+\.supabase\.co\/?$/.test(window.TYC_SUPABASE_URL||'')||!window.TYC_SUPABASE_PUBLISHABLE_KEY){msg('Account service configuration is missing. Please contact the site administrator.',true);$('submitBtn').disabled=true;return;}
 client=window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
 const {data:{session}}=await client.auth.getSession();sessionView(session?.user||null);
 client.auth.onAuthStateChange((event,session)=>{if(['SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED','INITIAL_SESSION'].includes(event))sessionView(session?.user||null);});
}
$('authForm').addEventListener('submit',async e=>{e.preventDefault();if(!client)return;const email=$('authEmail').value.trim(),password=$('authPassword').value,button=$('submitBtn');if(mode==='signup'&&password!==$('authConfirm').value){msg((koreanSite?'Passwords do not match. / 비밀번호가 일치하지 않습니다.':"Passwords do not match."),true);return;}button.disabled=true;msg('Processing...');try{if(mode==='signup'){const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:new URL('auth.html?next='+encodeURIComponent(next)+(koreanSite?'&site=ko':'')+(safeTopic?'&topic='+encodeURIComponent(safeTopic):''),location.href).href}});if(error)throw error;if(data.session){sessionView(data.user);const state=await resolveNickname(data.user);if(state==='complete')msg((koreanSite?'Account created. You can continue. / 계정이 생성되었습니다.':"Account created. You can continue."));}else msg('',false,'verify');}else{
 const {data,error}=await client.auth.signInWithPassword({email,password});
 if(error)throw error;
 // Credentials are checked first, so ban reasons are only revealed to
 // the account holder rather than to anyone who knows an email address.
 if(!data?.user?.id)throw Error('Sign-in did not return a valid account.');
 try{
  const blocked=await window.TYC_CHECK_BAN(client,data.user.id);
  if(blocked){sessionView(null);return;}
 }catch(verificationError){
  try{await client.auth.signOut();}catch{}
  throw Error((koreanSite?'Unable to verify account access. Please try again. / 계정 상태를 확인하지 못했습니다.':"Unable to verify account access. Please try again."));
 }
 sessionView(data.user);
 if(await resolveNickname(data.user)==='complete')location.replace(returnUrl);
}}catch(error){msg(error.message||'Something went wrong.',true)}finally{button.disabled=false}});
// Signed-in visitors may use Continue after account creation or returning to auth.
// Do not leave this intermediate page in mobile browser Back history.
$('continueLink').addEventListener('click',event=>{
 if(!user||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 if(!nicknameUI||nicknameState==='complete')location.replace(returnUrl);
});
$('resetBtn').addEventListener('click',async()=>{if(!client)return;const email=$('authEmail').value.trim();if(!email){msg((koreanSite?'Enter your email address first. / 먼저 이메일을 입력해 주세요.':"Enter your email address first."),true);return;}const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:new URL('jobs.html',location.href).href});msg(error?error.message:(koreanSite?'Please check your email for reset instructions. / 비밀번호 재설정 이메일을 확인해 주세요.':"Please check your email for reset instructions."),!!error)});
$('logoutBtn').addEventListener('click',async()=>{if(!client)return;const {error}=await client.auth.signOut();if(error)msg(error.message,true);else{mode='login';view();sessionView(null);msg('Signed out.')}});
view();init().then(()=>{if(!user&&url.searchParams.get('reason')==='idle')msg((koreanSite?'You were signed out after 30 minutes of inactivity. Please log in again. / 30분 동안 활동이 없어 자동 로그아웃되었습니다. 다시 로그인해 주세요.':"You were signed out after 30 minutes of inactivity. Please log in again."));}).catch(e=>msg(e.message,true));
})();