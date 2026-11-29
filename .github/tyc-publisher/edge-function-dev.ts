import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import {createRemoteJWKSet,jwtVerify} from "npm:jose@6.1.0";

// DEVELOPMENT ONLY. GitHub OIDC, not a Supabase user token, is the authentication boundary.
const issuer="https://token.actions.githubusercontent.com";
const jwks=createRemoteJWKSet(new URL(issuer+"/.well-known/jwks"));
const audience="tyc-club-publisher-dev";
const repository="edwardhyl1989-design/theyoungclub-website";
const ref="refs/heads/development";
const workflow=repository+"/.github/workflows/tyc-club-publisher-dev.yml@"+ref;
const author="24067e5a-587c-4609-81f0-9d76dd9ea918";
const project="https://manxspfufydqwgkxpwtw.supabase.co";
const categories=new Set(["General","Fitness & Exercise","Health & Wellness","Lifestyle","Food","Travel","Pilates","Yoga","Physical Therapy"]);
const limit=2_000_000;
const response=(status:number,body:Record<string,unknown>)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const hex=(a:ArrayBuffer)=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,"0")).join("");
async function digest(a:Uint8Array){return hex(await crypto.subtle.digest("SHA-256",a));}
function format(a:Uint8Array){
 const s=(i:number,n:number)=>String.fromCharCode(...a.slice(i,i+n));
 if(a.length>=24 && s(0,4)==="\x89PNG" && s(4,4)==="\r\n\x1a\n" && s(12,4)==="IHDR" && s(a.length-8,4)==="IEND")return {ext:"png",mime:"image/png"};
 if(a.length>=12 && a[0]===255&&a[1]===216&&a[2]===255&&a[a.length-2]===255&&a[a.length-1]===217)return {ext:"jpg",mime:"image/jpeg"};
 if(a.length>=20 && s(0,4)==="RIFF" && s(8,4)==="WEBP" && new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(4,true)===a.length-8)return {ext:"webp",mime:"image/webp"};
 return null;
}
async function boundedJson(req:Request){
 const declared=Number(req.headers.get("content-length")||0);
 if(declared>2_700_000||!req.body)throw Error("size");
 const reader=req.body.getReader(), decoder=new TextDecoder();let n=0,s="";
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>2_700_000){await reader.cancel();throw Error("size");}s+=decoder.decode(value,{stream:true});}s+=decoder.decode();return JSON.parse(s);}finally{reader.releaseLock();}
}
Deno.serve(async req=>{
 if(req.method!=="POST")return response(405,{error:"method"});
 const token=req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
 if(!token||token.length>16000)return response(401,{error:"authentication required"});
 let claims;
 try{({payload:claims}=await jwtVerify(token,jwks,{issuer,audience,algorithms:["RS256"],maxTokenAge:"10m",clockTolerance:10,requiredClaims:["exp","iat","sub"]}));}catch{return response(401,{error:"invalid GitHub token"});}
 if(claims.repository!==repository||String(claims.repository_id)!=="1466948374"||String(claims.repository_owner_id)!=="359659113"||String(claims.actor_id)!=="359659113"||claims.ref!==ref||claims.workflow_ref!==workflow||claims.sub!=="repo:edwardhyl1989-design@359659113/theyoungclub-website@1466948374:ref:"+ref||!["push","workflow_dispatch"].includes(String(claims.event_name)))return response(403,{error:"workflow not authorized"});
 if(Deno.env.get("SUPABASE_URL")!==project)return response(503,{error:"development project mismatch"});
 let data;try{data=await boundedJson(req);}catch{return response(400,{error:"invalid request"});}
 if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).sort().join(",")!=="body,category,id,image_base64,title")return response(400,{error:"invalid schema"});
 const {id,category,title,body,image_base64}=data;
 if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)||!categories.has(category)||typeof title!=="string"||title.trim()!==title||title.length<1||title.length>150||typeof body!=="string"||body.length>12000||typeof image_base64!=="string"||image_base64.length>2_666_668)return response(400,{error:"invalid post"});
 let bytes;try{bytes=Uint8Array.from(atob(image_base64),c=>c.charCodeAt(0));}catch{return response(400,{error:"invalid image encoding"});}
 const f=format(bytes);if(!f||bytes.length>limit)return response(400,{error:"unsupported image"});
 const path=author+"/"+id+"."+f.ext;
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!key)return response(503,{error:"storage unavailable"});
 const db=createClient(project,key,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const admin=await db.from("job_admins").select("user_id").eq("user_id",author).maybeSingle();
  if(admin.error||!admin.data)return response(403,{error:"publisher account disabled"});
  const profile=await db.from("club_profiles").select("user_id").eq("user_id",author).maybeSingle();
  if(profile.error||!profile.data)return response(403,{error:"publisher profile unavailable"});
  const previous=await db.from("club_posts").select("id,author_id,kind,category,title,body,media").eq("id",id).maybeSingle();
  if(previous.error)return response(503,{error:"post lookup failed"});
  const matches=(p:any)=>p&&p.author_id===author&&p.kind==="Photo"&&p.category===category&&p.title===title&&p.body===body&&Array.isArray(p.media)&&p.media.length===1&&p.media[0]===path;
  if(previous.data&&!matches(previous.data))return response(409,{error:"post ID already in use"});
  const storage=db.storage.from("tyc-club-media");
  const put=await storage.upload(path,bytes,{contentType:f.mime,cacheControl:"3600",upsert:false});
  // Retry is allowed only when the exact same bytes already exist; never overwrite.
  if(put.error){
   const existing=await storage.download(path);
   if(existing.error||!existing.data||await digest(new Uint8Array(await existing.data.arrayBuffer()))!==await digest(bytes))return response(409,{error:"image upload conflict or failure"});
  }
  const verified=await storage.download(path);
  if(verified.error||!verified.data||await digest(new Uint8Array(await verified.data.arrayBuffer()))!==await digest(bytes))return response(503,{error:"image verification failed"});
  if(previous.data)return response(200,{id,media:path,already:true});
  const inserted=await db.from("club_posts").insert({id,author_id:author,kind:"Photo",category,title,body,media:[path]}).select("id").single();
  if(inserted.error){
   const retry=await db.from("club_posts").select("id,author_id,kind,category,title,body,media").eq("id",id).maybeSingle();
   if(matches(retry.data))return response(200,{id,media:path,already:true});
   // Keep only this deterministic upload for safe retry; do not delete other files.
   return response(503,{error:"post insert failed; retry same request ID"});
  }
  return response(201,{id,media:path,already:false});
 }catch{return response(503,{error:"publisher failure"});}
});
