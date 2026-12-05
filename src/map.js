// Leaflet helpers: result maps and the pin picker used when adding a business.
import L from 'leaflet';
import { CAT } from '../shared/categories.js';

import { cfg } from './config.js';
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
const escA = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Map tiles: admin panel setting first, then the build's TILE_URL, then OpenStreetMap.
function tiles() {
  const m = cfg.settings.map || {};
  if (m.tileUrl) return { url: m.tileUrl, attr: m.attribution ? escA(m.attribution) : OSM_ATTR };
  if (window.NB_TILE_URL) return { url: window.NB_TILE_URL, attr: window.NB_TILE_ATTR || OSM_ATTR };
  return { url: OSM, attr: OSM_ATTR };
}

export function makeMap(el, { lat, lng, zoom = 14, interactive = true } = {}) {
  const map = L.map(el, { fadeAnimation: false, markerZoomAnimation: false, zoomControl: interactive, attributionControl: true, dragging: interactive, scrollWheelZoom: interactive, doubleClickZoom: interactive, touchZoom: interactive, keyboard: interactive, tap: interactive });
  const t = tiles(); L.tileLayer(t.url, { maxZoom: 19, attribution: t.attr, crossOrigin: true }).addTo(map);
  map.setView([lat, lng], zoom);
  map.attributionControl.setPrefix(false);
  setTimeout(() => { if (!map._nbGone) map.invalidateSize(); }, 50);
  return map;
}

export function pinIcon(cat, { active = false, own = false } = {}) {
  const c = CAT[cat];
  return L.divIcon({ className: '', iconSize: [38, 46], iconAnchor: [19, 44], popupAnchor: [0, -40], html: `<div class="mpin${active ? ' active' : ''}${own ? ' own' : ''}"><span>${c ? c.icon : '📍'}</span></div>` });
}
export function meIcon() { return L.divIcon({ className: '', iconSize: [22, 22], iconAnchor: [11, 11], html: '<div class="mme"></div>' }); }

export function resultsMap(el, center, items, onPick) {
  const map = makeMap(el, { lat: center.lat, lng: center.lng, zoom: 14 });
  L.marker([center.lat, center.lng], { icon: meIcon(), interactive: false, keyboard: false }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  const markers = new Map();
  function setItems(list) {
    layer.clearLayers(); markers.clear();
    const pts = [[center.lat, center.lng]];
    for (const it of list) {
      const m = L.marker([it.lat, it.lng], { icon: pinIcon(it.category, { own: it.source === 'nearby' }), title: it.name, riseOnHover: true }).addTo(layer);
      m.on('click', () => onPick(it));
      markers.set(it.id, m); pts.push([it.lat, it.lng]);
    }
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 16 });
  }
  setItems(items);
  return { map, setItems, focus: (it) => { map.setView([it.lat, it.lng], Math.max(map.getZoom(), 16)); } };
}

/** Pin picker: the pin stays in the middle and the map moves under it (precise on phones). */
export function pinPicker(el, { lat, lng, zoom = 17, radiusKm = 0, onMove }) {
  const map = makeMap(el, { lat, lng, zoom });
  let circle = null;
  const setRadius = (km) => {
    if (circle) { circle.remove(); circle = null; }
    if (km > 0) { circle = L.circle(map.getCenter(), { radius: km * 1000, color: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#0b8f6c', weight: 1.5, fillOpacity: 0.08 }).addTo(map); }
  };
  setRadius(radiusKm);
  map.on('move', () => { if (circle) circle.setLatLng(map.getCenter()); });
  map.on('moveend', () => { const c = map.getCenter(); onMove && onMove({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }); });
  return { map, setRadius, moveTo: (p, z) => map.setView([p.lat, p.lng], z || Math.max(map.getZoom(), 17)), center: () => { const c = map.getCenter(); return { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }; } };
}

export function miniMap(el, it) {
  const map = makeMap(el, { lat: it.lat, lng: it.lng, zoom: 16, interactive: false });
  L.marker([it.lat, it.lng], { icon: pinIcon(it.category, { own: it.source === 'nearby' }) }).addTo(map);
  if (it.kind === 'worker' && it.service_km) L.circle([it.lat, it.lng], { radius: it.service_km * 1000, color: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#0b8f6c', weight: 1, fillOpacity: 0.06 }).addTo(map);
  return map;
}

/** Removes a map safely even if it is still animating (prevents errors when leaving a page mid-zoom). */
export function dispose(map) {
  if (!map || map._nbGone) return; map._nbGone = true;
  try { map.off(); map.stop(); } catch (e) { /* ignore */ }
  // a zoom animation still running would fire on a removed map: let it finish first
  setTimeout(() => { try { map.remove(); } catch (e) { /* already gone */ } }, map._animatingZoom ? 450 : 0);
}
