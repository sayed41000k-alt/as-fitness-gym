import { useEffect, useRef, useState } from 'react';

// Phone menu. On wider screens the links sit in the bar instead.
export default function Menu({ links, go }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false); };
    addEventListener('pointerdown', away); addEventListener('keydown', away);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away); };
  }, [open]);
  return (
    <div className="menu" ref={box}>
      <button type="button" className="glass menu-btn" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}><i /><i /></button>
      {open && <div className="glass menu-list">{links.map(([id, l]) => <a key={id} href={`#${id}`} onClick={(e) => { setOpen(false); go(e); }}>{l}</a>)}</div>}
    </div>
  );
}
