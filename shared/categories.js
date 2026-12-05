// Categories shared by the web app and the server. Names here are international English;
// shared/countries.js renames some of them for a country (e.g. "Gas station" in the US, "Petrol pump" in Pakistan).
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
  { id: 'mason', name: 'Builder & mason', icon: '🧱', group: 'home', mobile: true, osm: ['craft=builder', 'craft=stonemason'] },
  { id: 'welder', name: 'Welder', icon: '🔥', group: 'home', mobile: true, osm: ['craft=metal_construction'] },
  { id: 'cleaner', name: 'Cleaning service', icon: '🧹', group: 'home', mobile: true, osm: ['craft=cleaning'] },
  { id: 'pest', name: 'Pest control', icon: '🐜', group: 'home', mobile: true, osm: ['shop=pest_control'] },
  { id: 'solar', name: 'Solar & CCTV', icon: '☀️', group: 'home', mobile: true, osm: ['craft=photovoltaic', 'shop=security'] },
  { id: 'appliance', name: 'Appliance repair', icon: '🔌', group: 'home', mobile: true, osm: ['craft=electronics_repair', 'shop=appliance'] },
  { id: 'mobile-repair', name: 'Phone repair', icon: '📱', group: 'home', osm: ['shop=mobile_phone', 'craft=electronics_repair'] },
  { id: 'movers', name: 'Movers', icon: '🚚', group: 'home', mobile: true, osm: ['shop=moving'] },
  // food & stay
  { id: 'restaurant', name: 'Restaurant', icon: '🍽️', group: 'food', osm: ['amenity=restaurant'] },
  { id: 'fast-food', name: 'Fast food', icon: '🍔', group: 'food', osm: ['amenity=fast_food'] },
  { id: 'cafe', name: 'Café', icon: '☕', group: 'food', osm: ['amenity=cafe'] },
  { id: 'bakery', name: 'Bakery & sweets', icon: '🥐', group: 'food', osm: ['shop=bakery', 'shop=confectionery', 'shop=pastry'] },
  { id: 'hotel', name: 'Hotel', icon: '🏨', group: 'food', osm: ['tourism=hotel', 'tourism=motel'] },
  { id: 'guest-house', name: 'Guest house', icon: '🏡', group: 'food', osm: ['tourism=guest_house', 'tourism=hostel'] },
  { id: 'catering', name: 'Catering & events', icon: '🎉', group: 'food', mobile: true, osm: ['craft=caterer', 'amenity=events_venue'] },
  // car & bike
  { id: 'car-wash', name: 'Car wash', icon: '🧽', group: 'auto', osm: ['amenity=car_wash'] },
  { id: 'mechanic', name: 'Mechanic', icon: '🔧', group: 'auto', osm: ['shop=car_repair'] },
  { id: 'tyres', name: 'Tyre shop', icon: '🛞', group: 'auto', osm: ['shop=tyres'] },
  { id: 'fuel', name: 'Fuel station', icon: '⛽', group: 'auto', osm: ['amenity=fuel'] },
  { id: 'car-rental', name: 'Car rental', icon: '🚙', group: 'auto', osm: ['amenity=car_rental'] },
  { id: 'bike-repair', name: 'Bike & motorbike repair', icon: '🏍️', group: 'auto', osm: ['shop=motorcycle_repair', 'shop=motorcycle', 'shop=bicycle'] },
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
  { id: 'butcher', name: 'Butcher', icon: '🥩', group: 'shop', osm: ['shop=butcher'] },
  { id: 'books', name: 'Books & stationery', icon: '📚', group: 'shop', osm: ['shop=books', 'shop=stationery'] },
  // beauty & care
  { id: 'barber', name: 'Barber & salon', icon: '💈', group: 'beauty', osm: ['shop=hairdresser'] },
  { id: 'beauty', name: 'Beauty salon', icon: '💅', group: 'beauty', osm: ['shop=beauty'] },
  { id: 'tailor', name: 'Tailor', icon: '🧵', group: 'beauty', osm: ['craft=tailor', 'shop=tailor'] },
  { id: 'laundry', name: 'Laundry & dry clean', icon: '👕', group: 'beauty', osm: ['shop=laundry', 'shop=dry_cleaning'] },
  { id: 'gym', name: 'Gym & fitness', icon: '🏋️', group: 'beauty', osm: ['leisure=fitness_centre'] },
  // education
  { id: 'school', name: 'School', icon: '🏫', group: 'edu', osm: ['amenity=school'] },
  { id: 'tuition', name: 'Tutoring & academy', icon: '✏️', group: 'edu', mobile: true, osm: ['amenity=prep_school', 'office=educational_institution'] },
  { id: 'college', name: 'College & university', icon: '🎓', group: 'edu', osm: ['amenity=college', 'amenity=university'] },
  { id: 'driving', name: 'Driving school', icon: '🚦', group: 'edu', osm: ['amenity=driving_school'] },
  // services
  { id: 'bank', name: 'Bank & ATM', icon: '🏦', group: 'services', osm: ['amenity=bank', 'amenity=atm'] },
  { id: 'courier', name: 'Courier & post', icon: '📦', group: 'services', osm: ['amenity=post_office', 'shop=courier'] },
  { id: 'printing', name: 'Printing & copy', icon: '🖨️', group: 'services', osm: ['shop=copyshop', 'craft=printer'] },
  { id: 'property', name: 'Real estate agent', icon: '🏠', group: 'services', osm: ['office=estate_agent'] },
  { id: 'lawyer', name: 'Lawyer', icon: '⚖️', group: 'services', osm: ['office=lawyer'] },
  { id: 'travel', name: 'Travel agent', icon: '✈️', group: 'services', osm: ['shop=travel_agency'] },
  { id: 'photographer', name: 'Photographer', icon: '📷', group: 'services', mobile: true, osm: ['craft=photographer', 'shop=photo'] },
  // places
  { id: 'worship', name: 'Place of worship', icon: '🛐', group: 'places', osm: ['amenity=place_of_worship'] },
  { id: 'park', name: 'Park', icon: '🌳', group: 'places', osm: ['leisure=park'] },
  { id: 'police', name: 'Police station', icon: '🚓', group: 'places', osm: ['amenity=police'] },
  { id: 'parking', name: 'Parking', icon: '🅿️', group: 'places', osm: ['amenity=parking'] },
];

