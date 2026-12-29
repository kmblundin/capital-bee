// Regenerates js/data.js and flags/ from open datasets plus the corrections below.
// Run with: npm install && npm run build:data
const fs = require('fs'), path = require('path');
const countries = require('world-countries');
const cities = require('all-the-cities');
const root = path.join(__dirname, '..');

// Capitals where the source dataset is outdated, abbreviated or needs alternates.
// cap: the answer shown. ok: other names for the same place. at: [lat, lng].
// alt: a different city that is also a valid capital (accepted by name, not from its satellite image).
const FIX = {
  AD: { at: [42.5063, 1.5218] },
  BI: { cap: 'Gitega' },
  BJ: { cap: 'Porto-Novo' },
  BO: { cap: 'Sucre', alt: ['La Paz'] },
  CI: { cap: 'Yamoussoukro' },
  DJ: { cap: 'Djibouti', ok: ['Djibouti City'] },
  FM: { cap: 'Palikir' , at: [6.9172, 158.1589] },
  GQ: { cap: 'Ciudad de la Paz', ok: ['Oyala', 'Djibloho', 'La Paz'], at: [1.5889, 10.8225] },
  GT: { cap: 'Guatemala City', ok: ['Guatemala'] },
  IN: { cap: 'New Delhi', ok: ['Delhi'], at: [28.6143, 77.2100] },
  KI: { cap: 'South Tarawa', ok: ['Tarawa'], at: [1.3300, 172.9780] },
  KW: { ok: ['Kuwait'] },
  LK: { cap: 'Sri Jayawardenepura Kotte', ok: ['Kotte', 'Sri Jayewardenepura Kotte', 'Colombo'], at: [6.8880, 79.9187] },
  LU: { cap: 'Luxembourg', ok: ['Luxembourg City'] },
  MC: { cap: 'Monaco', ok: ['Monaco City', 'Monaco-Ville'], at: [43.7335, 7.4215] },
  MM: { cap: 'Naypyidaw', ok: ['Nay Pyi Taw'], at: [19.7633, 96.1100] },
  MN: { cap: 'Ulaanbaatar', ok: ['Ulan Bator'], at: [47.9185, 106.9176] },
  MX: { ok: ['Mexico', 'Ciudad de Mexico'] },
  NR: { cap: 'Yaren', at: [-0.5470, 166.9170] },
  PA: { ok: ['Panama'] },
  PS: { cap: 'Ramallah', alt: ['East Jerusalem', 'Jerusalem'], at: [31.9038, 35.2034] },
  PW: { cap: 'Ngerulmud', ok: ['Melekeok'], at: [7.5006, 134.6242] },
  SG: { cap: 'Singapore', at: [1.2850, 103.8520] },
  SM: { cap: 'San Marino', ok: ['City of San Marino'] },
  SZ: { cap: 'Mbabane', alt: ['Lobamba'] },
  TV: { cap: 'Funafuti' , at: [-8.5210, 179.1965] },
  US: { cap: 'Washington, D.C.', ok: ['Washington', 'Washington DC'], at: [38.8895, -77.0230] },
  VA: { cap: 'Vatican City', ok: ['Vatican'], at: [41.9026, 12.4530] },
  ZA: { cap: 'Pretoria', ok: ['Tshwane'], alt: ['Cape Town', 'Bloemfontein'] },
  BR: { at: [-15.7930, -47.8800] },
  EG: { at: [30.0460, 31.2300] },
  AU: { at: [-35.2950, 149.1270] },
  FR: { at: [48.8580, 2.3200] },
  GB: { at: [51.5030, -0.1000] },
  UA: { ok: ['Kiev'] },
  KZ: { ok: ['Nur-Sultan'], at: [51.1282, 71.4300] },
  GD: { ok: ['Saint George'], at: [12.0530, -61.7520] },
  DZ: { at: [36.7700, 3.0600] },
  TD: { ok: ['Ndjamena'] },
  MH: { at: [7.1040, 171.3790] },
  MV: { ok: ['Male'], at: [4.1752, 73.5093] },
  MT: { at: [35.8980, 14.5130] },
  TT: { ok: ['Port-of-Spain'] },
  SA: { ok: ['Riyad'] },
};
const NAME_OK = {
  US: ['USA', 'United States of America', 'America'], GB: ['UK', 'Great Britain', 'Britain'],
  AE: ['UAE', 'Emirates'], CD: ['Democratic Republic of the Congo', 'DRC', 'Congo-Kinshasa', 'Congo Kinshasa', 'Democratic Republic of Congo'],
  CG: ['Republic of the Congo', 'Congo', 'Congo-Brazzaville', 'Congo Brazzaville', 'Republic of Congo'], CI: ["Cote d'Ivoire"], CZ: ['Czech Republic'],
  CV: ['Cabo Verde'], SZ: ['Swaziland'], TL: ['East Timor'], TR: ['Turkey'], MM: ['Burma'],
  MK: ['Macedonia'], VA: ['Vatican', 'Holy See'], KR: ['Korea', 'Republic of Korea'], KP: ['DPRK'],
  CF: ['CAR'], BA: ['Bosnia'], ST: ['Sao Tome'], VC: ['St Vincent', 'St Vincent and the Grenadines', 'Saint Vincent'],
  KN: ['St Kitts and Nevis', 'St Kitts', 'Saint Kitts'], LC: ['St Lucia'], AG: ['Antigua'], TT: ['Trinidad'],
  FM: ['Federated States of Micronesia', 'FSM'], BS: ['The Bahamas'], GM: ['The Gambia'], NL: ['Holland', 'The Netherlands'],
  PG: ['PNG'], BN: ['Brunei Darussalam'], PS: ['State of Palestine'], CN: ["People's Republic of China"], RU: ['Russian Federation'],
};
// The dataset lags on these, or lists a secondary currency first.
const CUR = { BG: 'euro', PS: 'shekel', VE: 'bolívar', ZW: 'dollar' };
const NAME = { CG: 'Republic of the Congo', CD: 'DR Congo' };

