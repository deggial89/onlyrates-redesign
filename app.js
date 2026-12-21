import * as K from './calc.js';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const usd = n => '$' + Math.round(n || 0).toLocaleString('en-US'), pc = (n, d = 0) => (n * 100).toFixed(d) + '%';
const num = s => { const n = parseFloat(String(s).replace(/[^\d.]/g, '')); return isFinite(n) ? n : null; };
const apply = (camp, content) => `https://app.origna8.com/apply?ref=ZK18HYAN&utm_source=onlyrates&utm_medium=lead_funnel&utm_campaign=${camp}${content ? '&utm_content=' + content : ''}`;
const advisor = camp => `https://origna8.redtreemtg.com/?utm_source=onlyrates&utm_medium=lead_funnel&utm_campaign=${camp}`;
const out = (href, text, cls = '') => `<a href="${esc(href)}" target="_blank" rel="noopener" class="${cls}">${text}<span class="sr"> (opens in a new tab)</span></a>`;
const LEGAL = 'Pre-application results are estimates based on information provided and are not a formal Loan Estimate, loan approval, or commitment to lend. A formal Loan Estimate is provided after a mortgage application is submitted with the required information.';
const CREDIT = ['800+', '780-799', '760-779', '740-759', '720-739', '700-719', '680-699', '660-679', '640-659', '620-639', '619 or lower'];
const TYPES = ['Conventional', 'FHA', 'VA', 'USDA'];

/* ---------- state ---------- */
const S = {
  q: { goal: 'buy', price: 475000, down: 95000, balance: 350000, cash: 50000, zip: '', state: '', occ: 'Primary residence', kind: 'single', hoa: null, credit: '', term: 30, type: 'Conventional', first: 'No', fn: '', ln: '', step: 0, done: false },
  c: {
    purchase: { price: 475000, down: 95000, rate: 7.179, term: 30, type: 'Conventional' },
    refinance: { balance: 350000, curRate: null, curPI: null, curMI: null, left: 300, value: 500000, rate: 7.179, term: 30, costs: 6000, credits: null },
    'cash-out': { value: 500000, balance: 300000, cash: 50000, rate: 7.179, term: 30, costs: 6000, tax: null, ins: null },
    'home-equity': { value: 500000, balance: 275000, borrow: 50000, rate: null, term: 20 },
    heloc: { value: 500000, balance: 275000, line: 75000, draw: 40000, rate: null }
  },
  loan: 400000
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => JSON.parse(JSON.stringify(S)));