export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// Everyday and foreign-language words people type, so search works in many countries.
// (English, Urdu/Hindi in Latin and native script, Arabic, Spanish, French, Portuguese, German, Turkish, Indonesian/Malay, Swahili.)
export const SYN = {
  electrician: ['electric', 'wiring', 'ups', 'inverter', 'light', 'fan', 'bijli', 'بجلی', 'बिजली', 'كهربائي', 'electricista', 'électricien', 'eletricista', 'elektriker', 'elektrikçi', 'tukang listrik', 'fundi umeme'],
  plumber: ['pipe', 'water', 'tap', 'leak', 'sanitary', 'drain', 'nalka', 'نلکا', 'سباك', 'fontanero', 'plomero', 'plombier', 'encanador', 'klempner', 'tesisatçı', 'tukang ledeng', 'fundi bomba'],
  'ac-repair': ['ac', 'air condition', 'fridge', 'cooling', 'freezer', 'hvac', 'heating', 'boiler', 'تكييف', 'aire acondicionado', 'climatisation', 'ar condicionado', 'klima'],
  carpenter: ['wood', 'door', 'furniture repair', 'joiner', 'tarkhan', 'نجار', 'carpintero', 'menuisier', 'carpinteiro', 'tischler', 'marangoz', 'tukang kayu', 'fundi seremala'],
  painter: ['paint', 'decorator', 'rang', 'دهان', 'pintor', 'peintre', 'maler', 'boyacı', 'tukang cat'],
  mason: ['construction', 'builder', 'contractor', 'renovation', 'mistri', 'raj', 'بناء', 'albañil', 'maçon', 'pedreiro', 'maurer', 'inşaat', 'tukang batu'],
  welder: ['welding', 'metal', 'gate', 'grill', 'لحام', 'soldador', 'soudeur', 'schweißer', 'kaynakçı', 'tukang las'],
  cleaner: ['maid', 'cleaning', 'sofa', 'carpet', 'housekeeping', 'janitor', 'maasi', 'safai', 'تنظيف', 'limpieza', 'ménage', 'nettoyage', 'faxina', 'limpeza', 'reinigung', 'temizlik', 'kebersihan'],
  pest: ['termite', 'cockroach', 'fumigation', 'exterminator', 'mosquito', 'مبيدات', 'fumigación', 'dératisation', 'dedetização', 'ilaçlama'],
  solar: ['solar', 'cctv', 'camera', 'security', 'panel', 'طاقة شمسية', 'paneles solares', 'panneaux solaires', 'güneş paneli'],
  appliance: ['washing machine', 'microwave', 'tv repair', 'oven', 'appliance', 'electrodomésticos', 'électroménager', 'beyaz eşya'],
  'mobile-repair': ['phone', 'mobile', 'screen', 'cell phone', 'iphone', 'android', 'جوال', 'موبائل', 'celular', 'téléphone', 'handy', 'telefon', 'hp', 'servis hp'],
  movers: ['moving', 'shifting', 'truck', 'loader', 'removals', 'relocation', 'نقل', 'mudanza', 'déménagement', 'mudança', 'umzug', 'nakliyat', 'pindahan'],
  restaurant: ['food', 'dinner', 'lunch', 'eat', 'khana', 'dhaba', 'biryani', 'karahi', 'مطعم', 'کھانا', 'restaurante', 'comida', 'resto', 'essen', 'lokanta', 'yemek', 'rumah makan', 'makan', 'chakula'],
  'fast-food': ['burger', 'pizza', 'shawarma', 'fries', 'takeaway', 'take away', 'sandwich', 'شاورما', 'comida rápida', 'imbiss', 'döner'],
  cafe: ['coffee', 'tea', 'chai', 'قهوة', 'چائے', 'café', 'cafetería', 'kaffee', 'kahve', 'kafe', 'kopi'],
  bakery: ['cake', 'bread', 'sweets', 'pastry', 'mithai', 'مخبز', 'panadería', 'boulangerie', 'padaria', 'bäckerei', 'fırın', 'pastane', 'toko roti'],
  hotel: ['stay', 'room', 'lodge', 'motel', 'accommodation', 'فندق', 'ہوٹل', 'hôtel', 'hospedaje', 'pousada', 'unterkunft', 'otel', 'penginapan', 'hoteli'],
  'guest-house': ['hostel', 'rooms', 'bnb', 'b&b', 'inn', 'homestay', 'نزل', 'albergue', "maison d'hôtes", 'pension', 'pansiyon', 'wisma'],
  catering: ['events', 'wedding', 'party', 'marquee', 'banquet', 'تموين', 'banquete', 'traiteur', 'buffet', 'düğün'],
  'car-wash': ['wash', 'car cleaning', 'detailing', 'service station', 'غسيل سيارات', 'lavado', 'autolavado', 'lavage auto', 'lava jato', 'autowäsche', 'oto yıkama', 'cuci mobil'],
  mechanic: ['garage', 'workshop', 'car repair', 'auto repair', 'mistri', 'ميكانيكي', 'taller', 'mecánico', 'garagiste', 'mécanicien', 'oficina', 'mecânico', 'werkstatt', 'tamirci', 'sanayi', 'bengkel', 'fundi gari'],
  tyres: ['tire', 'tyre', 'puncture', 'wheel', 'إطارات', 'llantas', 'neumáticos', 'pneus', 'reifen', 'lastik', 'ban', 'tambal ban'],
  fuel: ['petrol', 'gas', 'diesel', 'pump', 'cng', 'filling station', 'gas station', 'محطة وقود', 'بنزين', 'gasolinera', 'station-service', 'posto', 'tankstelle', 'benzinlik', 'pom bensin', 'spbu'],
  'car-rental': ['rent a car', 'hire car', 'car hire', 'تأجير سيارات', 'alquiler de coches', 'location de voiture', 'aluguel de carros', 'autovermietung', 'araç kiralama', 'rental mobil'],
  'bike-repair': ['motorcycle', 'motorbike', 'bike', 'scooter', 'bicycle', 'cycle', 'دراجة', 'moto', 'taller de motos', 'vélo', 'fahrrad', 'motosiklet', 'bengkel motor'],
  'auto-parts': ['spare parts', 'car parts', 'قطع غيار', 'repuestos', 'pièces auto', 'autopeças', 'ersatzteile', 'yedek parça', 'onderdil'],
  hospital: ['emergency', 'er', 'a&e', 'مستشفى', 'ہسپتال', 'hospital', 'hôpital', 'krankenhaus', 'hastane', 'rumah sakit', 'hospitali'],
  clinic: ['doctor', 'gp', 'physician', 'medical', 'طبيب', 'عيادة', 'ڈاکٹر', 'médico', 'clínica', 'médecin', 'arzt', 'doktor', 'klinik', 'dokter', 'daktari'],
  pharmacy: ['medicine', 'chemist', 'drugstore', 'medical store', 'dawai', 'صيدلية', 'دوائی', 'farmacia', 'pharmacie', 'farmácia', 'apotheke', 'eczane', 'apotek', 'duka la dawa'],
  dentist: ['teeth', 'tooth', 'dental', 'طبيب أسنان', 'dentista', 'dentiste', 'zahnarzt', 'diş', 'dokter gigi'],
  lab: ['test', 'blood test', 'x-ray', 'diagnostic', 'pathology', 'مختبر', 'laboratorio', 'laboratoire', 'labor', 'laboratuvar'],
  vet: ['animal', 'pet', 'dog', 'cat', 'بيطري', 'veterinario', 'vétérinaire', 'tierarzt', 'veteriner', 'dokter hewan'],
  grocery: ['supermarket', 'store', 'mart', 'general store', 'convenience', 'kiryana', 'بقالة', 'سوبر ماركت', 'supermercado', 'tienda', 'épicerie', 'supermarché', 'mercado', 'lebensmittel', 'bakkal', 'market', 'toko', 'warung', 'duka'],
  clothes: ['clothing', 'fashion', 'dress', 'shoes', 'boutique', 'ملابس', 'کپڑے', 'ropa', 'vêtements', 'roupas', 'kleidung', 'giyim', 'baju', 'pakaian'],
  electronics: ['computer', 'laptop', 'tv', 'gadgets', 'إلكترونيات', 'electrónica', 'électronique', 'eletrônicos', 'elektronik'],
  hardware: ['tools', 'paint shop', 'building materials', 'diy', 'أدوات', 'ferretería', 'quincaillerie', 'ferragens', 'baumarkt', 'hırdavat', 'toko bangunan'],
  furniture: ['sofa', 'bed', 'table', 'chairs', 'أثاث', 'muebles', 'meubles', 'móveis', 'möbel', 'mobilya', 'mebel'],
  butcher: ['meat', 'chicken', 'beef', 'mutton', 'qasai', 'gosht', 'جزار', 'قصائی', 'carnicería', 'boucherie', 'açougue', 'metzger', 'kasap', 'daging'],
  books: ['stationery', 'bookshop', 'bookstore', 'مكتبة', 'librería', 'papelería', 'librairie', 'papeterie', 'livraria', 'buchhandlung', 'kırtasiye', 'toko buku'],
  barber: ['hair', 'haircut', 'salon', 'shave', 'nai', 'حلاق', 'نائی', 'barbería', 'peluquería', 'coiffeur', 'barbearia', 'friseur', 'berber', 'kuaför', 'pangkas rambut', 'kinyozi'],
  beauty: ['parlour', 'parlor', 'makeup', 'bridal', 'mehndi', 'nails', 'spa', 'facial', 'تجميل', 'salón de belleza', 'institut de beauté', 'salão de beleza', 'kosmetik', 'güzellik', 'salon kecantikan'],
  tailor: ['stitching', 'alterations', 'darzi', 'silai', 'خياط', 'درزی', 'sastre', 'costurera', 'couturier', 'retouche', 'alfaiate', 'costureira', 'schneider', 'terzi', 'penjahit', 'fundi cherehani'],
  laundry: ['dry clean', 'washing', 'ironing', 'dhobi', 'مغسلة', 'lavandería', 'pressing', 'blanchisserie', 'lavanderia', 'wäscherei', 'reinigung', 'kuru temizleme', 'binatu', 'dobi'],
  gym: ['fitness', 'workout', 'exercise', 'yoga', 'نادي رياضي', 'gimnasio', 'salle de sport', 'academia', 'fitnessstudio', 'spor salonu'],
  school: ['primary', 'secondary', 'high school', 'مدرسة', 'اسکول', 'escuela', 'colegio', 'école', 'escola', 'schule', 'okul', 'sekolah', 'shule'],
  tuition: ['tutor', 'teacher', 'academy', 'coaching', 'lessons', 'quran', 'مدرس', 'ٹیوشن', 'clases particulares', 'profesor', 'cours particuliers', 'aulas particulares', 'nachhilfe', 'dershane', 'özel ders', 'les privat', 'bimbel'],
  college: ['university', 'campus', 'جامعة', 'کالج', 'universidad', 'université', 'universidade', 'universität', 'üniversite', 'universitas', 'chuo kikuu'],
  driving: ['driving lessons', 'learner', 'licence', 'license', 'مدرسة تعليم القيادة', 'autoescuela', 'auto-école', 'autoescola', 'fahrschule', 'sürücü kursu', 'kursus mengemudi'],
  bank: ['atm', 'cash', 'money', 'بنك', 'banco', 'cajero', 'banque', 'bancomat', 'bankası', 'benki'],
  courier: ['post', 'parcel', 'shipping', 'delivery', 'post office', 'tcs', 'leopards', 'dhl', 'fedex', 'بريد', 'correos', 'paquetería', 'la poste', 'correios', 'kargo', 'pos', 'jne'],
  printing: ['print', 'photocopy', 'copy', 'scan', 'طباعة', 'imprenta', 'fotocopias', 'imprimerie', 'gráfica', 'druckerei', 'matbaa', 'fotokopi'],
  property: ['estate', 'rent', 'house for rent', 'plot', 'realtor', 'real estate', 'apartment', 'عقارات', 'inmobiliaria', 'agence immobilière', 'imobiliária', 'immobilien', 'emlak', 'properti'],
  lawyer: ['advocate', 'attorney', 'solicitor', 'legal', 'notary', 'محامي', 'وکیل', 'abogado', 'avocat', 'advogado', 'anwalt', 'avukat', 'pengacara', 'wakili'],
  travel: ['tickets', 'visa', 'tour', 'umrah', 'hajj', 'flights', 'سفر', 'agencia de viajes', 'agence de voyage', 'agência de viagens', 'reisebüro', 'seyahat', 'travel agent'],
  photographer: ['photo', 'video', 'wedding photography', 'studio', 'مصور', 'fotógrafo', 'photographe', 'fotograf'],
  worship: ['mosque', 'masjid', 'church', 'temple', 'mandir', 'gurdwara', 'synagogue', 'prayer', 'مسجد', 'كنيسة', 'iglesia', 'église', 'igreja', 'kirche', 'cami', 'masjid', 'gereja', 'pura', 'msikiti', 'kanisa'],
  park: ['garden', 'playground', 'حديقة', 'parque', 'jardin', 'park', 'taman', 'bustani'],
  police: ['police station', 'شرطة', 'تھانہ', 'policía', 'comisaría', 'gendarmerie', 'polícia', 'polizei', 'karakol', 'polisi'],
  parking: ['car park', 'parking lot', 'garage parking', 'موقف', 'aparcamiento', 'estacionamiento', 'stationnement', 'estacionamento', 'parkplatz', 'otopark', 'parkir'],
};

