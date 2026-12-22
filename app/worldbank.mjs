/**
 * World Bank Open Data fetcher for the Ranking Race template.
 * Free, no API key. Converts World Bank indicator data into the app's
 * ranking CSV format (name, flag, color, year columns) + suggested
 * title / commentary / source note.
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.data');
const CATALOG_CACHE = path.join(DATA_DIR, 'worldbank-indicators.json');
const WB_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'BoringCentsLocal/1.0 (local video studio)',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The World Bank API occasionally accepts a connection and then stalls.
 * A fresh request usually succeeds immediately, so retry quickly with a
 * short timeout instead of waiting 45s on a hung socket.
 */
async function fetchWorldBankJson(url, {timeoutMs = 12000, attempts = 4} = {}) {
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(url, {
        headers: WB_HEADERS,
        signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`HTTP ${res.status}`);
        if (attempt < attempts) {
          await sleep(350 * attempt);
          continue;
        }
        return {res, data: null};
      }
      let data = null;
      try {
        data = await res.json();
      } catch {
        /* ignore non-JSON body */
      }
      return {res, data};
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(300 * attempt);
    }
  }
  throw lastError || new Error('World Bank request timed out.');
}

/** Curated topic ideas for the Ranking Race template — click one to auto-fetch data. */
export const RANKING_TOPICS = [
  {
    id: 'olympic-gold-summer',
    label: 'Olympic gold medals: Summer Games',
    hint: 'Cumulative gold medals by country · 1896–2024',
    source: 'olympics',
    season: 'summer',
  },
  {
    id: 'olympic-gold-all',
    label: 'Olympic gold medals: Summer + Winter',
    hint: 'All-time gold medals by country · 1896–2026',
    source: 'olympics',
    season: 'all',
  },
  {
    id: 'gdp-top10',
    label: 'GDP race: Top 10 economies',
    hint: 'GDP (current US$, billions) · 1990–2024',
    indicator: 'NY.GDP.MKTP.CD',
    countries: 'USA,CHN,JPN,DEU,IND,GBR,FRA,ITA,CAN,BRA',
    startYear: 1990,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'gdp-per-capita-europe',
    label: 'GDP per capita race: Europe',
    hint: 'GDP per capita (current US$) · 1980–2024',
    indicator: 'NY.GDP.PCAP.CD',
    countries: 'DEU,GBR,FRA,ITA,ESP,NLD,POL,CHE,SWE,NOR',
    startYear: 1980,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'population-asia',
    label: 'Population race: Asia',
    hint: 'Population · 1960–2024',
    indicator: 'SP.POP.TOTL',
    countries: 'CHN,JPN,IND,KOR,IDN,THA,VNM,MYS,PHL,SGP',
    startYear: 1960,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'inflation-g7',
    label: 'Inflation rollercoaster: G7',
    hint: 'Inflation (annual %) · 1970–2024',
    indicator: 'FP.CPI.TOTL.ZG',
    countries: 'USA,JPN,DEU,GBR,FRA,ITA,CAN',
    startYear: 1970,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'population-africa',
    label: 'Population race: Africa',
    hint: 'Population · 1960–2024',
    indicator: 'SP.POP.TOTL',
    countries: 'NGA,ETH,EGY,COD,ZAF,TZA,KEN,GHA,DZA,MAR',
    startYear: 1960,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'savings-asia',
    label: 'Savings rate race: Asia',
    hint: 'Gross savings (% of GDP) · 1990–2024',
    indicator: 'NY.GNS.ICTR.ZS',
    countries: 'CHN,JPN,IND,KOR,IDN,THA,VNM,MYS,PHL,SGP',
    startYear: 1990,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'remittances',
    label: 'Remittances race: top receivers',
    hint: 'Personal remittances received (US$ billions) · 1990–2024',
    indicator: 'BX.TRF.PWKR.CD.DT',
    countries: 'IND,CHN,MEX,PHL,EGY,PAK,NGA,VNM,BGD,GTM',
    startYear: 1990,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'fdi-asean',
    label: 'Foreign investment race: ASEAN',
    hint: 'FDI net inflows (US$ billions) · 1990–2024',
    indicator: 'BX.KLT.DINV.CD.WD',
    countries: 'IDN,THA,VNM,MYS,PHL,SGP,KHM,LAO,MMR',
    startYear: 1990,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'stock-g7',
    label: 'Stock market boom: G7',
    hint: 'Stock market capitalization (% of GDP) · 2000–2024',
    indicator: 'CM.MKT.LCAP.GD.ZS',
    countries: 'USA,JPN,DEU,GBR,FRA,ITA,CAN',
    startYear: 2000,
    endYear: 2024,
    yearCount: 8,
  },
  {
    id: 'brics-gdp',
    label: 'GDP race: BRICS',
    hint: 'GDP (current US$, billions) · 1990–2024',
    indicator: 'NY.GDP.MKTP.CD',
    countries: 'BRA,RUS,IND,CHN,ZAF',
    startYear: 1990,
    endYear: 2024,
    yearCount: 8,
  },
];

