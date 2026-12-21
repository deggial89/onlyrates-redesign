// All estimate maths in one place. Defaults match the assumptions the live calculators disclose.
export const AS_OF = 'December 18, 2026';
export const RATES = [
  { id: 'conv30', name: '30-year fixed', who: 'Conforming conventional', rate: 7.179, chg: .011, term: 30, type: 'Conventional' },
  { id: 'jumbo30', name: '30-year jumbo', who: 'Above conforming limits', rate: 7.295, chg: .138, term: 30, type: 'Conventional' },
  { id: 'fha30', name: '30-year FHA', who: 'Government-insured', rate: 6.939, chg: -.098, term: 30, type: 'FHA' },
  { id: 'va30', name: '30-year VA', who: 'For eligible service members', rate: 6.812, chg: .010, term: 30, type: 'VA' },
  { id: 'usda30', name: '30-year USDA', who: 'Eligible rural properties', rate: 6.928, chg: -.034, term: 30, type: 'USDA' },
  { id: 'conv15', name: '15-year fixed', who: 'Conforming conventional', rate: 6.607, chg: -.019, term: 15, type: 'Conventional' }
];
export const LIMIT = 832750; // 2026 one-unit national conforming baseline

export function indexFor(type, term, loan) {
  const id = type === 'Conventional' ? (term <= 15 ? 'conv15' : loan > LIMIT ? 'jumbo30' : 'conv30') : type.toLowerCase() + '30';
  return RATES.find(r => r.id === id);
}
export function pay(loan, rate, months) {
  if (!(loan > 0) || !(months > 0)) return 0;
  const i = rate / 1200; return i ? loan * i / (1 - (1 + i) ** -months) : loan / months;
}
// Planning assumption for monthly mortgage insurance, as a yearly share of the loan.
export function miRate(type, ltv) { return type === 'FHA' ? .0055 : type === 'USDA' ? .0035 : type === 'VA' ? 0 : ltv > .95 ? .0085 : ltv > .9 ? .007 : ltv > .85 ? .005 : ltv > .8 ? .0035 : 0; }

export function purchase(s) {
  const loan = Math.max(0, s.price - s.down), n = s.term * 12, pi = pay(loan, s.rate, n), ltv = s.price ? loan / s.price : 0;
  const tax = (s.tax ?? s.price * .011) / 12, ins = (s.ins ?? s.price * .0045) / 12, hoa = s.hoa || 0, mi = loan * miRate(s.type, ltv) / 12;
  const closing = loan ? 1590 + loan * .01 + loan * (s.points || 0) / 100 : 1590;
  const prepaid = ins * 15 + tax * 3 + loan * s.rate / 100 / 365 * 15;
  const credits = (s.lender || 0) + (s.seller || 0);
  return { loan, ltv, pi, tax, ins, hoa, mi, total: pi + tax + ins + hoa + mi, closing, prepaid, credits, cash: Math.max(0, s.down + closing + prepaid - credits - (s.emd || 0)), interest: pi * n - loan };
}
export function refinance(s) {
  const loan = s.balance + s.costs, n = s.term * 12, pi = pay(loan, s.rate, n), ltv = loan / s.value;
  const old = s.curPI || (s.curRate ? pay(s.balance, s.curRate, s.left) : 0), oldAll = old ? old + (s.curMI || 0) : 0, mi = loan * miRate('Conventional', ltv) / 12;
  const save = oldAll ? oldAll - pi - mi : null, net = Math.max(0, s.costs - (s.credits || 0));
  return { loan, ltv, pi, mi, old: oldAll, save, months: save > 0 ? Math.ceil(net / save) : null };
}
export function cashOut(s) {
  const loan = s.balance + s.cash + s.costs, max = s.value * .8, pi = pay(loan, s.rate, s.term * 12), tax = (s.tax ?? s.value * .01) / 12, ins = (s.ins ?? 1500) / 12;
  return { loan, max, room: Math.max(0, max - s.balance - s.costs), over: loan > max, ltv: loan / s.value, pi, tax, ins, total: pi + tax + ins };
}
export function equityLoan(s) { return { pi: s.rate ? pay(s.borrow, s.rate, s.term * 12) : null, cltv: (s.balance + s.borrow) / s.value, room: Math.max(0, s.value * .8 - s.balance) }; }
export function heloc(s) { return { draw: s.rate ? s.draw * s.rate / 1200 : null, repay: s.rate ? pay(s.draw, s.rate, 240) : null, cltv: (s.balance + s.line) / s.value, drawn: (s.balance + s.draw) / s.value }; }

// First three ZIP digits to state.
const Z = 'PR 006-007 009|VI 008|MA 010-027 055|RI 028-029|NH 030-038|ME 039-049|VT 050-054 056-059|CT 060-069|NJ 070-089|NY 005 063 100-149|PA 150-196|DE 197-199|DC 200 202-205 569|VA 201 220-246|MD 206-212 214-219|WV 247-268|NC 270-289|SC 290-299|GA 300-319 398-399|FL 320-339 341-342 344 346-347 349|AL 350-352 354-369|TN 370-385|MS 386-397|KY 400-418 420-427|OH 430-459|IN 460-479|MI 480-499|IA 500-516 520-528|WI 530-532 534-535 537-549|MN 550-551 553-567|SD 570-577|ND 580-588|MT 590-599|IL 600-620 622-629|MO 630-631 633-641 644-658|KS 660-662 664-679|NE 680-681 683-693|LA 700-701 703-708 710-714|AR 716-729|OK 730-731 734-741 743-749|TX 733 750-770 772-799 885|CO 800-816|WY 820-831|ID 832-838|UT 840-847|AZ 850-853 855-857 859-860 863-865|NM 870-871 873-875 877-884|NV 889-891 893-895 897-898|CA 900-908 910-928 930-961|HI 967-968|GU 969|OR 970-979|WA 980-986 988-994|AK 995-999';
export function stateOf(zip) {
  if (!/^\d{5}$/.test(zip || '')) return ''; const p = +zip.slice(0, 3); if (zip.startsWith('06390')) return 'NY';
  for (const row of Z.split('|')) { const [st, ...rs] = row.split(' '); if (st === 'NY' && p === 63) continue; for (const r of rs) { const [a, b = a] = r.split('-'); if (p >= +a && p <= +b) return st; } }
  return '';
}
export const STATES = 'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|GU Guam|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|PR Puerto Rico|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|VI U.S. Virgin Islands|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'.split('|').map(s => [s.slice(0, 2), s.slice(3)]);