/* ---------- fields ---------- */
let uid = 0;
const val = (o, k, t) => o[k] == null ? '' : t === 'pct' ? String(o[k]) : t === 'mo' ? String(o[k]) : Number(o[k]).toLocaleString('en-US');
// o: state object, k: key, a: { t: money|pct|mo, min, max, step, hint, slider, note }
function field(o, k, label, a = {}) {
  const id = `f-${k}-${a.id || ''}`, t = a.t || 'money', pre = t === 'money' ? '<em>$</em>' : '', post = t === 'pct' ? '<em class="r">%</em>' : t === 'mo' ? '<em class="r">mo</em>' : '';
  return `<div class="f" data-f="${k}"><label for="${id}">${label}${a.opt ? '<i>Optional</i>' : a.side ? `<i data-side="${k}"></i>` : ''}</label>
  <span class="in">${pre}<input type="text" id="${id}" data-k="${k}" data-t="${t}" inputmode="decimal" autocomplete="off" class="${pre ? 'pre' : ''} ${post ? 'post' : ''}" value="${val(o, k, t)}" aria-describedby="${id}-e${a.hint ? ' ' + id + '-h' : ''}">${post}</span>
  ${a.slider ? `<input type="range" id="${id}-r" data-k="${k}" aria-label="${label} slider" min="${a.min}" max="${a.max}" step="${a.step}" value="${o[k] ?? a.min}">` : ''}
  <span class="err" id="${id}-e"></span>${a.hint ? `<span class="hint" id="${id}-h">${a.hint}</span>` : ''}</div>`;
}
const text = (o, k, label, a = {}) => `<div class="f" data-f="${k}"><label for="f-${k}-t">${label}${a.opt ? '<i>Optional</i>' : ''}</label><input type="text" id="f-${k}-t" data-k="${k}" data-t="${a.t || 'text'}" ${a.t === 'zip' ? 'inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="e.g. 30301"' : `autocomplete="${a.ac || 'off'}"`} value="${esc(o[k])}" aria-describedby="f-${k}-e"><span class="err" id="f-${k}-e"></span>${a.hint ? `<span class="hint">${a.hint}</span>` : ''}</div>`;
const select = (o, k, label, opts, first) => `<div class="f" data-f="${k}"><label for="f-${k}-s">${label}</label><select id="f-${k}-s" data-k="${k}" aria-describedby="f-${k}-se">${first ? `<option value="">${first}</option>` : ''}${opts.map(x => { const [v, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${String(o[k]) === String(v) ? 'selected' : ''}>${esc(n)}</option>`; }).join('')}</select><span class="err" id="f-${k}-se"></span></div>`;
const radios = (o, k, label, opts, cls = 'seg', hide) => { const n = 'r' + ++uid; return `<fieldset class="f" data-f="${k}"><legend class="${hide ? 'sr' : ''}">${label}</legend><div class="${cls}">${opts.map(([v, t, d], i) => `<label><input type="radio" id="${k}-${i}" name="${n}" data-k="${k}" value="${esc(v)}" ${String(o[k]) === String(v) ? 'checked' : ''}><span>${d ? `<b>${t}</b>${d}` : cls === 'seg' ? t : `<b>${t}</b>`}</span></label>`).join('')}</div></fieldset>`; };

const paint = r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
// Wire every control inside root to state object o, then call update().
function bind(root, o, update) {
  $$('input[type=range]', root).forEach(paint);
  root.addEventListener('input', e => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    if (el.type === 'radio' || el.tagName === 'SELECT') o[k] = typeof o[k] === 'number' ? +el.value : el.value;
    else if (el.type === 'range') o[k] = +el.value;
    else if (el.dataset.t === 'zip') { el.value = el.value.replace(/\D/g, '').slice(0, 5); o[k] = el.value; }
    else if (el.dataset.t === 'text') o[k] = el.value;
    else o[k] = num(el.value);
    const f = el.closest('.f'); if (f) fail(f, '');
    update(k, el); sync(root, o, el);
  });
  root.addEventListener('focusout', e => { if (e.target.matches('input[type=text]')) sync(root, o); });
}
function sync(root, o, skip) {
  $$('input[data-k]', root).forEach(i => {
    const k = i.dataset.k, t = i.dataset.t;
    if (i.type === 'range') { if (i !== skip) i.value = o[k] ?? i.min; paint(i); i.setAttribute('aria-valuetext', i.closest('.f').querySelector('[data-t=pct]') ? o[k] + '%' : usd(o[k])); }
    else if (i.type === 'text' && i !== skip && t !== 'text' && t !== 'zip') i.value = val(o, k, t);
  });
}
function fail(f, msg) { const e = $('.err', f), i = $('input[type=text],select', f); if (e) e.textContent = msg; i && (msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid')); }

/* ---------- 3D ---------- */
let stage, loading, want3d;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function show3d(slot, act, params, from) {
  want3d = [slot, act, params, from];
  if (stage) return stage.mount(...want3d);
  if (loading) return;
  loading = true;
  const go = () => import('./scene.js').then(m => { stage = m.createStage(); if (want3d) stage.mount(...want3d); window.__stage = stage; }).catch(() => { /* The still picture stays in place. */ });
  requestAnimationFrame(() => setTimeout(go, 60));
}
const set3d = p => { if (want3d) Object.assign(want3d[2], p); stage?.set(p); };
const slot = (img, tags = '', alt = '') => `<div class="stage" role="img" aria-label="${alt}"><img src="img/${img}.webp" alt="" fetchpriority="high">${tags}</div>`;
const tag = (n, label, left) => `<div class="tag ${left ? 'left' : ''}" data-tag="${n}" aria-hidden="true"><span>${label}<b data-v="${n}"></b></span></div>`;

/* ---------- shared pieces ---------- */
const payRows = p => [['c0', 'Principal and interest', p.pi], ['c1', 'Property taxes', p.tax], ['c2', 'Homeowners insurance', p.ins], ['c3', 'Mortgage insurance', p.mi], ['c4', 'HOA dues', p.hoa]].filter(r => r[2] > 0);
const stackBar = rows => `<div class="stack" aria-hidden="true">${rows.map(r => `<i class="${r[0]}" style="flex:${r[2]} 0 0"></i>`).join('')}</div>`;
const rowList = rows => `<ul class="rows">${rows.map(r => `<li><i class="${r[0]}"></i>${r[1]}<b>${usd(r[2])}</b></li>`).join('')}</ul>`;
const closing = (h, p, camp, content) => `<section class="sky close"><div class="wrap"><div class="copy"><h2>${h}</h2><p class="lead">${p}</p><div class="acts"><a class="btn" href="#get-my-rate">Get my rate</a>${out(apply(camp, content), 'Apply with the lender')}</div></div><img src="img/t-open.webp" alt="" loading="eager" decoding="async"></div></section>`;
const move = n => n >= 0 ? `Up ${n.toFixed(3)}` : `Down ${Math.abs(n).toFixed(3)}`;
const carry = o => Object.assign(S.q, o, { step: 0, done: false });

/* ---------- pages ---------- */
const P = {};

P.home = {
  title: 'OnlyRates',
  html: () => `<section class="sky hero home"><div class="wrap main"><div class="copy"><h1>Your next home. Your numbers first.</h1><p class="lead">Explore your monthly payment, closing costs, and cash to close before you apply. Mortgage estimates without the spam or pressure.</p></div>
  ${slot('split', tag('loan', 'You borrow', 1) + tag('own', 'You put down'), 'A 3D model house. The solid part is your down payment. The glass part is your loan.')}</div>
  <div class="wrap"><form class="bar" id="bar" novalidate aria-label="Start your scenario">
  ${radios(S.q, 'goal', 'Goal', [['buy', 'Buy'], ['refi', 'Refinance'], ['cash', 'Cash out']])}
  ${field(S.q, 'price', '<span id="pl">Purchase price</span>', { id: 'h' })}<div id="mid"></div>
  ${text(S.q, 'zip', 'Property ZIP', { t: 'zip' })}<button class="btn">Get my rate</button></form>
  <p class="barnote">No contact details, no credit pull, no obligation. Example amounts are filled in, so change them to yours.</p></div></section>
  <section><div class="wrap"><h2 class="sr">Market rates</h2><div class="strip">${K.RATES.map(r => `<a href="#rates" data-rate="${r.id}"><span>${r.name}</span><b>${r.rate.toFixed(3)}%</b><small>${move(r.chg)}</small></a>`).join('')}</div><p class="src">Market averages as of ${K.AS_OF}, powered by OBMMI. They are not personalized quotes, offers, or APRs. Daily changes are in percentage points.</p></div></section>
  <section class="band tint"><div class="wrap two"><div><h2>See what goes into the numbers</h2><p class="lead" style="margin-top:16px">A lower rate is only part of the decision. Every estimate shows the payment, the upfront costs, and the assumptions behind them.</p><div class="acts"><a href="#calculator-purchase">Open the purchase calculator</a></div></div><div id="pic"></div></div></section>
  <section class="band"><div class="wrap"><div class="head"><h2>What’s your next move?</h2></div><div class="paths">
  <a class="path" href="#buy"><h3>Buy a home</h3><p>See how price, down payment, and loan terms shape your monthly payment and cash to close.</p><u>Plan a purchase</u><img src="img/t-street.webp" alt="" loading="eager" decoding="async"></a>
  <a class="path" href="#refinance"><h3>Refinance your mortgage</h3><p>Compare your payment with a new loan, including costs and the break-even point.</p><u>Compare a refinance</u><img src="img/t-swap.webp" alt="" loading="eager" decoding="async"></a>
  <a class="path" href="#equity"><h3>Put your equity to work</h3><p>Weigh a cash-out refinance, a home equity loan, and a HELOC.</p><u>Compare equity options</u><img src="img/t-equity.webp" alt="" loading="eager" decoding="async"></a></div></div></section>
  <section class="band" style="padding-top:0"><div class="wrap"><div class="head"><h2>Three steps, and you decide on the last one</h2></div><ol class="steps"><li><h3>Build your scenario</h3><p>Start with your goal, ZIP code, and home details in a short form.</p></li><li><h3>Review the numbers</h3><p>See rate options, payment, and costs from our licensed pricing provider. Anything missing is marked as not provided.</p></li><li><h3>Apply when you’re ready</h3><p>Continue to the lender’s separate application for review and confirmed terms.</p></li></ol></div></section>
  <section class="navy band"><div class="wrap person"><div><h2>A licensed advisor, when you want one</h2><p class="lead" style="margin-top:18px">Explore on your own for as long as you like. When you want a second set of eyes, a licensed advisor picks up where your estimate leaves off.</p><div class="who"><b>Alex Reinig</b>VP of Sales, Origna8 Mortgage LLC<p class="soft">More than two decades helping families finance homes.</p><p>${out('https://www.nmlsconsumeraccess.org/EntityDetails.aspx/INDIVIDUAL/584809', 'Individual NMLS #584809')}<br>${out('https://www.nmlsconsumeraccess.org/EntityDetails.aspx/COMPANY/2336339', 'Company NMLS #2336339')}</p></div><div class="acts">${out(advisor('home_advisory'), 'Talk with an advisor', 'btn line')}</div></div>
  <dl><div><dt>Personal guidance</dt><dd>Talk through the payment, fees, and assumptions that matter to you before you commit to anything.</dd></div><div><dt>An application that continues from your estimate</dt><dd>The lender’s separate application picks up where you left off. It may ask you to confirm details again.</dd></div><div><dt>Pricing from licensed results only</dt><dd>Your estimate comes from our licensed pricing provider for your scenario, never from market averages.</dd></div></dl></div></section>
  <section><div class="wrap badges"><p class="soft">Recognition earned by Origna8 Mortgage LLC and Alex Reinig.</p><strong>Brokers<br>Are Better</strong><img src="img/rocket.png" alt="Rocket Pro TPO Elite Mortgage Broker"><img src="img/experian.png" alt="Experian"><img src="img/zillow.png" alt="Zillow 5-Star Lender"><img src="img/fivestar.png" alt="2020 Five Star Mortgage Professional, Alex Reinig"></div></section>
  <section class="band" style="padding-top:clamp(32px,4vw,56px)"><div class="wrap faqgrid"><div><h2>Know what to expect</h2><p style="margin-top:18px">${out('https://www.consumerfinance.gov/owning-a-home/loan-estimate/', 'Learn about the official Loan Estimate at CFPB')}</p></div><div class="faq">${[
    ['Do I need to share my contact information?', 'No. The calculators need no contact information, and the rate form never asks for your email. Your name is optional and only shows who the estimate is prepared for. The separate mortgage application asks for more if you choose to apply.'],
    ['Will this affect my credit?', 'No. We do not request a credit report or run a credit check. You choose an approximate credit range yourself. A lender may request credit information during the application process.'],
    ['Are the market rates my personal rate?', 'No. They are dated market averages for context. Your personalized estimate comes only from our licensed pricing provider for your scenario. Final terms depend on lender review.'],
    ['Is my estimate an approval or an official Loan Estimate?', 'No. It reflects pricing for the details you provide, but it is not a loan approval, an official Loan Estimate, or a commitment to lend. Get an official Loan Estimate before choosing a loan.'],
    ['Which states do you serve?', 'Availability depends on the property’s location and is confirmed during lender review. You can explore estimates for any state. The licensing page linked at the bottom of this site lists current licenses.']
  ].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></div></section>
  ${closing('Your next chapter starts with your numbers', 'Take the next step when it feels right for you.', 'home_closing')}`,
  init(root) {
    const q = S.q, form = $('#bar'); let pct = q.down / q.price;
    const mid = () => { $('#pl').textContent = q.goal === 'buy' ? 'Purchase price' : 'Home value'; const m = q.goal === 'buy' ? field(q, 'down', 'Down payment', { id: 'h', slider: 1, side: 1, min: 0, max: q.price, step: 1000 }) : field(q, 'balance', 'Loan balance', { id: 'h', slider: 1, side: 1, min: 0, max: q.price, step: 1000 }); $('#mid').innerHTML = m; $$('#mid input[type=range]').forEach(paint); };
    const draw = () => {
      const buy = q.goal === 'buy', own = buy ? q.down / q.price : Math.max(0, 1 - q.balance / q.price), o = Math.min(1, Math.max(0, own || 0));
      const r = $('#mid input[type=range]'); r.max = q.price || 1; const side = $('#mid [data-side]'); side.textContent = buy ? pc(o) + ' of price' : pc(1 - o) + ' of value';
      set3d({ own: o }); $('[data-v=own]').textContent = usd((q.price || 0) * o); $('[data-v=loan]').textContent = usd((q.price || 0) * (1 - o));
      $('[data-tag=own] span').firstChild.data = buy ? 'You put down' : 'You own'; $('[data-tag=loan] span').firstChild.data = buy ? 'You borrow' : 'You owe';
      $('[data-tag=own]').hidden = o < .02; $('[data-tag=loan]').hidden = o > .97;
      if (buy) { const p = K.purchase({ price: q.price || 0, down: Math.min(q.down || 0, q.price || 0), rate: 7.179, term: 30, type: 'Conventional' }), rows = payRows(p); $('#pic').innerHTML = `<p>Estimated monthly payment on a ${usd(q.price)} home with ${usd(q.down)} down</p><p class="big">${usd(p.total)}</p>${stackBar(rows)}${rowList(rows)}<p class="note">Planning estimate using the 30-year market average of 7.179%, with taxes at 1.10% and insurance at 0.45% of the price each year. Cash to close would be about ${usd(p.cash)}.</p>`; }
    };
    mid();
    bind(form, q, (k, el) => { if (k === 'goal') mid(); if (k === 'price' && q.price) { q.down = Math.round(q.price * pct / 500) * 500; q.balance = Math.min(q.balance, q.price); } if (k === 'down' && q.price) { q.down = Math.min(q.down ?? 0, q.price); pct = q.down / q.price; } draw(); });
    form.addEventListener('submit', e => { e.preventDefault(); if (!q.price) { const f = $('[data-f=price]', form); fail(f, 'Enter an amount.'); return $('input', f).focus(); } q.step = q.done = 0; q.jump = true; location.hash = 'get-my-rate'; });
    show3d($('.stage'), 'split', { own: q.down / q.price }, { own: 1 }); draw();
  }
};

/* goal pages */
const GOALS = {
  buy: { title: 'Buy a home', h: 'Clear numbers before your next offer', p: 'Estimate your payment, closing costs, and rate options before you apply. Compare homes and loan paths side by side.', img: 'street', act: 'street', params: { own: .2, pick: 1 }, alt: 'Three 3D model homes in a row. The one you are comparing turns to glass above the down payment.', calc: 'purchase', cta: 'Estimate a purchase',
    opts: [['Estimate first', 'See a clear picture of the numbers before you commit to a full application.'], ['Compare options', 'Understand how down payment, points, and loan type change your estimated payment.'], ['Move at your pace', 'Apply when the numbers, home, and timing feel right.']],
    checks: ['Estimated monthly payment', 'Estimated cash to close', 'Rate options with and without points', 'Loan type fit: conventional, FHA, VA', 'First-time homebuyer considerations', 'Analyst review on request'], camp: ['buy', 'purchase'] },
  refinance: { title: 'Refinance', h: 'Is a refinance worth it right now?', p: 'Your home stays put. The loan underneath it changes. See whether a new rate, payment, or term could make sense before you apply.', img: 'swap', act: 'swap', params: { t: 1 }, from: { t: 0 }, alt: 'A 3D model house lifts while the grey loan beneath it slides out and a blue one slides in.', calc: 'refinance', cta: 'Compare a refinance',
    opts: [['Rate and term refinance', 'Estimate potential savings on payment or interest over the life of the loan.'], ['Cash-out refinance', 'Compare estimated payment and closing costs when using home equity.'], ['Term change', 'Model shortening or lengthening the loan and see the estimated payment impact.']],
    checks: ['Estimated new monthly payment', 'Estimated closing costs', 'Break-even estimate', 'Rate and term vs cash-out comparison', 'Term change scenarios', 'Analyst review on request'], camp: ['refinance', 'refinance'] },
  equity: { title: 'Use home equity', h: 'Compare your equity options clearly', p: 'The solid part of the house is what you own. See what it could cost to turn a slice of it into cash.', img: 'equity', act: 'equity', params: {}, from: { apart: 0, slide: 0 }, alt: 'A 3D model house in three layers: solid equity you keep, a blue slice of cash sliding out, and glass for the loan balance.', calc: 'cash-out', cta: 'Estimate cash out',
    checks: ['Cash-out refinance estimates', 'Home equity loan comparison', 'Estimated payment scenarios', 'Estimated closing costs', 'How much equity you may access', 'Analyst review on request'], camp: ['equity', 'home_equity'] }
};
const goalPage = id => { const g = GOALS[id]; return {
  title: g.title,
  html: () => `<section class="sky hero"><div class="wrap"><div class="copy"><h1>${g.h}</h1><p class="lead">${g.p}</p><div id="ctl"></div><div class="acts"><a class="btn" href="#get-my-rate" data-goal="${id === 'buy' ? 'buy' : id === 'refinance' ? 'refi' : 'cash'}">Get my rate</a><a href="#calculator-${g.calc}">${g.cta}</a></div></div>${slot(g.img, id === 'equity' ? tag('loan', 'Still owed', 1) + tag('cash', 'Cash out') + tag('own', 'Equity you keep') : '', g.alt)}</div></section>
  <section class="band"><div class="wrap">${g.opts ? `<div class="head"><h2>What you can explore</h2></div><ul class="opts">${g.opts.map(o => `<li><h3>${o[0]}</h3><p>${o[1]}</p></li>`).join('')}</ul>` : `<div class="head"><h2>Three ways to use it, side by side</h2></div><table class="eq"><thead><tr><th>Option</th><th>What happens to your current mortgage</th><th>How you get the money</th><th>Payment</th><th><span class="sr">Calculator</span></th></tr></thead><tbody>
  <tr><th scope="row">Cash-out refinance</th><td data-l="Your current mortgage">Replaced by one new, larger loan</td><td data-l="The money">Lump sum at closing</td><td data-l="Payment">One new payment</td><td><a href="#calculator-cash-out">Estimate cash out</a></td></tr>
  <tr><th scope="row">Home equity loan</th><td data-l="Your current mortgage">Stays as it is</td><td data-l="The money">Lump sum</td><td data-l="Payment">A second, fixed payment</td><td><a href="#calculator-home-equity">Estimate a loan</a></td></tr>
  <tr><th scope="row">HELOC</th><td data-l="Your current mortgage">Stays as it is</td><td data-l="The money">Draw as needed, up to your line</td><td data-l="Payment">A second payment, usually at a variable rate</td><td><a href="#calculator-heloc">Estimate a line</a></td></tr></tbody></table>`}</div></section>
  <section class="band tint"><div class="wrap two"><div><h2>Everything you need to compare, in one place</h2><p class="lead" style="margin-top:16px">Every scenario lays out the numbers behind the payment, so you can weigh your options before you apply.</p></div><div><ul class="checks" style="margin:0">${g.checks.map(c => `<li>${c}</li>`).join('')}</ul></div></div><div class="wrap"><p class="note" style="margin-top:44px">${LEGAL}</p></div></section>
  ${closing('Ready to move forward?', 'Get pricing for your scenario, or continue straight to the mortgage application.', ...g.camp)}`,
  init(root) {
    const ctl = $('#ctl');
    if (id === 'buy') {
      const homes = [['Townhouse', 425000], ['Family home', 475000], ['Starter home', 280000]], o = { pick: 1 };
      ctl.innerHTML = `<div class="control">${radios(o, 'pick', 'Compare example homes', homes.map((h, i) => [i, h[0]]))}<p id="cmp" aria-live="polite"></p></div>`;
      const up = () => { const [n, price] = homes[o.pick], p = K.purchase({ price, down: price * .2, rate: 7.179, term: 30, type: 'Conventional' }); $('#cmp').innerHTML = `At an example price of ${usd(price)} with 20% down, the estimated payment is <b>${usd(p.total)} a month</b> at the 30-year market average.`; set3d({ pick: o.pick }); };
      show3d($('.stage'), g.act, { ...g.params }); bind(ctl, o, up); up();
    } else {
      show3d($('.stage'), g.act, { ...g.params }, calm.matches ? {} : g.from);
      if (id === 'refinance') { const o = { loan: 'new' }; ctl.innerHTML = `<div class="control">${radios(o, 'loan', 'Swap the loan', [['old', 'Today’s loan'], ['new', 'New loan']])}<p>The break-even point is when your monthly savings have paid back the cost of switching.</p></div>`; bind(ctl, o, () => set3d({ t: o.loan === 'new' ? 1 : 0 })); }
      else [['loan', '$240,000'], ['cash', '$70,000'], ['own', '$190,000']].forEach(([k, v]) => $(`[data-v=${k}]`).textContent = v), ctl.innerHTML = '<p class="note" style="margin-top:18px;color:inherit">Example: a $500,000 home.</p>';
    }
  }
}; };
for (const id in GOALS) P[id] = goalPage(id);

P.rates = {
  title: 'Mortgage rates',
  html: () => `<section class="sky ratehero"><div class="wrap"><div class="copy"><h1>Compare mortgage rates side by side</h1><p class="lead">One house for each loan program. Pick one to see its market average and what it means for a monthly payment.</p></div></div>${slot('row', '', 'A row of six 3D model homes, one for each loan program. The selected home has a red open door.')}
  <div class="wrap"><div class="ratepick" role="group" aria-label="Loan program">${K.RATES.map((r, i) => `<button type="button" id="rp-${i}" aria-pressed="${!i}">${r.name.replace('fixed', 'fixed')}<b class="num">${r.rate.toFixed(3)}%</b></button>`).join('')}</div></div></section>
  <section class="band"><div class="wrap"><div class="filters">${field(S, 'loan', 'Loan amount', { id: 'rt' })}<p class="note">Market averages as of ${K.AS_OF}, powered by OBMMI. Payments are principal and interest only, before taxes, insurance, HOA dues, mortgage insurance, points, and closing costs.</p></div>
  <table class="rt"><thead><tr><th>Program</th><th>Market average</th><th>Principal and interest</th><th><span class="sr">Next step</span></th></tr></thead><tbody id="rt"></tbody></table></div></section>
  <section class="band tint"><div class="wrap"><div class="head"><h2>Three different numbers</h2><p class="lead">A market average, a personal quote, and a calculator assumption answer different questions.</p></div><ul class="opts"><li><h3>Market average</h3><p>A broad public index. It is not a quote, an approval, or a promise of terms. The daily change compares it with the previous business day.</p></li><li><h3>Your personalized rate</h3><p>Priced for your scenario by a licensed provider. Credit, property, occupancy, loan-to-value, and lender pricing all change it.</p><p><a href="#get-my-rate">Get my rate</a></p></li><li><h3>Calculator assumption</h3><p>Calculators start from the market average for the matching loan, then add taxes, insurance, and costs.</p><p><a href="#calculators">See all calculators</a></p></li></ul></div></section>
  ${closing('Turn a market average into your rate', 'Add your details and see pricing for your scenario, still without sharing contact information.', 'rates')}`,
  init(root) {
    let on = 0; const tb = $('#rt');
    const draw = () => { tb.innerHTML = K.RATES.map((r, i) => `<tr class="${i === on ? 'on' : ''}"><th scope="row">${r.name}<small>${r.who}</small></th><td><b>${r.rate.toFixed(3)}%</b><small>${move(r.chg)} points</small></td><td><b>${usd(K.pay(S.loan, r.rate, r.term * 12))}</b><small>a month</small></td><td><a href="#calculator-purchase" data-est="${i}">Estimate this loan</a></td></tr>`).join(''); };
    const pick = i => { on = i; $$('.ratepick button').forEach((b, j) => b.setAttribute('aria-pressed', i === j)); set3d({ pick: i }); draw(); };
    $$('.ratepick button').forEach((b, i) => b.addEventListener('click', () => pick(i)));
    tb.addEventListener('click', e => { const a = e.target.closest('[data-est]'); if (a) { const r = K.RATES[a.dataset.est]; const price = Math.round((S.loan || 4e5) / .8); Object.assign(S.c.purchase, { price, down: price - (S.loan || 4e5), rate: r.rate, term: r.term, type: r.type }); } });
    bind($('.filters'), S, draw); show3d($('.stage'), 'row', { pick: 0 }); draw();
  }
};

/* calculators */
const R = { t: 'pct', min: 2, max: 12, step: .001, slider: 1 };
const terms = [[30, '30 yr'], [20, '20 yr'], [15, '15 yr']];
const RATEHINT = `Starts from the market average as of ${K.AS_OF}. Your available rate and costs may differ.`;
const CALCS = {
  purchase: { name: 'Purchase', title: 'Purchase calculator', lead: 'Estimated monthly payment, closing costs, and cash to close for buying a home.', img: 'split', apply: 'purchase',
    form: s => `<h2>Loan details</h2><div class="fields">${field(s, 'price', 'Purchase price', { slider: 1, min: 50000, max: 3000000, step: 5000 })}${field(s, 'down', 'Down payment', { slider: 1, min: 0, max: s.price, step: 1000, side: 1 })}${field(s, 'rate', 'Interest rate', { ...R, hint: RATEHINT })}${radios(s, 'term', 'Loan term', terms)}${radios(s, 'type', 'Loan type', TYPES.map(t => [t, t]))}</div>
    <h2>Taxes, insurance, and credits</h2><p class="hint" style="margin:-12px 0 18px">Leave these blank to use estimated defaults.</p><div class="fields"><div class="pair">${field(s, 'tax', 'Property taxes, yearly')}${field(s, 'ins', 'Insurance, yearly')}${field(s, 'hoa', 'HOA dues, monthly')}${field(s, 'points', 'Discount points', { t: 'pct' })}${field(s, 'lender', 'Lender credit')}${field(s, 'seller', 'Seller credit')}${field(s, 'emd', 'Earnest money')}</div></div>`,
    change(s, k) { if (k === 'price' || k === 'down') s.down = Math.min(s.down ?? 0, s.price || 0); if (k === 'term' || k === 'type') s.rate = K.indexFor(s.type, s.term, s.price - s.down).rate; },
    run(s) { const p = K.purchase({ ...s, price: s.price || 0, down: s.down || 0, rate: s.rate || 0 }), rows = payRows(p);
      return { own: 1 - p.ltv, tags: { own: ['You put down', s.down], loan: ['You borrow', p.loan] }, label: 'Estimated monthly payment', big: usd(p.total), rows, facts: [['Cash to close', usd(p.cash)], ['Closing costs', usd(p.closing)], ['Loan-to-value', pc(p.ltv, 1)]],
        side: { down: s.price ? pc(s.down / s.price, 1) + ' of price' : '' }, warn: p.loan > K.LIMIT && s.type === 'Conventional' ? 'This loan is above the 2026 national baseline of $832,750. Many counties would treat it as a jumbo loan.' : '',
        more: [['Principal and interest over time', `<p>Over ${s.term} years you would repay ${usd(p.loan)} in principal and about ${usd(p.interest)} in interest at ${s.rate || 0}%.</p>`], ['Assumptions behind this estimate', `<ul><li>Property taxes are estimated at 1.10% of the price per year unless you enter an amount.</li><li>Homeowners insurance is estimated at 0.45% of the price per year unless you enter an amount.</li><li>Closing costs use national default estimates and vary by state, county, and provider.</li><li>Cash to close also includes about ${usd(p.prepaid)} in prepaid interest, taxes, and insurance.</li><li>Mortgage insurance uses planning rates. Upfront FHA, VA, and USDA program fees are not included.</li><li>Assumes a single-family primary residence.</li></ul>`]] }; },
    quote: s => ({ goal: 'buy', price: s.price, down: s.down, term: s.term, type: s.type }) },
  refinance: { name: 'Refinance', title: 'Refinance calculator', lead: 'Your estimated new payment, monthly savings, and how long it takes to recover the costs.', img: 'swap', apply: 'refinance',
    form: s => `<h2>Your loan today</h2><div class="fields">${field(s, 'balance', 'Loan balance', { slider: 1, min: 10000, max: 3000000, step: 5000 })}<div class="pair">${field(s, 'curRate', 'Current interest rate', { t: 'pct' })}${field(s, 'left', 'Remaining term', { t: 'mo' })}${field(s, 'curPI', 'Monthly principal and interest', { opt: 1 })}${field(s, 'curMI', 'Monthly mortgage insurance', { opt: 1 })}</div>${field(s, 'value', 'Home value', { slider: 1, min: 50000, max: 5000000, step: 5000 })}</div>
    <h2>The new loan</h2><div class="fields">${field(s, 'rate', 'New interest rate', { ...R, hint: RATEHINT })}${radios(s, 'term', 'New term', terms)}<div class="pair">${field(s, 'costs', 'Closing costs, financed')}${field(s, 'credits', 'Lender credits')}</div></div>`,
    change(s, k) { if (k === 'term') s.rate = K.indexFor('Conventional', s.term, 0).rate; },
    run(s) { const p = K.refinance({ ...s, balance: s.balance || 0, costs: s.costs || 0, value: s.value || 1, rate: s.rate || 0, left: s.left || 1 });
      return { own: Math.max(0, 1 - p.ltv), tags: { own: ['You own', s.value - p.loan], loan: ['New loan', p.loan] }, label: 'Estimated new principal, interest, and mortgage insurance', big: usd(p.pi + p.mi),
        facts: [['Monthly change', p.save == null ? 'Add your rate' : p.save >= 0 ? usd(p.save) + ' less' : usd(-p.save) + ' more'], ['Break-even', p.save == null ? 'Add your rate' : p.months ? p.months + ' months' : 'No savings'], ['Loan-to-value', pc(p.ltv, 1)]],
        warn: p.save == null ? 'Enter your current interest rate or monthly payment to see savings and break-even.' : '', more: [['Assumptions behind this estimate', `<ul><li>Savings compare principal, interest, and mortgage insurance only. Taxes, insurance, and HOA dues continue either way.</li><li>Break-even counts closing costs less lender credits.</li><li>Closing costs are financed into the new loan.</li><li>An actual payoff quote includes accrued interest and fees and is usually slightly higher than your balance.</li></ul>`]] }; },
    quote: s => ({ goal: 'refi', price: s.value, balance: s.balance, term: s.term }) },
  'cash-out': { name: 'Cash out', title: 'Cash-out refinance calculator', lead: 'How much you could take out of your home, and what the new payment would look like.', img: 'equity', apply: 'cash_out',
    form: s => `<h2>Your home and loan</h2><div class="fields">${field(s, 'value', 'Home value', { slider: 1, min: 50000, max: 3000000, step: 5000 })}${field(s, 'balance', 'Current loan payoff', { slider: 1, min: 0, max: 3000000, step: 5000 })}${field(s, 'cash', 'Cash you’d like to take out', { slider: 1, min: 0, max: 1000000, step: 1000 })}</div><h2>The new loan</h2><div class="fields">${field(s, 'rate', 'New interest rate', { ...R, hint: RATEHINT })}${radios(s, 'term', 'New term', terms)}<div class="pair">${field(s, 'costs', 'Closing costs, financed')}${field(s, 'tax', 'Property taxes, yearly')}${field(s, 'ins', 'Insurance, yearly')}</div></div>`,
    change(s, k) { if (k === 'term') s.rate = K.indexFor('Conventional', s.term, 0).rate; },
    run(s) { const a = { ...s, value: s.value || 1, balance: s.balance || 0, cash: s.cash || 0, costs: s.costs || 0, rate: s.rate || 0 }, p = K.cashOut(a);
      return { own: Math.max(0, 1 - p.ltv), cash: Math.min(1, a.cash / a.value), tags: { own: ['Equity you keep', Math.max(0, a.value - p.loan)], cash: ['Cash out', a.cash], loan: ['Loan payoff and costs', a.balance + a.costs] }, label: 'Estimated monthly payment', big: usd(p.total), rows: payRows(p), facts: [['New loan amount', usd(p.loan)], ['Most you could take', usd(p.room)], ['Loan-to-value', pc(p.ltv, 1)]],
        warn: p.over ? `This is above the assumed 80% limit. At this home value, the most you could take out is about ${usd(p.room)}.` : '', more: [['Assumptions behind this estimate', '<ul><li>A maximum financing limit of 80% of the home value is assumed. Actual limits depend on the lender and full underwriting.</li><li>Taxes default to 1.0% of the home value and insurance to $1,500 a year.</li><li>Closing costs are financed into the new loan and have not been verified with a provider.</li></ul>']] }; },
    quote: s => ({ goal: 'cash', price: s.value, balance: s.balance, cash: s.cash, term: s.term }) },
  'home-equity': { name: 'Home equity loan', title: 'Home equity loan calculator', lead: 'A lump-sum second mortgage with a fixed payment, alongside your current loan.', img: 'equity', apply: 'home_equity',
    form: s => `<h2>Your home and loan</h2><div class="fields">${field(s, 'value', 'Home value', { slider: 1, min: 100000, max: 2000000, step: 5000 })}${field(s, 'balance', 'Current mortgage balance', { slider: 1, min: 0, max: 1500000, step: 5000 })}${field(s, 'borrow', 'Amount you’d like to borrow', { slider: 1, min: 10000, max: 500000, step: 1000 })}${field(s, 'rate', 'Planning rate', { t: 'pct', hint: 'No daily market average is available for this product. Enter a rate to see a payment.' })}${radios(s, 'term', 'Term', [[20, '20 yr'], [15, '15 yr'], [10, '10 yr']])}</div>`,
    run(s) { const a = { ...s, value: s.value || 1, balance: s.balance || 0, borrow: s.borrow || 0 }, p = K.equityLoan(a);
      return { own: Math.max(0, 1 - p.cltv), cash: Math.min(1, a.borrow / a.value), tags: { own: ['Equity you keep', Math.max(0, a.value - a.balance - a.borrow)], cash: ['New loan', a.borrow], loan: ['Current mortgage', a.balance] }, label: 'Estimated fixed monthly payment', big: p.pi == null ? 'Add a rate' : usd(p.pi), nomo: p.pi == null, facts: [['Combined loan-to-value', pc(p.cltv, 1)], ['Equity to 80%', usd(p.room)], ['Term', s.term + ' years']],
        warn: p.cltv > .8 ? 'Together, both loans are above 80% of the home value. Limits depend on the lender.' : '', more: [['Assumptions behind this estimate', '<ul><li>The payment is principal and interest on the new loan only. Your current mortgage payment continues.</li><li>An 80% combined limit is used for planning. Actual limits depend on the lender and full underwriting.</li><li>Closing costs are not included.</li></ul>']] }; } },
  heloc: { name: 'HELOC', title: 'HELOC calculator', lead: 'A revolving credit line secured by your home equity. Rates are usually variable, so these payments are estimates.', img: 'equity', apply: 'heloc',
    form: s => `<h2>Your home and line</h2><div class="fields">${field(s, 'value', 'Home value', { slider: 1, min: 100000, max: 2000000, step: 5000 })}${field(s, 'balance', 'Current mortgage balance', { slider: 1, min: 0, max: 1500000, step: 5000 })}${field(s, 'line', 'Credit line you’d like', { slider: 1, min: 10000, max: 500000, step: 1000 })}${field(s, 'draw', 'Amount you plan to draw', { slider: 1, min: 0, max: 500000, step: 1000 })}${field(s, 'rate', 'Planning rate', { t: 'pct', opt: 1, hint: 'No daily market average is available for this product. Enter a rate to see payments.' })}</div>`,
    change(s, k) { if (k === 'draw' || k === 'line') s.draw = Math.min(s.draw || 0, s.line || 0); },
    run(s) { const a = { ...s, value: s.value || 1, balance: s.balance || 0, line: s.line || 0, draw: s.draw || 0 }, p = K.heloc(a);
      return { own: Math.max(0, 1 - p.drawn), cash: Math.min(1, a.draw / a.value), tags: { own: ['Equity you keep', Math.max(0, a.value - a.balance - a.draw)], cash: ['Drawn', a.draw], loan: ['Current mortgage', a.balance] }, label: 'Estimated interest-only payment while drawing', big: p.draw == null ? 'Add a rate' : usd(p.draw), nomo: p.draw == null, facts: [['Repayment payment', p.repay == null ? 'Add a rate' : usd(p.repay)], ['Combined loan-to-value', pc(p.cltv, 1)], ['Undrawn credit', usd(a.line - a.draw)]],
        warn: 'HELOC rates and eligibility need a manual review before a personalized estimate is available.', more: [['Assumptions behind this estimate', '<ul><li>The drawing payment is interest only on the amount drawn.</li><li>The repayment payment spreads the drawn amount over 20 years at the same rate.</li><li>Combined loan-to-value uses the full credit line.</li></ul>']] }; } }
};
P.calculators = {
  title: 'Calculators',
  html: () => `<section class="chead"><div class="wrap"><h1>Estimate before you apply</h1><p class="lead">Run the numbers on your terms. Every result is an estimate with its assumptions shown.</p></div></section><section class="band" style="padding-top:36px"><div class="wrap"><div class="calcs">${Object.entries(CALCS).map(([id, c]) => `<a class="path" href="#calculator-${id}"><h3>${c.title.replace(' calculator', '')}</h3><p>${c.lead}</p><u>Open calculator</u><img src="img/t-${{ purchase: 'split', refinance: 'swap', 'cash-out': 'equity', 'home-equity': 'second', heloc: 'line' }[id]}.webp" alt="" loading="eager" decoding="async"></a>`).join('')}</div><p class="note" style="margin-top:40px">${LEGAL}</p></div></section>${closing('Prefer pricing for your scenario?', 'Calculator results are planning estimates. Request pricing when you’re ready.', 'calculator')}`, init() {}
};
for (const id in CALCS) P['calculator-' + id] = {
  title: CALCS[id].title,
  html: () => { const c = CALCS[id], cash = id !== 'purchase' && id !== 'refinance'; return `<section class="chead"><div class="wrap"><a class="back" href="#calculators">All calculators</a><h1>${c.title}</h1><p class="lead">${c.lead}</p></div></section><section class="band" style="padding-top:clamp(32px,4vw,56px)"><div class="wrap calc"><form id="cf" novalidate>${c.form(S.c[id])}</form><div><div class="out">${slot(cash ? 'equity' : 'split', tag('loan', ' ', 1) + (cash ? tag('cash', ' ') : '') + tag('own', ' '), 'A 3D model house split into what you own and what you borrow.')}<div class="body" id="res" aria-live="polite"></div></div><div class="more" id="more" style="margin-top:18px"></div></div></div><div class="wrap"><p class="note" style="margin-top:44px">${LEGAL}</p></div></section>`; },
  init() {
    const c = CALCS[id], s = S.c[id], form = $('#cf'), cash = id !== 'purchase' && id !== 'refinance';
    const draw = () => {
      const r = c.run(s); if (id === 'purchase') $('#f-down--r').max = s.price || 1;
      const cl = x => Math.min(1, Math.max(0, x || 0)); r.own = cl(r.own); r.cash = Math.min(cl(r.cash), 1 - r.own);
      set3d({ own: r.own, cash: r.cash });
      for (const k in r.tags) { const el = $(`[data-tag=${k}]`), share = k === 'own' ? r.own : k === 'cash' ? r.cash : 1 - r.own - r.cash; $('span', el).firstChild.data = r.tags[k][0]; $('b', el).textContent = usd(r.tags[k][1]); el.hidden = share < .02; }
      for (const k in r.side || {}) $(`[data-side=${k}]`).textContent = r.side[k];
      $('#res').innerHTML = `<p>${r.label}</p><p class="big">${r.big}${r.nomo ? '' : '<small> a month</small>'}</p>${r.rows ? stackBar(r.rows) : ''}<dl class="facts">${r.facts.map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl>${r.warn ? `<p class="warn">${r.warn}</p>` : ''}${r.rows ? rowList(r.rows) : ''}<div class="acts" style="margin-top:18px">${c.quote ? '<a class="btn" href="#get-my-rate" data-carry>Get my rate</a>' : out(advisor(id === 'heloc' ? 'heloc_review' : 'calculator'), 'Talk with an advisor', 'btn')}${out(apply('calculator', c.apply), 'Apply with the lender')}</div>`;
      $('#dock small').innerHTML = `Estimated${r.nomo ? '' : ' monthly'}<b>${r.big}</b>`;
      const open = $$('#more details').map(d => d.open); $('#more').innerHTML = r.more.map((m, i) => `<details ${open[i] ? 'open' : ''}><summary>${m[0]}</summary>${m[1]}</details>`).join('');
    };
    bind(form, s, k => { c.change?.(s, k); draw(); }); form.addEventListener('submit', e => e.preventDefault());
    $('#res').addEventListener('click', e => { if (e.target.closest('[data-carry]')) carry(c.quote(s)); });
    show3d($('.stage'), cash ? 'equity' : 'split', cash ? { apart: .28, slide: .5 } : {}); draw();
  }
};

P['how-it-works'] = {
  title: 'How it works',
  html: () => `<section class="chead"><div class="wrap"><h1>A simpler path from estimate to application</h1><p class="lead">Start with a few details, review your numbers, then apply when you are ready. A mortgage analyst can help along the way.</p><div class="acts"><a class="btn" href="#get-my-rate">Get my rate</a><a href="#calculators">See all calculators</a></div></div></section>
  <section class="band"><div class="wrap how">${slot('split', tag('loan', 'You borrow', 1) + tag('own', 'You put down'), 'A 3D model house that fills in as you move through the four steps.')}<ol>${[
    ['Answer a few questions', 'Tell us about your loan goal, property location, estimated credit range, and basic home details.'],
    ['See your estimate dashboard', 'Review estimated rates, monthly payments, closing costs, and cash to close in one place.'],
    ['Start your application', 'When the numbers look right, continue to the lender’s mortgage application. It may ask you to confirm details again.'],
    ['Get guidance when you need it', 'A mortgage analyst can help before or after you apply, explain your options, and help keep the loan moving toward closing.']
  ].map((s, i) => `<li class="${i ? '' : 'on'}"><button type="button" id="st-${i}"><em>${i + 1}</em><b>${s[0]}</b>${s[1]}</button></li>`).join('')}</ol></div></section>
  <section class="band tint"><div class="wrap two"><div><h2>The full picture, not just a rate</h2></div><ul class="checks" style="margin:0"><li>Monthly payment breakdown</li><li>Closing costs and cash to close</li><li>Rate and term scenarios</li><li>Visible assumptions</li></ul></div><div class="wrap"><p class="note" style="margin-top:44px">${LEGAL}</p></div></section>${closing('Ready to see your numbers?', 'Start with a few details and review the estimate at your own pace.', 'how_it_works')}`,
  init(root) {
    const st = [{ own: 0, door: 0, light: 0 }, { own: .2, door: 0, light: 0 }, { own: .2, door: 1, light: 0 }, { own: 1, door: 1, light: 1 }];
    $('[data-v=own]').textContent = '20%'; $('[data-v=loan]').textContent = '80%';
    const go = i => { $$('.how li').forEach((l, j) => l.classList.toggle('on', i === j)); $$('.how .tag').forEach(t => t.hidden = i !== 1); set3d(st[i]); };
    $$('.how button').forEach((b, i) => { b.addEventListener('click', () => go(i)); b.addEventListener('focus', () => go(i)); b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && go(i)); });
    show3d($('.stage'), 'split', { ...st[0] }); go(0);
  }
};

P.preferences = { title: 'Marketing preferences', html: () => `<section class="band"><div class="wrap"><div class="prefs"><h1>Marketing preferences</h1><p class="lead" style="margin-top:16px">Marketing messages are turned off. Getting an estimate never requires marketing permission.</p><ul class="rows"><li>Email<b>No permission recorded</b></li><li>Text messages<b>No permission recorded</b></li><li>Phone calls<b>No permission recorded</b></li></ul><p class="note" style="margin-top:20px">These preferences apply to your session in this browser.</p></div></div></section>`, init() {} };

/* ---------- quote request ---------- */
const STEPS = ['Goal', 'Property', 'Loan', 'Review'];
const KINDS = [['single', 'Single-family'], ['condo', 'Condo'], ['townhouse', 'Townhouse'], ['multi', 'Multi-unit']];
const qLoan = q => Math.max(0, q.goal === 'buy' ? (q.price || 0) - (q.down || 0) : (q.balance || 0) + (q.goal === 'cash' ? q.cash || 0 : 0));
const goalName = q => ({ buy: 'Buy a home', refi: 'Refinance', cash: 'Take cash out' })[q.goal];
const stateName = q => K.STATES.find(s => s[0] === q.state)?.[1] || '';
P['get-my-rate'] = {
  title: 'Get my rate', plain: true,
  html: () => '<div id="q"></div>',
  init() {
    const q = S.q, host = $('#q'); if (!q.state) q.state = K.stateOf(q.zip); if (q.jump) { q.step = 1; delete q.jump; }
    const summary = () => [['Goal', goalName(q)], ['Loan amount', usd(qLoan(q))], ['Location', q.zip ? q.zip + (q.state ? ', ' + q.state : '') : 'Not yet'], ['Loan type', q.type], ['Term', q.term + ' years'], ['Credit', q.credit || 'Not yet']];
    const model = () => { const own = q.price ? Math.min(1, Math.max(0, 1 - qLoan(q) / q.price)) : 0; return { own, cash: q.goal === 'cash' && q.price ? Math.min(1 - own, (q.cash || 0) / q.price) : 0 }; };
    const refresh = () => { const m = model(); set3d(m); const dl = $('.sum'); if (dl) dl.innerHTML = summary().map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join(''); const set = (k, t, v, on) => { const el = $(`.side [data-tag=${k}]`); if (!el) return; $('span', el).firstChild.data = t; $('b', el).textContent = usd(v); el.hidden = !on; }; set('own', q.goal === 'buy' ? 'You put down' : 'Equity you keep', (q.price || 0) * m.own, q.step && m.own > .03); set('cash', 'Cash out', q.cash, q.step && m.cash > .02); set('loan', q.goal === 'buy' ? 'You borrow' : q.goal === 'cash' ? 'Loan balance' : 'New loan', q.goal === 'cash' ? q.balance : qLoan(q), q.step); const la = $('#la'); if (la) la.textContent = usd(qLoan(q)); };
    const body = [
      () => `<h1 tabindex="-1">What would you like to do?</h1><p class="intro soft">Four short steps. No contact details and no credit pull.</p>${radios(q, 'goal', 'Loan purpose', [['buy', 'Buy a home', 'Price a new purchase loan.'], ['refi', 'Refinance', 'Change your rate or term.'], ['cash', 'Take cash out', 'Replace your loan and use some equity.']], 'pick', 1)}<p class="hint" style="margin-top:20px">Looking for a second loan instead? Try the <a href="#calculator-home-equity">home equity loan</a> or <a href="#calculator-heloc">HELOC</a> calculator.</p>`,
      () => `<h1 tabindex="-1">Tell us about the home</h1><p class="intro soft">Estimates are fine. You can change anything later.</p><div class="fields">${field(q, 'price', q.goal === 'buy' ? 'Purchase price' : 'Estimated home value', { id: 'q' })}${q.goal === 'buy' ? field(q, 'down', 'Down payment', { id: 'q', slider: 1, min: 0, max: q.price || 1, step: 1000, side: 1 }) : field(q, 'balance', 'Current loan balance', { id: 'q', slider: 1, min: 0, max: q.price || 1, step: 1000 })}${q.goal === 'cash' ? field(q, 'cash', 'Cash you’d like to take out', { id: 'q', slider: 1, min: 0, max: Math.max(1000, (q.price || 0) - (q.balance || 0)), step: 1000 }) : ''}<p>Loan amount <b id="la" class="num"></b></p>
      <div class="pair">${text(q, 'zip', 'Property ZIP code', { t: 'zip' })}${select(q, 'state', 'State', K.STATES, 'Choose a state')}</div>${radios(q, 'kind', 'Property type', KINDS, 'pick duo')}<div class="pair">${select(q, 'occ', 'How you’ll use it', ['Primary residence', 'Second home', 'Investment property'])}${field(q, 'hoa', 'HOA, monthly', { id: 'q', opt: 1 })}</div></div>`,
      () => `<h1 tabindex="-1">Choose your loan</h1><p class="intro soft">Not sure? Keep the defaults and compare later.</p><div class="fields">${select(q, 'credit', 'Estimated credit score', CREDIT, 'Choose a range')}<p class="hint" style="margin-top:-16px">Your best guess is fine. We don’t check your credit.</p>${select(q, 'term', 'Loan term', [30, 25, 20, 15, 10, 5].map(n => [n, n + ' years']))}<p class="hint" style="margin-top:-16px">${q.term === 30 ? 'A 30-year estimate can include adjustable-rate options. Their rates and payments can change after the first 5 or 7 years.' : 'Shorter terms usually mean higher payments and less total interest.'}</p>${radios(q, 'type', 'Loan type', [['Conventional', 'Conventional', 'The most common choice'], ['FHA', 'FHA', 'Government-insured'], ['VA', 'VA', 'For eligible service members'], ['USDA', 'USDA', 'For eligible rural homes']], 'pick duo')}${q.goal === 'buy' ? radios(q, 'first', 'First-time homebuyer?', [['Yes', 'Yes'], ['No', 'No']]) : ''}</div>`,
      () => `<h1 tabindex="-1">Check your scenario</h1><p class="intro soft">If this looks right, request your rate.</p><dl class="review">${[['Goal', goalName(q)], [q.goal === 'buy' ? 'Purchase price' : 'Home value', usd(q.price)], q.goal === 'buy' ? ['Down payment', `${usd(q.down)} (${pc(q.down / q.price)})`] : ['Loan balance', usd(q.balance)], q.goal === 'cash' && ['Cash out', usd(q.cash)], ['Loan amount', usd(qLoan(q))], ['Property', `${KINDS.find(k => k[0] === q.kind)[1]}, ${q.occ.toLowerCase()}`], ['Location', `${q.zip}, ${stateName(q)}`], ['Loan', `${q.type}, ${q.term} years`], ['Credit score', q.credit]].filter(Boolean).map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl><div class="pair">${text(q, 'fn', 'First name', { opt: 1, ac: 'given-name' })}${text(q, 'ln', 'Last name', { opt: 1, ac: 'family-name' })}</div><p class="hint">Only used to show who the estimate is prepared for.</p>`
    ];
    const check = () => { const bad = []; const need = (k, ok, m) => ok || bad.push([k, m]);
      if (q.step === 1) { need('price', q.price >= 10000, 'Enter an amount of at least $10,000.'); if (q.goal === 'buy') need('down', q.down != null && q.down < q.price, 'Enter a down payment lower than the price. Use 0 if none.'); else need('balance', q.balance != null && q.balance <= q.price, 'Enter a balance no higher than the home value.'); if (q.goal === 'refi') need('balance', q.balance > 0, 'Enter your current loan balance.'); if (q.goal === 'cash') need('cash', q.cash > 0 && qLoan(q) <= q.price, 'Enter an amount that fits within your equity.'); need('zip', /^\d{5}$/.test(q.zip), 'Enter a five-digit ZIP code.'); need('state', q.state, 'Choose the property’s state.'); }
      if (q.step === 2) need('credit', q.credit, 'Choose an approximate range.'); return bad; };
    let built = false;
    const render = focus => {
      if (q.done) return result(focus);
      if (!built || !$('#qf')) { host.innerHTML = `<div class="quote"><div class="side"><div>${slot('split', tag('loan', ' ', 1) + tag('cash', ' ') + tag('own', ' '), 'A 3D model of your home. It changes as you fill in the form.')}<dl class="sum"></dl></div></div><div class="form"><ol class="prog"></ol><form id="qf" novalidate></form></div></div>`; host.querySelector('.quote').prepend(host.querySelector('.form')); built = true; show3d($('.stage'), 'split', { kind: q.kind, ...model() }); const f = $('#qf');
        bind(f, q, k => { if (k === 'zip') { const s = K.stateOf(q.zip); if (s) { q.state = s; $('[data-k=state]').value = s; fail($('[data-f=state]'), ''); } } if (k === 'price') { const r = $('[data-k=down][type=range],[data-k=balance][type=range]', f); if (r) r.max = q.price || 1; } if (['price', 'balance'].includes(k)) { const r = $('[data-k=cash][type=range]', f); if (r) r.max = Math.max(1000, (q.price || 0) - (q.balance || 0)); } const sd = $('[data-side=down]', f); if (sd) sd.textContent = q.price ? pc((q.down || 0) / q.price) + ' of price' : ''; if (k === 'kind') show3d($('.side .stage'), 'split', { kind: q.kind, ...model() }); refresh(); });
        f.addEventListener('submit', e => { e.preventDefault(); const bad = check(); $$('.f', f).forEach(x => fail(x, '')); if (bad.length) { bad.reverse().forEach(([k, m]) => fail($(`[data-f=${k}]`, f), m)); const t = $(`[data-f=${bad.at(-1)[0]}] input,[data-f=${bad.at(-1)[0]}] select`, f); return t.focus(); } if (q.step < 3) q.step++; else q.done = true; render(true); });
        f.addEventListener('click', e => { if (e.target.closest('[data-back]')) { q.step--; render(true); } });
        $('.prog').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { q.step = +b.dataset.i; render(true); } }); }
      $('.prog').innerHTML = STEPS.map((s, i) => `<li class="${i < q.step ? 'done' : i === q.step ? 'now' : ''}" ${i === q.step ? 'aria-current="step"' : ''}>${i < q.step ? `<button type="button" data-i="${i}">${s}</button>` : `<span>${s}</span>`}</li>`).join('');
      $('#qf').innerHTML = body[q.step]() + `<div class="nav2">${q.step ? '<button type="button" class="btn line" data-back>Back</button>' : ''}<button class="btn">${q.step < 3 ? 'Continue' : 'Get my rate'}</button></div>`;
      $$('#qf input[type=range]').forEach(paint); const sd = $('[data-side=down]'); if (sd) sd.textContent = q.price ? pc((q.down || 0) / q.price) + ' of price' : ''; refresh();
      if (focus) { scrollTo(0, 0); $('h1', host).focus({ preventScroll: true }); }
    };
    const result = focus => {
      built = false; const loan = qLoan(q), ix = K.indexFor(q.type, q.term, loan), buy = q.goal === 'buy', p = K.purchase({ price: q.price, down: q.price - loan, rate: ix.rate, term: q.term, type: q.type, hoa: q.hoa }), rows = payRows(p), who = [q.fn, q.ln].map(s => s.trim()).filter(Boolean).join(' ');
      host.innerHTML = `<section class="band" style="padding-top:clamp(28px,4vw,52px)"><div class="wrap"><p class="demo"><b>Design preview.</b> Live pricing isn’t connected here, so these figures use the ${ix.name} market average from ${K.AS_OF} (${ix.rate}%). They are not a quote.</p><div class="res"><div><h1 tabindex="-1">${who ? `${esc(who)}, here’s your estimate` : 'Here’s your estimate'}</h1><p class="big" style="margin-top:26px">${usd(p.total)}<small> a month</small></p>${stackBar(rows)}${rowList(rows)}</div><div>${slot('open', '', 'Your 3D model home with its red door open.')}<dl class="facts" style="margin-bottom:0">${[['Loan amount', usd(loan)], ['Closing costs', usd(p.closing)], buy ? ['Cash to close', usd(p.cash)] : ['Loan-to-value', pc(p.ltv, 1)]].map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl></div></div>
      <div class="acts" style="margin-top:40px">${out(apply('estimate'), 'Apply with the lender', 'btn')}${out(advisor('estimate'), 'Talk with an advisor', 'btn line')}<button type="button" class="btn line" id="edit">Change my details</button></div><p class="note" style="margin-top:32px">${LEGAL}</p></div></section>`;
      show3d($('.stage'), 'split', { kind: q.kind, own: 1, door: 1, light: 1 }, calm.matches ? {} : { ...model(), door: 0, light: 0 }); $('#edit').addEventListener('click', () => { q.done = false; q.step = 1; render(true); });
      if (focus) { scrollTo(0, 0); $('h1', host).focus({ preventScroll: true }); }
    };
    render();
  }
};

/* ---------- router ---------- */
let route;
function go(first) {
  const id = P[location.hash.slice(1)] ? location.hash.slice(1) : 'home', p = P[id];
  route = id; want3d = null; stage?.unmount();
  let main = $('#main'); const fresh = main.cloneNode(false); main.replaceWith(fresh); main = fresh; // drops the old page's listeners
  $('#dock small').textContent = 'No contact details. No credit pull.'; main.innerHTML = p.html(); p.init(main);
  document.title = id === 'home' ? 'OnlyRates redesign' : `${p.title}, OnlyRates`;
  $$('#nav a').forEach(a => { const h = a.hash.slice(1), on = h === id || (h === 'calculators' && id.startsWith('calculator-')); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $('#nav').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
  if (!first) { scrollTo(0, 0); main.focus({ preventScroll: true }); } dock();
}
const dock = () => $('#dock').classList.toggle('up', !P[route].plain && scrollY > (route.startsWith('calculator-') ? 120 : innerHeight * .9));
addEventListener('scroll', dock, { passive: true });
addEventListener('hashchange', () => go());
document.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  if (a.dataset.goal) carry({ goal: a.dataset.goal });
  if (a.hash && a.hash === location.hash && a.pathname === location.pathname) { e.preventDefault(); go(); }
});
$('#skip').addEventListener('click', () => $('#main').focus());
$('#burger').addEventListener('click', () => { const o = $('#nav').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#nav').classList.contains('open')) $('#burger').click(); });
$$('[data-apply]').forEach(a => { a.href = apply(a.dataset.apply); a.target = '_blank'; a.rel = 'noopener'; });
const start = d => { if (d?.q) { Object.assign(S.q, d.q); for (const k in S.c) Object.assign(S.c[k], d.c?.[k]); S.loan = d.loan ?? S.loan; } go(true); };
hot?.ready ? hot.ready(start) : start(hot?.data);
