// Shared glass controls, so every button and option on the site has the same finish.
export function Button({ clear, className = '', href, ...props }) {
  const c = `glass btn ${clear ? 'clear' : 'main'} ${className}`;
  return href ? <a className={c} href={href} {...props} /> : <button type="button" className={c} {...props} />;
}

export function Segments({ label, items, at, onChange }) {
  return (
    <div className="glass segments" role="group" aria-label={label} style={{ '--n': items.length, '--i': at }}>
      {items.map((t, i) => <button key={t} type="button" aria-pressed={i === at} onClick={() => onChange(i)}>{t}</button>)}
    </div>
  );
}

// Shown only when the browser cannot draw the 3D room.
export const Flat = ({ photos }) => <div className="flat">{photos.map((p) => <img key={p.src} src={p.src} alt="" loading="lazy" />)}</div>;
