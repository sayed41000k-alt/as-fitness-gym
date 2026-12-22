import { useState } from 'react';
import { Button } from './Controls.jsx';

// Preview only. It is left out of the live build.
const FIELDS = [
  ['coach.name', 'Coach’s name'],
  ['coach.photo', 'Coach’s photo (needs a name)', [['', 'Placeholder'], ['pose-front.webp', 'Open field'], ['pose-river.webp', 'Riverside'], ['pose-forest.webp', 'Greenery']]],
  ['coach.intro', 'Coach’s introduction'],
  ['hours', 'Opening hours'],
  ['fees', 'Membership fees'],
  ['phone', 'Phone number'],
  ['registration.whatsapp', 'WhatsApp number for registrations'],
  ['registration.endpoint', 'Form address for registrations (https)'],
];
const read = (o, p) => p.split('.').reduce((a, k) => a[k], o);

export default function SetupBar({ config, setConfig }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const write = (p, v) => {
    setMsg('');
    setConfig((c) => {
      const n = structuredClone(c);
      const keys = p.split('.');
      keys.slice(0, -1).reduce((a, k) => a[k], n)[keys.at(-1)] = v;
      return n;
    });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`export const config = ${JSON.stringify(config, null, 2)};\n`); setMsg('Copied. Paste it over src/config.js.'); }
    catch { setMsg('Your browser blocked copying. Type the same values into src/config.js.'); }
  };
  return (
    <aside className="setup" aria-label="Preview settings" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <Button clear className="small" aria-expanded={open} onClick={() => setOpen(!open)}>Preview: edit gym details</Button>
      {open && (
        <div className="glass sheet">
          {FIELDS.map(([p, l, options]) => {
            const props = { id: `setup-${p.replace('.', '-')}`, value: read(config, p), onChange: (e) => write(p, e.target.value) };
            return <label key={p}>{l}{options ? <select {...props}>{options.map(([v, t]) => <option key={t} value={v}>{t}</option>)}</select> : <input {...props} />}</label>;
          })}
          <div className="actions"><Button onClick={copy}>Copy settings</Button><Button clear onClick={() => setOpen(false)}>Close</Button></div>
          <p role="status">{msg || 'Changes show straight away and are lost when you close the preview.'}</p>
        </div>
      )}
    </aside>
  );
}
