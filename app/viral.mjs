/**
 * Built-in viral / attention checks for Boring Cents.
 *
 * Pure rule-based scoring (no AI key, runs locally) used at three steps:
 *   1. Inspiration — hook potential of a video title / book / quote
 *   2. Video plan   — hook, curiosity, pacing, variety, specifics, address, payoff
 *   3. Rendered MP4 — duration, speech pace, scene timing, hook, payoff
 *
 * Scores are heuristics to surface weak spots, not a guarantee of virality.
 */

const clean = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
const clamp = (n, min = 0, max = 100) => Math.min(max, Math.max(min, n));
const round1 = (n) => Math.round(n * 10) / 10;

const CAPTION = (c) => (typeof c === 'string' ? c : c?.text || '');
const sceneText = (scene) =>
  clean((scene?.captions || []).map(CAPTION).filter(Boolean).join(' '));
const sceneHeadline = (scene) => clean(scene?.headline || '');

const NUMBER_RE =
  /[$€£₹₦]|\d|\b(?:hundred|thousand|million|billion|thousands|millions|billions|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty)\b/i;
const TENSION_RE =
  /\b(vs\.?|versus|but|instead|not|never|stop|don't|doesn't|isn't|aren't|won't|can't|without|before|after|different|beat|beats|wins|better|worse|same|only|more|less|trap|mistake|worst)\b/i;
