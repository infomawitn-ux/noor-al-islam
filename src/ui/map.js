import { t } from '../lib/i18n.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CATEGORIES } from '../lib/places.js';
import { radarTileUrl } from '../lib/weathermap.js';
import { formatTemp, getSettings } from '../lib/settings.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const yesterdayUtc = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);

// deps: { location:{lat,lon}, fetchPlaces, fetchRadar, fetchPointWeather }
export function mountMap(root, deps) {
  const { location: loc } = deps;
  const st = getSettings();
  root.innerHTML = `
    <div class="card">
      <label>${t('عرض الأماكن على الخريطة')}
        <select id="map-cat"><option value="">${t('— بدون —')}</option>${CATEGORIES.map((c) => `<option value="${c.id}">${esc(t(c.name))}</option>`).join('')}</select></label>
      <small>${t('اضغط على أي نقطة في الخريطة لمعرفة الحرارة والرياح والموج هناك.')}</small>
      <button data-act="map-settings">⚙ ${t('إعدادات الخريطة')}</button>
    </div>
    <div id="map" class="map"></div>
    <div class="status" id="map-status" role="status"></div>`;

  const map = L.map(root.querySelector('#map'), { center: [loc.lat, loc.lon], zoom: st.mapZoom, worldCopyJump: true });
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
  const sat = L.tileLayer(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${yesterdayUtc()}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`, { maxNativeZoom: 9, maxZoom: 12, attribution: 'NASA GIBS' });
  const sea = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenSeaMap' });
  (st.mapBase === 'sat' ? sat : osm).addTo(map);
  if (st.mapSea) sea.addTo(map);
  const radar = L.layerGroup();
  const control = L.control.layers({ [t('خريطة')]: osm, [t('أقمار صناعية (NASA)')]: sat }, { [t('رادار الأمطار')]: radar, [t('خريطة بحرية')]: sea }, { collapsed: true }).addTo(map);

  const setStatus = (m) => { root.querySelector('#map-status').textContent = m || ''; };

  radar.on('add', async () => {
    if (radar.getLayers().length) return;
    try {
      const f = await deps.fetchRadar();
      radar.addLayer(L.tileLayer(radarTileUrl(f.host, f.path), { opacity: 0.6, maxNativeZoom: 7, maxZoom: 12, attribution: 'RainViewer' }));
    } catch { setStatus(t('الرادار غير متاح الآن.')); }
  });

  L.circleMarker([loc.lat, loc.lon], { radius: 8, color: '#e8c872', fillOpacity: 0.9 }).addTo(map).bindPopup(t('موقعك'));

  const markers = L.layerGroup().addTo(map);
  if (st.mapRadar) radar.addTo(map);
  root.querySelector('#map-cat').addEventListener('change', async (e) => {
    markers.clearLayers(); setStatus('');
    if (!e.target.value) return;
    const c = map.getCenter();
    setStatus(t('جارٍ البحث…'));
    try {
      const list = await deps.fetchPlaces(e.target.value, c.lat, c.lng, st.mapRadius);
      list.slice(0, st.mapMaxPlaces).forEach((p) => L.circleMarker([p.lat, p.lon], { radius: 6, color: '#ffffff', fillColor: '#14543f', fillOpacity: 1 }).addTo(markers).bindPopup(esc(p.name)));
      setStatus(list.length ? t('{n} نتيجة', { n: list.length }) : t('لا نتائج في هذه المنطقة.'));
    } catch (err) { setStatus(err.message); }
  });

  map.on('click', async (e) => {
    if (!st.mapClickWeather) return;
    const popup = L.popup().setLatLng(e.latlng).setContent(t('جارٍ التحميل…')).openOn(map);
    try {
      const w = await deps.fetchPointWeather(e.latlng.lat, e.latlng.lng);
      popup.setContent(`<b>${formatTemp(w.tempC)}</b> · ${esc(t(w.textAr))}<br>${t('الرياح')}: ${w.windKmh} ${t('كم/س')}${w.waveM != null ? `<br>${t('ارتفاع الموج')}: ${w.waveM} ${t('م')}` : ''}`);
    } catch { popup.setContent(t('الطقس غير متاح هنا.')); }
  });

  if (st.mapCat) {
    const sel = root.querySelector('#map-cat');
    sel.value = st.mapCat;
    sel.dispatchEvent(new Event('change'));
  }

  return { invalidate: () => map.invalidateSize() };
}
