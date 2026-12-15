// Only the sign-in shell is public. Each data request requires the owner token.
export function dashboard(nonce) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Contributions · BolKe Type</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#f5f6fa;color:#141c32;font:15px/1.5 system-ui,sans-serif}header{background:#111832;color:white}
main,nav{margin:auto;width:min(1110px,92%)}nav,.row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}nav{height:72px}
b{letter-spacing:-.5px;font-size:18px}b i{color:#99aeff;font-style:normal;margin-right:10px}
h1{letter-spacing:-1.4px;font-size:32px;margin:0}h2{font-size:18px;margin:0}
main{padding:36px 0}p{color:#59647e;margin:6px 0 16px}section,article,aside{background:white;border:1px solid #e0e4ef;border-radius:16px;padding:22px}
#login{max-width:430px;margin:10vh auto 0;padding:30px}
button,input,select{color:inherit;font:inherit;border:1px solid #d5daea;padding:10px 14px;border-radius:9px;background:white;min-width:0}
button{cursor:pointer;font-weight:600;font-size:14px;color:#29375f}button:hover{filter:brightness(.94)}button:disabled{opacity:.5;cursor:default}
.primary{background:#334edb;color:#fff;border-color:transparent}input,select{width:100%;display:block;margin:5px 0 15px}input[type=checkbox]{width:auto;display:inline;margin-right:8px}
label{display:block;font-size:14px}#msg{color:#354ea7;text-align:center}#msg.error{color:#a72a38}
.stats,.grid{display:grid;gap:14px;margin:22px 0}.stats{grid-template-columns:repeat(4,1fr)}.grid{grid-template-columns:minmax(0,2fr) minmax(270px,1fr);align-items:start}
article{font-size:13px;color:#586380}strong{display:block;font-size:26px;letter-spacing:-.8px;color:#101b35}
.scroll{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:14px;white-space:nowrap;margin:14px 0}
td,th{padding:13px 10px;border-bottom:1px solid #eceff5}th{font-size:12px;color:#5c6780}
td:last-child{color:#176951}td.warn{color:#994031}small{color:#566381}
@media(max-width:820px){.grid{grid-template-columns:minmax(0,1fr)}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}section,article,aside{padding:15px;min-width:0;overflow-wrap:anywhere}h1{font-size:26px}strong{font-size:21px}}
</style></head><body>
<header><nav><b><i>▏▎▌▎▏</i>BolKe Type</b><button id="lock" hidden>Sign out</button></nav></header>
<main>
<section id="login"><h1>Owner sign in</h1><p>Manage contributions and sponsor credits.</p>
<form id="enter"><label>Admin token<input id="token" type="password" required autocomplete="off"></label><button class="primary">Open dashboard</button></form></section>
<p id="msg" role="status"></p>
<div id="app" hidden>
<div class="row"><div><h1>Contributions</h1><small>Razorpay account · INR · amounts retained for 90 days</small></div>
<div><button id="refresh">Refresh</button> <button class="primary" id="sync">Sync payments</button></div></div>
<div class="stats"><article>Recorded amount<strong id="total"></strong></article><article>Verified captures<strong id="captures"></strong></article><article>₹1 payments<strong id="singles"></strong></article><article>Public sponsors<strong id="sponsors"></strong></article></div>
<small id="last"></small>
<div class="grid"><section><h2>Payment history</h2><p>References are shortened hashes. Dates show when records entered D1.</p>
<div class="scroll"><table><thead><tr><th>Recorded</th><th>Reference</th><th>Amount</th><th>Sponsor</th><th>Status</th></tr></thead><tbody id="rows"></tbody></table></div>
<div class="row"><button id="prev">Previous</button><small id="page"></small><button id="next">Next</button></div></section>
<aside><h2>Manage a payment</h2><p>Use the original ID from the Razorpay dashboard. No action here moves money.</p>
<form id="manage" autocomplete="off"><label>Action<select id="action"><option value="verify">Verify or recover</option><option value="approve">Publish or rename sponsor</option><option value="remove">Remove sponsor</option></select></label>
<label>Payment ID<input id="pid" required pattern="pay_[A-Za-z0-9]{1,64}" placeholder="pay_…"></label>
<label id="amount">Amount in whole rupees<input type="number" id="rupees" min="1" step="1" required></label>
<div hidden id="listing"><label>Approved name<input id="alias" maxlength="48"></label><label>Payer email<input type="email" id="email"></label>
<label><input id="consent" type="checkbox">The payer approved this exact name.</label><label><input id="confirmed" type="checkbox">I confirmed the project page and checked for disputes.</label></div>
<button class="primary" id="submit">Verify or recover</button></form>
<p>Refunds and disputes block public credit. Manage refunds in Razorpay.</p></aside></div></div>
</main>
<script nonce="${nonce}">
const el=id=>document.getElementById(id);
const fmt=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
const date=t=>t?new Date(t*1000).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST':'—';
let token='',page=0,timer;
function lock(){token='';location.reload()}
el('lock').onclick=lock;
function show(data){
 el('app').hidden=false;el('login').hidden=true;el('lock').hidden=false;
 for(const k of ['captures','singles','sponsors'])el(k).textContent=data.summary[k];
 el('total').textContent=fmt(data.summary.total);
 el('last').textContent=(data.sync.map(s=>s.source+' · '+date(s.completed)+(s.end_at?' (in progress)':'')).join('   /   ')||'No completed sync yet')+' · '+data.summary.blocked+' blocked';
 el('rows').replaceChildren();
 for(const r of data.rows){
 const row=el('rows').insertRow();
 for(const text of [date(r.recorded),r.ref,r.amount?fmt(r.amount):'—',r.alias||'—',r.blocked?'Blocked':r.amount?'Verified':'Credit only'])row.insertCell().textContent=text;
 if(r.blocked)row.lastChild.className='warn';
 }
 if(!data.rows.length)el('rows').insertRow().insertCell().textContent='No recorded payments.';
 page=data.page;el('page').textContent='Page '+(page+1);el('prev').disabled=!page;el('next').disabled=!data.next;
}
async function run(payload){
 const msg=el('msg');msg.className='';msg.textContent='Checking…';
 clearTimeout(timer);timer=setTimeout(lock,15*60*1000);
 const buttons=[...document.querySelectorAll('button:not(#lock),input,select')].filter(b=>!b.disabled);
 buttons.forEach(b=>b.disabled=true);
 let data;
 try {
 for(let i=0;i<24;i++){
 const res=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(payload),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
 data=await res.json();
 if(!res.ok){if(res.status===401&&!el('app').hidden)lock();msg.className='error';msg.textContent=data.error;return}
 msg.textContent=data.message;
 if(!data.more)break;
 }
 if(data.more)msg.textContent='Progress saved. Click Sync payments to continue.';
 if(payload.action==='approve'||payload.action==='remove'||payload.action==='verify'){el('manage').reset()}
 }catch{msg.className='error';msg.textContent='Connection interrupted. Refresh to check the latest records.'}
 finally{buttons.forEach(b=>b.disabled=false);edit();if(data?.summary)show(data)}
}
el('enter').onsubmit=e=>{e.preventDefault();token=el('token').value.trim();el('token').value='';run({action:'report'})};
el('refresh').onclick=()=>run({action:'report',page});
el('sync').onclick=()=>run({action:'sync'});
el('prev').onclick=()=>run({action:'report',page:page-1});
el('next').onclick=()=>run({action:'report',page:page+1});
function edit(){
 const action=el('action').value,approve=action==='approve';
 el('listing').hidden=!approve;
 for(const input of el('listing').querySelectorAll('input')){input.disabled=!approve;input.required=approve}
 el('amount').hidden=el('rupees').disabled=action==='remove';
 el('rupees').min=approve?1111:1;
 el('submit').textContent=el('action').selectedOptions[0].textContent;
}
el('action').onchange=edit;edit();
el('manage').onsubmit=e=>{
 e.preventDefault();
 const action=el('action').value;
 if(action==='remove'&&!confirm('Remove this sponsor from the public wall?'))return;
 run({action,id:el('pid').value.trim(),rupees:Number(el('rupees').value),...(action==='approve'?{name:el('alias').value,email:el('email').value,consent:el('consent').checked,pageConfirmed:el('confirmed').checked}:{})});
};
</script></body></html>`;
}