// 1 = opening rounds, 3 = championship rounds, everything else = 2.
const T1 = 'US CA MX BR AR CL PE CO CU GB IE FR ES PT DE IT GR AT CH BE NL DK SE NO FI PL HU CZ UA RU TR EG KE ZA MA NG ET GH CN JP KR KP IN PK IR IQ IL SA AE TH VN PH ID MY SG AU NZ IS JM QA AF RO'.split(' ');
const T3 = 'AG BB BF BI BJ BN BT CF CV DJ DM ER FM GD GM GN GQ GW KG KI KM KN LC LI LS MH MR MU MV MW NR PW SB SC SL SM SR ST SZ TG TJ TL TM TO TV VC VU WS BZ TD MM LK'.split(' ');

// Handles worth remembering: shown after you answer.
const NOTES = {
  AF: 'This is the flag the UN still flies. The Taliban government uses a white one with black script.',
  AU: 'Purpose-built as a compromise between rivals Sydney and Melbourne.',
  BI: 'Took over from Bujumbura as political capital in 2019.',
  BJ: 'Porto-Novo is official; the government mostly works from Cotonou.',
  BO: 'Sucre is the constitutional capital; La Paz is the seat of government. Either is accepted.',
  BR: 'From above, the central plan looks like an airplane.',
  CA: 'Not Toronto. Ottawa sits on the Ontario–Quebec border.',
  CG: 'Brazzaville and Kinshasa face each other across the Congo River.',
  CD: 'Kinshasa and Brazzaville face each other across the Congo River.',
  CI: 'Yamoussoukro is official; Abidjan is the economic hub.',
  ET: 'The name means “new flower” in Amharic.',
  GQ: 'New in January 2026: a decree moved the capital here from Malabo. Older sources still say Malabo.',
  GW: 'Bissau is in Guinea-Bissau. Conakry is in Guinea.',
  GN: 'Conakry is in Guinea. Bissau is in Guinea-Bissau.',
  GY: 'Georgetown, Guyana. George Town, two words, is in the Cayman Islands.',
  ID: 'Still Jakarta: Nusantara, on Borneo, awaits a presidential decree. The flag matches Monaco’s but is wider.',
  IL: 'Israel’s declared capital and seat of government. Its status is disputed, and most embassies are in Tel Aviv.',
  KZ: 'Called Nur-Sultan from 2019 to 2022, then Astana again. The name simply means “capital”.',
  LK: 'Kotte is the official capital and seat of parliament, beside Colombo. Either is accepted.',
  LR: 'Named after U.S. president James Monroe.',
  MC: 'The flag matches Indonesia’s apart from its proportions.',
  MD: 'Moldova’s flag is Romania’s tricolor with an eagle shield.',
  MM: 'Replaced Yangon in the mid-2000s.',
  MN: 'The coldest national capital by average annual temperature.',
  NG: 'Replaced Lagos in 1991.',
  NP: 'The only national flag that isn’t a rectangle or square.',
  NR: 'Nauru has no official capital. Yaren, home of parliament, is the usual answer.',
  NZ: 'The southernmost capital of a sovereign state. Not Auckland.',
  PK: 'Purpose-built in the 1960s to replace Karachi.',
  PS: 'Ramallah is the administrative center; Palestine claims East Jerusalem as its capital. Either is accepted.',
  PW: 'Among the least populous capitals of any country.',
  PY: 'The only national flag whose two sides carry different emblems.',
  RO: 'Almost identical to Chad’s flag; Chad’s blue is slightly darker.',
  TD: 'Almost identical to Romania’s flag; Chad’s blue is slightly darker.',
  SZ: 'Mbabane is the administrative capital, Lobamba the royal and legislative one. Either is accepted.',
  TR: 'Not Istanbul. Ankara became capital in 1923.',
  TZ: 'Dodoma is official; Dar es Salaam is the largest city.',
  ZA: 'Three capitals: Pretoria (executive), Cape Town (legislative), Bloemfontein (judicial). Any is accepted.',
  IS: 'The northernmost capital of a sovereign state.',
  EC: 'The highest constitutional capital, at about 2,850 m.',
  LV: 'Baltics, north to south: Tallinn, Riga, Vilnius.',
  EE: 'Baltics, north to south: Tallinn, Riga, Vilnius.',
  LT: 'Baltics, north to south: Tallinn, Riga, Vilnius.',
  SK: 'Sits right on the borders with Austria and Hungary.',
  SI: 'Slovenia: Ljubljana. Slovakia: Bratislava.',
  DM: 'Dominica: Roseau. Dominican Republic: Santo Domingo.',
  DO: 'Dominican Republic: Santo Domingo. Dominica: Roseau.',
  VC: 'Kingstown here; Kingston is in Jamaica.',
  JM: 'Kingston here; Kingstown is in Saint Vincent and the Grenadines.',
  SS: 'Capital of the newest UN member, which joined in 2011.',
  SY: 'The flag with three red stars replaced the Assad-era one after December 2024.',
  VA: 'The smallest country in the world is its own capital.',
  CH: 'Not Zurich or Geneva. Bern is formally the “federal city”.',
  MA: 'Not Casablanca or Marrakesh.',
  US: 'Look for the National Mall between the Capitol and the Potomac.',
  VN: 'Not Ho Chi Minh City.',
  BZ: 'Built inland after a 1961 hurricane wrecked Belize City.',
  MW: 'Replaced Zomba as capital in 1975.',
  KP: 'In 2026 North Korea made its flag shorter than the old 1:2 shape.',
};