export const WORLD_BANK_INDICATORS = [
  {code: 'NY.GDP.MKTP.CD', label: 'GDP (current US$)', scale: 1e9, unit: 'B'},
  {code: 'NY.GDP.PCAP.CD', label: 'GDP per capita (current US$)', scale: 1, unit: 'USD'},
  {code: 'SP.POP.TOTL', label: 'Population', scale: 1, unit: ''},
  {code: 'FP.CPI.TOTL.ZG', label: 'Inflation, consumer prices (annual %)', scale: 1, unit: '%'},
  {code: 'NY.GNS.ICTR.ZS', label: 'Gross savings (% of GDP)', scale: 1, unit: '%'},
  {code: 'GC.DOD.TOTL.GD.ZS', label: 'Central government debt (% of GDP)', scale: 1, unit: '%'},
  {
    code: 'BX.TRF.PWKR.CD.DT',
    label: 'Personal remittances received (current US$)',
    scale: 1e9,
    unit: 'B',
  },
  {
    code: 'BX.KLT.DINV.CD.WD',
    label: 'Foreign direct investment, net inflows (current US$)',
    scale: 1e9,
    unit: 'B',
  },
  {code: 'CM.MKT.LCAP.GD.ZS', label: 'Stock market capitalization (% of GDP)', scale: 1, unit: '%'},
];

const INDICATORS = Object.fromEntries(
  WORLD_BANK_INDICATORS.map((indicator) => [indicator.code, indicator]),
);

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
  '#2e8b7a',
  '#b56576',
  '#6d597a',
  '#8ac926',
  '#cc5803',
];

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

