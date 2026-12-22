import { Flat, Segments } from './Controls.jsx';

export default function Gallery({ id, title, text, photos, at, onChange, side }) {
  return (
    <section id={id} className={`bay ${side}`}>
      <div className="inner">
        <div className="glass panel lean">
          <h2>{title}</h2>
          <p>{text}</p>
          <Segments label={`${title}: choose a photo`} items={photos.map((p) => p.name)} at={at} onChange={onChange} />
          <p className="sr" role="status">{photos[at].alt}</p>
          <Flat photos={[photos[at]]} />
        </div>
      </div>
    </section>
  );
}
