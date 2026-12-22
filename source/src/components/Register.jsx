import { useEffect, useRef, useState } from 'react';
import { LABELS, normalisePhone, submitRegistration, toText, validate, validEndpoint, whatsappLink } from '../lib/registration.js';
import { drawSlip, newId, readPhoto } from '../lib/slip.js';
import { Button } from './Controls.jsx';

const EMPTY = { id: '', name: '', phone: '', email: '', plan: '', goal: '', level: '', time: '', note: '', consent: false, website: '' };
const STEPS = ['Your details', 'Membership', 'Check'];
const CHOICES = {
  plan: ['1 month', '3 months', '6 months', 'Lifetime'],
  goal: ['Build muscle', 'Lose weight', 'General fitness', 'Prepare for a competition', 'Not sure yet'],
  level: ['New to the gym', 'Some experience', 'Train regularly'],
  time: ['Morning', 'Afternoon', 'Evening', 'Flexible'],
};

function Field({ id, label, error, area, ...props }) {
  const Tag = area ? 'textarea' : 'input';
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...props} />
      {error && <em id={`${id}-err`}>{error}</em>}
    </div>
  );
}

function Choice({ id, label, value, set, error, hint }) {
  return (
    <fieldset className="field" aria-describedby={error ? `${id}-err` : undefined}>
      <legend>{label}</legend>
      {hint && <small>{hint}</small>}
      <div className="chips">
        {CHOICES[id].map((c, i) => (
          <label key={c} className="glass chip">
            <input id={i ? undefined : id} type="radio" name={id} checked={value === c} onChange={() => set(c)} />
            <span>{c}</span>
          </label>
        ))}
      </div>
      {error && <em id={`${id}-err`}>{error}</em>}
    </fieldset>
  );
}

