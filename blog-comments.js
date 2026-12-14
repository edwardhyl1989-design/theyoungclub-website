/* Compact comment composer v2: inline reaction icons and posting actions. */
/* THE YOUNG CLUB PTA BLOG guest comments with up to five nested reply levels. */
(function(){
  'use strict';
  const root=document.getElementById('comment-box');
  if(!root)return;
  const projectUrl=String(window.TYC_SUPABASE_URL||'').replace(/\/$/,'');
  const projectKey=String(window.TYC_SUPABASE_PUBLISHABLE_KEY||'');
  if(!projectUrl.startsWith('https://') || !projectKey || projectUrl.includes('PASTE_') || projectKey.includes('PASTE_') || !window.supabase){
    root.textContent='Comments are temporarily unavailable.';return;
  }
  const client=window.supabase.createClient(projectUrl,projectKey);
  const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;};
  const dateFmt=new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  function appendBadge(target,role){
    if(role!=='PTA' && role!=='SPTA')return;
    const badge=el('span','tyc-credential-status tyc-blog-badge'+(role==='SPTA'?' is-spta':''),role);
    badge.setAttribute('aria-label','Verified '+role);target.append(badge);
  }
  const privateStyle=el('style');privateStyle.textContent='.tyc-guest-private-inbox{margin:10px 0 16px;border:1px solid #e2e3e6;border-radius:7px;padding:8px 10px}.tyc-guest-private-inbox[hidden],.tyc-guest-private-password[hidden]{display:none!important}.tyc-guest-private-inbox summary{cursor:pointer;color:#76551e;font:600 12px/1.5 Arial,sans-serif}.tyc-guest-private-unlock{display:grid;gap:6px;margin-top:8px}.tyc-guest-private-unlock input{width:100%;box-sizing:border-box;border:1px solid #d5d7da;border-radius:5px;padding:7px;font-size:14px}.tyc-guest-private-unlock button{justify-self:start}.tyc-blog-private-toggle{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;background:#fff;border:1px solid #d5d7da;border-radius:6px;color:#a58b57;padding:6px 8px;min-height:32px;cursor:pointer;font:600 12px/1.2 Arial,sans-serif}.tyc-blog-private-toggle[aria-pressed=true]{background:#14243b;color:#e6cc94;border-color:#c6a66b}.tyc-blog-private-toggle:disabled{opacity:.75;cursor:default}.tyc-blog-private-note{font:11px/1.4 Arial,sans-serif;color:#76551e;margin:4px 0 0}.tyc-blog-private-badge{display:inline-flex;align-items:center;gap:3px;margin-inline:6px;padding:3px 6px;border:1px solid #d3bd92;border-radius:5px;background:#14243b;color:#e6cc94;font:700 10px/1.2 Arial,sans-serif;white-space:nowrap}.tyc-blog-private-note[hidden]{display:none!important}@media(max-width:500px){.tyc-blog-private-toggle{font-size:11px;padding:6px 5px;min-height:36px}}';privateStyle.textContent+="#comment-box .tyc-comment-form .tyc-comment-submit-actions button.tyc-blog-private-toggle{background:#fff!important;color:#18283e!important;border:1px solid #bca16b!important;box-shadow:none!important;min-height:36px;padding:7px 10px;font-size:12px}#comment-box .tyc-comment-form .tyc-comment-submit-actions button.tyc-blog-private-toggle[aria-pressed=\"true\"]{background:#14243b!important;color:#e6cc94!important;border-color:#c5a66b!important}#comment-box .tyc-blog-private-toggle svg{color:#bca16b!important;flex-shrink:0}#comment-box .tyc-blog-private-toggle[aria-pressed=\"true\"] svg{color:#e6cc94!important}";privateStyle.textContent+="#comment-box .tyc-comment-form .tyc-comment-submit-actions button.tyc-blog-private-toggle{display:inline-flex!important;align-items:center;justify-content:center;gap:6px!important;background:#fff!important;color:#18283e!important;border:1px solid #c5b48f!important;border-radius:7px!important;box-shadow:none!important;min-height:36px!important;height:auto!important;width:auto!important;min-width:0!important;padding:7px 10px!important;font:600 12px/1.2 Arial,sans-serif!important;flex:0 0 auto!important}#comment-box .tyc-comment-form .tyc-comment-submit-actions button.tyc-blog-private-toggle[aria-pressed=\"true\"]{background:linear-gradient(135deg,#14243b,#263850)!important;color:#e6cc94!important;border-color:#c5a66b!important}#comment-box .tyc-blog-private-toggle svg{color:#bca16b!important;width:15px!important;height:15px!important;flex-shrink:0}#comment-box .tyc-blog-private-toggle[aria-pressed=\"true\"] svg{color:#e6cc94!important}";privateStyle.textContent+='#comment-box .tyc-blog-private-badge{background:transparent!important;border:0!important;color:#b49760!important;padding:2px!important;margin-left:auto}#comment-box .tyc-comment-name{color:#18283e!important}#comment-box .tyc-comments-count{color:#18283e!important}';document.head.append(privateStyle);
  function makeForm(post, parentId, onSuccess, member, options={}){
    const form=el('form','tyc-comment-form');
    const nameLabel=el('label','tyc-comment-field tyc-comment-name-field');nameLabel.append(el('span','tyc-comment-field-label','Name / 닉네임'));
    const name=el('input');name.type='text';name.maxLength=50;name.minLength=2;name.required=true;name.autocomplete='nickname';name.placeholder='Name / 닉네임';nameLabel.append(name);
    const textLabel=el('label','tyc-comment-field tyc-comment-text-field');textLabel.append(el('span','tyc-comment-field-label',parentId?'Reply / 답글':'Comment / 댓글'));
    const message=el('textarea');message.required=true;message.maxLength=2000;message.minLength=2;message.rows=2;message.placeholder=parentId?'Write a reply... / 답글을 남겨주세요':'Share your experience or question...';textLabel.append(message);
    const toolbar=el('div','tyc-comment-toolbar'),reactionHost=el('div','tyc-comment-reactions'),actions=el('div','tyc-comment-submit-actions');
    toolbar.append(reactionHost,actions);
    const reactions=window.TYC_BlogReactions;
    if(reactions)reactions.attach(reactionHost,{
      onEmoji:emoji=>{
        const start=message.selectionStart??message.value.length,end=message.selectionEnd??start;
        message.setRangeText(emoji,start,end,'end');message.focus();
      },
      onGif:id=>{
        const token=reactions.token(id);
        if(!token)return;
        const start=message.selectionStart??message.value.length,end=message.selectionEnd??start;
        message.setRangeText('\n'+token+'\n',start,end,'end');message.focus();
      }
    });
    const emoji=reactionHost.querySelector('.tyc-blog-reaction-row button:first-child'),gif=reactionHost.querySelector('.tyc-blog-reaction-row button:nth-child(2)');
    if(emoji){emoji.setAttribute('aria-label','Emoji / 이모지');emoji.title='Emoji';emoji.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14c1.1 2.5 6.9 2.5 8 0"/><circle cx="9" cy="9" r=".8" fill="currentColor"/><circle cx="15" cy="9" r=".8" fill="currentColor"/></svg>';}
    if(gif){gif.setAttribute('aria-label','Search GIF');gif.title='GIF';gif.textContent='GIF';}
    const trapLabel=el('label','tyc-honeypot','Website (leave blank)');
    const trap=el('input');trap.type='text';trap.name='website';trap.tabIndex=-1;trap.autocomplete='off';trapLabel.append(trap);
    let privateSelected=options.privateThread===true;
    const privateButton=el('button','tyc-blog-private-toggle');privateButton.type='button';
    const privateNote=el('p','tyc-blog-private-note');privateNote.hidden=true;
    const passwordLabel=el('label','tyc-comment-field tyc-guest-private-password');passwordLabel.hidden=true;
    passwordLabel.append(el('span','tyc-comment-field-label','Private comment password / 비밀번호 (8+ characters)'));
    const guestPassword=el('input');guestPassword.type='password';guestPassword.minLength=8;guestPassword.maxLength=72;guestPassword.autocomplete='new-password';guestPassword.placeholder='Create a comment password';passwordLabel.append(guestPassword);
    const renderPrivate=()=>{
      privateButton.innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/></svg><span>Private / 비밀</span>';
      privateButton.setAttribute('aria-pressed',String(privateSelected));
      privateButton.title=options.privateThread?'Replies to a private comment stay private':'Only the blog author and comment writer can see this comment';
      privateNote.hidden=!privateSelected;
      passwordLabel.hidden=!!member||!privateSelected;guestPassword.required=!member&&privateSelected;
      if(privateSelected)privateNote.textContent=member?'Only the blog author and the comment participant can read this. / 블로그 작성자와 비밀 댓글 작성자만 볼 수 있습니다.':'Remember your password to read your comment and replies. / 비밀번호를 기억해 주세요.';
    };
    privateButton.disabled=options.privateThread===true;
    privateButton.addEventListener('click',()=>{
      if(options.adminGuestReply){privateNote.hidden=false;privateNote.textContent='A guest cannot receive a private reply. / 비회원 댓글에는 비밀 답글을 보낼 수 없어요.';return;}
      privateSelected=!privateSelected;renderPrivate();
    });
    renderPrivate();actions.append(privateButton);
    const submit=el('button','tyc-comment-submit',parentId?'Reply':'Post');submit.type='submit';submit.setAttribute('aria-label',parentId?'Post reply / 답글 등록':'Post comment / 댓글 등록');actions.append(submit);
    const status=el('p','tyc-comments-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    if(member){
      const identity=el('div','tyc-comment-identity');
      identity.append(el('span','tyc-comment-as','Posting as / 작성자'),el('strong','tyc-comment-name',member.nickname||'Registered member'));
      appendBadge(identity,member.badge);form.append(identity);
      name.required=false;
    }else form.append(nameLabel);
    form.append(textLabel,passwordLabel,trapLabel,toolbar,privateNote,status);
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(!form.reportValidity())return;
      submit.disabled=true;status.textContent=parentId?'Posting reply...':'Posting comment...';
      try{
        const {data:{session:activeSession},error:sessionError}=await client.auth.getSession();
        if(sessionError)throw sessionError;
        if((activeSession?.user?.id||null)!==(member?.id||null))throw Error('Your login changed. Refresh this page and try again.');
        const args={p_post_id:post.id,p_display_name:member?'Registered member':name.value,p_message:message.value,p_website:trap.value,p_parent_id:parentId};
        // Never fall back to public posting if private submission fails.
        const result=privateSelected?(member?await client.rpc('blog_comment_submit_v2',{...args,p_private:true}):await client.rpc('blog_guest_private_submit',{...args,p_password:guestPassword.value})):await client.rpc('blog_comment_submit',args);
        if(result.error)throw result.error;
        if(privateSelected&&!member){options.onReceipt?.(String(result.data));guestPassword.value='';}
        message.value='';status.textContent=privateSelected?'Private comment posted. / 비밀 댓글이 등록됐습니다.':parentId?'Reply published! / 답글이 등록됐습니다.':'Comment published! / 댓글이 등록됐습니다.';
        if(!options.privateThread){privateSelected=false;renderPrivate();}
        window.dispatchEvent(new Event('tyc-admin-queue-updated'));
        await onSuccess();
      }catch(err){status.textContent='Could not publish: '+(err.message||'Please try again.');}
      finally{submit.disabled=false;}
    });
    return {form,focus:member?message:name};
  }
  async function mount(post){
    root.className='tyc-comments';root.replaceChildren();
    const intro=el('p','tyc-comments-intro','Share your thoughts / 의견을 남겨주세요. No account or approval required.');
    const count=el('p','tyc-comments-count','Comments');
    const list=el('div','tyc-comment-list');
    let admin=false,member=null;
    try{
      const {data:{session}}=await client.auth.getSession();
      if(session){
        member={id:session.user.id,nickname:'Registered member',badge:null};
        const [adminResult,cardResult]=await Promise.all([
          client.from('job_admins').select('user_id').eq('user_id',session.user.id).maybeSingle(),
          client.rpc('tyc_member_card',{p_member:session.user.id})
        ]);
        admin=!!adminResult.data;
        const card=cardResult.data;
        if(card){member.nickname=card.nickname||member.nickname;member.badge=card.verified_role;}
        intro.textContent='Share your thoughts / 의견을 남겨주세요.';
      }
    }catch(_){/* show no admin controls */}
    // Guests prove ownership using an unguessable receipt and the password.
    // Only the receipt is stored locally; passwords and retrieved private content are never persisted.
    const receiptKey='tyc-guest-private-comment:'+post.id;
    const guestPanel=el('details','tyc-guest-private-inbox');guestPanel.hidden=true;
    guestPanel.append(el('summary','','🔒 View my private comment / 내 비밀 댓글 확인'));
    const unlockForm=el('form','tyc-guest-private-unlock');
    const receiptLabel=el('label','tyc-comment-field','Receipt code / 확인 코드');
    const receipt=el('input');receipt.required=true;receipt.placeholder='Comment receipt code';receipt.autocomplete='off';receiptLabel.append(receipt);
    try{receipt.value=localStorage.getItem(receiptKey)||'';}catch{}
    const unlockLabel=el('label','tyc-comment-field','Comment password / 비밀번호');
    const unlockPassword=el('input');unlockPassword.type='password';unlockPassword.required=true;unlockPassword.minLength=8;unlockPassword.maxLength=72;unlockPassword.autocomplete='off';unlockLabel.append(unlockPassword);
    const unlock=el('button','tyc-blog-private-toggle','View / 확인');unlock.type='submit';
    const unlockStatus=el('p','tyc-comments-status');unlockStatus.setAttribute('role','status');
    const unlocked=el('div','tyc-guest-private-results');
    unlockForm.append(receiptLabel,unlockLabel,unlock,unlockStatus);guestPanel.append(unlockForm,unlocked);
    let unlockGeneration=0;
    guestPanel.addEventListener('toggle',()=>{if(!guestPanel.open){++unlockGeneration;unlockPassword.value='';unlocked.replaceChildren();unlock.disabled=false;}});
    const onReceipt=code=>{
      if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(code))return;
      receipt.value=code;try{localStorage.setItem(receiptKey,code);}catch{}
      guestPanel.open=false;unlocked.replaceChildren();unlockStatus.textContent='Private comment posted. Save the receipt code and password for future access. / 확인 코드와 비밀번호를 보관해 주세요.';
    };
    unlockForm.addEventListener('submit',async e=>{
      e.preventDefault();if(!unlockForm.reportValidity())return;
      const code=receipt.value.trim();if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(code)){unlockStatus.textContent='Enter a valid receipt code.';return;}
      const generation=++unlockGeneration;unlock.disabled=true;unlocked.replaceChildren();unlockStatus.textContent='Checking…';
      try{
        const {data,error}=await client.rpc('blog_guest_private_read',{p_post_id:post.id,p_receipt_id:code,p_password:unlockPassword.value});
        if(generation!==unlockGeneration)return;
        if(error||!data?.ok)throw Error('Incorrect code/password, or too many attempts. Try again later.');
        try{localStorage.setItem(receiptKey,code);}catch{}
        unlockStatus.textContent='Private comment and replies / 비밀 댓글 및 답글';
        for(const item of data.comments||[]){
          const row=el('div','tyc-comment');const head=el('div','tyc-comment-head');
          head.append(el('strong','tyc-comment-name',item.display_name),el('span','tyc-comment-date',dateFmt.format(new Date(item.created_at))));
          const content=el('p','tyc-comment-message');if(window.TYC_BlogReactions)window.TYC_BlogReactions.render(content,item.message);else content.textContent=item.message;
          row.append(head,content);unlocked.append(row);
        }
      }catch(error){if(generation===unlockGeneration)unlockStatus.textContent=error.message||'Could not open comment.';}
      finally{if(generation===unlockGeneration){unlockPassword.value='';unlock.disabled=false;}}
    });
    const top=makeForm(post,null,refresh,member,{onReceipt});
    root.append(intro,top.form,guestPanel,count,list);
    let badges=new Map(),scrolledToComment=false;
    function addRow(item, target, depth){
      const row=el('div','tyc-comment');row.id='blog-comment-'+String(item.id);
      const header=el('div','tyc-comment-head');
      const nameNode=el('span','tyc-comment-name',item.display_name);if(item.member_id){nameNode.dataset.tycMember=item.member_id;nameNode.tabIndex=0;nameNode.setAttribute('role','button');}const author=el('span','tyc-comment-author');author.append(nameNode);appendBadge(author,badges.get(item.id));header.append(author,el('span','tyc-comment-date',dateFmt.format(new Date(item.created_at))));if(item.is_private){const locked=el('span','tyc-blog-private-badge');locked.innerHTML='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/></svg>';locked.setAttribute('aria-label','Private comment');locked.title='Visible only to the private comment participants';header.append(locked);}
      if(admin){
        const del=el('button','tyc-delete','Delete');del.type='button';
        del.addEventListener('click',async()=>{
          const question=depth>0?'Delete this reply and all replies beneath it? / 이 답글과 하위 답글을 삭제할까요?':'Delete this comment and all replies beneath it? / 댓글과 하위 답글을 모두 삭제할까요?';
          if(!confirm(question))return;
          del.disabled=true;
          const {error}=await client.rpc('blog_comment_delete',{p_comment_id:item.id});
          if(error){alert('Could not delete comment: '+error.message);del.disabled=false;return;}
          await refresh();window.dispatchEvent(new Event('tyc-admin-queue-updated'));
        });
        header.append(del);
      }
      const content=el('p','tyc-comment-message');
      if(window.TYC_BlogReactions)window.TYC_BlogReactions.render(content,item.message);
      else content.textContent=item.message;
      row.append(header,content);
      if(item.placeholder && item.guest_unlock){
        const form=el('form','tyc-guest-private-unlock'), pw=el('input'), btn=el('button','tyc-blog-private-toggle','Unlock / 확인'), status=el('p','tyc-comments-status');
        pw.type='password';pw.required=true;pw.minLength=8;pw.maxLength=72;pw.placeholder='Comment password / 비밀번호';btn.type='submit';
        form.hidden=true;const open=el('button','tyc-reply-action','Unlock / 확인');open.type='button';open.onclick=()=>{form.hidden=!form.hidden;if(!form.hidden)pw.focus();};
        form.append(pw,btn,status);row.append(open,form);
        form.onsubmit=async e=>{e.preventDefault();btn.disabled=true;try{
          const {data,error}=await client.rpc('blog_guest_private_read',{p_post_id:post.id,p_receipt_id:item.id,p_password:pw.value});
          if(error||!data?.ok){status.textContent='Incorrect password or too many attempts.';return;}
          const own=data.comments.find(c=>c.id===item.id);if(!own)return;
          content.textContent=own.message;
          for(const c of data.comments){if(c.id===item.id)continue;const target=document.getElementById('blog-comment-'+c.id);const body=target?.querySelector('.tyc-comment-message');if(body)body.textContent=c.message;}
          status.replaceChildren();const edit=el('button','tyc-blog-private-toggle','Edit / 수정'),del=el('button','tyc-blog-private-toggle','Delete / 삭제');edit.type=del.type='button';
          const manage=async(action,message)=>{const result=await client.rpc('blog_guest_private_manage',{p_post_id:post.id,p_receipt_id:item.id,p_password:pw.value,p_action:action,p_message:message});if(result.error||!result.data?.ok){alert('Could not complete action. Check password.');return;}pw.value='';await refresh();};
          edit.onclick=()=>{const value=prompt('Edit comment',own.message);if(value!==null)manage('edit',value);};del.onclick=()=>{if(confirm('Delete this comment?'))manage('delete',null);};status.append(edit,del);
        }finally{btn.disabled=false;}};
      }
      if(depth<5 && !item.placeholder){
        const action=el('button','tyc-reply-action','Reply / 답글');action.type='button';
        const holder=el('div','tyc-inline-reply');holder.hidden=true;
        const nested=makeForm(post,item.id,async()=>{holder.hidden=true;await refresh();},member,{privateThread:item.is_private===true,adminGuestReply:admin&&!item.is_private&&!item.member_id,onReceipt});
        const cancel=el('button','tyc-cancel-reply','Cancel / 취소');cancel.type='button';cancel.addEventListener('click',()=>{holder.hidden=true;action.setAttribute('aria-expanded','false');});
        const actions=nested.form.querySelector('.tyc-comment-submit-actions');
        cancel.textContent='Cancel';cancel.setAttribute('aria-label','Cancel reply / 답글 취소');actions.prepend(cancel);holder.append(nested.form);
        action.setAttribute('aria-expanded','false');
        action.addEventListener('click',()=>{
          holder.hidden=!holder.hidden;
          action.setAttribute('aria-expanded',String(!holder.hidden));
          if(!holder.hidden)nested.focus.focus();
        });
        row.append(action,holder);
      }
      target.append(row);
      return row;
    }
    async function refresh(){
      const [{data:visible,error},badgeResult,placeholderResult]=await Promise.all([
        client.from('blog_guest_comments').select('id,display_name,message,created_at,parent_id,member_id,is_private')
          .eq('post_id',post.id).order('created_at',{ascending:true}).limit(500),
        client.rpc('tyc_blog_comment_badges',{p_post_id:post.id}),client.rpc('blog_private_placeholders',{p_post_id:post.id})
      ]);
      const data=[...(visible||[]),...(placeholderResult.data||[]).filter(x=>!(visible||[]).some(v=>v.id===x.id)).map(x=>({...x,placeholder:true,message:'비밀댓글입니다.'}))].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
      badges=new Map((badgeResult.data||[]).map(b=>[b.comment_id,b.badge]));
      list.replaceChildren();
      if(error){list.append(el('p','tyc-comments-intro','Could not load comments. Please try again.'));return;}
      count.textContent=`Comments (${data.length}${data.length===500?'+':''})`;
      if(!data.length){list.append(el('p','tyc-comments-intro','Be the first to comment. / 첫 댓글을 남겨주세요.'));return;}
      const byParent=new Map();
      const ids=new Set(data.map(item=>item.id));
      for(const item of data){
        const parentKey=item.parent_id && ids.has(item.parent_id)?item.parent_id:null;
        if(!byParent.has(parentKey))byParent.set(parentKey,[]);
        byParent.get(parentKey).push(item);
      }
      const rendered=new Set();
      function draw(item,target,depth){
        if(rendered.has(item.id))return; // defensive guard against malformed cycles
        rendered.add(item.id);
        const row=addRow(item,target,depth);
        const children=byParent.get(item.id)||[];
        if(children.length && depth<6){
          const replies=el('div','tyc-replies');
          for(const child of children)draw(child,replies,depth+1);
          row.append(replies);
        }
      }
      for(const item of byParent.get(null)||[])draw(item,list,0);
      // Defensive fallback for legacy malformed/orphaned threads.
      for(const item of data){if(!rendered.has(item.id))draw(item,list,0);}
      if(!scrolledToComment&&location.hash.startsWith('#blog-comment-')){try{const target=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(target&&list.contains(target)){scrolledToComment=true;target.scrollIntoView({block:'center'});}}catch{}}

    }
    await refresh();
  }
  window.TYC_mountBlogGuestComments=mount;
})();
