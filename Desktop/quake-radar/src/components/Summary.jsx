import { formatDistance } from '../lib/quake';

export default function Summary({ quakes }) {
  if (quakes.length === 0) return null;
  const strongest = quakes.reduce((a, b) => (b.mag > a.mag ? b : a));
  const nearest = quakes.reduce((a, b) => (b.distKm < a.distKm ? b : a));
  return (
    <div className="summary">
      <div className="summary-card">
        <span className="summary-num">{quakes.length}</span>
        <span className="summary-label">событий найдено</span>
      </div>
      <div className="summary-card">
        <span className="summary-num">M {strongest.mag.toFixed(1)}</span>
        <span className="summary-label">самое сильное · {formatDistance(strongest.distKm)}</span>
      </div>
      <div className="summary-card">
        <span className="summary-num">M {nearest.mag.toFixed(1)}</span>
        <span className="summary-label">ближайшее · {formatDistance(nearest.distKm)}</span>
      </div>
    </div>
  );
}
