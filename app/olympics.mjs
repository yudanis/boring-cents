/**
 * Olympic gold-medal race data for the Ranking Race template.
 *
 * Source: per-Games medal tables from Wikipedia (CC BY-SA 4.0), compiled as
 * machine-readable JSON by map-news.com. Free, no API key. Results are cached
 * in .data/ so the app still works offline after the first fetch.
 */
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.data');
const CACHE_FILE = path.join(DATA_DIR, 'olympic-medals.json');
const SOURCE_URL = 'https://map-news.com/world-olympic-medals/data/medals.json';
const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const PALETTE = [
  '#c9a227',
  '#d9534f',
  '#4f7cac',
  '#6b3fa0',
  '#7cb342',
  '#d65fa5',
  '#8d5b3e',
  '#4b9aa6',
  '#3d7a4c',
  '#c95b7b',
  '#8e2f45',
  '#274b8f',
  '#9b7fc7',
  '#e08e45',
  '#5b8def',
];

/** NOC code -> ISO 3166-1 alpha-2 for flag emoji rendering. */
const NOC_TO_ISO2 = {
  USA: 'US', GBR: 'GB', CHN: 'CN', FRA: 'FR', ITA: 'IT', GER: 'DE', JPN: 'JP',
  HUN: 'HU', AUS: 'AU', SWE: 'SE', RUS: 'RU', NED: 'NL', KOR: 'KR', FIN: 'FI',
  ROU: 'RO', CUB: 'CU', CAN: 'CA', POL: 'PL', NOR: 'NO', NZL: 'NZ', BUL: 'BG',
  SUI: 'CH', ESP: 'ES', DEN: 'DK', BEL: 'BE', TUR: 'TR', BRA: 'BR', UKR: 'UA',
  KEN: 'KE', GRE: 'GR', RSA: 'ZA', JAM: 'JM', IRI: 'IR', ETH: 'ET', ARG: 'AR',
  CZE: 'CZ', AUT: 'AT', UZB: 'UZ', KAZ: 'KZ', CRO: 'HR', IRL: 'IE', BLR: 'BY',
  MEX: 'MX', THA: 'TH', INA: 'ID', IND: 'IN', SLO: 'SI', EST: 'EE', AZE: 'AZ',
  EGY: 'EG', TPE: 'TW', SRB: 'RS', MAR: 'MA', BAH: 'BS', ALG: 'DZ', POR: 'PT',
  LTU: 'LT', TUN: 'TN', COL: 'CO', UGA: 'UG', ISR: 'IL', DOM: 'DO', PAK: 'PK',
  NGR: 'NG', PHI: 'PH', SVK: 'SK', LAT: 'LV', GEO: 'GE', ARM: 'AM', MGL: 'MN',
  QAT: 'QA', BRN: 'BH', KUW: 'KW', KSA: 'SA', UAE: 'AE', JOR: 'JO', LBN: 'LB',
  SYR: 'SY', IRQ: 'IQ', AFG: 'AF', BAN: 'BD', SRI: 'LK', MYA: 'MM', MAS: 'MY',
  SGP: 'SG', VIE: 'VN', HKG: 'HK', PRK: 'KP', ZIM: 'ZW', ZAM: 'ZM',
  BOT: 'BW', NAM: 'NA', MOZ: 'MZ', ANG: 'AO', CMR: 'CM', SEN: 'SN', CIV: 'CI',
  GHA: 'GH', TAN: 'TZ', BDI: 'BI', RWA: 'RW', COD: 'CD', SUD: 'SD',
  LBA: 'LY', CHI: 'CL', PER: 'PE', VEN: 'VE', ECU: 'EC', URU: 'UY', PAR: 'PY',
  BOL: 'BO', CRC: 'CR', PAN: 'PA', GUA: 'GT', HON: 'HN', ESA: 'SV', NCA: 'NI',
  PUR: 'PR', ISV: 'VI', BER: 'BM', CAY: 'KY', ANT: 'AG', LCA: 'LC', BAR: 'BB',
  GRN: 'GD', SKN: 'KN', TTO: 'TT', SUR: 'SR', GUY: 'GY', FIJ: 'FJ', TGA: 'TO',
  SAM: 'WS', ASA: 'AS', GUM: 'GU', SOL: 'SB', VAN: 'VU', PNG: 'PG', COK: 'CK',
  YEM: 'YE', OMA: 'OM', LIB: 'LR', SLE: 'SL', GAM: 'GM',
  BUR: 'BF', MLI: 'ML', NIG: 'NE', CHA: 'TD', GAB: 'GA', CGO: 'CG', CAF: 'CF',
  TOG: 'TG', BEN: 'BJ', GUI: 'GN', GBS: 'GW', EQG: 'GQ', STP: 'ST', MRI: 'MU',
  SEY: 'SC', MAD: 'MG', COM: 'KM', DJI: 'DJ', SOM: 'SO', ERI: 'ER', SSD: 'SS',
  LES: 'LS', SWZ: 'SZ', MAW: 'MW',
};

