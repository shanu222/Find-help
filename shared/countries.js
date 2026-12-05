// Country-specific behaviour: currency, distance units, clock, week start, local category names.
// Used by the web app (formatting) and the server (validating the country sent with a listing).

// ISO 3166 country -> ISO 4217 currency. Countries not listed fall back to USD.
const CUR = 'AD:EUR AE:AED AF:AFN AG:XCD AI:XCD AL:ALL AM:AMD AO:AOA AR:ARS AS:USD AT:EUR AU:AUD AW:AWG AX:EUR AZ:AZN BA:BAM BB:BBD BD:BDT BE:EUR BF:XOF BG:BGN BH:BHD BI:BIF BJ:XOF BL:EUR BM:BMD BN:BND BO:BOB BQ:USD BR:BRL BS:BSD BT:BTN BW:BWP BY:BYN BZ:BZD '
  + 'CA:CAD CC:AUD CD:CDF CF:XAF CG:XAF CH:CHF CI:XOF CK:NZD CL:CLP CM:XAF CN:CNY CO:COP CR:CRC CU:CUP CV:CVE CW:ANG CX:AUD CY:EUR CZ:CZK DE:EUR DJ:DJF DK:DKK DM:XCD DO:DOP DZ:DZD EC:USD EE:EUR EG:EGP EH:MAD ER:ERN ES:EUR ET:ETB FI:EUR FJ:FJD FK:FKP FM:USD FO:DKK FR:EUR '
  + 'GA:XAF GB:GBP GD:XCD GE:GEL GF:EUR GG:GBP GH:GHS GI:GIP GL:DKK GM:GMD GN:GNF GP:EUR GQ:XAF GR:EUR GT:GTQ GU:USD GW:XOF GY:GYD HK:HKD HN:HNL HR:EUR HT:HTG HU:HUF ID:IDR IE:EUR IL:ILS IM:GBP IN:INR IO:USD IQ:IQD IR:IRR IS:ISK IT:EUR JE:GBP JM:JMD JO:JOD JP:JPY '
  + 'KE:KES KG:KGS KH:KHR KI:AUD KM:KMF KN:XCD KP:KPW KR:KRW KW:KWD KY:KYD KZ:KZT LA:LAK LB:LBP LC:XCD LI:CHF LK:LKR LR:LRD LS:LSL LT:EUR LU:EUR LV:EUR LY:LYD MA:MAD MC:EUR MD:MDL ME:EUR MF:EUR MG:MGA MH:USD MK:MKD ML:XOF MM:MMK MN:MNT MO:MOP MP:USD MQ:EUR MR:MRU MS:XCD MT:EUR MU:MUR MV:MVR MW:MWK MX:MXN MY:MYR MZ:MZN '
  + 'NA:NAD NC:XPF NE:XOF NF:AUD NG:NGN NI:NIO NL:EUR NO:NOK NP:NPR NR:AUD NU:NZD NZ:NZD OM:OMR PA:PAB PE:PEN PF:XPF PG:PGK PH:PHP PK:PKR PL:PLN PM:EUR PR:USD PS:ILS PT:EUR PW:USD PY:PYG QA:QAR RE:EUR RO:RON RS:RSD RU:RUB RW:RWF '
  + 'SA:SAR SB:SBD SC:SCR SD:SDG SE:SEK SG:SGD SH:SHP SI:EUR SK:EUR SL:SLE SM:EUR SN:XOF SO:SOS SR:SRD SS:SSP ST:STN SV:USD SX:ANG SY:SYP SZ:SZL TC:USD TD:XAF TG:XOF TH:THB TJ:TJS TK:NZD TL:USD TM:TMT TN:TND TO:TOP TR:TRY TT:TTD TV:AUD TW:TWD TZ:TZS '
  + 'UA:UAH UG:UGX US:USD UY:UYU UZ:UZS VA:EUR VC:XCD VE:VES VG:USD VI:USD VN:VND VU:VUV WF:XPF WS:WST XK:EUR YE:YER YT:EUR ZA:ZAR ZM:ZMW ZW:USD';
export const CURRENCY = Object.fromEntries(CUR.split(' ').map((p) => p.split(':')));
export const COUNTRY_CODES = Object.keys(CURRENCY).sort();
export const isCountry = (cc) => typeof cc === 'string' && Object.prototype.hasOwnProperty.call(CURRENCY, cc.toUpperCase());

// Road distances in miles.
const MILES = new Set(['US', 'GB', 'LR', 'MM']);

