import { magClass, formatAlmaty, formatDepth, formatDistance } from '../lib/quake';

export default function QuakeList({ quakes }) {
  return (
    <ul className="quake-list">
      {quakes.map((q) => {
        const cls = magClass(q.mag);
        return (
          <li className="quake-card" key={q.id}>
            <span className="mag-badge" style={{ backgroundColor: cls.color }}>
              {q.mag.toFixed(1)}
            </span>
            <div className="quake-info">
              <div className="quake-place">{q.place}</div>
              <div className="quake-meta">
                {formatAlmaty(q.time)} · глубина {formatDepth(q.depthKm)} ·{' '}
                <b>{formatDistance(q.distKm)}</b> от города · класс <i>{cls.label}</i>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
