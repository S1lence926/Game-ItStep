import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { magClass, formatAlmaty, formatDepth } from '../lib/quake';

export default function MapView({ city, quakes }) {
  return (
    <div className="map-wrap">
      <MapContainer center={[city.lat, city.lon]} zoom={6} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {/* город поиска */}
        <CircleMarker
          center={[city.lat, city.lon]}
          radius={9}
          pathOptions={{ color: '#2563eb', fillColor: '#2563eb', fillOpacity: 0.9, weight: 2 }}
        >
          <Tooltip permanent direction="top">{city.name}</Tooltip>
        </CircleMarker>
        {/* эпицентры: размер — по магнитуде, цвет — по классу */}
        {quakes.map((q) => (
          <CircleMarker
            key={q.id}
            center={[q.lat, q.lon]}
            radius={3 + q.mag * 2}
            pathOptions={{ color: magClass(q.mag).color, fillColor: magClass(q.mag).color, fillOpacity: 0.55, weight: 1 }}
          >
            <Popup>
              <b>M {q.mag.toFixed(1)}</b> — {q.place}
              <br />
              {formatAlmaty(q.time)} · глубина {formatDepth(q.depthKm)}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
