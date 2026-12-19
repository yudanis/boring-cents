/**
 * Template-based script + prompt generator for Boring Cents.
 *
 * No LLM needed: the input brief (idea, format and optional story details) is
 * filled into proven short-form money-habits blueprints for ADULTS. The output
 * is a copy-pasteable "niche prompt" plus a complete Episode JSON that the
 * Remotion renderer can turn into a video.
 */

export const BRAND = {name: 'Boring Cents', handle: '@boringcents'};

export const FORMATS = {
  contrast: {
    id: 'contrast',
    label: 'Two-mindset story',
    hint: 'Broke mindset vs. wealthy mindset — same paycheck, different money habits.',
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
    hint: 'Name the everyday money mistake adults make, then show the simple fix.',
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
    hint: 'A repeatable framework for adults: save first, split your paycheck, automate the rest.',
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
    hint: 'Bust a common money belief adults hold.',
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
  motivation: {
    key: 'motivation',
    label: 'Motivation → money discipline',
    match:
      /\b(motivat\w*|never\s+give\s+up|never\s+quit|discipline|consistency|aura|polarexpress|give\s+up)\b/i,
    details: {
      item: 'daily saving habit',
      cost: 5,
      checkout: 150,
      statClaim: 'Small habits compound faster than motivation',
      statSource: 'Habit research',
      statAge: 10,
      takeaway: 'Never give up on your money goals.',
      goalItem: 'emergency fund',
      goalAmount: 1000,
      saveAmount: 5,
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

/** Story-detail values to prefill in the Generate form for an idea. */
export function suggestBriefDetails(idea) {
  const preset = detectTopicPreset(idea);
  const details = preset ? preset.details : DETAIL_DEFAULTS;
  return {
    topic: preset?.key || 'general',
    label: preset?.label || 'General money habit',
    details: {...details},
  };
}

/** Turn the raw form payload into safe, normalised brief values. */
export function normalizeBrief(raw = {}) {
  const idea = clean(raw.idea) || 'Why your paycheck disappears by Friday';
  const preset = detectTopicPreset(idea);
  const format = preset?.key === 'motivation' ? 'system' : FORMATS[raw.format] ? raw.format : 'contrast';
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
      kokoroVoice: 'af_heart',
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
      captions: words('Poor vs rich. Same car. Two different deals.'),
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
      captions: words("Poor buyers ask: what's the monthly payment?"),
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
      captions: words('Rich buyers ask the total price and rate.'),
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
      captions: words('Step one: negotiate the total price, not the payment.'),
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
        'Step two: twenty percent down, four years max, ten percent income.',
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
        label: 'Small steps. Every single day.',
        glow: 'gold',
        size: 430,
        tilt: -3,
      }),
      captions: words(`${displayIdea}. Small money habits. Real results.`),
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
      captions: words('Motivation comes and goes. Systems run every day.'),
    },
    {
      headline: 'Day 1 feels easy',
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
      captions: words('Missed yesterday? Start again today. Never miss twice.'),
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
      headline: `Start with ${moneySave} a day`,
      accent: 'gold',
      duration: 5,
      visual: visual.icon('coin', {
        tag: {text: moneySave, tone: 'gold'},
        label: 'Too small to skip',
        glow: 'green',
        size: 430,
      }),
      captions: words(`Start with just ${saveNum} dollars a day.`),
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
      captions: words('Step two: automate the transfer. Motivation not required.'),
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
      captions: words('Step three: track the streak and never miss twice.'),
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
      captions: words('Quit, and every day starts at day one again.'),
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
      captions: words(`Skipping ${saveNum} dollars a day costs ${saveNum * 365 * 10} dollars over ten years.`),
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
      captions: words(`${laterText}, the ${b.goalItem} is fully saved. You kept going.`),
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
      captions: words('Which habit builds wealth faster?'),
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

/** Build the Episode JSON (silent; `npm run narrate` adds WAVs + timings). */
export function buildEpisode(briefInput) {
  const b = normalizeBrief(briefInput);
  const fmt = FORMATS[b.format];
  if (b.topic === 'car') {
    return buildCarEpisode(b, b.headline || 'Poor vs rich: how they buy a car');
  }
  if (b.topic === 'motivation') {
    const defaultHeadline = /\bnever\s+give\s+up\b/i.test(b.idea)
      ? 'Never give up on your money goals'
      : 'Discipline beats motivation';
    return buildMotivationEpisode(b, b.headline || defaultHeadline);
  }
  const hookHeadline = b.headline || fmt.hookHeadline;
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
      captions: words(fmt.hookCaptions),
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

/** Compose title ideas, hooks and the long copy-paste niche prompt. */
export function buildPrompt(briefInput, researchContext = null) {
  const b = normalizeBrief(briefInput);
  const fmt = FORMATS[b.format];
  const car = b.topic === 'car';
  const motivation = b.topic === 'motivation';
  const ideaText = cleanDisplayIdea(b.idea);
  const defaultHeadline = car
    ? 'Poor vs rich: how they buy a car'
    : motivation
      ? /\bnever\s+give\s+up\b/i.test(b.idea)
        ? 'Never give up on your money goals'
        : 'Discipline beats motivation'
      : fmt.hookHeadline;
  const headline = b.headline || defaultHeadline;
  const moneyCost = money(b.cost);
  const moneyGoal = money(b.goalAmount);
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
    : motivation
      ? [
          titleIdea,
          'Never Give Up on Your Money Goals',
          `The ${saveNum} Dollar a Day Habit`,
          `${b.takeaway.replace(/[.]+$/, '')} (Do This Every Day)`,
          'Why Motivation Fails (And What Works Instead)',
        ]
      : [
          titleIdea,
          `The ${moneyCost} ${titleCase(b.item)} Lesson`,
          `${b.statClaim} — Here's What To Do`,
          `${b.takeaway.replace(/[.]+$/, '')} (The ${moneyCost} ${titleCase(b.item)} Test)`,
          `The ${moneyCost} ${titleCase(b.item)} Habit Test`,
        ];
  const seenTitles = new Set();
  const titles = titleOptions.filter((t) => {
    const k = t.toLowerCase();
    if (seenTitles.has(k)) return false;
    seenTitles.add(k);
    return true;
  });

  const hooks = car
    ? [
        'Poor and rich buyers walk into the same dealership.',
        '"What\'s the monthly payment?"',
        `That ${moneyCost} car payment is the most expensive number in the room.`,
        'Same car. One buyer asks the price. The other asks the payment.',
      ]
    : motivation
      ? [
          `${ideaText} — here's the money lesson nobody tells you.`,
          'Motivation gets you started. Discipline keeps you saving.',
          `Start with ${saveNum} dollars a day. Too small to skip.`,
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
  const selectedVideo = researchContext?.selectedVideo || researchContext?.video || null;
  if (selectedVideo && selectedVideo.title) {
    const v = selectedVideo;
    const hookLabels = analyzeTitleHooks(v.title);
    const videoWords = extractKeywords([v.title], 6);
    inspirationLines.push(
      `- Inspired by: “${v.title}”${v.channel ? ` by ${v.channel}` : ''}${v.views ? ` — ${compact(v.views)} views` : ''}${v.outlier ? `, ${Number(v.outlier).toFixed(1)}× the channel's average views` : ''}${v.daysOld ? `, ${v.daysOld} days old` : ''}.`,
    );
    inspirationLines.push(
      `- Hook formula detected: ${hookLabels.length ? hookLabels.join('; ') : 'curiosity gap + concrete promise'}.`,
    );
    if (videoWords.length > 0) {
      inspirationLines.push(`- Keywords from the inspired title: ${videoWords.join(', ')}.`);
    }
    inspirationLines.push(
      `- Use that same hook formula with fresh wording for Boring Cents' own take on “${ideaText}”, ending with the takeaway “${b.takeaway}” Do not copy the reference title, channel name, or script.`,
    );
  }
  if (researchContext) {
    if (researchContext.demo === true) {
      researchLines.push(
        '- Note: the research signals below are sample/demo data (no live YouTube API key was connected). Use the patterns as directional guidance only.',
      );
    }
    const insights = Array.isArray(researchContext.insights) ? researchContext.insights : [];
    const otherInsights = selectedVideo?.title
      ? insights.filter((line) => !String(line).includes(selectedVideo.title))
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
    : motivation
      ? `- Story anchor: a ${moneyCost} daily saving habit (about ${money(b.checkout)} a month)
- Anchor claim: ${b.statClaim} — ${b.statSource} (consistency window: ${b.statAge} weeks)
- Three-step method: (1) Start with ${money(b.saveAmount)} a day — too small to skip. (2) Automate the transfer so motivation isn't required. (3) Track the streak and never miss twice.
- Goal: ${moneyGoal} ${b.goalItem}; bonus ${money(b.bonusAmount)}; reached in ${b.outcomeMonths} months`
      : `- Everyday example: a ${moneyCost} ${b.item} (checkout total ${money(b.checkout)})
- Research / stat to anchor it: ${b.statClaim} — ${b.statSource} (habit window: ${b.statAge} weeks)
- Three-step method: ${b.steps.map((s, i) => `(${i + 1}) ${s}`).join(' ')}
- Savings goal: ${moneyGoal} ${b.goalItem}; save ${money(b.saveAmount)}, savings bonus ${money(b.bonusAmount)}; goal reached in ${b.outcomeMonths} months`;

  const prompt = `You are the writer and visual director for ${BRAND.name} (${BRAND.handle}), a faceless YouTube Shorts channel that helps adults build money habits that stick.

BRAND & NICHE
- Channel: ${BRAND.name} — "Money habits, boringly simple."
- Audience: working adults 25–45 who want practical money habits without spreadsheets or lectures.
- Core belief: money habits are built through small automatic systems — not willpower.
- Format: vertical 9:16, 45–65 seconds, spoken narration + single-word captions.
- Visual style: dark charcoal background, bold top headline with a small kicker label, one large animated infographic or icon in the centre (receipt, bars, jars, comparison cards, quote cards, balance scale, quiz), subtle green/gold glow, persistent bottom watermark "${BRAND.name} ${BRAND.handle}", then a host-card outro with a green Subscribe button and an end splash.

THIS VIDEO
- Idea / topic: ${ideaText}
- Hook headline (on screen): ${headline}
- Story format: ${car ? `${fmt.label} — poor-vs-rich comparison` : motivation ? `${fmt.label} — consistency over motivation` : `${fmt.label} — ${fmt.hint}`}
${videoLines}
- Takeaway: ${b.takeaway}
- Outro button: ${b.cta}
${inspirationLines.length ? `\nINSPIRED VIDEO → AUTO-ADAPTED DIRECTION\n${inspirationLines.join('\n')}\n` : ''}${researchLines.length ? `\nWHAT IS WORKING IN THIS NICHE (research signal)\n${researchLines.join('\n')}\n` : ''}
SCRIPT RULES
${motivation ? '1. Open with a 2–3 second pattern interrupt that ties the inspired idea to a money habit — contrast, number, or a line everyone has felt.\n' : '1. Open with a 2–3 second pattern interrupt in the first 3 words: a contrast, a number, or a line every shopper has said.\n'}2. Every caption is 1–4 words and matches the spoken narration word-for-word; total narration 80–140 words.
3. One idea per scene. Move from hook → everyday example → cost/price → belief shift (stat) → 3-step fix → payoff → takeaway → Subscribe CTA.
4. Use concrete numbers, not adjectives. Keep sentences short enough to read aloud in one breath.
5. Never lecture the viewer; show the script an adult can copy tonight.
6. End with the takeaway "${b.takeaway}" and the CTA "${b.cta}".
7. Do not invent fake studies or fake returns. If a claim is illustrative, say so on screen.

DELIVERABLE
Write the final video as 12–18 scenes. For each scene give:
- kicker (optional) and headline (max 6 words)
- visual type + props (choose from icon, receipt, bars, checklist, jars, jar, balance, compare, choice, progress, quote, stat, items, outro)
- caption words in spoken order
- a one-line delivery note for the voiceover

Then give 5 short YouTube titles (<60 characters), 3 thumbnail/hook text ideas (<7 words), a 3-line description with hashtags, and 8–12 relevant tags for a personal finance + money habits audience.`;

  const description = car
    ? `${b.takeaway} ${b.statClaim}. A simple car-buying money script for adults.\n\n${b.cta}: ${BRAND.handle}\n\n#CarBuying #MoneyHabits #PersonalFinance #CarLoanTips`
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

  return {prompt, titles, hooks, description, tags, headline, format: fmt.id, inspiredBy: selectedVideo?.title || null};
}

/** One-call helper used by the web API. */
export function generate(rawBrief, researchContext = null) {
  const brief = normalizeBrief(rawBrief);
  const episode = buildEpisode(brief);
  const p = buildPrompt(brief, researchContext);
  return {
    brief,
    episode,
    prompt: p.prompt,
    titles: p.titles,
    hooks: p.hooks,
    description: p.description,
    tags: p.tags,
    meta: {
      format: p.format,
      formatLabel: FORMATS[p.format].label,
      topic: brief.topic,
      topicLabel: TOPIC_PRESETS[brief.topic]?.label || 'General money habit',
      inspiredBy: p.inspiredBy,
      sceneCount: episode.scenes.length,
      estimatedSeconds: Math.round(
        episode.scenes.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) * 0.7,
      ),
    },
  };
}
