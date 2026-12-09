(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('pay-form'), fields = $('pay-fieldset'), setting = $('pay-setting'), rate = $('pay-rate'), gas = $('pay-gas');
  const access = $('pay-access'), accessLink = $('pay-access-link'), feedback = $('pay-result'), status = $('pay-list-status');
  const comparison = $('pay-comparison'), rows = $('pay-rows'), table = $('pay-table-wrap'), count = $('pay-count');
  const filters = [['filter-state','state'],['filter-setting','setting'],['filter-type','employment_type']];
  const pageSize = 20;
  let db, canRead = false, canWrite = false, page = 0, requestId = 0, authVersion = 0, busy = false;
  let homeHealth = false;
  const korean = new URLSearchParams(location.search).get('site') === 'ko' || /community-ko(?:\.html)?$/.test(document.referrer.split('?')[0]);
  const community = korean ? 'community-ko.html' : 'community-en.html';
  document.querySelector('.pta-salary-back').href = community;
  const login = 'auth.html?next=pta-salary.html' + (korean ? '&site=ko' : '');
  const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2});
  function syncSetting() {
    const hh = setting.value === 'Home Health';
    if(hh !== homeHealth) { rate.value = ''; gas.checked = false; }
    homeHealth = hh;
    $('pay-rate-label').textContent = hh ? '$ Rate / visit' : '$ Rate / hour';
    $('pay-gas-row').hidden = !hh;
    gas.disabled = !hh;
  }
  setting.addEventListener('change', syncSetting);
  syncSetting();
  function say(message, error = false) { feedback.hidden = !message; feedback.textContent = message; feedback.dataset.error = String(error); }
  function listMessage(message) { status.textContent = message; status.hidden = !message; }
  function setAccess(message, link, label) {
    access.textContent = message; access.hidden = !message;
    accessLink.hidden = !link;
    if(link){ accessLink.href = link; accessLink.textContent = label; }
    fields.disabled = !canWrite;
  }
  function resetList(message) {
    ++requestId; rows.replaceChildren(); table.hidden = true; count.textContent = ''; $('pay-pages').hidden = true;
    comparison.hidden = !canRead; listMessage(message);
  }
  async function readReports() {
    if(!db || !canRead) return;
    const id = ++requestId;
    listMessage('Loading member reports…');
    table.hidden = true; $('pay-pages').hidden = true; count.textContent = '';
    try {
      let query = db.from('pta_pay_insights').select('state,setting,employment_type,rate,gas_reimbursement,report_month',{count:'exact'});
      for(const [el,column] of filters) if($(el).value) query = query.eq(column,$(el).value);
      const {data,error,count:total} = await query.order('report_month',{ascending:false}).order('state').order('setting').order('employment_type').order('rate').order('gas_reimbursement').range(page*pageSize,(page+1)*pageSize-1);
      if(id !== requestId || !canRead) return;
      if(error) throw error;
      const n = total ?? 0;
      if(page > 0 && n <= page*pageSize){ page = Math.max(0,Math.ceil(n/pageSize)-1); return readReports(); }
      count.textContent = n + (n === 1 ? ' report' : ' reports');
      const frag = document.createDocumentFragment();
      for(const r of data || []){
        const tr = document.createElement('tr');
        const month = new Date(r.report_month + 'T00:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
        const cells = [r.state,r.setting,r.employment_type,currency.format(Number(r.rate))+(r.setting==='Home Health'?' / visit':' / hr'),r.setting==='Home Health'?(r.gas_reimbursement?'Yes':'No'):'—',month];
        for(const val of cells){ const td = document.createElement('td'); td.textContent = val; tr.append(td); }
        frag.append(tr);
      }
      rows.replaceChildren(frag);
      table.hidden = !n;
      listMessage(n ? '' : (filters.some(([id])=>$(id).value)?'No matching reports yet. Try another filter.':'No member pay reports yet. Be the first to share your pay.'));
      const totalPages = Math.ceil(n/pageSize);
      $('pay-pages').hidden = totalPages <= 1;
      $('pay-prev').disabled = page === 0; $('pay-next').disabled = page+1 >= totalPages;
      $('pay-page-label').textContent = 'Page '+(page+1)+' of '+totalPages;
    } catch { if(id === requestId && canRead) listMessage('Could not load reports. Please refresh and try again.'); }
  }
  for(const [id] of filters) $(id).addEventListener('change',()=>{ page=0; void readReports(); });
  $('pay-prev').addEventListener('click',()=>{ if(page>0){page--;void readReports();} });
  $('pay-next').addEventListener('click',()=>{page++;void readReports();});
  async function refreshAccess(){
    const version = ++authVersion;
    canRead = canWrite = false; setAccess('Checking member access…'); resetList('Checking member access…');
    try {
      const {data:{user},error:authError} = await db.auth.getUser();
      if(version !== authVersion) return;
      if(!user){ setAccess('Log in to view member pay reports and register your pay.',login,'Log in'); listMessage('Reports are available to verified community members.'); return; }
      if(authError) throw authError;
      const [membership, allowed] = await Promise.all([db.from('pta_members').select('member_type,membership_status').eq('user_id',user.id).maybeSingle(),db.rpc('pta_is_member')]);
      if(version !== authVersion) return;
      if(membership.error || allowed.error) throw membership.error || allowed.error;
      canRead = allowed.data === true;
      canWrite = canRead && membership.data?.membership_status === 'approved' && membership.data?.member_type === 'PTA';
      if(canWrite) setAccess('');
      else if(canRead) setAccess('Only verified licensed PTA members can register pay. You can still compare member reports.');
      else setAccess('Verified community membership is required.',community,'Go to PTA Community');
      comparison.hidden = !canRead;
      if(canRead){ page=0; void readReports(); } else listMessage('Reports are available to verified community members.');
    } catch { if(version === authVersion){ setAccess('Unable to check access. Please refresh and try again.'); listMessage('Unable to load member reports.'); } }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if(!canWrite || !db || busy || !form.reportValidity()) return;
    const price = Number(rate.value);
    if(!Number.isFinite(price) || price <= 0 || price > 1000){say('Enter a valid USD rate.',true);return;}
    const payload = {state:$('pay-state').value,setting:setting.value,employment_type:$('pay-type').value,rate:price,gas_reimbursement:homeHealth?gas.checked:null};
    const version = authVersion;
    busy = true; fields.disabled = true; say('Saving your report…');
    try {
      const inserted = await db.from('pta_pay_insights').insert(payload);
      if(version !== authVersion) return;
      if(inserted.error?.code === '23505'){
        const updated = await db.from('pta_pay_insights').update({rate:payload.rate,gas_reimbursement:payload.gas_reimbursement}).eq('state',payload.state).eq('setting',payload.setting).eq('employment_type',payload.employment_type).select('state');
        if(updated.error || updated.data?.length !== 1) throw updated.error || new Error('Update denied');
      } else if(inserted.error) throw inserted.error;
      if(version !== authVersion) return;
      say(inserted.error ? 'Your anonymous pay report has been updated.' : 'Your pay has been registered anonymously. Thank you!');
      form.reset(); syncSetting(); page=0; void readReports();
    } catch { if(version === authVersion) say('Your report could not be saved. Please check your membership and try again.',true); }
    finally {busy=false;fields.disabled=!canWrite;}
  });
  if(!window.supabase?.createClient || !window.TYC_SUPABASE_URL || !window.TYC_SUPABASE_PUBLISHABLE_KEY){
    setAccess('Connection unavailable. Please refresh and try again.'); listMessage('Unable to load member reports.'); return;
  }
  db = window.supabase.createClient(window.TYC_SUPABASE_URL,window.TYC_SUPABASE_PUBLISHABLE_KEY);
  db.auth.onAuthStateChange((event)=>{ if(event==='SIGNED_IN'||event==='SIGNED_OUT'||event==='USER_UPDATED') setTimeout(()=>{say('');void refreshAccess();},0); });
  void refreshAccess();
})();
