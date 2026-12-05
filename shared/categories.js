// Categories shared by the web app and the server.
// osm: OpenStreetMap tags used to show existing public places nearby (key=value or key=*).
// mobile: true for services that come to you (workers), so their service area matters more than a shop front.
export const GROUPS = [
  { id: 'home', name: 'Home services', icon: '🛠️' },
  { id: 'food', name: 'Food & stay', icon: '🍽️' },
  { id: 'auto', name: 'Car & bike', icon: '🚗' },
  { id: 'health', name: 'Health', icon: '🩺' },
  { id: 'shop', name: 'Shopping', icon: '🛍️' },
  { id: 'beauty', name: 'Beauty & care', icon: '💇' },
  { id: 'edu', name: 'Education', icon: '🎓' },
  { id: 'services', name: 'Services', icon: '🏦' },
  { id: 'places', name: 'Places', icon: '📍' },
];

export const CATEGORIES = [
  // home services (mostly workers who come to you)
  { id: 'electrician', name: 'Electrician', icon: '⚡', group: 'home', mobile: true, osm: ['craft=electrician', 'shop=electrical'] },
  { id: 'plumber', name: 'Plumber', icon: '🚰', group: 'home', mobile: true, osm: ['craft=plumber'] },
  { id: 'ac-repair', name: 'AC & fridge repair', icon: '❄️', group: 'home', mobile: true, osm: ['craft=hvac', 'craft=refrigeration'] },
  { id: 'carpenter', name: 'Carpenter', icon: '🪚', group: 'home', mobile: true, osm: ['craft=carpenter'] },
  { id: 'painter', name: 'Painter', icon: '🎨', group: 'home', mobile: true, osm: ['craft=painter'] },
  { id: 'mason', name: 'Mason & builder', icon: '🧱', group: 'home', mobile: true, osm: ['craft=builder', 'craft=stonemason'] },
  { id: 'welder', name: 'Welder', icon: '🔥', group: 'home', mobile: true, osm: ['craft=metal_construction'] },
  { id: 'cleaner', name: 'Cleaning & maid', icon: '🧹', group: 'home', mobile: true, osm: ['craft=cleaning'] },
  { id: 'pest', name: 'Pest control', icon: '🐜', group: 'home', mobile: true, osm: ['shop=pest_control'] },
  { id: 'solar', name: 'Solar & CCTV', icon: '☀️', group: 'home', mobile: true, osm: ['craft=photovoltaic', 'shop=security'] },
  { id: 'appliance', name: 'Appliance repair', icon: '🔌', group: 'home', mobile: true, osm: ['craft=electronics_repair', 'shop=appliance'] },
  { id: 'mobile-repair', name: 'Mobile repair', icon: '📱', group: 'home', osm: ['shop=mobile_phone', 'craft=electronics_repair'] },
  { id: 'movers', name: 'Movers & shifting', icon: '🚚', group: 'home', mobile: true, osm: ['shop=moving'] },
  // food & stay
  { id: 'restaurant', name: 'Restaurant', icon: '🍛', group: 'food', osm: ['amenity=restaurant'] },
  { id: 'fast-food', name: 'Fast food', icon: '🍔', group: 'food', osm: ['amenity=fast_food'] },
  { id: 'cafe', name: 'Café & tea', icon: '☕', group: 'food', osm: ['amenity=cafe'] },
  { id: 'bakery', name: 'Bakery & sweets', icon: '🥐', group: 'food', osm: ['shop=bakery', 'shop=confectionery', 'shop=pastry'] },
  { id: 'hotel', name: 'Hotel', icon: '🏨', group: 'food', osm: ['tourism=hotel', 'tourism=motel'] },
  { id: 'guest-house', name: 'Guest house', icon: '🏡', group: 'food', osm: ['tourism=guest_house', 'tourism=hostel'] },
  { id: 'catering', name: 'Catering & events', icon: '🎉', group: 'food', mobile: true, osm: ['craft=caterer', 'amenity=events_venue'] },
  // car & bike
  { id: 'car-wash', name: 'Car wash', icon: '🧽', group: 'auto', osm: ['amenity=car_wash'] },
  { id: 'mechanic', name: 'Mechanic', icon: '🔧', group: 'auto', osm: ['shop=car_repair'] },
  { id: 'tyres', name: 'Tyre shop', icon: '🛞', group: 'auto', osm: ['shop=tyres'] },
  { id: 'fuel', name: 'Petrol pump', icon: '⛽', group: 'auto', osm: ['amenity=fuel'] },
  { id: 'car-rental', name: 'Car rental', icon: '🚙', group: 'auto', osm: ['amenity=car_rental'] },
  { id: 'bike-repair', name: 'Bike repair', icon: '🏍️', group: 'auto', osm: ['shop=motorcycle_repair', 'shop=motorcycle', 'shop=bicycle'] },
  { id: 'auto-parts', name: 'Auto parts', icon: '⚙️', group: 'auto', osm: ['shop=car_parts'] },
  // health
  { id: 'hospital', name: 'Hospital', icon: '🏥', group: 'health', osm: ['amenity=hospital'] },
  { id: 'clinic', name: 'Clinic & doctor', icon: '👩‍⚕️', group: 'health', osm: ['amenity=clinic', 'amenity=doctors'] },
  { id: 'pharmacy', name: 'Pharmacy', icon: '💊', group: 'health', osm: ['amenity=pharmacy', 'shop=chemist'] },
  { id: 'dentist', name: 'Dentist', icon: '🦷', group: 'health', osm: ['amenity=dentist'] },
  { id: 'lab', name: 'Lab & tests', icon: '🧪', group: 'health', osm: ['healthcare=laboratory'] },
  { id: 'vet', name: 'Veterinary', icon: '🐾', group: 'health', osm: ['amenity=veterinary'] },
  // shopping
  { id: 'grocery', name: 'Grocery', icon: '🛒', group: 'shop', osm: ['shop=supermarket', 'shop=convenience', 'shop=greengrocer'] },
  { id: 'clothes', name: 'Clothes', icon: '👗', group: 'shop', osm: ['shop=clothes', 'shop=fabric', 'shop=shoes'] },
  { id: 'electronics', name: 'Electronics', icon: '💻', group: 'shop', osm: ['shop=electronics', 'shop=computer'] },
  { id: 'hardware', name: 'Hardware & paint', icon: '🔩', group: 'shop', osm: ['shop=hardware', 'shop=doityourself', 'shop=paint'] },
  { id: 'furniture', name: 'Furniture', icon: '🛋️', group: 'shop', osm: ['shop=furniture'] },
  { id: 'butcher', name: 'Meat & chicken', icon: '🥩', group: 'shop', osm: ['shop=butcher'] },
  { id: 'books', name: 'Books & stationery', icon: '📚', group: 'shop', osm: ['shop=books', 'shop=stationery'] },
  // beauty & care
  { id: 'barber', name: 'Barber & salon', icon: '💈', group: 'beauty', osm: ['shop=hairdresser'] },
  { id: 'beauty', name: 'Beauty parlour', icon: '💅', group: 'beauty', osm: ['shop=beauty'] },
  { id: 'tailor', name: 'Tailor', icon: '🧵', group: 'beauty', osm: ['craft=tailor', 'shop=tailor'] },
  { id: 'laundry', name: 'Laundry & dry clean', icon: '👕', group: 'beauty', osm: ['shop=laundry', 'shop=dry_cleaning'] },
  { id: 'gym', name: 'Gym & fitness', icon: '🏋️', group: 'beauty', osm: ['leisure=fitness_centre'] },
  // education
  { id: 'school', name: 'School', icon: '🏫', group: 'edu', osm: ['amenity=school'] },
  { id: 'tuition', name: 'Tuition & academy', icon: '✏️', group: 'edu', mobile: true, osm: ['amenity=prep_school', 'office=educational_institution'] },
  { id: 'college', name: 'College & university', icon: '🎓', group: 'edu', osm: ['amenity=college', 'amenity=university'] },
  { id: 'driving', name: 'Driving school', icon: '🚦', group: 'edu', osm: ['amenity=driving_school'] },
  // services
  { id: 'bank', name: 'Bank & ATM', icon: '🏦', group: 'services', osm: ['amenity=bank', 'amenity=atm'] },
  { id: 'courier', name: 'Courier & post', icon: '📦', group: 'services', osm: ['amenity=post_office', 'shop=courier'] },
  { id: 'printing', name: 'Printing & copy', icon: '🖨️', group: 'services', osm: ['shop=copyshop', 'craft=printer'] },
  { id: 'property', name: 'Property dealer', icon: '🏠', group: 'services', osm: ['office=estate_agent'] },
  { id: 'lawyer', name: 'Lawyer', icon: '⚖️', group: 'services', osm: ['office=lawyer'] },
  { id: 'travel', name: 'Travel agent', icon: '✈️', group: 'services', osm: ['shop=travel_agency'] },
  { id: 'photographer', name: 'Photographer', icon: '📷', group: 'services', mobile: true, osm: ['craft=photographer', 'shop=photo'] },
  // places
  { id: 'mosque', name: 'Mosque', icon: '🕌', group: 'places', osm: ['amenity=place_of_worship'] },
  { id: 'park', name: 'Park', icon: '🌳', group: 'places', osm: ['leisure=park'] },
  { id: 'police', name: 'Police station', icon: '🚓', group: 'places', osm: ['amenity=police'] },
  { id: 'parking', name: 'Parking', icon: '🅿️', group: 'places', osm: ['amenity=parking'] },
];

