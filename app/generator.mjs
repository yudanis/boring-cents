/**
 * Template-based script + prompt generator for Boring Cents.
 *
 * No LLM needed: the input brief (idea, format and optional story details) is
 * filled into proven short-form money-habits blueprints for ADULTS. The output
 * is a copy-pasteable "niche prompt" plus a complete Episode JSON that the
 * Remotion renderer can turn into a video.
 */

import {analyzeAttention, analyzeRankingAttention} from './viral.mjs';
import {extractChessFromPrompt} from './chess.mjs';

export const BRAND = {name: 'Boring Cents', handle: '@boringcents'};

export const FORMATS = {
  contrast: {
    id: 'contrast',
    label: 'Comparison',
    hint: 'Compare two approaches side by side — most people vs. what works.',
    hookKicker: 'THE MONEY HABIT',
    hookHeadline: 'Broke mindset vs. wealthy mindset',
    hookLabel: 'Same paycheck. Very different lives.',
    hookCaptions: 'Broke mindset. Wealthy mindset. Same paycheck. Very different lives.',
    compareHeadline: 'Two mindsets. Two money habits.',
    compareLeft: {
      title: 'Broke mindset',
      icon: 'wallet',
      text: ['Spends first', 'Hopes it works out'],
      tone: 'red',
    },
    compareRight: {
      title: 'Wealthy mindset',
      icon: 'bank',
      text: ['Saves first', 'Gives money a job'],
      tone: 'green',
    },
    compareCaptions: 'One spends first. One saves first.',
    quizOptionA: 'Spend first, save later',
    quizOptionB: 'Save first, spend later',
  },
  mistake: {
    id: 'mistake',
    label: 'Mistake → Fix',
    hint: 'Name the common mistake, then show the simple fix.',
    hookKicker: 'THE MONEY MISTAKE',
    hookHeadline: 'The money mistake most adults make',
    hookLabel: 'Same paycheck. Very different results.',
    hookCaptions: 'Most adults mean well. One small money mistake. Very different results.',
    compareHeadline: 'The easy fix vs. the smart habit',
    compareLeft: {
      title: 'The easy fix',
      icon: 'wallet',
      text: ['Spends on impulse', 'Ends the craving'],
      tone: 'red',
    },
    compareRight: {
      title: 'The smart habit',
      icon: 'bank',
      text: ['Waits 24 hours', 'Builds the muscle'],
      tone: 'green',
    },
    compareCaptions: 'The easy fix spends on impulse. The smart habit waits 24 hours.',
    quizOptionA: 'Buy it now',
    quizOptionB: 'Wait 24 hours',
  },
  system: {
    id: 'system',
    label: '3-step system',
    hint: 'Give a simple repeatable framework in three clear steps.',
    hookKicker: 'THE 3-ACCOUNT SYSTEM',
    hookHeadline: 'The 3-account money system',
    hookLabel: 'No willpower. Just a system.',
    hookCaptions: 'No budgets. No spreadsheets. Three accounts. A habit that sticks.',
    compareHeadline: 'Willpower vs. a system',
    compareLeft: {
      title: 'Willpower',
      icon: 'book',
      text: ['Fades by Friday', 'Resets every month'],
      tone: 'red',
    },
    compareRight: {
      title: 'A system',
      icon: 'bank',
      text: ['Runs automatically', 'Becomes a habit'],
      tone: 'green',
    },
    compareCaptions: 'Willpower fades. A simple system sticks.',
    quizOptionA: 'Try harder next month',
    quizOptionB: 'Automate it once',
  },
  myth: {
    id: 'myth',
    label: 'Myth vs. Truth',
    hint: 'Bust a common belief and replace it with what actually works.',
    hookKicker: 'MONEY MYTH',
    hookHeadline: 'Rich people are not born good with money',
    hookLabel: 'They learn a different script.',
    hookCaptions: 'Rich people are not born good with money. They learn a different script.',
    compareHeadline: 'The myth vs. the truth',
    compareLeft: {
      title: 'The myth',
      icon: 'wallet',
      text: ['More money = better', 'Just earn more'],
      tone: 'red',
    },
    compareRight: {
      title: 'The truth',
      icon: 'bank',
      text: ['Habits = better', 'Pay yourself first'],
      tone: 'green',
    },
    compareCaptions: 'The myth chases more money. The truth builds better habits.',
    quizOptionA: 'Earn more money',
    quizOptionB: 'Build better habits',
  },
  ranking: {
    id: 'ranking',
    label: 'Ranking race (bar chart)',
    hint: 'Light-theme animated bar-chart race: ranked bars, flags, year counter and side commentary.',
    hookKicker: 'THE RANKING RACE',
    hookHeadline: 'Who leads over time?',
    hookLabel: 'Ranked bars. One clear winner.',
    hookCaptions: 'Who leads over time?',
    compareHeadline: 'Head to head',
    compareLeft: {title: 'Leader', icon: 'trophy', text: ['Top rank'], tone: 'green'},
    compareRight: {title: 'Chaser', icon: 'target', text: ['Closing in'], tone: 'red'},
    compareCaptions: 'Who leads? Who is chasing?',
    quizOptionA: 'Watch it play out',
    quizOptionB: 'See the timeline',
  },
};

const DEFAULT_STEPS = [
  'Save first. Pay yourself before anything else.',
  'Spend. Save. Invest. Every dollar gets a job.',
  'Save $25, and add a $5 bonus to savings.',
];

/** Default story-detail values (used when an idea has no topic preset). */
export const DETAIL_DEFAULTS = {
  item: 'takeaway lunch',
  cost: 12,
  checkout: 18,
  statClaim: 'Habits take about 66 days to stick',
  statSource: 'University College London',
  statAge: 10,
  takeaway: 'Save first. Spend second.',
  goalItem: 'weekend trip',
  goalAmount: 120,
  saveAmount: 25,
  bonusAmount: 5,
  outcomeMonths: 3,
};

/** Defaults for the Ranking Race template. */
export const RANKING_DEFAULTS = {
  title: 'Countries With the Most Chess Grandmasters (1950–2026)',
  csv: `name,flag,color,1950,1960,1970,1981,1990,2000,2010,2020,2026
Soviet Union,☭,#c9a227,8,22,44,70,88,104,116,124,130
Yugoslavia,🇷🇸,#d9534f,3,10,20,37,42,46,49,51,52
United States,US,#4f7cac,4,9,13,18,34,58,86,112,138
Hungary,HU,#6b3fa0,5,9,13,16,19,22,25,28,31
Germany,DE,#7cb342,4,7,9,10,14,22,30,38,45
Bulgaria,BG,#d65fa5,2,5,7,9,11,13,15,17,19
Argentina,AR,#8d5b3e,2,5,7,9,11,13,15,17,19
Czechoslovakia,CZ,#4b9aa6,3,6,8,9,10,10,10,10,10
England,GB,#3d7a4c,1,3,5,6,8,10,13,16,19
Spain,ES,#c95b7b,0,1,2,4,6,10,15,21,27
Netherlands,NL,#8e2f45,0,1,2,4,6,8,10,12,14
Cuba,CU,#274b8f,0,1,2,4,5,6,7,8,9
East Germany,DE,#9b7fc7,0,1,2,4,4,4,4,4,4`,
  commentary: `1950: The Soviet Union dominates the early grandmaster list.
1970: The Soviet lead is widening fast.
1981: Hungary and Yugoslavia chase the Soviet giants.
2000: The United States starts closing the gap.
2026: The United States has become the new number one.`,
  disclaimer:
    'Illustrative sample data — replace with your own sourced figures. Counts are totals over time.',
  unit: '',
  maxBars: 12,
  duration: 32,
};

/** Topic-specific story-detail presets, detected from the idea text. */
export const TOPIC_PRESETS = {
  car: {
    key: 'car',
    label: 'Car buying — poor vs rich',
    match: /\b(car|cars|vehicle|suv|truck|dealership|auto\s*loan|car\s*payment|car\s*note)\b/i,
    details: {
      item: 'new car payment',
      cost: 650,
      checkout: 720,
      statClaim: 'Stretching a car loan to 7 years costs far more in interest',
      statSource: 'Car loan math',
      statAge: 5,
      takeaway: 'Buy the car, not the payment.',
      goalItem: 'used car',
      goalAmount: 18000,
      saveAmount: 500,
      bonusAmount: 50,
      outcomeMonths: 48,
    },
  },
  habits: {
    key: 'habits',
    label: 'Habits → automatic money systems',
    match:
      /\b((?:atomic|tiny|small|daily|power\s+of)\s+habits?|habit\s+loop|habit\s+stacking|habit\s+formation)\b/i,
    details: {
      item: 'daily saving habit',
      cost: 5,
      checkout: 150,
      statClaim: 'Small habits compound faster than motivation',
      statSource: 'Habit research',
      statAge: 10,
      takeaway: 'Small habits make saving automatic.',
      goalItem: 'emergency fund',
      goalAmount: 1000,
      saveAmount: 5,
      bonusAmount: 5,
      outcomeMonths: 7,
    },
  },
  mindset: {
    key: 'mindset',
    label: 'Money mindset → identity & beliefs',
    match:
      /\b(mindset|money\s+mind|obsess\w*|your\s+mind|beliefs?|abundance|scarcity|money\s+identity|think(?:ing)?\s+(?:rich|poor))\b/i,
    details: {
      item: 'money belief',
      cost: 10,
      checkout: 300,
      statClaim: 'Money beliefs are learned early and can be rewritten',
      statSource: 'Money psychology',
      statAge: 8,
      takeaway: 'Change the money script, change the result.',
      goalItem: 'emergency fund',
      goalAmount: 1000,
      saveAmount: 10,
      bonusAmount: 10,
      outcomeMonths: 4,
    },
  },
  motivation: {
    key: 'motivation',
    label: 'Motivation → money discipline',
    match:
      /\b(motivat\w*|never\s+give\s+up|never\s+quit|discipline|consistency|aura|polarexpress|give\s+up|success\w*)\b/i,
    details: {
      item: 'daily saving habit',
      cost: 3,
      checkout: 90,
      statClaim: 'Small habits compound faster than motivation',
      statSource: 'Habit research',
      statAge: 10,
      takeaway: 'Never give up on your money goals.',
      goalItem: 'emergency fund',
      goalAmount: 600,
      saveAmount: 3,
      bonusAmount: 5,
      outcomeMonths: 7,
    },
  },
};

const STOPWORDS = new Set(
  'a an the and or but if then than that this these those of to in on for with without from by at as is are was were be been being it its it\'s your you you\'re they them their there here what why how when where who which do does did done have has had not no so just about into over under more most very can will would should could than vs versus my our his her we us i me mine'.split(
    /\s+/,
  ),
);