const FLAG_BY_NOC = {...NOC_TO_ISO2};

const clean = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
const csvCell = (value) => {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const friendlyError = (message, friendly) => {
  const e = new Error(message);
  e.friendly = friendly || message;
  return e;
};

function readCache() {
  try {
    if (!existsSync(CACHE_FILE)) return null;
    return JSON.parse(readFileSync(CACHE_FILE, 'utf8'));
  } catch {
    return null;
  }
}

async function fetchJsonWithRetry(url, {timeoutMs = 15000, attempts = 4} = {}) {
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'BoringCentsLocal/1.0 (local video studio)',
        },
        signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`HTTP ${res.status}`);
        if (attempt < attempts) {
          await sleep(400 * attempt);
          continue;
        }
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(350 * attempt);
    }
  }
  throw lastError || new Error('Olympic data request timed out.');
}

async function loadOlympicData() {
  const cached = readCache();
  if (cached) {
    try {
      const age = Date.now() - statSync(CACHE_FILE).mtimeMs;
      if (age < CACHE_MAX_AGE_MS) return cached;
    } catch {
      return cached;
    }
  }
  try {
    const data = await fetchJsonWithRetry(SOURCE_URL);
    if (!data || !Array.isArray(data.editions) || !data.medals) {
      throw new Error('Unexpected Olympic data format.');
    }
    try {
      mkdirSync(DATA_DIR, {recursive: true});
      writeFileSync(CACHE_FILE, JSON.stringify(data));
    } catch {
      /* cache optional */
    }
    return data;
  } catch (error) {
    if (cached) return cached;
    throw friendlyError(
      `Could not load Olympic medal data: ${error.message}`,
      'Could not reach the Olympic medal data source (Wikipedia medal tables via map-news.com). Check your internet connection and try again.',
    );
  }
}

const SEASON_PRESETS = {
  summer: {
    label: 'Summer Olympics',
    title: 'Olympic Gold Medal Race: Summer Games',
    disclaimer:
      'Source: Wikipedia Olympic medal tables via map-news.com (CC BY-SA 4.0). Summer Games, cumulative gold medals by NOC; historical teams (e.g. Soviet Union, East Germany) are shown separately.',
  },
  winter: {
    label: 'Winter Olympics',
    title: 'Olympic Gold Medal Race: Winter Games',
    disclaimer:
      'Source: Wikipedia Olympic medal tables via map-news.com (CC BY-SA 4.0). Winter Games, cumulative gold medals by NOC; historical teams are shown separately.',
  },
  all: {
    label: 'All Olympics (Summer + Winter)',
    title: 'All-Time Olympic Gold Medal Race',
    disclaimer:
      'Source: Wikipedia Olympic medal tables via map-news.com (CC BY-SA 4.0). Summer + Winter Games, cumulative gold medals by NOC; historical teams (e.g. Soviet Union, East Germany) are shown separately.',
  },
};

/**
 * Build a cumulative all-time gold-medal bar-chart race from per-Games medal
 * tables. `season` can be "summer", "winter" or "all".
 */