function parseCountryCodes(input) {
  const raw = String(input ?? '')
    .toUpperCase()
    .split(/[,\s;]+/)
    .map((c) => c.trim())
    .filter(Boolean);
  const seen = new Set();
  const codes = [];
  for (const code of raw) {
    if (!/^[A-Z0-9]{2,4}$/.test(code)) continue;
    if (seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
    if (codes.length >= 30) break;
  }
  return codes;
}

function sampleYears(start, end, count) {
  const span = end - start;
  if (span <= 0) return [start];
  const cols = Math.min(Math.max(2, count), 15, span + 1);
  if (cols >= span + 1) {
    return Array.from({length: span + 1}, (_, i) => start + i);
  }
  const years = [];
  for (let i = 0; i < cols; i++) {
    const year = Math.round(start + (i / (cols - 1)) * span);
    if (!years.includes(year)) years.push(year);
  }
  return years;
}

function formatNumber(n) {
  const v = Number(n) || 0;
  const rounded = Math.abs(v - Math.round(v)) < 0.005 ? Math.round(v) : Math.round(v * 100) / 100;
  return rounded.toLocaleString('en-US', {maximumFractionDigits: 2});
}

const formatWithUnit = (value, unit) => {
  const n = formatNumber(value);
  if (!unit) return n;
  return unit === '%' ? `${n}%` : `${n} ${unit}`;
};

const valueAtYear = (values, years, year) => {
  if (values.length === 0) return 0;
  if (year <= years[0]) return values[0];
  if (year >= years[years.length - 1]) return values[values.length - 1];
  for (let i = 0; i < years.length - 1; i++) {
    if (year >= years[i] && year <= years[i + 1]) {
      const t = years[i + 1] === years[i] ? 0 : (year - years[i]) / (years[i + 1] - years[i]);
      return values[i] + (values[i + 1] - values[i]) * t;
    }
  }
  return values[values.length - 1];
};

/** Fetch World Bank WDI data and format it for the Ranking Race template. */
export async function fetchWorldBankRanking(options = {}) {
  const countries = parseCountryCodes(options.countries);
  if (countries.length === 0) {
    throw friendlyError(
      'No valid country codes.',
      'Enter World Bank country codes (ISO3, e.g. USA, CHN, JPN) separated by commas.',
    );
  }
  const indicatorCode = String(options.customIndicator || options.indicator || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9.]{2,30}$/.test(indicatorCode)) {
    throw friendlyError(
      'Invalid indicator code.',
      'Choose an indicator or enter a valid World Bank indicator code (e.g. NY.GDP.MKTP.CD).',
    );
  }
  let startYear = Math.round(Number(options.startYear) || 1990);
  let endYear = Math.round(Number(options.endYear) || new Date().getFullYear() - 1);
  startYear = Math.min(2100, Math.max(1960, startYear));
  endYear = Math.min(2100, Math.max(1960, endYear));
  if (startYear > endYear) [startYear, endYear] = [endYear, startYear];
  const yearCount = Math.min(15, Math.max(2, Math.round(Number(options.yearCount) || 8)));
  const years = sampleYears(startYear, endYear, yearCount);

  const url = new URL(
    `https://api.worldbank.org/v2/country/${encodeURIComponent(
      countries.join(';'),
    )}/indicator/${encodeURIComponent(indicatorCode)}`,
  );
  url.searchParams.set('format', 'json');
  url.searchParams.set('date', `${startYear}:${endYear}`);
  url.searchParams.set('per_page', '20000');

  let res;
  let data = null;
  try {
    ({res, data} = await fetchWorldBankJson(url));
  } catch (error) {
    throw friendlyError(
      `Could not reach World Bank: ${error.message}`,
      'Could not reach the World Bank API (it kept timing out). Please try again — retrying after a few seconds usually works.',
    );
  }
  if (!res.ok) {
    throw friendlyError(
      `World Bank returned HTTP ${res.status}`,
      'The World Bank API rejected that request. Check the indicator code, country codes and years.',
    );
  }
  if (!Array.isArray(data) || !Array.isArray(data[1])) {
    const apiMessage = Array.isArray(data?.[0]?.message)
      ? data[0].message.map((m) => m?.value || m).join(' ')
      : data?.message || '';
    throw friendlyError(
      `World Bank error: ${apiMessage || 'unexpected response'}`,
      apiMessage
        ? `World Bank says: ${apiMessage}`
        : 'World Bank returned no data. Try another indicator, country list or year range.',
    );
  }

  const byCountry = new Map();
  for (const row of data[1]) {
    const value = row?.value;
    const year = Number(row?.date);
    const cid = clean(row?.countryiso3code || row?.country?.id || '');
    if (value === null || value === undefined || !cid || !Number.isFinite(year)) continue;
    const num = Number(value);
    if (!Number.isFinite(num)) continue;
    const iso2Raw = clean(row?.country?.id || row?.country?.iso2Code || '');
    const iso2 = /^[A-Za-z]{2}$/.test(iso2Raw) ? iso2Raw.toUpperCase() : '';
    if (!byCountry.has(cid)) {
      byCountry.set(cid, {
        id: cid,
        name: clean(row.country?.value || cid),
        iso2,
        points: new Map(),
      });
    }
    byCountry.get(cid).points.set(year, num);
  }

  const entities = [];
  for (const country of byCountry.values()) {
    const pointYears = [...country.points.keys()].sort((a, b) => a - b);
    if (pointYears.length === 0) continue;
    const values = years.map((year) => {
      // Use the closest known point (previous first, else next) so gaps don't
      // create artificial zero-drops in the race.
      let chosen = null;
      for (let i = pointYears.length - 1; i >= 0; i--) {
        if (pointYears[i] <= year) {
          chosen = pointYears[i];
          break;
        }
      }
      if (chosen === null) {
        for (const py of pointYears) {
          if (py >= year) {
            chosen = py;
            break;
          }
        }
      }
      return chosen === null ? 0 : country.points.get(chosen);
    });
    if (values.every((v) => !Number.isFinite(v))) continue;
    entities.push({
      id: country.id,
      name: country.name,
      flag: /^[A-Za-z]{2}$/.test(country.iso2) ? country.iso2.toUpperCase() : '',
      rawValues: values,
      latestRaw: values[values.length - 1],
    });
  }

  if (entities.length === 0) {
    throw friendlyError(
      'No World Bank data rows.',
      'No World Bank data found for that indicator, country list and year range. Try another indicator, more countries or a wider year range.',
    );
  }

  /* For non-curated indicators (custom topic search), derive label/unit/scale. */
  const apiLabel = clean(
    data[1].find((row) => row?.indicator?.value)?.indicator?.value || '',
  );
  const curated = INDICATORS[indicatorCode];
  const effectiveLabel = curated?.label || apiLabel || indicatorCode;
  const maxRaw = Math.max(
    ...entities.flatMap((entity) => entity.rawValues.map((v) => Math.abs(Number(v) || 0))),
  );
  let effectiveScale = curated?.scale || 1;
  let effectiveUnit = curated?.unit || '';
  if (!curated) {
    if (/%/.test(effectiveLabel)) {
      effectiveUnit = '%';
    } else if (maxRaw >= 1e9) {
      effectiveScale = 1e9;
      effectiveUnit = 'B';
    } else if (maxRaw >= 1e6) {
      effectiveScale = 1e6;
      effectiveUnit = 'M';
    }
  }
  const effectiveMeta = {
    code: indicatorCode,
    label: effectiveLabel,
    scale: effectiveScale,
    unit: effectiveUnit,
  };
  for (const entity of entities) {
    entity.values = entity.rawValues.map((v) =>
      Number((Number(v) / (effectiveScale || 1)).toFixed(2)),
    );
    entity.latest = entity.values[entity.values.length - 1];
    delete entity.rawValues;
    delete entity.latestRaw;
  }

  entities.sort((a, b) => b.latest - a.latest || a.name.localeCompare(b.name));

  const csvRows = [
    `name,flag,color,${years.join(',')}`,
    ...entities.map((entity, index) => {
      const color = PALETTE[index % PALETTE.length];
      return [csvCell(entity.name), csvCell(entity.flag), color, ...entity.values.map(String)].join(
        ',',
      );
    }),
  ];
  const csv = csvRows.join('\n');

  /* Auto commentary on milestone years */
  const milestoneYears =
    years.length <= 5
      ? years
      : [
          years[0],
          years[Math.round(((years.length - 1) * 1) / 3)],
          years[Math.round(((years.length - 1) * 2) / 3)],
          years[years.length - 1],
        ];
  const uniqueMilestones = [...new Set(milestoneYears)];
  const leaderAt = (year) =>
    entities
      .map((entity) => ({
        name: entity.name,
        value: valueAtYear(entity.values, years, year),
      }))
      .sort((a, b) => b.value - a.value)[0];
  const commentaryLines = [];
  let previousLeader = '';
  uniqueMilestones.forEach((year, index) => {
    const leader = leaderAt(year);
    const valueText = formatWithUnit(leader.value, effectiveMeta.unit);
    let line;
    if (index === 0) {
      line = `${leader.name} leads with ${valueText}.`;
    } else if (index === uniqueMilestones.length - 1) {
      line =
        leader.name === previousLeader
          ? `${leader.name} finishes on top with ${valueText}.`
          : `${leader.name} takes the lead with ${valueText}.`;
    } else if (leader.name === previousLeader) {
      line = `${leader.name} still leads with ${valueText}.`;
    } else {
      line = `${leader.name} takes the lead with ${valueText}.`;
    }
    commentaryLines.push(`${year}: ${line}`);
    previousLeader = leader.name;
  });

  const title =
    clean(options.titleOverride) ||
    `${effectiveMeta.label} by Country (${startYear}–${endYear})`;
  const scaleNote =
    effectiveMeta.scale > 1
      ? ` Values shown in ${effectiveMeta.scale === 1e9 ? 'billions' : 'millions'} (${effectiveMeta.unit}).`
      : effectiveMeta.unit === '%'
        ? ' Values shown as percentages.'
        : '';
  const disclaimer = `Source: World Bank World Development Indicators (${indicatorCode}), ${startYear}–${endYear}.${scaleNote}`;

  return {
    title,
    csv,
    commentary: commentaryLines.join('\n'),
    disclaimer,
    unit: effectiveMeta.unit,
    indicator: effectiveMeta,
    years,
    countries: entities.map((e) => ({name: e.name, flag: e.flag})),
  };
}

