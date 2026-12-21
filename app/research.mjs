/**
 * YouTube niche research for Boring Cents.
 *
 * Uses the official YouTube Data API v3 (one search.list + videos.list +
 * channels.list call ≈ 102 quota units) to find recent videos in a niche and
 * rank them by "viral potential": how much a video over-performs its channel's
 * average views, weighted with reach, engagement and recency.
 *
 * A clearly-labelled sample dataset is returned when no API key is configured,
 * so the app stays usable before setup.
 */

import {analyzeInspirationHook} from './viral.mjs';

const API_BASE = 'https://www.googleapis.com/youtube/v3';

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;

export const compactNumber = (n) => {
  const v = Number(n) || 0;
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(v));
};

/** ISO-8601 duration (PT1M3S) -> seconds. */
export function parseIsoDuration(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(String(iso ?? ''));
  if (!m) return 0;
  return (
    Number(m[1] || 0) * 86400 +
    Number(m[2] || 0) * 3600 +
    Number(m[3] || 0) * 60 +
    Number(m[4] || 0)
  );
}

export const formatDuration = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/* ------------------------------------------------------------------ */
/* Scoring                                                             */
/* ------------------------------------------------------------------ */

const MIN_SIGNAL_VIEWS = 5000;

/**
 * viralScore (0–100):
 *  35% reach (log views), 30% outlier (vs. channel's average views, with a
 *  5K-view floor so tiny channels don't get inflated multipliers),
 *  20% engagement rate (confidence-weighted under 5K views), 15% recency.
 */
export function computeMetrics({views, likes, comments, publishedAt, channel, nowMs = Date.now()}) {
  const v = Math.max(0, Number(views) || 0);
  const l = Math.max(0, Number(likes) || 0);
  const c = Math.max(0, Number(comments) || 0);
  const engagementRate = v > 0 ? ((l + c) / v) * 100 : 0;

  const subs = channel?.subscribers ?? null;
  const totalViews = channel?.totalViews ?? 0;
  const videoCount = channel?.videoCount ?? 0;
  const avgViews = videoCount > 0 && totalViews > 0 ? totalViews / videoCount : null;
  const outlier = avgViews && avgViews > 0 ? v / Math.max(avgViews, MIN_SIGNAL_VIEWS) : null;
  const viewsPerSub = subs && subs > 0 ? v / subs : null;

  const publishedMs = new Date(publishedAt).getTime();
  const daysOld = Number.isFinite(publishedMs)
    ? Math.max(0, Math.round((nowMs - publishedMs) / 86_400_000))
    : 0;

  const logViews = clamp01(Math.log10(Math.max(v, 1)) / 8); // 100M views -> 1
  const outlierScore = outlier ? clamp01(Math.log10(Math.max(outlier, 1)) / 2) : 0; // 100x -> 1
  const confidence = clamp01(v / MIN_SIGNAL_VIEWS); // tiny samples count for less
  const engagementScore = clamp01(engagementRate / 8) * confidence; // 8% -> 1
  const recency = clamp01(1 - daysOld / 365);

  const viralScore = round1(
    100 * (0.35 * logViews + 0.3 * outlierScore + 0.2 * engagementScore + 0.15 * recency),
  );

  return {
    views: v,
    likes: l,
    comments: c,
    engagementRate: round2(engagementRate),
    viewsPerSub: viewsPerSub ? round2(viewsPerSub) : null,
    outlier: outlier ? round1(outlier) : null,
    avgViews: avgViews ? Math.round(avgViews) : null,
    daysOld,
    viralScore,
  };
}

/* ------------------------------------------------------------------ */
/* Insights                                                            */
/* ------------------------------------------------------------------ */

const STOPWORDS = new Set(
  `a an the and or but if then than that this these those of to in on for with without from by at as is are was were be been being it its it's your you you're they them their there here what why how when where who which do does did done have has had not no so just about into over under more most very can will would should could vs versus my our his her they're we us i me mine`.split(
    /\s+/,
  ),
);