const norm = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim();
const SYN_N = Object.fromEntries(Object.entries(SYN).map(([k, v]) => [k, v.map(norm)]));

// ---- admin changes: extra categories, renamed / re-iconed / hidden categories ----
export const BASE_CATEGORY_IDS = CATEGORIES.map((c) => c.id);
export const CAT_OVERRIDES = {};
export let categoryVersion = 0;
export function applyCategorySettings(cats = {}) {
  for (let i = CATEGORIES.length - 1; i >= 0; i--) if (CATEGORIES[i].custom) { delete CAT[CATEGORIES[i].id]; delete SYN_N[CATEGORIES[i].id]; CATEGORIES.splice(i, 1); }
  for (const c of cats.custom || []) { const cc = { ...c, osm: c.osm || [], custom: true }; CATEGORIES.push(cc); CAT[c.id] = cc; SYN_N[c.id] = (c.words || []).map(norm); }
  for (const k of Object.keys(CAT_OVERRIDES)) delete CAT_OVERRIDES[k];
  Object.assign(CAT_OVERRIDES, cats.overrides || {});
  categoryVersion++;
}
export const isHidden = (id) => !!CAT_OVERRIDES[id]?.hidden;
export const catIcon = (id) => CAT_OVERRIDES[id]?.icon || CAT[id]?.icon || '📍';