/* ------------------------------------------------------------------ */
/* Custom topic search over the World Bank indicator catalog          */
/* ------------------------------------------------------------------ */

const TOPIC_COUNTRY_PRESETS = {
  top10: 'USA,CHN,JPN,DEU,IND,GBR,FRA,ITA,CAN,BRA',
  g7: 'USA,JPN,DEU,GBR,FRA,ITA,CAN',
  brics: 'BRA,RUS,IND,CHN,ZAF',
  asia: 'CHN,JPN,IND,KOR,IDN,THA,VNM,MYS,PHL,SGP',
  asean: 'IDN,THA,VNM,MYS,PHL,SGP,KHM,LAO,MMR',
  europe: 'DEU,GBR,FRA,ITA,ESP,NLD,POL,CHE,SWE,NOR',
  africa: 'NGA,ETH,EGY,COD,ZAF,TZA,KEN,GHA,DZA,MAR',
};

const TOPIC_SYNONYMS = {
  spending: 'expenditure',
  spend: 'expenditure',
  spends: 'expenditure',
  earnings: 'income',
  wealth: 'gdp',
  rich: 'gdp per capita',
  richest: 'gdp per capita',
  jobs: 'employment',
  job: 'employment',
  workers: 'employment',
  work: 'employment',
  people: 'population',
  population: 'population',
  army: 'military',
  defense: 'military',
  defence: 'military',
  military: 'military expenditure',
  pollution: 'emissions',
  emissions: 'co2 emissions',
  power: 'energy',
  electricity: 'electricity',
  tourism: 'tourism arrivals',
  tourists: 'tourism arrivals',
  travelers: 'tourism arrivals',
  travel: 'tourism',
  health: 'health expenditure',
  healthcare: 'health expenditure',
  schooling: 'education',
  school: 'education',
  schools: 'education',
  internet: 'internet users',
  online: 'internet users',
  mobile: 'mobile cellular',
  phones: 'mobile cellular',
  cars: 'vehicles',
  traffic: 'vehicles',
  trade: 'trade',
  exports: 'exports',
  imports: 'imports',
  water: 'water',
  food: 'food',
  hunger: 'undernourishment',
  poverty: 'poverty',
  poor: 'poverty',
  forest: 'forest',
  trees: 'forest',
  oil: 'oil',
  gas: 'gas',
  coal: 'coal',
  renewable: 'renewable energy',
  solar: 'renewable',
  wind: 'renewable',
  startup: 'new businesses',
  business: 'new businesses',
  companies: 'firms',
  crime: 'homicide',
  safety: 'homicide',
  birth: 'fertility',
  births: 'fertility',
  fertility: 'fertility',
  aging: 'age dependency',
  elderly: 'age dependency',
};

