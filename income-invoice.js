(()=>{
'use strict';
// All exports are assembled in memory. No patient fields go to the income model.
const usd=cents=>'$'+(cents/100).toFixed(2);
const dateUS=iso=>iso.slice(5,7)+'/'+iso.slice(8,10)+'/'+iso.slice(0,4);
const headers=['Patient Name:','Date of Service:','Visit Type:','Notes'];
function summary(types,visits){
 return types.map((type,i)=>{
  const count=visits.filter(v=>v.index===i).length;
  return {...type,count,due:count*type.rate};
 });
}
function info(d){
 return [['NAME: '+d.name,'DATE: '+dateUS(d.date)],['DISCIPLINE: '+d.discipline,'BILL TO:'],
 ['ADDRESS: '+d.address,d.agency],['PHONE: '+d.phone,d.street],['EMAIL: '+d.email,d.city],['',d.contact]];
}
// ZIP store method. All entry names come from the fixed template.
function zip(files){
 const encoder=new TextEncoder(),parts=[],directory=[];
 let offset=0,size=0;
 function binary(...values){
  return Uint8Array.from(values.flatMap(([v,n])=>Array.from({length:n},(_,i)=>v>>>(8*i)&255)));
 }
 for(const [key,value] of Object.entries(files)){
  const name=encoder.encode(key),data=encoder.encode(value);
  let crc=-1;
  for(const byte of data){
   crc^=byte;
   for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  const meta=[[20,2],[0,2],[0,2],[0,2],[33,2],[~crc,4],[data.length,4],[data.length,4],[name.length,2],[0,2]];
  const head=binary([0x04034b50,4],...meta);
  const entry=binary([0x02014b50,4],[20,2],...meta,[0,2],[0,2],[0,2],[0,4],[offset,4]);
  parts.push(head,name,data);directory.push(entry,name);
  offset+=head.length+name.length+data.length;size+=entry.length+name.length;
 }
 const n=Object.keys(files).length;
 return new Blob([...parts,...directory,binary([0x06054b50,4],[0,4],[n,2],[n,2],[size,4],[offset,4],[0,2])],
 {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function excel(d){
 const rows=[],end=Math.max(38,17+d.visits.length);
 const xml=s=>s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/_x([0-9a-f]{4})_/gi,'_x005F_x$1_').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 function row(n,ht,values,styles){
  const cells=values.map((v,i)=>{
   if(v===null)return '';
   const tag='<c r="'+'ABCD'[i]+n+'" s="'+styles[i]+'"';
   if(typeof v==='string')return tag+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
   if(Array.isArray(v))return tag+'><f>'+v[0]+'</f><v>'+v[1]+'</v></c>';
   return tag+'><v>'+v+'</v></c>';
  });
  rows.push('<row r="'+n+'" ht="'+ht+'" customHeight="1" s="29">'+cells.join('')+'</row>');
 }
 const lines=(s,len)=>Math.ceil([...s].reduce((a,c)=>a+(c.charCodeAt(0)>255?2:1),0)/len);
 row(1,43,['THERAPY INVOICE','','',''],[1,2,2,3]);
 row(2,15.75,['',null,''],[28,0,30]);
 info(d).forEach(([l,r],i)=>row(i+3,[16,16,15,15,15.75,15.75][i],[l||null,null,r],[i===2?38:31,0,[32,33,34,28,28,30][i]]));
 row(9,25,['VISIT COUNTS'],[35]);
 row(10,19,['Visit Type','# of visits','Rate','Total'],[4,4,4,4]);
 d.types.forEach((t,i)=>{
  const n=11+i;
  row(n,16,[t.label,['IF(A'+n+'="",0,SUMPRODUCT(--(C18:C'+end+'=A'+n+')))',t.count],t.label?t.rate/100:null,['B'+n+'*C'+n,t.due/100]],[t.label.length>18?48:5,6,t.rate%100?49:36,t.due%100?49:36]);
 });
 row(14,17,['Total Visits',['SUM(B11:B13)',d.visits.length],'Total Due',['SUM(D11:D13)',d.total/100]],[8,9,8,d.total%100?50:37]);
 row(17,15.75,headers,[11,12,12,13]);
 for(let i=18;i<=end;i++){
  const v=d.visits[i-18];
  const values=v?[v.patient,Date.parse(v.date+'T00:00:00Z')/86400000+25569,d.types[v.index].label,v.notes]:['','','',''];
  const styles=i===end?[22,23,24,25]:i%2?[18,19,20,21]:[14,15,16,17];
  const extra=i===end?45:i%2?42:39;
  if(lines(values[0],20)>1)styles[0]=extra;
  if(lines(values[2],26)>1)styles[2]=extra+1;
  const noteLines=Math.max(1,lines(values[3],12));
  if(noteLines>1)styles[3]=extra+2;
  row(i,15.75*noteLines,values,styles);
 }
 const files={...template},sheet='xl/worksheets/sheet1.xml',table='xl/tables/table1.xml';
 files[sheet]=files[sheet].replace('PAGES',end===38 && !d.visits.some(v=>v.notes.length>32)?'1':'0').replaceAll('D38','D'+end).replaceAll('B38','B'+end).replace('ROWS',()=>rows.join(''));
 files[table]=files[table].replace('D38','D'+end);
 return zip(files);
}
// Image pages keep the browser's local fonts, including Korean, without remote font requests.
function pdf(d){
 const canvas=document.createElement('canvas');canvas.width=2376;canvas.height=1836;
 const ctx=canvas.getContext('2d');ctx.scale(3,3);
 const images=[],blue='#4285f4',pale='#d0e0e3',ink='#162636',widths=[191,163,254,128];
 let y=0;
 function wrap(text,width,font){
  ctx.font=font;const lines=[];let line='';
  for(const ch of text){
   if(ctx.measureText(line+ch).width>width-14){
    const space=line.lastIndexOf(' ');
    if(space>0 && ch!==' '){lines.push(line.slice(0,space));line=line.slice(space+1);}
    else{lines.push(line);line='';if(ch===' ')continue;}
   }
   line+=ch;
  }
  lines.push(line);return lines;
 }
 function grid(values,sizes,bg,bold=false,size=10,minimum=19,paint=true){
  const font=(bold?'bold ':'')+size+'px Arial,sans-serif';
  const cells=values.map((v,i)=>wrap(v,sizes[i],font));
  const height=Math.max(minimum,Math.max(...cells.map(c=>c.length))*(size+2)+3);
  if(!paint)return height;
  let x=28;
  cells.forEach((lines,i)=>{
   const color=Array.isArray(bg)?bg[i]:bg;
   ctx.fillStyle=color;ctx.fillRect(x,y,sizes[i],height);ctx.strokeStyle='#b4c1c9';ctx.lineWidth=.5;ctx.strokeRect(x,y,sizes[i],height);
   ctx.fillStyle=color===blue?'white':ink;
   lines.forEach((line,j)=>ctx.fillText(line,x+6,y+size+1+j*(size+2)));x+=sizes[i];
  });y+=height;
 }
 function start(){
  ctx.fillStyle='white';ctx.fillRect(0,0,792,612);y=20;
  ctx.fillStyle=pale;ctx.fillRect(28,y,736,35);
  ctx.fillStyle=ink;ctx.font='bold 21px Arial';ctx.fillText('THERAPY INVOICE',34,y+25);y+=48;
  ctx.font='bold 10px Arial';
  if(images.length){ctx.fillText(d.name,32,y,340);ctx.fillText(dateUS(d.date),386,y);y+=12;return;}
  for(const [left,right] of info(d)){
   ctx.fillText(left,32,y+9,344);ctx.fillText(right,386,y+9,372);y+=13;
  }
  ctx.font='bold 17px Arial';ctx.fillText('VISIT COUNTS',32,y+17);y+=22;
  grid(['Visit Type','# of visits','Rate','Total'],widths,blue,true,12,17);
  for(const t of d.types)grid([t.label,String(t.count),t.label?usd(t.rate):'',usd(t.due)],widths,[pale,'white','white','white'],true,9.5,15);
  grid(['Total Visits',String(d.visits.length),'Total Due',usd(d.total)],widths,[blue,'white',blue,'white'],true,10,16);
  y+=19;
 }
 function finish(){
  ctx.font='10px Arial';ctx.fillStyle=ink;ctx.fillText('Page '+(images.length+1),714,596);
  const raw=atob(canvas.toDataURL('image/jpeg',.96).split(',')[1]);
  images.push(Uint8Array.from(raw,c=>c.charCodeAt(0)));
 }
 start();grid(headers,widths,'white',true,9,14);
 for(let i=0;i<Math.max(21,d.visits.length);i++){
  const v=d.visits[i];
  const cells=v?[v.patient,dateUS(v.date),d.types[v.index].label,v.notes]:['','','',''];
  if(y+grid(cells,widths,'white',false,8.5,13.5,false)>582){
   if(!v)break;
   finish();start();grid(headers,widths,'white',true,9,14);
  }
  grid(cells,widths,'white',false,8.5,13.5);
 }
 finish();
 const parts=[],offsets=[0];let bytes=0;
 function add(s){parts.push(s);bytes+=s.length;}
 function obj(id,s){offsets[id]=bytes;add(id+' 0 obj\n'+s+'\nendobj\n');}
 add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 images.forEach((img,i)=>{
  const p=3+i*3,cmd='q 792 0 0 612 0 0 cm /PageImage Do Q';
  obj(p,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /XObject << /PageImage '+(p+2)+' 0 R >> >> /Contents '+(p+1)+' 0 R >>');
  obj(p+1,'<< /Length '+cmd.length+' >>\nstream\n'+cmd+'\nendstream');
  offsets[p+2]=bytes;add((p+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width 2376 /Height 1836 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+img.length+' >>\nstream\n');
  add(img);add('\nendstream\nendobj\n');
 });
 const at=bytes;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(const offset of offsets.slice(1))add(String(offset).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}

// Archive only completed invoices. Use a separate key for each authenticated administrator.
function invoiceArchive(db,userId){
 const table='tyc_invoice_history',utf8=new TextEncoder();
 const unpack=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
 function pack(bytes){
  let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
 }
 let pendingKey;
 async function fetchKey(){
  const {data,error}=await db.rpc('tyc_my_invoice_key');
  if(error||!data)throw Error('Key unavailable');
  return crypto.subtle.importKey('raw',unpack(data),'AES-GCM',false,['encrypt','decrypt']);
 }
 function key(){
  return pendingKey??=fetchKey().catch(e=>{pendingKey=null;throw e});
 }
 const params=(id,iv)=>({name:'AES-GCM',iv,additionalData:utf8.encode('invoice:v1:'+userId+':'+id)});
 async function decrypt(record){
  const [version,nonce,body]=record.ciphertext.split('.');
  if(version!=='v1')throw Error('Unsupported invoice');
  const plain=await crypto.subtle.decrypt(params(record.id,unpack(nonce)),await key(),unpack(body));
  return JSON.parse(new TextDecoder().decode(plain));
 }
 async function save(id,invoice,previous_id){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt(params(id,iv),await key(),utf8.encode(JSON.stringify(invoice)));
  const ciphertext=['v1',pack(iv),pack(new Uint8Array(bytes))].join('.');
  const {data,error}=await db.from(table).insert({id,ciphertext,previous_id}).select('id').single();
  if(!error&&data?.id===id)return;
  // A previous request may have committed before the network dropped.
  if(error?.code==='23505'){
   const result=await db.from(table).select('id,ciphertext').eq('id',id).single();
   if(result.data&&JSON.stringify(await decrypt(result.data))===JSON.stringify(invoice))return;
   throw Error("Revision conflict");
  }
  throw Error('Save not confirmed');
 }
 async function list(start){
  const {data,error}=await db.from('tyc_latest_invoices').select('id,ciphertext,previous_id').eq('user_id',userId)
   .order('created_at',{ascending:false}).order('id',{ascending:false}).range(start,start+20);
  if(error||!data)throw Error('History unavailable');
  const records=await Promise.all(data.slice(0,20).map(async r=>{
   try{return {id:r.id,previous:r.previous_id,invoice:await decrypt(r)}}catch{return {id:r.id,invoice:null}}
  }));
  return {records,more:data.length>20};
 }
 async function previous(id){
  const {data,error}=await db.from(table).select('id,ciphertext,previous_id').eq('id',id).single();
  if(error||!data)throw Error('Revision unavailable');
  return {id:data.id,previous:data.previous_id,invoice:await decrypt(data)};
 }
 return {save,list,previous};
}

// Read only the uncompressed worksheet produced by this page's Excel exporter.
async function readInvoiceExport(file){
 if(file.size>8000000)throw Error('Too large');
 const raw=await file.arrayBuffer(),view=new DataView(raw),decoder=new TextDecoder();
 let xml='';
 for(let p=0;p+30<=raw.byteLength&&view.getUint32(p,true)===0x04034b50;){
  const len=view.getUint32(p+18,true),nameLen=view.getUint16(p+26,true);
  const start=p+30+nameLen+view.getUint16(p+28,true);
  if(start+len>raw.byteLength||view.getUint16(p+6,true)!==0||view.getUint16(p+8,true)!==0)throw Error('Invalid archive');
  if(decoder.decode(raw.slice(p+30,p+30+nameLen))==='xl/worksheets/sheet1.xml'){
   xml=decoder.decode(raw.slice(start,start+len));break;
  }
  p=start+len;
 }
 if(!xml||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Invalid sheet');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('Invalid XML');
 const values=new Map();
 for(const cell of doc.querySelectorAll('c')){
  values.set(cell.getAttribute('r'),(cell.querySelector('t,v')?.textContent||'').replace(/_x005F_x([0-9a-f]{4})_/gi,'_x$1_'));
 }
 return parseInvoiceCells(k=>values.get(k)||'');
}
function parseInvoiceCells(get){
 const val=k=>get(k).replace(/^[^:]*:\s*/,'').trim();
 const date=val('C3').match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
 if(get('A1')!=='THERAPY INVOICE'||!date||get('A17')!=='Patient Name:')throw Error('Not an invoice');
 const d={name:val('A3'),discipline:val('A4'),address:val('A5'),phone:val('A6'),email:val('A7'),
  agency:get('C5'),street:get('C6'),city:get('C7'),contact:get('C8'),date:date[3]+'-'+date[1]+'-'+date[2],visits:[]};
 const types=[11,12,13].map(n=>({label:get('A'+n),rate:Math.round(Number(get('C'+n))*100)}));
 const count=Number(get('B14'));
 if(!Number.isInteger(count)||count<1||count>3000)throw Error('Invalid count');
 for(let i=18;i<18+count;i++){
  const serial=Number(get('B'+i)),index=types.findIndex(t=>t.label===get('C'+i));
  if(!get('A'+i)||index<0||!Number.isInteger(serial)||serial<1||serial>2958465)throw Error('Invalid visit');
  d.visits.push({patient:get('A'+i),date:new Date((serial-25569)*86400000).toISOString().slice(0,10),index,notes:get('D'+i)});
 }
 d.types=summary(types,d.visits);d.total=d.types.reduce((n,t)=>n+t.due,0);
 if(d.total!==Math.round(Number(get('D14'))*100))throw Error('Totals do not match');
 return d;
}

function mount(host,user,today,db){
 const root=host.attachShadow({mode:'open'});
 const $=sel=>root.querySelector(sel);
 const field=(label,key,value='',type='text',attr='')=>'<label>'+label+'<input name="'+key+'" type="'+type+'" maxlength="80" value="'+value+'" '+attr+'></label>';
 root.innerHTML=`<style>
 :host{--fg:#132b45;--sub:#54677a;--bg:white;--edge:#d6dfe6;--tint:#f4f7fa;display:block;color:var(--fg);margin:18px 0 50px;font:14px/1.45 system-ui,sans-serif}
 :host([hidden]){display:none}
 :host-context([data-income-theme="dark"]){--fg:#f4f6fa;--sub:#bdcbd9;--bg:#17273a;--edge:#394e66;--tint:#112133;color-scheme:dark}
 *{box-sizing:border-box;min-width:0}h2,h3,p{margin:0}h2{font-size:24px;letter-spacing:-.6px}h3{font-size:17px}
 .hero,.bar,.actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.hero,.bar{justify-content:space-between}
 .hero{background:linear-gradient(110deg,#14283e,#224563);color:white;padding:20px 24px;border-radius:16px}
 .hero small{color:#efcf90;font-size:11px;font-weight:700;letter-spacing:1.5px}
 .hero strong{display:block;font-size:24px;font-variant-numeric:tabular-nums}.totals{display:flex;gap:26px}
 section,details,footer{background:var(--bg);border:1px solid var(--edge);border-radius:14px;padding:18px;margin-top:12px}
 summary{cursor:pointer;font-weight:700;font-size:16px}label{display:grid;gap:5px;color:var(--sub);font-size:12px;font-weight:650}
 input,select,button{font:inherit;color:var(--fg);border:1px solid var(--edge);border-radius:8px;background:var(--bg);padding:10px;min-height:42px}
 input,select{width:100%;font-size:14px;font-weight:450}
 button{font-weight:650;cursor:pointer}button:hover{border-color:#b38c47}button:focus-visible,input:focus,select:focus{outline:2px solid #bb9655;outline-offset:1px}
 .primary{background:#173453;color:white;border-color:#173453}.gold{background:#efd39d;color:#14283e;border-color:#d4b880}
 .cols,.rates,.visit{display:grid;gap:12px;margin-top:12px;align-items:end}
 .cols,.rates{grid-template-columns:repeat(3,minmax(0,1fr))}
 .rate{background:var(--tint);border-radius:10px;padding:12px;display:grid;grid-template-columns:minmax(0,1fr) 92px;gap:8px;align-items:end}
 .rate span{grid-column:1/-1;font-weight:650;font-variant-numeric:tabular-nums}
 .visit{grid-template-columns:24px 1.2fr 160px 1fr 1.4fr 42px;padding:10px 0;border-top:1px solid var(--edge)}
 .visit{align-items:start;row-gap:8px}
 .patient-entry{display:grid;gap:4px}
 .same-patient{justify-self:start;min-height:30px;padding:4px 8px;border:1px solid var(--edge);border-radius:7px;background:var(--tint);color:var(--fg);font-size:12px;line-height:1.35;text-align:left}
 .same-patient:not(:disabled):hover{border-color:#b38c47}
 .visit .same-patient:disabled{cursor:default;opacity:.5}
 @media(min-width:991px){.visit .remove{margin-top:22px}.visit b{margin-top:32px}}
 @media(max-width:990px){.visit .patient-entry{grid-column:1}.visit b{align-self:center}}
 @media(max-width:570px){.visit .patient-entry{grid-column:1/-1}.same-patient{min-height:36px}}
 .visit b{color:var(--sub)}.remove{font-size:18px;padding:4px}
 .muted{color:var(--sub);font-size:13px;margin:7px 0 0}#status{font-weight:600;margin-top:8px}#status.error{color:#b74b36}
 @media(max-width:990px){.rates{grid-template-columns:1fr}.rate{grid-template-columns:1fr 98px 1fr}.rate span{grid-column:auto;align-self:center}.cols{grid-template-columns:repeat(2,minmax(0,1fr))}.visit{grid-template-columns:1fr 1fr}.visit b{grid-column:1}.remove{grid-column:2;grid-row:1;justify-self:end;width:42px}}
 @media(max-width:570px){.cols,.visit{grid-template-columns:1fr}.visit label{grid-column:1/-1}.visit{grid-template-columns:1fr 44px}.rate{grid-template-columns:1fr 82px}.rate span{grid-column:1/-1}section,details,footer,.hero{padding:13px}input,select{font-size:16px}.actions{width:100%}.actions button{flex:1}}
 #archive article{border-top:1px solid var(--edge);padding:10px 0}
 .record{display:flex;align-items:center;gap:8px}
 .record button{padding:8px 12px}
 .record .summary{display:flex;align-items:center;flex:1;gap:14px;text-align:left;border:0;padding:9px 4px;flex-wrap:wrap}
 .summary::before{content:'›';font:22px/1 Arial;color:#b38c47}
 .summary[aria-expanded=true]::before{transform:rotate(90deg)}
 .summary span{font-size:13px;color:var(--sub)}
 .summary strong{margin-left:auto;font-size:16px;padding-right:10px}
 .record .summary:hover,.snapshot{background:var(--tint)}
 .snapshot{border-radius:10px;padding:14px;overflow-wrap:anywhere}
 .snapshot p{margin:3px 0}.snapshot .scroll{overflow:auto}
 .snapshot table{width:100%;border-collapse:collapse;margin-top:12px;background:var(--bg);font-size:13px;text-align:left}
 .snapshot th,.snapshot td{padding:9px;border-bottom:1px solid var(--edge);min-width:95px}
 .snapshot td:last-child{min-width:120px;white-space:pre-wrap}
 .snapshot th{background:#193752;color:white}
 #historyState{margin-bottom:12px}
 button:disabled{opacity:.6;cursor:wait}
 @media(max-width:690px){
  .record{gap:4px}.record button{font-size:12px;padding:6px}
  .record .summary{gap:5px;font-size:13px}.summary span{font-size:11px}
  .summary strong{font-size:13px;padding:0}.snapshot{padding:9px}
 }
 </style>
 <form autocomplete="off">
 <div class="hero"><div><small>HOME HEALTH</small><h2>Therapy Invoice</h2></div>
 <div class="totals"><div><small>VISITS</small><strong id="count">0</strong></div><div><small>TOTAL DUE</small><strong id="total">$0.00</strong></div></div></div>
 <section><h3>Therapist &amp; invoice date</h3><div class="cols">
 ${field('Name','name','','text','required')}${field('Discipline','discipline','PTA','text','required')}${field('Invoice date','date',today,'date','min="1900-01-01" max="9999-12-31" required')}
 ${field('Address','address')}${field('Phone','phone','','tel')}${field('Email','email','','email')}
 </div></section>
 <details><summary>Bill to · <span id="agencyName"></span></summary><div class="cols">
 ${field('Agency','agency','DNPT PHYSICAL THERAPY GROUP','text','required')}${field('Street','street','7534 San Rafael Dr.')}${field('City, state & ZIP','city','Buena Park, CA 90620')}${field('Agency phone','contact','P#(714)753-4471')}
 </div></details>
 <section><h3>Visit types &amp; rates</h3><div class="rates">
 ${['FU - Individual','FU - ALF',''].map((name,i)=>'<div class="rate"><label>'+(i===2?'Other type (optional)':'Visit type')+'<input name="type'+i+'" maxlength="36" value="'+name+'" '+(i<2?'required':'')+'></label>'+field('Rate ($)','rate'+i,['55','50',''][i],'number','min="0" max="99999" step="0.01"')+'<span></span></div>').join('')}
 </div></section>
 <section><div class="bar"><h3>Visit list</h3><button type="button" class="add">+ Add visit</button></div>
 <p class="muted">One row per visit. Only rows with a patient name and service date count toward payment.</p>
 <div id="rows"></div><button type="button" class="add">+ Add visit</button></section>
 <footer><div class="bar"><button type="button" id="clear">Clear invoice</button><div class="actions"><button type="button" id="saveEdit" hidden>Save changes</button><button type="button" class="primary" data-format="xlsx">Save &amp; download Excel</button><button type="button" class="gold" data-format="pdf">Save &amp; download PDF</button></div></div>
 <p class="muted">Downloading saves an encrypted copy to your account and starts a new invoice. Unsaved drafts clear on refresh. Use only with your agency’s approval for patient information.</p><p id="status" role="status"></p></footer>
 </form>
 <section id="archive">
  <div class="bar"><h3>Invoice history</h3><div class="actions"><input id="oldFile" type="file" hidden accept=".xlsx"><button type="button" id="importFile">Import Excel</button><button type="button" id="reloadHistory">Refresh</button></div></div>
  <p class="muted" id="historyState" role="status"></p>
  <div id="records"></div>
  <button type="button" id="moreHistory" hidden>Show more</button>
 </section>`;
 const form=$('form'),rows=$('#rows'),status=$('#status'),el=k=>form.elements.namedItem(k);
 const value=k=>el(k).value.trim();
 let dirty=false;
 // Keep invoice contact details separate from sign-in credentials.
 const fields=['name','discipline','address','phone','email'];
 const downloads=root.querySelectorAll('[data-format]');
 for(const b of downloads)b.disabled=true;
 $('#archive').inert=true;
 status.textContent='Loading therapist details…';
 async function loadDefaults(){
  try{
   const {data,error}=await db.from('tyc_invoice_therapists').select(fields.join(',')).eq('user_id',user.id).maybeSingle();
   if(error)throw error;
   if(!host.isConnected||!root.contains(form))return;
   const defaults=data||{name:user.user_metadata?.full_name||'',discipline:'PTA',email:user.email||''};
   for(const key of fields){
    const input=el(key);
    // Assigning defaultValue preserves any edits already made while loading.
    input.defaultValue=defaults[key]||'';
    input.setCustomValidity('');
   }
   status.textContent='';
   read();
  }catch{
   status.textContent='Therapist details unavailable. Enter your contact information before downloading.';
  }finally{
   for(const b of downloads)b.disabled=false;
   if(!closed)$('#archive').inert=false;
  }
 }
 loadDefaults();
 function add(after=null){
  const div=document.createElement('div');div.className='visit';
  div.innerHTML='<b></b><div class="patient-entry"><label>Patient name<input maxlength="80" required></label><button type="button" class="same-patient" disabled>+ Same patient</button></div><label>Date of service<input type="date" min="1900-01-01" max="9999-12-31" required></label><label>Visit type<select required></select></label><label>Notes (optional)<input maxlength="240"></label><button type="button" class="remove" aria-label="Remove visit">×</button>';
  if(after)after.after(div);else rows.append(div);
  return div;
 }
 function read(){
  const data=Object.fromEntries(['name','discipline','date','address','phone','email','agency','street','city','contact'].map(k=>[k,value(k)]));
  $('#agencyName').textContent=data.agency||'Agency';
  for(const key of ['name','discipline','agency'])el(key).setCustomValidity(data[key]?'':'Enter a value.');
  const types=[0,1,2].map(i=>({label:value('type'+i),rate:Math.round(Number(value('rate'+i))*100)}));
  const seen=new Set();
  types.forEach(({label},i)=>{
   const key=label.toLowerCase();
   el('type'+i).setCustomValidity(!key&&i<2?'Enter a visit type.':seen.has(key)?'Choose a distinct visit type.':'');
   el('rate'+i).required=!!label;
   if(i===2&&!label&&value('rate2'))el('type2').setCustomValidity('Name the additional visit type.');
   seen.add(key);
  });
  data.visits=[];
  [...rows.children].forEach((row,i)=>{
   const [patient,date,notes]=row.querySelectorAll('input'),select=row.querySelector('select');
   row.querySelector('b').textContent=i+1;
   const options=types.map(t=>t.label);
   if(select.dataset.options!==JSON.stringify(options)){
    const old=select.dataset.options?select.value:(select.dataset.initialType??'0');
    select.replaceChildren(...options.map((name,j)=>new Option(name||'Select type',String(j))));
    for(let j=0;j<3;j++)select.options[j].disabled=!options[j];
    select.value=options[old]?old:'';
    if(!options[old]){const prompt=new Option('Select type','');prompt.disabled=true;select.prepend(prompt);select.value='';}
    select.dataset.options=JSON.stringify(options);
   }
   row.querySelector('.same-patient').disabled=!patient.value.trim();
   patient.setCustomValidity(patient.value.trim()?'':'Enter a patient name.');
   if(patient.value.trim()&&date.value&&select.value!=='')data.visits.push({patient:patient.value.trim(),date:date.value,index:Number(select.value),notes:notes.value.trim()});
  });
  data.types=summary(types,data.visits);
  data.total=data.types.reduce((s,t)=>s+t.due,0);
  root.querySelectorAll('.rate span').forEach((span,i)=>{const t=data.types[i];span.textContent=t.count+' × '+usd(t.rate)+' = '+usd(t.due)});
  $('#count').textContent=data.visits.length;$('#total').textContent=usd(data.total);
  return data;
 }
 const history=invoiceArchive(db,user.id);
 const records=$('#records'),historyState=$('#historyState'),more=$('#moreHistory');
 const saveEdit=$('#saveEdit'),clear=$('#clear'),title=$('h2');
 let importing=false;
 let editing=null,retry=null,saving=false,closed=false,sequence=0;
 function node(tag,txt,cls){
  const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;
 }
 function action(label,run,cls){
  const b=node('button',label,cls);b.type='button';b.onclick=run;return b;
 }
 function download(data,id,ext,blob){
  const url=URL.createObjectURL(blob||(ext==='pdf'?pdf(data):excel(data)));
  const link=node('a');link.href=url;
  link.download='Therapy_Invoice_'+data.date+'_'+id.slice(0,8)+'.'+ext;
  root.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return link.download;
 }
 function resetInvoice(){
  form.reset();rows.replaceChildren();add();editing=null;importing=false;retry=null;dirty=false;
  saveEdit.hidden=true;clear.textContent='Clear invoice';title.textContent='Therapy Invoice';
  el('date').value=new Date().toLocaleDateString('sv-SE');
  status.textContent='';read();
 }
 function edit(record){
  if(saving||closed)return;
  if((dirty||editing||importing)&&!confirm('Replace the current draft with this invoice? Saved history will stay unchanged.'))return;
  resetInvoice();editing=record.id;importing=!editing;
  const data=record.invoice;
  for(const k of [...fields,'date','agency','street','city','contact'])el(k).value=data[k];
  data.types.forEach((t,i)=>{el('type'+i).value=t.label;el('rate'+i).value=t.label?String(t.rate/100):''});
  rows.replaceChildren();
  for(const v of data.visits){
   const row=add(),[patient,date,notes]=row.querySelectorAll('input');
   patient.value=v.patient;date.value=v.date;notes.value=v.notes;
  }
  read();
  data.visits.forEach((v,i)=>{rows.children[i].querySelector('select').value=String(v.index)});
  read();saveEdit.hidden=false;clear.textContent='Cancel edit';title.textContent='Edit invoice · '+dateUS(data.date);
  status.textContent='Save changes or download to update this invoice. Earlier versions stay in history.';
  saveEdit.textContent=importing?'Save to history':'Save changes';
  if(importing){
   title.textContent='Imported invoice · '+dateUS(data.date);
   status.textContent='Review the imported details before saving this as a new invoice.';
   dirty=true;
  }
  form.scrollIntoView({block:'start'});
 }
 function detailsOf(data){
  const box=node('div',undefined,'snapshot');
  box.append(node('p',data.name+' · '+data.discipline+' · '+data.email+' · '+data.phone),
   node('p',data.address),node('p','Bill to: '+[data.agency,data.street,data.city,data.contact].filter(Boolean).join(' · ')),
   node('p',data.types.filter(t=>t.label).map(t=>t.label+' — '+t.count+' × '+usd(t.rate)+' = '+usd(t.due)).join('   |   ')));
  const scroller=node('div',undefined,'scroll'),table=node('table'),header=node('tr');
  for(const h of ['Patient','Service date','Visit type','Rate','Notes'])header.append(node('th',h));
  table.append(header);
  for(const v of data.visits){
   const tr=node('tr'),t=data.types[v.index];
   for(const value of [v.patient,dateUS(v.date),t.label,usd(t.rate),v.notes])tr.append(node('td',value));
   table.append(tr);
  }
  scroller.append(table);box.append(scroller);return box;
 }
 function historyRow(record,old=false){
  const {id,invoice:data,previous}=record;
  const item=node('article');
  if(!data){item.textContent='Could not open this invoice. Refresh to retry.';return item}
  const line=node('div',undefined,'record'),body=node('div');
  body.hidden=true;body.id='invoice-'+id;
  const show=action('',()=>{
   body.hidden=!body.hidden;show.setAttribute('aria-expanded',String(!body.hidden));
   if(body.hidden){body.replaceChildren();return}
   body.append(detailsOf(data));
   if(previous){
    const back=action('Show previous version',async()=>{
     back.disabled=true;
     try{
      const older=await history.previous(previous);
      if(!closed&&back.isConnected)back.replaceWith(historyRow(older,true));
     }catch{back.disabled=false;back.textContent='Retry previous version'}
    });
    body.append(back);
   }
  },'summary');
  show.setAttribute('aria-expanded','false');show.setAttribute('aria-controls',body.id);
  show.append(node('b',dateUS(data.date)),node('span',(old?'Previous version':previous?'Invoice · Revised':'Invoice')+' · '+data.visits.length+(data.visits.length===1?' visit':' visits')),node('strong',usd(data.total)));
  line.append(show);
  if(!old)line.append(action('Edit',()=>edit(record)));
  for(const ext of ['xlsx','pdf']){
   const label=ext==='pdf'?'PDF':'Excel';
   const b=action(label,()=>{
    try{download(data,id,ext)}catch{historyState.textContent='Download failed. Retry or choose the other format.'}
   },ext==='pdf'?'gold':'primary');
   b.setAttribute('aria-label','Download '+label+' · '+dateUS(data.date));line.append(b);
  }
  item.append(line,body);return item;
 }
 async function refresh(append=false){
  const request=++sequence;
  historyState.textContent='Loading history…';more.disabled=true;
  try{
   const result=await history.list(append?records.children.length:0);
   if(closed||sequence!==request)return;
   if(!append)records.replaceChildren();
   for(const record of result.records){
    if(!records.querySelector('#invoice-'+record.id))records.append(historyRow(record));
   }
   more.hidden=!result.more;
   historyState.textContent=records.children.length?'Select a date to view visits and earlier versions.':'No saved invoices yet.';
  }catch{
   if(!closed&&sequence===request)historyState.textContent='History could not load. Refresh to retry.';
  }finally{if(request===sequence)more.disabled=false}
 }
 $('#importFile').onclick=()=>$('#oldFile').click();
 $('#oldFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
   const invoice=await readInvoiceExport(file);
   if(!closed&&!saving)edit({id:null,invoice});
  }catch{
   historyState.textContent='Choose an original Excel download from this page, before opening and resaving it in Excel.';
  }
 };
 $('#reloadHistory').onclick=()=>refresh();more.onclick=()=>refresh(true);
 refresh();

 function change(){dirty=true;status.textContent='';read();}
 form.addEventListener('input',change);
 form.addEventListener('change',change);
 form.addEventListener('submit',e=>e.preventDefault());
 form.addEventListener('invalid',e=>{const box=e.target.closest('details');if(box)box.open=true;},true);
 form.addEventListener('click',async e=>{
  if(saving||closed)return;
  const b=e.target.closest('button');if(!b)return;
  if(b.matches('.add')){const row=add();change();row.querySelector('input').focus();return;}
  if(b.matches('.same-patient')){
   const source=b.closest('.visit'),name=source.querySelector('input').value;
   if(!name.trim())return;
   const row=add(source);
   row.querySelector('input').value=name;
   // Carry over the type, leaving the service date and notes empty.
   const type=row.querySelector('select');
   type.dataset.initialType=source.querySelector('select').value;
   change();
   row.querySelector('input[type=date]').focus();
   return;
  }
  if(b.matches('.remove')){
   const row=b.closest('.visit');
   if([...row.querySelectorAll('input')].some(x=>x.value)&&!confirm('Remove this visit?'))return;
   row.remove();if(!rows.children.length)add();change();return;
  }
  if(b.id==='clear'){
   if(dirty&&!confirm('Discard the current draft? Saved invoices will stay in history.'))return;
   resetInvoice();return;
  }
  const ext=b.dataset.format;if(!ext&&b!==saveEdit)return;
  const data=read();if(!form.reportValidity()||!data.visits.length)return;
  saving=true;form.inert=true;status.className='';status.textContent='Saving invoice…';
  let saved=false;
  try{
   const snapshot=JSON.stringify(data);
   if(!retry||retry.snapshot!==snapshot)retry={snapshot,id:crypto.randomUUID()};
   const id=retry.id;
   const blob=ext?(ext==='pdf'?pdf(data):excel(data)):null;
   await history.save(id,data,editing);
   if(closed)return;
   saved=true;
   resetInvoice();
   const link=ext?download(data,id,ext,blob):'Changes saved';
   status.textContent=link+' · '+data.visits.length+' visits · '+usd(data.total)+' · Saved in history.';
  }catch(error){
   if(closed)return;
   status.className='error';
   status.textContent=saved?'Saved in history. Download the file again below.':
    error.message==='Revision conflict'?'This invoice has a newer version. Your draft is still here. Check the latest version below.':
    'Could not confirm the save. Your draft is still here. Check history or retry.';
  }finally{
   form.inert=false;saving=false;
   if(!closed)refresh();
  }
 });
 const warn=e=>{if(dirty||saving){e.preventDefault();e.returnValue=''}};
 window.addEventListener('beforeunload',warn);
 add();read();
 return ()=>{closed=true;window.removeEventListener('beforeunload',warn);root.replaceChildren();};
}

// Sanitized DNPT workbook layout; no personal data or document properties.
const template={
 "xl/theme/theme1.xml": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\r\n<a:theme xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" name=\"Sheets\"><a:themeElements><a:clrScheme name=\"Sheets\"><a:dk1><a:srgbClr val=\"000000\"/></a:dk1><a:lt1><a:srgbClr val=\"FFFFFF\"/></a:lt1><a:dk2><a:srgbClr val=\"000000\"/></a:dk2><a:lt2><a:srgbClr val=\"FFFFFF\"/></a:lt2><a:accent1><a:srgbClr val=\"4285F4\"/></a:accent1><a:accent2><a:srgbClr val=\"EA4335\"/></a:accent2><a:accent3><a:srgbClr val=\"FBBC04\"/></a:accent3><a:accent4><a:srgbClr val=\"34A853\"/></a:accent4><a:accent5><a:srgbClr val=\"FF6D01\"/></a:accent5><a:accent6><a:srgbClr val=\"46BDC6\"/></a:accent6><a:hlink><a:srgbClr val=\"1155CC\"/></a:hlink><a:folHlink><a:srgbClr val=\"1155CC\"/></a:folHlink></a:clrScheme><a:fontScheme name=\"Sheets\"><a:majorFont><a:latin typeface=\"Arial\"/><a:ea typeface=\"Arial\"/><a:cs typeface=\"Arial\"/></a:majorFont><a:minorFont><a:latin typeface=\"Arial\"/><a:ea typeface=\"Arial\"/><a:cs typeface=\"Arial\"/></a:minorFont></a:fontScheme><a:fmtScheme name=\"Office\"><a:fillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"110000\"/><a:satMod val=\"105000\"/><a:tint val=\"67000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"105000\"/><a:satMod val=\"103000\"/><a:tint val=\"73000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"105000\"/><a:satMod val=\"109000\"/><a:tint val=\"81000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:satMod val=\"103000\"/><a:lumMod val=\"102000\"/><a:tint val=\"94000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:satMod val=\"110000\"/><a:lumMod val=\"100000\"/><a:shade val=\"100000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"99000\"/><a:satMod val=\"120000\"/><a:shade val=\"78000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill></a:fillStyleLst><a:lnStyleLst><a:ln w=\"6350\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln><a:ln w=\"12700\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln><a:ln w=\"19050\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst><a:outerShdw blurRad=\"57150\" dist=\"19050\" dir=\"5400000\" algn=\"ctr\" rotWithShape=\"0\"><a:srgbClr val=\"000000\"><a:alpha val=\"63000\"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"><a:tint val=\"95000\"/><a:satMod val=\"170000\"/></a:schemeClr></a:solidFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:tint val=\"93000\"/><a:satMod val=\"150000\"/><a:shade val=\"98000\"/><a:lumMod val=\"102000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:tint val=\"98000\"/><a:satMod val=\"130000\"/><a:shade val=\"90000\"/><a:lumMod val=\"103000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:shade val=\"63000\"/><a:satMod val=\"120000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>",
 "xl/worksheets/sheet1.xml": "<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetPr><outlinePr summaryBelow=\"1\" summaryRight=\"1\"/><pageSetUpPr fitToPage=\"1\"/></sheetPr><dimension ref=\"A1:D38\"/><sheetViews><sheetView tabSelected=\"1\" workbookViewId=\"0\"><selection activeCell=\"C12\" sqref=\"C12\"/></sheetView></sheetViews><sheetFormatPr baseColWidth=\"10\" defaultColWidth=\"12.6640625\" defaultRowHeight=\"15.75\" customHeight=\"1\"/><cols><col width=\"25.1640625\" customWidth=\"1\" style=\"29\" min=\"1\" max=\"1\"/><col width=\"21.5\" customWidth=\"1\" style=\"29\" min=\"2\" max=\"2\"/><col width=\"33.5\" customWidth=\"1\" style=\"29\" min=\"3\" max=\"3\"/><col width=\"16.83203125\" customWidth=\"1\" style=\"29\" min=\"4\" max=\"4\"/><col width=\"7.6640625\" customWidth=\"1\" style=\"29\" min=\"5\" max=\"6\"/><col width=\"8.6640625\" customWidth=\"1\" style=\"29\" min=\"7\" max=\"26\"/></cols><sheetData>ROWS</sheetData><mergeCells count=\"13\"><mergeCell ref=\"A4:B4\"/><mergeCell ref=\"A2:B2\"/><mergeCell ref=\"C6:D6\"/><mergeCell ref=\"C3:D3\"/><mergeCell ref=\"C2:D2\"/><mergeCell ref=\"C5:D5\"/><mergeCell ref=\"A5:B5\"/><mergeCell ref=\"C9:D9\"/><mergeCell ref=\"A9:B9\"/><mergeCell ref=\"A8:B8\"/><mergeCell ref=\"A3:B3\"/><mergeCell ref=\"C8:D8\"/><mergeCell ref=\"C4:D4\"/></mergeCells><dataValidations count=\"1\"><dataValidation sqref=\"B18:B38\" showDropDown=\"1\" showInputMessage=\"0\" showErrorMessage=\"0\" allowBlank=\"1\" type=\"custom\"><formula1>OR(NOT(ISERROR(DATEVALUE(B18))), AND(ISNUMBER(B18), LEFT(CELL(\"format\", B18))=\"D\"))</formula1></dataValidation></dataValidations><pageMargins left=\"0.7\" right=\"0.7\" top=\"0.75\" bottom=\"0.75\" header=\"0\" footer=\"0\"/><pageSetup orientation=\"landscape\" fitToWidth=\"1\" fitToHeight=\"PAGES\" paperSize=\"1\"/><tableParts count=\"1\"><tablePart xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\" r:id=\"rId1\"/></tableParts></worksheet>",
 "xl/tables/table1.xml": "<table id=\"1\" name=\"VISIT_LIST\" displayName=\"VISIT_LIST\" ref=\"A17:D38\" headerRowCount=\"1\" xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><tableColumns count=\"4\"><tableColumn id=\"1\" name=\"Patient Name:\"/><tableColumn id=\"2\" name=\"Date of Service:\"/><tableColumn id=\"3\" name=\"Visit Type:\"/><tableColumn id=\"4\" name=\"Notes\"/></tableColumns><tableStyleInfo name=\"PTA Invoice-style\" showFirstColumn=\"1\" showLastColumn=\"1\" showRowStripes=\"1\" showColumnStripes=\"0\"/></table>",
 "xl/worksheets/_rels/sheet1.xml.rels": "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/table\" Target=\"/xl/tables/table1.xml\" Id=\"rId1\"/></Relationships>",
 "xl/styles.xml": "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><numFmts count=\"2\"><numFmt numFmtId=\"164\" formatCode=\"&quot;$&quot;#,##0_);[Red]\\(&quot;$&quot;#,##0\\)\"/><numFmt numFmtId=\"165\" formatCode=\"&quot;$&quot;#,##0.00\"/></numFmts><fonts count=\"13\"><font><name val=\"Arial\"/><color rgb=\"FF000000\"/><sz val=\"10\"/><scheme val=\"minor\"/></font><font><name val=\"&quot;Century Gothic&quot;\"/><b val=\"1\"/><color rgb=\"FF000000\"/><sz val=\"24\"/></font><font><name val=\"&quot;Century Gothic&quot;\"/><b val=\"1\"/><color rgb=\"FF000000\"/><sz val=\"20\"/></font><font><name val=\"Arial\"/><family val=\"2\"/><color theme=\"1\"/><sz val=\"10\"/><scheme val=\"minor\"/></font><font><name val=\"&quot;Century Gothic&quot;\"/><color rgb=\"FF000000\"/><sz val=\"11\"/></font><font><name val=\"&quot;Century Gothic&quot;\"/><b val=\"1\"/><color rgb=\"FF000000\"/><sz val=\"11\"/></font><font><name val=\"&quot;Century Gothic&quot;\"/><b val=\"1\"/><color rgb=\"FF000000\"/><sz val=\"12\"/></font><font><name val=\"Century Gothic\"/><family val=\"1\"/><color theme=\"1\"/><sz val=\"11\"/></font><font><name val=\"Arial\"/><family val=\"2\"/><b val=\"1\"/><color theme=\"1\"/><sz val=\"20\"/><scheme val=\"minor\"/></font><font><name val=\"Arial\"/><family val=\"2\"/><b val=\"1\"/><color theme=\"0\"/><sz val=\"15\"/><scheme val=\"minor\"/></font><font><name val=\"Arial\"/><family val=\"2\"/><b val=\"1\"/><color theme=\"1\"/><sz val=\"12\"/><scheme val=\"minor\"/></font><font><name val=\"Arial\"/><family val=\"2\"/><b val=\"1\"/><color theme=\"0\"/><sz val=\"13\"/><scheme val=\"minor\"/></font><font><name val=\"Arial\"/><family val=\"2\"/><b val=\"1\"/><color theme=\"1\"/><sz val=\"13\"/><scheme val=\"minor\"/></font></fonts><fills count=\"4\"><fill><patternFill/></fill><fill><patternFill patternType=\"gray125\"/></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFD0E0E3\"/><bgColor rgb=\"FFD0E0E3\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor theme=\"4\"/><bgColor theme=\"4\"/></patternFill></fill></fills><borders count=\"14\"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF000000\"/></left><right style=\"thin\"><color rgb=\"FF000000\"/></right><top style=\"thin\"><color rgb=\"FF000000\"/></top><bottom style=\"thin\"><color rgb=\"FF000000\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF3E4791\"/></left><right style=\"thin\"><color rgb=\"FF535FC1\"/></right><top style=\"thin\"><color rgb=\"FF3E4791\"/></top><bottom style=\"thin\"><color rgb=\"FF3E4791\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF535FC1\"/></left><right style=\"thin\"><color rgb=\"FF535FC1\"/></right><top style=\"thin\"><color rgb=\"FF3E4791\"/></top><bottom style=\"thin\"><color rgb=\"FF3E4791\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF535FC1\"/></left><right style=\"thin\"><color rgb=\"FF3E4791\"/></right><top style=\"thin\"><color rgb=\"FF3E4791\"/></top><bottom style=\"thin\"><color rgb=\"FF3E4791\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF3E4791\"/></left><right style=\"thin\"><color rgb=\"FFFFFFFF\"/></right><top style=\"thin\"><color rgb=\"FFFFFFFF\"/></top><bottom style=\"thin\"><color rgb=\"FFFFFFFF\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FFFFFFFF\"/></left><right style=\"thin\"><color rgb=\"FFFFFFFF\"/></right><top style=\"thin\"><color rgb=\"FFFFFFFF\"/></top><bottom style=\"thin\"><color rgb=\"FFFFFFFF\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FFFFFFFF\"/></left><right style=\"thin\"><color rgb=\"FF3E4791\"/></right><top style=\"thin\"><color rgb=\"FFFFFFFF\"/></top><bottom style=\"thin\"><color rgb=\"FFFFFFFF\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF3E4791\"/></left><right style=\"thin\"><color rgb=\"FFF6F8F9\"/></right><top style=\"thin\"><color rgb=\"FFF6F8F9\"/></top><bottom style=\"thin\"><color rgb=\"FFF6F8F9\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FFF6F8F9\"/></left><right style=\"thin\"><color rgb=\"FFF6F8F9\"/></right><top style=\"thin\"><color rgb=\"FFF6F8F9\"/></top><bottom style=\"thin\"><color rgb=\"FFF6F8F9\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FFF6F8F9\"/></left><right style=\"thin\"><color rgb=\"FF3E4791\"/></right><top style=\"thin\"><color rgb=\"FFF6F8F9\"/></top><bottom style=\"thin\"><color rgb=\"FFF6F8F9\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF3E4791\"/></left><right style=\"thin\"><color rgb=\"FFFFFFFF\"/></right><top style=\"thin\"><color rgb=\"FFFFFFFF\"/></top><bottom style=\"thin\"><color rgb=\"FF3E4791\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FFFFFFFF\"/></left><right style=\"thin\"><color rgb=\"FFFFFFFF\"/></right><top style=\"thin\"><color rgb=\"FFFFFFFF\"/></top><bottom style=\"thin\"><color rgb=\"FF3E4791\"/></bottom><diagonal/></border><border><left style=\"thin\"><color rgb=\"FFFFFFFF\"/></left><right style=\"thin\"><color rgb=\"FF3E4791\"/></right><top style=\"thin\"><color rgb=\"FFFFFFFF\"/></top><bottom style=\"thin\"><color rgb=\"FF3E4791\"/></bottom><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"51\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\"/></xf><xf numFmtId=\"0\" fontId=\"2\" fillId=\"2\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"2\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"9\" fillId=\"3\" borderId=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"10\" fillId=\"2\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"164\" fontId=\"3\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"11\" fillId=\"3\" borderId=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"12\" fillId=\"0\" borderId=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"164\" fontId=\"12\" fillId=\"0\" borderId=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"2\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\" vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"3\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\" vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"4\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\" vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"5\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"14\" fontId=\"3\" fillId=\"0\" borderId=\"6\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"6\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"7\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"8\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"14\" fontId=\"3\" fillId=\"0\" borderId=\"9\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"9\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"10\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"11\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"14\" fontId=\"3\" fillId=\"0\" borderId=\"12\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"12\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"13\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"4\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"5\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"4\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"4\" fillId=\"0\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\"/></xf><xf numFmtId=\"0\" fontId=\"5\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"6\" fillId=\"0\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\"/></xf><xf numFmtId=\"0\" fontId=\"6\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"7\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"8\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"164\" fontId=\"3\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"164\" fontId=\"12\" fillId=\"0\" borderId=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"5\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\" applyAlignment=\"1\"><alignment wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"5\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"6\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"7\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"1\" shrinkToFit=\"0\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"8\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"9\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"10\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"1\" shrinkToFit=\"0\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"11\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"12\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"0\" borderId=\"13\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" wrapText=\"1\" shrinkToFit=\"0\"/></xf><xf numFmtId=\"0\" fontId=\"10\" fillId=\"2\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\" applyAlignment=\"1\"><alignment wrapText=\"0\" shrinkToFit=\"1\"/></xf><xf numFmtId=\"165\" fontId=\"3\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"165\" fontId=\"12\" fillId=\"0\" borderId=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles><dxfs count=\"3\"><dxf><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFF6F8F9\"/><bgColor rgb=\"FFF6F8F9\"/></patternFill></fill></dxf><dxf><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFFFFFFF\"/><bgColor rgb=\"FFFFFFFF\"/></patternFill></fill></dxf><dxf><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FF535FC1\"/><bgColor rgb=\"FF535FC1\"/></patternFill></fill></dxf></dxfs><tableStyles count=\"1\" defaultTableStyle=\"TableStyleMedium9\" defaultPivotStyle=\"PivotStyleLight16\"><tableStyle name=\"PTA Invoice-style\" pivot=\"0\" count=\"3\"><tableStyleElement type=\"headerRow\" dxfId=\"2\"/><tableStyleElement type=\"firstRowStripe\" dxfId=\"1\"/><tableStyleElement type=\"secondRowStripe\" dxfId=\"0\"/></tableStyle></tableStyles><colors><indexedColors><rgbColor rgb=\"00000000\"/><rgbColor rgb=\"00FFFFFF\"/><rgbColor rgb=\"00FF0000\"/><rgbColor rgb=\"0000FF00\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00000000\"/><rgbColor rgb=\"00FFFFFF\"/><rgbColor rgb=\"00FF0000\"/><rgbColor rgb=\"0000FF00\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00800000\"/><rgbColor rgb=\"00008000\"/><rgbColor rgb=\"00000080\"/><rgbColor rgb=\"00808000\"/><rgbColor rgb=\"00800080\"/><rgbColor rgb=\"00008080\"/><rgbColor rgb=\"00C0C0C0\"/><rgbColor rgb=\"00808080\"/><rgbColor rgb=\"009999FF\"/><rgbColor rgb=\"00993366\"/><rgbColor rgb=\"00FFFFCC\"/><rgbColor rgb=\"00CCFFFF\"/><rgbColor rgb=\"00660066\"/><rgbColor rgb=\"00FF8080\"/><rgbColor rgb=\"000066CC\"/><rgbColor rgb=\"00CCCCFF\"/><rgbColor rgb=\"00000080\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00800080\"/><rgbColor rgb=\"00800000\"/><rgbColor rgb=\"00008080\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"0000CCFF\"/><rgbColor rgb=\"00CCFFFF\"/><rgbColor rgb=\"00CCFFCC\"/><rgbColor rgb=\"00FFFF99\"/><rgbColor rgb=\"0099CCFF\"/><rgbColor rgb=\"00FF99CC\"/><rgbColor rgb=\"00CC99FF\"/><rgbColor rgb=\"00FFCC99\"/><rgbColor rgb=\"003366FF\"/><rgbColor rgb=\"0033CCCC\"/><rgbColor rgb=\"0099CC00\"/><rgbColor rgb=\"00FFCC00\"/><rgbColor rgb=\"00FF9900\"/><rgbColor rgb=\"00FF6600\"/><rgbColor rgb=\"00666699\"/><rgbColor rgb=\"00969696\"/><rgbColor rgb=\"00003366\"/><rgbColor rgb=\"00339966\"/><rgbColor rgb=\"00003300\"/><rgbColor rgb=\"00333300\"/><rgbColor rgb=\"00993300\"/><rgbColor rgb=\"00993366\"/><rgbColor rgb=\"00333399\"/><rgbColor rgb=\"00333333\"/></indexedColors></colors></styleSheet>",
 "_rels/.rels": "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\" Id=\"rId1\"/></Relationships>",
 "xl/workbook.xml": "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><workbookPr/><bookViews><workbookView visibility=\"visible\" minimized=\"0\" showHorizontalScroll=\"1\" showVerticalScroll=\"1\" showSheetTabs=\"1\" xWindow=\"34080\" yWindow=\"2940\" windowWidth=\"34720\" windowHeight=\"23960\" tabRatio=\"600\" firstSheet=\"0\" activeTab=\"0\" autoFilterDateGrouping=\"1\"/></bookViews><sheets><sheet xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\" name=\"PTA Invoice\" sheetId=\"1\" state=\"visible\" r:id=\"rId1\"/></sheets><definedNames><definedName name=\"NamedRange1\" localSheetId=\"0\">'PTA Invoice'!$A$1:$C$8</definedName></definedNames><calcPr calcId=\"191029\" fullCalcOnLoad=\"1\"/></workbook>",
 "xl/_rels/workbook.xml.rels": "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"/xl/worksheets/sheet1.xml\" Id=\"rId1\"/><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\" Id=\"rId2\"/><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme\" Target=\"theme/theme1.xml\" Id=\"rId3\"/></Relationships>",
 "[Content_Types].xml": "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/><Override PartName=\"/xl/theme/theme1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.theme+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/tables/table1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/></Types>"
};
window.TherapyInvoice={mount};
})();
