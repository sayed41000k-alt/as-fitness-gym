import logo from '../assets/photos/logo-original.png';

const FONT = '"Anek Bangla Variable", "Anek Bangla", "Noto Sans Bengali", system-ui, sans-serif';
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// AS-261222-48213: the date, then five random digits.
export function newId(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const r = crypto.getRandomValues(new Uint32Array(1))[0] % 100000;
  return `AS-${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}-${String(r).padStart(5, '0')}`;
}

// Shrinks the chosen photo and keeps it on this device. It is never uploaded.
export async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await load(url);
    const c = document.createElement('canvas');
    c.width = 600; c.height = 720;
    const k = Math.max(c.width / img.width, c.height / img.height);
    c.getContext('2d').drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) * 0.35, img.width * k, img.height * k);
    return c.toDataURL('image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}

function fit(g, text, max, size, weight) {
  do { g.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (g.measureText(text).width > max && size > 22);
}

// The downloadable membership card, 1080 x 1500, drawn in the visitor's browser.
export async function drawSlip({ gym, address, id, date, name, phone, plan, photo }) {
  await document.fonts?.load(`600 40px ${FONT}`).catch(() => {});
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1500;
  const g = c.getContext('2d');
  const [mark, face] = await Promise.all([load(logo), photo ? load(photo) : null]);

  g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, 1080, 1500);
  const top = g.createLinearGradient(0, 0, 1080, 400);
  top.addColorStop(0, '#46523a'); top.addColorStop(1, '#242c1f');
  g.fillStyle = top; g.fillRect(0, 0, 1080, 330);

  g.save(); g.beginPath(); g.arc(178, 165, 108, 0, 7); g.clip(); g.drawImage(mark, 70, 57, 216, 216); g.restore();
  g.fillStyle = '#fbfaf3'; g.textBaseline = 'alphabetic';
  fit(g, gym, 680, 78, 620); g.fillText(gym, 326, 160);
  g.fillStyle = '#d6dcc6'; fit(g, address, 680, 36, 450); g.fillText(address, 326, 218);

  g.fillStyle = '#22241b'; g.font = `620 56px ${FONT}`; g.fillText('Membership registration', 70, 440);

  // photo, or the member's first letter
  g.save(); g.beginPath(); g.roundRect(70, 500, 320, 384, 28); g.clip();
  if (face) g.drawImage(face, 70, 500, 320, 384);
  else {
    g.fillStyle = '#dfe3d0'; g.fillRect(70, 500, 320, 384);
    g.fillStyle = '#4d5e3f'; g.textAlign = 'center'; g.font = `600 190px ${FONT}`; g.fillText([...name][0].toUpperCase(), 230, 758); g.textAlign = 'left';
  }
  g.restore();

  const label = (t, x, y) => { g.fillStyle = '#5d604f'; g.font = `480 34px ${FONT}`; g.fillText(t, x, y); };
  const value = (t, x, y, max, size) => { g.fillStyle = '#22241b'; fit(g, t, max, size, 620); g.fillText(t, x, y); };
  label('Name', 440, 548); value(name, 440, 612, 570, 58);
  label('ID number', 440, 690); value(id, 440, 750, 570, 54);
  label('Membership', 440, 828); value(plan, 440, 890, 570, 58);

  const rows = [['Mobile', phone], ['Registered on', date], ['Payment', 'To be paid at the front desk']];
  rows.forEach(([k, v], i) => {
    const y = 1010 + i * 92;
    g.fillStyle = '#c9ccb8'; g.fillRect(70, y - 62, 940, 2);
    label(k, 70, y); g.textAlign = 'right'; value(v, 1010, y, 640, 40); g.textAlign = 'left';
  });
  g.fillStyle = '#dbe0c7'; g.beginPath(); g.roundRect(70, 1262, 940, 168, 30); g.fill();
  g.fillStyle = '#22241b'; g.font = `600 38px ${FONT}`; g.fillText('Show this card at the front desk.', 108, 1334);
  g.fillStyle = '#4f5041'; g.font = `450 34px ${FONT}`; g.fillText('Membership starts when the gym confirms your payment.', 108, 1388);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
