/* Mobile editor v7: first tap outside image dismisses menu without keyboard. */
/* Compact mobile editor v6: collapsible tools, single top action bar. */
/* Mobile image tap v5: dismiss text keyboard on image selection. */
/* Editor exit v4: return to the published story being edited. */
/* Mobile image menu v3: Edit / Crop / Replace / Delete; anchored to selected image. */
/* Inline PTA BLOG admin editor. Security is enforced by Supabase RLS. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const access=$('blog-admin-controls'),dialog=$('blog-editor-dialog');
 if(!access||!dialog)return;
 const form=$('blog-editor-form'),list=$('blog-editor-list'),msg=$('blog-editor-message'),body=$('blog-editor-body');
 let db=null,admin=false,editing=null,entries=[],busy=false,editingPublished=false;
 let bodyUploading=0,editorGeneration=0,loadingStoryId=null;
 const topSave=$('blog-editor-top-save');
 const validImage={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'};
 const node=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n};
 const setMessage=(message,error=false)=>{msg.textContent=message;msg.classList.toggle('error',error)};
 const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 let coverUploading=false,coverPreviewObject=null;
 function showCover(url,message,kind='neutral'){
  const state=$('blog-editor-cover-state'),preview=$('blog-editor-cover-preview'),label=$('blog-editor-cover-status'),hint=$('blog-editor-cover-hint');
  if(!state)return;
  state.dataset.state=kind;label.textContent=message;
  hint.textContent=kind==='saved'?'Cover saved to this article. / 게시글 커버에 저장 완료.'
   :kind==='ready'?'Upload finished. Click Publish / Save Draft to save this cover with your story. / 게시글 저장 버튼을 눌러 주세요.'
   :kind==='uploading'?'Uploading image to storage. Keep this editor open. / 이미지 업로드 중입니다.'
   :kind==='error'?'Please try selecting the image again. / 이미지를 다시 선택해 주세요.'
   :'The cover appears only on listing and related story cards, not inside the post. / 커버는 목록과 관련 글 카드에서만 보입니다.';
  if(url){preview.src=url;preview.hidden=false;}
  else{preview.removeAttribute('src');preview.hidden=true;}
 }
 function clearCoverObject(){if(coverPreviewObject){URL.revokeObjectURL(coverPreviewObject);coverPreviewObject=null;}}
 function showStoredCover(){
  clearCoverObject();
  const value=$('blog-editor-cover').value.trim();
  showCover(value,value?'Current cover image / 현재 커버 이미지':'No cover image selected',value?'saved':'neutral');
 }

 function reset(){
  ++editorGeneration;loadingStoryId=null;
  editing=null;editingPublished=false;if(topSave)topSave.hidden=true;form.reset();$('blog-editor-featured').checked=false;setBody('');$('blog-editor-id').value='';$('blog-editor-date').value=today();
  $('blog-editor-heading').textContent='Create a Story';
  $('blog-editor-delete').hidden=true;$('blog-editor-preview').hidden=true;
  list.hidden=true;setMessage('');
  $('blog-editor-cover-image').value='';$('blog-editor-image').value='';showStoredCover();
  dialog.dispatchEvent(new Event('tyc-blog-loaded'));
 }
 function fill(post){
  ++editorGeneration;loadingStoryId=null;
  editing=post.id;editingPublished=!!post.published;if(topSave)topSave.hidden=false;$('blog-editor-id').value=post.id;
  $('blog-editor-title').value=post.title||'';$('blog-editor-date').value=post.date||today();
  const select=$('blog-editor-category');
  if(![...select.options].some(o=>o.value===post.category))select.add(new Option(post.category,post.category));
  select.value=post.category;
  $('blog-editor-summary').value=post.summary||'';
  $('blog-editor-featured').checked=!!post.is_featured;
  $('blog-editor-cover').value=post.cover||'';
  $('blog-editor-cover-image').value='';showStoredCover();
  setBody(post.body||'');
  $('blog-editor-heading').textContent='Edit Existing Story';
  $('blog-editor-delete').hidden=false;
  $('blog-editor-preview').hidden=true;list.hidden=true;
  setMessage(post.published?'Editing a published story. Save Draft will temporarily unpublish it.':'This story is currently a draft.');
  dialog.dispatchEvent(new Event('tyc-blog-loaded'));
 }
 const rich=$('blog-editor-rich'), sourceLabel=$('blog-editor-source-label'), sourceToggle=$('blog-editor-source-toggle');
 let editingHtml=false,savedFontRange=null;
 const allowedFonts=['Arial','Noto Sans KR','Georgia','Times New Roman','Verdana','Trebuchet MS','Tahoma','Courier New'];
 function validCSSColor(raw){
  const value=String(raw||'').trim();
  if(/^#[\da-f]{6}$/i.test(value))return value;
  const rgb=value.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
  if(rgb&&rgb.slice(1).every(n=>Number(n)<=255))return 'rgb('+rgb.slice(1).map(Number).join(', ')+')';
  return '';
 }
 const allowedTags=new Set(['P','DIV','BR','H2','H3','H4','STRONG','B','EM','I','U','S','UL','OL','LI','BLOCKQUOTE','A','IMG','HR','PRE','CODE','SPAN','FONT']);
 const blockedTags=new Set(['SCRIPT','STYLE','IFRAME','SVG','FORM','OBJECT','EMBED','VIDEO','AUDIO','META','LINK','INPUT','BUTTON','TEMPLATE']);
 const escapeHTML=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 function safeLink(raw,image=false){
  try{
   if(!raw)return '';
   const u=new URL(raw,location.href);
   if(!['https:','http:'].includes(u.protocol))return '';
   return u.href;
  }catch{return ''}
 }
/* Normalize visual-editor blank lines after the existing HTML sanitizer. */
function normalizePostSpacing(root){
 const blankBlock=el=>el.nodeType===1&&/^(P|DIV)$/.test(el.tagName)&&!el.textContent.replace(/[\s\u00a0\u200b\ufeff]/g,'')&&!el.querySelector('img,hr,pre,code,ul,ol,li,blockquote,h2,h3,h4')&&(!el.querySelector('p,div')||Array.from(el.querySelectorAll('p,div')).every(x=>!x.textContent.trim()));
 function visit(parent){
  if(parent.nodeType===1&&/^(PRE|CODE)$/.test(parent.tagName))return;
  for(const child of Array.from(parent.children||[]))visit(child);
  let previousBlank=false,brRun=0;
  for(const child of Array.from(parent.childNodes)){
   if(child.nodeType===3&&!child.textContent.trim())continue;
   if(blankBlock(child)){
    if(previousBlank){child.remove();continue;}
    child.replaceChildren(document.createElement('br'));
    child.classList.add('tyc-blank-line');
    previousBlank=true;brRun=0;continue;
   }
   if(child.nodeType===1&&child.tagName==='BR'){
    if(++brRun>2)child.remove();
    previousBlank=false;continue;
   }
   previousBlank=false;brRun=0;
  }
 }
 visit(root);return root;
}
 function cleanFragment(html){
  const parsed=new DOMParser().parseFromString(String(html||''),'text/html');
  function clean(item){
   if(item.nodeType===Node.TEXT_NODE)return document.createTextNode(item.textContent);
   if(item.nodeType!==Node.ELEMENT_NODE)return document.createDocumentFragment();
   if(blockedTags.has(item.tagName))return document.createDocumentFragment();
   const tag=allowedTags.has(item.tagName)?item.tagName.toLowerCase():null;
   if(!tag){
    const frag=document.createDocumentFragment();
    for(const c of [...item.childNodes])frag.append(clean(c));
    return frag;
   }
   const out=document.createElement(tag==='font'?'span':tag);
   // Allow only bounded font sizes; never keep arbitrary styles or attributes.
   if(tag==='font'){
    const step=Number(item.getAttribute('size'));
    const px=({1:11,2:13,3:15,4:19,5:24,6:30,7:36})[step];
    if(px)out.style.fontSize=px+'px';
   }
   if(tag==='span'||tag==='font'){
    const size=item.style.fontSize;
    if(/^(1[0-9]|2[0-9]|3[0-6])px$/.test(size))out.style.fontSize=size;
   }
   // Persist only bounded, user-chosen text styles; discard all other CSS.
   const face=item.style.fontFamily.replace(/['"]/g,'').trim()||(tag==='font'?item.getAttribute('face'):'')||'';
   if(allowedFonts.includes(face))out.style.fontFamily=face;
   const ink=validCSSColor(item.style.color||(tag==='font'?item.getAttribute('color'):null));
   if(ink)out.style.color=ink;
   const background=validCSSColor(item.style.backgroundColor);
   if(background)out.style.backgroundColor=background;
   const weight=item.style.fontWeight;
   if(weight==='bold'||(Number.isFinite(Number(weight))&&Number(weight)>=600))out.style.fontWeight='bold';
   if(item.style.fontStyle==='italic')out.style.fontStyle='italic';
   const decoration=item.style.textDecorationLine||item.style.textDecoration||'';
   const lines=[];
   if(decoration.includes('underline'))lines.push('underline');
   if(decoration.includes('line-through'))lines.push('line-through');
   if(lines.length)out.style.textDecoration=lines.join(' ');
   const align=item.style.textAlign;
   if(['p','div','h2','h3','h4','blockquote','ul','ol','li'].includes(tag)
       &&['left','center','right','justify'].includes(align))out.style.textAlign=align;
   if(tag==='a'){
    const href=safeLink(item.getAttribute('href'));
    if(href){out.href=href;out.rel='noopener noreferrer';out.target='_blank';}
   }
   if(tag==='img'){
    const src=safeLink(item.getAttribute('src'),true);
    if(!src)return document.createDocumentFragment();
    out.src=src;out.alt=(item.getAttribute('alt')||'').slice(0,180);out.loading='lazy';
    const mediaAlign=item.getAttribute('data-tyc-align');
    if(['left','center','right'].includes(mediaAlign))out.setAttribute('data-tyc-align',mediaAlign);
    // Preserve editor-selected image/GIF width, but never arbitrary CSS.
    const width=item.style.width;
    if(/^\d{2,4}px$/.test(width)){
     const pixels=Number.parseInt(width,10);
     if(pixels>=80&&pixels<=1600)out.style.width=pixels+'px';
    }
   }
   for(const c of [...item.childNodes])out.append(clean(c));
   return out;
  }
  const fragment=document.createDocumentFragment();
  for(const c of [...parsed.body.childNodes])fragment.append(clean(c));
  return normalizePostSpacing(fragment);
 }
 function cleanHTML(html){const wrapper=document.createElement('div');wrapper.append(cleanFragment(html));return wrapper.innerHTML;}
 function normalizePlain(raw){
  const value=raw.trim();
  if(!value)return '';
  if(/<(p|h[2-4]|div|img|ul|ol|blockquote|br|span|font)\b/i.test(value))return value;
  return value.replace(/\r\n?/g,'\n').split('\n').map(part=>'<p>'+(part.trim()?escapeHTML(part):'<br>')+'</p>').join('');
 }
 function setBody(html){
  savedFontRange=null;
  editingHtml=false;sourceLabel.hidden=true;rich.hidden=false;
  sourceToggle.textContent='HTML 보기';sourceToggle.setAttribute('aria-pressed','false');
  const sanitized=cleanHTML(normalizePlain(String(html||'')));
  rich.replaceChildren(cleanFragment(sanitized));
  body.value=sanitized;
  $('blog-editor-preview').hidden=true;
 }
 function getBody(){
  const html=editingHtml?body.value:rich.innerHTML;
  return cleanHTML(normalizePlain(html));
 }
 function toggleHtml(){
  if(bodyUploading){setMessage('Please finish uploading pasted images before changing editor mode. / 사진 업로드가 끝난 후 편집 모드를 변경해 주세요.',true);return;}
  if(editingHtml){
   const sanitized=getBody();
   rich.replaceChildren(cleanFragment(sanitized));
   body.value=sanitized;
   editingHtml=false;
   rich.hidden=false;sourceLabel.hidden=true;
   sourceToggle.textContent='HTML 보기';sourceToggle.setAttribute('aria-pressed','false');
   rich.focus();
  }else{
   body.value=getBody();
   editingHtml=true;
   rich.hidden=true;sourceLabel.hidden=false;
   sourceToggle.textContent='글 편집기로 돌아가기';sourceToggle.setAttribute('aria-pressed','true');
   body.focus();
  }
  $('blog-editor-preview').hidden=true;
 }
 function editorCommand(command,value){
  if(editingHtml){setMessage('먼저 글 편집기로 돌아간 후 서식을 적용해 주세요.',true);return;}
  const align={justifyLeft:'left',justifyCenter:'center',justifyRight:'right'}[command];
  if(align&&rich.tycImageAlignment?.apply(align)){refreshToolbarState();$('blog-editor-preview').hidden=true;return;}
  rich.focus({preventScroll:true});
  if(savedFontRange&&rich.contains(savedFontRange.commonAncestorContainer)){
   const sel=window.getSelection();
   if(sel){sel.removeAllRanges();sel.addRange(savedFontRange);}
  }
  if(command==='foreColor'||command==='hiliteColor')document.execCommand('styleWithCSS',false,true);
  document.execCommand(command,false,value||null);
  if(command==='foreColor'||command==='hiliteColor')document.execCommand('styleWithCSS',false,false);
  rememberFontSelection();refreshToolbarState();
  $('blog-editor-preview').hidden=true;
 }
 function refreshToolbarState(){
  const selection=window.getSelection(),inEditor=selection?.rangeCount&&rich.contains(selection.getRangeAt(0).commonAncestorContainer);
  const media=rich.tycImageAlignment?.current();
  for(const b of dialog.querySelectorAll('.blog-editor-tools [data-command],.blog-editor-tools [data-wrap]')){
   const cmd=b.dataset.command||({strong:'bold',em:'italic',h2:'formatBlock',blockquote:'formatBlock'}[b.dataset.wrap]);
   if(!cmd||cmd==='removeFormat')continue;
   let active=false;
   const align={justifyLeft:'left',justifyCenter:'center',justifyRight:'right'}[cmd];
   try{if(media&&align)active=media===align;else if(!media&&inEditor)active=cmd==='formatBlock'?String(document.queryCommandValue(cmd)).toLowerCase()===b.dataset.wrap:document.queryCommandState(cmd);}catch{}
   b.setAttribute('aria-pressed',String(!!active));
  }
 }
 function rememberFontSelection(){
  const selection=window.getSelection();
  if(!selection?.rangeCount)return;
  const range=selection.getRangeAt(0);
  if(rich.contains(range.commonAncestorContainer)){savedFontRange=range.cloneRange();refreshToolbarState();}
 }
 function changeFontSize(value){
  if(!/^[1-7]$/.test(value))return;
  if(editingHtml){setMessage('Switch to the visual editor to change font size. / 글 편집기에서 글자 크기를 변경해 주세요.',true);return;}
  // Restore the selection lost when the native <select> received focus.
  rich.focus({preventScroll:true});
  if(savedFontRange&&rich.contains(savedFontRange.commonAncestorContainer)){
   const selection=window.getSelection();
   selection.removeAllRanges();selection.addRange(savedFontRange);
  }
  document.execCommand('fontSize',false,value);
  rememberFontSelection();
  $('blog-editor-preview').hidden=true;
 }
 function format(tag){
  const name={strong:'bold',em:'italic',h2:'formatBlock',blockquote:'formatBlock',p:'formatBlock'}[tag];
  if(!name)return;
  editorCommand(name,name==='formatBlock'?tag:null);
 }
 function insertHtml(markup){
  if(editingHtml){
   body.setRangeText(markup,body.selectionStart,body.selectionEnd,'end');
   body.focus();return;
  }
  rich.focus();
  document.execCommand('insertHTML',false,cleanHTML(markup));
 }
 function preview(){
  if(bodyUploading){setMessage('Images are still uploading. / 이미지 업로드가 끝나면 미리보기를 이용할 수 있습니다.',true);return;}
  const slot=$('blog-editor-preview');
  slot.hidden=!slot.hidden;
  if(!slot.hidden)slot.replaceChildren(cleanFragment(getBody()));
 }
 function insertLink(){
  if(editingHtml){setMessage('먼저 글 편집기로 돌아가 링크를 추가해 주세요.',true);return;}
  const selected=window.getSelection()?.toString()||'';
  const raw=prompt('Paste HTTPS article link');
  if(!raw)return;
  let href='';
  try{const u=new URL(raw);if(u.protocol!=='https:')throw Error('HTTPS only');href=u.href;}
  catch{setMessage('Only HTTPS links are supported.',true);return;}
  rich.focus();
  if(selected)document.execCommand('createLink',false,href);
  else insertHtml('<a href="'+escapeHTML(href)+'">'+escapeHTML(href)+'</a>');
 }
 async function loadEntries(){
  const result=await db.from('tyc_blog_posts').select('id,title,date,category,summary,body,cover,published,is_featured,updated_at,published_order').order('published_order',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false});
  if(result.error){setMessage('Could not load posts: '+result.error.message,true);return false}
  entries=result.data||[];return true;
 }
 async function editPostById(id){
  if(!admin||!id||busy)return;
  reset();
  loadingStoryId=id;
  const generation=editorGeneration;
  dialog.showModal();
  setMessage('Loading selected story…');
  try{
   const {data,error}=await db.from('tyc_blog_posts')
    .select('id,title,date,category,summary,body,cover,published,is_featured')
    .eq('id',id).maybeSingle();
   if(generation!==editorGeneration||!dialog.open)return;
   if(error)throw error;
   if(!data){loadingStoryId=null;setMessage('This story could not be found.',true);return;}
   fill(data);
  }catch(error){if(generation===editorGeneration&&dialog.open){loadingStoryId=null;setMessage('Could not open this story: '+(error.message||'Unknown error'),true);}}
 }
 async function manage(){
  if(!admin)return;
  if(!(await loadEntries()))return;
  list.hidden=false;list.replaceChildren(node('h3','', 'Manage Existing Stories ('+entries.length+')'));
  entries.forEach(post=>{
   const row=node('div','blog-editor-entry'),label=node('span','',post.title);
   label.append(node('small','',(post.is_featured?'★ FEATURED · ':'')+(post.published?'Published':'Draft')+' · '+post.date+' · '+post.category));
   const edit=node('button','','Edit');edit.type='button';edit.onclick=()=>fill(post);
   row.append(label,edit);list.append(row);
  });
 }
 function slug(text){
  const part=text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,54);
  return (part||'pta-story')+'-'+crypto.randomUUID().slice(0,8);
 }
 async function save(published){
  if(!admin||busy)return;
  if(coverUploading||bodyUploading){setMessage('Please finish uploading all images before saving. / 사진 업로드가 모두 끝난 후 게시글을 저장해 주세요.',true);return;}
  const title=$('blog-editor-title').value.trim(),date=$('blog-editor-date').value,
   summary=$('blog-editor-summary').value.trim(),category=$('blog-editor-category').value,
   content=getBody(),cover=$('blog-editor-cover').value.trim()||null;
  if(title.length<2||!date||!content){setMessage('Title, publication date and article body are required.',true);return}
  if(cover){try{const u=new URL(cover,location.href);if(!['https:','http:'].includes(u.protocol))throw Error('Invalid URL')}catch{setMessage('Cover image must use a valid web URL.',true);return}}
  busy=true;if(topSave)topSave.disabled=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);
  setMessage(published?'Publishing story…':'Saving draft…');
  try{
   const id=editing||slug(title);
   const data={id,title,date,category,summary,body:content,cover,published,is_featured:$('blog-editor-featured').checked,updated_at:new Date().toISOString()};
   const r=editing?
    await db.from('tyc_blog_posts').update(data).eq('id',editing).select('id'):
    await db.from('tyc_blog_posts').insert(data).select('id');
   if(r.error)throw r.error;
   if(!r.data?.length)throw Error('Administrator permission was not granted.');
   editing=id;editingPublished=published;if(topSave)topSave.hidden=false;
   dialog.dispatchEvent(new Event('tyc-blog-saved'));
   setMessage(published?'Published successfully. The blog will show your story after refresh.':'Draft saved. Only administrators can see the draft.');
   // On publish, open the just-saved story directly. The clean article URL
   // has no ?edit parameter, so the editor cannot automatically reopen.
   if(published){
    dialog.close();
    window.location.assign('post.html?id='+encodeURIComponent(id));
    return;
   }
   // Refresh draft management data without blocking the completed save.
   await loadEntries();
   $('blog-editor-delete').hidden=false;
   $('blog-editor-heading').textContent='Edit Draft';
  }catch(e){setMessage('Save failed: '+(e.message||'Unknown error'),true)}
  finally{busy=false;if(topSave)topSave.disabled=false;form.querySelectorAll('button').forEach(b=>b.disabled=false)}
 }
 async function remove(){
  if(!editing||!admin||busy)return;
  if(!confirm('Permanently delete this story? Existing comments and view history may remain associated with its ID. This action cannot be undone.'))return;
  busy=true;try{
   const r=await db.from('tyc_blog_posts').delete().eq('id',editing).select('id');
   if(r.error)throw r.error;
   reset();setMessage('Story deleted.');await loadEntries();
   location.reload();
  }catch(e){setMessage('Delete failed: '+e.message,true)}
  finally{busy=false}
 }
 // Reserve the caret while the clipboard image travels to Supabase.
 function reserveImagePosition(){
  const generation=editorGeneration;
  if(editingHtml){
   const marker='<!--tyc-image-'+crypto.randomUUID()+'-->';
   body.setRangeText(marker,body.selectionStart,body.selectionEnd,'end');
   return {
    complete(url,alt){
     if(generation!==editorGeneration||!body.value.includes(marker))return false;
     body.value=body.value.replace(marker,'<p><img src="'+escapeHTML(url)+'" alt="'+escapeHTML(alt)+'"></p>');
     return true;
    },
    cancel(){if(generation===editorGeneration)body.value=body.value.replace(marker,'');}
   };
  }
  const placeholder=document.createElement('span');
  placeholder.className='tyc-editor-image-pending';
  placeholder.contentEditable='false';
  placeholder.textContent='Uploading image… / 이미지 업로드 중…';
  const selection=window.getSelection();
  if(savedFontRange&&selection&&!(selection.rangeCount&&rich.contains(selection.getRangeAt(0).commonAncestorContainer))&&rich.contains(savedFontRange.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(savedFontRange);}
  if(selection?.rangeCount&&rich.contains(selection.getRangeAt(0).commonAncestorContainer)){
   const range=selection.getRangeAt(0);
   range.deleteContents();
   range.insertNode(placeholder);
   range.setStartAfter(placeholder);
   range.collapse(true);
   selection.removeAllRanges();selection.addRange(range);
  }else rich.append(placeholder);
  return {
   complete(url,alt){
    if(generation!==editorGeneration||!rich.contains(placeholder))return false;
    const image=document.createElement('img');
    image.src=url;image.alt=alt;image.loading='lazy';
    placeholder.replaceWith(image);
    return true;
   },
   cancel(){placeholder.remove();}
  };
 }
 async function uploadBodyImage(file){
  if(!admin||busy){setMessage('The editor is busy. Try pasting again after saving.',true);return;}
  if(!validImage[file.type]||!file.size||file.size>8388608){
   setMessage('Paste JPG, PNG, WebP or AVIF images up to 8 MB. / 8MB 이하 JPG, PNG, WebP, AVIF 이미지를 붙여넣어 주세요.',true);
   return;
  }
  const position=reserveImagePosition();
  bodyUploading++;
  setMessage('Uploading image: '+(file.name||'clipboard image')+'… / 사진 업로드 중…');
  try{
   const path='articles/'+crypto.randomUUID()+'.'+validImage[file.type];
   const result=await db.storage.from('tyc-blog').upload(path,file,{contentType:file.type,upsert:false,cacheControl:'3600'});
   if(result.error)throw result.error;
   const url=db.storage.from('tyc-blog').getPublicUrl(path).data.publicUrl;
   if(!url)throw Error('Uploaded image URL is missing.');
   const alt=(file.name||'Pasted image').replace(/[<>"&]/g,'').slice(0,100);
   if(position.complete(url,alt)){
    $('blog-editor-preview').hidden=true;
    (editingHtml?body:rich).dispatchEvent(new Event('input',{bubbles:true}));
    setMessage('✓ Image inserted at the cursor. Click Save / Publish to keep it. / 사진이 본문에 삽입됐습니다. 게시글을 저장해 주세요.');
   }
  }catch(error){
   position.cancel();
   setMessage('Image upload failed: '+(error.message||'Unknown error')+'. / 이미지 업로드에 실패했습니다.',true);
  }finally{bodyUploading--;}
 }
 function handlePastedImages(event){
  const items=Array.from(event.clipboardData?.items||[]);
  let files=items.filter(item=>item.kind==='file'&&item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);
  if(!files.length)files=Array.from(event.clipboardData?.files||[]).filter(file=>file.type.startsWith('image/'));
  if(!files.length)return false;
  event.preventDefault();
  for(const file of files)void uploadBodyImage(file);
  return true;
 }
 async function uploadBlogImage(ev,kind,externalFile=null){
  if(!admin||busy||kind==='cover'&&coverUploading)return;
  const input=kind==='cover'?$('blog-editor-cover-image'):ev.target,file=externalFile||input.files?.[0];if(!file)return;
  if(kind==='body'){
   input.disabled=true;
   try{await uploadBodyImage(file);}finally{input.disabled=false;input.value='';}
   return;
  }
  if(!validImage[file.type]||!file.size||file.size>8388608){
   setMessage('Use a JPG, PNG, WebP or AVIF image smaller than 8 MB.',true);
   if(kind==='cover')showCover(null,'Invalid cover image','error');
   return;
  }
  if(kind==='cover'){
   coverUploading=true;clearCoverObject();
   coverPreviewObject=URL.createObjectURL(file);
   showCover(coverPreviewObject,'Uploading: '+file.name,'uploading');
  }
  const path='articles/'+crypto.randomUUID()+'.'+validImage[file.type];
  setMessage(kind==='cover'?'Uploading cover image: '+file.name+'…':'Uploading body image: '+file.name+'…');
  input.disabled=true;
  try{
   const r=await db.storage.from('tyc-blog').upload(path,file,{contentType:file.type,upsert:false,cacheControl:'3600'});
   if(r.error)throw r.error;
   const u=db.storage.from('tyc-blog').getPublicUrl(path).data.publicUrl;
   if(!u)throw Error('Upload succeeded, but the image URL was not returned.');
   if(kind==='cover'){
    $('blog-editor-cover').value=u;
    // Editing an existing story? Persist only the cover immediately.
    // This does NOT modify the unpublished edits in the rest of the form.
    if(editing){
     const result=await db.from('tyc_blog_posts').update({cover:u,updated_at:new Date().toISOString()}).eq('id',editing).select('id');
     if(result.error)throw result.error;
     if(!result.data?.length)throw Error('Cover was uploaded but permission to save this story was denied.');
     const inList=entries.find(p=>p.id===editing);if(inList)inList.cover=u;
     showCover(u,'✓ Cover uploaded and saved: '+file.name,'saved');
     setMessage('✓ Cover saved to this article. Refresh the blog listing to see the new cover. / 커버 이미지가 게시글에 저장됐습니다.');
    }else{
     showCover(u,'✓ Cover uploaded: '+file.name,'ready');
     setMessage('✓ Cover uploaded. Click Publish Story or Save Draft to attach it to the new story. / 새 게시글 저장이 필요합니다.');
    }
   }
  }catch(e){
   if(kind==='cover'){
    const url=$('blog-editor-cover').value.trim();
    showCover(url||coverPreviewObject,'Upload/save problem: '+file.name,'error');
   }
   setMessage('Image upload/save failed: '+(e.message||'Unknown error')+'. The selected filename is retained so you can retry.',true);
  }finally{
   input.disabled=false;
   if(kind==='cover'){
    coverUploading=false;
    clearCoverObject();
   }
   // Keep the chosen filename visible. It is reset only when editing another story.
  }
 }

 function setupMobileBlogEditor(userId){
  const media=matchMedia('(max-width:760px)'),tools=dialog.querySelector('.blog-editor-tools'),fields=dialog.querySelector('.blog-editor-fields');
  const actions=dialog.querySelector('.blog-editor-actions'),top=dialog.querySelector('.blog-editor-top-actions');
  const make=(name,text,cls)=>{const b=node('button',cls,text);b.type='button';b.setAttribute('aria-label',name);b.title=name;return b;};
  const title=$('blog-editor-title').closest('label');title.classList.add('tyc-m-title');
  for(const el of [...fields.children]){if(el===tools||el===title||el===rich||el===sourceLabel||el.id==='blog-editor-preview'||el.classList.contains('tyc-image-edit-bar')||el.getAttribute('for')==='blog-editor-rich')continue;el.classList.add('tyc-m-meta');}
  const settings=make('Story settings / 게시글 설정','⋯','tyc-m-only tyc-m-header-btn');
  const focus=make('Focus mode / 전체 편집','⛶','tyc-m-only tyc-m-header-btn');
  const primary=make('Save changes','Save','tyc-m-only tyc-m-primary');
  const overflow=node('div','tyc-m-overflow');overflow.hidden=true;overflow.setAttribute('role','group');overflow.setAttribute('aria-label','Story actions');
  top.prepend(settings,focus,primary);dialog.querySelector('.blog-editor-top').append(overflow);
  // Desktop: essential fields stay visible, optional story metadata opens on demand.
  const desktopDetails=make('Story details / 게시글 설정','Details ▾','tyc-desktop-details');
  const setDesktopDetails=open=>{
   dialog.classList.toggle('tyc-desktop-settings',open);
   desktopDetails.setAttribute('aria-expanded',String(open));
   desktopDetails.textContent=open?'Details ▴':'Details ▾';
  };
  desktopDetails.onclick=()=>setDesktopDetails(!dialog.classList.contains('tyc-desktop-settings'));
  desktopDetails.setAttribute('aria-expanded','false');
  top.prepend(desktopDetails);
  dialog.classList.add('tyc-compact-ready');
  const closeOverflow=()=>{overflow.hidden=true;settings.setAttribute('aria-expanded','false');};
  const toggleSettings=()=>{const open=dialog.classList.toggle('tyc-m-settings');if(open){dialog.classList.remove('tyc-m-focus');focus.setAttribute('aria-pressed','false');fields.scrollTop=0;}};
  const submitStory=(id)=>{if(busy||coverUploading||bodyUploading){setMessage('Please finish saving or uploading first.',true);return;}closeOverflow();if(id==='blog-editor-save-draft'&&editingPublished&&!confirm('Save as draft and temporarily unpublish this story? / 임시저장하면 게시글이 비공개됩니다.'))return;form.requestSubmit($(id));};
  primary.onclick=()=>submitStory(!editing||editingPublished?'blog-editor-publish':'blog-editor-save-draft');
  function menuAction(label,fn,cls=''){const b=make(label,label,cls);b.onclick=()=>{closeOverflow();fn();};overflow.append(b);return b;}
  const metadata=menuAction('Story settings / 게시글 설정',toggleSettings);
  const draft=menuAction('Save as draft / 임시저장',()=>submitStory('blog-editor-save-draft'));
  const publish=menuAction('Publish story / 발행',()=>submitStory('blog-editor-publish'));
  const newStory=menuAction('New story / 새 글',()=>{if(confirm('Start a new story? Unsaved edits will be left in the local backup.')){backup();$('blog-editor-new').click();}});
  const deleteStory=menuAction('Delete story / 게시글 삭제',()=>$('blog-editor-delete').click(),'tyc-m-danger');
  function refreshActions(){
   const label=editing?(editingPublished?(media.matches?'Save':'Save changes'):'Save draft'):'Publish';
   primary.textContent=label;primary.setAttribute('aria-label',editing?(editingPublished?'Save changes / 수정 완료':'Save draft / 임시저장'):'Publish story / 발행');
   primary.disabled=busy||!!loadingStoryId;
   draft.hidden=!!editing&&!editingPublished;publish.hidden=!editing||editingPublished;
   newStory.hidden=!editing;deleteStory.hidden=!editing||$('blog-editor-delete').hidden;
   for(const b of [draft,publish,newStory,deleteStory])b.disabled=busy||!!loadingStoryId;
   metadata.textContent=dialog.classList.contains('tyc-m-settings')?'Hide settings / 설정 닫기':'Story settings / 게시글 설정';
  }
  settings.setAttribute('aria-expanded','false');focus.setAttribute('aria-pressed','false');
  settings.onclick=()=>{if(!overflow.hidden){closeOverflow();return;}refreshActions();overflow.hidden=false;settings.setAttribute('aria-expanded','true');};
  dialog.addEventListener('pointerdown',e=>{if(!overflow.hidden&&!overflow.contains(e.target)&&!settings.contains(e.target))closeOverflow();});
  new MutationObserver(refreshActions).observe(topSave,{attributes:true,attributeFilter:['disabled','hidden']});
  new MutationObserver(refreshActions).observe($('blog-editor-delete'),{attributes:true,attributeFilter:['hidden','disabled']});
  focus.onclick=()=>{const open=dialog.classList.toggle('tyc-m-focus');focus.setAttribute('aria-pressed',String(open));if(open){dialog.classList.remove('tyc-m-settings');settings.setAttribute('aria-expanded','false');}};
  const tabbar=node('div','tyc-m-only tyc-m-tabs');tabbar.setAttribute('role','group');tabbar.setAttribute('aria-label','Mobile formatting categories');
  const tabs=new Map();
  const selectTab=key=>{tools.dataset.mobileTab=key;for(const [k,b] of tabs)b.setAttribute('aria-pressed',String(k===key));};
  const toggle=make('Expand formatting tools','⌄','tyc-m-toggle');
  function collapseTools(collapsed){tools.classList.toggle('tyc-m-collapsed',collapsed);toggle.textContent=collapsed?'⌄':'⌃';toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',collapsed?'Expand formatting tools / 도구 펼치기':'Collapse formatting tools / 도구 접기');toggle.title=toggle.getAttribute('aria-label');}
  toggle.addEventListener('mousedown',e=>e.preventDefault());toggle.onclick=()=>collapseTools(!tools.classList.contains('tyc-m-collapsed'));
  for(const [key,label] of [['text','T Text'],['media','▧ Media'],['layout','▤ Layout'],['insert','＋ Insert']]){const b=make(label,label,'');b.addEventListener('pointerdown',rememberFontSelection);b.addEventListener('mousedown',e=>e.preventDefault());b.onclick=()=>{const same=tools.dataset.mobileTab===key,wasCollapsed=tools.classList.contains('tyc-m-collapsed');selectTab(key);collapseTools(same&&!wasCollapsed);};tabs.set(key,b);tabbar.append(b);}
  for(const el of [...tools.children]){
   let group='text',cmd=el.dataset.command,wrap=el.dataset.wrap;
   if(['justifyLeft','justifyCenter','justifyRight','insertUnorderedList','insertOrderedList'].includes(cmd)||['h2','blockquote'].includes(wrap)||el.id==='blog-insert-paragraph')group='layout';
   if(['blog-insert-link','blog-preview-toggle','blog-editor-source-toggle'].includes(el.id)||el.querySelector('.tyc-blog-reaction-top'))group='insert';
   el.dataset.mobileGroup=group;
  }
  tabbar.append(toggle);tools.prepend(tabbar);selectTab('text');collapseTools(true);
  function proxy(label,group,handler){const b=make(label,label,'tyc-m-only');b.dataset.mobileGroup=group;b.addEventListener('pointerdown',rememberFontSelection);b.addEventListener('mousedown',e=>e.preventDefault());b.onclick=handler;tools.append(b);return b;}
  const bodyImageButton=proxy('＋ Image','media',()=>{if(!editingHtml&&savedFontRange&&rich.contains(savedFontRange.commonAncestorContainer)){rich.focus({preventScroll:true});const sel=window.getSelection();sel.removeAllRanges();sel.addRange(savedFontRange);} $('blog-editor-image').click();});bodyImageButton.classList.add('tyc-desktop-body-image');bodyImageButton.title='Insert body image (or paste with Ctrl+V / Cmd+V)';
  proxy('Cover image','media',()=>{dialog.classList.add('tyc-m-settings');closeOverflow();$('blog-editor-cover-drop').scrollIntoView({block:'center'});});
  proxy('Undo','text',()=>editorCommand('undo'));
  proxy('Redo','layout',()=>editorCommand('redo'));
  const status=node('div','tyc-m-only tyc-m-status'),stamp=node('span','','Ready / 편집 준비'),counts=node('span','','');
  const recover=make('Restore local backup','Restore backup','tyc-m-recover');recover.hidden=true;status.append(stamp,recover,counts);actions.before(status);
  const key=()=> 'tyc-blog-editor-v2:'+userId+':'+(editing||'new');
  let timer=0,base='',lastKey='',pendingBackup=null;
  const snapshot=()=>({title:$('blog-editor-title').value,date:$('blog-editor-date').value,category:$('blog-editor-category').value,summary:$('blog-editor-summary').value,cover:$('blog-editor-cover').value,featured:$('blog-editor-featured').checked,body:getBody()});
  function updateCounts(){const txt=editingHtml?new DOMParser().parseFromString(body.value,'text/html').body.textContent:rich.textContent;const s=(txt||'').trim();counts.textContent='Words: '+(s?s.split(/\s+/).length:0)+' · Chars: '+Array.from(s).length;}
  function startBackup(){clearTimeout(timer);base=JSON.stringify(snapshot());lastKey=key();pendingBackup=null;recover.hidden=true;stamp.textContent=editing?(editingPublished?'Published':'Draft'):'New story';updateCounts();
   try{const saved=JSON.parse(sessionStorage.getItem(lastKey)||'null');if(saved?.base===base&&saved.data&&JSON.stringify(saved.data)!==base){pendingBackup=saved.data;recover.hidden=false;}}catch{}
  }
  function backup(){if(!media.matches||!dialog.open||busy||bodyUploading||coverUploading)return;updateCounts();if(lastKey!==key()){startBackup();return;}const data=snapshot();if(JSON.stringify(data)===base)return;try{sessionStorage.setItem(lastKey,JSON.stringify({base,data}));stamp.textContent='Local backup '+new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});}catch{stamp.textContent='Local backup unavailable';}}
  function schedule(){if(!media.matches||!dialog.open)return;updateCounts();clearTimeout(timer);timer=setTimeout(backup,500);}
  recover.onclick=()=>{if(!pendingBackup||!confirm('Restore unsaved changes from this browser tab?'))return;const d=pendingBackup;for(const [k,id] of [['title','title'],['date','date'],['category','category'],['summary','summary'],['cover','cover']])$('blog-editor-'+id).value=d[k];$('blog-editor-featured').checked=!!d.featured;setBody(d.body);showStoredCover();recover.hidden=true;schedule();};
  form.addEventListener('input',schedule);form.addEventListener('change',schedule);tools.addEventListener('click',()=>setTimeout(schedule,0));
  const heading=$('blog-editor-heading');
  new MutationObserver(()=>{if(!media.matches||!dialog.open)return;if(heading.textContent==='Edit Existing Story')heading.textContent='Edit Story';}).observe(heading,{childList:true});
  const layoutReset=()=>{setDesktopDetails(false);dialog.classList.remove('tyc-m-settings','tyc-m-focus');closeOverflow();focus.setAttribute('aria-pressed','false');selectTab('text');collapseTools(true);fields.scrollTop=0;refreshActions();};
  const compactMessage=()=>{msg.classList.toggle('tyc-m-routine',/^(Editing a published story\.|This story is currently a draft\.)/.test(msg.textContent||''));refreshActions();};
  new MutationObserver(compactMessage).observe(msg,{childList:true,characterData:true,subtree:true});compactMessage();
  dialog.addEventListener('tyc-blog-before-exit',()=>{clearTimeout(timer);backup();});
  dialog.addEventListener('close',()=>{clearTimeout(timer);layoutReset();});
  dialog.addEventListener('tyc-blog-loaded',()=>{layoutReset();startBackup();});
  dialog.addEventListener('tyc-blog-saved',()=>{clearTimeout(timer);try{sessionStorage.removeItem(lastKey);}catch{}startBackup();stamp.textContent='Saved to server';});
  new MutationObserver(()=>{if(dialog.open){layoutReset();startBackup();}}).observe(dialog,{attributes:true,attributeFilter:['open']});
  const viewport=()=>{const v=window.visualViewport;if(!media.matches)return;dialog.style.setProperty('--tyc-editor-vh',Math.round(v?.height||innerHeight)+'px');dialog.style.setProperty('--tyc-editor-vtop',Math.round(v?.offsetTop||0)+'px');dialog.classList.toggle('tyc-m-keyboard',!!v&&innerHeight-v.height>140);};
  window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport);window.addEventListener('resize',viewport);window.addEventListener('resize',refreshActions);viewport();
  fields.addEventListener('scroll',()=>rich.dispatchEvent(new Event('scroll')),{passive:true});
  $('blog-preview-toggle').addEventListener('click',()=>{if(media.matches&&!$('blog-editor-preview').hidden)$('blog-editor-preview').scrollIntoView({block:'start'});});


  // Mobile Safari focuses the contenteditable before a normal image click.
  // Make the images non-editable islands and handle a tap before its default
  // focus action. Leave swipes alone so the long article remains scrollable.
  const imageFrom=e=>{const img=e.target?.closest?.('img');return img&&rich.contains(img)?img:null;};
  const syncImageIslands=()=>{for(const img of rich.querySelectorAll('img')){
   if(media.matches)img.setAttribute('contenteditable','false');
   else img.removeAttribute('contenteditable');
  }};
  const dismissTextKeyboard=()=>{
   if(document.activeElement===rich||rich.contains(document.activeElement))document.activeElement.blur();
   const selection=window.getSelection();
   if(selection?.rangeCount&&rich.contains(selection.getRangeAt(0).commonAncestorContainer))selection.removeAllRanges();
   savedFontRange=null;
  };
  syncImageIslands();
  new MutationObserver(syncImageIslands).observe(rich,{childList:true,subtree:true});
  if(media.addEventListener)media.addEventListener('change',syncImageIslands);
  else media.addListener(syncImageIslands);
  // A first tap outside a selected image dismisses image tools only.
  // Do not consume Move/Copy placement targets or ordinary text taps.
  const dismissOnly=e=>media.matches&&!imageFrom(e)&&
   !!rich.querySelector('img[data-tyc-image-selected]')&&
   !rich.classList.contains('tyc-image-placement-active');
  let imageTap=null;
  rich.addEventListener('touchstart',e=>{
   const img=imageFrom(e),dismiss=dismissOnly(e);
   if(!media.matches||(!img&&!dismiss)||e.touches.length!==1){imageTap=null;return;}
   const t=e.touches[0];imageTap={target:img||e.target,dismiss,id:t.identifier,x:t.clientX,y:t.clientY};
  },{capture:true,passive:true});
  rich.addEventListener('touchmove',e=>{
   if(!imageTap)return;
   const t=Array.from(e.touches).find(t=>t.identifier===imageTap.id);
   if(!t||e.touches.length!==1||Math.hypot(t.clientX-imageTap.x,t.clientY-imageTap.y)>10)imageTap=null;
  },{capture:true,passive:true});
  rich.addEventListener('touchcancel',()=>{imageTap=null;},{capture:true,passive:true});
  rich.addEventListener('touchend',e=>{
   const tap=imageTap;imageTap=null;
   if(!media.matches||!tap||!rich.contains(tap.target)||!e.cancelable)return;
   const t=Array.from(e.changedTouches).find(t=>t.identifier===tap.id);
   if(!t||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>10)return;
   if(tap.dismiss&&!dismissOnly(e))return;
   // Suppress the native compatibility mouse events and caret activation.
   e.preventDefault();
   dismissTextKeyboard();
   // The existing image-tools click handler selects an image or clears its
   // selection when a non-image target is clicked. Pre-cancel the synthetic
   // click so its default action cannot focus the editable text or a link.
   const click=new MouseEvent('click',{bubbles:true,cancelable:true,clientX:t.clientX,clientY:t.clientY});
   click.preventDefault();
   tap.target.dispatchEvent(click);
  },{capture:true,passive:false});
  rich.addEventListener('mousedown',e=>{
   if(media.matches&&(imageFrom(e)||dismissOnly(e))){e.preventDefault();dismissTextKeyboard();}
  },true);
  // Capture on the ancestor BEFORE the shared image click handler clears
  // the selection. Do not stop propagation: that handler must still dismiss.
  dialog.addEventListener('click',e=>{
   if(media.matches&&rich.contains(e.target)&&(imageFrom(e)||dismissOnly(e))){
    e.preventDefault();dismissTextKeyboard();
   }
  },true);
  rich.addEventListener('tyc-image-selection',()=>{
   if(media.matches&&rich.querySelector('img[data-tyc-image-selected]'))dismissTextKeyboard();
  });
  const bar=fields.querySelector('.tyc-image-edit-bar');
  if(bar){
   const selected=()=>rich.querySelector('img[data-tyc-image-selected]');
   const menu=node('div','tyc-m-only tyc-m-image-menu'),cropPanel=node('div','tyc-m-only tyc-m-crop-menu');
   menu.hidden=true;cropPanel.hidden=true;menu.setAttribute('role','group');menu.setAttribute('aria-label','Selected image actions');
   cropPanel.setAttribute('role','group');cropPanel.setAttribute('aria-label','Crop aspect ratio');
   const icons={
    Edit:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',
    Crop:'<path d="M6 2v16h16M2 6h16v16"/>',
    Replace:'<path d="M20 7v5h-5M4 17v-5h5M20 12a8 8 0 0 0-14-5M4 12a8 8 0 0 0 14 5"/>',
    Delete:'<path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>'
   };
   function action(name,handler){
    const b=make(name+' selected image',name,'');
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg><span>'+name+'</span>';
    b.addEventListener('mousedown',e=>e.preventDefault());b.onclick=handler;menu.append(b);return b;
   }
   let target=null,generation=0,activeImage=null,details=false,frame=0,cropOpen=false;
   const file=node('input','');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/avif';file.hidden=true;form.append(file);
   const closeDetails=()=>{details=false;cropOpen=false;bar.classList.remove('tyc-m-image-details');cropPanel.hidden=true;edit.setAttribute('aria-expanded','false');crop.setAttribute('aria-expanded','false');};
   function position(){
    frame=0;
    const img=selected();
    if(!media.matches||!dialog.open||!img||bar.hidden||rich.hidden){menu.hidden=true;closeDetails();activeImage=null;return;}
    if(activeImage!==img){closeDetails();activeImage=img;}
    const d=dialog.getBoundingClientRect(),f=fields.getBoundingClientRect(),r=img.getBoundingClientRect();
    const toolbar=tools.getBoundingClientRect(),toolVisible=tools.getClientRects().length&&toolbar.bottom>f.top&&toolbar.top<f.bottom;
    const top=Math.max(d.top,f.top,toolVisible?toolbar.bottom+3:f.top)+3,bottom=Math.min(d.bottom,f.bottom)-5;
    const left=Math.max(d.left,f.left)+8,right=Math.min(d.right,f.right)-8;
    if(bottom-top<65||right-left<100||r.bottom<=top||r.top>=bottom||r.right<=left||r.left>=right){menu.hidden=true;closeDetails();return;}
    const width=Math.min(292,right-left),x=Math.max(left,Math.min(right-width,(r.left+r.right-width)/2));
    const y=Math.max(top,Math.min(bottom-64,r.bottom-12));
    menu.style.setProperty('--tyc-m-image-width',width+'px');menu.style.setProperty('--tyc-m-image-left',Math.round(x)+'px');menu.style.setProperty('--tyc-m-image-top',Math.round(y)+'px');menu.hidden=false;
    const panel=details?bar:cropOpen?cropPanel:null;
    if(panel){
     const pw=Math.min(344,right-left),px=Math.max(left,Math.min(right-pw,(r.left+r.right-pw)/2));
     const above=y-top-7,below=bottom-y-71;
     const useAbove=above>=below,space=Math.max(50,useAbove?above:below);
     panel.style.setProperty('--tyc-m-details-width',pw+'px');panel.style.setProperty('--tyc-m-details-left',Math.round(px)+'px');panel.style.setProperty('--tyc-m-details-max',space+'px');
     const ph=Math.min(panel.scrollHeight||120,space);
     panel.style.setProperty('--tyc-m-details-top',Math.round(useAbove?Math.max(top,y-ph-7):y+71)+'px');
    }
   }
   function queue(){if(!frame)frame=requestAnimationFrame(position);}
   const edit=action('Edit',()=>{const open=!details;closeDetails();details=open;bar.classList.toggle('tyc-m-image-details',open);edit.setAttribute('aria-expanded',String(open));queue();});
   const crop=action('Crop',()=>{const img=selected();if(!img)return;if(/\.gif(?:[?#]|$)|giphy\.com/i.test(img.src)){setMessage('Animated GIFs cannot be cropped without losing animation.',true);return;}const open=!cropOpen;closeDetails();cropOpen=open;cropPanel.hidden=!open;crop.setAttribute('aria-expanded',String(open));queue();});
   action('Replace',()=>{target=selected();generation=editorGeneration;if(target){closeDetails();file.value='';file.click();}});
   action('Delete',()=>{const img=selected();if(img&&confirm('Delete this image from the article? / 본문에서 이미지를 삭제할까요?')){closeDetails();bar.querySelector('.tyc-image-delete')?.click();queue();}});
   edit.setAttribute('aria-expanded','false');crop.setAttribute('aria-expanded','false');
   file.onchange=()=>{if(file.files?.[0]&&generation===editorGeneration&&target&&rich.contains(target))void replaceBlogImage(target,file.files[0]);file.value='';};
   cropPanel.append(node('strong','','Center crop / 가운데 기준 자르기'));
   for(const [label,ratio] of [['1:1',1],['4:3',4/3],['16:9',16/9],['3:4',3/4]]){
    const b=make('Crop '+label,label,'');b.onclick=async()=>{const img=selected();if(!img)return;const gen=editorGeneration;closeDetails();queue();
     try{const original=new Image();original.crossOrigin='anonymous';original.src=img.src;await original.decode();if(gen!==editorGeneration||!rich.contains(img))return;
      const w=original.naturalWidth,h=original.naturalHeight,cw=Math.min(w,h*ratio),ch=Math.min(h,w/ratio),scale=Math.min(1,1800/Math.max(cw,ch));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(cw*scale));canvas.height=Math.max(1,Math.round(ch*scale));canvas.getContext('2d').drawImage(original,(w-cw)/2,(h-ch)/2,cw,ch,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));if(!blob)throw Error('Could not create crop');if(gen===editorGeneration&&rich.contains(img))await replaceBlogImage(img,new File([blob],'cropped-image.jpg',{type:'image/jpeg'}));
     }catch(e){setMessage('Crop unavailable for this image (image access or format). Use Replace to upload a cropped copy.',true);}
    };cropPanel.append(b);
   }
   const cancel=make('Cancel crop','Cancel / 취소','');cancel.onclick=()=>{closeDetails();queue();};cropPanel.append(cancel);
   dialog.append(menu,cropPanel);
   rich.addEventListener('tyc-image-selection',queue);rich.addEventListener('input',queue);rich.addEventListener('load',queue,true);
   fields.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue,{passive:true});window.visualViewport?.addEventListener('resize',queue);window.visualViewport?.addEventListener('scroll',queue);
   tools.addEventListener('click',queue);dialog.addEventListener('tyc-blog-loaded',()=>{menu.hidden=true;closeDetails();activeImage=null;queue();});
   dialog.addEventListener('close',()=>{menu.hidden=true;closeDetails();activeImage=null;});
   new MutationObserver(queue).observe(dialog,{attributes:true,attributeFilter:['class','open']});
   new MutationObserver(queue).observe(rich,{attributes:true,attributeFilter:['hidden']});
   if(typeof ResizeObserver!=='undefined'){const ro=new ResizeObserver(queue);ro.observe(fields);ro.observe(tools);ro.observe(rich);}
  }
 }
 async function replaceBlogImage(img,file){
  if(!admin||busy||bodyUploading||!rich.contains(img))return;
  if(!validImage[file.type]||!file.size||file.size>8388608){setMessage('Choose JPG, PNG, WebP or AVIF under 8 MB.',true);return;}
  const gen=editorGeneration;bodyUploading++;setMessage('Uploading replacement image…');
  try{const path='articles/'+crypto.randomUUID()+'.'+validImage[file.type],storage=db.storage.from('tyc-blog');const r=await storage.upload(path,file,{contentType:file.type,upsert:false,cacheControl:'3600'});if(r.error)throw r.error;const url=storage.getPublicUrl(path).data.publicUrl;if(!url)throw Error('Missing image URL');if(gen===editorGeneration&&rich.contains(img)){img.src=url;img.alt=(file.name||'Image').slice(0,100);$('blog-editor-preview').hidden=true;setMessage('Image replaced. Save Changes to keep it.');}}
  catch(e){setMessage('Image replacement failed: '+e.message,true);}
  finally{bodyUploading--;if(gen===editorGeneration&&rich.contains(img))rich.dispatchEvent(new Event('input',{bubbles:true}));}
 }

 async function init(){
  db=window.TYC_BlogData?.db();
  if(!db)return;
  const {data,error}=await db.auth.getUser();
  if(error||!data?.user)return;
  const r=await db.from('job_admins').select('user_id').eq('user_id',data.user.id).maybeSingle();
  if(r.error||!r.data)return;
  admin=true;access.hidden=false;
  // Blog cards use this authenticated editor entrypoint instead of exposing write controls.
  window.TYC_BlogEditor={open:id=>editPostById(id)};
  document.dispatchEvent(new CustomEvent('tyc-blog-admin-ready'));
  const requested=new URLSearchParams(location.search).get('edit');
  if(requested){
   // Consume this one-time edit intent so reloads don't reopen the dialog.
   const clean=new URL(location.href);
   clean.searchParams.delete('edit');
   history.replaceState(history.state,'',clean.pathname+clean.search+clean.hash);
   editPostById(requested);
  }
  if(window.TYC_BlogReactions){
    window.TYC_BlogReactions.attach(document.querySelector('#blog-editor-dialog .blog-editor-tools'),{
      onEmoji:emoji=>{
       if(editingHtml){body.setRangeText(emoji,body.selectionStart,body.selectionEnd,'end');body.focus();}
       else {
        rich.focus({preventScroll:true});
        if(savedFontRange&&rich.contains(savedFontRange.commonAncestorContainer)){
         const sel=window.getSelection();sel.removeAllRanges();sel.addRange(savedFontRange);
        }
        insertHtml('<span>'+escapeHTML(emoji)+'</span>');
       }
      },
      onGif:id=>{
       const url=window.TYC_BlogReactions.gifURL(id);
       if(url){
        if(!editingHtml&&savedFontRange&&rich.contains(savedFontRange.commonAncestorContainer)){
         rich.focus({preventScroll:true});
         const sel=window.getSelection();sel.removeAllRanges();sel.addRange(savedFontRange);
        }
        insertHtml('<p><img src="'+url+'" alt="GIPHY GIF"></p>');
       }
      }
    });
  }
  $('blog-editor-open').onclick=()=>{reset();dialog.showModal()};
  $('blog-editor-manage').onclick=async()=>{reset();dialog.showModal();await manage()};
  const exitEditor=()=>{
   if(busy||coverUploading||bodyUploading){setMessage('Please finish saving or uploading before closing. / 저장 또는 업로드가 끝난 후 닫아 주세요.',true);return;}
   const storyId=editingPublished?editing:loadingStoryId;
   dialog.dispatchEvent(new Event('tyc-blog-before-exit'));
   ++editorGeneration;loadingStoryId=null;
   dialog.close();
   // The editor is hosted on blog.html; return to the actual article rather
   // than relying on browser history or reopening the consumed edit URL.
   if(storyId)window.location.replace('post.html?id='+encodeURIComponent(storyId));
  };
  $('blog-editor-close').onclick=exitEditor;
  // File inputs emit a bubbling cancel event when the native picker is dismissed.
  // Only a cancel targeted at the editor dialog itself (e.g. Escape) should close it.
  dialog.addEventListener('cancel',e=>{if(e.target!==dialog||e.defaultPrevented)return;e.preventDefault();exitEditor();});
  if(topSave)topSave.onclick=()=>{if(!editing||busy)return;form.requestSubmit($(editingPublished?'blog-editor-publish':'blog-editor-save-draft'));};
  $('blog-editor-new').onclick=reset;
  $('blog-editor-delete').onclick=remove;
  $('blog-editor-image').onchange=e=>uploadBlogImage(e,'body');
  $('blog-editor-cover-image').onchange=e=>uploadBlogImage(e,'cover');
  const coverZone=$('blog-editor-cover-drop');
  if(coverZone){
   const coverFile=(files)=>{
    const image=[...files].find(f=>f.type.startsWith('image/'));
    if(!image){setMessage('Choose or paste a JPG, PNG, WebP or AVIF image. / 이미지 파일을 넣어 주세요.',true);return;}
    if(coverUploading||busy){setMessage('Please wait until the current save or upload finishes.',true);return;}
    void uploadBlogImage(null,'cover',image);
   };
   coverZone.addEventListener('dragover',e=>{e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';coverZone.classList.add('is-dragover');});
   coverZone.addEventListener('dragleave',e=>{if(!coverZone.contains(e.relatedTarget))coverZone.classList.remove('is-dragover');});
   coverZone.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();coverZone.classList.remove('is-dragover');coverFile(e.dataTransfer.files||[]);});
   coverZone.addEventListener('paste',e=>{
    const files=[...(e.clipboardData?.items||[])].filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);
    if(!files.length)files.push(...[...(e.clipboardData?.files||[])]);
    if(!files.length)return;
    e.preventDefault();e.stopPropagation();coverFile(files);
   });
   coverZone.addEventListener('click',e=>{if(!e.target.closest('input,button,label'))coverZone.focus();});
   coverZone.addEventListener('keydown',e=>{if(e.target===coverZone&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('blog-editor-cover-image').click();}});
  }
  $('blog-editor-cover').addEventListener('change',showStoredCover);
  $('blog-editor-cover').addEventListener('invalid',()=>{const details=$('blog-editor-cover').closest('details');if(details)details.open=true;if(matchMedia('(max-width:760px)').matches)dialog.classList.add('tyc-m-settings');else if(!dialog.classList.contains('tyc-desktop-settings'))dialog.querySelector('.tyc-desktop-details')?.click();});
  $('blog-preview-toggle').onclick=preview;
  sourceToggle.onclick=toggleHtml;
  // The dialog header and formatting row both remain visible while scrolling.
  const editorTop=dialog.querySelector('.blog-editor-top');
  const formattingTools=dialog.querySelector('.blog-editor-fields>.blog-editor-tools');
  // As buttons wrap into rows, the image edit bar must stay below the *actual*
  // toolbar height rather than the former fixed 58px single-line assumption.
  const setToolsOffset=()=>{
   dialog.style.setProperty('--tyc-blog-tools-offset',(editorTop?.offsetHeight||88)+'px');
   dialog.style.setProperty('--tyc-blog-tools-height',(formattingTools?.offsetHeight||58)+'px');
  };
  if(typeof ResizeObserver!=='undefined'){
   const heightObserver=new ResizeObserver(setToolsOffset);
   if(editorTop)heightObserver.observe(editorTop);
   if(formattingTools)heightObserver.observe(formattingTools);
  }
  setToolsOffset();
  const sizeSelector=$('blog-editor-font-size');
  const family=$('blog-editor-font-family');
  family.addEventListener('pointerdown',rememberFontSelection);
  family.addEventListener('change',()=>{
   if(allowedFonts.includes(family.value))editorCommand('fontName',family.value);
   family.value='';
  });
  // Labeled presets preserve the current selection; custom colors remain optional.
  for(const config of [
   {host:'blog-editor-text-color-host',kind:'text',label:'Text Color / 글자색',command:'foreColor',initial:'#1B3A2E'},
   {host:'blog-editor-highlight-color-host',kind:'highlight',label:'Highlight / 형광펜',command:'hiliteColor',initial:'#FFF2A8'}
  ]){
   window.TYC_ColorPalette?.attach($(config.host),{
    kind:config.kind,label:config.label,initial:config.initial,
    onBeforeOpen:rememberFontSelection,
    onApply:color=>{
     if(editingHtml){
      setMessage('글 편집기에서 색상을 적용해 주세요. / Switch to Visual editor to change colors.',true);
      return false;
     }
     if(!validCSSColor(color))return false;
     editorCommand(config.command,color);
     return true;
    }
   });
  }
  document.querySelectorAll('#blog-editor-dialog .blog-editor-tools [data-command]').forEach(btn=>{
   btn.onclick=()=>editorCommand(btn.dataset.command);
  });
  sizeSelector.addEventListener('pointerdown',rememberFontSelection);
  sizeSelector.addEventListener('change',()=>{
   const value=sizeSelector.value;
   changeFontSize(value);
   sizeSelector.value='';
  });
  rich.addEventListener('mouseup',rememberFontSelection);
  rich.addEventListener('keyup',rememberFontSelection);
  document.addEventListener('selectionchange',rememberFontSelection);
  // Preserve text selection when clicking rich-text toolbar buttons.
  document.querySelectorAll('#blog-editor-dialog .blog-editor-tools button').forEach(btn=>{
   btn.addEventListener('mousedown',event=>event.preventDefault());
  });
  rich.addEventListener('paste',event=>{
   // Screenshots and copied photos arrive as binary clipboard items.
   if(handlePastedImages(event))return;
   event.preventDefault();
   const html=event.clipboardData?.getData('text/html');
   const plain=event.clipboardData?.getData('text/plain')||'';
   if(html)insertHtml(html);
   else editorCommand('insertText',plain);
  });
  // Advanced HTML textarea supports the same Ctrl+V / Cmd+V image behavior.
  body.addEventListener('paste',event=>{handlePastedImages(event);});
  window.TYC_ImageEditor?.attach(rich);
  setupMobileBlogEditor(data.user.id);
  rich.addEventListener('tyc-image-selection',refreshToolbarState);rich.addEventListener('input',refreshToolbarState);
  // Upload native file drops through the same path as paste and file selection.
  // Existing image moves are handled first by the image editor's capture listener.
  const hasDroppedFiles=event=>Array.from(event.dataTransfer?.types||[]).includes('Files');
  rich.addEventListener('dragover',event=>{
   if(!hasDroppedFiles(event))return;
   event.preventDefault();
   event.dataTransfer.dropEffect='copy';
   rich.classList.add('tyc-body-image-drop');
  });
  rich.addEventListener('dragleave',event=>{
   if(!event.relatedTarget||!rich.contains(event.relatedTarget))rich.classList.remove('tyc-body-image-drop');
  });
  rich.addEventListener('dragend',()=>rich.classList.remove('tyc-body-image-drop'));
  rich.addEventListener('drop',event=>{
   event.preventDefault();
   rich.classList.remove('tyc-body-image-drop');
   const files=Array.from(event.dataTransfer?.files||[]);
   if(!files.length){
    if(hasDroppedFiles(event))setMessage('No image file was received. Try selecting or pasting the image.',true);
    return;
   }
   event.stopPropagation();
   if(busy){setMessage('Please wait until the current save finishes.',true);return;}
   const images=files.filter(file=>validImage[file.type]&&file.size>0&&file.size<=8388608);
   if(!images.length){setMessage('Drop JPG, PNG, WebP or AVIF images up to 8 MB. / 8MB 이하 이미지 파일을 넣어 주세요.',true);return;}
   // Collapse the range at the drop point so existing text is never deleted.
   let range=null;
   try{
    const point=document.caretPositionFromPoint?.(event.clientX,event.clientY);
    if(point&&rich.contains(point.offsetNode)){
     range=document.createRange();range.setStart(point.offsetNode,point.offset);
    }else{
     const candidate=document.caretRangeFromPoint?.(event.clientX,event.clientY);
     if(candidate&&rich.contains(candidate.startContainer))range=candidate;
    }
   }catch{range=null;}
   if(!range){range=document.createRange();range.selectNodeContents(rich);range.collapse(false);}
   range.collapse(true);
   rich.focus({preventScroll:true});
   const selection=window.getSelection();
   selection.removeAllRanges();selection.addRange(range);
   savedFontRange=range.cloneRange();
   for(const file of images)void uploadBodyImage(file);
   if(images.length!==files.length)setMessage('Uploading valid images; unsupported files or files over 8 MB were skipped.',true);
  });
  document.querySelectorAll('#blog-editor-dialog [data-wrap]').forEach(b=>b.onclick=()=>format(b.dataset.wrap));
  $('blog-insert-paragraph').onclick=()=>format('p');
  $('blog-insert-link').onclick=insertLink;
  form.onsubmit=e=>{
   e.preventDefault();save(e.submitter?.id==='blog-editor-publish');
  };
  $('blog-editor-date').value=today();
 }
 init().catch(e=>console.warn('Blog manager initialization failed',e));
})();