const TOPIC_STOPWORDS = new Set(
  'a an the of in on for to by from with and or at as is are was were be been being it its over time race ranking data show who has have most top countries country world between among all ever ranked list video numbers number stats statistics which what where when their there they them your you not since until during year years asia asian europe european africa african asean brics g7 g20 global worldwide chart'.split(
    /\s+/,
  ),
);

let catalogMemory = null;

async function loadIndicatorCatalog() {
  if (Array.isArray(catalogMemory) && catalogMemory.length > 1000) return catalogMemory;
  try {
    if (existsSync(CATALOG_CACHE)) {
      const cached = JSON.parse(readFileSync(CATALOG_CACHE, 'utf8'));
      if (Array.isArray(cached) && cached.length > 1000) {
        catalogMemory = cached;
        return catalogMemory;
      }
    }
  } catch {
    /* refetch */
  }
  let all = [];
  try {
    let page = 1;
    let pages = 1;
    do {
      const url = new URL('https://api.worldbank.org/v2/indicator');
      url.searchParams.set('format', 'json');
      url.searchParams.set('per_page', '20000');
      url.searchParams.set('page', String(page));
      const {res, data} = await fetchWorldBankJson(url, {timeoutMs: 15000, attempts: 4});
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const meta = data?.[0];
      pages = Math.min(8, Number(meta?.pages) || 1);
      const rows = Array.isArray(data?.[1]) ? data[1] : [];
      for (const row of rows) {
        if (!row?.id || !row?.name) continue;
        all.push({
          id: String(row.id),
          name: clean(row.name),
          source: String(row.source?.id ?? ''),
        });
      }
      page++;
    } while (page <= pages);
  } catch (error) {
    throw friendlyError(
      `Could not load World Bank indicator catalog: ${error.message}`,
      'Could not reach the World Bank indicator catalog. Check your internet connection and try again.',
    );
  }
  if (all.length === 0) {
    throw friendlyError(
      'Empty World Bank indicator catalog.',
      'Could not load the World Bank indicator catalog. Try again in a moment.',
    );
  }
  catalogMemory = all;
  try {
    mkdirSync(DATA_DIR, {recursive: true});
    writeFileSync(CATALOG_CACHE, JSON.stringify(all));
  } catch {
    /* cache optional */
  }
  return all;
}