// Region groups that call some services by local names.
const SOUTH_ASIA = new Set(['PK', 'IN', 'BD', 'NP', 'LK']);
const NORTH_AMERICA = new Set(['US', 'CA', 'PR']);
const UK_STYLE = new Set(['GB', 'IE', 'AU', 'NZ', 'ZA']);
const GULF = new Set(['AE', 'SA', 'QA', 'KW', 'OM', 'BH']);
const NAMES = {
  southAsia: { fuel: 'Petrol pump', property: 'Property dealer', beauty: 'Beauty parlour', tuition: 'Tuition & academy', 'mobile-repair': 'Mobile repair', butcher: 'Meat & chicken', movers: 'Movers & shifting', cleaner: 'Cleaning & maid', mason: 'Mason & builder', cafe: 'Café & tea', 'bike-repair': 'Bike repair' },
  gulf: { fuel: 'Petrol station', 'mobile-repair': 'Mobile repair', cleaner: 'Cleaning & maid', property: 'Real estate broker', tuition: 'Tutoring & institute' },
  northAmerica: { fuel: 'Gas station', tyres: 'Tire shop', cafe: 'Coffee shop', 'ac-repair': 'HVAC & appliance repair', courier: 'Shipping & post office', 'car-rental': 'Car rental', 'bike-repair': 'Bike & motorcycle repair', grocery: 'Grocery store', pharmacy: 'Pharmacy & drugstore', butcher: 'Butcher & meat', clothes: 'Clothing store' },
  uk: { fuel: 'Petrol station', tyres: 'Tyre fitter', property: 'Estate agent', cafe: 'Café', pharmacy: 'Chemist & pharmacy', courier: 'Post office & courier', grocery: 'Supermarket & grocer' },
};
const POPULAR = {
  southAsia: ['electrician', 'plumber', 'restaurant', 'hotel', 'car-wash', 'mechanic', 'pharmacy', 'clinic', 'grocery', 'barber', 'ac-repair', 'tuition'],
  gulf: ['restaurant', 'hotel', 'car-wash', 'mechanic', 'pharmacy', 'clinic', 'grocery', 'barber', 'ac-repair', 'electrician', 'plumber', 'laundry'],
  world: ['restaurant', 'cafe', 'hotel', 'pharmacy', 'clinic', 'grocery', 'mechanic', 'car-wash', 'plumber', 'electrician', 'barber', 'cleaner'],
};
function regionOf(cc) {
  if (SOUTH_ASIA.has(cc)) return 'southAsia';
  if (GULF.has(cc)) return 'gulf';
  if (NORTH_AMERICA.has(cc)) return 'northAmerica';
  if (UK_STYLE.has(cc)) return 'uk';
  return 'world';
}

const flagOf = (cc) => (cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌍');
let regionNames = null;
export function countryName(cc) {
  if (!cc) return 'Worldwide';
  try { regionNames = regionNames || new Intl.DisplayNames(['en'], { type: 'region' }); return regionNames.of(cc) || cc; } catch (e) { return cc; }
}

/** Everything the app changes for one country. */
export function countryProfile(cc) {
  cc = isCountry(cc) ? cc.toUpperCase() : '';
  const region = cc ? regionOf(cc) : 'world';
  let lang = 'en'; let hour12 = true; let firstDay = 1;
  if (cc) {
    try {
      const l = new Intl.Locale('und-' + cc).maximize(); lang = l.language;
      const loc = new Intl.Locale(`${lang}-${cc}`);
      const wi = typeof loc.getWeekInfo === 'function' ? loc.getWeekInfo() : loc.weekInfo; if (wi && wi.firstDay) firstDay = wi.firstDay;
    } catch (e) { /* older browsers: keep defaults */ }
    try { hour12 = !/^h2[34]$/.test(new Intl.DateTimeFormat(`${lang}-${cc}`, { hour: 'numeric' }).resolvedOptions().hourCycle || 'h12'); } catch (e) { /* keep default */ }
  }
  const currency = CURRENCY[cc] || 'USD';
  let symbol = '$';
  try { symbol = new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency').value; } catch (e) { /* keep $ */ }
  return {
    cc, name: countryName(cc), flag: flagOf(cc), region, lang, currency, symbol, hour12,
    firstDay, // 1 = Monday ... 7 = Sunday
    miles: MILES.has(cc), popular: POPULAR[region] || POPULAR.world, names: NAMES[region] || {},
  };
}
