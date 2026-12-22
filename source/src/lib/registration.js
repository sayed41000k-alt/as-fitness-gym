// Bangladesh mobile numbers: 01XXXXXXXXX, with or without +880.
export function normalisePhone(value) {
  const bn = '০১২৩৪৫৬৭৮৯';
  const d = String(value).replace(/[০-৯]/g, (c) => bn.indexOf(c)).replace(/[^\d]/g, '').replace(/^(00)?88(?=01)/, '');
  return /^01[3-9]\d{8}$/.test(d) ? d : null;
}

export const LABELS = { id: 'ID number', name: 'Name', phone: 'Mobile', email: 'Email', plan: 'Membership', goal: 'Goal', level: 'Experience', time: 'Preferred time', note: 'Message' };

export function validate(step, f) {
  const e = {};
  if (step === 0) {
    if (f.name.trim().length < 2) e.name = 'Enter your full name.';
    if (!normalisePhone(f.phone)) e.phone = 'Enter an 11-digit mobile number that starts with 01.';
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Check the email address, or leave it empty.';
  }
  if (step === 1) {
    if (!f.plan) e.plan = 'Choose how long you want to join for.';
    if (!f.goal) e.goal = 'Choose what you want to train for.';
    if (!f.level) e.level = 'Choose your experience.';
    if (!f.time) e.time = 'Choose a time of day.';
  }
  if (step === 2 && !f.consent) e.consent = 'Tick the box to continue.';
  return e;
}

export function toText(f, gym) {
  const rows = Object.entries(LABELS).filter(([k]) => f[k].trim()).map(([k, l]) => `${l}: ${k === 'phone' ? normalisePhone(f.phone) || f.phone : f[k].trim()}`);
  return [`Registration for ${gym}`, ...rows].join('\n');
}

export function whatsappLink(number, text) {
  const n = normalisePhone(number);
  return n ? `https://wa.me/88${n}?text=${encodeURIComponent(text)}` : null;
}

export const validEndpoint = (url) => /^https:\/\/\S+$/.test(url) || (import.meta.env.DEV && /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url));

// Resolves only when the server itself answers {"ok": true}. Anything else is a failure.
export async function submitRegistration(endpoint, f) {
  const data = Object.fromEntries(Object.keys(LABELS).map((k) => [k, f[k].trim()]));
  data.phone = normalisePhone(f.phone);
  data.consent = f.consent;
  data.website = f.website; // hidden field that only bots fill in
  const res = await fetch(endpoint, {
    method: 'POST',
    // text/plain avoids a preflight request, which Google Apps Script cannot answer
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(20000),
  });
  const reply = await res.json();
  if (!res.ok || reply.ok !== true) throw new Error(reply.error || 'The gym’s system did not accept it.');
}