export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const POPULAR = ['electrician', 'plumber', 'restaurant', 'hotel', 'car-wash', 'mechanic', 'pharmacy', 'clinic', 'grocery', 'barber', 'ac-repair', 'tuition'];

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/** Distance in km between two points. */
export function distanceKm(a, b) {
  const R = 6371; const toR = (d) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat); const dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * hours: { always: true } or { mon: [['09:00','18:00']], ... } (empty array = closed).
 * Returns { open: bool|null, label } for a Date in the business's local time (Pakistan by default, UTC+5).
 */
export function openStatus(hours, now = new Date(), tzOffsetMin = 300) {
  if (!hours) return { open: null, label: 'Hours not listed' };
  if (hours.always) return { open: true, label: 'Open 24 hours' };
  const local = new Date(now.getTime() + (tzOffsetMin + now.getTimezoneOffset()) * 60000);
  const day = DAYS[(local.getDay() + 6) % 7];
  const mins = local.getHours() * 60 + local.getMinutes();
  const toM = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const today = hours[day] || [];
  for (const [o, c] of today) {
    const om = toM(o); let cm = toM(c); if (cm <= om) cm += 1440;
    if (mins >= om && mins < cm) return { open: true, label: `Open · closes ${fmt12(c)}` };
  }
  // overnight hours from yesterday
  const yday = hours[DAYS[(DAYS.indexOf(day) + 6) % 7]] || [];
  for (const [o, c] of yday) { const om = toM(o); const cm = toM(c); if (cm <= om && mins < cm) return { open: true, label: `Open · closes ${fmt12(c)}` }; }
  const next = today.map(([o]) => toM(o)).filter((m) => m > mins).sort((a, b) => a - b)[0];
  if (next !== undefined) return { open: false, label: `Closed · opens ${fmt12(`${Math.floor(next / 60)}:${String(next % 60).padStart(2, '0')}`)}` };
  return { open: false, label: today.length ? 'Closed for today' : 'Closed today' };
}
export function fmt12(t) { const [h, m] = String(t).split(':').map(Number); const ap = h >= 12 && h < 24 ? 'pm' : 'am'; const hh = h % 12 || 12; return `${hh}${m ? ':' + String(m).padStart(2, '0') : ''} ${ap}`; }

const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'nigg', 'fag', 'rape', 'porn', 'whore', 'slut', 'bastard', 'asshole', 'chutiya', 'madarchod', 'behenchod', 'bhenchod', 'gandu', 'randi', 'harami'];
export function hasBadWords(t) { const s = String(t || '').toLowerCase(); return BAD.some((w) => new RegExp('(?<![a-z])' + w).test(s)); }

/** Pakistani and international phone numbers → +923001234567 style, or null. */
export function normalizePhone(raw) {
  if (!raw) return null;
  let d = String(raw).replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (/^03\d{9}$/.test(d)) d = '+92' + d.slice(1);
  if (/^3\d{9}$/.test(d)) d = '+92' + d;
  if (/^0\d{9,10}$/.test(d)) d = '+92' + d.slice(1); // landline with area code
  if (!/^\+\d{9,15}$/.test(d)) return null;
  return d;
}