// Extra satellite-only cities: [name, country, lat, lng, difficulty, accepted, region]
const EXTRA = [
  ['New York', 'US', 40.7300, -73.9900, 1, ['New York City', 'NYC', 'Manhattan']], ['San Francisco', 'US', 37.7750, -122.4500, 1, ['SF']],
  ['New Orleans', 'US', 29.9550, -90.0700, 2], ['Chicago', 'US', 41.8800, -87.6200, 2], ['Miami', 'US', 25.7800, -80.1700, 2, ['Miami Beach']],
  ['Las Vegas', 'US', 36.1200, -115.1700, 2, ['Vegas']], ['Honolulu', 'US', 21.2850, -157.8350, 2, ['Waikiki']],
  ['Vancouver', 'CA', 49.2900, -123.1250, 1], ['Montreal', 'CA', 45.5100, -73.5700, 2], ['Rio de Janeiro', 'BR', -22.9500, -43.1800, 1, ['Rio']],
  ['Istanbul', 'TR', 41.0200, 28.9900, 1], ['Venice', 'IT', 45.4370, 12.3350, 1, ['Venezia']], ['Barcelona', 'ES', 41.3930, 2.1700, 1],
  ['Saint Petersburg', 'RU', 59.9450, 30.3150, 2, ['St Petersburg']], ['Hamburg', 'DE', 53.5450, 9.9900, 3], ['Palmanova', 'IT', 45.9054, 13.3100, 3],
  ['Dubai', 'AE', 25.1200, 55.1400, 1], ['Mumbai', 'IN', 18.9450, 72.8300, 2, ['Bombay']], ['Kolkata', 'IN', 22.5700, 88.3450, 3, ['Calcutta']],
  ['Shanghai', 'CN', 31.2400, 121.4950, 2], ['Hong Kong', 'CN', 22.2950, 114.1700, 1], ['Osaka', 'JP', 34.6850, 135.4900, 3],
  ['Busan', 'KR', 35.1000, 129.0400, 3, ['Pusan']], ['Ho Chi Minh City', 'VN', 10.7750, 106.7050, 2, ['Saigon']], ['Karachi', 'PK', 24.8300, 66.9900, 3],
  ['Sydney', 'AU', -33.8560, 151.2150, 1], ['Melbourne', 'AU', -37.8200, 144.9600, 2], ['Auckland', 'NZ', -36.8450, 174.7700, 2],
  ['Cape Town', 'ZA', -33.9300, 18.4200, 1], ['Lagos', 'NG', 6.4500, 3.4000, 2], ['Alexandria', 'EG', 31.2050, 29.9000, 2],
  ['Casablanca', 'MA', 33.6000, -7.6200, 3], ['Mombasa', 'KE', -4.0550, 39.6700, 3], ['Abidjan', 'CI', 5.3200, -4.0200, 3],
  ['Medellín', 'CO', 6.2450, -75.5750, 3], ['Guayaquil', 'EC', -2.1950, -79.8800, 3],
];

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const chosen = countries.filter(c => c.unMember || ['VA', 'PS', 'XK', 'TW'].includes(c.cca2));
const nameOf = Object.fromEntries(countries.map(c => [c.cca3, NAME[c.cca2] || c.name.common]));
const REGION = c => c.region === 'Americas' ? (c.subregion === 'South America' ? 'South America' : 'North America') : c.region;
const problems = [];

