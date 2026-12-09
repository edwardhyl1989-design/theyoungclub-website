(()=>{'use strict';
const badge=document.querySelector('[data-pay-updated]');
if(!badge||!window.supabase?.createClient||!window.TYC_SUPABASE_URL||!window.TYC_SUPABASE_PUBLISHABLE_KEY)return;
const db=window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
let expiry=0,timer=0,request=0;
function render(){clearTimeout(timer);const remaining=expiry-Date.now();badge.hidden=!(remaining>0);if(remaining>0)timer=setTimeout(render,remaining);}
async function refresh(){
 const id=++request;
 try{
  const {data:{session}}=await db.auth.getSession();if(id!==request)return;
  if(!session){expiry=0;render();return;}
  const {data,error}=await db.rpc('pta_pay_updated_until');if(id!==request)return;
  if(!error){expiry=Date.parse(data)||0;render();}
 }catch{}
}
db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){++request;expiry=0;render();}else if(event==='SIGNED_IN'||event==='INITIAL_SESSION'||event==='USER_UPDATED')setTimeout(refresh,0);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
window.addEventListener('pageshow',refresh);
setInterval(()=>{if(!document.hidden)void refresh();},60000);
void refresh();
})();