export default function Register({ config, onCard }) {
  const [f, setF] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle'); // idle, sending, issued, failed
  const [photo, setPhoto] = useState('');
  const [photoMsg, setPhotoMsg] = useState('');
  const [slip, setSlip] = useState(null); // { url, file }
  const head = useRef(null);
  const moved = useRef(false);

  const { endpoint, whatsapp } = config.registration;
  const text = toText(f, config.gym);
  const wa = whatsappLink(whatsapp, text);
  const route = validEndpoint(endpoint) ? 'server' : wa ? 'whatsapp' : 'none';

  useEffect(() => { if (moved.current) head.current?.focus(); }, [step, state === 'issued']);
  // keeps the 3D pass beside the form up to date
  useEffect(() => {
    onCard({ name: f.name.trim(), goal: f.plan, time: f.id, status: state === 'issued' ? 'Show at the front desk' : 'Not registered yet', step });
  }, [f.name, f.plan, f.id, step, state]);

  const set = (k) => (v) => {
    setF((old) => ({ ...old, [k]: v?.target ? (v.target.type === 'checkbox' ? v.target.checked : v.target.value) : v }));
    setErrors(({ [k]: _, ...rest }) => rest);
    if (state === 'failed') setState('idle');
  };
  const check = () => {
    const e = validate(step, f);
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(first)?.focus();
    return !first;
  };
  const goTo = (n) => { moved.current = true; setErrors({}); setStep(n); };
  // Runs from clicks and the Enter key, not from a form submit event: sandboxed previews block that event.
  const advance = async () => {
    if (state === 'sending' || !check()) return;
    if (step < 2) return goTo(step + 1);
    const done = { ...f, id: f.id || newId() };
    setF(done);
    setState('sending');
    try {
      if (route === 'server') await submitRegistration(endpoint, done);
      const blob = await drawSlip({
        gym: config.gym, address: config.address.join(', '), id: done.id, plan: done.plan, photo,
        name: done.name.trim(), phone: normalisePhone(done.phone), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
      });
      setSlip({ url: URL.createObjectURL(blob), file: `${done.id}.png` });
      moved.current = true;
      setState('issued');
    } catch (err) {
      console.warn(err);
      setState('failed');
    }
  };
  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoMsg('');
    try { setPhoto(await readPhoto(file)); }
    catch { setPhotoMsg('This photo could not be opened. Try a JPG or PNG.'); }
  };
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    advance();
  };
  const startOver = () => {
    if (slip) URL.revokeObjectURL(slip.url);
    setSlip(null); setPhoto(''); setPhotoMsg(''); setF(EMPTY); setState('idle'); goTo(0);
  };

  return (
    <section className="bay left long" id="register">
      <div className="inner">
        <form className="glass panel form" onSubmit={(e) => e.preventDefault()} onKeyDown={onKeyDown} noValidate>
          <h2>Register</h2>
          {state === 'issued' ? (<>
            <h3 ref={head} tabIndex={-1}>Your membership card is ready</h3>
            <p>{route === 'server' ? 'The gym has your registration. ' : ''}Download the card{wa ? ', send your details to the gym on WhatsApp,' : ''} and show the card at the front desk. Your membership starts when the gym confirms your payment.</p>
            <img className="slip" src={slip.url} alt={`Membership card for ${f.name.trim()}, ID number ${f.id}, membership: ${f.plan}`} />
            <div className="actions">
              <Button href={slip.url} download={slip.file}>Download my card</Button>
              {wa && <Button clear href={wa} target="_blank" rel="noreferrer">Send to the gym on WhatsApp</Button>}
              <Button clear onClick={startOver}>Register someone else</Button>
            </div>
            <p className="tip">If the download does not start, press and hold the card to save it.</p>
          </>) : (<>
            <ol className="steps" style={{ '--i': step }}>
              {STEPS.map((s, i) => (
                <li key={s} aria-current={i === step ? 'step' : undefined} data-done={i < step || undefined}>
                  <button type="button" disabled={i >= step || state === 'sending'} onClick={() => goTo(i)}>{s}</button>
                </li>
              ))}
            </ol>
            <h3 ref={head} tabIndex={-1} className="sr">{STEPS[step]}</h3>

            {step === 0 && (<>
              <Field id="name" label="Full name" value={f.name} onChange={set('name')} error={errors.name} autoComplete="name" maxLength={80} />
              <Field id="phone" label="Mobile number" type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" placeholder="01XXXXXXXXX" maxLength={20} />
              <div className="field">
                <span className="label">Photo for your card (optional)</span>
                <div className="photo">
                  {photo && <img src={photo} alt="Your chosen photo" />}
                  <label className="glass btn clear small">{photo ? 'Change photo' : 'Add a photo'}<input type="file" accept="image/*" onChange={pickPhoto} /></label>
                  {photo && <Button clear className="small" onClick={() => setPhoto('')}>Remove</Button>}
                </div>
                <small>Your photo stays on your device.</small>
                {photoMsg && <em role="alert">{photoMsg}</em>}
              </div>
              <Field id="email" label="Email (optional)" type="email" value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" maxLength={120} />
              <input className="trap" tabIndex={-1} aria-hidden="true" autoComplete="off" name="website" value={f.website} onChange={set('website')} />
            </>)}

            {step === 1 && (<>
              <Choice id="plan" label="How long do you want to join for?" hint="Ask the front desk for the fees." value={f.plan} set={set('plan')} error={errors.plan} />
              <Choice id="goal" label="What do you want to train for?" value={f.goal} set={set('goal')} error={errors.goal} />
              <Choice id="level" label="How much gym experience do you have?" value={f.level} set={set('level')} error={errors.level} />
              <Choice id="time" label="When would you like to come?" hint="The gym will confirm which times are available." value={f.time} set={set('time')} error={errors.time} />
              <Field id="note" label="Message to the coach (optional)" area rows={2} value={f.note} onChange={set('note')} maxLength={500} />
            </>)}

            {step === 2 && (<>
              <dl className="review">
                {Object.entries(LABELS).filter(([k]) => k !== 'id' && f[k].trim()).map(([k, l]) => (
                  <div key={k}><dt>{l}</dt><dd>{k === 'phone' ? normalisePhone(f.phone) : f[k]}</dd></div>
                ))}
              </dl>
              <div className="field">
                <label className="tick" htmlFor="consent">
                  <input id="consent" type="checkbox" checked={f.consent} onChange={set('consent')} aria-invalid={!!errors.consent} />
                  <span>These details are correct, and {config.gym} may use them to contact me about joining.</span>
                </label>
                {errors.consent && <em>{errors.consent}</em>}
              </div>
              {state === 'failed' && <p className="notice bad" role="alert"><strong>{route === 'server' ? 'We could not confirm that the gym received this.' : 'Your card could not be made.'}</strong> Your details are still here. Please try again.</p>}
            </>)}

            <div className="actions">
              {step < 2 && <Button onClick={advance}>Continue</Button>}
              {step === 2 && <Button onClick={advance} disabled={state === 'sending'}>{state === 'sending' ? 'Making your card' : state === 'failed' ? 'Try again' : 'Get my card'}</Button>}
              {step > 0 && <Button clear disabled={state === 'sending'} onClick={() => goTo(step - 1)}>Back</Button>}
              {step === 2 && state !== 'sending' && <Button clear onClick={startOver}>Clear and start again</Button>}
            </div>
          </>)}
        </form>
      </div>
    </section>
  );
}
