import { useCallback, useEffect, useRef, useState } from 'react';
import { config as saved } from './config.js';
import logo from './assets/photos/logo-original.png';
import { COACH_PHOTOS, KIT, PEOPLE, POSES, ROOM } from './lib/photos.js';
import { Button, Flat } from './components/Controls.jsx';
import Gallery from './components/Gallery.jsx';
import Register from './components/Register.jsx';
import Menu from './components/Menu.jsx';
import SetupBar from './components/SetupBar.jsx';

const PREVIEW = import.meta.env.DEV || import.meta.env.MODE === 'preview'; // owner tools; off in the shared and live builds
const LINKS = [['inside', 'The gym'], ['people', 'People'], ['coach', 'Coach'], ['visit', 'Visit']];
const IDS = ['hero', 'inside', 'poses', 'people', 'coach', 'register', 'visit'];

const go = (e) => {
  const el = document.querySelector(e.currentTarget.getAttribute('href'));
  if (!el) return;
  e.preventDefault();
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};

// The highlight on each glass control follows the pointer, and panels lean toward it.
function trackLight(e) {
  if (e.pointerType !== 'mouse') return;
  const root = document.documentElement.style;
  root.setProperty('--px', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
  root.setProperty('--py', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
  const el = e.target.closest?.('.glass');
  if (!el) return;
  const b = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - b.left}px`);
  el.style.setProperty('--my', `${e.clientY - b.top}px`);
}

export default function App() {
  const [config, setConfig] = useState(saved);
  const [kit, setKit] = useState(null);
  const [pick, setPick] = useState({ poses: 1, people: 1 });
  const host = useRef(null);
  const scene = useRef(null);
  const card = useRef(null);
  const { name, intro, photo } = config.coach;
  const coachPhoto = name ? COACH_PHOTOS[photo] : null; // never a photo without a confirmed name

  const choose = useCallback((key, i) => setPick((p) => ({ ...p, [key]: i })), []);
  const onCard = useCallback((c) => { card.current = c; scene.current?.setCard(c); }, []);

  useEffect(() => {
    let gone = false;
    addEventListener('pointermove', trackLight, { passive: true });
    import('./lib/scene.js').then(({ createScene }) => {
      if (gone) return;
      const sections = Object.fromEntries(IDS.map((id) => [id, document.getElementById(id)]));
      scene.current = createScene(host.current, { sections, onPick: choose });
      if (card.current) scene.current.setCard(card.current);
      document.documentElement.classList.add('ready');
    }).catch((err) => {
      console.warn(err);
      document.documentElement.classList.add('no3d'); // no WebGL: show the photos as pictures
    });
    return () => { gone = true; removeEventListener('pointermove', trackLight); scene.current?.destroy(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.select('poses', pick.poses); scene.current?.select('people', pick.people); }, [pick]);
  useEffect(() => { scene.current?.setKit(kit === null ? null : KIT[kit]); }, [kit]);
  useEffect(() => { scene.current?.setCoach(coachPhoto); }, [coachPhoto]);

  const place = config.address.join(', ');
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${config.gym}, ${place}, Bangladesh`)}`;
  const facts = [
    ['Opening hours', config.hours],
    ['Membership fees', config.fees],
    ['Phone', config.phone && <a href={`tel:${config.phone.replace(/[^\d+]/g, '')}`}>{config.phone}</a>],
  ].filter(([, v]) => v || PREVIEW);

  return (
    <>
      <div className="world" ref={host} aria-hidden="true" />
      <nav className="glass nav" aria-label="Main">
        <a className="brand" href="#hero" onClick={go}><img src={logo} alt="" width="40" height="40" /><span>{config.gym}</span></a>
        <div className="links">{LINKS.map(([id, l]) => <a key={id} href={`#${id}`} onClick={go}>{l}</a>)}</div>
        <Menu links={[...LINKS.slice(0, 3), ['register', 'Register'], LINKS[3]]} go={go} />
      </nav>

      <main>
        <section id="hero" className="bay left">
          <div className="inner">
            <div className="glass panel lean hero-copy">
              <h1>AS Fitness Gym</h1>
              <p>Come in and get strong. {place}.</p>
              <Flat photos={[{ src: logo }]} />
            </div>
          </div>
          {PREVIEW && <SetupBar config={config} setConfig={setConfig} />}
        </section>

        <section id="inside" className="bay right">
          <div className="inner">
            <div className="glass panel lean">
              <h2>Inside the gym</h2>
              <p>Choose a machine to walk up to it. Choose it again to step back.</p>
              <div className="chips">
                {KIT.map((k, i) => <button key={k.name} type="button" className="glass chip" aria-pressed={kit === i} onClick={() => setKit(kit === i ? null : i)}><span>{k.name}</span></button>)}
              </div>
              <p className="sr">{ROOM.alt}</p>
              <Flat photos={[ROOM]} />
            </div>
          </div>
        </section>

        <Gallery id="poses" side="left" title="Posing outdoors" text="Three photos from the gym’s own collection." photos={POSES} at={pick.poses} onChange={(i) => choose('poses', i)} />
        <Gallery id="people" side="right" title="From the front desk to the stage" text="Photos from inside the gym and the competition floor." photos={PEOPLE} at={pick.people} onChange={(i) => choose('people', i)} />

        <section id="coach" className="bay left">
          <div className="inner">
            <div className="glass panel lean">
              <h2>{name ? `Meet ${name}, your coach` : 'Meet the coach'}</h2>
              {!name && <p className="todo">The coach’s name and photo will be added once the gym confirms them.</p>}
              {intro ? <p>{intro}</p> : name && <p className="todo">Coach’s introduction still to add.</p>}
              <p>Say what you want to work on in the message box when you register. Mention any injury when you meet.</p>
              {coachPhoto && <Flat photos={[coachPhoto]} />}
            </div>
          </div>
        </section>

        <Register config={config} onCard={onCard} />

        <section id="visit" className="bay right">
          <div className="inner">
            <div className="glass panel lean">
              <h2>Visit the gym</h2>
              <address>{config.address.map((l) => <span key={l}>{l}</span>)}</address>
              {facts.length > 0 && <dl className="review">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={v ? '' : 'todo'}>{v || 'Still to add'}</dd></div>)}</dl>}
              <div className="actions">
                <Button className="small" href="#register" onClick={go}>Register</Button>
                <Button className="small" clear href="#inside" onClick={go}>Step inside</Button>
                <Button className="small" clear href={map} target="_blank" rel="noreferrer">Google Maps</Button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