const last = (s) => s[s.length - 1] || '';
const clean = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
const cleanSentence = (s) => clean(s).replace(/[.]+$/, '');
const cleanDisplayIdea = (s) => {
  const raw = clean(s);
  const cleaned = raw
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/\s*\.{2,}\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.…]+$/g, '');
  return cleaned || raw;
};
const cap = (s) => {
  const t = clean(s);
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
};
const lowerFirst = (s) => {
  const t = clean(s);
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
};
const words = (s) => clean(s).split(/\s+/).filter(Boolean);
const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
const money = (n) => `$${Number.isInteger(n) ? n.toLocaleString('en-US') : Number(n).toFixed(2)}`;
const compact = (n) => {
  const v = Number(n) || 0;
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(v));
};
const titleCase = (s) =>
  clean(s)
    .split(/\s+/)
    .map((w) => (w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
const clampText = (s, max = 46) => {
  const t = clean(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const idx = cut.lastIndexOf(' ');
  return `${cut.slice(0, idx > 18 ? idx : max).trim()}…`;
};

function parseHabitWindow(sourceClaim, fallback = 10) {
  const m = String(sourceClaim ?? '').match(/\b(?:week|weeks)\s+(\d{1,2})\b/i);
  return m ? Number(m[1]) : fallback;
}

export function detectTopicPreset(idea) {
  const text = clean(idea);
  if (!text) return null;
  return Object.values(TOPIC_PRESETS).find((p) => p.match.test(text)) || null;
}

function mindsetHeadline(idea) {
  const t = clean(idea);
  if (/\bwhich\s+money\s+mindset\b|\bwhich\s+one\s+are\s+(you|u)\b/i.test(t)) {
    return 'Which money mindset are you?';
  }
  return 'Your money mindset shapes your results';
}

function motivationHeadline(idea) {
  const t = clean(idea);
  if (/\b(atomic|tiny|small|daily)\s+habits?\b|\bhabit\s+loop\b|\bhabit\s+stacking\b|\bpower\s+of\s+habit\b/i.test(t)) {
    return 'Small habits make saving automatic';
  }
  if (/\bnever\s+give\s+up\b|\bgive\s+up\b|\bnever\s+quit\b/i.test(t)) {
    return 'Never give up on your money goals';
  }
  if (/\b(mind|mindset|think|thought|brain)\b/i.test(t)) {
    return 'Success starts with the right money mindset';
  }
  if (/\bsuccess\w*\b/i.test(t)) {
    return 'Small money habits build real success';
  }
  return 'Discipline beats motivation';
}

/** Turn an inspired video's title into an original Boring Cents idea angle. */
export function buildInspiredIdea(title) {
  const raw = clean(title);
  const display = cleanDisplayIdea(raw);
  const preset = detectTopicPreset(raw);
  const lower = display.toLowerCase();

  if (preset?.key === 'car') {
    if (/\b(poor|broke)\b/.test(lower) && /\b(rich|wealthy)\b/.test(lower)) {
      return 'How rich people really buy cars';
    }
    return 'The smart way to buy a car';
  }

  if (preset?.key === 'habits') {
    return 'Small habits: automatic saving that sticks';
  }

  if (preset?.key === 'mindset') {
    if (/\bwhich\s+one\s+are\s+(you|u)\b|\bwhich\s+money\s+mindset\b/i.test(lower)) {
      return 'Which money mindset are you?';
    }
    return 'Your money mindset shapes your results';
  }

  if (preset?.key === 'motivation') {
    if (/\bdiscipline\b/.test(lower) && /\bmotivat/.test(lower) && !/\b(mind|success)/.test(lower)) {
      return 'Why discipline beats motivation with money';
    }
    const headline = motivationHeadline(raw);
    if (headline !== 'Discipline beats motivation') return headline;
    return 'Small money habits that beat motivation';
  }

  // Generic inspiration: keep the topic but give it a Boring Cents money angle.
  const short = clampText(display || raw, 42).replace(/…$/, '').trim();
  return short ? `Money lesson: ${short}` : 'A money habit worth copying';
}

/** Story-detail values to prefill in the Generate form for an idea. */
export function suggestBriefDetails(idea) {
  const preset = detectTopicPreset(idea);
  const details = preset ? preset.details : DETAIL_DEFAULTS;
  return {
    topic: preset?.key || 'general',
    label: preset?.label || 'General money habit',
    suggestedIdea: buildInspiredIdea(idea),
    details: {...details},
  };
}

function rankingFields(raw = {}) {
  const rawTitle = clean(raw.rankingTitle).slice(0, 120);
  const rawCsv = String(raw.rankingCsv ?? '').trim();
  const rawCommentary = String(raw.rankingCommentary ?? '').trim();
  const rawDisclaimer = clean(raw.rankingDisclaimer).slice(0, 260);
  const unit = clean(raw.rankingUnit).slice(0, 24);
  const maxBarsNum = Number(raw.rankingMaxBars);
  const maxBars = Number.isFinite(maxBarsNum)
    ? Math.min(15, Math.max(3, Math.round(maxBarsNum)))
    : RANKING_DEFAULTS.maxBars;
  const durationNum = Number(raw.rankingDuration);
  const rankingDuration = Number.isFinite(durationNum)
    ? Math.min(120, Math.max(10, Math.round(durationNum)))
    : RANKING_DEFAULTS.duration;
  return {
    rankingTitle: rawTitle || RANKING_DEFAULTS.title,
    rankingCsv: rawCsv || RANKING_DEFAULTS.csv,
    rankingCommentary: rawCommentary,
    rankingDisclaimer: rawDisclaimer || RANKING_DEFAULTS.disclaimer,
    rankingUnit: unit,
    rankingMaxBars: maxBars,
    rankingDuration,
  };
}

/** Turn the raw form payload into safe, normalised brief values. */
export function normalizeBrief(raw = {}) {
  const rawIdea = clean(raw.idea) || 'Why your paycheck disappears by Friday';
  const idea =
    rawIdea.length > 220
      ? `${rawIdea.slice(0, 217).replace(/\s+\S*$/, '').trim()}…`
      : rawIdea;
  const preset = detectTopicPreset(idea);
  const format =
    preset?.key === 'motivation' || preset?.key === 'habits' || preset?.key === 'mindset'
      ? 'system'
      : FORMATS[raw.format]
        ? raw.format
        : 'system';
  const pd = preset ? preset.details : null;
  const has = (v) => v !== undefined && v !== null && clean(v) !== '';
  const textField = (value, fallback, presetValue) => {
    if (!has(value)) return presetValue ?? fallback;
    // Untouched template defaults get replaced by the topic preset.
    if (pd && presetValue !== undefined && clean(value) === clean(fallback)) return String(presetValue);
    return clean(value);
  };
  const numField = (value, fallback, presetValue) => {
    if (!has(value)) return presetValue ?? fallback;
    const n = Number(value);
    if (pd && presetValue !== undefined && n === fallback) return presetValue;
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  const statClaim = cleanSentence(
    textField(raw.statClaim, DETAIL_DEFAULTS.statClaim, pd?.statClaim),
  );
  const statSource = textField(raw.statSource, DETAIL_DEFAULTS.statSource, pd?.statSource);
  const statAgeRaw = numField(raw.statAge, DETAIL_DEFAULTS.statAge, pd?.statAge);
  const statWindow = Math.min(
    12,
    Math.max(3, Math.round(statAgeRaw || parseHabitWindow(statClaim, 10))),
  );
  const cost = Math.max(1, numField(raw.cost, DETAIL_DEFAULTS.cost, pd?.cost));
  const checkout = Math.max(cost, numField(raw.checkout, DETAIL_DEFAULTS.checkout, pd?.checkout));
  const goalAmount = Math.max(1, numField(raw.goalAmount, DETAIL_DEFAULTS.goalAmount, pd?.goalAmount));
  const saveAmount = Math.max(1, numField(raw.saveAmount, DETAIL_DEFAULTS.saveAmount, pd?.saveAmount));
  const bonusAmount = Math.max(1, numField(raw.bonusAmount, DETAIL_DEFAULTS.bonusAmount, pd?.bonusAmount));
  const outcomeMonths = Math.max(
    1,
    Math.round(numField(raw.outcomeMonths, DETAIL_DEFAULTS.outcomeMonths, pd?.outcomeMonths)),
  );
  const steps =
    Array.isArray(raw.steps) && raw.steps.length === 3
      ? raw.steps.map((s) => clean(s))
      : DEFAULT_STEPS;
  return {
    idea,
    topic: preset?.key || 'general',
    ...rankingFields(raw),
    headline: clampText(raw.headline) || '',
    format,
    item: textField(raw.item, DETAIL_DEFAULTS.item, pd?.item),
    cost,
    checkout,
    statClaim,
    statSource,
    statAge: statWindow,
    takeaway: textField(raw.takeaway, DETAIL_DEFAULTS.takeaway, pd?.takeaway),
    goalItem: textField(raw.goalItem, DETAIL_DEFAULTS.goalItem, pd?.goalItem),
    goalAmount,
    saveAmount,
    bonusAmount,
    outcomeMonths,
    cta: clean(raw.cta) || 'Subscribe for daily money lessons',
    outroNarration:
      clean(raw.outroNarration) || 'Subscribe for simple money habits that stick.',
    duration: Math.min(120, Math.max(20, Math.round(Number(raw.duration) || 60))),
    steps,
  };
}

const visual = {
  icon: (icon, opts = {}) => ({type: 'icon', icon, size: 420, ...opts}),
  quote: (lines, sub, opts = {}) => ({type: 'quote', lines, sub, ...opts}),
  compare: (left, right, bottomIcon, opts = {}) => ({
    type: 'compare',
    left,
    right,
    ...(bottomIcon ? {bottomIcon} : {}),
    ...opts,
  }),
  jar: (opts) => ({type: 'jar', tone: 'green', fill: 0.75, ...opts}),
  items: (items, opts = {}) => ({type: 'items', columns: 4, items, ...opts}),
};

const CAR_TOPICS = ['Money Habits', 'Car Buying', 'Personal Finance'];

function takeawayLines(takeaway) {
  const sentences =
    takeaway.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [takeaway];
  if (sentences.length >= 2) {
    return {line1: sentences[0], line2: sentences.slice(1).join(' ')};
  }
  const w = words(takeaway);
  const mid = Math.ceil(w.length / 2);
  return {line1: w.slice(0, mid).join(' '), line2: w.slice(mid).join(' ')};
}

function episodeEnvelope(b, scenes, topics, title = b.idea) {
  return {
    meta: {
      title,
      host: {handle: BRAND.handle, displayName: BRAND.name},
      topics,
    },
    settings: {
      fps: 30,
      width: 1080,
      height: 1920,
      captionMode: 'word',
      showLiveOverlay: true,
      watermark: BRAND.name,
      showProgress: true,
      splashSeconds: 1.4,
      voiceoverEngine: 'kokoro',
      kokoroVoice: 'af_bella',
      kokoroSpeed: 1.05,
      kokoroLang: 'en-us',
      narrator: 'Samantha',
      narratorRate: 180,
    },
    scenes,
  };
}

/** Dedicated blueprint for the "poor vs rich buy a car" niche. */
function buildCarEpisode(b, hookHeadline) {
  const moneyCost = money(b.cost);
  const moneyGoal = money(b.goalAmount);
  const moneySave = money(b.saveAmount);
  const moneyBonus = money(b.bonusAmount);
  const goalCap = cap(b.goalItem);
  const {line1, line2} = takeawayLines(b.takeaway);
  const years =
    b.outcomeMonths >= 12 && b.outcomeMonths % 12 === 0 ? b.outcomeMonths / 12 : null;
  const laterKicker = years ? `${years} YEARS LATER` : `${b.outcomeMonths} MONTHS LATER`;
  const laterText = years ? `${years} years later` : `${b.outcomeMonths} months later`;
  const invested = `$${(Math.round((b.cost * 1219) / 1000) * 1000).toLocaleString('en-US')}`;
  const loanBars = [
    {label: '36mo', value: 12},
    {label: '48mo', value: 24},
    {label: '60mo', value: 40},
    {label: '72mo', value: 60},
    {label: '84mo', value: 82},
  ];

  const scenes = [
    {
      kicker: 'THE CAR DEAL',
      headline: hookHeadline || 'Poor vs rich: how they buy a car',
      accent: 'white',
      duration: 5.5,
      visual: visual.icon('car', {
        label: 'Same car. Two very different deals.',
        glow: 'green',
        size: 440,
        tilt: -3,
      }),
      captions: words('Same car. Two buyers. Why could the same car cost you thousands more?'),
    },
    {
      headline: 'Poor: shops by the monthly payment',
      accent: 'red',
      duration: 5.5,
      visual: {
        type: 'receipt',
        title: 'The new car deal',
        rows: [
          {label: '72-month loan', value: '+$6,400 interest', tone: 'red'},
          {label: 'Dealer add-ons', value: '+$2,100', tone: 'red'},
          {label: 'Trade-in', value: '-$1,500', tone: 'green'},
        ],
        total: {label: 'Monthly payment', value: moneyCost, tone: 'red'},
      },
      note: 'Illustrative deal example, not financial advice.',
      captions: words("What's your monthly payment? That's the question poor buyers ask."),
    },
    {
      headline: 'Rich: shops by the total price',
      accent: 'green',
      duration: 5.5,
      visual: {
        type: 'checklist',
        header: 'Before signing',
        items: [
          {text: 'Out-the-door price first', tone: 'green'},
          {text: 'Loan term: 4 years or less', tone: 'green'},
          {text: 'Payment under 10% of income', tone: 'blue'},
        ],
      },
      captions: words('Your total price and rate come first.'),
    },
    {
      headline: 'Two questions. Two outcomes.',
      accent: 'gold',
      duration: 5,
      visual: visual.quote(
        [
          {text: '"Can I afford the payment?"', tone: 'white', size: 62},
          {text: '"Can I afford the car?"', tone: 'green', size: 74},
        ],
        '— the question that changes everything',
      ),
      captions: words('Can I afford the payment? Or the car?'),
    },
    {
      kicker: b.statSource.toUpperCase(),
      headline: 'Longer loans cost more',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'bars',
        label: 'Extra interest by loan length',
        prefix: 'Cost of stretching the loan',
        highlight: 'last',
        accent: 'red',
        bars: loanBars,
      },
      note: `${b.statClaim}. Illustrative example, not financial advice.`,
      captions: words('Stretch the loan to seven years. Interest keeps climbing.'),
    },
    {
      kicker: 'THE CAR FUND',
      headline: 'Save first. Then sign.',
      accent: 'green',
      duration: 5,
      visual: {
        type: 'progress',
        label: 'Automatic car fund',
        value: 0.25,
        valueLabel: '20% down',
        tone: 'green',
        days: [
          {label: 'Mon', active: true},
          {label: 'Tue', active: true},
          {label: 'Wed', active: true},
          {label: 'Thu', active: true},
          {label: 'Fri', active: true},
          {label: 'Sat'},
          {label: 'Sun'},
        ],
      },
      captions: words('Rich buyers save the down payment first.'),
    },
    {
      headline: 'Same paycheck. Different car.',
      accent: 'white',
      duration: 4.5,
      visual: {
        type: 'checklist',
        header: 'Same paycheck',
        items: [
          {text: 'Same income', tone: 'blue'},
          {text: 'Same bills', tone: 'blue'},
          {text: 'Different car decision', tone: 'green'},
        ],
      },
      captions: words('Same paycheck. Same bills. Different car decision.'),
    },
    {
      kicker: 'STEP 1 · NEGOTIATE THE TOTAL',
      headline: 'Total price, not monthly payment',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Poor deal',
          icon: 'car',
          text: ['72-month loan', 'Focus on the payment'],
          tone: 'red',
        },
        {
          title: 'Rich deal',
          icon: 'bank',
          text: ['36-month loan', 'Focus on the total'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words('Step one: negotiate the total price, not your monthly payment.'),
    },
    {
      kicker: 'STEP 2 · THE 20/4/10 RULE',
      headline: '20% down. 4 years. 10% income.',
      accent: 'white',
      duration: 6,
      visual: {
        type: 'jars',
        header: 'The 20/4/10 rule',
        jars: [
          {label: '20% down', tone: 'gold', fill: 0.2},
          {label: '4 years', tone: 'green', fill: 0.4},
          {label: '10% income', tone: 'blue', fill: 0.1},
        ],
      },
      captions: words(
        'Step two: twenty percent down, four years max, ten percent of your income.',
      ),
    },
    {
      kicker: 'STEP 3 · BUY USED, KEEP IT',
      headline: 'Let someone else pay depreciation',
      accent: 'gold',
      duration: 5.5,
      visual: visual.jar({
        label: 'Car fund',
        amountText: `${moneySave}/mo`,
        fill: 0.45,
        tone: 'green',
        bonus: {text: `BONUS +${moneyBonus}`, tone: 'gold'},
        goal: {icon: 'car', label: `${moneyGoal} ${b.goalItem}`, note: 'A few years old, kept for ten'},
      }),
      captions: words('Step three: buy used, keep it ten years.'),
    },
    {
      headline: 'Back at the dealership',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: '"What\'s the out-the-door price?"', tone: 'white', size: 60},
          {text: '"Not the monthly payment."', tone: 'green', size: 70},
        ],
        '— the money-smart buyer',
      ),
      captions: words("What's the out-the-door price? Not the monthly payment."),
    },
    {
      kicker: 'THE REAL COST',
      headline: 'The sticker is not the price',
      accent: 'green',
      duration: 5,
      visual: visual.items(
        [
          {icon: 'car', label: 'Depreciation', value: '40%', tone: 'red'},
          {icon: 'bank', label: 'Interest', value: '$6,400', tone: 'red'},
          {icon: 'shield', label: 'Insurance', value: '$1,800', tone: 'white'},
          {icon: 'wallet', label: 'Repairs', value: '$1,200', tone: 'gold'},
        ],
        {columns: 4},
      ),
      note: 'Illustrative example, not financial advice.',
      captions: words("Depreciation, interest, insurance, repairs. The sticker isn't the cost."),
    },
    {
      kicker: 'THE COMPOUND EFFECT',
      headline: 'Same payment. Different decades.',
      accent: 'white',
      duration: 6,
      visual: {
        type: 'balance',
        left: {value: moneyCost, label: 'car payment every month', tone: 'white'},
        right: {value: invested, label: 'if invested for 30 years', tone: 'green'},
        tilt: 0.85,
      },
      note: 'Illustrative example, not financial advice. Assumes a 7% average annual return.',
      captions: words(`That ${moneyCost} payment, invested for thirty years, can pass ${invested}.`),
    },
    {
      kicker: laterKicker,
      headline: 'Paid off. Still yours.',
      accent: 'green',
      duration: 5,
      visual: visual.jar({
        label: 'Car fund',
        amountText: moneyGoal,
        fill: 1,
        tone: 'green',
        bonus: {text: 'GOAL REACHED', tone: 'green'},
        goal: {
          icon: 'car',
          label: `${moneyGoal} ${goalCap}`,
          note: `Saved over ${b.outcomeMonths} months`,
        },
      }),
      captions: words(`${laterText}, the car is paid for. In cash.`),
    },
    {
      kicker: 'THE DIFFERENCE',
      headline: 'A payment vs. a car',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Poor buyer',
          icon: 'car',
          text: ['Asks the monthly payment', 'Stretches the loan', 'Trades up early'],
          tone: 'red',
        },
        {
          title: 'Rich buyer',
          icon: 'bank',
          text: ['Asks the total price', 'Pays it off fast', 'Keeps it 10 years'],
          tone: 'green',
        },
        'car',
      ),
      captions: words('One buys a payment. The other buys a car.'),
    },
    {
      kicker: 'QUICK QUIZ',
      headline: 'Which car deal builds more wealth?',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'choice',
        revealDelay: 1.6,
        options: [
          {key: 'A', text: '72-month loan', tone: 'red'},
          {key: 'B', text: '36-month loan', correct: true},
        ],
      },
      captions: words('Which car deal builds more wealth?'),
    },
    {
      kicker: 'THE TAKEAWAY',
      headline: '',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: line1, tone: 'white', size: 96},
          {text: line2, tone: 'green', size: 104},
        ],
        'The best car is the one you can pay off.',
      ),
      captions: words(b.takeaway),
    },
    {
      headline: '',
      accent: 'green',
      duration: 8,
      visual: {
        type: 'outro',
        handle: BRAND.handle,
        topics: CAR_TOPICS,
        followText: b.cta,
      },
      captions: words(b.outroNarration),
    },
  ];

  return episodeEnvelope(b, scenes, CAR_TOPICS);
}

/** Dedicated blueprint for motivation / discipline ideas (money-habit angle). */
function buildMotivationEpisode(b, hookHeadline) {
  const displayIdea = cleanDisplayIdea(b.idea) || 'Never Give Up';
  const {line1, line2} = takeawayLines(b.takeaway);
  const moneyCost = money(b.cost);
  const moneyGoal = money(b.goalAmount);
  const moneySave = money(b.saveAmount);
  const moneyBonus = money(b.bonusAmount);
  const saveNum = Number(b.saveAmount) || 5;
  const tenYearTotal = money(b.cost * 365 * 10);
  const laterKicker = `${b.outcomeMonths} MONTHS LATER`;
  const laterText = `${b.outcomeMonths} months later`;
  const todayTotal = money(b.cost);
  const bars = Array.from({length: b.statAge}, (_, i) => ({
    label: `W${i + 1}`,
    value: b.statAge <= 1 ? 95 : Math.round(8 + (i / (b.statAge - 1)) * 87),
  }));
  const MOTIVATION_TOPICS = ['Money Habits', 'Money Motivation', 'Personal Finance'];

  const scenes = [
    {
      kicker: 'THE MONEY MINDSET',
      headline: hookHeadline || 'Never give up on your money goals',
      accent: 'white',
      duration: 5.5,
      visual: visual.icon('flame', {
        label: 'Motivation is a trap. Systems win.',
        glow: 'gold',
        size: 430,
        tilt: -3,
      }),
      captions: words('Why does motivation fade before payday? You need a system, not a feeling.'),
    },
    {
      headline: 'Motivation fades. Habits stay.',
      accent: 'gold',
      duration: 5,
      visual: {
        type: 'checklist',
        header: 'What carries you',
        items: [
          {text: 'Motivation: comes and goes', tone: 'blue'},
          {text: 'Systems: run every day', tone: 'green'},
          {text: 'Habits: compound quietly', tone: 'green'},
        ],
      },
      captions: words('Motivation comes and goes. Habits show up anyway.'),
    },
    {
      headline: 'Week three is where people quit',
      accent: 'green',
      duration: 5,
      visual: {
        type: 'progress',
        label: 'First week',
        value: 0.71,
        valueLabel: '5/7 days',
        tone: 'green',
        days: [
          {label: 'Mon', active: true},
          {label: 'Tue', active: true},
          {label: 'Wed', active: true},
          {label: 'Thu', active: true},
          {label: 'Fri', active: true},
          {label: 'Sat'},
          {label: 'Sun'},
        ],
      },
      captions: words('Week one feels easy. Week three is where people quit.'),
    },
    {
      headline: 'Never miss twice',
      accent: 'white',
      duration: 5,
      visual: visual.quote(
        [
          {text: '"I missed yesterday."', tone: 'white', size: 64},
          {text: '"So I start today."', tone: 'green', size: 74},
        ],
        '— the rule that keeps the streak alive',
      ),
      captions: words("Missed yesterday? Don't quit. Never miss twice."),
    },
    {
      kicker: b.statSource.toUpperCase(),
      headline: b.statClaim,
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'bars',
        label: 'Consistency beats intensity',
        prefix: 'Progress by week',
        highlight: 'last',
        accent: 'green',
        bars,
      },
      note: `${b.statClaim} — ${b.statSource}.`,
      captions: words(`${b.statSource}: ${lowerFirst(b.statClaim)}.`),
    },
    {
      headline: 'Make the first move tiny',
      accent: 'gold',
      duration: 5,
      visual: visual.icon('coin', {
        tag: {text: moneySave, tone: 'gold'},
        label: 'Too small to skip',
        glow: 'green',
        size: 430,
      }),
      captions: words(`Here's the fix. Put ${saveNum} dollars to work on payday. Too small to skip.`),
    },
    {
      headline: 'Same paycheck. Different patience.',
      accent: 'white',
      duration: 4.5,
      visual: {
        type: 'checklist',
        header: 'Same paycheck',
        items: [
          {text: 'Same income', tone: 'blue'},
          {text: 'Same bills', tone: 'blue'},
          {text: 'Different consistency', tone: 'green'},
        ],
      },
      captions: words('Same paycheck. Same bills. Different consistency.'),
    },
    {
      kicker: 'STEP 1 · START SMALL',
      headline: 'Make it too small to skip',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Wait for motivation',
          icon: 'flame',
          text: ['Starts big', 'Quits by Friday'],
          tone: 'red',
        },
        {
          title: 'Start small',
          icon: 'coin',
          text: [`${moneySave} a day`, 'Easy to repeat'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words('Step one: make it so small you cannot skip it.'),
    },
    {
      kicker: 'STEP 2 · AUTOMATE IT',
      headline: 'Pay yourself before you feel it',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'progress',
        label: 'Automatic transfer',
        value: 1,
        valueLabel: '100%',
        tone: 'green',
        days: [
          {label: 'Mon', active: true},
          {label: 'Tue', active: true},
          {label: 'Wed', active: true},
          {label: 'Thu', active: true},
          {label: 'Fri', active: true},
          {label: 'Sat'},
          {label: 'Sun'},
        ],
      },
      captions: words("Step two: automate it so motivation isn't invited."),
    },
    {
      kicker: 'STEP 3 · PROTECT THE STREAK',
      headline: 'Track the streak, not the mood',
      accent: 'gold',
      duration: 5.5,
      visual: visual.jar({
        label: 'Streak fund',
        amountText: moneySave,
        fill: 0.5,
        tone: 'green',
        bonus: {text: `BONUS +${moneyBonus}`, tone: 'gold'},
        goal: {
          icon: 'target',
          label: `${moneyGoal} ${cap(b.goalItem)}`,
          note: 'Watch the streak grow',
        },
      }),
      captions: words('Step three: track the streak, not your mood.'),
    },
    {
      headline: 'Back to the hard day',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: '"I don\'t feel like it."', tone: 'white', size: 64},
          {text: '"Do it anyway."', tone: 'green', size: 78},
        ],
        '— discipline over mood',
      ),
      captions: words("I don't feel like it. Do it anyway."),
    },
    {
      kicker: 'THE REAL COST OF QUITTING',
      headline: 'Quitting resets the clock',
      accent: 'green',
      duration: 5,
      visual: visual.items(
        [
          {icon: 'clock', label: 'Restart', value: 'Day 1', tone: 'red'},
          {icon: 'flame', label: 'Momentum', value: 'Lost', tone: 'red'},
          {icon: 'coin', label: 'Progress', value: 'Paused', tone: 'gold'},
        ],
        {columns: 3},
      ),
      captions: words("Here's what nobody warns you about. Quitting resets the clock."),
    },
    {
      kicker: 'THE COMPOUND EFFECT',
      headline: 'Same habit. Different decades.',
      accent: 'white',
      duration: 6,
      visual: {
        type: 'balance',
        left: {value: todayTotal, label: 'skipped today', tone: 'white'},
        right: {value: tenYearTotal, label: 'saved over 10 years', tone: 'green'},
        tilt: 0.85,
      },
      note: 'Illustrative example, not financial advice. Assumes the daily habit is kept for 10 years.',
      captions: words(
        `Skip ${saveNum} dollars a day. Ten years later you're down ${(saveNum * 365 * 10).toLocaleString('en-US')} dollars.`,
      ),
    },
    {
      kicker: laterKicker,
      headline: 'Goal reached. Still showing up.',
      accent: 'green',
      duration: 5,
      visual: visual.jar({
        label: 'Goal reached',
        amountText: moneyGoal,
        fill: 1,
        tone: 'green',
        bonus: {text: 'GOAL REACHED', tone: 'green'},
        goal: {
          icon: 'target',
          label: `${moneyGoal} ${cap(b.goalItem)}`,
          note: `Saved over ${b.outcomeMonths} months`,
        },
      }),
      captions: words(`${laterText}, the ${b.goalItem} is saved. You kept going.`),
    },
    {
      kicker: 'THE DIFFERENCE',
      headline: 'Motivation vs. discipline',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Waits for motivation',
          icon: 'flame',
          text: ['Starts when inspired', 'Quits when bored'],
          tone: 'red',
        },
        {
          title: 'Builds discipline',
          icon: 'target',
          text: ['Shows up daily', 'Lets habits compound'],
          tone: 'green',
        },
        'coin',
      ),
      captions: words('Motivation starts the story. Discipline finishes it.'),
    },
    {
      kicker: 'QUICK QUIZ',
      headline: 'Which habit builds wealth faster?',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'choice',
        revealDelay: 1.6,
        options: [
          {key: 'A', text: 'Wait for motivation', tone: 'red'},
          {key: 'B', text: 'Do the small habit daily', correct: true},
        ],
      },
      captions: words('Quick quiz. Which habit builds wealth faster?'),
    },
    {
      kicker: 'THE TAKEAWAY',
      headline: '',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: line1, tone: 'white', size: 96},
          {text: line2, tone: 'green', size: 104},
        ],
        'Small habits. Every day.',
      ),
      captions: words(b.takeaway),
    },
    {
      headline: '',
      accent: 'green',
      duration: 8,
      visual: {
        type: 'outro',
        handle: BRAND.handle,
        topics: MOTIVATION_TOPICS,
        followText: b.cta,
      },
      captions: words(b.outroNarration),
    },
  ];

  return episodeEnvelope(b, scenes, MOTIVATION_TOPICS, displayIdea);
}