const CURIOSITY_RE =
  /\b(here's|here is|what|why|how|which|secret|truth|nobody|actually|miss|warns|fix|system|rule|need|should|question|reason|lessons?|changes|test)\b|\?/i;
const ADDRESS_RE = /\b(you|your|you're|yourself)\b/i;
const CURIOSITY_SCENE_RE =
  /\b(here's|here is|what|why|how|which|secret|truth|nobody|actually|miss|warns|fix|test|changes|question|but|wait)\b|\?/i;

function hookScore(text) {
  const t = clean(text);
  if (!t) return 0;
  const signals = {
    question: /\?/.test(t),
    number: NUMBER_RE.test(t),
    tension: TENSION_RE.test(t),
    curiosity: CURIOSITY_RE.test(t),
    address: ADDRESS_RE.test(t),
  };
  const score = clamp(
    40 +
      (signals.question ? 18 : 0) +
      (signals.number ? 15 : 0) +
      (signals.tension ? 14 : 0) +
      (signals.curiosity ? 12 : 0) +
      (signals.address ? 6 : 0),
  );
  return {score, signals};
}

function statusOf(score) {
  return score >= 80 ? 'strong' : score >= 65 ? 'ok' : 'weak';
}

function gradeOf(score) {
  if (score >= 90) return 'A+';
  if (score >= 82) return 'A';
  if (score >= 72) return 'B';
  if (score >= 62) return 'C';
  return 'D';
}

function summarize(score, metrics) {
  const weak = metrics.filter((m) => m.score < 65);
  const ok = metrics.filter((m) => m.score >= 65 && m.score < 80);
  const grade = gradeOf(score);
  if (weak.length > 0) {
    return `Score ${score}/100 (${grade}) — biggest weak spots: ${weak
      .map((m) => m.label.toLowerCase())
      .join(', ')}.`;
  }
  if (ok.length > 0) {
    return `Score ${score}/100 (${grade}) — solid, but tighten: ${ok
      .map((m) => m.label.toLowerCase())
      .join(', ')}.`;
  }
  return `Score ${score}/100 (${grade}) — strong hook, pacing and payoff. Ready to test.`;
}

/** Step 1 — hook / viral potential of an inspiration source (title, book, quote). */
export function analyzeInspirationHook(text, kind = 'video') {
  const {score, signals} = hookScore(text);
  const labels = [];
  if (signals.question) labels.push('question');
  if (signals.number) labels.push('number / price');
  if (signals.tension) labels.push('contrast / tension');
  if (signals.curiosity) labels.push('curiosity');
  if (signals.address) labels.push('names the viewer');
  const kindLabel =
    kind === 'book' ? 'Book hook potential' : kind === 'quote' ? 'Quote hook potential' : 'Hook potential';
  return {
    score: Math.round(score),
    label: kindLabel,
    signals: labels,
    detail: labels.length ? `Detected: ${labels.join(', ')}` : 'No strong hook signal detected',
  };
}

/** Step 2 — built-in attention scorecard for a generated video plan. */
export function analyzeAttention(episode, brief = {}) {
  const scenes = Array.isArray(episode?.scenes) ? episode.scenes : [];
  if (scenes.length === 0) {
    return {
      score: 0,
      grade: 'D',
      summary: 'No scenes to score yet — generate a video plan first.',
      metrics: [],
      strengths: [],
      fixes: [],
      stats: {scenes: 0, words: 0},
    };
  }

  const texts = scenes.map(sceneText);
  const fullText = texts.join(' ');
  const totalWords = fullText.split(/\s+/).filter(Boolean).length;
  const visualTypes = new Set(scenes.map((s) => s.visual?.type).filter(Boolean));
  const currencyOrDigits = (t) => /[$€£₹₦]|\d/.test(t);

  /* 1 — Hook (first 2–3 seconds) */
  const firstScene = scenes[0];
  const firstText = `${sceneHeadline(firstScene)} ${texts[0] || ''}`.trim();
  const hook = hookScore(firstText);
  const hookMetric = {
    key: 'hook',
    label: 'Hook · first 3 seconds',
    score: Math.round(hook.score),
    weight: 25,
    detail: hook.signals.question
      ? 'Opens with a question'
      : hook.signals.number
        ? 'Opens with a concrete number'
        : hook.signals.tension
          ? 'Opens with contrast / tension'
          : hook.signals.curiosity
            ? 'Opens with a curiosity line'
            : 'Opening needs a stronger interruption',
    fix:
      hook.score >= 80
        ? ''
        : 'Make scene 1 a question, number, or bold contradiction in the first 3 words.',
  };

  /* 2 — Curiosity / open loops */
  const curiosityScenes = texts.filter((t) => CURIOSITY_SCENE_RE.test(t)).length;
  const curiosityScore = clamp(35 + curiosityScenes * 11);
  const curiosityMetric = {
    key: 'curiosity',
    label: 'Curiosity & open loops',
    score: Math.round(curiosityMetricScore(curiosityScore)),
    weight: 15,
    detail: `${curiosityScenes} of ${scenes.length} scenes use curiosity, questions or forward pulls`,
    fix:
      curiosityScenes >= 4
        ? ''
        : 'Add open loops ("Here\'s the part most people miss…") and a mid-video re-hook.',
  };

  /* 3 — Pacing (word count, scene count, words per scene) */
  const avgWords = totalWords / scenes.length;
  let paceScore = 100;
  if (totalWords < 80) paceScore -= 30;
  if (totalWords > 220) paceScore -= 30;
  if (totalWords < 60 || totalWords > 260) paceScore -= 20;
  if (scenes.length < 10) paceScore -= 20;
  if (scenes.length > 20) paceScore -= 15;
  if (avgWords > 14) paceScore -= 20;
  if (avgWords < 4) paceScore -= 15;
  paceScore = clamp(paceScore);
  const pacingMetric = {
    key: 'pacing',
    label: 'Pacing & length',
    score: Math.round(paceScore),
    weight: 15,
    detail: `${scenes.length} scenes · ${totalWords} narration words · ${round1(avgWords)} words/scene`,
    fix:
      paceScore >= 80
        ? ''
        : totalWords > 180
          ? 'Cut narration toward 110–160 words so the story stays tight.'
          : 'Aim for 12–18 scenes and 110–160 tight narration words.',
  };

  /* 4 — Pattern interrupts & visual variety */
  const varietyScore = clamp(40 + visualTypes.size * 8);
  const varietyMetric = {
    key: 'variety',
    label: 'Visual variety & pattern breaks',
    score: Math.round(varietyScore),
    weight: 10,
    detail: `${visualTypes.size} visual formats used (${[...visualTypes].slice(0, 6).join(', ')}${visualTypes.size > 6 ? ', …' : ''})`,
    fix:
      visualTypes.size >= 5 ? '' : 'Mix more visual types — receipt, bars, compare, quote, quiz.',
  };

  /* 5 — Specifics / numbers */
  const specificCount = texts.filter(currencyOrDigits).length;
  const specificsScore = clamp(30 + specificCount * 10);
  const specificsMetric = {
    key: 'specifics',
    label: 'Concrete numbers & specifics',
    score: Math.round(specificsScore),
    weight: 10,
    detail: `${specificCount} scenes contain a price, number or concrete figure`,
    fix:
      specificCount >= 4 ? '' : 'Add concrete prices, timeframes or counts instead of vague claims.',
  };

  /* 6 — Direct address / second person */
  const addressCount = texts.filter((t) => ADDRESS_RE.test(t)).length;
  const addressScore = clamp(30 + addressCount * 9);
  const addressMetric = {
    key: 'address',
    label: 'Speaks to the viewer',
    score: Math.round(addressScore),
    weight: 10,
    detail: `${addressCount} scenes say “you” or “your”`,
    fix: addressCount >= 4 ? '' : 'Use second person (“you”, “your”) so the viewer feels spoken to.',
  };

  /* 7 — Payoff & CTA */
  const lastContent = scenes.length > 1 ? scenes[scenes.length - 2] : scenes[0];
  const lastScene = scenes[scenes.length - 1];
  const lastType = lastContent?.visual?.type;
  const outro = lastScene?.visual?.type === 'outro';
  const outroHasCta = Boolean(lastScene?.visual?.followText || sceneText(lastScene));
  let payoffScore = 35;
  if (texts[texts.length - 2] || texts[texts.length - 1]) payoffScore += 15;
  if (outro) payoffScore += 20;
  if (outroHasCta) payoffScore += 10;
  if (lastType === 'quote' || lastType === 'choice' || lastType === 'compare') payoffScore += 20;
  payoffScore = clamp(payoffScore);
  const payoffMetric = {
    key: 'payoff',
    label: 'Payoff & Subscribe CTA',
    score: Math.round(payoffScore),
    weight: 15,
    detail: outro ? 'Ends with a takeaway scene + Subscribe outro' : 'Missing a clear outro CTA',
    fix:
      payoffScore >= 80
        ? ''
        : 'End with a takeaway quote that calls back the opening hook, then a clear Subscribe outro.',
  };

  const metrics = [
    hookMetric,
    curiosityMetric,
    pacingMetric,
    varietyMetric,
    specificsMetric,
    addressMetric,
    payoffMetric,
  ];
  const overall = Math.round(
    metrics.reduce((sum, m) => sum + (m.score * m.weight) / 100, 0),
  );
  const strengths = metrics.filter((m) => m.score >= 80).map((m) => m.label);
  const fixes = metrics
    .filter((m) => m.fix)
    .map((m) => ({key: m.key, label: m.label, fix: m.fix}));

  return {
    score: overall,
    grade: gradeOf(overall),
    summary: summarize(overall, metrics),
    metrics: metrics.map((m) => ({...m, status: statusOf(m.score)})),
    strengths,
    fixes,
    stats: {
      scenes: scenes.length,
      words: totalWords,
      avgWords: round1(avgWords),
      visualTypes: visualTypes.size,
    },
  };
}

// Small helper kept separate so the curiosity score is easy to tune.
function curiosityMetricScore(base) {
  return clamp(base);
}

/** Attention scorecard for a Ranking Race episode (single data-viz scene). */
export function analyzeRankingAttention(episode) {
  const scene = episode?.scenes?.[0];
  const visual = scene?.visual?.type === 'ranking' ? scene.visual : null;
  if (!visual) {
    return {
      score: 0,
      grade: 'D',
      summary: 'No ranking episode to score yet.',
      metrics: [],
      strengths: [],
      fixes: [],
      stats: {},
    };
  }
  const title = clean(visual.title);
  const entities = Array.isArray(visual.entities) ? visual.entities : [];
  const years = [...new Set(entities.flatMap((e) => (e.values || []).map((v) => v.year)))];
  const steps = Array.isArray(visual.steps) ? visual.steps : [];
  const narration = sceneText(scene);
  const totalWords = narration.split(/\s+/).filter(Boolean).length;
  const firstStep = steps[0]?.text || '';
  const lastStep = steps[steps.length - 1]?.text || '';

  const hookBase =
    55 +
    (NUMBER_RE.test(title) ? 15 : 0) +
    (/\b(most|top|best|richest|largest|fastest|leaders?|wins?|takes?|vs|race|ranking)\b/i.test(
      title,
    )
      ? 12
      : 0) +
    (firstStep ? 10 : 0) +
    (entities.length >= 5 ? 8 : 0);
  const hookMetric = {
    key: 'hook',
    label: 'Title & opening beat',
    score: Math.round(clamp(hookBase)),
    weight: 25,
    detail: `“${title.slice(0, 90)}” + first commentary beat`,
    fix:
      hookBase >= 80
        ? ''
        : 'Add a clear “most / top / who wins” promise or a year range to the title.',
  };

  const numSteps = steps.length;
  const paceBase = 100 - (totalWords > 180 ? 25 : 0) - (totalWords < 25 ? 25 : 0) - (numSteps < 2 ? 20 : 0) - (numSteps > 10 ? 15 : 0);
  const pacingMetric = {
    key: 'pacing',
    label: 'Narration pace & beats',
    score: Math.round(clamp(paceBase)),
    weight: 20,
    detail: `${totalWords} narration words · ${numSteps} commentary beats`,
    fix:
      paceBase >= 80
        ? ''
        : numSteps < 2
          ? 'Add at least 2–3 commentary beats across the timeline.'
          : 'Keep narration tight — 40–140 words across 2–8 milestones.',
  };

  const yearCount = years.length;
  const dataBase =
    clamp(45 + entities.length * 5) -
    (yearCount < 2 ? 25 : 0) -
    (entities.some((e) => (e.values || []).length < 2) ? 15 : 0);
  const dataMetric = {
    key: 'data',
    label: 'Data richness',
    score: Math.round(clamp(dataBase)),
    weight: 15,
    detail: `${entities.length} entities · ${yearCount} year${yearCount === 1 ? '' : 's'} of data`,
    fix:
      dataBase >= 80
        ? ''
        : yearCount < 2
          ? 'Add at least 2–3 year columns so the bars can race.'
          : 'Include at least 5 entities with values across multiple years.',
  };

  const span = years.length ? Math.max(...years) - Math.min(...years) : 0;
  const timelineBase =
    50 + (span >= 5 ? 25 : span >= 1 ? 12 : 0) + (numSteps >= 2 ? 20 : 0) + (numSteps >= 4 ? 5 : 0);
  const timelineMetric = {
    key: 'timeline',
    label: 'Timeline movement',
    score: Math.round(clamp(timelineBase)),
    weight: 15,
    detail: `${Math.min(...(years.length ? years : [0]))}–${Math.max(...(years.length ? years : [0]))} · ${numSteps} commentary changes`,
    fix:
      timelineBase >= 80
        ? ''
        : 'Spread the years over a longer span and add milestone commentary.',
  };

  const commentaryMetric = {
    key: 'commentary',
    label: 'Side commentary clarity',
    score: Math.round(clamp(50 + Math.min(4, numSteps) * 12)),
    weight: 10,
    detail: `${numSteps} commentary beat${numSteps === 1 ? '' : 's'}; last: “${lastStep.slice(0, 60)}”`,
    fix:
      numSteps >= 2
        ? ''
        : 'Add commentary lines like “1981: Hungary and Yugoslavia chase the Soviet giants.”',
  };

  const payoffBase =
    40 + (lastStep ? 25 : 0) + (visual.disclaimer ? 20 : 0) + (title ? 15 : 0);
  const payoffMetric = {
    key: 'payoff',
    label: 'Final beat & source note',
    score: Math.round(clamp(payoffBase)),
    weight: 15,
    detail: `${lastStep ? 'Final commentary beat present' : 'No final beat'} · ${visual.disclaimer ? 'disclaimer/source present' : 'add a source/disclaimer'}`,
    fix:
      payoffBase >= 80
        ? ''
        : 'End commentary on the final leader and include an honest source/disclaimer.',
  };

  const metrics = [
    hookMetric,
    pacingMetric,
    dataMetric,
    timelineMetric,
    commentaryMetric,
    payoffMetric,
  ];
  const overall = Math.round(
    metrics.reduce((sum, m) => sum + (m.score * m.weight) / 100, 0),
  );
  return {
    score: overall,
    grade: gradeOf(overall),
    summary: summarize(overall, metrics),
    metrics: metrics.map((m) => ({...m, status: statusOf(m.score)})),
    strengths: metrics.filter((m) => m.score >= 80).map((m) => m.label),
    fixes: metrics
      .filter((m) => m.fix)
      .map((m) => ({key: m.key, label: m.label, fix: m.fix})),
    stats: {
      scenes: 1,
      words: totalWords,
      entities: entities.length,
      years: yearCount,
      steps: numSteps,
    },
  };
}

/** Step 3 — built-in viral check for a rendered video, using the narrated script + output timing. */
export function analyzeRenderedVideo({script, durationSec, sizeBytes = null}) {
  const scenes = Array.isArray(script?.scenes) ? script.scenes : [];
  const totalDuration =
    Number(durationSec) ||
    scenes.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) ||
    0;
  const texts = scenes.map(sceneText);
  const fullText = texts.join(' ');
  const totalWords = fullText.split(/\s+/).filter(Boolean).length;
  const wps = totalDuration > 0 ? round1(totalWords / totalDuration) : 0;
  const durations = scenes.map((s) => Number(s.duration) || 0);
  const avgScene = durations.length
    ? round1(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 0;
  const maxScene = durations.length ? round1(Math.max(...durations)) : 0;
  const visualTypes = new Set(scenes.map((s) => s.visual?.type).filter(Boolean));
  if (scenes[0]?.visual?.type === 'ranking') {
    const base = analyzeRankingAttention(script);
    return {
      ...base,
      stats: {
        ...base.stats,
        durationSec: round1(totalDuration),
        sizeBytes: Number(sizeBytes) || null,
      },
    };
  }

  /* Hook */
  const firstText = `${sceneHeadline(scenes[0])} ${texts[0] || ''}`.trim();
  const hook = hookScore(firstText);
  const hookMetric = {
    key: 'hook',
    label: 'Opening hook (first 3 seconds)',
    score: Math.round(hook.score),
    weight: 20,
    detail: hook.signals.question
      ? 'First line is a question'
      : hook.signals.tension
        ? 'First line creates contrast / tension'
        : hook.signals.curiosity
          ? 'First line opens a curiosity gap'
          : 'First line could interrupt the scroll harder',
    fix:
      hook.score >= 80 ? '' : 'Open with a sharper question, number or bold claim in the first 3 words.',
  };

  /* Duration & speech pace */
  let durationScore = 100;
  if (totalDuration > 60) durationScore -= Math.min(35, (totalDuration - 60) * 1.2);
  if (totalDuration > 90) durationScore -= 20;
  if (totalDuration < 25) durationScore -= 25;
  let paceScore = 100;
  if (wps > 0) {
    if (wps > 3.3) paceScore -= 25;
    else if (wps > 3.0) paceScore -= 10;
    if (wps < 1.8) paceScore -= 25;
    else if (wps < 2.1) paceScore -= 10;
  }
  const paceOverall = clamp((durationScore + paceScore) / 2);
  const pacingMetric = {
    key: 'pace',
    label: 'Duration & speech pace',
    score: Math.round(paceOverall),
    weight: 20,
    detail: `${round1(totalDuration)}s · ${totalWords} words · ${wps} words/sec`,
    fix:
      paceOverall >= 80
        ? ''
        : totalDuration > 75
          ? 'Trim toward 45–70 seconds so viewers reach the payoff.'
          : wps > 3.1
            ? 'Slow the pace slightly or tighten the script for clarity.'
            : 'Keep the pace around 2.2–3.0 words per second.',
  };

  /* Scene timing / dead air */
  let timingScore = 100;
  if (avgScene > 5) timingScore -= Math.min(30, (avgScene - 5) * 10);
  if (maxScene > 8) timingScore -= Math.min(25, (maxScene - 8) * 6);
  if (avgScene < 2) timingScore -= 20;
  timingScore = clamp(timingScore);
  const timingMetric = {
    key: 'timing',
    label: 'Scene timing (no dead air)',
    score: Math.round(timingScore),
    weight: 15,
    detail: `${scenes.length} scenes · avg ${avgScene}s · longest ${maxScene}s`,
    fix:
      timingScore >= 80
        ? ''
        : maxScene > 8
          ? 'One scene runs long — add a visual/beat change or tighten its narration.'
          : 'Keep most scenes 2.5–5 seconds for snappy pacing.',
  };

  /* Specifics */
  const specificCount = texts.filter((t) => /[$€£₹₦]|\d/.test(t)).length;
  const specificsMetric = {
    key: 'specifics',
    label: 'Concrete numbers & specifics',
    score: Math.round(clamp(30 + specificCount * 10)),
    weight: 10,
    detail: `${specificCount} scene captions contain a price, number or figure`,
    fix: specificCount >= 4 ? '' : 'Say the actual price, count or timeframe in the narration.',
  };

  /* Variety */
  const varietyMetric = {
    key: 'variety',
    label: 'Visual variety',
    score: Math.round(clamp(40 + visualTypes.size * 8)),
    weight: 10,
    detail: `${visualTypes.size} visual formats in the rendered timeline`,
    fix: visualTypes.size >= 5 ? '' : 'Add more scene formats so visuals keep changing.',
  };

  /* Address */
  const addressCount = texts.filter((t) => ADDRESS_RE.test(t)).length;
  const addressMetric = {
    key: 'address',
    label: 'Viewer address',
    score: Math.round(clamp(30 + addressCount * 9)),
    weight: 10,
    detail: `${addressCount} scenes speak directly to “you”`,
    fix: addressCount >= 4 ? '' : 'Use “you / your” more often in the narration.',
  };

  /* Payoff */
  const lastContent = scenes.length > 1 ? scenes[scenes.length - 2] : scenes[0];
  const lastScene = scenes[scenes.length - 1];
  const outro = lastScene?.visual?.type === 'outro';
  const payoffScore = clamp(
    35 +
      (texts[texts.length - 2] || texts[texts.length - 1] ? 15 : 0) +
      (outro ? 20 : 0) +
      (outro && (lastScene?.visual?.followText || texts[texts.length - 1]) ? 10 : 0) +
      (['quote', 'choice', 'compare'].includes(lastContent?.visual?.type) ? 20 : 0),
  );
  const payoffMetric = {
    key: 'payoff',
    label: 'Payoff & CTA',
    score: Math.round(payoffScore),
    weight: 15,
    detail: outro ? 'Takeaway scene + Subscribe outro detected' : 'No outro card detected',
    fix: payoffScore >= 80 ? '' : 'Close with a takeaway callback, then the Subscribe CTA.',
  };

  const metrics = [
    hookMetric,
    pacingMetric,
    timingMetric,
    specificsMetric,
    varietyMetric,
    addressMetric,
    payoffMetric,
  ];
  const overall = Math.round(
    metrics.reduce((sum, m) => sum + (m.score * m.weight) / 100, 0),
  );
  return {
    score: overall,
    grade: gradeOf(overall),
    summary: summarize(overall, metrics),
    metrics: metrics.map((m) => ({...m, status: statusOf(m.score)})),
    strengths: metrics.filter((m) => m.score >= 80).map((m) => m.label),
    fixes: metrics
      .filter((m) => m.fix)
      .map((m) => ({key: m.key, label: m.label, fix: m.fix})),
    stats: {
      durationSec: round1(totalDuration),
      scenes: scenes.length,
      words: totalWords,
      wordsPerSec: wps,
      avgSceneSec: avgScene,
      maxSceneSec: maxScene,
      visualTypes: visualTypes.size,
      sizeBytes: Number(sizeBytes) || null,
    },
  };
}