function normalizeTopicText(text) {
  return clean(String(text ?? '').toLowerCase().replace(/[^a-z0-9%.\s-]/g, ' ').replace(/[.-]/g, ' '));
}

/** Find the best matching World Bank indicator + country group + years for a custom topic. */
export async function searchWorldBankTopic(rawTopic) {
  const topic = clean(rawTopic).slice(0, 90);
  if (!topic) {
    throw friendlyError('Enter a topic first.', 'Type a topic like “military spending” or “tourism arrivals”.');
  }
  const normalized = normalizeTopicText(topic);
  const queryLower = normalized.toLowerCase();
  const baseTokens = normalized
    .split(/\s+/)
    .filter(
      (token) =>
        token.length > 1 &&
        !TOPIC_STOPWORDS.has(token) &&
        !/^(19|20)\d{2}$/.test(token),
    );
  if (baseTokens.length === 0) {
    throw friendlyError(
      'Topic has no searchable words.',
      'Try a more specific topic like “military spending”, “renewable energy” or “tourism arrivals”.',
    );
  }

  const expandToken = (token) => {
    const variants = new Set([token]);
    const stem =
      token.endsWith('s') && token.length > 4 && !token.endsWith('ss')
        ? token.slice(0, -1)
        : null;
    if (stem) variants.add(stem);
    const syn = TOPIC_SYNONYMS[token] || (stem ? TOPIC_SYNONYMS[stem] : '');
    if (syn) {
      // Keep multi-word synonyms as a phrase so e.g. "health" does not match
      // any indicator that merely contains "expenditure".
      variants.add(syn);
    }
    return variants;
  };
  const tokenVariants = baseTokens.map((token) => ({token, variants: [...expandToken(token)]}));
  const minMatches =
    tokenVariants.length <= 2 ? tokenVariants.length : Math.ceil(tokenVariants.length * 0.6);
  const catalog = await loadIndicatorCatalog();

  /* High-confidence mappings for popular custom topics. */
  const directRules = [
    [/health.*(spend|expend)|healthcare/, 'SH.XPD.CHEX.GD.ZS'],
    [/education.*(spend|expend)/, 'SE.XPD.TOTL.GD.ZS'],
    [/research.*(spend|development)|\br&d\b/, 'GB.XPD.RSDV.GD.ZS'],
    [/military|defen[cs]e/, /%|share|gdp/.test(queryLower) ? 'MS.MIL.XPND.GD.ZS' : 'MS.MIL.XPND.CD'],
    [/renewable/, 'EG.FEC.RNEW.ZS'],
    [/tourism|tourists?|travelers?|travellers?/, 'ST.INT.ARVL'],
    [/internet/, 'IT.NET.USER.ZS'],
    [/co2|carbon/, 'EN.ATM.CO2E.PC'],
    [/life expectancy/, 'SP.DYN.LE00.IN'],
    [/fertility|birth rate/, 'SP.DYN.TFRT.IN'],
    [/unemployment|jobless/, 'SL.UEM.TOTL.ZS'],
    [/inflation|cost of living/, 'FP.CPI.TOTL.ZG'],
    [/population/, 'SP.POP.TOTL'],
    [/debt/, 'GC.DOD.TOTL.GD.ZS'],
    [/savings/, 'NY.GNS.ICTR.ZS'],
    [/remittance/, 'BX.TRF.PWKR.CD.DT'],
    [/foreign direct|\bfdi\b/, 'BX.KLT.DINV.CD.WD'],
    [/stock market|market cap/, 'CM.MKT.LCAP.GD.ZS'],
    [/exports?/, 'NE.EXP.GNFS.ZS'],
    [/imports?/, 'NE.IMP.GNFS.ZS'],
    [/food production/, 'AG.PRD.FOOD.XD'],
    [/gdp per capita|income per person|income per capita/, 'NY.GDP.PCAP.CD'],
    [/\bgdp\b|gross domestic|economy size|economic size/, 'NY.GDP.MKTP.CD'],
  ];
  const directCode = directRules.find(([re]) => re.test(queryLower))?.[1] || null;

  const scored = [];
  for (const item of catalog) {
    const name = item.name.toLowerCase();
    const idLower = item.id.toLowerCase();
    const combined = `${name} ${idLower}`;
    let matchedOriginal = 0;
    for (const {variants} of tokenVariants) {
      if (variants.some((v) => combined.includes(v))) matchedOriginal++;
    }
    if (matchedOriginal < minMatches && !(directCode && item.id === directCode)) continue;
    let score = matchedOriginal * 12;
    if (directCode && item.id === directCode) score += 1000;
    if (matchedOriginal === tokenVariants.length) score += 18;
    if (name.includes(queryLower)) score += 45;
    if (item.source === '2') score += 22;
    else score -= 4;
    if (/%|percent/.test(queryLower)) {
      if (/%|percent/.test(name)) score += 8;
    } else if (/%|percent/.test(name)) {
      score -= 7;
    }
    if (/\bgdp\b/.test(queryLower) && /\bgdp\b/.test(name)) score += 8;
    if (/\bcurrent usd|us\$|dollar/.test(queryLower) && /current usd|us\$/.test(name)) score += 6;
    if (/current usd/.test(name) && !/%|percent/.test(queryLower)) score += 4;
    // Don't prefer demographic slices (male / female / age band) unless asked.
    if (/\b(male|female|ages?|age)\b/.test(name) && !/\b(male|female|men|women|age|ages|young|old|elderly)\b/.test(queryLower)) {
      score -= 30;
    }
    if (/\b(firms?|commercial|survey|enterprises?)\b/.test(name) && !/\b(firms?|companies|business|commercial|survey)\b/.test(queryLower)) {
      score -= 18;
    }
    score -= Math.min(10, Math.floor(name.length / 18));
    scored.push({score, item});
  }
  scored.sort(
    (a, b) => b.score - a.score || a.item.name.length - b.item.name.length || a.item.id.localeCompare(b.item.id),
  );
  const best = scored[0];
  if (!best || best.score < 15) {
    throw friendlyError(
      `No World Bank indicator matched “${topic}”.`,
      `No World Bank indicator matched “${topic}”. World Bank covers economic/demographic topics — try “military spending”, “renewable energy”, “tourism arrivals” or paste your own CSV for chess, sports or companies.`,
    );
  }

  const matches = scored.slice(0, 5).map(({item}) => ({
    code: item.id,
    label: item.name,
    source: item.source,
  }));

  let countries = TOPIC_COUNTRY_PRESETS.top10;
  if (/\basean\b|southeast asia|south east asia/.test(queryLower)) {
    countries = TOPIC_COUNTRY_PRESETS.asean;
  } else if (/\basia\b|\basian\b/.test(queryLower)) {
    countries = TOPIC_COUNTRY_PRESETS.asia;
  } else if (/\beurope\b|\beuropean\b/.test(queryLower)) {
    countries = TOPIC_COUNTRY_PRESETS.europe;
  } else if (/\bafrica\b|\bafrican\b/.test(queryLower)) {
    countries = TOPIC_COUNTRY_PRESETS.africa;
  } else if (/\bbrics\b/.test(queryLower)) {
    countries = TOPIC_COUNTRY_PRESETS.brics;
  } else if (/\bg7\b/.test(queryLower)) {
    countries = TOPIC_COUNTRY_PRESETS.g7;
  }

  const yearMatches = [...topic.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map((m) => Number(m[1]));
  let startYear = yearMatches[0] || 1990;
  let endYear = yearMatches[1] || 2024;
  startYear = Math.min(2100, Math.max(1960, startYear));
  endYear = Math.min(2100, Math.max(1960, endYear));
  if (startYear > endYear) [startYear, endYear] = [endYear, startYear];

  return {
    topic,
    indicator: matches[0],
    matches,
    countries,
    startYear,
    endYear,
    yearCount: 8,
  };
}
