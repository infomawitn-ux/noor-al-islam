import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CATEGORIES } from '../lib/places.js';
import { radarTileUrl } from '../lib/weathermap.js';
import { formatTemp } from '../lib/settings.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const yesterdayUtc = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);

// deps: { location:{lat,lon}, fetchPlaces, fetchRadar, fetchPointWeather }
export function mountMap(root, deps) {
  const { location: loc } = deps;
  root.innerHTML = `
    <div class="card">
      <label>عرض الأماكن على الخريطة
        <select id="map-cat"><option value="">— بدون —</option>${CATEGORIES.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <small>اضغط على أي نقطة في الخريطة لمعرفة الحرارة والرياح والموج هناك.</small>
    </div>
    <div id="map" class="map"></div>
    <div class="status" id="map-status" role="status"></div>`;

  const map = L.map(root.querySelector('#map'), { center: [loc.lat, loc.lon], zoom: 11, worldCopyJump: true });
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
  const sat = L.tileLayer(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${yesterdayUtc()}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`, { maxNativeZoom: 9, maxZoom: 12, attribution: 'NASA GIBS' });
  const sea = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenSeaMap' });
  osm.addTo(map);
  const radar = L.layerGroup();
  const control = L.control.layers({ 'خريطة': osm, 'أقمار صناعية (NASA)': sat }, { 'رادار الأمطار': radar, 'خريطة بحرية': sea }, { collapsed: true }).addTo(map);

  const setStatus = (m) => { root.querySelector('#map-status').textContent = m || ''; };

  radar.on('add', async () => {
    if (radar.getLayers().length) return;
    try {
      const f = await deps.fetchRadar();
      radar.addLayer(L.tileLayer(radarTileUrl(f.host, f.path), { opacity: 0.6, maxNativeZoom: 7, maxZoom: 12, attribution: 'RainViewer' }));
    } catch { setStatus('الرادار غير متاح الآن.'); }
  });

  L.circleMarker([loc.lat, loc.lon], { radius: 8, color: '#e8c872', fillOpacity: 0.9 }).addTo(map).bindPopup('موقعك');

  const markers = L.layerGroup().addTo(map);
  root.querySelector('#map-cat').addEventListener('change', async (e) => {
    markers.clearLayers(); setStatus('');
    if (!e.target.value) return;
    const c = map.getCenter();
    setStatus('جارٍ البحث…');
    try {
      const list = await deps.fetchPlaces(e.target.value, c.lat, c.lng, 4000);
      list.slice(0, 60).forEach((p) => L.circleMarker([p.lat, p.lon], { radius: 6, color: '#ffffff', fillColor: '#14543f', fillOpacity: 1 }).addTo(markers).bindPopup(esc(p.name)));
      setStatus(list.length ? `${list.length} نتيجة` : 'لا نتائج في هذه المنطقة.');
    } catch (err) { setStatus(err.message); }
  });

  map.on('click', async (e) => {
    const popup = L.popup().setLatLng(e.latlng).setContent('جارٍ التحميل…').openOn(map);
    try {
      const w = await deps.fetchPointWeather(e.latlng.lat, e.latlng.lng);
      popup.setContent(`<b>${formatTemp(w.tempC)}</b> · ${esc(w.textAr)}<br>الرياح: ${w.windKmh} كم/س${w.waveM != null ? `<br>ارتفاع الموج: ${w.waveM} م` : ''}`);
    } catch { popup.setContent('الطقس غير متاح هنا.'); }
  });

  return { invalidate: () => map.invalidateSize() };
}