/** Dedicated blueprint for habit-building ideas (Atomic Habits, small habits, habit loops). */
function buildHabitsEpisode(b, hookHeadline) {
  const displayIdea = cleanDisplayIdea(b.idea) || 'Small habits';
  const {line1, line2} = takeawayLines(b.takeaway);
  const moneyCost = money(b.cost);
  const moneyGoal = money(b.goalAmount);
  const moneySave = money(b.saveAmount);
  const moneyBonus = money(b.bonusAmount);
  const saveNum = Number(b.saveAmount) || 5;
  const tenYearTotal = money(b.cost * 365 * 10);
  const laterKicker = `${b.outcomeMonths} MONTHS LATER`;
  const laterText = `${b.outcomeMonths} months later`;
  const bars = Array.from({length: b.statAge}, (_, i) => ({
    label: `W${i + 1}`,
    value: b.statAge <= 1 ? 95 : Math.round(8 + (i / (b.statAge - 1)) * 87),
  }));
  const HABIT_TOPICS = ['Money Habits', 'Habit Formation', 'Personal Finance'];

  const scenes = [
    {
      kicker: 'THE HABIT LOOP',
      headline: hookHeadline || 'Small habits make saving automatic',
      accent: 'white',
      duration: 5.5,
      visual: visual.icon('sparkles', {
        label: 'Tiny habit. Automatic result.',
        glow: 'green',
        size: 430,
        tilt: -3,
      }),
      captions: words('Why do tiny habits beat your big money goals? Here is how to make saving automatic.'),
    },
    {
      headline: 'Make it 1% smaller than you think',
      accent: 'gold',
      duration: 5,
      visual: {
        type: 'checklist',
        header: 'The habit loop',
        items: [
          {text: 'Cue: payday lands', tone: 'blue'},
          {text: `Routine: transfer ${moneySave}`, tone: 'green'},
          {text: 'Reward: watch the streak', tone: 'gold'},
        ],
      },
      captions: words('Make the cue obvious. Make the routine tiny. Make the reward visible.'),
    },
    {
      headline: 'Make it obvious',
      accent: 'white',
      duration: 5,
      visual: {
        type: 'checklist',
        header: 'Design the cue',
        items: [
          {text: 'Name the account', tone: 'green'},
          {text: 'Set a payday reminder', tone: 'green'},
          {text: 'Automate the transfer', tone: 'blue'},
        ],
      },
      captions: words("Design the cue so you don't rely on willpower."),
    },
    {
      headline: 'Two minutes beats zero',
      accent: 'white',
      duration: 5,
      visual: visual.quote(
        [
          {text: `"Just save ${moneySave}."`, tone: 'white', size: 68},
          {text: '"That is the whole habit."', tone: 'green', size: 72},
        ],
        '— the two-minute rule',
      ),
      captions: words(`Start with a two-minute version. Just save ${saveNum} dollars.`),
    },
    {
      kicker: b.statSource.toUpperCase(),
      headline: b.statClaim,
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'bars',
        label: 'Consistency beats intensity',
        prefix: 'Progress by week',
        highlight: 'last',
        accent: 'green',
        bars,
      },
      note: `${b.statClaim} — ${b.statSource}.`,
      captions: words(`${b.statSource}: ${lowerFirst(b.statClaim)}.`),
    },
    {
      headline: 'Stack it on a routine you already have',
      accent: 'gold',
      duration: 5,
      visual: {
        type: 'checklist',
        header: 'Habit stacking',
        items: [
          {text: `After payday → transfer ${moneySave}`, tone: 'green'},
          {text: 'After coffee → check balance', tone: 'green'},
          {text: 'After Friday → log the streak', tone: 'blue'},
        ],
      },
      captions: words('Stack the new habit on something you already do every day.'),
    },
    {
      headline: 'Environment beats willpower',
      accent: 'white',
      duration: 5,
      visual: visual.compare(
        {
          title: 'Friction',
          icon: 'phone',
          text: ['Saving takes 5 steps', 'Overspending takes 1 tap'],
          tone: 'red',
        },
        {
          title: 'Easier choice',
          icon: 'bank',
          text: ['Saving takes 1 tap', 'Spending needs 5 steps'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words('Make saving one tap away. Make overspending one step harder.'),
    },
    {
      kicker: 'STEP 1 · START TINY',
      headline: 'Shrink the habit until it is easy',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Too big',
          icon: 'trophy',
          text: [`Save ${moneyGoal} this month`, 'Quits by week two'],
          tone: 'red',
        },
        {
          title: 'Tiny start',
          icon: 'coin',
          text: [`${moneySave} a day`, 'Too easy to skip'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words('Step one: shrink the habit until it takes two minutes.'),
    },
    {
      kicker: 'STEP 2 · STACK IT',
      headline: 'Attach it to payday',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'progress',
        label: 'Automatic payday transfer',
        value: 1,
        valueLabel: '100%',
        tone: 'green',
        days: [
          {label: 'Mon', active: true},
          {label: 'Tue', active: true},
          {label: 'Wed', active: true},
          {label: 'Thu', active: true},
          {label: 'Fri', active: true},
          {label: 'Sat'},
          {label: 'Sun'},
        ],
      },
      captions: words('Step two: attach it to payday and automate it once.'),
    },
    {
      kicker: 'STEP 3 · TRACK IT',
      headline: 'Track the streak, not the mood',
      accent: 'gold',
      duration: 5.5,
      visual: visual.jar({
        label: 'Habit jar',
        amountText: moneySave,
        fill: 0.5,
        tone: 'green',
        bonus: {text: `BONUS +${moneyBonus}`, tone: 'gold'},
        goal: {
          icon: 'target',
          label: `${moneyGoal} ${cap(b.goalItem)}`,
          note: 'Watch the streak grow',
        },
      }),
      captions: words('Step three: track the streak until the habit feels automatic.'),
    },
    {
      headline: 'Miss a day? Never miss twice',
      accent: 'white',
      duration: 5,
      visual: visual.quote(
        [
          {text: '"I missed a day."', tone: 'white', size: 64},
          {text: '"Never miss twice."', tone: 'green', size: 74},
        ],
        '— the rule that saves the habit',
      ),
      captions: words('Missed a day? Never miss twice.'),
    },
    {
      kicker: 'THE REAL COST OF QUITTING',
      headline: 'Quitting resets the habit clock',
      accent: 'green',
      duration: 5,
      visual: visual.items(
        [
          {icon: 'clock', label: 'Restart', value: 'Day 1', tone: 'red'},
          {icon: 'flame', label: 'Momentum', value: 'Lost', tone: 'red'},
          {icon: 'coin', label: 'Progress', value: 'Paused', tone: 'gold'},
        ],
        {columns: 3},
      ),
      captions: words("Here's what nobody warns you about. Quitting resets the habit clock."),
    },
    {
      kicker: 'THE COMPOUND EFFECT',
      headline: 'Same habit. Different decades.',
      accent: 'white',
      duration: 6,
      visual: {
        type: 'balance',
        left: {value: moneyCost, label: 'skipped today', tone: 'white'},
        right: {value: tenYearTotal, label: 'saved over 10 years', tone: 'green'},
        tilt: 0.85,
      },
      note: 'Illustrative example, not financial advice. Assumes the daily habit is kept for 10 years.',
      captions: words(
        `Skip ${saveNum} dollars a day. Ten years later you're down ${(saveNum * 365 * 10).toLocaleString('en-US')} dollars.`,
      ),
    },
    {
      kicker: laterKicker,
      headline: 'The habit pays for itself',
      accent: 'green',
      duration: 5,
      visual: visual.jar({
        label: 'Goal reached',
        amountText: moneyGoal,
        fill: 1,
        tone: 'green',
        bonus: {text: 'GOAL REACHED', tone: 'green'},
        goal: {
          icon: 'target',
          label: `${moneyGoal} ${cap(b.goalItem)}`,
          note: `Saved over ${b.outcomeMonths} months`,
        },
      }),
      captions: words(`${laterText}, the ${b.goalItem} is saved. You kept going.`),
    },
    {
      kicker: 'THE DIFFERENCE',
      headline: 'Goals vs. systems',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Goal thinking',
          icon: 'trophy',
          text: ['Waits for motivation', 'Stops after one finish'],
          tone: 'red',
        },
        {
          title: 'System thinking',
          icon: 'target',
          text: ['Shows up daily', 'Habits run automatically'],
          tone: 'green',
        },
        'coin',
      ),
      captions: words('Goals set the direction. Systems make saving automatic.'),
    },
    {
      kicker: 'QUICK QUIZ',
      headline: 'Which habit actually sticks?',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'choice',
        revealDelay: 1.6,
        options: [
          {key: 'A', text: `Save ${moneyGoal} once`, tone: 'red'},
          {key: 'B', text: `Save ${moneySave} every day`, correct: true},
        ],
      },
      captions: words('Which habit actually sticks?'),
    },
    {
      kicker: 'THE TAKEAWAY',
      headline: '',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: line1, tone: 'white', size: 96},
          {text: line2, tone: 'green', size: 104},
        ],
        'Make it obvious. Make it easy. Make it automatic.',
      ),
      captions: words(b.takeaway),
    },
    {
      headline: '',
      accent: 'green',
      duration: 8,
      visual: {
        type: 'outro',
        handle: BRAND.handle,
        topics: HABIT_TOPICS,
        followText: b.cta,
      },
      captions: words(b.outroNarration),
    },
  ];

  return episodeEnvelope(b, scenes, HABIT_TOPICS, displayIdea);
}

/** Dedicated blueprint for money-mindset ideas (scarcity vs. abundance, money identity). */
function buildMindsetEpisode(b, hookHeadline) {
  const displayIdea = cleanDisplayIdea(b.idea) || 'Your money mindset';
  const {line1, line2} = takeawayLines(b.takeaway);
  const moneyCost = money(b.cost);
  const moneyGoal = money(b.goalAmount);
  const moneySave = money(b.saveAmount);
  const moneyBonus = money(b.bonusAmount);
  const saveNum = Number(b.saveAmount) || 10;
  const tenYearTotal = money(b.cost * 365 * 10);
  const laterKicker = `${b.outcomeMonths} MONTHS LATER`;
  const laterText = `${b.outcomeMonths} months later`;
  const bars = Array.from({length: b.statAge}, (_, i) => ({
    label: `W${i + 1}`,
    value: b.statAge <= 1 ? 95 : Math.round(8 + (i / (b.statAge - 1)) * 87),
  }));
  const MINDSET_TOPICS = ['Money Mindset', 'Money Habits', 'Personal Finance'];

  const scenes = [
    {
      kicker: 'THE MONEY MIRROR',
      headline: hookHeadline || 'Which money mindset are you?',
      accent: 'white',
      duration: 5.5,
      visual: visual.icon('sparkles', {
        label: 'Two mindsets. Two money stories.',
        glow: 'gold',
        size: 430,
        tilt: -3,
      }),
      captions: words(`${hookHeadline || 'Which money mindset are you?'} Two money scripts. Two very different bank accounts.`),
    },
    {
      headline: 'Your bank account follows your beliefs',
      accent: 'gold',
      duration: 5,
      visual: {
        type: 'checklist',
        header: 'The money script',
        items: [
          {text: 'Money is a tool', tone: 'green'},
          {text: 'Money is a threat', tone: 'red'},
          {text: 'Repeat it every payday', tone: 'blue'},
        ],
      },
      captions: words('Your bank account follows the money story you repeat.'),
    },
    {
      headline: 'Watch your money words',
      accent: 'white',
      duration: 5,
      visual: visual.quote(
        [
          {text: '"I can\'t afford that."', tone: 'white', size: 62},
          {text: '"How can I afford that?"', tone: 'green', size: 68},
        ],
        '— one phrase changes the search',
      ),
      captions: words('Watch your words. One phrase changes what you notice.'),
    },
    {
      headline: 'Scarcity vs. abundance',
      accent: 'gold',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Scarcity script',
          icon: 'wallet',
          text: ['Protects what is left', 'Sees only bills'],
          tone: 'red',
        },
        {
          title: 'Abundance script',
          icon: 'bank',
          text: ['Asks what money can do', 'Sees choices'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words('Scarcity protects what is left. Abundance asks what money can do.'),
    },
    {
      kicker: b.statSource.toUpperCase(),
      headline: b.statClaim,
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'bars',
        label: 'Rewiring the money script',
        prefix: 'New mindset by week',
        highlight: 'last',
        accent: 'green',
        bars,
      },
      note: `${b.statClaim} — ${b.statSource}.`,
      captions: words(`${b.statSource}: ${lowerFirst(b.statClaim)}.`),
    },
    {
      headline: 'Spot the trigger',
      accent: 'gold',
      duration: 5,
      visual: {
        type: 'checklist',
        header: 'Payday patterns',
        items: [
          {text: 'Payday → treat yourself', tone: 'gold'},
          {text: 'Stress → tap your card', tone: 'red'},
          {text: 'Boredom → browse deals', tone: 'red'},
        ],
      },
      captions: words('Spot the moment your old money script takes over.'),
    },
    {
      headline: 'Same paycheck. Different script.',
      accent: 'white',
      duration: 4.5,
      visual: {
        type: 'checklist',
        header: 'Same paycheck',
        items: [
          {text: 'Same income', tone: 'blue'},
          {text: 'Same bills', tone: 'blue'},
          {text: 'Different money beliefs', tone: 'green'},
        ],
      },
      captions: words('Same paycheck. Same bills. Different script.'),
    },
    {
      kicker: 'STEP 1 · NOTICE',
      headline: 'Catch the story in real time',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Old script',
          icon: 'wallet',
          text: ['Money is always tight', 'I always mess this up'],
          tone: 'red',
        },
        {
          title: 'New question',
          icon: 'target',
          text: ['What is this costing me?', 'What would a saver do?'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words('Step one: catch the old money story in real time.'),
    },
    {
      kicker: 'STEP 2 · REWRITE',
      headline: 'Write a new money rule',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'checklist',
        header: 'New money rules',
        items: [
          {text: 'Pay myself first', tone: 'green'},
          {text: 'Ask: can I afford the future?', tone: 'green'},
          {text: 'Choose the boring option', tone: 'gold'},
        ],
      },
      captions: words('Step two: write a new money rule and repeat it out loud.'),
    },
    {
      kicker: 'STEP 3 · PROVE IT',
      headline: 'Take one small action',
      accent: 'gold',
      duration: 5.5,
      visual: visual.jar({
        label: 'Proof fund',
        amountText: moneySave,
        fill: 0.5,
        tone: 'green',
        bonus: {text: `FIRST WIN +${moneyBonus}`, tone: 'gold'},
        goal: {
          icon: 'target',
          label: `${moneyGoal} ${cap(b.goalItem)}`,
          note: 'Proof beats positive thinking',
        },
      }),
      captions: words('Step three: prove the new mindset with one small transfer today.'),
    },
    {
      headline: 'The hard day is the test',
      accent: 'white',
      duration: 5,
      visual: visual.quote(
        [
          {text: '"I don\'t feel like saving."', tone: 'white', size: 62},
          {text: '"That is the old script talking."', tone: 'green', size: 64},
        ],
        '— name it, then choose again',
      ),
      captions: words("I don't feel like saving. That is the old script talking."),
    },
    {
      kicker: 'THE REAL COST OF THE OLD SCRIPT',
      headline: 'Old beliefs charge interest',
      accent: 'green',
      duration: 5,
      visual: visual.items(
        [
          {icon: 'clock', label: 'Delay', value: 'Years', tone: 'red'},
          {icon: 'flame', label: 'Stress', value: 'Daily', tone: 'red'},
          {icon: 'coin', label: 'Missed growth', value: 'Real', tone: 'gold'},
        ],
        {columns: 3},
      ),
      captions: words("Here's what nobody warns you about. Old money beliefs charge interest."),
    },
    {
      kicker: 'THE COMPOUND EFFECT',
      headline: 'Same habit. Different decades.',
      accent: 'white',
      duration: 6,
      visual: {
        type: 'balance',
        left: {value: moneyCost, label: 'old choice today', tone: 'white'},
        right: {value: tenYearTotal, label: 'new habit over 10 years', tone: 'green'},
        tilt: 0.85,
      },
      note: 'Illustrative example, not financial advice. Assumes the daily habit is kept for 10 years.',
      captions: words(
        `Skip ${saveNum} dollars a day. Ten years later you're down ${(saveNum * 365 * 10).toLocaleString('en-US')} dollars.`,
      ),
    },
    {
      kicker: laterKicker,
      headline: 'New mindset. Real money.',
      accent: 'green',
      duration: 5,
      visual: visual.jar({
        label: 'Goal reached',
        amountText: moneyGoal,
        fill: 1,
        tone: 'green',
        bonus: {text: 'GOAL REACHED', tone: 'green'},
        goal: {
          icon: 'target',
          label: `${moneyGoal} ${cap(b.goalItem)}`,
          note: `Saved over ${b.outcomeMonths} months`,
        },
      }),
      captions: words(`${laterText}, the ${b.goalItem} is saved. Proof the new script works.`),
    },
    {
      kicker: 'THE DIFFERENCE',
      headline: 'Who you were vs. who you are becoming',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Old money identity',
          icon: 'wallet',
          text: ['Spends to feel better', 'Avoids the balance'],
          tone: 'red',
        },
        {
          title: 'New money identity',
          icon: 'bank',
          text: ['Saves before spending', 'Checks the plan'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words('You are not stuck with the old money identity.'),
    },
    {
      kicker: 'QUICK QUIZ',
      headline: 'Which script builds wealth faster?',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'choice',
        revealDelay: 1.6,
        options: [
          {key: 'A', text: 'I always stay broke', tone: 'red'},
          {key: 'B', text: 'I can learn to save', correct: true},
        ],
      },
      captions: words('Which script builds wealth faster?'),
    },
    {
      kicker: 'THE TAKEAWAY',
      headline: '',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: line1, tone: 'white', size: 96},
          {text: line2, tone: 'green', size: 104},
        ],
        'Name the script. Choose a new one.',
      ),
      captions: words(b.takeaway),
    },
    {
      headline: '',
      accent: 'green',
      duration: 8,
      visual: {
        type: 'outro',
        handle: BRAND.handle,
        topics: MINDSET_TOPICS,
        followText: b.cta,
      },
      captions: words(b.outroNarration),
    },
  ];

  return episodeEnvelope(b, scenes, MINDSET_TOPICS, displayIdea);
}