export async function fetchOlympicGoldRanking(options = {}) {
  const season = SEASON_PRESETS[options.season] ? options.season : 'summer';
  const preset = SEASON_PRESETS[season];
  const maxTeams = Math.min(18, Math.max(3, Math.round(Number(options.maxTeams) || 10)));
  const data = await loadOlympicData();

  const editions = data.editions
    .filter((e) => season === 'all' || e.season === season)
    .filter((e) => e && e.id && Number.isFinite(Number(e.year)))
    .sort((a, b) => Number(a.year) - Number(b.year) || String(a.id).localeCompare(String(b.id)));
  if (editions.length === 0) {
    throw friendlyError('No Olympic editions found.', 'No Olympic editions were found for that season.');
  }

  // Summer + Winter share some calendar years (e.g. 1924, 2022), so combine
  // editions by year to keep one CSV column per year.
  const editionsByYear = new Map();
  for (const edition of editions) {
    const year = Number(edition.year);
    if (!editionsByYear.has(year)) editionsByYear.set(year, []);
    editionsByYear.get(year).push(edition);
  }
  const years = [...editionsByYear.keys()].sort((a, b) => a - b);
  const totals = new Map();
  const cumulativeByYear = new Map();
  for (const year of years) {
    for (const edition of editionsByYear.get(year)) {
      const medals = data.medals?.[edition.id] || {};
      for (const [noc, row] of Object.entries(medals)) {
        const gold = Array.isArray(row) ? Number(row[0]) || 0 : 0;
        if (gold <= 0) continue;
        totals.set(noc, (totals.get(noc) || 0) + gold);
      }
    }
    cumulativeByYear.set(year, new Map(totals));
  }

  const selected = [...totals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxTeams)
    .map(([noc, finalGold]) => {
      const team = data.teams?.[noc] || {};
      return {
        noc,
        name: clean(team.name_en || noc),
        flag: FLAG_BY_NOC[noc] || '',
        finalGold,
        kind: team.kind || '',
      };
    });
  if (selected.length === 0) {
    throw friendlyError(
      'No Olympic medal rows found.',
      'No Olympic gold-medal data was found for that season.',
    );
  }

  const entities = selected.map((team) => {
    const values = years.map((year) => {
      const snapshot = cumulativeByYear.get(year);
      return snapshot?.get(team.noc) || 0;
    });
    return {...team, values};
  });

  const csvRows = [
    `name,flag,color,${years.join(',')}`,
    ...entities.map((entity, index) => {
      const color = PALETTE[index % PALETTE.length];
      return [csvCell(entity.name), csvCell(entity.flag), color, ...entity.values.map(String)].join(
        ',',
      );
    }),
  ];

  const leaderAtIndex = (index) =>
    entities
      .map((entity) => ({name: entity.name, value: entity.values[index] || 0}))
      .sort((a, b) => b.value - a.value)[0];
  const lastIndex = years.length - 1;
  const milestoneIndexes = [
    ...new Set(
      years.length <= 4
        ? years.map((_, i) => i)
        : [
            0,
            Math.round(lastIndex / 3),
            Math.round((lastIndex * 2) / 3),
            lastIndex,
          ],
    ),
  ];
  const commentaryLines = [];
  let previousLeader = '';
  milestoneIndexes.forEach((index, position) => {
    const year = years[index];
    const leader = leaderAtIndex(index);
    const valueText = `${leader.value.toLocaleString('en-US')} gold${leader.value === 1 ? '' : 's'}`;
    let line;
    if (leader.name === previousLeader) {
      line =
        position === milestoneIndexes.length - 1
          ? `${leader.name} finishes on top with ${valueText}.`
          : `${leader.name} still leads with ${valueText}.`;
    } else if (position === 0) {
      line = `${leader.name} leads with ${valueText}.`;
    } else if (position === milestoneIndexes.length - 1) {
      line = `${leader.name} takes the all-time lead with ${valueText}.`;
    } else {
      line = `${leader.name} takes the lead with ${valueText}.`;
    }
    commentaryLines.push(`${year}: ${line}`);
    previousLeader = leader.name;
  });

  const title = clean(options.titleOverride) || preset.title;
  const finalLeader = leaderAtIndex(lastIndex);

  return {
    title,
    csv: csvRows.join('\n'),
    commentary: commentaryLines.join('\n'),
    disclaimer: preset.disclaimer,
    unit: 'gold',
    indicator: {
      code: 'OLYMPIC.GOLD',
      label: `Olympic gold medals (${preset.label})`,
      scale: 1,
      unit: 'gold',
    },
    years,
    countries: entities.map((e) => ({name: e.name, flag: e.flag})),
    meta: {
      season,
      editions: editions.length,
      yearStart: years[0],
      yearEnd: years[lastIndex],
      leader: {name: finalLeader.name, gold: finalLeader.value},
      source: 'Wikipedia via map-news.com (CC BY-SA 4.0)',
    },
  };
}