/** Categories matching typed text. names: the country's local names, e.g. { fuel: 'Gas station' }. */
export function matchCategories(q, names = {}) {
  const s = norm(q); if (!s) return [];
  const words = s.split(/\s+/);
  const hit = (w) => w === s || (s.length >= 3 && w.split(' ').some((t) => t.startsWith(s))) || words.some((x) => x === w || (w.length >= 4 && x.startsWith(w)));
  const scored = [];
  for (const c of CATEGORIES) {
    if (isHidden(c.id)) continue;
    const nm = [norm(c.name), norm(names[c.id] || ''), norm(CAT_OVERRIDES[c.id]?.name || ''), norm(c.id.replace(/-/g, ' '))].filter(Boolean);
    let score = 0;
    if (nm.some((n) => n.startsWith(s))) score = 3;
    else if (s.length >= 3 && nm.some((n) => n.split(' ').some((t) => t.startsWith(s)))) score = 2;
    else if ((SYN_N[c.id] || []).some(hit)) score = 1;
    if (score) scored.push([score, c]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

/** Distance in km between two points. */
export function distanceKm(a, b) {
  const R = 6371; const toR = (d) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat); const dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function validTimeZone(tz) {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; }
}

// Day and minute-of-day "now" in the business's own time zone (falls back to the device's clock).
function localNow(now, tz) {
  if (tz && validTimeZone(tz)) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
    return { day: p.weekday.toLowerCase().slice(0, 3), mins: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  return { day: DAYS[(now.getDay() + 6) % 7], mins: now.getHours() * 60 + now.getMinutes() };
}

/** "09:30" -> "9:30 am" (12-hour countries) or "09:30" (24-hour countries). */
export function fmtTime(t, hour12 = true) {
  const [h, m] = String(t).split(':').map(Number);
  if (!hour12) return `${String(h % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
  const ap = h >= 12 && h < 24 ? 'pm' : 'am'; const hh = h % 12 || 12;
  return `${hh}${m ? ':' + String(m).padStart(2, '0') : ''} ${ap}`;
}

/**
 * hours: { always: true } or { mon: [['09:00','18:00']], ... } (empty array = closed).
 * tz: the business's IANA time zone, e.g. "Asia/Karachi" or "Europe/London".
 */
export function openStatus(hours, { now = new Date(), tz = null, hour12 = true } = {}) {
  if (!hours) return { open: null, label: 'Hours not listed' };
  if (hours.always) return { open: true, label: 'Open 24 hours' };
  const { day, mins } = localNow(now, tz);
  const f = (t) => fmtTime(t, hour12);
  const toM = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const today = hours[day] || [];
  for (const [o, c] of today) {
    const om = toM(o); let cm = toM(c); if (cm <= om) cm += 1440;
    if (mins >= om && mins < cm) return { open: true, label: `Open · closes ${f(c)}` };
  }
  // overnight hours from yesterday
  const yday = hours[DAYS[(DAYS.indexOf(day) + 6) % 7]] || [];
  for (const [o, c] of yday) { const om = toM(o); const cm = toM(c); if (cm <= om && mins < cm) return { open: true, label: `Open · closes ${f(c)}` }; }
  const next = today.map(([o]) => toM(o)).filter((m) => m > mins).sort((a, b) => a - b)[0];
  if (next !== undefined) return { open: false, label: `Closed · opens ${f(`${Math.floor(next / 60)}:${String(next % 60).padStart(2, '0')}`)}` };
  return { open: false, label: today.length ? 'Closed for today' : 'Closed today' };
}

const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'nigg', 'fag', 'rape', 'porn', 'whore', 'slut', 'bastard', 'asshole', 'chutiya', 'madarchod', 'behenchod', 'bhenchod', 'gandu', 'randi', 'harami', 'puta', 'pendejo', 'cabrón', 'putain', 'salope', 'merde', 'caralho', 'porra', 'scheiße', 'hurensohn', 'orospu', 'siktir', 'anjing', 'bangsat', 'kontol'];
export function hasBadWords(t) { const s = String(t || '').toLowerCase(); return BAD.some((w) => new RegExp('(?<![a-zà-ÿ])' + w).test(s)); }
