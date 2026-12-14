/* Page analytics: use the same anonymous browser ID and existing exclusion rules. */
(()=>{'use strict';
 if(window.TYC_SECTION_VISIT_STARTED)return;
 const routes={"community":"community","community-en":"community","community-ko":"community","movement-professionals-en":"movement","movement-professionals-ko":"movement","the-club":"club","pta-news":"news","pta-salary":"salary","qna":"qna","community-explore":"community_explore","discussion":"discussion","hidden-board":"nasm","auth":"account","profile":"profile","privacy":"privacy","terms":"terms"};
 const route=(location.pathname.split('/').filter(Boolean).pop()||'index').replace(/\.html$/i,'');
 const section=routes[route];if(!section)return;
 window.TYC_SECTION_VISIT_STARTED=true;
 function getVisitor(){
  try{
   const key='tyc-site-visitor-v1';let id=localStorage.getItem(key);
   if(id&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return id;
   id=crypto.randomUUID();localStorage.setItem(key,id);return id;
  }catch{return null;}
 }
 let busy=false,recordedDay=null,db=null;
 const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 async function track(){
  if(busy||document.hidden||recordedDay===day())return;
  busy=true;
  try{
   const id=getVisitor();if(!id||!window.supabase?.createClient||!window.TYC_SUPABASE_URL||!window.TYC_SUPABASE_PUBLISHABLE_KEY)return;
   db ||= window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
   const {error:sessionError}=await db.auth.getSession();if(sessionError)return;
   const today=day();
   const {error}=await db.rpc('tyc_page_visit',{p_page_key:section,p_visitor:id});
   if(error)throw error;
   recordedDay=today;
  }catch(e){console.warn('[TYC page analytics]',e?.message||e);}
  finally{busy=false;}
 }
 function start(){void track();document.addEventListener('visibilitychange',()=>{if(!document.hidden)void track();});window.addEventListener('pageshow',()=>void track());setInterval(()=>void track(),120000);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