const PATTERNS = [
  {key: 'number', label: 'Uses a number or price', insight: 'use a number or price (like "$12")', test: (t) => /[$€£₹₦]|\d/.test(t)},
  {key: 'question', label: 'Asks a question', insight: 'ask a direct question', test: (t) => /\?/.test(t)},
  {key: 'comparison', label: 'Comparison / "vs"', insight: 'set up a contrast ("vs", "instead")', test: (t) => /\b(vs\.?|versus|instead|better than)\b/i.test(t)},
  {key: 'audience', label: 'Names the viewer', insight: 'name the viewer directly (you / your)', test: (t) => /\b(you|your|you're|yourself)\b/i.test(t)},
  {key: 'howto', label: 'How-to / why / stop', insight: 'use a how-to / why / stop hook', test: (t) => /\b(how|why|stop|don't|never|secret|method|mistake|rule|way|should)\b/i.test(t)},
  {key: 'paren', label: 'Uses brackets or dashes', insight: 'add a parenthetical twist', test: (t) => /[()[\]—–-]/.test(t)},
  {key: 'short', label: 'Short title (≤ 45 chars)', insight: 'stay short (≤ 45 characters)', test: (t) => t.length <= 45},
];

const keywordList = (texts) => {
  const counts = new Map();
  for (const text of texts) {
    for (const raw of String(text ?? '').toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []) {
      const w = raw.replace(/^['-]+|['-]+$/g, '');
      if (w.length < 3 || STOPWORDS.has(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([word, count]) => ({word, count}));
};

const median = (nums) => {
  const arr = nums.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (arr.length === 0) return 0;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
};

export function buildInsights(videos) {
  const top = videos.slice(0, 10);
  const top3 = videos.slice(0, 3);

  const titlePatterns = PATTERNS.map((p) => ({
    key: p.key,
    label: p.label,
    count: top.filter((v) => p.test(v.title)).length,
    total: top.length,
  }));

  const keywords = keywordList([
    ...top.map((v) => v.title),
    ...top.flatMap((v) => (Array.isArray(v.tags) ? v.tags : [])),
  ]).slice(0, 12);

  const buckets = [
    {label: '≤ 30s', test: (s) => s <= 30},
    {label: '31–60s', test: (s) => s > 30 && s <= 60},
    {label: '61–180s', test: (s) => s > 60 && s <= 180},
    {label: '> 3 min', test: (s) => s > 180},
  ]
    .map((b) => {
      const list = videos.filter((v) => b.test(v.durationSec));
      if (list.length === 0) return null;
      return {
        label: b.label,
        count: list.length,
        avgScore: round1(list.reduce((a, v) => a + v.viralScore, 0) / list.length),
        medianViews: Math.round(median(list.map((v) => v.views))),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.avgScore - a.avgScore);

  const insights = [];
  const best = videos[0];
  if (best) {
    const bits = [`${compactNumber(best.views)} views`];
    if (best.outlier) bits.push(`${best.outlier.toFixed(1)}× its channel's average views`);
    bits.push(`${best.daysOld}d old`);
    insights.push(`Top outlier: “${best.title}” — ${bits.join(', ')}.`);
  }

  const sortedPatterns = [...titlePatterns]
    .filter((p) => p.key !== 'short' && p.count > 0)
    .sort((a, b) => b.count - a.count);
  for (const p of sortedPatterns.slice(0, 2)) {
    const meta = PATTERNS.find((x) => x.key === p.key);
    insights.push(`${p.count} of the top ${p.total} titles ${meta?.insight ?? `match "${p.label}"`}.`);
  }

  const shortCount = titlePatterns.find((p) => p.key === 'short')?.count ?? 0;
  if (shortCount > 0) {
    insights.push(`${shortCount} of the top ${top.length} titles stay under 46 characters — quick to read on a phone.`);
  }

  if (buckets.length > 0) {
    const b = buckets[0];
    insights.push(
      `Best average viral score by length: ${b.label} (${b.avgScore}/100 across ${b.count} video${b.count === 1 ? '' : 's'}).`,
    );
  }

  const avgEr = top.length
    ? round2(top.reduce((a, v) => a + v.engagementRate, 0) / top.length)
    : 0;
  if (avgEr > 0) {
    insights.push(`Top ${top.length} average engagement: ${avgEr}% (likes + comments ÷ views).`);
  }

  return {
    insights: insights.slice(0, 6),
    titlePatterns,
    keywords: keywords.map((k) => k.word),
    keywordCounts: keywords,
    durationBuckets: buckets,
    topHooks: top3.map((v) => ({
      title: v.title,
      views: v.views,
      outlier: v.outlier,
      viralScore: v.viralScore,
    })),
    stats: {
      medianViewsTop10: Math.round(median(top.map((v) => v.views))),
      avgEngagementTop10: avgEr,
      bestLength: buckets[0]?.label ?? '—',
      topOutlier: best?.outlier ?? null,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Live YouTube Data API                                               */
/* ------------------------------------------------------------------ */

async function ytGet(endpoint, params, apiKey) {
  const url = new URL(`${API_BASE}/${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  url.searchParams.set('key', apiKey);

  let res;
  try {
    res = await fetch(url, {headers: {Accept: 'application/json'}});
  } catch (error) {
    throw new Error(`Could not reach YouTube: ${error.message}`);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // ignore non-JSON body
  }

  if (!res.ok) {
    const err = data?.error;
    const reason = err?.errors?.[0]?.reason ?? '';
    const rawMessage = err?.message ?? `YouTube API returned HTTP ${res.status}`;
    const e = new Error(rawMessage);
    e.code = reason || `http_${res.status}`;
    e.status = res.status;
    if (reason === 'quotaExceeded' || /quota/i.test(rawMessage)) {
      e.friendly =
        'YouTube API quota exceeded for today. The free daily quota resets at midnight Pacific Time, or use a key from another Google Cloud project.';
    } else if (reason === 'keyInvalid' || /API key not valid/i.test(rawMessage)) {
      e.friendly = 'That YouTube API key is not valid. Check or regenerate it in Google Cloud Console → Credentials.';
    } else if (reason === 'ipRefererBlocked' || /restriction/i.test(rawMessage)) {
      e.friendly =
        'This API key has restrictions that block the app. Edit the key in Google Cloud Console → API restrictions / Application restrictions and allow YouTube Data API v3.';
    } else if (/has not been used in project|is disabled/i.test(rawMessage)) {
      e.friendly =
        'YouTube Data API v3 is not enabled for this key’s project. Open Google Cloud Console → APIs & Services → Library → enable "YouTube Data API v3", then try again.';
    } else if (res.status === 400 && /search/i.test(rawMessage)) {
      e.friendly = rawMessage;
    }
    throw e;
  }
  return data;
}

/** Turn a long niche phrase into a broader search fallback. */
export function broadenQuery(query) {
  const raw = String(query ?? '')
    .replace(/["“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return '';
  let b = raw
    .replace(/\s+for\s+.+$/i, '')
    .replace(/\s+(?:shorts?|videos?|20\d{2})\s*$/i, '')
    .trim();
  if (!b) b = raw;
  const filler =
    /^(how|why|what|when|where|which|who|to|the|a|an|and|or|of|in|on|with|without|my|your|best|top|tips|ideas|guide|explained|that|this|these|those|is|are|do|does|stop|should|must|can|will)$/i;
  const words = b.split(' ').filter((w) => w && !filler.test(w));
  if (words.length > 2) b = words.slice(0, 2).join(' ');
  else if (words.length > 0) b = words.join(' ');
  if (!b) b = raw;
  return b;
}

async function fetchSearchVideos({query, baseParams, shortsOnly, apiKey, nowMs}) {
  const search = await ytGet('search', {...baseParams, q: query}, apiKey);
  const ids = (search.items ?? [])
    .map((item) => item.id?.videoId)
    .filter(Boolean)
    .slice(0, 50);

  if (ids.length === 0) return {scanned: 0, videos: []};

  const videosRes = await ytGet(
    'videos',
    {part: 'snippet,contentDetails,statistics', id: ids.join(','), maxResults: 50},
    apiKey,
  );
  const rawVideos = videosRes.items ?? [];

  const channelIds = [...new Set(rawVideos.map((v) => v.snippet?.channelId).filter(Boolean))];
  const channelsRes = channelIds.length
    ? await ytGet('channels', {part: 'snippet,statistics', id: channelIds.join(','), maxResults: 50}, apiKey)
    : {items: []};
  const channelMap = new Map();
  for (const ch of channelsRes.items ?? []) {
    channelMap.set(ch.id, {
      id: ch.id,
      title: ch.snippet?.title ?? 'Unknown channel',
      subscribers: ch.statistics?.hiddenSubscriberCount
        ? null
        : Number(ch.statistics?.subscriberCount ?? 0) || null,
      totalViews: Number(ch.statistics?.viewCount ?? 0) || 0,
      videoCount: Number(ch.statistics?.videoCount ?? 0) || 0,
      hiddenSubs: Boolean(ch.statistics?.hiddenSubscriberCount),
    });
  }

  const videos = [];
  for (const v of rawVideos) {
    const durationSec = parseIsoDuration(v.contentDetails?.duration);
    if (shortsOnly && durationSec > 185) continue;
    const stats = v.statistics ?? {};
    const views = Number(stats.viewCount ?? 0);
    if (!views) continue;
    const channel = channelMap.get(v.snippet?.channelId) ?? {
      id: v.snippet?.channelId ?? '',
      title: v.snippet?.channelTitle ?? 'Unknown channel',
      subscribers: null,
      totalViews: 0,
      videoCount: 0,
    };
    const metrics = computeMetrics({
      views,
      likes: stats.likeCount,
      comments: stats.commentCount,
      publishedAt: v.snippet?.publishedAt,
      channel,
      nowMs,
    });
    const hook = analyzeInspirationHook(v.snippet?.title ?? '', 'video');
    videos.push({
      id: v.id,
      title: v.snippet?.title ?? '(untitled)',
      hookScore: hook.score,
      url: `https://www.youtube.com/watch?v=${v.id}`,
      thumbnail: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
      description: v.snippet?.description ?? '',
      tags: Array.isArray(v.snippet?.tags) ? v.snippet.tags : [],
      publishedAt: v.snippet?.publishedAt,
      durationSec,
      durationLabel: formatDuration(durationSec),
      channel: {
        id: channel.id,
        title: channel.title,
        url: `https://www.youtube.com/channel/${channel.id}`,
        subscribers: channel.subscribers,
        hiddenSubs: Boolean(channel.hiddenSubs),
        avgViews: metrics.avgViews,
      },
      ...metrics,
    });
  }
  return {scanned: rawVideos.length, videos};
}

export async function runYouTubeResearch(options, apiKey) {
  const query = String(options.query ?? '').trim();
  if (!query) throw new Error('Enter a niche or keyword to research.');
  const timeframeDays = Math.max(0, Number(options.timeframeDays) || 0);
  const order = ['viewCount', 'relevance', 'date', 'rating'].includes(options.order)
    ? options.order
    : 'viewCount';
  const regionCode = /^[A-Z]{2}$/.test(String(options.regionCode ?? ''))
    ? String(options.regionCode)
    : '';
  const shortsOnly = options.shortsOnly !== false;
  const maxResults = Math.min(50, Math.max(10, Number(options.maxResults) || 50));
  const requestedMinViews = Math.max(0, Number(options.minViews) || 0);

  const baseParams = {
    part: 'snippet',
    type: 'video',
    maxResults,
    order,
    regionCode,
    relevanceLanguage: 'en',
    safeSearch: 'none',
  };
  if (shortsOnly) baseParams.videoDuration = 'short'; // < 4 min; refined to ≤ 185s below
  if (timeframeDays > 0) {
    baseParams.publishedAfter = new Date(Date.now() - timeframeDays * 86_400_000).toISOString();
  }

  const nowMs = Date.now();
  const first = await fetchSearchVideos({query, baseParams, shortsOnly, apiKey, nowMs});
  let scanned = first.scanned;
  const all = [...first.videos];
  const searchedQueries = [query];

  /* Long, specific phrases often only match tiny channels on YouTube. When a
     search turns up fewer than 8 videos over 10K views, also run a broader
     query (e.g. "money habits for adults" → "money habits") and merge both. */
  const strongCount = all.filter((v) => v.views >= 10_000).length;
  if (strongCount < 8) {
    const broad = broadenQuery(query);
    if (broad && broad.toLowerCase() !== query.toLowerCase()) {
      try {
        const second = await fetchSearchVideos({
          query: broad,
          baseParams,
          shortsOnly,
          apiKey,
          nowMs,
        });
        scanned += second.scanned;
        searchedQueries.push(broad);
        const seen = new Set(all.map((v) => v.id));
        for (const v of second.videos) {
          if (seen.has(v.id)) continue;
          seen.add(v.id);
          all.push(v);
        }
      } catch {
        // Keep the primary results if the optional broadened search fails.
      }
    }
  }

  /* Minimum-views filter (confidence guard). If nothing passes, relax it and
     tell the UI rather than showing an empty page. */
  let filterRelaxed = false;
  let appliedMinViews = requestedMinViews;
  let videos = requestedMinViews > 0 ? all.filter((v) => v.views >= requestedMinViews) : all;
  if (requestedMinViews > 0 && videos.length === 0 && all.length > 0) {
    videos = all;
    filterRelaxed = true;
    appliedMinViews = 0;
  }

  const params = {
    query,
    timeframeDays,
    regionCode,
    order,
    shortsOnly,
    minViews: appliedMinViews,
    requestedMinViews,
    searchedQueries,
  };

  if (videos.length === 0) {
    return {...emptyResult(params, false), broadened: searchedQueries.length > 1};
  }

  videos.sort((a, b) => b.viralScore - a.viralScore || b.views - a.views);
  videos.forEach((v, i) => {
    v.rank = i + 1;
  });

  return {
    demo: false,
    fetchedAt: new Date(nowMs).toISOString(),
    params,
    totals: {scanned, fetched: all.length, analyzed: videos.length},
    filterRelaxed,
    broadened: searchedQueries.length > 1,
    videos,
    ...buildInsights(videos),
  };
}

/* ------------------------------------------------------------------ */
/* Curated niche / keyword suggestions (no API key needed)            */
/* ------------------------------------------------------------------ */

const NICHE_SUGGESTIONS = {
  video: [
    'money habits for adults',
    'rich vs poor habits',
    'living paycheck to paycheck',
    'how to save money fast',
    'frugal living tips',
    'no spend challenge',
    'credit card debt payoff',
    'budgeting for beginners',
    'investing for beginners',
    'compound interest explained',
    'side hustle ideas',
    'buying a used car',
    'emergency fund',
    'money mindset',
    'salary negotiation',
    'cooking at home to save money',
    'success habits',
    'motivation for success',
    'discipline habits',
    'minimalism saving money',
  ],
  book: [
    'atomic habits',
    'the psychology of money',
    'rich dad poor dad',
    'the total money makeover',
    'i will teach you to be rich',
    'your money or your life',
    'the millionaire next door',
    'the simple path to wealth',
    'die with zero',
    'money mindset',
    'personal finance',
    'frugal living',
    'habit formation',
    'investing for beginners',
  ],
  quote: [
    'compound interest',
    'saving money',
    'Warren Buffett',
    'Benjamin Franklin',
    'wealth',
    'frugality',
    'budget',
    'money',
    'discipline',
    'success',
    'habits',
    'investing',
  ],
};

/** Curated ideas for the Research search box. */
export function getNicheSuggestions() {
  return {
    video: [...NICHE_SUGGESTIONS.video],
    book: [...NICHE_SUGGESTIONS.book],
    quote: [...NICHE_SUGGESTIONS.quote],
  };
}

/* ------------------------------------------------------------------ */
/* Books (Open Library) + quotes (Wikiquote) — no API key needed       */
/* ------------------------------------------------------------------ */

const WEB_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'BoringCentsLocal/1.0 (local video studio)',
};

const decodeSnippet = (html) =>
  String(html ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&#0?39;|&apos;|&#8217;/g, '’')
    .replace(/&#8216;/g, '‘')
    .replace(/&#8220;/g, '“')
    .replace(/&#8221;/g, '”')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

/** Search Open Library for books (no API key). */
export async function searchBooks(rawQuery) {
  const query = String(rawQuery ?? '').trim().slice(0, 120);
  if (!query) throw new Error('Enter a book title, author or topic to search.');
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '12');
  url.searchParams.set(
    'fields',
    'key,title,subtitle,author_name,first_publish_year,subject,cover_i,language',
  );
  let res;
  try {
    res = await fetch(url, {headers: WEB_HEADERS});
  } catch (error) {
    const e = new Error(`Could not reach Open Library: ${error.message}`);
    e.friendly = 'Could not reach Open Library. Check your internet connection and try again.';
    throw e;
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const e = new Error(`Open Library returned HTTP ${res.status}`);
    e.friendly = 'Open Library could not complete the search. Try a different title or topic.';
    throw e;
  }
  const seen = new Set();
  const results = [];
  for (const doc of data?.docs ?? []) {
    const title = String(doc.title ?? '').trim();
    if (!title) continue;
    const id = String(doc.key ?? `book-${title}`).trim();
    if (seen.has(id)) continue;
    seen.add(id);
    results.push({
      type: 'book',
      id,
      title,
      hookScore: analyzeInspirationHook(`${title} ${String(doc.subtitle ?? '')}`, 'book').score,
      subtitle: String(doc.subtitle ?? '').trim(),
      author: Array.isArray(doc.author_name) ? doc.author_name.slice(0, 3).join(', ') : '',
      year: Number(doc.first_publish_year) || null,
      subjects: Array.isArray(doc.subject)
        ? doc.subject.slice(0, 8).map((s) => String(s).trim()).filter(Boolean)
        : [],
      coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
      url: doc.key ? `https://openlibrary.org${doc.key}` : '',
    });
    if (results.length >= 12) break;
  }
  return {
    source: 'book',
    query,
    fetchedAt: new Date().toISOString(),
    provider: 'Open Library',
    results,
  };
}

/** Search Wikiquote for quotes / ideas (no API key). */
export async function searchQuotes(rawQuery) {
  const query = String(rawQuery ?? '').trim().slice(0, 120);
  if (!query) throw new Error('Enter a topic, author or phrase to search quotes.');
  const url = new URL('https://en.wikiquote.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('list', 'search');
  url.searchParams.set('srsearch', query);
  url.searchParams.set('srlimit', '12');
  url.searchParams.set('srnamespace', '0');
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');
  let res;
  try {
    res = await fetch(url, {headers: WEB_HEADERS});
  } catch (error) {
    const e = new Error(`Could not reach Wikiquote: ${error.message}`);
    e.friendly = 'Could not reach Wikiquote. Check your internet connection and try again.';
    throw e;
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const e = new Error(`Wikiquote returned HTTP ${res.status}`);
    e.friendly = 'Wikiquote could not complete the search. Try a different topic or author.';
    throw e;
  }
  const results = [];
  for (const item of data?.query?.search ?? []) {
    const text = decodeSnippet(item.snippet);
    const title = String(item.title ?? '').trim();
    if (!text || !title) continue;
    results.push({
      type: 'quote',
      id: String(item.pageid ?? title),
      title,
      hookScore: analyzeInspirationHook(text, 'quote').score,
      author: '',
      text,
      source: 'Wikiquote',
      url: item.pageid ? `https://en.wikiquote.org/?curid=${item.pageid}` : '',
    });
  }
  return {
    source: 'quote',
    query,
    fetchedAt: new Date().toISOString(),
    provider: 'Wikiquote',
    results,
  };
}

function emptyResult(params, demo) {
  return {
    demo,
    fetchedAt: new Date().toISOString(),
    params,
    totals: {scanned: 0, analyzed: 0},
    videos: [],
    insights: [],
    titlePatterns: [],
    keywords: [],
    keywordCounts: [],
    durationBuckets: [],
    topHooks: [],
    stats: {medianViewsTop10: 0, avgEngagementTop10: 0, bestLength: '—', topOutlier: null},
  };
}

/* ------------------------------------------------------------------ */
/* Labelled sample data (used when no API key is saved)                */
/* ------------------------------------------------------------------ */

const DEMO_ROWS = [
  {
    id: 'demo01',
    title: 'The 3-Account System That Makes Saving Automatic',
    channel: 'Simple Money Habits',
    subscribers: 46000,
    totalViews: 2_400_000,
    videoCount: 80,
    views: 1_420_000,
    likes: 61_000,
    comments: 1500,
    daysAgo: 58,
    durationSec: 52,
  },
  {
    id: 'demo02',
    title: 'Why You Say "It\'s Just $12" Every Single Day',
    channel: 'First Wallet',
    subscribers: 9800,
    totalViews: 410_000,
    videoCount: 45,
    views: 684_000,
    likes: 29_000,
    comments: 700,
    daysAgo: 11,
    durationSec: 31,
  },
  {
    id: 'demo03',
    title: 'Stop Budgeting. Do This Instead.',
    channel: 'Quiet Wealth',
    subscribers: 125000,
    totalViews: 22_000_000,
    videoCount: 160,
    views: 3_180_000,
    likes: 121_000,
    comments: 3100,
    daysAgo: 18,
    durationSec: 39,
  },
  {
    id: 'demo04',
    title: 'Pay Yourself First: The 20% Rule That Actually Works',
    channel: 'Money Habits Lab',
    subscribers: 310000,
    totalViews: 18_000_000,
    videoCount: 120,
    views: 2_080_000,
    likes: 88_000,
    comments: 1900,
    daysAgo: 44,
    durationSec: 44,
  },
  {
    id: 'demo05',
    title: 'Broke Mindset vs Rich Mindset (The $12 Lunch Lesson)',
    channel: 'The Money Habit',
    subscribers: 82000,
    totalViews: 42_000_000,
    videoCount: 60,
    views: 4_760_000,
    likes: 214_000,
    comments: 4200,
    daysAgo: 24,
    durationSec: 58,
  },
  {
    id: 'demo06',
    title: 'Salary vs Assets: What Wealthy People Do Differently',
    channel: 'Paycheck Plan',
    subscribers: 540000,
    totalViews: 90_000_000,
    videoCount: 210,
    views: 5_900_000,
    likes: 190_000,
    comments: 6000,
    daysAgo: 70,
    durationSec: 79,
  },
  {
    id: 'demo07',
    title: 'The $1 Rule That Makes Saving Effortless',
    channel: 'Cents Sense',
    subscribers: 24000,
    totalViews: 980_000,
    videoCount: 70,
    views: 310_000,
    likes: 14_000,
    comments: 380,
    daysAgo: 8,
    durationSec: 27,
  },
  {
    id: 'demo08',
    title: "I Tracked Every Dollar For 30 Days. Here's What Happened.",
    channel: 'Everyday Money',
    subscribers: 210000,
    totalViews: 55_000_000,
    videoCount: 140,
    views: 1_800_000,
    likes: 72_000,
    comments: 2400,
    daysAgo: 35,
    durationSec: 49,
  },
  {
    id: 'demo09',
    title: "Don't Buy A New Car. Do This Instead.",
    channel: 'Wealth Lab',
    subscribers: 38000,
    totalViews: 3_100_000,
    videoCount: 55,
    views: 850_000,
    likes: 35_000,
    comments: 900,
    daysAgo: 64,
    durationSec: 46,
  },
  {
    id: 'demo10',
    title: "Why Smart People Stay Broke (It's Not Income)",
    channel: 'Money & Life',
    subscribers: 63000,
    totalViews: 8_700_000,
    videoCount: 110,
    views: 1_100_000,
    likes: 40_000,
    comments: 1100,
    daysAgo: 55,
    durationSec: 55,
  },
  {
    id: 'demo11',
    title: '3 Money Phrases Every Adult Should Hear Before 30',
    channel: 'Calm Money',
    subscribers: 670000,
    totalViews: 130_000_000,
    videoCount: 300,
    views: 2_900_000,
    likes: 96_000,
    comments: 2100,
    daysAgo: 84,
    durationSec: 61,
  },
  {
    id: 'demo12',
    title: 'How To Stop Living Paycheck To Paycheck',
    channel: 'Future Fund',
    subscribers: 150000,
    totalViews: 30_000_000,
    videoCount: 190,
    views: 620_000,
    likes: 24_000,
    comments: 500,
    daysAgo: 82,
    durationSec: 67,
  },
];

/** Compute the sample dataset using the exact same scoring as live data. */
export function runDemoResearch(options = {}) {
  const nowMs = Date.now();
  const query = String(options.query ?? 'money habits for adults').trim() || 'money habits for adults';
  const requestedMinViews = Math.max(0, Number(options.minViews) || 0);
  const rows = DEMO_ROWS.map((row) => {
    const publishedAt = new Date(nowMs - row.daysAgo * 86_400_000).toISOString();
    const channel = {
      id: `demo-ch-${row.id}`,
      title: row.channel,
      subscribers: row.subscribers,
      totalViews: row.totalViews,
      videoCount: row.videoCount,
      hiddenSubs: false,
    };
    const metrics = computeMetrics({
      views: row.views,
      likes: row.likes,
      comments: row.comments,
      publishedAt,
      channel,
      nowMs,
    });
    return {
      id: row.id,
      title: row.title,
      hookScore: analyzeInspirationHook(row.title, 'video').score,
      url: '',
      thumbnail: '',
      description:
        'Sample data for previewing the research workflow. Add a YouTube Data API key to fetch real videos and live metrics.',
      tags: ['money habits for adults', 'personal finance', 'budgeting'],
      publishedAt,
      durationSec: row.durationSec,
      durationLabel: formatDuration(row.durationSec),
      channel: {
        id: channel.id,
        title: channel.title,
        url: '',
        subscribers: row.subscribers,
        hiddenSubs: false,
        avgViews: metrics.avgViews,
      },
      ...metrics,
    };
  });

  let filterRelaxed = false;
  let appliedMinViews = requestedMinViews;
  let videos = requestedMinViews > 0 ? rows.filter((v) => v.views >= requestedMinViews) : rows;
  if (requestedMinViews > 0 && videos.length === 0 && rows.length > 0) {
    videos = rows;
    filterRelaxed = true;
    appliedMinViews = 0;
  }

  videos.sort((a, b) => b.viralScore - a.viralScore || b.views - a.views);
  videos.forEach((v, i) => {
    v.rank = i + 1;
  });

  return {
    demo: true,
    fetchedAt: new Date(nowMs).toISOString(),
    params: {
      query,
      timeframeDays: Math.max(0, Number(options.timeframeDays) || 0),
      regionCode: String(options.regionCode ?? '').toUpperCase(),
      order: String(options.order ?? 'viewCount'),
      shortsOnly: options.shortsOnly !== false,
      minViews: appliedMinViews,
      requestedMinViews,
      searchedQueries: [query],
    },
    totals: {scanned: rows.length, fetched: rows.length, analyzed: videos.length},
    filterRelaxed,
    broadened: false,
    videos,
    ...buildInsights(videos),
  };
}
