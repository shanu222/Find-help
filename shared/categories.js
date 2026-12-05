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
  { id: 'transport', name: 'Transport & travel', icon: '🚌' },
  { id: 'public', name: 'Government & public', icon: '🏛️' },
  { id: 'fun', name: 'Fun, sport & tourism', icon: '🎡' },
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
  { id: 'mobile-repair', name: 'Phone repair', icon: '📱', group: 'home', osm: ['craft=electronics_repair', 'shop=mobile_phone'] },
  { id: 'movers', name: 'Movers', icon: '🚚', group: 'home', mobile: true, osm: ['shop=moving'] },
  { id: 'locksmith', name: 'Locksmith & keys', icon: '🔑', group: 'home', mobile: true, osm: ['craft=locksmith', 'shop=locksmith'] },
  { id: 'roofer', name: 'Roofing & waterproofing', icon: '🏠', group: 'home', mobile: true, osm: ['craft=roofer'] },
  { id: 'tiler', name: 'Tiles & flooring fitter', icon: '🔲', group: 'home', mobile: true, osm: ['craft=tiler', 'craft=floorer'] },
  { id: 'plasterer', name: 'Plaster & false ceiling', icon: '🧰', group: 'home', mobile: true, osm: ['craft=plasterer'] },
  { id: 'glass', name: 'Glass & aluminium work', icon: '🪟', group: 'home', mobile: true, osm: ['craft=glaziery', 'craft=window_construction'] },
  { id: 'gardener', name: 'Gardener & landscaping', icon: '🌿', group: 'home', mobile: true, osm: ['craft=gardener'] },
  { id: 'upholstery', name: 'Upholstery & sofa repair', icon: '🛋️', group: 'home', mobile: true, osm: ['craft=upholsterer'] },
  { id: 'interior', name: 'Interior designer', icon: '🖼️', group: 'home', mobile: true, osm: ['craft=interior_decorator', 'office=interior_design'] },
  { id: 'handyman', name: 'Handyman', icon: '🪛', group: 'home', mobile: true, osm: ['craft=handyman'] },
  { id: 'water-tank', name: 'Water tank & tanker', icon: '💧', group: 'home', mobile: true, osm: ['craft=water_well_drilling'] },
  { id: 'generator', name: 'Generator & UPS repair', icon: '🔋', group: 'home', mobile: true, osm: [] },
  { id: 'internet', name: 'Internet & cable TV', icon: '📶', group: 'home', mobile: true, osm: ['office=telecommunication', 'shop=telecommunication'] },
  { id: 'security-guard', name: 'Security guards', icon: '💂', group: 'home', mobile: true, osm: ['office=security'] },
  { id: 'cook', name: 'Cook & chef', icon: '👨‍🍳', group: 'home', mobile: true, osm: [] },
  { id: 'driver', name: 'Driver for hire', icon: '🧑‍✈️', group: 'home', mobile: true, osm: [] },
  { id: 'babysitter', name: 'Babysitter & nanny', icon: '🍼', group: 'home', mobile: true, osm: [] },
  { id: 'elder-care', name: 'Home nurse & elder care', icon: '🧓', group: 'home', mobile: true, osm: ['healthcare=nurse'] },
  // food & stay
  { id: 'restaurant', name: 'Restaurant', icon: '🍽️', group: 'food', osm: ['amenity=restaurant'] },
  { id: 'fast-food', name: 'Fast food', icon: '🍔', group: 'food', osm: ['amenity=fast_food'] },
  { id: 'cafe', name: 'Café', icon: '☕', group: 'food', osm: ['amenity=cafe'] },
  { id: 'bakery', name: 'Bakery & sweets', icon: '🥐', group: 'food', osm: ['shop=bakery', 'shop=confectionery', 'shop=pastry'] },
  { id: 'hotel', name: 'Hotel', icon: '🏨', group: 'food', osm: ['tourism=hotel', 'tourism=motel'] },
  { id: 'guest-house', name: 'Guest house', icon: '🏡', group: 'food', osm: ['tourism=guest_house', 'tourism=hostel'] },
  { id: 'catering', name: 'Catering', icon: '🎉', group: 'food', mobile: true, osm: ['craft=caterer'] },
  { id: 'ice-cream', name: 'Ice cream & desserts', icon: '🍨', group: 'food', osm: ['amenity=ice_cream', 'shop=ice_cream'] },
  { id: 'juice', name: 'Juice & shakes', icon: '🥤', group: 'food', osm: ['amenity=juice_bar', 'shop=beverages'] },
  { id: 'food-court', name: 'Food court', icon: '🍱', group: 'food', osm: ['amenity=food_court'] },
  { id: 'bar', name: 'Bar & pub', icon: '🍻', group: 'food', osm: ['amenity=bar', 'amenity=pub', 'amenity=biergarten'] },
  { id: 'hostel', name: 'Hostel', icon: '🛏️', group: 'food', osm: ['tourism=hostel'] },
  { id: 'apartment', name: 'Serviced apartment', icon: '🏢', group: 'food', osm: ['tourism=apartment', 'tourism=chalet'] },
  { id: 'resort', name: 'Resort', icon: '🏝️', group: 'food', osm: ['leisure=resort'] },
  { id: 'campsite', name: 'Campsite', icon: '🏕️', group: 'food', osm: ['tourism=camp_site', 'tourism=caravan_site'] },
  { id: 'home-food', name: 'Home-cooked food & tiffin', icon: '🍲', group: 'food', mobile: true, osm: [] },
  { id: 'wedding-hall', name: 'Wedding & event hall', icon: '💒', group: 'food', osm: ['amenity=events_venue', 'amenity=conference_centre'] },
  // car & bike
  { id: 'car-wash', name: 'Car wash', icon: '🧽', group: 'auto', osm: ['amenity=car_wash'] },
  { id: 'mechanic', name: 'Mechanic', icon: '🔧', group: 'auto', osm: ['shop=car_repair'] },
  { id: 'tyres', name: 'Tyre shop', icon: '🛞', group: 'auto', osm: ['shop=tyres'] },
  { id: 'fuel', name: 'Fuel station', icon: '⛽', group: 'auto', osm: ['amenity=fuel'] },
  { id: 'car-rental', name: 'Car rental', icon: '🚙', group: 'auto', osm: ['amenity=car_rental'] },
  { id: 'bike-repair', name: 'Bike & motorbike repair', icon: '🏍️', group: 'auto', mobile: true, osm: ['shop=motorcycle_repair', 'craft=bicycle_repair'] },
  { id: 'auto-parts', name: 'Auto parts', icon: '⚙️', group: 'auto', osm: ['shop=car_parts'] },
  { id: 'ev-charging', name: 'EV charging', icon: '🔌', group: 'auto', osm: ['amenity=charging_station'] },
  { id: 'car-dealer', name: 'Car dealer', icon: '🚘', group: 'auto', osm: ['shop=car'] },
  { id: 'bike-dealer', name: 'Motorbike & bicycle shop', icon: '🚲', group: 'auto', osm: ['shop=motorcycle', 'shop=bicycle'] },
  { id: 'towing', name: 'Towing & roadside help', icon: '🛻', group: 'auto', mobile: true, osm: [] },
  { id: 'car-electric', name: 'Auto electrician & AC', icon: '🔋', group: 'auto', mobile: true, osm: ['craft=car_electrician'] },
  { id: 'denting', name: 'Denting & painting', icon: '🎨', group: 'auto', osm: ['craft=car_painter', 'shop=car_body'] },
  { id: 'car-decor', name: 'Car accessories & decor', icon: '✨', group: 'auto', osm: ['shop=car_accessories'] },
  { id: 'car-inspection', name: 'Vehicle inspection', icon: '📋', group: 'auto', osm: ['amenity=vehicle_inspection'] },
  // health
  { id: 'hospital', name: 'Hospital', icon: '🏥', group: 'health', osm: ['amenity=hospital'] },
  { id: 'clinic', name: 'Clinic & doctor', icon: '👩‍⚕️', group: 'health', osm: ['amenity=clinic', 'amenity=doctors'] },
  { id: 'pharmacy', name: 'Pharmacy', icon: '💊', group: 'health', osm: ['amenity=pharmacy', 'shop=chemist'] },
  { id: 'dentist', name: 'Dentist', icon: '🦷', group: 'health', osm: ['amenity=dentist'] },
  { id: 'lab', name: 'Lab & tests', icon: '🧪', group: 'health', osm: ['healthcare=laboratory'] },
  { id: 'vet', name: 'Veterinary', icon: '🐾', group: 'health', osm: ['amenity=veterinary'] },
  { id: 'optician', name: 'Optician & eye care', icon: '👓', group: 'health', osm: ['shop=optician', 'healthcare=optometrist'] },
  { id: 'physio', name: 'Physiotherapy', icon: '🦵', group: 'health', mobile: true, osm: ['healthcare=physiotherapist'] },
  { id: 'blood-bank', name: 'Blood bank', icon: '🩸', group: 'health', osm: ['healthcare=blood_bank', 'healthcare=blood_donation'] },
  { id: 'ambulance', name: 'Ambulance', icon: '🚑', group: 'health', mobile: true, osm: ['emergency=ambulance_station'] },
  { id: 'psychologist', name: 'Psychologist & counselling', icon: '🧠', group: 'health', osm: ['healthcare=psychotherapist', 'healthcare=counselling'] },
  { id: 'nursing-home', name: 'Nursing & care home', icon: '🏠', group: 'health', osm: ['amenity=nursing_home', 'social_facility=nursing_home'] },
  { id: 'herbal', name: 'Herbal & homeopathy', icon: '🌿', group: 'health', osm: ['healthcare=alternative', 'shop=herbalist'] },
  { id: 'medical-supply', name: 'Medical equipment', icon: '🩼', group: 'health', osm: ['shop=medical_supply', 'shop=hearing_aids'] },
  { id: 'maternity', name: 'Maternity & child care', icon: '🤱', group: 'health', osm: ['healthcare=birthing_centre', 'healthcare=midwife'] },
  { id: 'specialist', name: 'Specialist doctor', icon: '🩺', group: 'health', osm: ['healthcare=doctor'] },
  // shopping
  { id: 'grocery', name: 'Grocery', icon: '🛒', group: 'shop', osm: ['shop=supermarket', 'shop=convenience', 'shop=greengrocer'] },
  { id: 'clothes', name: 'Clothes', icon: '👗', group: 'shop', osm: ['shop=clothes', 'shop=fabric', 'shop=shoes'] },
  { id: 'electronics', name: 'Electronics', icon: '💻', group: 'shop', osm: ['shop=electronics', 'shop=computer'] },
  { id: 'hardware', name: 'Hardware & paint', icon: '🔩', group: 'shop', osm: ['shop=hardware', 'shop=doityourself', 'shop=paint'] },
  { id: 'furniture', name: 'Furniture', icon: '🛋️', group: 'shop', osm: ['shop=furniture'] },
  { id: 'butcher', name: 'Butcher', icon: '🥩', group: 'shop', osm: ['shop=butcher'] },
  { id: 'books', name: 'Books & stationery', icon: '📚', group: 'shop', osm: ['shop=books', 'shop=stationery'] },
  { id: 'mall', name: 'Shopping mall', icon: '🏬', group: 'shop', osm: ['shop=mall', 'shop=department_store'] },
  { id: 'market', name: 'Market & bazaar', icon: '🧺', group: 'shop', osm: ['amenity=marketplace'] },
  { id: 'fruit-veg', name: 'Fruit & vegetables', icon: '🥦', group: 'shop', osm: ['shop=greengrocer'] },
  { id: 'dairy', name: 'Milk & dairy', icon: '🥛', group: 'shop', osm: ['shop=dairy', 'shop=cheese'] },
  { id: 'fish', name: 'Fish & seafood', icon: '🐟', group: 'shop', osm: ['shop=seafood'] },
  { id: 'water-shop', name: 'Drinking water delivery', icon: '🚰', group: 'shop', mobile: true, osm: ['shop=water'] },
  { id: 'phone-shop', name: 'Mobile phones & SIMs', icon: '📲', group: 'shop', osm: ['shop=mobile_phone'] },
  { id: 'computer', name: 'Computers & laptops', icon: '🖥️', group: 'shop', osm: ['shop=computer'] },
  { id: 'jewellery', name: 'Jewellery', icon: '💍', group: 'shop', osm: ['shop=jewelry'] },
  { id: 'shoes', name: 'Shoes', icon: '👟', group: 'shop', osm: ['shop=shoes'] },
  { id: 'fabric', name: 'Fabric & cloth', icon: '🧶', group: 'shop', osm: ['shop=fabric', 'shop=sewing'] },
  { id: 'bags', name: 'Bags & luggage', icon: '👜', group: 'shop', osm: ['shop=bag', 'shop=leather'] },
  { id: 'watches', name: 'Watches', icon: '⌚', group: 'shop', osm: ['shop=watches'] },
  { id: 'cosmetics', name: 'Cosmetics & perfume', icon: '💄', group: 'shop', osm: ['shop=cosmetics', 'shop=perfumery'] },
  { id: 'gifts', name: 'Gifts & toys', icon: '🎁', group: 'shop', osm: ['shop=gift', 'shop=toys'] },
  { id: 'flowers', name: 'Florist', icon: '💐', group: 'shop', osm: ['shop=florist'] },
  { id: 'garden-shop', name: 'Plants & nursery', icon: '🪴', group: 'shop', osm: ['shop=garden_centre'] },
  { id: 'sports-shop', name: 'Sports shop', icon: '🏏', group: 'shop', osm: ['shop=sports', 'shop=outdoor'] },
  { id: 'pet-shop', name: 'Pet shop', icon: '🐶', group: 'shop', osm: ['shop=pet'] },
  { id: 'baby-shop', name: 'Baby shop', icon: '🧸', group: 'shop', osm: ['shop=baby_goods'] },
  { id: 'kitchen', name: 'Kitchen & household', icon: '🍳', group: 'shop', osm: ['shop=houseware', 'shop=kitchen'] },
  { id: 'lighting', name: 'Lights & electrical goods', icon: '💡', group: 'shop', osm: ['shop=lighting'] },
  { id: 'sanitary', name: 'Tiles & sanitary', icon: '🚿', group: 'shop', osm: ['shop=bathroom_furnishing', 'shop=tiles', 'shop=flooring'] },
  { id: 'building', name: 'Building materials', icon: '🏗️', group: 'shop', osm: ['shop=trade', 'craft=sawmill'] },
  { id: 'second-hand', name: 'Second-hand & thrift', icon: '♻️', group: 'shop', osm: ['shop=second_hand', 'shop=charity'] },
  { id: 'wholesale', name: 'Wholesale', icon: '📦', group: 'shop', osm: ['shop=wholesale'] },
  { id: 'music-shop', name: 'Music instruments', icon: '🎸', group: 'shop', osm: ['shop=musical_instrument', 'shop=music'] },
  { id: 'art-shop', name: 'Art & craft supplies', icon: '🖌️', group: 'shop', osm: ['shop=art', 'shop=craft'] },
  // beauty & care
  { id: 'barber', name: 'Barber & salon', icon: '💈', group: 'beauty', osm: ['shop=hairdresser'] },
  { id: 'beauty', name: 'Beauty salon', icon: '💅', group: 'beauty', osm: ['shop=beauty'] },
  { id: 'tailor', name: 'Tailor', icon: '🧵', group: 'beauty', osm: ['craft=tailor', 'shop=tailor'] },
  { id: 'laundry', name: 'Laundry & dry clean', icon: '👕', group: 'beauty', osm: ['shop=laundry', 'shop=dry_cleaning'] },
  { id: 'gym', name: 'Gym & fitness', icon: '🏋️', group: 'beauty', osm: ['leisure=fitness_centre'] },
  { id: 'spa', name: 'Spa & massage', icon: '🧖', group: 'beauty', osm: ['shop=massage', 'leisure=spa', 'amenity=spa'] },
  { id: 'mehndi', name: 'Bridal makeup & mehndi', icon: '👰', group: 'beauty', mobile: true, osm: [] },
  { id: 'tattoo', name: 'Tattoo & piercing', icon: '🖋️', group: 'beauty', osm: ['shop=tattoo'] },
  { id: 'yoga', name: 'Yoga & martial arts', icon: '🧘', group: 'beauty', osm: ['sport=yoga', 'sport=martial_arts', 'leisure=dance'] },
  { id: 'shoe-repair', name: 'Shoe repair', icon: '🥾', group: 'beauty', osm: ['craft=shoemaker', 'shop=shoe_repair'] },
  // education
  { id: 'school', name: 'School', icon: '🏫', group: 'edu', osm: ['amenity=school'] },
  { id: 'tuition', name: 'Tutoring & academy', icon: '✏️', group: 'edu', mobile: true, osm: ['amenity=prep_school', 'office=educational_institution'] },
  { id: 'college', name: 'College & university', icon: '🎓', group: 'edu', osm: ['amenity=college', 'amenity=university'] },
  { id: 'driving', name: 'Driving school', icon: '🚦', group: 'edu', osm: ['amenity=driving_school'] },
  { id: 'kindergarten', name: 'Kindergarten & daycare', icon: '🧒', group: 'edu', osm: ['amenity=kindergarten', 'amenity=childcare'] },
  { id: 'library', name: 'Library', icon: '📖', group: 'edu', osm: ['amenity=library'] },
  { id: 'language', name: 'Language centre', icon: '🗣️', group: 'edu', osm: ['amenity=language_school'] },
  { id: 'music-school', name: 'Music & art classes', icon: '🎹', group: 'edu', osm: ['amenity=music_school', 'amenity=dancing_school'] },
  { id: 'it-training', name: 'Computer & IT courses', icon: '👨‍💻', group: 'edu', osm: ['amenity=training'] },
  { id: 'madrasa', name: 'Quran & religious classes', icon: '📿', group: 'edu', mobile: true, osm: [] },
  // services
  { id: 'bank', name: 'Bank & ATM', icon: '🏦', group: 'services', osm: ['amenity=bank', 'amenity=atm'] },
  { id: 'courier', name: 'Courier & post', icon: '📦', group: 'services', osm: ['amenity=post_office', 'shop=courier'] },
  { id: 'printing', name: 'Printing & copy', icon: '🖨️', group: 'services', osm: ['shop=copyshop', 'craft=printer'] },
  { id: 'property', name: 'Real estate agent', icon: '🏠', group: 'services', osm: ['office=estate_agent'] },
  { id: 'lawyer', name: 'Lawyer', icon: '⚖️', group: 'services', osm: ['office=lawyer'] },
  { id: 'travel', name: 'Travel agent', icon: '✈️', group: 'services', osm: ['shop=travel_agency'] },
  { id: 'photographer', name: 'Photographer', icon: '📷', group: 'services', mobile: true, osm: ['craft=photographer', 'shop=photo'] },
  { id: 'atm', name: 'ATM', icon: '🏧', group: 'services', osm: ['amenity=atm'] },
  { id: 'exchange', name: 'Money exchange & transfer', icon: '💱', group: 'services', osm: ['amenity=bureau_de_change', 'amenity=money_transfer', 'shop=money_lender'] },
  { id: 'insurance', name: 'Insurance', icon: '🛡️', group: 'services', osm: ['office=insurance'] },
  { id: 'accountant', name: 'Accountant & tax', icon: '🧮', group: 'services', osm: ['office=accountant', 'office=tax_advisor'] },
  { id: 'notary', name: 'Notary & stamp paper', icon: '📜', group: 'services', osm: ['office=notary'] },
  { id: 'architect', name: 'Architect & engineer', icon: '📐', group: 'services', osm: ['office=architect', 'office=engineer', 'office=surveyor'] },
  { id: 'it-company', name: 'IT & software company', icon: '💾', group: 'services', osm: ['office=it', 'office=company'] },
  { id: 'marketing', name: 'Marketing & advertising', icon: '📣', group: 'services', osm: ['office=advertising_agency', 'shop=signs'] },
  { id: 'consultant', name: 'Consultant', icon: '💼', group: 'services', osm: ['office=consulting'] },
  { id: 'employment', name: 'Jobs & recruitment agency', icon: '🧑‍💼', group: 'services', osm: ['office=employment_agency'] },
  { id: 'coworking', name: 'Coworking space', icon: '🪑', group: 'services', osm: ['amenity=coworking_space', 'office=coworking'] },
  { id: 'visa', name: 'Visa & immigration help', icon: '🛂', group: 'services', osm: ['office=visa'] },
  { id: 'ngo', name: 'Charity & NGO', icon: '🤝', group: 'services', osm: ['office=ngo', 'office=charity', 'office=foundation'] },
  { id: 'funeral', name: 'Funeral services', icon: '🕊️', group: 'services', osm: ['shop=funeral_directors'] },
  { id: 'storage', name: 'Storage & warehouse', icon: '🏚️', group: 'services', osm: ['shop=storage_rental'] },
  { id: 'repair-shop', name: 'Watch, shoe & small repairs', icon: '🛠️', group: 'services', osm: ['craft=watchmaker', 'shop=repair'] },
  { id: 'event-planner', name: 'Event planner & decor', icon: '🎈', group: 'services', mobile: true, osm: [] },
  { id: 'tutor-online', name: 'Online tutor & freelancer', icon: '🌐', group: 'services', mobile: true, osm: [] },
  // transport & travel
  { id: 'bus-station', name: 'Bus station', icon: '🚌', group: 'transport', osm: ['amenity=bus_station'] },
  { id: 'train', name: 'Train station', icon: '🚆', group: 'transport', osm: ['railway=station', 'public_transport=station'] },
  { id: 'airport', name: 'Airport', icon: '🛫', group: 'transport', osm: ['aeroway=aerodrome'] },
  { id: 'taxi', name: 'Taxi & rickshaw stand', icon: '🚕', group: 'transport', osm: ['amenity=taxi'] },
  { id: 'ferry', name: 'Ferry terminal', icon: '⛴️', group: 'transport', osm: ['amenity=ferry_terminal'] },
  { id: 'bike-rental', name: 'Bike & scooter rental', icon: '🛴', group: 'transport', osm: ['amenity=bicycle_rental', 'amenity=motorcycle_rental'] },
  { id: 'tour-guide', name: 'Tour guide & tours', icon: '🧭', group: 'transport', mobile: true, osm: ['tourism=information', 'office=guide'] },
  { id: 'cargo', name: 'Cargo & transport (goods)', icon: '🚛', group: 'transport', mobile: true, osm: ['office=logistics', 'office=moving_company'] },
  // government & public
  { id: 'government', name: 'Government office', icon: '🏛️', group: 'public', osm: ['office=government', 'amenity=townhall'] },
  { id: 'court', name: 'Court', icon: '⚖️', group: 'public', osm: ['amenity=courthouse'] },
  { id: 'embassy', name: 'Embassy & consulate', icon: '🏳️', group: 'public', osm: ['office=diplomatic', 'amenity=embassy'] },
  { id: 'fire', name: 'Fire station', icon: '🚒', group: 'public', osm: ['amenity=fire_station'] },
  { id: 'post-office', name: 'Post office', icon: '📮', group: 'public', osm: ['amenity=post_office'] },
  { id: 'toilets', name: 'Public toilets', icon: '🚻', group: 'public', osm: ['amenity=toilets'] },
  { id: 'drinking-water', name: 'Drinking water point', icon: '🚱', group: 'public', osm: ['amenity=drinking_water', 'amenity=water_point'] },
  { id: 'community', name: 'Community centre', icon: '🏘️', group: 'public', osm: ['amenity=community_centre', 'amenity=social_centre'] },
  { id: 'shelter', name: 'Shelter & social help', icon: '🛖', group: 'public', osm: ['amenity=social_facility'] },
  { id: 'cemetery', name: 'Graveyard & cemetery', icon: '🪦', group: 'public', osm: ['landuse=cemetery', 'amenity=grave_yard'] },
  // fun, sport & tourism
  { id: 'cinema', name: 'Cinema', icon: '🎬', group: 'fun', osm: ['amenity=cinema'] },
  { id: 'museum', name: 'Museum & gallery', icon: '🏺', group: 'fun', osm: ['tourism=museum', 'tourism=gallery'] },
  { id: 'attraction', name: 'Tourist attraction', icon: '📸', group: 'fun', osm: ['tourism=attraction', 'tourism=viewpoint', 'historic=monument'] },
  { id: 'zoo', name: 'Zoo & theme park', icon: '🎢', group: 'fun', osm: ['tourism=zoo', 'tourism=theme_park', 'tourism=aquarium'] },
  { id: 'playground', name: 'Playground & kids play', icon: '🛝', group: 'fun', osm: ['leisure=playground', 'leisure=amusement_arcade'] },
  { id: 'sports-centre', name: 'Sports centre & ground', icon: '🏟️', group: 'fun', osm: ['leisure=sports_centre', 'leisure=stadium'] },
  { id: 'swimming', name: 'Swimming pool', icon: '🏊', group: 'fun', osm: ['leisure=water_park', 'sport=swimming'] },
  { id: 'cricket', name: 'Cricket & football ground', icon: '🏏', group: 'fun', osm: ['sport=cricket', 'sport=soccer'] },
  { id: 'gaming', name: 'Gaming & snooker', icon: '🎱', group: 'fun', osm: ['leisure=adult_gaming_centre', 'sport=billiards', 'leisure=bowling_alley'] },
  { id: 'theatre', name: 'Theatre & arts centre', icon: '🎭', group: 'fun', osm: ['amenity=theatre', 'amenity=arts_centre'] },
  { id: 'beach', name: 'Beach, lake & nature', icon: '🏖️', group: 'fun', osm: ['natural=beach', 'leisure=nature_reserve'] },
  // places
  { id: 'worship', name: 'Place of worship', icon: '🛐', group: 'places', osm: ['amenity=place_of_worship'] },
  { id: 'park', name: 'Park', icon: '🌳', group: 'places', osm: ['leisure=park'] },
  { id: 'police', name: 'Police station', icon: '🚓', group: 'places', osm: ['amenity=police'] },
  { id: 'parking', name: 'Parking', icon: '🅿️', group: 'places', osm: ['amenity=parking'] },
  { id: 'petrol-cng', name: 'CNG & LPG', icon: '🛢️', group: 'places', osm: ['shop=gas', 'fuel:cng=yes'] },
  { id: 'wifi', name: 'Free Wi-Fi spot', icon: '📡', group: 'places', osm: ['internet_access=wlan'] },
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
  locksmith: ['lock', 'key', 'keys', 'duplicate key', 'chabi', 'cerrajero', 'serrurier', 'schlüsseldienst', 'çilingir'],
  roofer: ['roof', 'leakage', 'seepage', 'waterproofing', 'chhat'],
  tiler: ['tiles', 'tile fixing', 'marble', 'flooring', 'kashi'],
  plasterer: ['plaster', 'false ceiling', 'gypsum', 'pop ceiling'],
  glass: ['glass', 'aluminium', 'aluminum', 'window', 'mirror', 'sheesha'],
  gardener: ['garden', 'lawn', 'mali', 'landscaping', 'plants care', 'jardinero', 'jardinier'],
  upholstery: ['sofa', 'curtains', 'upholster', 'cushion'],
  interior: ['interior', 'decor', 'renovation design'],
  handyman: ['handyman', 'odd jobs', 'fix', 'repair at home', 'mistri'],
  'water-tank': ['water tanker', 'tank cleaning', 'boring', 'borewell', 'tubewell'],
  generator: ['generator', 'ups', 'battery', 'inverter repair'],
  internet: ['internet', 'wifi', 'broadband', 'fiber', 'cable tv', 'ptcl', 'dish'],
  'security-guard': ['security guard', 'guard', 'chowkidar', 'watchman'],
  cook: ['cook', 'chef', 'khansama', 'bawarchi'],
  driver: ['driver', 'chauffeur'],
  babysitter: ['babysitter', 'nanny', 'aaya', 'child care at home'],
  'elder-care': ['nurse', 'attendant', 'patient care', 'elderly care', 'home nursing'],
  'ice-cream': ['ice cream', 'kulfi', 'dessert', 'gelato', 'helado', 'dondurma'],
  juice: ['juice', 'shake', 'smoothie', 'lassi'],
  bar: ['bar', 'pub', 'beer', 'cocktail'],
  hostel: ['hostel', 'backpacker', 'dorm'],
  apartment: ['apartment', 'serviced apartment', 'flat for stay', 'airbnb'],
  resort: ['resort'], campsite: ['camping', 'campsite', 'tent'],
  'home-food': ['tiffin', 'home food', 'homemade', 'ghar ka khana', 'meal service'],
  'wedding-hall': ['wedding hall', 'marquee', 'banquet', 'shadi hall', 'event venue', 'conference hall'],
  'ev-charging': ['ev', 'charging', 'electric car', 'charger'],
  'car-dealer': ['car showroom', 'car dealer', 'used cars', 'buy car'],
  'bike-dealer': ['bike showroom', 'motorcycle shop', 'bicycle shop', 'cycle'],
  towing: ['tow', 'towing', 'breakdown', 'roadside', 'puncture help'],
  'car-electric': ['auto electrician', 'car ac', 'car battery', 'wiring car'],
  denting: ['denting', 'painting car', 'body shop', 'scratch repair'],
  'car-decor': ['car accessories', 'seat covers', 'car decor', 'tinting'],
  'car-inspection': ['inspection', 'vehicle check', 'mot', 'emission test'],
  optician: ['glasses', 'spectacles', 'eye test', 'lens', 'chashma', 'óptica', 'opticien'],
  physio: ['physio', 'physiotherapy', 'back pain', 'rehab'],
  'blood-bank': ['blood', 'blood bank', 'donate blood', 'khoon'],
  ambulance: ['ambulance', 'edhi', 'rescue', '1122', 'emergency transport'],
  psychologist: ['psychologist', 'therapy', 'counselling', 'counselor', 'mental health'],
  'nursing-home': ['nursing home', 'old age home', 'care home'],
  herbal: ['hakeem', 'hakim', 'herbal', 'homeopathy', 'homeopathic', 'unani', 'ayurveda'],
  'medical-supply': ['wheelchair', 'medical equipment', 'surgical', 'hearing aid', 'oxygen'],
  maternity: ['maternity', 'gynae', 'gynecologist', 'midwife', 'dai', 'pregnancy'],
  specialist: ['specialist', 'consultant doctor', 'skin doctor', 'child specialist', 'cardiologist'],
  mall: ['mall', 'shopping centre', 'shopping center', 'plaza', 'department store'],
  market: ['bazaar', 'bazar', 'market', 'mandi', 'sunday bazaar', 'souk', 'mercado', 'marché', 'pasar'],
  'fruit-veg': ['fruit', 'vegetables', 'sabzi', 'phal', 'greengrocer'],
  dairy: ['milk', 'dairy', 'doodh', 'yogurt', 'dahi'],
  fish: ['fish', 'seafood', 'machli'],
  'water-shop': ['mineral water', 'water bottle', 'water delivery', 'gallon'],
  'phone-shop': ['mobile shop', 'sim', 'jazz', 'zong', 'telenor', 'ufone', 'easyload', 'phone shop'],
  computer: ['laptop', 'computer shop', 'pc', 'printer shop'],
  jewellery: ['jewellery', 'jewelry', 'gold', 'sunar', 'silver', 'joyería', 'bijouterie'],
  shoes: ['shoes', 'footwear', 'joote', 'sneakers'],
  fabric: ['fabric', 'cloth', 'kapra', 'unstitched', 'lawn suit'],
  bags: ['bags', 'luggage', 'suitcase', 'leather'],
  watches: ['watch', 'watches', 'ghari'],
  cosmetics: ['cosmetics', 'perfume', 'makeup shop', 'attar', 'fragrance'],
  gifts: ['gift', 'gifts', 'toys', 'khilone'],
  flowers: ['flowers', 'florist', 'bouquet', 'phool'],
  'garden-shop': ['nursery', 'plants', 'pots', 'seeds'],
  'sports-shop': ['sports', 'cricket bat', 'gym equipment'],
  'pet-shop': ['pet', 'pets', 'pet food', 'birds', 'aquarium fish'],
  'baby-shop': ['baby', 'diapers', 'baby clothes', 'pram'],
  kitchen: ['crockery', 'utensils', 'kitchenware', 'bartan'],
  lighting: ['lights', 'bulbs', 'fans shop', 'electric store'],
  sanitary: ['sanitary', 'bathroom', 'tiles shop', 'marble shop'],
  building: ['cement', 'bricks', 'steel', 'sarya', 'sand', 'bajri', 'timber'],
  'second-hand': ['used', 'second hand', 'thrift', 'kabari'],
  wholesale: ['wholesale', 'bulk', 'distributor'],
  'music-shop': ['guitar', 'music instruments', 'piano', 'harmonium'],
  'art-shop': ['art supplies', 'craft', 'canvas'],
  spa: ['spa', 'massage', 'sauna'],
  mehndi: ['mehndi', 'henna', 'bridal makeup', 'makeup artist'],
  tattoo: ['tattoo', 'piercing'],
  yoga: ['yoga', 'karate', 'taekwondo', 'martial arts', 'dance class', 'boxing'],
  'shoe-repair': ['mochi', 'cobbler', 'shoe repair'],
  kindergarten: ['daycare', 'montessori', 'nursery school', 'preschool', 'kindergarten', 'playgroup'],
  library: ['library', 'reading room'],
  language: ['english course', 'ielts', 'language', 'spoken english', 'arabic class', 'chinese class'],
  'music-school': ['music class', 'art class', 'drawing class', 'singing'],
  'it-training': ['computer course', 'it course', 'coding', 'programming class', 'graphic design course'],
  madrasa: ['quran', 'qari', 'madrasa', 'nazra', 'hifz', 'islamic studies'],
  atm: ['atm', 'cash machine'],
  exchange: ['money exchange', 'currency', 'dollar rate', 'western union', 'remittance', 'jazzcash', 'easypaisa'],
  insurance: ['insurance', 'takaful'],
  accountant: ['accountant', 'tax', 'fbr', 'tax return', 'bookkeeping', 'ca'],
  notary: ['notary', 'stamp paper', 'oath commissioner', 'affidavit'],
  architect: ['architect', 'engineer', 'map design', 'naqsha', 'surveyor', 'structural engineer'],
  'it-company': ['software house', 'software company', 'website', 'app developer', 'it company'],
  marketing: ['marketing', 'advertising', 'signboard', 'flex printing', 'social media agency'],
  consultant: ['consultant', 'consultancy', 'business advisor'],
  employment: ['jobs', 'recruitment', 'manpower', 'overseas employment'],
  coworking: ['coworking', 'shared office', 'office space'],
  visa: ['visa', 'immigration', 'study abroad', 'passport help'],
  ngo: ['ngo', 'charity', 'welfare', 'trust', 'foundation'],
  funeral: ['funeral', 'ghusl', 'kafan', 'burial'],
  storage: ['storage', 'warehouse', 'godown'],
  'repair-shop': ['watch repair', 'repair shop', 'key shop'],
  'event-planner': ['event planner', 'decorator', 'balloon decor', 'birthday party'],
  'tutor-online': ['freelancer', 'online tutor', 'virtual assistant'],
  'bus-station': ['bus', 'bus stand', 'bus terminal', 'daewoo', 'adda'],
  train: ['train', 'railway station', 'metro station'],
  airport: ['airport', 'flights'],
  taxi: ['taxi', 'cab', 'rickshaw', 'tuk tuk'],
  ferry: ['ferry', 'boat'],
  'bike-rental': ['bike rental', 'scooter rental', 'cycle rental'],
  'tour-guide': ['tour guide', 'tour', 'tourist information', 'trip'],
  cargo: ['cargo', 'goods transport', 'loader', 'mazda', 'shehzore', 'logistics'],
  government: ['government office', 'nadra', 'excise', 'municipal', 'city council', 'passport office', 'tehsil'],
  court: ['court', 'kachehri'],
  embassy: ['embassy', 'consulate', 'high commission'],
  fire: ['fire brigade', 'fire station'],
  'post-office': ['post office', 'post', 'stamps'],
  toilets: ['toilet', 'washroom', 'restroom', 'bathroom public'],
  'drinking-water': ['water filter', 'filtration plant', 'drinking water'],
  community: ['community centre', 'community hall'],
  shelter: ['shelter', 'panahgah', 'langar', 'food bank', 'dastarkhwan'],
  cemetery: ['graveyard', 'qabristan', 'cemetery'],
  cinema: ['cinema', 'movie', 'film'],
  museum: ['museum', 'gallery', 'exhibition'],
  attraction: ['sightseeing', 'attraction', 'monument', 'viewpoint', 'tourist spot'],
  zoo: ['zoo', 'theme park', 'amusement park', 'water park', 'aquarium'],
  playground: ['playground', 'kids play', 'play area', 'arcade'],
  'sports-centre': ['sports complex', 'stadium', 'futsal', 'padel', 'squash', 'tennis'],
  swimming: ['swimming', 'pool'],
  cricket: ['cricket ground', 'football ground', 'ground'],
  gaming: ['snooker', 'gaming zone', 'bowling', 'playstation'],
  theatre: ['theatre', 'theater', 'arts council', 'drama'],
  beach: ['beach', 'lake', 'nature', 'hiking', 'trail'],
  'petrol-cng': ['cng', 'lpg', 'gas cylinder', 'gas refill'],
  wifi: ['wifi', 'free wifi', 'internet spot'],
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