const out = chosen.map(c => {
  const f = FIX[c.cca2] || {}, cap = f.cap || c.capital[0];
  let at = f.at;
  if (!at) {
    const near = cities.filter(x => x.country === c.cca2);
    const hit = near.filter(x => [x.name, ...String(x.altName || '').split(',')].some(n => plain(n) === plain(cap)) || (x.featureCode === 'PPLC' && plain(x.name).includes(plain(cap).slice(0, 5))))
      .sort((a, b) => (b.featureCode === 'PPLC') - (a.featureCode === 'PPLC') || b.population - a.population)[0];
    if (!hit) { problems.push(`${c.cca2} ${cap}: no coordinates; PPLC=${near.filter(x => x.featureCode === 'PPLC').map(x => x.name)}`); at = [0, 0]; }
    else { at = [hit.loc.coordinates[1], hit.loc.coordinates[0]]; if (hit.featureCode !== 'PPLC') problems.push(`${c.cca2} ${cap}: matched ${hit.featureCode} ${hit.name}`); }
  }
  const cur = Object.values(c.currencies || {})[0];
  return {
    id: c.cca2, name: NAME[c.cca2] || c.name.common, ok: NAME_OK[c.cca2] || [],
    cap, capOk: f.ok || [], ...(f.alt ? { alt: f.alt } : {}), at: at.map(n => +n.toFixed(4)),
    region: REGION(c), tier: T1.includes(c.cca2) ? 1 : T3.includes(c.cca2) ? 3 : 2,
    cur: CUR[c.cca2] ? CUR[c.cca2] : cur && cur.name ? cur.name.split(' ').pop().toLowerCase() : 'dollar',
    lang: Object.values(c.languages || {}).slice(0, 3),
    nb: (c.borders || []).map(b => nameOf[b]).filter(Boolean), land: c.landlocked, area: Math.round(c.area),
    ...(NOTES[c.cca2] ? { note: NOTES[c.cca2] } : {}),
  };
}).sort((a, b) => a.name.localeCompare(b.name));

const byId = Object.fromEntries(out.map(c => [c.id, c]));
const extra = EXTRA.map(([cap, cc, lat, lng, tier, capOk]) => ({ id: 'X-' + plain(cap), of: cc, name: byId[cc].name, cap, capOk: capOk || [], at: [lat, lng], region: byId[cc].region, tier }));
const row = x => '  ' + JSON.stringify(x);
fs.writeFileSync(path.join(root, 'js/data.js'),
  `// Generated by scripts/build-data.js. Edit that file, not this one.\nconst COUNTRIES = [\n${out.map(row).join(',\n')}\n];\nconst EXTRA_CITIES = [\n${extra.map(row).join(',\n')}\n];\nif (typeof module !== 'undefined') module.exports = { COUNTRIES, EXTRA_CITIES };\n`);
const flagDir = path.join(path.dirname(require.resolve('flag-icons/package.json')), 'flags/4x3');
for (const c of out) fs.copyFileSync(path.join(flagDir, c.id.toLowerCase() + '.svg'), path.join(root, 'flags', c.id.toLowerCase() + '.svg'));
console.log(out.length, 'countries,', extra.length, 'extra cities');
problems.forEach(p => console.log('CHECK', p));
