// Столбики числа событий по годам — чистый CSS, без библиотек.
export default function YearChart({ quakes }) {
  if (quakes.length === 0) return null;
  const byYear = {};
  for (const q of quakes) {
    const y = new Date(q.time).getUTCFullYear();
    byYear[y] = (byYear[y] ?? 0) + 1;
  }
  const years = Object.keys(byYear).sort();
  const max = Math.max(...Object.values(byYear));
  return (
    <div className="chart">
      <h3>События по годам</h3>
      <div className="chart-bars">
        {years.map((y) => (
          <div className="chart-col" key={y}>
            <div className="chart-count">{byYear[y]}</div>
            <div
              className="chart-bar"
              style={{ height: `${Math.max(6, (byYear[y] / max) * 100)}%` }}
            />
            <div className="chart-year">{y}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