/* ------------------------------------------------------------------ */
/* Ranking race (light-theme animated bar-chart race)                  */
/* ------------------------------------------------------------------ */

const RANKING_PALETTE = [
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
];

function splitCsvLine(line) {
  const cells = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      cells.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur);
  return cells.map((c) => c.trim());
}

/** Parse CSV: name, flag, color, then one numeric column per year. */
export function parseRankingCsv(csvText) {
  const lines = String(csvText ?? '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (lines.length < 2) {
    throw new Error('Ranking data needs a header row and at least one entity row.');
  }
  const header = splitCsvLine(lines[0]).map((h) => h.replace(/^["']|["']$/g, '').trim());
  const yearCols = [];
  header.forEach((h, idx) => {
    if (/^(19|20)\d{2}$/.test(h)) yearCols.push({year: Number(h), idx});
  });
  if (yearCols.length === 0) {
    throw new Error('Ranking data needs at least one year column (e.g. 1950,1981,2026).');
  }
  let nameIdx = header.findIndex((h) => /^(name|entity|country|label|team|player)$/i.test(h));
  if (nameIdx < 0) {
    nameIdx = header.findIndex(
      (h, idx) =>
        !yearCols.some((yc) => yc.idx === idx) && !/^(flag|emoji|code|color|colour)$/i.test(h),
    );
  }
  if (nameIdx < 0) nameIdx = 0;
  const flagIdx = header.findIndex((h) => /^(flag|emoji|code)$/i.test(h));
  const colorIdx = header.findIndex((h) => /^(color|colour)$/i.test(h));

  const entities = [];
  const seen = new Set();
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const name = clean(cells[nameIdx] ?? '');
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (entities.length >= 24) break;
    const values = yearCols.map(({year, idx}) => {
      const rawCell = String(cells[idx] ?? '').replace(/[,$€£₹₦%\s]/g, '');
      const n = Number(rawCell || 0);
      return {year, value: Number.isFinite(n) ? n : 0};
    });
    const colorCell = colorIdx >= 0 ? clean(cells[colorIdx] ?? '') : '';
    entities.push({
      name,
      flag: flagIdx >= 0 ? clean(cells[flagIdx] ?? '') : '',
      color: /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(colorCell)
        ? colorCell
        : RANKING_PALETTE[entities.length % RANKING_PALETTE.length],
      values,
    });
  }
  if (entities.length === 0) throw new Error('No entity rows found in the ranking data.');
  const years = [...new Set(yearCols.map((y) => y.year))].sort((a, b) => a - b);
  return {years, entities};
}

function rankValueAt(values, year) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a.year - b.year);
  if (year <= sorted[0].year) return sorted[0].value;
  if (year >= sorted[sorted.length - 1].year) return sorted[sorted.length - 1].value;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (year >= a.year && year <= b.year) {
      const t = b.year === a.year ? 0 : (year - a.year) / (b.year - a.year);
      return a.value + (b.value - a.value) * t;
    }
  }
  return sorted[sorted.length - 1].value;
}

const formatRankNumber = (n) => {
  const v = Number(n) || 0;
  const rounded = Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : Math.round(v * 10) / 10;
  return rounded.toLocaleString('en-US');
};

function parseRankingSteps(b, parsed) {
  const {years, entities} = parsed;
  const firstYear = years[0];
  const lastYear = years[years.length - 1];
  const unit = b.rankingUnit ? ` ${b.rankingUnit}` : '';
  const rawLines = String(b.rankingCommentary ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  let steps = [];
  rawLines.forEach((line, index) => {
    const match = /^(\d{4})\s*[:|\-–—]\s*(.+)$/.exec(line);
    if (match) {
      const year = Math.min(lastYear, Math.max(firstYear, Number(match[1])));
      steps.push({year, text: clean(match[2])});
    } else if (rawLines.length > 1) {
      const year = Math.round(firstYear + (index / (rawLines.length - 1)) * (lastYear - firstYear));
      steps.push({year, text: clean(line)});
    } else {
      steps.push({year: firstYear, text: clean(line)});
    }
  });
  steps = steps.filter((step) => step.text);

  if (steps.length === 0) {
    const pickYears =
      years.length <= 7
        ? years
        : [
            years[0],
            years[Math.round((years.length - 1) / 3)],
            years[Math.round(((years.length - 1) * 2) / 3)],
            years[years.length - 1],
          ];
    const uniqueYears = [...new Set(pickYears)];
    for (const year of uniqueYears) {
      const top = [...entities]
        .map((e) => ({name: e.name, value: rankValueAt(e.values, year)}))
        .sort((a, b) => b.value - a.value)[0];
      steps.push({
        year,
        text: `${top.name} leads with ${formatRankNumber(top.value)}${unit}.`,
      });
    }
  }
  steps.sort((a, b) => a.year - b.year);
  return steps;
}

function speechYearRange(text) {
  return String(text ?? '').replace(/\((\d{4})\s*[–-]\s*(\d{4})\)/g, '($1 to $2)');
}

/** Build a single-scene Ranking Race episode (bar-chart race). */
export function buildRankingEpisode(b) {
  const parsed = parseRankingCsv(b.rankingCsv);
  const steps = parseRankingSteps(b, parsed);
  const {years} = parsed;
  const firstYear = years[0];
  const lastYear = years[years.length - 1];
  const title = clean(b.rankingTitle) || RANKING_DEFAULTS.title;
  const narration = [
    speechYearRange(title),
    ...steps.map((step) => `${step.year}. ${step.text}`),
  ].join(' ');
  const scene = {
    headline: '',
    accent: 'white',
    duration: Math.min(120, Math.max(10, Number(b.rankingDuration) || 32)),
    visual: {
      type: 'ranking',
      title,
      entities: parsed.entities,
      steps,
      disclaimer: clean(b.rankingDisclaimer) || RANKING_DEFAULTS.disclaimer,
      ...(b.rankingUnit ? {unit: b.rankingUnit} : {}),
      maxBars: b.rankingMaxBars || RANKING_DEFAULTS.maxBars,
    },
    captions: words(narration),
  };
  const episode = episodeEnvelope(
    b,
    [scene],
    ['Ranking', 'Data Visualization', 'Boring Cents'],
    title,
  );
  return {
    ...episode,
    settings: {
      ...episode.settings,
      showLiveOverlay: false,
      showProgress: false,
      splashSeconds: 0,
      voiceoverEngine: 'none',
      music: {src: 'audio/viral-beat.mp3', volume: 0.85},
    },
  };
}

function buildRankingPrompt(b, researchContext = null, episode = null) {
  const parsed = parseRankingCsv(b.rankingCsv);
  const {years, entities} = parsed;
  const steps = episode?.scenes?.[0]?.visual?.steps ?? parseRankingSteps(b, parsed);
  const firstYear = years[0];
  const lastYear = years[years.length - 1];
  const title = clean(b.rankingTitle) || RANKING_DEFAULTS.title;
  const titleIdea = cleanSentence(title);
  const topAt = (year) =>
    [...entities]
      .map((e) => ({name: e.name, value: rankValueAt(e.values, year)}))
      .sort((a, b) => b.value - a.value)[0];
  const firstTop = topAt(firstYear);
  const lastTop = topAt(lastYear);
  const unit = b.rankingUnit ? ` ${b.rankingUnit}` : '';
  const rawTitles = [
    titleIdea,
    `${titleIdea} — Bar Chart Race`,
    `Watch ${firstYear}–${lastYear} in One Chart`,
    `${lastTop.name} Takes the Lead (${lastYear})`,
    `Who Led ${firstTop.name === lastTop.name ? 'Every Year' : 'Every Decade'}?`,
  ];
  const seen = new Set();
  const titles = rawTitles
    .filter((t) => {
      const k = t.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .concat(['Bar Chart Race: The Full Timeline', 'Who Wins Over Time?'])
    .slice(0, 5);
  const hooks = steps.slice(0, 4).map((s) => `${s.year}: ${s.text}`);
  const entitySummary = entities
    .map(
      (e) =>
        `${e.name} (${firstYear}: ${formatRankNumber(rankValueAt(e.values, firstYear))}${unit}, ${lastYear}: ${formatRankNumber(rankValueAt(e.values, lastYear))}${unit})`,
    )
    .join('; ');
  const prompt = `You are the writer and data-video director for ${BRAND.name} (${BRAND.handle}), a faceless YouTube Shorts channel for adults.

RANKING RACE VIDEO — ${title}
- Format: vertical 9:16, light clean background, ~30–45 seconds, animated horizontal bar-chart race.
- Audio: NO voiceover. Use an energetic viral-style background beat (built-in track) and let the on-screen side commentary carry the story.
- Visual style: bold 2-line title at the top; ranked colored horizontal bars (largest on top) with entity names inside, flags/icons and numeric values at the end; large animated year counter and side commentary; bottom source/disclaimer.
- Years: ${firstYear} → ${lastYear}
- Entities: ${entitySummary}
- Commentary beats: ${steps.map((s) => `${s.year}: ${s.text}`).join(' | ')}
- Source / disclaimer: ${clean(b.rankingDisclaimer) || RANKING_DEFAULTS.disclaimer}

RULES
1. Lead with a clear promise and the years covered within the first 3 words.
2. Every beat names the leader and one number; keep narration short, concrete and easy to follow.
3. Make the year progression the story: who starts ahead, who closes the gap, who wins at the end.
4. Keep every claim tied to the supplied data. Do not invent numbers, sources or rankings.
5. End with the final leader, the last year and a crisp takeaway.
6. If data is illustrative or estimated, keep the on-screen disclaimer honest.`;

  const description = `${title}. A ${firstYear}–${lastYear} bar-chart race. ${steps
    .map((s) => `${s.year}: ${s.text}`)
    .join(' ')}\n\nSource / notes: ${clean(b.rankingDisclaimer) || RANKING_DEFAULTS.disclaimer}\n\n#BarChartRace #DataVisualization #Ranking #BoringCents`;
  const tags = Array.from(
    new Set([
      'bar chart race',
      'ranking video',
      'data visualization',
      'timeline comparison',
      'ranking over time',
      ...entities.slice(0, 3).map((e) => e.name.toLowerCase()),
      'boring cents',
    ]),
  ).slice(0, 12);
  return {
    prompt,
    titles,
    hooks,
    description,
    tags,
    headline: title,
    format: 'ranking',
    inspiredBy:
      researchContext?.selectedVideo?.title ||
      researchContext?.inspirations?.[0]?.title ||
      null,
  };
}

/** Build the Episode JSON (silent; `npm run narrate` adds WAVs + timings). */
export function buildEpisode(briefInput) {
  const b = normalizeBrief(briefInput);
  if (b.format === 'ranking') return buildRankingEpisode(b);
  const fmt = FORMATS[b.format];
  if (b.topic === 'car') {
    return buildCarEpisode(b, b.headline || 'Poor vs rich: how they buy a car');
  }
  if (b.topic === 'habits') {
    return buildHabitsEpisode(b, b.headline || motivationHeadline(b.idea));
  }
  if (b.topic === 'mindset') {
    return buildMindsetEpisode(b, b.headline || mindsetHeadline(b.idea));
  }
  if (b.topic === 'motivation') {
    return buildMotivationEpisode(b, b.headline || motivationHeadline(b.idea));
  }
  const hookHeadline = b.headline || clampText(cleanDisplayIdea(b.idea), 46);
  const itemCap = cap(b.item);
  const goalCap = cap(b.goalItem);
  const moneyCost = money(b.cost);
  const moneyCheckout = money(b.checkout);
  const moneyGoal = money(b.goalAmount);
  const moneySave = money(b.saveAmount);
  const moneyBonus = money(b.bonusAmount);
  const extras = Math.max(0, b.checkout - b.cost);
  const washCost = b.cost / 4;

  // Takeaway split across two big quote lines.
  const sentences =
    b.takeaway.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [b.takeaway];
  let line1;
  let line2;
  if (sentences.length >= 2) {
    line1 = sentences[0];
    line2 = sentences.slice(1).join(' ');
  } else {
    const w = words(b.takeaway);
    const mid = Math.ceil(w.length / 2);
    line1 = w.slice(0, mid).join(' ');
    line2 = w.slice(mid).join(' ');
  }

  const bars = Array.from({length: b.statAge}, (_, i) => {
    const week = i + 1;
    const value =
      b.statAge <= 1 ? 95 : Math.round(8 + (i / (b.statAge - 1)) * 87);
    return {label: `W${week}`, value};
  });

  const receiptRows = [{label: itemCap, value: moneyCost, tone: 'red'}];
  if (extras > 0) receiptRows.push({label: 'Little extras', value: money(extras), tone: 'red'});

  const scenes = [
    {
      kicker: fmt.hookKicker,
      headline: hookHeadline,
      accent: 'white',
      duration: 5.5,
      visual: visual.icon('wallet', {label: fmt.hookLabel, glow: 'green', size: 400}),
      captions: words(`${cleanDisplayIdea(b.idea)}. Here's what most people miss about your money.`),
    },
    {
      headline: `It starts with a ${moneyCost} ${b.item}`,
      accent: 'gold',
      duration: 4.5,
      visual: visual.icon('cup', {
        tag: {text: moneyCost, tone: 'gold'},
        badge: 'x1',
        label: 'One small impulse buy',
        glow: 'green',
        size: 430,
        tilt: -4,
      }),
      captions: words(`It starts with a ${moneyCost} ${b.item}.`),
    },
    {
      headline: `The ${moneyCheckout} checkout`,
      accent: 'red',
      duration: 5,
      visual: {
        type: 'receipt',
        title: "Today's expenses",
        rows: receiptRows,
        total: {label: 'Total', value: moneyCheckout, tone: 'red'},
      },
      captions: words(`A quick ${moneyCheckout} checkout.`),
    },
    {
      headline: 'No price tag feels real',
      accent: 'gold',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: '"Just tap your card."', tone: 'white', size: 64},
          {text: `"It's only ${moneyCost}."`, tone: 'red', size: 72},
        ],
        '— every checkout, everywhere',
      ),
      captions: words(`Just tap your card. It's only ${moneyCost}.`),
    },
    {
      kicker: b.statSource.toUpperCase(),
      headline: b.statClaim,
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'bars',
        label: 'Habits take weeks to lock in',
        prefix: 'Habit strength by week',
        highlight: 'last',
        accent: 'green',
        bars,
      },
      note: `${b.statClaim} — ${b.statSource} research.`,
      captions: words(`${b.statSource} researchers found ${lowerFirst(b.statClaim)}.`),
    },
    {
      kicker: 'REAL-WORLD PRACTICE',
      headline: 'Day 1: the first auto-transfer',
      accent: 'green',
      duration: 5,
      visual: {
        type: 'progress',
        label: 'First auto-transfer',
        value: 1,
        valueLabel: '100%',
        tone: 'green',
        days: [
          {label: 'Mon', active: true},
          {label: 'Tue', active: true},
          {label: 'Wed', active: true},
          {label: 'Thu', active: true},
          {label: 'Fri', active: true},
          {label: 'Sat'},
          {label: 'Sun'},
        ],
      },
      captions: words('Day one, the first automatic transfer changes everything.'),
    },
    {
      headline: 'Same paycheck. Different script.',
      accent: 'white',
      duration: 4.5,
      visual: {
        type: 'checklist',
        header: 'Same paycheck',
        items: [
          {text: 'Same salary', tone: 'blue'},
          {text: 'Same bills', tone: 'blue'},
          {text: `Same ${moneyCost} ${b.item}`, tone: 'green'},
        ],
      },
      captions: words(
        `Same salary. Same bills. Same ${moneyCost} ${b.item}. Different script.`,
      ),
    },
    {
      kicker: 'STEP 1 · PAY YOURSELF FIRST',
      headline: 'Save first. Spend the rest.',
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(
        {
          title: 'Spend first',
          icon: 'wallet',
          text: ['Bills, then treats', 'Save what is left'],
          tone: 'red',
        },
        {
          title: 'Save first',
          icon: 'bank',
          text: ['Save 20% first', 'Spend what is left'],
          tone: 'green',
        },
        'sparkles',
      ),
      captions: words(b.steps[0] || DEFAULT_STEPS[0]),
    },
    {
      kicker: 'STEP 2',
      headline: 'Three jars. Three jobs.',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'jars',
        header: 'Every dollar gets a job',
        jars: [
          {label: 'Spend', tone: 'gold', fill: 0.35},
          {label: 'Save', tone: 'green', fill: 0.58},
          {label: 'Invest', tone: 'blue', fill: 0.2},
        ],
      },
      captions: words(b.steps[1] || DEFAULT_STEPS[1]),
    },
    {
      kicker: 'STEP 3',
      headline: 'Make saving automatic',
      accent: 'gold',
      duration: 5.5,
      visual: visual.jar({
        label: 'Save jar',
        amountText: moneySave,
        fill: 0.5,
        tone: 'green',
        bonus: {text: `BONUS +${moneyBonus}`, tone: 'gold'},
        goal: {icon: 'target', label: `${moneyGoal} ${b.goalItem}`, note: 'The goal stays visible'},
      }),
      captions: words(
        b.steps[2] || `Save ${moneySave}, and add a ${moneyBonus} bonus to savings.`,
      ),
    },
    {
      headline: 'Back at the checkout',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: '"You can have it —"', tone: 'white', size: 70},
          {text: '"with your own money."', tone: 'green', size: 74},
        ],
        '— the money-smart adult, back at the checkout',
      ),
      captions: words('You can have it, with your own money.'),
    },
    {
      kicker: 'THE PRICE IN REAL WORK',
      headline: `${moneyCost} = 4 coffees`,
      accent: 'green',
      duration: 5,
      visual: visual.items(
        Array.from({length: 4}, () => ({
          icon: 'cup',
          label: 'Takeaway coffee',
          value: `$${washCost.toFixed(2)}`,
          tone: 'green',
        })),
      ),
      captions: words(
        `That ${b.item} is four takeaway coffees. Small leaks add up.`,
      ),
    },
    {
      kicker: 'THE COMPOUND EFFECT',
      headline: 'Same habit. Different decades.',
      accent: 'white',
      duration: 6,
      visual: {
        type: 'balance',
        left: {value: moneyCost, label: 'spent today', tone: 'white'},
        right: {value: '$12,000', label: 'saved over time', tone: 'green'},
        tilt: 0.85,
      },
      note: 'Illustrative example, not financial advice. Small, repeated savings add up.',
      captions: words('A saving habit turns small money into real money.'),
    },
    {
      kicker: `${b.outcomeMonths} MONTHS LATER`,
      headline: `The ${b.goalItem}, paid in cash`,
      accent: 'green',
      duration: 5,
      visual: visual.jar({
        label: 'Save jar',
        amountText: moneyGoal,
        fill: 1,
        tone: 'green',
        bonus: {text: 'GOAL REACHED', tone: 'green'},
        goal: {
          icon: 'target',
          label: `${moneyGoal} ${goalCap}`,
          note: `Saved over ${b.outcomeMonths} months`,
        },
      }),
      captions: words(
        `${b.outcomeMonths} months later, the ${b.goalItem} is paid for. In cash.`,
      ),
    },
    {
      kicker: 'THE DIFFERENCE',
      headline: fmt.compareHeadline,
      accent: 'white',
      duration: 5.5,
      visual: visual.compare(fmt.compareLeft, fmt.compareRight, 'cup'),
      captions: words(fmt.compareCaptions),
    },
    {
      kicker: 'QUICK QUIZ',
      headline: 'Which pattern builds wealth faster?',
      accent: 'white',
      duration: 5.5,
      visual: {
        type: 'choice',
        revealDelay: 1.6,
        options: [
          {key: 'A', text: fmt.quizOptionA, tone: 'red'},
          {key: 'B', text: fmt.quizOptionB, correct: true},
        ],
      },
      captions: words('Which pattern builds wealth faster?'),
    },
    {
      kicker: 'THE TAKEAWAY',
      headline: '',
      accent: 'green',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: line1, tone: 'white', size: 96},
          {text: line2, tone: 'green', size: 104},
        ],
        'The best money habit is the one you automate.',
      ),
      captions: words(b.takeaway),
    },
    {
      headline: '',
      accent: 'green',
      duration: 8,
      visual: {
        type: 'outro',
        handle: BRAND.handle,
        topics: ['Money Habits', 'Personal Finance', 'Budgeting'],
        followText: b.cta,
      },
      captions: words(b.outroNarration),
    },
  ];

  return episodeEnvelope(b, scenes, ['Money Habits', 'Personal Finance', 'Budgeting']);
}

