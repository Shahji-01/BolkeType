// This self-contained function is serialized into the nonce-protected document.
export const mount = String.raw`function mount() {
  const el = (id) => document.getElementById(id);
  const text = (id, value) => {
    el(id).textContent = value;
  };
  const node = (name, value = '') => {
    const n = document.createElement(name);
    n.textContent = value;
    return n;
  };
  const fmt = (n, currency = 'INR') =>
    Number.isFinite(n)
      ? new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency,
          minimumFractionDigits: n % 100 ? 2 : 0,
        }).format(n / 100)
      : '—';
  const date = (t) =>
    t
      ? new Date(t * 1000).toLocaleString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'Asia/Kolkata',
        })
      : '—';
  const dayLabel = (d) =>
    new Date(d * 86400000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  let token = '',
    page = 0,
    view = 'Overview',
    timer,
    toast,
    busy = false,
    until,
    searchTimer,
    summaryData;
  const drawer = el('drawer');
  const isProvider = () => view === 'Razorpay';
  function message(value, error = false) {
    const msg = el('msg');
    clearTimeout(toast);
    (drawer.open ? drawer : document.body).append(msg);
    msg.hidden = !value;
    msg.textContent = value;
    msg.className = error ? 'error' : '';
    if (value && !error)
      toast = setTimeout(() => {
        msg.hidden = true;
      }, 4800);
  }
  function pair(parent, label, value) {
    const div = node('div');
    div.className = 'pair';
    div.append(node('span', label), node('b', value));
    parent.append(div);
  }
  function lock() {
    token = '';
    window.location.reload();
  }
  el('lock').onclick = lock;
  window.addEventListener('pagehide', () => {
    token = '';
    el('app').hidden = true;
    drawer.close();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) lock();
  });
  function draw() {
    if (!summaryData || view !== 'Overview') return;
    const { trend, mix, today, days } = summaryData;
    const series = Array.from({ length: days }, (_, i) => {
      const day = today - days + i + 1;
      return trend.find((d) => d.day === day) || { day, total: 0, count: 0 };
    });
    const total = series.reduce((s, d) => s + d.total, 0);
    text('periodTotal', fmt(total));
    text('periodCount', series.reduce((s, d) => s + d.count, 0) + ' captures');
    const width = Math.max(240, el('chart').clientWidth),
      base = 151,
      span = width - 65;
    const max = Math.max(100, ...series.map((r) => r.total));
    const x = (i) => 53 + (i * span) / (days - 1),
      y = (n) => base - (138 * n) / max;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    function shape(parent, tag, attrs, label = '') {
      const n = document.createElementNS(svg.namespaceURI, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      n.textContent = label;
      parent.append(n);
      return n;
    }
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Daily verified amounts in INR by record date');
    const grad = shape(shape(svg, 'defs', {}), 'linearGradient', { id: 'wash', x1: 0, x2: 0, y1: 0, y2: 1 });
    shape(grad, 'stop', { offset: '0%', 'stop-color': '#555be7', 'stop-opacity': '.31' });
    shape(grad, 'stop', { offset: '100%', 'stop-color': '#555be7', 'stop-opacity': '.02' });
    for (let k = 0; k <= 3; k++) {
      const v = (max * k) / 3;
      shape(svg, 'line', {
        x1: 52,
        x2: width - 10,
        y1: y(v),
        y2: y(v),
        stroke: '#e9ecf3',
        'stroke-dasharray': '4 3',
      });
      shape(
        svg,
        'text',
        { x: 0, y: y(v) + 4 },
        '₹' +
          new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(v / 100),
      );
    }
    const steps = width < 420 ? 3 : 5;
    for (let i = 0; i <= steps; i++) {
      const j = Math.round((i * (days - 1)) / steps);
      shape(
        svg,
        'text',
        { x: x(j), y: 174, 'text-anchor': i === steps ? 'end' : 'middle' },
        dayLabel(series[j].day),
      );
    }
    const line = series.map((r, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(r.total)).join(' ');
    shape(svg, 'path', {
      d: line + ' L' + x(days - 1) + ' ' + base + ' L53 ' + base + 'Z',
      fill: 'url(#wash)',
    });
    shape(svg, 'path', {
      d: line,
      fill: 'none',
      stroke: '#5055de',
      'stroke-width': 2.5,
      'stroke-linejoin': 'round',
    });
    series.forEach((r, i) => {
      if (days <= 7 || r.total === max)
        shape(svg, 'circle', {
          cx: x(i),
          cy: y(r.total),
          r: 4,
          fill: '#5055de',
          stroke: 'white',
          'stroke-width': 2,
        });
      const w = span / (days - 1);
      const hit = shape(svg, 'rect', { x: x(i) - w / 2, width: w, y: 0, height: base, class: 'hit' });
      hit.onpointerenter = hit.onclick = () =>
        text('point', dayLabel(r.day) + ' · ' + fmt(r.total) + ' · ' + r.count + ' captures');
    });
    el('chart').replaceChildren(svg);
    text('point', 'Daily totals by D1 record date · IST');
    const box = el('mix');
    box.replaceChildren();
    if (!mix.length) box.append(node('p', 'No matching captures for this period.'));
    for (const r of mix) {
      pair(box, (r.tier ? fmt(r.tier) : 'Other amounts') + ' × ' + r.count, fmt(r.total));
      const bar = node('progress');
      bar.max = total;
      bar.value = r.total;
      bar.setAttribute('aria-label', fmt(r.total) + ' of ' + fmt(total));
      box.append(bar);
    }
  }
  window.addEventListener('resize', draw);
  function overview(data) {
    summaryData = data;
    for (const k of ['captures', 'singles', 'sponsors']) text(k, data.summary[k]);
    text('total', fmt(data.summary.total));
    const streams = el('streams');
    streams.replaceChildren();
    const last = data.sync.length === 2 ? Math.min(...data.sync.map((s) => s.completed || 0)) : 0;
    const fresh = last && Date.now() / 1000 - last < 7200;
    const github=data.clock?.find(r=>r.trigger==='schedule')?.completed;
    const backup=data.clock?.find(r=>r.trigger==='cloudflare')?.completed;
    const scheduled=Math.max(github||0,backup||0);
    const workerTime=name=>{const value=data.clock?.find(r=>r.trigger===name)?.completed;return value?date(value)+' IST'+(Date.now()/1000-value>2700?' · overdue':''):'No check recorded'};
    pair(streams,'GitHub timer',github?date(github)+' IST':'Awaiting timer');
    pair(streams,'Cloudflare backup check',workerTime('cloudflare-check'));
    pair(streams,'Cloudflare mail check',workerTime('cloudflare-mail'));
    if(backup)pair(streams,'Last Cloudflare recovery',date(backup)+' IST');
    pair(streams,'Last scheduled sync',scheduled?date(scheduled)+' IST':'No scheduled run confirmed yet');
    if(!scheduled || Date.now()/1000-scheduled>7200)
      pair(streams,'Scheduler check','Use Sync payments if overdue. Check GitHub Actions.');
    const pending = data.sync.some((s) => s.end_at);
    el('last').className = fresh && !pending ? 'fresh' : '';
    text(
      'last',
      pending
        ? 'Sync incomplete · Resume with Sync payments'
        : last
          ? (fresh ? 'Last sync through ' : 'Sync overdue · ') + date(last) + ' IST'
          : 'No completed sync yet',
    );
    for (const s of data.sync)
      pair(streams, s.source, s.end_at ? 'Resuming at ' + s.offset_n : date(s.completed) + ' IST');
    pair(streams, 'Refund or dispute blocks', data.summary.blocked);
    pair(streams, 'Recorded ₹1 payments', data.summary.singles);
    draw();
  }
  function filters() {
    return {
      days: Number(el('period').value || el('days').value),
      period: Boolean(el('period').value),
      status: el('status').value,
      sort: el('sort').value,
      search: el('search').value,
    };
  }
  function renderTable(data) {
    page = data.page;
    const provider = isProvider(),
      home = view === 'Overview';
    const cols = provider
      ? ['Payment ID', 'Created · IST', 'Amount', 'Method', 'Razorpay', 'Ledger']
      : ['Reference', 'Recorded · IST', 'Amount', 'Sponsor', 'Status'];
    el('columns').replaceChildren();
    const head = el('columns').insertRow();
    for (const c of cols) head.append(node('th', c));
    const rows = el('rows');
    rows.replaceChildren();
    const records = home ? data.rows.slice(0, 6) : data.rows;
    for (const r of records) {
      const row = rows.insertRow(),
        btn = node('button', r.id || r.ref);
      btn.onclick = () => manage(r);
      btn.title = 'View details';
      row.insertCell().append(btn);
      const state = r.state || (r.blocked ? 'Blocked' : r.amount ? 'Verified' : 'Credit only');
      for (const value of [
        date(r.recorded),
        fmt(r.amount, r.currency),
        ...(provider
          ? [r.method || '—', r.refunded ? 'Refunded ' + fmt(r.refunded, r.currency) : r.status]
          : [r.alias || '—']),
      ])
        row.insertCell().textContent = value;
      const tag = node('span', state);
      tag.className =
        'tag ' +
        (['Blocked', 'Needs review'].includes(state)
          ? 'warn'
          : ['Excluded', 'Credit only'].includes(state)
            ? 'neutral'
            : '');
      row.insertCell().append(tag);
    }
    if (!records.length) {
      const cell = rows.insertRow().insertCell();
      cell.colSpan = cols.length;
      cell.textContent = 'No matching payments.';
    }
    const start = page * (provider ? 10 : 20);
    text(
      'page',
      (records.length ? start + 1 + '–' + (start + records.length) : '0') +
        (provider ? ' · Last 90 days' : ' of ' + data.matched),
    );
    el('prev').hidden = el('next').hidden = home;
    el('all').hidden = !home;
    el('prev').disabled = !page;
    el('next').disabled = !data.next;
  }
  function edit() {
    const action = el('action').value,
      approve = action === 'approve';
    el('listing').hidden = !approve;
    for (const input of el('listing').querySelectorAll('input')) {
      input.disabled = !approve;
      input.required = approve;
    }
    el('amount').hidden = el('rupees').disabled = action === 'remove';
    el('rupees').min = approve ? 1111 : 0.01;
    el('rupees').step = approve ? 1 : 0.01;
    text('submit', el('action').selectedOptions[0].textContent);
  }
  function manage(r) {
    el('manage').reset();
    message('');
    const box = el('detail');
    box.replaceChildren();
    text('drawerTitle', r ? 'Payment details' : 'Manage a payment');
    if (r) {
      pair(box, 'D1 reference', r.ref);
      pair(box, r.id ? 'Created · IST' : 'Recorded · IST', date(r.recorded));
      pair(box, 'Amount', fmt(r.amount, r.currency));
      if (r.id) {
        pair(box, 'Razorpay', r.status);
        pair(box, 'Ledger', r.state);
        pair(box, 'Payment method', r.method || '—');
        pair(box, 'Fee', fmt(r.fee, r.currency));
        pair(box, 'Refunded', fmt(r.refunded, r.currency));
        el('pid').value = r.id;
      } else
        box.append(
          node(
            'p',
            'For changes, enter the original payment ID from Razorpay. The shortened reference is private to this ledger.',
          ),
        );
      if (r.blocked || r.state === 'Blocked')
        box.append(node('p', 'Blocked after a refund or dispute. Review in Razorpay.'));
      if (r.alias) {
        pair(box, 'Public name', r.alias);
        el('alias').value = r.alias;
      }
      if (r.amount) el('rupees').value = r.amount / 100;
    }
    el('manage').hidden = !!(r?.blocked || r?.state === 'Blocked' || (r?.id && !r.verified));
    edit();
    drawer.showModal();
  }
  el('action').onchange = edit;
  el('manageBtn').onclick = () => manage();
  el('close').onclick = () => drawer.close();
  drawer.onclose = () => {
    el('manage').reset();
    el('detail').replaceChildren();
  };
  async function request(payload) {
    const res = await fetch(window.location.pathname, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(payload),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
    if (res.status === 401 && !el('app').hidden) lock();
    const data = await res.json();
    if (!res.ok) throw Error(data.error || 'Request failed.');
    return data;
  }
  const composer=el('composer');
  const suggestions={
    reply:'',
    thanks:'Thank you for helping keep BolKe Type free. Your support gives me more time to improve dictation and make Byte a little more helpful every day.',
    consent:'Would you like a spot on the BolKe Type sponsor wall? Reply with the exact name you would like us to show and confirm that we may publish it. Your name will stay private unless you opt in.',
    published:'Your name is now on the BolKe Type sponsor wall. Thank you for backing the project. If you would like your credit changed or removed, just reply.',
    refund:'I’ve received your refund request and will review the payment details. I’ll follow up here once I have an update.'
  };
  let reviewed,reviewRequest;
  function editMail(){
    reviewed=null;
    el('draft').hidden=false;
    el('mailReview').hidden=true;
    text('composeTitle','Write email');text('mailNotice','');
  }
  function compose(m={}){
    editMail();
    el('draft').reset();
    el('recipient').value=m.reply||'';
    el('recipientName').value=m.name||'';
    composer.showModal();
  }
  el('compose').onclick=()=>compose();
  el('dismissMail').onclick=()=>composer.close();
  el('editMail').onclick=editMail;
  let lastKind='reply';
  composer.onclose=()=>{lastKind='reply';reviewed=null;reviewRequest=null;};
  el('draft').oninput=()=>{reviewRequest=null;};
  el('kind').onchange=()=>{
    const letter=el('letter');
    if(letter.value && letter.value!==suggestions[lastKind] && !window.confirm('Replace the current draft with this template?')){
      el('kind').value=lastKind;return;
    }
    lastKind=el('kind').value;
    letter.value=suggestions[lastKind];
  };
  el('draft').onsubmit=async e=>{
    e.preventDefault();
    const data={id:crypto.randomUUID(),kind:el('kind').value,to:el('recipient').value.trim(),name:el('recipientName').value.trim(),body:el('letter').value.trim()};
    reviewRequest=data;
    e.submitter.disabled=true;
    try{
      const result=await request({...data,action:'reviewEmail'});
      if(!composer.open || reviewRequest!==data)return;
      reviewed=data;
      text('mailTo','To · '+data.to);text('mailSubject',result.subject);text('mailBody',result.preview);
      text('composeTitle','Review email');text('mailNotice','Brevo will send this message with the BolKe Type header and a plain-text alternative.');
      el('draft').hidden=true;el('mailReview').hidden=false;
      el('sendMail').disabled=false;
    }catch(error){if(reviewRequest===data)text('mailNotice',error.message);}
    finally{e.submitter.disabled=false;}
  };
  el('sendMail').onclick=async()=>{
    if(!reviewed)return;
    const data=reviewed;
    reviewed=null;
    el('sendMail').disabled=true;
    el('editMail').disabled=true;
    el('dismissMail').disabled=true;
    composer.oncancel=e=>e.preventDefault();
    text('mailNotice','Sending…');
    try{
      await request({...data,action:'sendEmail',confirmed:true});
      composer.close();message('Email accepted by Brevo.');
    }catch(error){text('mailNotice',error.message+' Check Brevo before trying again.');}
    finally{el('editMail').disabled=false;el('dismissMail').disabled=false;composer.oncancel=null;}
  };
  function renderInsights(data){
    const {today,daily,usage,versions,sources,releases,issues,ideas}=data;
    const panel=(id,title)=>{const box=el(id);box.replaceChildren(node('h2',title));return box};
    const downloads=panel('downloads','Windows downloads'),active=panel('usage','Opt-in installations'),refs=panel('sources','Traffic & sharing'),feedback=panel('issues','Support');
    const count=(list,day,key)=>list.find(x=>x.day===day)?.[key]??0;
    const week=start=>daily.filter(x=>x.day<=start&&x.day>start-7).reduce((n,x)=>n+x.clicks,0);
    const current=week(today),previous=week(today-7),latest=releases[0];
    pair(downloads,'GitHub installer downloads',latest?.total??'Awaiting snapshot');
    const baseline=releases.find(x=>x.day===latest?.day-7),earlier=releases.find(x=>x.day===latest?.day-14);
    const gain=baseline?latest.total-baseline.total:-1,old=earlier&&baseline?baseline.total-earlier.total:-1;
    pair(downloads,'Installer increase · 7 days',gain>=0?gain:'Awaiting baseline');
    pair(downloads,'Installer growth',gain>=0&&old>0?Math.round((gain/old-1)*100)+'%':'Awaiting baseline');
    pair(downloads,'Clicks · 7 days',current);
    pair(downloads,'Previous 7 days',previous);
    pair(downloads,'Click growth',previous?Math.round((current/previous-1)*100)+'%':'No baseline');
    if(latest)downloads.append(node('small','v'+latest.version+' · checked '+date(latest.checked)+' IST'));
    pair(active,'Active today',count(usage,today,'active'));
    pair(active,'Active · 30 days',data.activity.active);
    pair(active,'New opt-ins · 30 days',usage.reduce((n,x)=>n+x.installs,0));
    for(const v of versions)pair(active,'v'+v.version+(latest?.version===v.version?' · latest':''),v.installs);
    active.append(node('small','Each participating installation counts once, using its last reported version.'));
    for(const s of sources)pair(refs,(s.kind==='download'?'Download click':'Share click')+' · '+s.label,s.total);
    refs.append(node('small','Referral categories describe clicks. GitHub reports installer downloads separately.'));
    for(const i of issues)pair(feedback,i.topic,i.open+' open · '+(i.total-i.open)+' resolved');
    if(!issues.length)feedback.append(node('p','No messages in the inbox.'));
    const table=node('table'),row=(cells,type)=>{const tr=node('tr');for(const c of cells)tr.append(node(type,c));table.append(tr)};
    row(['Date','Clicks','GitHub increase','Active','New opt-ins'],'th');
    for(let day=today;day>today-30;day--){
      const now=releases.find(x=>x.day===day),prior=releases.find(x=>x.day===day-1);
      row([new Date(day*86400000).toISOString().slice(0,10),count(daily,day,'clicks'),now&&prior&&now.total>=prior.total?now.total-prior.total:'—',count(usage,day,'active'),count(usage,day,'installs')],'td');
    }
    el('daily').replaceChildren(table);
    text('seo',(data.verifiedTag?'Verification token configured.':'No HTML verification token configured.')+' Confirm ownership in Google and submit https://bolketype.shahji.dev/sitemap.xml');
    el('ideas').replaceChildren();
    for(const i of ideas){
      const line=node('div'),status=node('select');line.className='actions';
      status.setAttribute('aria-label','Status for '+i.title);
      for(const s of ['Open','Planned','Shipped','Closed'])status.add(new Option(s,s,false,s===i.status));
      status.onchange=()=>{const next=status.value;status.value=i.status;run('idea',{id:i.id,title:i.title,status:next})};
      line.append(node('strong',i.votes+(i.votes===1?' vote · ':' votes · ')+i.title),status);el('ideas').append(line);
    }
  }
  el('publishIdea').onsubmit=e=>{e.preventDefault();run('idea',{title:el('ideaTitle').value,status:'Open'})};
  el('searchReport').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    try{
      if(file.size>1000000)throw Error();
      const rows=(await file.text()).trim().split(/\r?\n/);
      if(!/^Date,Clicks,Impressions(,|$)/i.test(rows.shift().replaceAll('"','')))throw Error();
      let clicks=0,impressions=0;
      if(!rows.length)throw Error();
      for(const row of rows){
        const match=/^"?(\d{4}-\d{2}-\d{2})"?,"?(\d+)"?,"?(\d+)"?(?:,|$)/.exec(row);
        if(!match)throw Error();
        clicks+=Number(match[2]);impressions+=Number(match[3]);
      }
      text('organic',rows.length+(rows.length===1?' day · ':' days · ')+clicks+' organic clicks · '+impressions+' impressions · '+(impressions?(100*clicks/impressions).toFixed(1)+'% CTR':'No impressions'));
    }catch{text('organic','Choose a daily Chart.csv export with Date, Clicks and Impressions as its first columns.')}
  };
  el('copyLaunch').onclick=async()=>{
    const post=el('copyLaunch').parentElement.previousElementSibling.textContent+' https://bolketype.shahji.dev/?utm_source='+el('campaign').value;
    try{await navigator.clipboard.writeText(post);message('Post copied.')}catch{message(post)}
  };
  function renderInbox(data) {
    page=data.page;
    text('mailTitle',data.open+' open · '+data.total+' website messages · Email alerts '+(data.alerts?'configured':'off'));
    const list=el('messages');list.replaceChildren();
    if(!data.messages.length)list.append(node('p','No messages here.'));
    for(const m of data.messages){
      const entry=node('article');
      pair(entry,m.topic+' · '+(m.resolved?'Resolved':'Open'),date(m.created)+' IST');
      if(m.name)entry.append(node('strong',m.name));
      entry.append(node('p',m.body));
      if(m.alert)entry.append(node('small','Email alert · '+m.alert));
      const actions=node('div');actions.className='actions';
      if(m.reply){
        const link=node('a',m.reply+' ↗');
        link.href='mailto:'+encodeURIComponent(m.reply).replace('%40','@')+'?subject='+encodeURIComponent('BolKe Type · '+m.topic);
        const branded=node('button','Branded reply');
        branded.onclick=()=>compose(m);
        actions.append(link,branded);
      }else actions.append(node('small','No reply address'));
      if(m.history?.length){
        const log=node('details'); log.append(node('summary','History · '+m.history[0].status));
        for(const event of m.history)pair(log,event.status,date(event.created)+' IST');
        entry.append(log);
      }
      if(!m.resolved&&m.topic==='Bug report'&&m.history?.[0]?.status!=='Investigating'){
        const button=node('button','Investigate');button.onclick=()=>run('investigate',{id:m.id,page});actions.append(button);
      }
      const toggle=node('button',m.resolved?'Reopen':'Resolve');
      toggle.onclick=()=>run(m.resolved?'reopen':'resolve',{id:m.id,page});
      const remove=node('button','Delete');
      remove.onclick=()=>{if(window.confirm('Permanently delete this message?'))run('deleteMessage',{id:m.id,page:data.messages.length===1?Math.max(0,page-1):page})};
      actions.append(toggle,remove);entry.append(actions);list.append(entry);
    }
    el('older').disabled=!page;el('newer').disabled=!data.next;
  }
  el('older').onclick=()=>run('inbox',{page:page-1});
  el('newer').onclick=()=>run('inbox',{page:page+1});
  const context=el('context').textContent;
  function configure() {
    const home = view === 'Overview',
      provider = isProvider();
    text('heading', view);
    document
      .querySelectorAll('nav button')
      .forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    el('overview').hidden = !home;
    el('activity').hidden = view !== 'Activity';
    const mail=view==='Inbox',stats=view==='Insights';el('insights').hidden=!stats;el('merchantNote').hidden=stats||mail;
    el('inbox').hidden=!mail;
    el('health').hidden=el('sync').hidden=mail||stats;
    text('context',stats?'Growth · Last 30 days':mail?'Support · Private messages':context);
    el('ledger').hidden = view === 'Activity'||mail||stats;
    el('filters').hidden = home || provider;
    el('download').hidden = provider;
    text(
      'tableTitle',
      home
        ? 'Recent payments'
        : provider
          ? 'Razorpay transactions'
          : view === 'Sponsors'
            ? 'Sponsor directory'
            : view === 'Exceptions'
              ? 'Refund and dispute blocks'
              : 'Payment ledger',
    );
    text(
      'caption',
      provider
        ? 'Live provider records, newest first. Open an ID to compare fees, refunds and D1 status.'
        : view === 'Exceptions'
          ? 'Blocked references are retained. Original amounts and names are cleared. See Razorpay for exact refund amounts.'
          : view === 'Sponsors'
            ? 'Only explicitly approved names are public. Search by name or payment ID.'
            : 'Select a reference to view details or manage a payment.',
    );
  }
  async function run(action = 'report', fields = {}) {
    if (busy) return;
    clearTimeout(searchTimer);
    busy = true;
    const controls = [
      ...document.querySelectorAll('button:not(#lock):not(#close),input:not(#search),select'),
    ].filter((b) => !b.disabled);
    controls.forEach((b) => (b.disabled = true));
    clearTimeout(timer);
    timer = setTimeout(lock, 15 * 60 * 1000);
    let mail,result,
      provider,
      notice = '';
    const filter = filters();
    message(action === 'sync' ? 'Checking payments and refunds…' : '');
    try {
      if(view==='Insights'){renderInsights(await request({action:action==='idea'?'idea':'insights',...fields}));if(action==='idea')el('ideaTitle').value='';return;}
      if(view==='Inbox'){
        mail=await request({action:action==='report'?'inbox':action,...fields});
        return;
      }
      if (action === 'export') {
        const lines = [['Reference', 'Recorded UTC', 'INR', 'Sponsor', 'Status']];
        const clean = (value) =>
          '"' +
          String(value)
            .replace(/^[=+@\-\t\r]/, "'$&")
            .replaceAll('"', '""') +
          '"';
        for (let n = 0; n < 50; n++) {
          const batch = await request({ action: 'report', filters: filter, page: n });
          if (batch.matched > 1000) throw Error('Narrow your filters to 1,000 records or fewer.');
          for (const r of batch.rows)
            lines.push([
              r.ref,
              r.recorded ? new Date(r.recorded * 1000).toISOString() : '',
              r.amount ? r.amount / 100 : '',
              r.alias || '',
              r.blocked ? 'Blocked' : r.amount ? 'Verified' : 'Credit only',
            ]);
          if (!batch.next) break;
        }
        const link = node('a');
        link.href = URL.createObjectURL(
          new Blob([lines.map((line) => line.map(clean).join(',')).join('\r\n')], { type: 'text/csv' }),
        );
        link.download = 'bolke-ledger.csv';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 2000);
        message(lines.length - 1 + ' rows exported.');
        return;
      }
      if (action !== 'provider') {
        for (let i = 0; i < 24; i++) {
          result = await request({ action, ...fields, filters: filter });
          notice = result.message;
          if (!result.more) break;
          message('Syncing batch ' + (i + 2) + '…');
        }
        if (result.more) notice = 'Progress saved. Click Sync payments to continue.';
        else if(action==='sync'){
          try{await request({action:'processMail'});}
          catch{notice='Payments checked. Check pending email in Activity.';}
        }
        if (drawer.open) drawer.close();
      }
      if (isProvider()) provider = await request({ action: 'provider', page: fields.page || 0, until });
      const justSignedIn=el('app').hidden;
      el('app').hidden = false;
      el('login').hidden = true;
      el('token').value = '';
      if (provider) until = provider.until;
      message(notice);
      // A signed-in owner can catch up even if GitHub drops a scheduled trigger.
      if(justSignedIn && result?.sync?.some(s=>s.completed && Date.now()/1000-s.completed>3600)){
        setTimeout(()=>{if(!busy && token && view==='Overview')run('sync');},0);
      }
    } catch (error) {
      if (el('app').hidden) token = '';
      message(error.message || 'Connection interrupted. Refresh and retry.', true);
    } finally {
      controls.forEach((b) => (b.disabled = false));
      busy = false;
      if(mail)renderInbox(mail);
      if (result) overview(result);
      if (provider || (result && !isProvider())) renderTable(provider || result);
      if (el('search').value !== filter.search && !el('filters').hidden)
        searchTimer = setTimeout(() => run(), 300);
    }
  }
  let mailEnabled=false;
  el('traceForm').onsubmit=async e=>{
    e.preventDefault();
    const box=el('trace');
    text('trace','Checking…');
    e.submitter.disabled=true;
    try{
      const data=await request({action:'trace',id:el('traceId').value.trim()});
      box.replaceChildren();
      pair(box,'Razorpay',fmt(data.amount)+' · '+data.status);
      pair(box,'D1 · '+data.ref,data.ledger);
      pair(box,'Email',data.eligibility);
      for(const r of data.rows)pair(box,r.kind,date(r.created)+' IST · '+r.state);
    }catch{text('trace','Could not verify. Check the reference and try again.');}
    finally{e.submitter.disabled=false;}
  };
  async function deliveryLog(action='mailActivity'){
    const toggle=el('mailSwitch'),process=el('mailDrain');
    toggle.disabled=process.disabled=true;
    try{
      const data=await request({action,confirmed:true,enabled:!mailEnabled});
      mailEnabled=Boolean(data.started);
      text('mailMode',mailEnabled?'Active since '+date(data.started)+' IST · '+data.used+' of 300 shared reservations in 24 hours':'Off · Only new payments and refunds after activation will qualify.');
      text('mailSwitch',mailEnabled?'Disable automation':'Enable automation');
      const log=el('deliveryLog');
      log.replaceChildren();
      for(const r of data.rows)pair(log,r.kind+' · '+r.ref,date(r.created)+' IST · '+r.state);
      toggle.disabled=false;process.disabled=!mailEnabled;
    }catch{ text('mailMode','Could not load email settings. Check Brevo configuration and refresh.'); }
  }
  el('mailSwitch').onclick=()=>{
    if(window.confirm(mailEnabled?'Disable automated contribution emails and cancel pending deliveries?':'Enable emails for all new INR contributions on this dedicated BolKe Type account?'))deliveryLog('toggleMail');
  };
  el('mailDrain').onclick=()=>deliveryLog('processMail');
  function navigate(target, stat) {
    if (busy) return;
    view = target;
    el('messages').replaceChildren();
    page = 0;
    until = undefined;
    el('search').value = '';
    el('sort').value = '';
    el('period').value = '';
    el('status').hidden = ['Sponsors', 'Exceptions'].includes(view);
    el('status').value =
      stat === 'singles'
        ? 'singles'
        : view === 'Sponsors'
          ? 'sponsors'
          : view === 'Exceptions'
            ? 'blocked'
            : ['total', 'captures'].includes(stat)
              ? 'verified'
              : '';
    el('rows').replaceChildren();
    el('columns').replaceChildren();
    text('page', '');
    el('next').disabled = el('prev').disabled = true;
    configure();
    if(target==='Activity')deliveryLog();
    window.scrollTo(0, 0);
    run(isProvider() ? 'provider' : 'report');
  }
  document
    .querySelectorAll('[data-view]')
    .forEach((b) => (b.onclick = () => navigate(b.dataset.view, b.dataset.stat)));
  el('enter').onsubmit = (e) => {
    e.preventDefault();
    token = el('token').value.trim();
    el('token').value = '';
    configure();
    run();
  };
  el('refresh').onclick = () => {
    if(view==='Activity')deliveryLog();
    until = undefined;
    run();
  };
  el('sync').onclick = () => {
    until = undefined;
    run('sync');
  };
  el('days').onchange = () => run();
  el('reset').onclick = () => navigate(view);
  el('period').onchange = el('status').onchange = el('sort').onchange = () => run();
  el('search').oninput = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => run(), 350);
  };
  el('prev').onclick = () => run(isProvider() ? 'provider' : 'report', { page: page - 1 });
  el('next').onclick = () => run(isProvider() ? 'provider' : 'report', { page: page + 1 });
  el('download').onclick = () => run('export');
  el('manage').onsubmit = (e) => {
    e.preventDefault();
    const action = el('action').value;
    if (action === 'remove' && !window.confirm('Remove this sponsor from the public wall?')) return;
    const rupees = Number(el('rupees').value);
    run(action, {
      id: el('pid').value.trim(),
      rupees,
      paise: Math.round(rupees * 100),
      ...(action === 'approve'
        ? {
            name: el('alias').value,
            email: el('email').value,
            consent: el('consent').checked,
            pageConfirmed: el('confirmed').checked,
          }
        : {}),
    });
  };
}`;
