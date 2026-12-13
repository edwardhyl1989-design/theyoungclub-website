/* Run with Node + Playwright (Chromium): node tests/community-rich-tables.cjs */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const sample=`<article style="font-family:inherit; font-size:15px;line-height:1.7;max-width:100%">
<h2 style="font-size:24px;margin:0 0 16px">Home Health PTA</h2>
<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:center;font-size:14px">
<caption>Annual income</caption><thead><tr style="background:rgba(128,128,128,.1)"><th scope="col" style="padding:12px 6px;border-bottom:2px solid #aaa">Per Visit</th><th>30 Visits/Wk</th><th>40 Visits/Wk</th></tr></thead><tbody>
<tr><td>$55</td><td>$79,200</td><td>$105,600</td></tr><tr style="background:rgba(190,155,85,.1);font-weight:700"><td>$75</td><td>$108,000</td><td>$144,000</td></tr></tbody></table></div>
<div style="border-left:3px solid #b69a65;background:rgba(190,155,85,.06);padding:14px 16px;margin:16px 0"><strong>43.3 hours/week</strong></div>
<table style="width:100%;text-align:center"><thead><tr><th>Per Visit</th><th>60 Min</th><th>75 Min</th><th>90 Min</th></tr></thead><tbody><tr><td>$65</td><td>$65/hr</td><td>$52/hr</td><td>$43.33/hr</td></tr></tbody></table><hr><p><a href="https://www.irs.gov/">Source</a></p></article>`;
const malicious=`<article onclick="window.pwned=1"><table style="position:fixed;z-index:9999;background-image:url(https://invalid.example/track);color:rgb(1,2,3)"><tr><td colspan="2" onmouseover="window.pwned=1" style="background:rgba(190,155,85,.1);width:9000px;position:absolute;--evil:url(https://invalid.example/track)">Safe</td></tr></table>
<script>window.pwned=1</script><svg><foreignObject><p>BAD</p></foreignObject></svg><math><mtext>BAD</mtext></math><iframe srcdoc="<script>window.pwned=1</script>"></iframe><img src="https://invalid.example/track" onerror="window.pwned=1"><a href="javascript:window.pwned=1">Bad link</a><p style="background:url(https://invalid.example/track);font-family:evil;transform:scale(10);padding:999px">Text</p></article>`;
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1280,height:900},{width:375,height:812}]){
   const page=await browser.newPage({viewport});
   const requests=[];page.on('request',r=>requests.push(r.url()));
   await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body class="fitness-page" data-audience="en"><main style="margin:12px;max-width:900px"><div id="host"></div><div id="detail" class="community-rich-content"></div><div id="preview"></div></main></body>');
   for(const file of ['community-rich-editor.css','community-rich-tables.css','movement-professionals-v2.css'])await page.addStyleTag({path:path.join(root,file)});
   await page.addScriptTag({path:path.join(root,'community-rich-editor.js')});
   const state=await page.evaluate(({sample,malicious})=>{
    const rich=window.TYC_CommunityRich;
    const editor=rich.mount(document.querySelector('#host'),'',null,{id:'test'});
    const buttons=()=>Array.from(document.querySelectorAll('#host button'));
    const toggle=()=>buttons().find(b=>['HTML','Visual'].includes(b.textContent.trim()));
    toggle().click();
    document.querySelector('.community-rich-source').value=sample;
    const sourceSaved=editor.value();
    toggle().click();
    const visualSaved=editor.value();
    const visualCount=document.querySelectorAll('#host table').length;
    const roundtrip=rich.cleaned(visualSaved);
    rich.render(document.querySelector('#detail'),JSON.parse(JSON.stringify({body:visualSaved})).body,null);
    const detail=document.querySelector('#detail');
    const rows=detail.querySelectorAll('tr').length;
    const gold=getComputedStyle(detail.querySelector('tbody tr:nth-child(2)')).backgroundColor;
    const align=getComputedStyle(detail.querySelector('th')).textAlign;
    const boxBorder=getComputedStyle(detail.querySelector('article > div[style*="border-left"]')).borderLeftWidth;
    const wrappers=detail.querySelectorAll('.tyc-rich-table-scroll').length;
    const legacy=rich.cleaned('Old post\n\nSecond line');
    const image=rich.cleaned('<p><img data-tyc-path="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.jpg" style="width:240px"></p>');
    const removed=rich.cleaned(malicious);
    const safe=document.createElement('div');rich.render(safe,removed,null);document.body.append(safe);
    const bad=safe.querySelector('script,svg,math,iframe,object,img,[onclick],[onmouseover],[onerror],[srcdoc],a[href^="javascript:"]');
    const unsafeCss=/position:|z-index:|url\(|transform:|--evil|9000px|999px/.test(removed);
    rich.preview(document.querySelector('#preview'),sample,null);
    const previewTable=document.querySelector('#preview table');
    const wide='<table style="width:900px"><tr>'+Array.from({length:12},(_,i)=>'<td>Column '+i+'</td>').join('')+'</tr></table>';
    rich.render(detail,wide,null);
    const wrap=detail.querySelector('.tyc-rich-table-scroll');
    return {same:sourceSaved===visualSaved&&roundtrip===visualSaved,visualCount,rows,gold,align,boxBorder,wrappers,legacy,image,bad:!!bad,unsafeCss,previewTable:!!previewTable,pwned:window.pwned,scrollWidth:wrap.scrollWidth,clientWidth:wrap.clientWidth,pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,plain:rich.plain(sample)};
   },{sample,malicious});
   assert.equal(state.same,true);assert.equal(state.visualCount,2);assert.equal(state.rows,5);assert.equal(state.gold,'rgba(190, 155, 85, 0.1)');assert.equal(state.align,'center');assert.equal(state.boxBorder,'3px');assert.equal(state.wrappers,2);assert.match(state.legacy,/Old post.*Second line/s);assert.match(state.image,/data-tyc-path/);assert.equal(state.bad,false);assert.equal(state.unsafeCss,false);assert.equal(state.previewTable,false);assert.equal(state.pwned,undefined);assert.match(state.plain,/\$55\s+\$79,200/);assert.ok(state.pageWidth<=state.viewport);if(viewport.width<500)assert.ok(state.scrollWidth>state.clientWidth);
   assert.ok(!requests.some(u=>u.includes('invalid.example')));
   console.log(viewport.width+'px: source → visual → save → render; styles, legacy, images, preview, XSS, responsive overflow PASS');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
