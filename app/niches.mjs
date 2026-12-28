/**
 * Niche workspace helpers.
 *
 * A niche is simply: what the channel is about, who it is for, and the
 * creator's angle. Given a niche we suggest short-form video ideas using
 * proven hook formats — no AI key required. Optional AI ideas can be
 * requested when the user has connected a provider.
 */

export const NICHE_LIMITS = {
  name: 60,
  audience: 80,
  angle: 200,
};

const FORMAT_VALUES = new Set(['contrast', 'mistake', 'system', 'myth']);

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

/** Display version of a niche name: keeps acronyms intact, caps words. */
export const titleCase = (value) => {
  const text = clean(value);
  if (!text) return '';
  return text
    .split(' ')
    .map((word) => {
      if (/^[A-Z0-9]{2,}$/.test(word)) return word;
      if (word.includes('-')) {
        return word
          .split('-')
          .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : part))
          .join('-');
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
};

export function normalizeNicheInput(raw = {}) {
  const existing = raw && typeof raw === 'object' ? raw : {};
  const name = clean(existing.name).slice(0, NICHE_LIMITS.name);
  const audience = clean(existing.audience).slice(0, NICHE_LIMITS.audience);
  const angle = clean(existing.angle).slice(0, NICHE_LIMITS.angle);
  return {
    name,
    audience: audience || 'beginners',
    angle,
  };
}

/** Split "chess openings for beginners" into topic + suggested audience. */
function nicheParts(niche) {
  const fullName = clean(niche.name);
  const match = /\s+for\s+(.+)$/i.exec(fullName);
  const topic = (match ? fullName.slice(0, match.index) : fullName).trim() || fullName;
  const embeddedAudience = match ? match[1].trim() : '';
  const audienceRaw = clean(niche.audience) || embeddedAudience || 'beginners';
  const words = audienceRaw.split(/\s+/);
  const audienceShort = words.length > 1 ? words[words.length - 1] : audienceRaw;
  return {
    topic,
    Topic: titleCase(topic),
    topicLower: topic.toLowerCase(),
    audience: audienceRaw,
    audienceShort,
    Audience: titleCase(audienceRaw),
    AudienceShort: titleCase(audienceShort),
  };
}

function clampTitle(text, max = 68) {
  const value = clean(text);
  if (value.length <= max) return value;
  const cut = value.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function clampLine(text, max = 118) {
  const value = clean(text);
  if (value.length <= max) return value;
  const cut = value.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * Local, template-based idea library. Every template works for any niche and
 * maps onto one of the Boring Cents story formats (contrast/mistake/system/myth).
 */
export const IDEA_TEMPLATES = [
  {
    key: 'mistake',
    format: 'mistake',
    label: 'Mistake → Fix',
    build: ({Topic, AudienceShort, countLabel}) => ({
      title: `${countLabel} Mistakes ${AudienceShort} Make in ${Topic}`,
      hook: `Most ${AudienceShort.toLowerCase()} make these mistakes — and never notice.`,
      angle: 'Name the mistake, show the fix, and give one quick win viewers can try today.',
      whyItWorks: 'Viewers instantly check themselves — mistake-plus-fix keeps them watching for the correction.',
      researchQuery: 'mistakes for beginners',
      tags: ['mistakes', 'beginner tips'],
    }),
  },
  {
    key: 'system',
    format: 'system',
    label: '3-step system',
    build: ({topic, Topic}) => ({
      title: `The 3-Rule ${Topic} System`,
      hook: 'Stop guessing. Use these 3 rules every time.',
      angle: `A simple three-rule framework for ${topic} that gets consistent results.`,
      whyItWorks: 'A numbered system promises a clear payoff and is easy to save and rewatch.',
      researchQuery: 'rules for beginners',
      tags: ['rules', 'system'],
    }),
  },
  {
    key: 'myth',
    format: 'myth',
    label: 'Myth vs. Truth',
    build: ({topic, Topic, AudienceShort}) => ({
      title: `The ${Topic} Myth That Keeps ${AudienceShort} Stuck`,
      hook: `Everyone repeats this ${topic} advice. Here's why it fails.`,
      angle: 'Bust one popular belief, then replace it with the truth and a practical fix.',
      whyItWorks: 'Contrarian “you were lied to” framing creates a strong curiosity gap in the first seconds.',
      researchQuery: 'myths',
      tags: ['myths', 'truth'],
    }),
  },
  {
    key: 'contrast',
    format: 'contrast',
    label: 'Pros vs. beginners',
    build: ({topic, Topic, Audience}) => ({
      title: `${Topic}: What Pros Do vs ${Audience}`,
      hook: `Same ${topic}. Two completely different results.`,
      angle: 'Put the beginner habit next to the pro habit so the difference is obvious at a glance.',
      whyItWorks: 'Side-by-side contrast makes the payoff visual and gives viewers a clear side to pick.',
      researchQuery: 'vs beginners',
      tags: ['pro tips', 'comparison'],
    }),
  },
  {
    key: 'trap',
    format: 'mistake',
    label: 'Hidden trap',
    build: ({topic, Topic}) => ({
      title: `The ${Topic} Trap Nobody Warns You About`,
      hook: 'It looks harmless. Then it costs you everything.',
      angle: 'Walk through one tempting shortcut, show the consequence, and reveal the safe answer.',
      whyItWorks: 'A named trap creates suspense — viewers stay to see the danger and the escape.',
      researchQuery: 'trap',
      tags: ['trap', 'avoid this'],
    }),
  },
  {
    key: 'checklist',
    format: 'system',
    label: 'Quick checklist',
    build: ({Topic, Audience}) => ({
      title: `5-Point ${Topic} Checklist for ${Audience}`,
      hook: 'Check these 5 things before you start.',
      angle: 'Turn the basics into a fast five-point checklist viewers can screenshot.',
      whyItWorks: 'Checklists are highly saveable and feel immediately useful.',
      researchQuery: 'checklist for beginners',
      tags: ['checklist', 'step by step'],
    }),
  },
  {
    key: 'story',
    format: 'contrast',
    label: 'Lesson story',
    build: ({topic, Topic}) => ({
      title: `The ${Topic} Lesson I Wish I Knew on Day One`,
      hook: 'One small change. Everything clicked after that.',
      angle: 'Tell a short before/after story and land on the single lesson that changed the result.',
      whyItWorks: 'First-person stories build trust and pull viewers toward the payoff.',
      researchQuery: 'beginner lesson',
      tags: ['story', 'lesson'],
    }),
  },
  {
    key: 'challenge',
    format: 'system',
    label: '7-day challenge',
    build: ({topic, Topic, daysLabel}) => ({
      title: `Try This ${daysLabel}-Day ${Topic} Challenge`,
      hook: `${daysLabel} days. One small ${topic} habit. Watch what changes.`,
      angle: 'Give one tiny daily action and invite viewers to try it for a week.',
      whyItWorks: 'A time-boxed challenge gives a reason to follow along and comment with results.',
      researchQuery: 'challenge',
      tags: ['challenge', 'daily habit'],
    }),
  },
  {
    key: 'start',
    format: 'system',
    label: 'Beginner start here',
    build: ({topic, Topic}) => ({
      title: `${Topic} for Beginners: Start Here`,
      hook: `New to ${topic}? Do this one thing first.`,
      angle: 'Cut through the overwhelm and give the very first step a beginner should take.',
      whyItWorks: 'Beginner search intent is huge, and a clear first step earns saves and follows.',
      researchQuery: 'for beginners',
      tags: ['for beginners', 'start here'],
    }),
  },
  {
    key: 'habits',
    format: 'mistake',
    label: 'Habits that work',
    build: ({Topic, AudienceShort, countLabel}) => ({
      title: `${countLabel} ${Topic} Habits That Look Easy (but Work)`,
      hook: `The best ${AudienceShort.toLowerCase()} make it look effortless. Here's the secret.`,
      angle: 'Reveal three small habits and why each one compounds over time.',
      whyItWorks: 'Positive habit framing plus a number promise keeps click-through high.',
      researchQuery: 'habits',
      tags: ['habits', 'tips'],
    }),
  },
  {
    key: 'question',
    format: 'myth',
    label: 'Direct question',
    build: ({topic, Topic}) => ({
      title: `Are You Making This Common ${Topic} Mistake?`,
      hook: `If you do this, you're losing progress every week.`,
      angle: 'Ask a pointed question, show the common behavior, then correct it on screen.',
      whyItWorks: 'A direct question makes viewers check themselves immediately.',
      researchQuery: 'common mistakes',
      tags: ['common mistakes', 'self check'],
    }),
  },
  {
    key: 'timeboxed',
    format: 'system',
    label: '5-minute method',
    build: ({topic, Topic}) => ({
      title: `Get Better at ${Topic} in 5 Minutes a Day`,
      hook: 'Five minutes a day is enough — if you do it in this order.',
      angle: 'Pack a short daily routine into three simple steps.',
      whyItWorks: 'A tiny time commitment lowers the barrier to start watching.',
      researchQuery: 'tips',
      tags: ['daily routine', '5 minutes'],
    }),
  },
];

/** Build a deterministic but refreshable set of local ideas for a niche. */
export function buildLocalIdeas(rawNiche = {}, {refresh = 0, count = 8} = {}) {
  const niche = normalizeNicheInput(rawNiche);
  const parts = nicheParts(niche);
  const variant = Math.abs(Math.trunc(Number(refresh) || 0));
  const total = IDEA_TEMPLATES.length;
  const wanted = Math.max(1, Math.min(total, Math.trunc(Number(count) || 8)));
  const offset = (variant * 4) % total;
  const ideas = [];
  for (let i = 0; i < wanted; i += 1) {
    const template = IDEA_TEMPLATES[(offset + i) % total];
    const variation = (variant + i) % 3;
    const countLabel = [3, 5, 7][variation];
    const daysLabel = [5, 7, 14][variation];
    const built = template.build({...parts, countLabel, daysLabel});
    ideas.push({
      id: `${template.key}-${variant}-${i}`,
      title: clampTitle(built.title),
      hook: clampLine(built.hook),
      format: template.format,
      formatLabel: template.label,
      angle: clampLine(built.angle, 190),
      whyItWorks: clampLine(built.whyItWorks, 160),
      researchQuery: `${parts.topicLower} ${built.researchQuery}`.trim(),
      tags: [parts.topicLower, ...built.tags].map((t) => String(t).toLowerCase()),
      cta: `Follow for more ${parts.topicLower} tips`,
    });
  }
  return ideas;
}

/** Prompt for the optional AI idea generator (uses the user's AI key). */
export function buildAiIdeasPrompt(rawNiche = {}) {
  const niche = normalizeNicheInput(rawNiche);
  const systemPrompt = [
    'You are a YouTube Shorts idea strategist who invents specific, scroll-stopping video ideas.',
    'Generate fresh ideas that fit the exact niche and audience supplied.',
    'Return ONLY valid JSON with this exact shape:',
    '{"ideas":[{"title":string (max 68 chars, no clickbait lies), "hook":string (spoken first line, max 110 chars), "format":"contrast"|"mistake"|"system"|"myth", "angle":string (1 sentence on the content), "whyItWorks":string (1 short sentence), "researchQuery":string (short search query), "tags":string[] (2-3 short tags)}]}',
    'Give exactly 8 distinct ideas. Use concrete wording from the niche. No markdown, no extra keys, no numbering.',
  ].join('\n');
  const userPrompt = `NICHE\n${JSON.stringify(niche, null, 2)}\n\nGenerate 8 video ideas in this niche.`;
  return {systemPrompt, userPrompt};
}

/** Normalise whatever the AI returned into our idea shape (or [] on failure). */
export function normalizeAiIdeas(rawIdeas = [], rawNiche = {}) {
  const niche = normalizeNicheInput(rawNiche);
  const parts = nicheParts(niche);
  const list = Array.isArray(rawIdeas) ? rawIdeas : [];
  const labels = {
    contrast: 'Pros vs. beginners',
    mistake: 'Mistake → Fix',
    system: '3-step system',
    myth: 'Myth vs. Truth',
  };
  const out = [];
  for (const [index, item] of list.entries()) {
    if (!item || typeof item !== 'object') continue;
    const title = clampTitle(item.title);
    if (!title) continue;
    const format = FORMAT_VALUES.has(item.format) ? item.format : 'system';
    out.push({
      id: `ai-${Date.now()}-${index}`,
      title,
      hook: clampLine(item.hook || `Here is the truth about ${parts.topicLower}.`),
      format,
      formatLabel: labels[format],
      angle: clampLine(item.angle || `A practical take on ${parts.topicLower}.`, 190),
      whyItWorks: clampLine(item.whyItWorks || 'Specific hook + clear payoff.', 160),
      researchQuery: clean(item.researchQuery) || parts.topicLower,
      tags: (Array.isArray(item.tags) ? item.tags : [parts.topicLower])
        .map((t) => clean(t).toLowerCase())
        .filter(Boolean)
        .slice(0, 4),
      cta: `Follow for more ${parts.topicLower} tips`,
    });
    if (out.length >= 8) break;
  }
  return out;
}