function extractKeywords(texts, limit = 8) {
  const counts = new Map();
  for (const text of texts) {
    for (const raw of clean(text).toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []) {
      const w = raw.replace(/^['-]+|['-]+$/g, '');
      if (w.length < 3 || STOPWORDS.has(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([w]) => w);
}

const TITLE_HOOK_TESTS = [
  {label: 'a number or price', test: (t) => /[$€£₹₦]|\d/.test(t)},
  {label: 'a direct question', test: (t) => /\?/.test(t)},
  {label: 'a comparison ("vs", "instead")', test: (t) => /\b(vs\.?|versus|instead|better than)\b/i.test(t)},
  {label: 'direct viewer address ("you" / "your")', test: (t) => /\b(you|your|you're|yourself)\b/i.test(t)},
  {label: 'a how-to / why / stop hook', test: (t) => /\b(how|why|stop|don't|never|secret|method|mistake|rule|way|should)\b/i.test(t)},
  {label: 'a bracket or dash twist', test: (t) => /[()[\]—–-]/.test(t)},
  {label: 'a short title (≤ 45 characters)', test: (t) => clean(t).length <= 45},
];

/** Describe the hook formulas a title uses (mirrors the Research tab patterns). */
export function analyzeTitleHooks(title) {
  const text = clean(title);
  if (!text) return [];
  return TITLE_HOOK_TESTS.filter((h) => h.test(text)).map((h) => h.label);
}

function extractNicheContext(researchContext) {
  const raw =
    researchContext?.niche && typeof researchContext.niche === 'object'
      ? researchContext.niche
      : null;
  if (!raw) return null;
  const name = clean(raw.name).slice(0, 60);
  if (!name) return null;
  return {
    name,
    audience: clean(raw.audience).slice(0, 80) || 'beginners',
    angle: clean(raw.angle).slice(0, 200),
  };
}

function extractInspirationContext(researchContext) {
  const raw =
    researchContext?.inspiration && typeof researchContext.inspiration === 'object'
      ? researchContext.inspiration
      : null;
  if (!raw) return null;
  const title = clean(raw.title).slice(0, 180);
  const url = clean(raw.url).slice(0, 500);
  const description = clean(raw.description).slice(0, 900);
  const note = clean(raw.note).slice(0, 300);
  const author = clean(raw.author).slice(0, 100);
  const keywords = Array.isArray(raw.keywords)
    ? raw.keywords.map((k) => clean(k).toLowerCase().slice(0, 40)).filter(Boolean).slice(0, 12)
    : [];
  if (!title && !url && !description && !note && !keywords.length) return null;
  return {title, url, description, note, author, keywords};
}

function fallbackNicheForBrief(b) {
  return {
    name: clean(b?.idea).slice(0, 60) || 'general',
    audience: 'beginners',
    angle: '',
  };
}

function isMoneyNiche(name) {
  return /\b(money|finance|financial|budget\w*|saving|save|invest\w*|wealth|debt|credit|income|retire\w*|paycheck|frugal|spend\w*|cash)\b/i.test(
    String(name || ''),
  );
}

function nicheTopicParts(niche) {
  const fullName = clean(niche?.name);
  const match = /\s+for\s+(.+)$/i.exec(fullName);
  const topic = (match ? fullName.slice(0, match.index) : fullName).trim() || fullName;
  const audience = clean(niche?.audience) || (match ? match[1].trim() : '') || 'beginners';
  return {
    topic,
    topicTitle: titleCase(topic),
    topicLower: topic.toLowerCase(),
    audience,
    audienceLower: audience.toLowerCase(),
  };
}

const MONEY_TAKEAWAYS = [
  'Save first. Spend second.',
  'Buy the car, not the payment.',
  'Small habits make saving automatic.',
  'Change the money script, change the result.',
  'Never give up on your money goals.',
];

function nicheTakeaway(b, niche, parts) {
  const angle = clean(niche.angle);
  return cap(
    !MONEY_TAKEAWAYS.includes(b.takeaway) && b.takeaway
      ? b.takeaway
      : angle || `Master the basics of ${parts.topicLower}, one step at a time.`,
  );
}

function nicheCta(b, parts) {
  return /money|car|paycheck|saving/i.test(b.cta || '') || !b.cta
    ? `Follow for more ${parts.topicLower} tips`
    : b.cta;
}

function nicheOutro(b, parts) {
  return /money|car|paycheck|saving/i.test(b.outroNarration || '') || !b.outroNarration
    ? `Follow for more simple ${parts.topicLower} tips.`
    : b.outroNarration;
}

function buildNichePrompt(b, niche, researchContext = null) {
  const parts = nicheTopicParts(niche);
  const takeaway = nicheTakeaway(b, niche, parts);
  const cta = nicheCta(b, parts);
  const ideaText = cleanDisplayIdea(b.idea);
  const titleIdea = cap(cleanSentence(ideaText));
  const titlePool = [
    titleIdea,
    `${parts.topicTitle} for ${titleCase(parts.audience)}: Start Here`,
    `Stop Making These ${parts.topicTitle} Mistakes`,
    `${parts.topicTitle}: What Actually Works`,
    `The ${parts.topicTitle} Tip Nobody Told You`,
    `A Simple ${parts.topicTitle} Habit That Sticks`,
  ];
  const seen = new Set();
  const titles = titlePool
    .map((t) => clampText(clean(t), 68).replace(/…$/, ''))
    .filter((t) => {
      const k = t.toLowerCase();
      if (!t || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 5);
  const hooks = [
    `${ideaText} — here is the fast version.`,
    `Most ${parts.audienceLower} miss this about ${parts.topicLower}.`,
    'Stop guessing. Use one simple system.',
    `One small change makes ${parts.topicLower} click.`,
  ];
  const tags = [
    niche.name.toLowerCase(),
    parts.topicLower,
    `${parts.topicLower} for beginners`,
    `${parts.topicLower} tips`,
    parts.audienceLower,
    'how to',
    'beginner guide',
    'tips and tricks',
    'short video',
    'boring cents',
  ];
  const uniqueTags = [];
  const inspirationForTags = extractInspirationContext(researchContext);
  if (inspirationForTags?.keywords?.length) {
    tags.unshift(...inspirationForTags.keywords.slice(0, 4));
  }
  for (const tag of tags) {
    const value = clean(tag).toLowerCase();
    if (value && !uniqueTags.includes(value)) uniqueTags.push(value);
  }
  const hashtag = (value) =>
    String(value || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 30);
  const hashtags = [
    `#${hashtag(parts.topicTitle) || 'Shorts'}`,
    '#Shorts',
    '#HowTo',
    '#BeginnerTips',
    '#BoringCents',
  ].join(' ');
  const description = `${titleIdea} — a quick ${parts.topicLower} lesson for ${parts.audienceLower}.\n\n${cta}: ${BRAND.handle}\n\n${hashtags}`;
  const researchBits = [];
  if (researchContext) {
    const inspiration = extractInspirationContext(researchContext);
    if (inspiration?.title) {
      researchBits.push(
        `- Inspiration video: “${inspiration.title}”${inspiration.author ? ` by ${inspiration.author}` : ''}. Borrow its hook and structure as direction, but create a fresh original video — never copy its title, script or visuals.`,
      );
    }
    if (inspiration?.keywords?.length) {
      researchBits.push(`- Inspiration keywords: ${inspiration.keywords.slice(0, 8).join(', ')}.`);
    }
    if (inspiration?.description) {
      researchBits.push(`- Inspiration description: ${inspiration.description.slice(0, 300)}`);
    }
    if (inspiration?.note) researchBits.push(`- Creator note: ${inspiration.note}`);
    const insights = Array.isArray(researchContext.insights) ? researchContext.insights : [];
    if (insights.length) researchBits.push(`- What is working in this niche: ${insights.slice(0, 3).join(' ')}`);
    const keywords = Array.isArray(researchContext.keywords) ? researchContext.keywords : [];
    if (keywords.length) researchBits.push(`- Recurring niche words: ${keywords.slice(0, 8).join(', ')}.`);
    const sources = Array.isArray(researchContext.inspirations) ? researchContext.inspirations : [];
    if (sources.length) {
      researchBits.push(
        `- Inspiration sources: ${sources
          .slice(0, 4)
          .map((s) => `“${clean(s.title || s.text || s.name)}”`)
          .join(', ')}.`,
      );
    }
  }
  const prompt = `You are the writer and visual director for ${BRAND.name} (${BRAND.handle}), a faceless YouTube Shorts channel.

BRAND & NICHE
- Channel style: ${BRAND.name} — simple, direct, visual lessons with bold on-screen text.
- Niche: ${niche.name}
- Audience: ${niche.audience}
${niche.angle ? `- Creator angle: ${niche.angle}\n` : ''}- Format: vertical 9:16, about ${b.duration} seconds, spoken narration + word-by-word captions.
- Visual style: dark charcoal background, bold top headline with a small kicker label, one large animated infographic or icon in the centre, subtle green/gold glow, persistent bottom watermark "${BRAND.name} ${BRAND.handle}", then a host-card outro with a follow button and an end splash.

THIS VIDEO
- Idea / topic: ${ideaText}
- Hook headline (on screen): ${b.headline || clampText(ideaText, 46)}
- Takeaway: ${takeaway}
- Outro button: ${cta}
${researchBits.length ? `\nNICHE RESEARCH SIGNAL\n${researchBits.join('\n')}\n` : ''}
SCRIPT RULES (RETENTION-FIRST)
1. First 3 words = pattern interrupt: a bold claim, a number, a contradiction, or the question the viewer is already asking. No "welcome", no slow intro, no "in this video".
2. Open a curiosity loop in scene 1 and pay it off in the final third.
3. Every caption is 1–4 words and matches the spoken narration word-for-word; total narration 80–140 words.
4. One idea per scene. You decide the strongest video format and structure for this specific idea — let the content shape the hook, scene order, pacing and payoff. Do not use a fixed template, and change the approach if it starts to feel predictable.
5. Improve the format as you go: if a scene repeats the same pattern, replace it with a stronger beat, and vary the visuals across scenes instead of repeating one layout.
6. Re-hook at the midpoint with a surprising line or a "here is the part most people miss" moment.
7. Write for the ear: second person ("you"), contrast ("most people… you…"), short punchy sentences, concrete wording. One breath per sentence. Avoid repeating the same sentence pattern or rhythm in every scene.
8. Do not invent fake studies, statistics or claims. If an example is illustrative, say so on screen.
9. End with the takeaway "${takeaway}" and the CTA "${cta}". Before the CTA, call back the opening hook.

DELIVERABLE
Write the final video as 10–14 scenes. For each scene give:
- kicker (optional) and headline (max 6 words)
- visual type + props (choose from icon, checklist, compare, choice, progress, quote, items, outro) — vary the visual types across scenes
- caption words in spoken order
- a one-line voiceover delivery note

Then give 5 short YouTube titles (<60 characters), 3 thumbnail/hook text ideas (<7 words), a 3-line description with hashtags, and 8–12 relevant tags for the ${niche.name} audience.`;
  return {
    prompt,
    titles,
    hooks,
    description,
    tags: uniqueTags,
    headline: b.headline || clampText(ideaText, 46),
    format: 'general',
    inspiredBy:
      researchContext?.inspirations?.[0]?.title ||
      researchContext?.selectedVideo?.title ||
      null,
  };
}

/** Pull practical, niche-specific talking points without inventing facts or stats. */
function buildContextPack(b, niche, parts, ideaText, inspiration = null) {
  const inspBlob = inspiration
    ? `${inspiration.title || ''} ${inspiration.description || ''} ${inspiration.note || ''} ${(inspiration.keywords || []).join(' ')}`
    : '';
  const blob = `${parts.topicLower} ${ideaText} ${niche.angle || ''} ${inspBlob}`.toLowerCase();
  const countMatch = String(ideaText).match(/\b([2-9]|10)\b/);
  const wantedCount = countMatch ? Math.min(5, Math.max(2, Number(countMatch[1]))) : 3;
  let pack;
  if (/\bchess|gambit|endgame|checkmate|opening|tactics\b/.test(blob)) {
    pack = {
      domain: 'chess',
      icon: 'trophy',
      subject: 'Chess Openings',
      mistakes: [
        'Memorizing moves before understanding the plan',
        'Ignoring the center and king safety',
        'Playing a new opening every game',
        'Skipping the review after a game',
        'Copying long lines you cannot explain',
      ],
      steps: [
        'Pick one opening for White and one for Black',
        'Learn the first 6 moves and the main idea',
        'Review one game and note where you left the plan',
      ],
      rule: 'Develop your pieces, protect your king, then attack',
      trap: 'One careless move can lose a piece before move ten',
      quizQuestion: 'What improves your openings fastest?',
      quizA: 'Memorize every line',
      quizB: 'Learn one plan and review your games',
    };
  } else if (/\b(cook|cooking|recipe|kitchen|baking|bake|meal|food|chef)\b/.test(blob)) {
    pack = {
      domain: 'cooking',
      icon: 'flame',
      subject: 'Home Cooking',
      mistakes: [
        'Starting to cook before reading the recipe',
        'Heating the pan too low',
        'Not tasting until the very end',
        'Changing too many things at once',
        'Crowding the pan so food steams',
      ],
      steps: [
        'Read the recipe once before you start',
        'Prep every ingredient before turning on the heat',
        'Taste, season, and adjust before serving',
      ],
      rule: 'Prep first, then cook with steady heat',
      trap: 'A crowded pan steams instead of browning',
      quizQuestion: 'What improves a recipe fastest?',
      quizA: 'Change five things at once',
      quizB: 'Prep first and taste as you go',
    };
  } else if (/\b(fitness|workout|exercise|gym|training|muscle|running|yoga|stretch)\b/.test(blob)) {
    pack = {
      domain: 'fitness',
      icon: 'heart',
      subject: 'Beginner Fitness',
      mistakes: [
        'Skipping the warm-up',
        'Adding weight before mastering form',
        'Training hard every day with no rest',
        'Changing the whole routine every week',
        'Chasing soreness instead of progress',
      ],
      steps: [
        'Learn one basic movement first',
        'Practice it 3 times a week',
        'Add rest and track your progress',
      ],
      rule: 'Master form first, then add difficulty',
      trap: 'Too much too soon is how injuries start',
      quizQuestion: 'What builds progress fastest?',
      quizA: 'Train hard every single day',
      quizB: 'Use good form and planned rest',
    };
  } else if (/\b(money|finance|financial|budget|saving|save|invest|wealth|debt|credit|income|paycheck)\b/.test(blob)) {
    pack = {
      domain: 'money',
      icon: 'wallet',
      subject: 'Money Habits',
      mistakes: [
        'Spending before saving',
        'Skipping the emergency fund',
        'Keeping up with expensive habits',
        'Ignoring small recurring charges',
        'Waiting for the perfect moment to start',
      ],
      steps: [
        'Save a small amount first',
        'Automate the transfer on payday',
        'Review your spending each week',
      ],
      rule: 'Pay yourself first, then spend what is left',
      trap: 'Small leaks add up quietly every month',
      quizQuestion: 'Which habit builds savings fastest?',
      quizA: 'Save whatever is left at month end',
      quizB: 'Save automatically on payday',
    };
  } else if (/\b(cod(e|ing)|programming|python|javascript|developer|software|web)\b/.test(blob)) {
    pack = {
      domain: 'coding',
      icon: 'target',
      subject: 'Coding Basics',
      mistakes: [
        'Copying code without understanding it',
        'Skipping the fundamentals',
        'Building too many projects at once',
        'Not debugging step by step',
        'Never reading error messages',
      ],
      steps: [
        'Pick one small project',
        'Build it one step at a time',
        'Review, test, and refactor',
      ],
      rule: 'Small working steps beat giant rewrites',
      trap: 'Code you cannot explain will break later',
      quizQuestion: 'What improves coding fastest?',
      quizA: 'Copy a big template',
      quizB: 'Build one small project step by step',
    };
  } else {
    const topicLower = parts.topicLower;
    pack = {
      domain: 'general',
      icon: 'target',
      subject: parts.topicTitle,
      mistakes: [
        `Trying too many ${topicLower} tips at once`,
        `Skipping the ${topicLower} basics`,
        'Copying others without understanding why it works',
        'Not reviewing what went wrong',
        'Changing the plan every day',
      ],
      steps: [
        `Pick one ${topicLower} rule to focus on`,
        `Practice it for 7 days`,
        'Review what worked and adjust',
      ],
      rule: `Keep ${topicLower} simple and repeatable`,
      trap: `Rushing ${topicLower} before the basics feel automatic`,
      quizQuestion: `What improves your ${topicLower} fastest?`,
      quizA: 'Try every tip at once',
      quizB: 'Master one rule, then review',
    };
  }
  return {
    ...pack,
    count: Math.min(wantedCount, pack.mistakes.length),
  };
}

/** A contextual, no-fabrication episode built from the niche, audience and idea. */
function buildNicheEpisode(b, niche, inspiration = null) {
  const parts = nicheTopicParts(niche);
  const ideaText = cleanDisplayIdea(b.idea);
  const ideaLower = ideaText.toLowerCase();
  const hookHeadline = b.headline || clampText(ideaText, 46);
  const takeaway = nicheTakeaway(b, niche, parts);
  const takeParts = takeawayLines(takeaway);
  const cta = nicheCta(b, parts);
  const outroNarration = nicheOutro(b, parts);
  const pack = buildContextPack(b, niche, parts, ideaText, inspiration);
  const stripEnd = (value) => clean(value).replace(/[.!?]+$/, '');
  const lower = (value) => {
    const t = stripEnd(value);
    return t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
  };
  const ideaType = /\bmyth|truth|secret|really|lie\b/.test(ideaLower)
    ? 'myth'
    : /\bvs\.?|versus|compare|difference|better than\b/.test(ideaLower)
      ? 'compare'
      : /\btrap\b/.test(ideaLower)
        ? 'trap'
        : /\bmistake|avoid|stop|wrong|don'?t|never\b/.test(ideaLower)
          ? 'mistake'
          : /\bhow|start|guide|beginner|basic|rule|step|system|checklist\b/.test(ideaLower)
            ? 'howto'
            : 'tips';

  const sceneCompare = (headline, leftTitle, leftText, rightTitle, rightText, bottomIcon, caption) => ({
    headline,
    accent: 'gold',
    duration: 4.5,
    visual: visual.compare(
      {title: leftTitle, icon: pack.icon, text: leftText, tone: 'red'},
      {title: rightTitle, icon: 'target', text: rightText, tone: 'green'},
      bottomIcon,
    ),
    captions: words(caption),
  });
  const sceneChecklist = (kicker, headline, header, items, caption) => ({
    kicker,
    headline,
    accent: 'white',
    duration: 5,
    visual: {
      type: 'checklist',
      header,
      items: items.map((text, index) => ({
        text,
        tone: index === 1 ? 'blue' : index === 0 ? 'green' : 'green',
      })),
    },
    captions: words(caption),
  });
  const sceneItems = (kicker, headline, items, caption) => ({
    kicker,
    headline,
    accent: 'white',
    duration: 5,
    visual: visual.items(items, {columns: 3}),
    captions: words(caption),
  });
  const sceneQuote = (headline, line1, line2, sub, caption) => ({
    headline,
    accent: 'gold',
    duration: 4.5,
    visual: visual.quote(
      [
        {text: line1, tone: 'white', size: 62},
        {text: line2, tone: 'green', size: 70},
      ],
      sub,
    ),
    captions: words(caption),
  });
  const sceneProgress = (headline, caption) => ({
    headline,
    accent: 'green',
    duration: 5,
    visual: {
      type: 'progress',
      label: 'Practice streak',
      value: 0.75,
      valueLabel: 'Day 7',
      tone: 'green',
      days: [
        {label: 'Mon', active: true},
        {label: 'Tue', active: true},
        {label: 'Wed', active: true},
        {label: 'Thu', active: true},
        {label: 'Fri', active: true},
        {label: 'Sat', active: true},
        {label: 'Sun', active: true},
      ],
    },
    captions: words(caption),
  });
  const sceneQuiz = () => ({
    kicker: 'QUICK CHECK',
    headline: pack.quizQuestion,
    accent: 'white',
    duration: 5,
    visual: {
      type: 'choice',
      revealDelay: 1.6,
      options: [
        {key: 'A', text: pack.quizA, tone: 'red'},
        {key: 'B', text: pack.quizB, correct: true},
      ],
    },
    captions: words(`${pack.quizQuestion} ${pack.quizA}, or ${lower(pack.quizB)}?`),
  });

  const hookScene = {
    kicker: parts.topicTitle.toUpperCase(),
    headline: hookHeadline,
    accent: 'white',
    duration: 5,
    visual: visual.icon(pack.icon, {
      label: `${pack.subject} made simple`,
      glow: 'green',
      size: 400,
    }),
    captions: words(`${ideaText}. Here's what most ${parts.audienceLower} miss.`),
  };
  const trapQuote = sceneQuote(
    'The trap to avoid',
    `"${stripEnd(pack.trap)}."`,
    `"${stripEnd(pack.rule)}."`,
    `— ${parts.topicLower} made simple`,
    `${stripEnd(pack.trap)}. ${stripEnd(pack.rule)}.`,
  );
  const stepChecklist = sceneChecklist(
    'THE PLAN',
    clampText(pack.steps[0], 42),
    `Your ${pack.subject} plan`,
    pack.steps,
    `${stripEnd(pack.steps[0])}. ${stripEnd(pack.steps[1])}. ${stripEnd(pack.steps[2])}.`,
  );
  const mistakeChecklist = sceneChecklist(
    'STOP DOING THIS',
    `${pack.count} mistakes to drop`,
    'What to stop',
    pack.mistakes.slice(0, pack.count),
    `First mistake: ${lower(pack.mistakes[0])}. Second: ${lower(pack.mistakes[1])}.`,
  );
  const stepItems = sceneItems(
    'DO THIS INSTEAD',
    `${pack.count} habits that work`,
    [
      {icon: pack.icon, label: 'Start', value: 'Day 1', tone: 'gold'},
      {icon: 'book', label: 'Practice', value: '7 days', tone: 'green'},
      {icon: 'chart', label: 'Review', value: 'Each week', tone: 'blue'},
    ],
    `${stripEnd(pack.steps[0])}. ${stripEnd(pack.steps[1])}.`,
  );
  const practiceProgress = sceneProgress(
    'Practice for 7 days',
    `${stripEnd(pack.steps[1])}. Small steps every day add up.`,
  );
  const compareScene = sceneCompare(
    'The trap vs. the better habit',
    'Common trap',
    pack.mistakes.slice(0, 2),
    'Better habit',
    pack.steps.slice(0, 2),
    pack.icon,
    `Most ${parts.audienceLower} stumble here: ${lower(pack.mistakes[0])}. Better: ${lower(pack.steps[0])}.`,
  );

  const ruleQuote = sceneQuote(
    'The rule that matters',
    `"${stripEnd(pack.rule)}."`,
    `"Keep it simple for ${parts.audienceLower}."`,
    `— ${parts.topicLower} made simple`,
    `${stripEnd(pack.rule)}. Keep it simple for ${parts.audienceLower}.`,
  );
  const beforeAfterScene = sceneCompare(
    'Before vs. after',
    'Before',
    pack.mistakes.slice(0, 2),
    'After',
    pack.steps.slice(0, 2),
    pack.icon,
    `Before: ${lower(pack.mistakes[0])}. After: ${lower(pack.steps[0])}.`,
  );
  const recapScene = sceneChecklist(
    'QUICK RECAP',
    'Your quick recap',
    'Recap',
    pack.steps,
    `Recap: ${stripEnd(pack.steps[0])}. ${stripEnd(pack.steps[1])}. ${stripEnd(pack.steps[2])}.`,
  );
  const extraMistakes = pack.mistakes.slice(2, 5);
  const extraMistakesScene = sceneChecklist(
    'WATCH OUT',
    'More mistakes to avoid',
    'Keep an eye on these',
    extraMistakes.length ? extraMistakes : pack.mistakes.slice(0, 2),
    `Watch out for these too: ${lower(extraMistakes[0] || pack.mistakes[0])}${
      extraMistakes[1] ? `. ${cap(stripEnd(extraMistakes[1]))}` : ''
    }.`,
  );
  const reviewScene = sceneChecklist(
    'WEEKLY REVIEW',
    'Ask yourself',
    'Review questions',
    ['What worked?', 'What felt hard?', 'What will you repeat?'],
    'Review each week: what worked, what felt hard, what will you repeat?',
  );
  const spotlightScene = sceneQuote(
    'One mistake to fix',
    `"${stripEnd(pack.mistakes[1] || pack.mistakes[0])}"`,
    `"Fix: ${lower(stripEnd(pack.steps[1] || pack.steps[0]))}"`,
    `— ${parts.topicLower}`,
    `Fix this next: ${lower(pack.mistakes[1] || pack.mistakes[0])}. Then ${lower(pack.steps[1] || pack.steps[0])}.`,
  );
  const nextStepScene = sceneQuote(
    'Keep going',
    '"Pick one thing."',
    '"Practice it today."',
    `— ${parts.audienceLower}`,
    `Pick one thing and practice it today. That is how ${parts.topicLower} starts to stick.`,
  );
  const askScene = sceneChecklist(
    'QUICK TEST',
    'Check your basics',
    'Ask yourself',
    ['Can I explain the first step?', 'Can I do it slowly?', 'Can I repeat it tomorrow?'],
    'Check your basics: can you explain the first step, do it slowly, and repeat it tomorrow?',
  );
  const focusScene = sceneQuote(
    'One thing at a time',
    '"Focus on one step."',
    '"Then repeat it."',
    `— ${parts.audienceLower}`,
    'Focus on one step, then repeat it. That beats trying everything at once.',
  );

  const mythCompare = sceneCompare(
    'Myth vs. what actually works',
    'The myth',
    pack.mistakes.slice(0, 2),
    'The truth',
    pack.steps.slice(0, 2),
    pack.icon,
    `The myth says ${lower(pack.mistakes[0])}. The truth: ${lower(pack.steps[0])}.`,
  );
  const approachCompare = sceneCompare(
    'Two approaches, two results',
    'Approach A',
    pack.mistakes.slice(0, 2),
    'Approach B',
    pack.steps.slice(0, 2),
    pack.icon,
    `Approach A stumbles here: ${lower(pack.mistakes[0])}. Approach B starts with ${lower(pack.steps[0])}.`,
  );
  const trapCompare = sceneCompare(
    'The trap vs. the fix',
    'The trap',
    pack.mistakes.slice(0, 2),
    'The fix',
    pack.steps.slice(0, 2),
    pack.icon,
    `Watch for ${lower(pack.trap)}. The fix starts with ${lower(pack.steps[0])}.`,
  );

  const pools = {
    mistake: [
      compareScene,
      mistakeChecklist,
      stepItems,
      trapQuote,
      ruleQuote,
      sceneQuiz(),
      practiceProgress,
      spotlightScene,
      stepChecklist,
      beforeAfterScene,
      extraMistakesScene,
      recapScene,
      reviewScene,
      askScene,
      focusScene,
      nextStepScene,
    ],
    howto: [
      stepChecklist,
      compareScene,
      trapQuote,
      stepItems,
      ruleQuote,
      sceneQuiz(),
      practiceProgress,
      beforeAfterScene,
      recapScene,
      extraMistakesScene,
      reviewScene,
      spotlightScene,
      askScene,
      focusScene,
      nextStepScene,
    ],
    myth: [
      mythCompare,
      trapQuote,
      ruleQuote,
      stepItems,
      stepChecklist,
      sceneQuiz(),
      practiceProgress,
      beforeAfterScene,
      recapScene,
      extraMistakesScene,
      reviewScene,
      spotlightScene,
      askScene,
      focusScene,
      nextStepScene,
    ],
    compare: [
      approachCompare,
      trapQuote,
      stepChecklist,
      stepItems,
      ruleQuote,
      sceneQuiz(),
      practiceProgress,
      beforeAfterScene,
      recapScene,
      extraMistakesScene,
      reviewScene,
      spotlightScene,
      askScene,
      focusScene,
      nextStepScene,
    ],
    trap: [
      trapCompare,
      trapQuote,
      stepChecklist,
      stepItems,
      ruleQuote,
      sceneQuiz(),
      practiceProgress,
      beforeAfterScene,
      recapScene,
      extraMistakesScene,
      reviewScene,
      spotlightScene,
      askScene,
      focusScene,
      nextStepScene,
    ],
    tips: [
      compareScene,
      stepChecklist,
      trapQuote,
      stepItems,
      ruleQuote,
      sceneQuiz(),
      practiceProgress,
      beforeAfterScene,
      recapScene,
      extraMistakesScene,
      reviewScene,
      spotlightScene,
      askScene,
      focusScene,
      nextStepScene,
    ],
  };
  const contentPool = pools[ideaType] || pools.tips;

  const takeawayScene = {
    kicker: 'THE TAKEAWAY',
    headline: '',
    accent: 'green',
    duration: 4.5,
    visual: visual.quote(
      [
        {text: takeParts.line1, tone: 'white', size: 88},
        {text: takeParts.line2, tone: 'green', size: 96},
      ],
      `${pack.subject} made simple.`,
    ),
    captions: words(takeaway),
  };
  const outroScene = {
    headline: '',
    accent: 'green',
    duration: 7,
    visual: {
      type: 'outro',
      handle: BRAND.handle,
      topics: [parts.topicTitle, pack.subject, 'Beginner Tips'],
      followText: cta,
    },
    captions: words(outroNarration),
  };

  const captionWords = (scene) =>
    (scene.captions || []).reduce(
      (sum, c) => sum + String(typeof c === 'string' ? c : c?.text || '').split(/\s+/).filter(Boolean).length,
      0,
    );
  const targetSeconds = Math.min(120, Math.max(20, Math.round(Number(b.duration) || 60)));
  const targetWords = Math.round(targetSeconds * 2.6);
  const coreWords = captionWords(hookScene) + captionWords(takeawayScene) + captionWords(outroScene);
  const minContent =
    targetSeconds <= 30 ? 2 : targetSeconds <= 45 ? 4 : targetSeconds <= 60 ? 6 : 8;
  const selected = [];
  let totalWords = coreWords;
  for (const scene of contentPool) {
    if (selected.length >= minContent && totalWords >= targetWords * 0.95) break;
    selected.push(scene);
    totalWords += captionWords(scene);
  }
  const scenes = [hookScene, ...selected, takeawayScene, outroScene];
  /* Give each source scene a duration roughly matching its narration share. */
  const rawShare = scenes.map((scene) => Math.max(4, captionWords(scene)));
  const shareTotal = rawShare.reduce((sum, n) => sum + n, 0) || 1;
  scenes.forEach((scene, index) => {
    scene.duration = Math.max(3, Math.min(9, Math.round(((rawShare[index] / shareTotal) * targetSeconds) * 10) / 10));
  });
  return episodeEnvelope(b, scenes, [parts.topicTitle, pack.subject, 'Beginner Tips'], ideaText);
}

function strongNicheHeadline(niche, level = 1) {
  const parts = nicheTopicParts(niche);
  const variants = [
    `Stop guessing — 3 ${parts.topicTitle} fixes for you`,
    `Which 3 ${parts.topicTitle} fixes actually work for you?`,
    `Stop guessing: what are the 3 best ${parts.topicTitle} fixes?`,
    `Stop guessing: why do 3 ${parts.topicTitle} fixes work for you?`,
  ];
  const index = Math.min(Math.max(0, Math.trunc(Number(level) || 1) - 1), variants.length - 1);
  return clampText(variants[index], 68);
}

/** Iterative upgrades: each click revises the plan further and re-scores it. */
function improveNicheEpisode(episode, b, niche, level = 1, inspiration = null) {
  const parts = nicheTopicParts(niche);
  const ideaText = cleanDisplayIdea(b.idea);
  const takeaway = nicheTakeaway(b, niche, parts);
  const pack = buildContextPack(b, niche, parts, ideaText, inspiration);
  const stripEnd = (value) => clean(value).replace(/[.!?]+$/, '');
  const lower = (value) => {
    const t = stripEnd(value);
    return t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
  };
  const pass = Math.max(1, Math.trunc(Number(level) || 1));
  const scenes = (episode.scenes || []).map((scene) => ({
    ...scene,
    captions: Array.isArray(scene.captions) ? [...scene.captions] : [],
  }));
  const captionText = (scene) =>
    clean((scene.captions || []).map((c) => (typeof c === 'string' ? c : c?.text || '')).join(' '));
  const setCaption = (index, text) => {
    if (scenes[index]) scenes[index].captions = words(text);
  };

  /* Concise contextual rewrite with a rotating hook; add a recap beat for longer plans. */
  if (scenes[0]) scenes[0].headline = strongNicheHeadline(niche, pass);
  const targetSeconds = Math.max(20, Number(b.duration) || 60);
  const recapNeeded = targetSeconds >= 60 && scenes.length < 10;
  if (recapNeeded) {
    const recapScene = {
      kicker: 'QUICK RECAP',
      headline: 'Your quick recap',
      accent: 'gold',
      duration: 4.5,
      visual: {
        type: 'checklist',
        header: 'Recap',
        items: pack.steps.map((text) => ({text, tone: 'green'})),
      },
      captions: words(
        pass % 2 === 0
          ? `Here's your quick recap: 3 steps you can use today.`
          : `Here is a fast recap: 3 steps for your next session.`,
      ),
    };
    scenes.splice(Math.max(1, scenes.length - 2), 0, recapScene);
  }
  const alt = pass % 2 === 1;
  const compareLine = alt
    ? `Stop 1 mistake first. Here's your fix: ${lower(pack.steps[0])}.`
    : `Skip 1 mistake. Here's your fix: ${lower(pack.steps[0])}.`;
  const mistakeLine = alt
    ? `Here's 3 fixes for you: stop ${lower(pack.mistakes[0])}.`
    : `Here's how to drop 3 mistakes: stop ${lower(pack.mistakes[0])} for you.`;
  const planLine = alt
    ? `Here's your 3-step plan: ${lower(pack.steps[0])}. You can start today.`
    : `Here's how to start today with 3 steps: ${lower(pack.steps[0])}.`;
  const habitsLine = alt
    ? `Here's how you can start 3 habits today: ${lower(pack.steps[0])}.`
    : `Here's how to use 3 ideas this week: ${lower(pack.steps[0])}.`;
  const trapLine = alt
    ? `Here's the trap to watch for: ${lower(pack.trap)}. You can avoid it.`
    : `Here's how you avoid this 1 trap: ${lower(pack.trap)}.`;
  const quizLine = alt
    ? `${pack.quizQuestion} Pick 1 answer for you.`
    : `${pack.quizQuestion} Choose 1 answer for you.`;
  const progressLine = alt
    ? `7 days changes your results — here's why it works for you.`
    : `Here's why 7 days matters: practice daily and you'll see changes.`;
  const takeawayLine = alt
    ? `Here's the takeaway: ${takeaway}. Use these 3 steps in your routine.`
    : `Here is the takeaway: ${takeaway}. Try 3 steps in your next session.`;

  const takeawayIndex = scenes.length - 2;
  for (let i = 0; i < scenes.length; i += 1) {
    const scene = scenes[i];
    if (i === scenes.length - 1) continue;
    if (i === 0) {
      setCaption(
        i,
        alt
          ? `${ideaText}. Here's what you miss in under a minute.`
          : `${ideaText}. Here is what you miss.`,
      );
      continue;
    }
    if (i === takeawayIndex) {
      setCaption(i, takeawayLine);
      continue;
    }
    if (scene.kicker === 'QUICK RECAP') continue;
    const type = scene.visual?.type || '';
    const headlineLc = clean(scene.headline).toLowerCase();
    let line = '';
    if (type === 'compare') line = compareLine;
    else if (type === 'checklist') {
      line = /mistake|stop|drop|avoid/.test(headlineLc) ? mistakeLine : planLine;
    } else if (type === 'items') line = habitsLine;
    else if (type === 'quote') line = trapLine;
    else if (type === 'choice') line = quizLine;
    else if (type === 'progress') line = progressLine;
    else line = alt ? planLine : habitsLine;
    setCaption(i, line);
  }
  return {...episode, scenes};
}

/** Compose title ideas, hooks and the long copy-paste niche prompt. */
export function buildPrompt(briefInput, researchContext = null) {
  const b = normalizeBrief(briefInput);
  if (b.format === 'ranking') return buildRankingPrompt(b, researchContext);
  const nicheContext = extractNicheContext(researchContext) || fallbackNicheForBrief(b);
  return buildNichePrompt(b, nicheContext, researchContext);
  const fmt = FORMATS[b.format];
  const car = b.topic === 'car';
  const habits = b.topic === 'habits';
  const mindset = b.topic === 'mindset';
  const motivation = b.topic === 'motivation' || habits;
  const ideaText = cleanDisplayIdea(b.idea);
  const defaultHeadline = car
    ? 'Poor vs rich: how they buy a car'
    : habits
      ? motivationHeadline(b.idea)
      : mindset
        ? mindsetHeadline(b.idea)
        : motivation
          ? motivationHeadline(b.idea)
          : clampText(cleanDisplayIdea(b.idea), 46);
  const headline = b.headline || defaultHeadline;
  const moneyCost = money(b.cost);
  const moneyGoal = money(b.goalAmount);
  const moneySave = money(b.saveAmount);
  const saveNum = Number(b.saveAmount) || 5;
  const titleIdea = cap(cleanSentence(ideaText));

  const titleOptions = car
    ? [
        titleIdea,
        'Poor vs Rich: How They Buy a Car',
        `The ${moneyCost} Car Payment Trap`,
        `${b.takeaway.replace(/[.]+$/, '')} (The Car Deal Test)`,
        "How Rich People Buy Cars (And Poor People Don't)",
      ]
    : habits
      ? [
          titleIdea,
          'Small Habits Make Saving Automatic',
          `The ${saveNum} Dollar a Day Habit`,
          `${b.takeaway.replace(/[.]+$/, '')} (Do This Every Day)`,
          'Why Motivation Fails (And What Works Instead)',
          'The Habit That Beats Motivation Every Time',
        ]
      : mindset
        ? [
            titleIdea,
            'Which money mindset are you?',
            'Rich Mindset vs. Poor Mindset',
            'Rewrite Your Money Beliefs in 3 Steps',
            `${b.takeaway.replace(/[.]+$/, '')} (Do This Daily)`,
          ]
        : motivation
          ? [
              titleIdea,
              'Never Give Up on Your Money Goals',
              `The ${saveNum} Dollar a Day Habit`,
              `${b.takeaway.replace(/[.]+$/, '')} (Do This Every Day)`,
              'Why Motivation Fails (And What Works Instead)',
              'The Habit That Beats Motivation Every Time',
            ]
          : [
              titleIdea,
              `The ${moneyCost} ${titleCase(b.item)} Lesson`,
              `${b.statClaim} — Here's What To Do`,
              `${b.takeaway.replace(/[.]+$/, '')} (The ${moneyCost} ${titleCase(b.item)} Test)`,
              `The ${moneyCost} ${titleCase(b.item)} Habit Test`,
            ];
  const selectedVideo = researchContext?.selectedVideo || researchContext?.video || null;
  const rawInspirations = Array.isArray(researchContext?.inspirations)
    ? researchContext.inspirations.filter((item) => item && typeof item === 'object')
    : [];
  const videoInspirations = rawInspirations.filter(
    (item) => (item.type || 'video') === 'video' && item.title,
  );
  if (selectedVideo?.title) {
    const dup = videoInspirations.some(
      (v) =>
        (v.id && selectedVideo.id && String(v.id) === String(selectedVideo.id)) ||
        clean(v.title).toLowerCase() === clean(selectedVideo.title).toLowerCase(),
    );
    if (!dup) videoInspirations.unshift(selectedVideo);
  }
  const bookInspirations = rawInspirations.filter(
    (item) => item.type === 'book' && (item.title || item.author),
  );
  const quoteInspirations = rawInspirations.filter(
    (item) => item.type === 'quote' && (item.text || item.quote || item.title),
  );
  const primaryInspiration = rawInspirations[0] || selectedVideo || null;
  const referenceNorms = new Set(
    videoInspirations
      .map((v) => cleanDisplayIdea(v.title).toLowerCase().replace(/[^a-z0-9]+/g, ''))
      .filter(Boolean),
  );
  /* Never let a generated title be an exact copy of any reference video. */
  const fallbackTitles = [
    'The Money Habit Most People Miss',
    'A Simple Money Habit That Actually Sticks',
    'What Smart Savers Do Differently',
  ];
  const seenTitles = new Set();
  const titles = [...titleOptions, ...fallbackTitles]
    .filter((t) => {
      const k = clean(t).toLowerCase();
      if (seenTitles.has(k)) return false;
      seenTitles.add(k);
      const norm = cleanDisplayIdea(t).toLowerCase().replace(/[^a-z0-9]+/g, '');
      if (referenceNorms.size > 0 && referenceNorms.has(norm)) return false;
      return true;
    })
    .slice(0, 5);

  const hooks = car
    ? [
        'Poor and rich buyers walk into the same dealership.',
        '"What\'s the monthly payment?"',
        `That ${moneyCost} car payment is the most expensive number in the room.`,
        'Same car. One buyer asks the price. The other asks the payment.',
      ]
    : habits
      ? [
          "You don't need more motivation. You need a habit that survives your worst day.",
          'Small habits compound. Motivation fades.',
          `A ${moneySave} daily transfer. Too small to skip.`,
          'Never miss twice. That is how the streak survives.',
        ]
      : mindset
        ? [
            'Your bank account is a mirror of your money mindset.',
            'Rich and poor are not just balances. They are scripts.',
            'Catch the money story you repeat every payday.',
            'Change the script. Change the result.',
          ]
        : motivation
          ? [
              `${ideaText} — here's the money lesson nobody tells you.`,
              'Motivation gets you started. Discipline keeps you saving.',
              `Make the first move tiny. ${moneySave} on payday is enough.`,
              'Never miss twice. That is how the streak survives.',
            ]
          : [
              `It starts with a ${moneyCost} ${b.item}.`,
              '"Just tap your card."',
              `${b.statSource} found that ${lowerFirst(b.statClaim)}.`,
              'Most adults mean well. One small money mistake changes everything.',
            ];

  const researchLines = [];
  const inspirationLines = [];
  const bookLines = [];
  const quoteLines = [];
  const personalLines = [];
  const PERSONAL_LABELS = {
    book: 'Book',
    article: 'Article / newsletter',
    podcast: 'Podcast / talk',
    personal: 'Personal story',
    quote: 'Quote / idea',
  };
  const personalRaw = researchContext?.personalInspiration;
  if (personalRaw && typeof personalRaw === 'object') {
    const typeKey = PERSONAL_LABELS[personalRaw.type] ? personalRaw.type : 'book';
    const pTitle = clean(personalRaw.title).slice(0, 120);
    const pAuthor = clean(personalRaw.author).slice(0, 120);
    const pNote = clean(personalRaw.note).slice(0, 600);
    if (pTitle || pAuthor || pNote) {
      personalLines.push(`- Source type: ${PERSONAL_LABELS[typeKey]}.`);
      if (pTitle || pAuthor) {
        personalLines.push(
          `- Source: ${pTitle ? `“${pTitle}”` : 'Untitled source'}${pAuthor ? ` by ${pAuthor}` : ''}.`,
        );
      }
      if (pNote) personalLines.push(`- Key idea / note: ${pNote}`);
      personalLines.push(
        `- Treat this as original thinking fuel: turn the principle into Boring Cents' own money-habit lesson on “${ideaText}”, in fresh words. Do not copy long passages or another creator's script, and do not invent quotes or claims attributed to the source.`,
      );
    }
  }
  if (videoInspirations.length > 0) {
    videoInspirations.slice(0, 4).forEach((v, index) => {
      const hookLabels = analyzeTitleHooks(v.title);
      const videoWords = extractKeywords([v.title], 6);
      const stats = `${v.channel ? ` by ${v.channel}` : ''}${v.views ? ` — ${compact(v.views)} views` : ''}${v.outlier ? `, ${Number(v.outlier).toFixed(1)}× the channel's average views` : ''}${v.daysOld ? `, ${v.daysOld} days old` : ''}`;
      inspirationLines.push(`- Reference video ${index + 1}: “${v.title}”${stats}.`);
      inspirationLines.push(
        `  - Hook formula: ${hookLabels.length ? hookLabels.join('; ') : 'curiosity gap + concrete promise'}.`,
      );
      if (videoWords.length > 0) inspirationLines.push(`  - Keywords: ${videoWords.join(', ')}.`);
    });
    inspirationLines.push(
      `- Use these hook formulas with fresh wording for Boring Cents' own take on “${ideaText}”, ending with the takeaway “${b.takeaway}” Do not copy any reference title, channel name, or script.`,
    );
  }
  if (bookInspirations.length > 0) {
    bookInspirations.slice(0, 6).forEach((bk, index) => {
      const title = clean(bk.title || bk.name).slice(0, 160);
      const author = clean(bk.author).slice(0, 120);
      const year = bk.year ? ` (${bk.year})` : '';
      const subtitle = clean(bk.subtitle).slice(0, 120);
      const subjects = Array.isArray(bk.subjects)
        ? bk.subjects.slice(0, 5).map((s) => clean(s)).filter(Boolean)
        : clean(bk.subjects)
            ? [clean(bk.subjects)]
            : [];
      bookLines.push(
        `- Book ${index + 1}: “${title}”${author ? ` by ${author}` : ''}${year}${subtitle ? ` — ${subtitle}` : ''}.`,
      );
      if (subjects.length > 0) bookLines.push(`  - Themes: ${subjects.join(', ')}.`);
      if (bk.note) bookLines.push(`  - My note: ${clean(bk.note).slice(0, 400)}`);
    });
    bookLines.push(
      `- Draw on these books' principles as original thinking fuel for “${ideaText}”. Do not copy long passages, summarize chapter-by-chapter, or attribute invented quotes or claims to the author.`,
    );
  }
  if (quoteInspirations.length > 0) {
    quoteInspirations.slice(0, 6).forEach((q, index) => {
      const text = clean(q.text || q.quote || '').slice(0, 400);
      const pageTitle = clean(q.title || '').slice(0, 120);
      const author = clean(q.author || '').slice(0, 120);
      if (!text) return;
      const sourceBits = [
        pageTitle ? `source page: ${pageTitle}${q.source ? `, ${clean(q.source)}` : ''}` : '',
        !pageTitle && q.source ? clean(q.source) : '',
      ].filter(Boolean);
      quoteLines.push(
        `- Quote / idea ${index + 1}: “${text}”${author ? ` — ${author}` : ''}${sourceBits.length ? ` (${sourceBits.join('; ')})` : ''}.`,
      );
    });
    if (quoteLines.length > 0) {
      quoteLines.push(
        `- Use these quotes as a springboard, not a script: build an original money-habit lesson on “${ideaText}”, paraphrase the idea, keep any direct quote short, and do not misattribute it.`,
      );
    }
  }
  if (researchContext) {
    if (researchContext.demo === true) {
      researchLines.push(
        '- Note: the research signals below are sample/demo data (no live YouTube API key was connected). Use the patterns as directional guidance only.',
      );
    }
    const insights = Array.isArray(researchContext.insights) ? researchContext.insights : [];
    const videoTitles = videoInspirations.map((v) => clean(v.title)).filter(Boolean);
    const otherInsights =
      videoTitles.length > 0
        ? insights.filter((line) => !videoTitles.some((t) => String(line).includes(t)))
        : insights;
    for (const line of otherInsights.slice(0, 4)) researchLines.push(`- ${line}`);
    const patterns = Array.isArray(researchContext.titlePatterns)
      ? researchContext.titlePatterns
      : [];
    const strong = patterns.filter((p) => p.count > 0).slice(0, 4);
    if (strong.length > 0) {
      researchLines.push(
        `- Title patterns in top results: ${strong.map((p) => `${p.label} (${p.count}/${p.total})`).join('; ')}.`,
      );
    }
    const keywords = Array.isArray(researchContext.keywords) ? researchContext.keywords : [];
    if (keywords.length > 0) {
      researchLines.push(`- Recurring niche words: ${keywords.slice(0, 8).join(', ')}.`);
    }
  }

  const videoLines = car
    ? `- Story anchor: a ${moneyCost} monthly car payment (all-in monthly cost ${money(b.checkout)})
- Anchor claim: ${b.statClaim} — ${b.statSource}
- Three-step method: (1) Negotiate the out-the-door price, not the monthly payment. (2) Follow the 20/4/10 rule — 20% down, 4-year loan max, payment under 10% of income. (3) Buy a few years used and keep it 10 years.
- Car fund goal: ${moneyGoal} ${b.goalItem}; save ${money(b.saveAmount)}/month, bonus ${money(b.bonusAmount)}; goal reached in ${b.outcomeMonths} months`
    : mindset
      ? `- Story anchor: a ${moneyCost} money belief (and the ${money(b.checkout)} monthly habit it creates)
- Anchor claim: ${b.statClaim} — ${b.statSource} (rewire window: ${b.statAge} weeks)
- Three-step method: (1) Notice the money story you repeat. (2) Flip it to a new money rule. (3) Prove it with one small action every payday.
- Goal: ${moneyGoal} ${b.goalItem}; save ${money(b.saveAmount)}, bonus ${money(b.bonusAmount)}; reached in ${b.outcomeMonths} months`
      : motivation
        ? `- Story anchor: a ${moneyCost} daily saving habit (about ${money(b.checkout)} a month)
- Anchor claim: ${b.statClaim} — ${b.statSource} (consistency window: ${b.statAge} weeks)
- Three-step method: (1) Make the first move tiny — ${money(b.saveAmount)} on payday is enough. (2) Automate the transfer so motivation isn't required. (3) Track the streak and never miss twice.
- Goal: ${moneyGoal} ${b.goalItem}; bonus ${money(b.bonusAmount)}; reached in ${b.outcomeMonths} months`
        : `- Everyday example: a ${moneyCost} ${b.item} (checkout total ${money(b.checkout)})
- Research / stat to anchor it: ${b.statClaim} — ${b.statSource} (habit window: ${b.statAge} weeks)
- Three-step method: ${b.steps.map((s, i) => `(${i + 1}) ${s}`).join(' ')}
- Savings goal: ${moneyGoal} ${b.goalItem}; save ${money(b.saveAmount)}, savings bonus ${money(b.bonusAmount)}; goal reached in ${b.outcomeMonths} months`;

  const selectedNiche = extractNicheContext(researchContext);
  const hasSelectedNiche = Boolean(selectedNiche?.name);
  const prompt = `You are the writer and visual director for ${BRAND.name} (${BRAND.handle}), a faceless YouTube Shorts channel${hasSelectedNiche ? '' : ' that helps adults build money habits that stick'}.

BRAND & NICHE
- Channel: ${BRAND.name} — "Money habits, boringly simple."
- Audience: working adults 25–45 who want practical money habits without spreadsheets or lectures.
- Core belief: money habits are built through small automatic systems — not willpower.
- Format: vertical 9:16, 45–65 seconds, spoken narration + single-word captions.
- Visual style: dark charcoal background, bold top headline with a small kicker label, one large animated infographic or icon in the centre (receipt, bars, jars, comparison cards, quote cards, balance scale, quiz), subtle green/gold glow, persistent bottom watermark "${BRAND.name} ${BRAND.handle}", then a host-card outro with a green Subscribe button and an end splash.
${hasSelectedNiche ? `\nSELECTED NICHE (creator's workspace)\n- Niche: ${selectedNiche.name}\n- Audience: ${selectedNiche.audience || 'beginners'}\n${selectedNiche.angle ? `- Creator angle: ${selectedNiche.angle}\n` : ''}- Focus this video on the selected niche while keeping the Boring Cents pacing and visual style above.\n` : ''}
THIS VIDEO
- Idea / topic: ${ideaText}
- Hook headline (on screen): ${headline}
- Story format: ${car ? `${fmt.label} — poor-vs-rich comparison` : habits ? `${fmt.label} — habits over motivation` : mindset ? `${fmt.label} — identity & money beliefs` : motivation ? `${fmt.label} — consistency over motivation` : `${fmt.label} — ${fmt.hint}`}
${videoLines}
- Takeaway: ${b.takeaway}
- Outro button: ${b.cta}
${inspirationLines.length ? `\nINSPIRED VIDEOS → AUTO-ADAPTED DIRECTION\n${inspirationLines.join('\n')}\n` : ''}${bookLines.length ? `\nINSPIRED BOOKS → ORIGINAL ANGLE\n${bookLines.join('\n')}\n` : ''}${quoteLines.length ? `\nINSPIRED QUOTES → ORIGINAL ANGLE\n${quoteLines.join('\n')}\n` : ''}${personalLines.length ? `\nPERSONAL INSPIRATION → ORIGINAL ANGLE\n${personalLines.join('\n')}\n` : ''}${researchLines.length ? `\nWHAT IS WORKING IN THIS NICHE (research signal)\n${researchLines.join('\n')}\n` : ''}
SCRIPT RULES (RETENTION-FIRST)
${motivation || mindset ? '1. First 3 words = pattern interrupt: a bold claim, a number, a contradiction, or a line the viewer is already feeling. Tie it to a money habit. No "welcome", no slow intro, no "in this video".\n' : '1. First 3 words = pattern interrupt: a bold claim, a number, a contradiction, or the question the viewer is already asking. No "welcome", no slow intro, no "in this video".\n'}2. Open a curiosity loop in scene 1 ("Here\'s the part most people miss…") and pay it off in the final third.
3. Every caption is 1–4 words and matches the spoken narration word-for-word; total narration 110–150 words.
4. One idea per scene. Move from hook → everyday example → cost/price → belief shift (stat) → 3-step fix → payoff → takeaway → Subscribe CTA.
5. Re-hook at the midpoint (scene 8–10): a pattern interrupt, a "But here\'s the part nobody tells you…" line, or a surprising number.
6. End every scene with a forward pull so the next scene feels necessary ("And that\'s not even the expensive part…", "Here\'s where it gets worse…"). Avoid flat endings.
7. Write for the ear: second person ("you"), contrast ("most people… you…"), short punchy sentences, concrete numbers. One breath per sentence. Put emphasis words (numbers, "never", "truth", "trap") at the start or end of a line.
8. Never lecture the viewer; show the script an adult can copy tonight.
9. End with the takeaway "${b.takeaway}" and the CTA "${b.cta}". Before the CTA, call back the opening hook for a satisfying payoff.
10. Do not invent fake studies or fake returns. If a claim is illustrative, say so on screen.

DELIVERABLE
Write the final video as 12–18 scenes. For each scene give:
- kicker (optional) and headline (max 6 words)
- visual type + props (choose from icon, receipt, bars, checklist, jars, jar, balance, compare, choice, progress, quote, stat, items, outro)
- caption words in spoken order
- a one-line voiceover delivery note (emphasize numbers and contrast; rising curiosity early, warm confident payoff at the end; keep momentum with no dead air)

Then give 5 short YouTube titles (<60 characters), 3 thumbnail/hook text ideas (<7 words), a 3-line description with hashtags, and 8–12 relevant tags for a personal finance + money habits audience.`;

  const description = car
    ? `${b.takeaway} ${b.statClaim}. A simple car-buying money script for adults.\n\n${b.cta}: ${BRAND.handle}\n\n#CarBuying #MoneyHabits #PersonalFinance #CarLoanTips`
    : habits
      ? `${b.takeaway} ${b.statClaim}. A short money-habit script for adults who want saving to run on autopilot.\n\n${b.cta}: ${BRAND.handle}\n\n#AtomicHabits #MoneyHabits #PersonalFinance #HabitFormation`
      : mindset
        ? `${b.takeaway} ${b.statClaim}. A short money-mindset script for adults who want to rewrite their money story.\n\n${b.cta}: ${BRAND.handle}\n\n#MoneyMindset #MoneyHabits #PersonalFinance #MoneyPsychology`
        : motivation
          ? `${b.takeaway} ${b.statClaim}. A short money-motivation script for adults who want habits that last.\n\n${b.cta}: ${BRAND.handle}\n\n#MoneyMotivation #MoneyHabits #PersonalFinance #Consistency`
          : `${b.takeaway} ${b.statClaim} — ${b.statSource}. A simple money-habit script for adults.\n\n${b.cta}: ${BRAND.handle}\n\n#MoneyHabits #PersonalFinance #BudgetingTips #FinancialLiteracy`;
  const tags = car
    ? [
        'how to buy a car',
        'poor vs rich',
        'car buying tips',
        'car loan tips',
        'car payment',
        'money habits',
        'personal finance tips',
        '20 4 10 rule',
        'car debt',
        'build wealth',
        'boring cents',
      ]
    : habits
      ? [
          'atomic habits',
          'habit formation',
          'small habits',
          'money habits',
          'automatic saving',
          'personal finance tips',
          'save money',
          'build wealth',
          'daily habits',
          'consistency',
          'boring cents',
        ]
      : mindset
        ? [
            'money mindset',
            'rich vs poor mindset',
            'money beliefs',
            'money psychology',
            'rewire your mindset',
            'personal finance tips',
            'save money',
            'build wealth',
            'mindset shift',
            'boring cents',
          ]
        : motivation
          ? [
              'money motivation',
              'money discipline',
              'never give up',
              'consistency',
              'money habits',
              'personal finance tips',
              'save money',
              'build wealth',
              'daily habits',
              'mindset',
              'boring cents',
            ]
          : [
              'money habits for adults',
              'money habits',
              'personal finance tips',
              'budgeting tips',
              'save money',
              'pay yourself first',
              'build better money habits',
              'money mindset',
              'adulting money tips',
              'financial freedom',
              'boring cents',
            ];

  if (hasSelectedNiche) {
    const nicheTag = selectedNiche.name.toLowerCase();
    if (!tags.some((t) => clean(t).toLowerCase() === nicheTag)) tags.unshift(nicheTag);
  }

  return {prompt, titles, hooks, description, tags, headline, format: fmt.id, inspiredBy: primaryInspiration?.title || primaryInspiration?.text || null};
}

function buildChessPromptInfo(b, chessData, niche, researchContext = null) {
  const title = cap(cleanSentence(chessData.title || cleanDisplayIdea(b.idea) || 'Chess tutorial'));
  const titleShort = clampText(title, 64).replace(/…$/, '');
  const titles = [
    titleShort,
    `${titleShort}: Every Move Explained`,
    `${titleShort} — Move by Move`,
    `Chess Tutorial: ${titleShort}`,
    `Learn ${titleShort} on the Board`,
  ].filter((v, i, arr) => v && arr.indexOf(v) === i).slice(0, 5).map((t) => clampText(t, 68).replace(/…$/, ''));
  const hooks = [
    `Watch every move on the board: ${titleShort}.`,
    'Every move shown. Every move explained.',
    `${titleShort} — move by move.`,
    'One board. One move at a time. Follow the plan.',
  ];
  const rawWords = extractKeywords(`${title} ${(chessData.plies || []).map((p) => p.description || '').join(' ')}`, 10);
  const tags = Array.from(
    new Set(
      [
        'chess',
        'chess tutorial',
        'chess openings',
        'chess board',
        'beginner chess',
        ...rawWords.slice(0, 5),
        'boring cents',
      ]
        .map((t) => clean(t).toLowerCase())
        .filter(Boolean),
    ),
  );
  const description = `${titleShort} — a move-by-move chess tutorial. Every move is shown on the board with notation and a short explanation.\n\nFollow for more beginner chess tutorials: ${BRAND.handle}\n\n#Chess #ChessOpenings #ChessTutorial #Shorts #BoringCents`;
  const prompt = `Create a move-by-move chess tutorial titled "${titleShort}". Show the chessboard for every move, animate one legal ply per scene, show the notation badge and explain each move in plain English.`;
  return {
    prompt,
    titles,
    hooks,
    description,
    tags,
    headline: titleShort,
    format: 'chess',
    inspiredBy: null,
  };
}

function buildChessEpisode(b, chessData, niche = null) {
  const plies = Array.isArray(chessData.plies) ? chessData.plies : [];
  const title = cap(cleanSentence(chessData.title || cleanDisplayIdea(b.idea) || 'Chess tutorial'));
  const orientation = chessData.orientation === 'black' ? 'black' : 'white';
  const players = {
    top: {name: orientation === 'white' ? 'Black' : 'White'},
    bottom: {name: orientation === 'white' ? 'White' : 'Black'},
  };
  const cleanDesc = (value) => clean(value).replace(/\s+/g, ' ').trim();
  const fallbackDesc = (ply) => {
    const side = ply.color === 'w' ? 'White' : 'Black';
    const label = ply.sanClean || String(ply.san || '').replace(/[!?]+$/, '');
    let text = `${side} plays ${label}.`;
    if (ply.mate) text = `${side} plays ${label} — checkmate!`;
    else if (ply.check) text = `${side} plays ${label} with check.`;
    return text;
  };
  const moveScenes = plies.map((ply) => {
    const desc = cleanDesc(ply.description) || fallbackDesc(ply);
    const wordsCount = desc.split(/\s+/).filter(Boolean).length;
    return {
      kicker: `MOVE ${ply.fullmove}`,
      headline: clampText(desc, 46).replace(/…$/, ''),
      accent: ply.mate ? 'green' : ply.check ? 'red' : 'white',
      duration: Math.max(3.5, Math.min(7.5, Math.round((wordsCount / 2.5 + 1.2) * 10) / 10)),
      visual: {
        type: 'chess',
        fen: ply.fen,
        orientation,
        lastMove: {from: ply.from, to: ply.to},
        highlights: [],
        arrows: [],
        players,
        moveLabel: ply.label || `${ply.san}`,
        moveTone: ply.mate ? 'green' : ply.check ? 'red' : 'gold',
        ...(ply.mate ? {stamp: 'CHECKMATE', stampTone: 'green'} : {}),
      },
      captions: words(desc),
    };
  });
  const hookHeadline = clampText(title, 62).replace(/…$/, '');
  const scenes = [
    {
      kicker: 'CHESS TUTORIAL',
      headline: hookHeadline,
      accent: 'white',
      duration: 4.5,
      visual: visual.quote(
        [
          {text: 'Every move shown.', tone: 'white', size: 54},
          {text: 'Every move explained.', tone: 'green', size: 58},
        ],
        '— move by move',
      ),
      captions: words(`${title}. Every move shown on the board.`),
    },
    ...moveScenes,
    {
      headline: '',
      accent: 'green',
      duration: 6,
      visual: {
        type: 'outro',
        handle: BRAND.handle,
        topics: ['Chess Openings', 'Chess Tutorial', 'Beginner Chess'],
        followText: 'Follow for more beginner chess',
      },
      captions: words('Follow for more beginner chess tutorials.'),
    },
  ];
  const episode = episodeEnvelope(b, scenes, ['Chess', 'Chess Openings', 'Chess Tutorial'], title);
  episode.settings.captionMode = 'phrase';
  return episode;
}

/** One-call helper used by the web API. */
export function generate(rawBrief, researchContext = null, options = {}) {
  const brief = normalizeBrief(rawBrief);
  const rawPromptText = String(rawBrief?.idea ?? '').trim();
  const chessData = rawPromptText ? extractChessFromPrompt(rawPromptText) : null;
  const isChess = Boolean(chessData && Array.isArray(chessData.plies) && chessData.plies.length >= 3);
  const nicheContext =
    extractNicheContext(researchContext) || fallbackNicheForBrief(brief);
  const inspirationContext = extractInspirationContext(researchContext);
  const useNicheEpisode = brief.format !== 'ranking';
  const improve = options && options.improve === true;
  const improveLevel = improve ? Math.max(1, Math.trunc(Number(options.improveLevel) || 1)) : 0;
  let episode;
  let p;
  let effectiveImproveLevel = improveLevel;
  if (isChess) {
    episode = buildChessEpisode(brief, chessData, nicheContext);
    p = buildChessPromptInfo(brief, chessData, nicheContext, researchContext);
    effectiveImproveLevel = 0;
  } else {
    if (improve && useNicheEpisode) {
      brief.headline = strongNicheHeadline(nicheContext, improveLevel);
    }
    const baseEpisode = useNicheEpisode
      ? buildNicheEpisode(brief, nicheContext, inspirationContext)
      : buildEpisode(brief);
    episode =
      improve && useNicheEpisode
        ? improveNicheEpisode(baseEpisode, brief, nicheContext, improveLevel, inspirationContext)
        : baseEpisode;
    p =
      brief.format === 'ranking'
        ? buildRankingPrompt(brief, researchContext, episode)
        : buildPrompt(brief, researchContext);
  }
  const attention =
    brief.format === 'ranking'
      ? analyzeRankingAttention(episode)
      : analyzeAttention(episode, brief);
  return {
    brief,
    episode,
    attention,
    improveLevel: effectiveImproveLevel,
    prompt: p.prompt,
    titles: p.titles,
    hooks: p.hooks,
    description: p.description,
    tags: p.tags,
    meta: {
      format: p.format,
      formatLabel: isChess ? 'Chess tutorial' : useNicheEpisode ? '' : FORMATS[p.format].label,
      topic: isChess ? 'chess' : useNicheEpisode ? 'niche' : brief.topic,
      topicLabel: isChess
        ? 'Chess tutorial · board move by move'
        : useNicheEpisode
          ? `${nicheContext.name} · ${nicheContext.audience}`
          : brief.format === 'ranking'
            ? 'Ranking race · bar chart'
            : TOPIC_PRESETS[brief.topic]?.label || 'General money habit',
      inspiredBy: p.inspiredBy,
      sceneCount: episode.scenes.length,
      estimatedSeconds:
        brief.format === 'ranking' || isChess
          ? Math.round(episode.scenes.reduce((sum, s) => sum + (Number(s.duration) || 0), 0))
          : useNicheEpisode
            ? Math.round(Number(brief.duration) || 60)
            : Math.round(
                episode.scenes.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) * 0.7,
              ),
    },
  };
}
