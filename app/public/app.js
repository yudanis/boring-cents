/* Boring Cents — simple video studio (vanilla JS, no build step) */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);

const cleanTitle = (s) => String(s ?? '').trim().toLowerCase();

const compact = (n) => {
  const v = Number(n) || 0;
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(v));
};
const fmtNum = (n) => new Intl.NumberFormat('en-US').format(Math.round(Number(n) || 0));
const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
};
const fmtDateTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'});
};

const DEFAULT_FORMATS = [
  {id: 'system', label: '3-step system', hint: 'Give a simple repeatable framework in three clear steps.'},
  {id: 'mistake', label: 'Mistake → Fix', hint: 'Name the common mistake, then show the simple fix.'},
  {id: 'myth', label: 'Myth vs. Truth', hint: 'Bust a common belief and replace it with what actually works.'},
  {id: 'contrast', label: 'Comparison', hint: 'Compare two approaches side by side — most people vs. what works.'},
];

const STARTER_NICHES = [
  {name: 'chess openings for beginners', audience: 'adult beginners', angle: 'simple rules and one deadly trap'},
  {name: 'money habits for adults', audience: 'working adults', angle: 'small automatic systems, no spreadsheets'},
  {name: 'home cooking for busy adults', audience: 'busy beginners', angle: '15-minute meals with simple ingredients'},
  {name: 'beginner fitness at home', audience: 'complete beginners', angle: 'short routines, no gym'},
];

const state = {
  status: null,
  formats: DEFAULT_FORMATS,
  niches: [],
  activeNicheId: null,
  nicheIdeas: [],
  nicheIdeasSource: '',
  nicheIdeasRefresh: 0,
  nicheIdeaBusy: false,
  research: null,
  bookResearch: null,
  quoteResearch: null,
  researchSource: 'video',
  sourceQueries: {video: '', book: '', quote: ''},
  suggestions: {video: [], book: [], quote: []},
  suggestionOffsets: {video: 0, book: 0, quote: 0},
  rankingTopics: [],
  inspirations: [],
  generated: null,
  renders: [],
  activeJobId: null,
  pollTimer: null,
  lastVideoCheckJob: null,
  sort: 'score',
  view: 'research',
  appliedPreset: null,
  promptRefreshSeq: 0,
  rankingDefaults: null,
};

const LS = {
  activeNiche: 'bc.activeNiche.v1',
  brief: 'bc.brief.v4',
  preset: 'bc.preset.v1',
  personal: 'bc.personal.v1',
  inspirations: 'bc.inspirations.v1',
  selected: 'bc.selectedVideo.v2',
  voice: 'bc.voice.v1',
  speed: 'bc.speed.v1',
};

const BRIEF_FIELDS = {
  idea: '#cIdea',
  headline: '#cHeadline',
  duration: '#cDuration',
  takeaway: '#cTakeaway',
  cta: '#cCta',
};

/* Optional fields auto-filled from the idea's topic preset (kept generic). */
const DETAIL_KEYS = ['takeaway'];
const DEFAULT_DETAILS = {takeaway: ''};

/* ------------------------------------------------------------------ */
/* Utilities                                                           */
/* ------------------------------------------------------------------ */

async function api(path, {method = 'GET', body} = {}) {
  const init = {method, headers: {}};
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(path, init);
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const error = new Error(data?.error || `Request failed (${res.status})`);
    error.status = res.status;
    error.code = data?.code;
    error.data = data;
    throw error;
  }
  return data;
}

let toastTimer = null;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

async function copyText(text, okMessage = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMessage);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      toast(okMessage);
    } catch {
      toast('Could not copy — select the text and press Ctrl/Cmd+C');
    }
    ta.remove();
  }
}

function showAlert(el, message, withSettingsLink = false) {
  el.innerHTML =
    esc(message) +
    (withSettingsLink
      ? ' <button class="link" type="button" data-open-settings>Update API key</button>'
      : '');
  el.classList.remove('hidden');
}
function hideAlert(el) {
  el.classList.add('hidden');
  el.innerHTML = '';
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

function showView(view, {scroll = true} = {}) {
  if (!['niche', 'research', 'create', 'render'].includes(view)) return;
  state.view = view;
  $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${view}`));
  $$('.workflow-step').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.view === view),
  );
  if (view === 'render') {
    updateRenderView();
    loadRenders();
  }
  if (scroll) window.scrollTo({top: 0, behavior: 'smooth'});
}

/* ------------------------------------------------------------------ */
/* Status + settings dialog                                            */
/* ------------------------------------------------------------------ */

async function refreshStatus() {
  try {
    state.status = await api('/api/status');
  } catch (error) {
    const pill = $('#apiStatusPill');
    pill.textContent = 'Server offline';
    pill.classList.add('demo');
    return;
  }
  const st = state.status;
  const pill = $('#apiStatusPill');
  if (st.hasApiKey) {
    pill.textContent = 'YouTube API connected';
    pill.classList.remove('demo');
    pill.title = `Saved key: ${st.apiKeyHint}`;
  } else {
    pill.textContent = 'Sample data mode';
    pill.classList.add('demo');
    pill.title = 'Add a free YouTube API key for live research';
  }
  state.formats =
    Array.isArray(st.formats) && st.formats.length > 0 ? st.formats : DEFAULT_FORMATS;
  populateFormats();
  updateFormatHint();
  updateRenderWarnings();
  updateNicheAiButton();
}

function openSettings() {
  const dialog = $('#settingsDialog');
  const st = state.status;
  const input = $('#apiKeyInput');
  const hint = $('#apiKeyHint');
  const removeBtn = $('#removeKeyBtn');
  input.value = '';
  hideAlert($('#settingsError'));
  if (st?.hasApiKey) {
    hint.textContent = `Saved key: ${st.apiKeyHint}. Paste a new key to replace it.`;
    removeBtn.classList.remove('hidden');
  } else {
    hint.textContent = 'No key saved yet. Without one, Research uses clearly-labelled sample data.';
    removeBtn.classList.add('hidden');
  }
  const aiProvider = $('#aiProviderInput');
  const aiKeyInput = $('#aiKeyInput');
  const aiKeyHint = $('#aiKeyHint');
  const removeAiBtn = $('#removeAiKeyBtn');
  if (aiKeyInput) aiKeyInput.value = '';
  hideAlert($('#aiSettingsError'));
  if (aiProvider) {
    const providerLabels = {openai: 'OpenAI', gemini: 'Google Gemini', openrouter: 'OpenRouter'};
    if (st?.aiConfigured) {
      aiProvider.value = st.aiProvider || 'openai';
      if (aiKeyHint) {
        aiKeyHint.textContent = `Saved ${providerLabels[st.aiProvider] || st.aiProvider} key: ${st.aiKeyHint}. Paste a new key to replace it.`;
      }
      removeAiBtn?.classList.remove('hidden');
    } else {
      if (aiKeyHint) aiKeyHint.textContent = 'Optional. No AI key saved yet — built-in scorecards still work.';
      removeAiBtn?.classList.add('hidden');
    }
  }
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  setTimeout(() => input.focus(), 40);
}
function closeSettings() {
  const dialog = $('#settingsDialog');
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

async function initSettingsEvents() {
  $('#openSettingsBtn').addEventListener('click', openSettings);
  $('#closeSettingsBtn').addEventListener('click', closeSettings);
  $('#cancelSettingsBtn').addEventListener('click', closeSettings);
  const dialog = $('#settingsDialog');
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeSettings();
  });

  $('#settingsForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('#apiKeyInput');
    const key = input.value.trim();
    const errorEl = $('#settingsError');
    if (!key) {
      showAlert(errorEl, 'Paste your YouTube Data API key first.');
      input.focus();
      return;
    }
    const submitBtn = event.submitter || $('button[type="submit"]', event.currentTarget);
    if (submitBtn) submitBtn.disabled = true;
    try {
      state.status = await api('/api/settings', {method: 'POST', body: {apiKey: key}});
      closeSettings();
      await refreshStatus();
      toast('API key saved — live YouTube research is on');
    } catch (error) {
      showAlert(errorEl, error.message);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  $('#removeKeyBtn').addEventListener('click', async () => {
    if (!window.confirm('Remove the saved YouTube API key from this computer?')) return;
    try {
      state.status = await api('/api/settings', {method: 'POST', body: {apiKey: ''}});
      closeSettings();
      await refreshStatus();
      toast('API key removed — Research will show sample data');
    } catch (error) {
      showAlert($('#settingsError'), error.message);
    }
  });

  $('#aiSettingsForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const provider = $('#aiProviderInput')?.value || 'openai';
    const input = $('#aiKeyInput');
    const key = input.value.trim();
    const errorEl = $('#aiSettingsError');
    if (!key) {
      showAlert(errorEl, 'Paste your AI API key first.');
      input.focus();
      return;
    }
    const submitBtn = event.submitter || $('button[type="submit"]', event.currentTarget);
    if (submitBtn) submitBtn.disabled = true;
    try {
      state.status = await api('/api/settings/ai', {method: 'POST', body: {provider, apiKey: key}});
      closeSettings();
      await refreshStatus();
      toast('AI review key saved — AI checks are on');
    } catch (error) {
      showAlert(errorEl, error.message);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  $('#removeAiKeyBtn')?.addEventListener('click', async () => {
    if (!window.confirm('Remove the saved AI review key from this computer?')) return;
    try {
      state.status = await api('/api/settings/ai', {
        method: 'POST',
        body: {provider: 'openai', apiKey: ''},
      });
      closeSettings();
      await refreshStatus();
      toast('AI key removed — built-in checks still work');
    } catch (error) {
      showAlert($('#aiSettingsError'), error.message);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Niche workspace                                                     */
/* ------------------------------------------------------------------ */

const activeNiche = () =>
  state.niches.find((niche) => niche.id === state.activeNicheId) || null;

/** Small niche context passed into the generator prompt. */
function nicheSummary(niche = activeNiche()) {
  if (!niche?.name) return null;
  return {
    name: niche.name,
    audience: niche.audience || 'beginners',
    angle: niche.angle || '',
  };
}

function saveActiveNicheId() {
  try {
    if (state.activeNicheId) localStorage.setItem(LS.activeNiche, state.activeNicheId);
    else localStorage.removeItem(LS.activeNiche);
  } catch {
    /* ignore */
  }
}

function restoreActiveNicheId() {
  try {
    return localStorage.getItem(LS.activeNiche) || '';
  } catch {
    return '';
  }
}

function updateNicheAiButton() {
  const btn = $('#aiIdeasBtn');
  if (!btn) return;
  const ready = Boolean(state.status?.aiConfigured && activeNiche());
  btn.classList.toggle('hidden', !ready);
  if (ready) {
    const labels = {openai: 'OpenAI', gemini: 'Gemini', openrouter: 'OpenRouter'};
    btn.textContent = `AI ideas · ${labels[state.status.aiProvider] || 'AI'} ✦`;
  }
}

function updateActiveNicheUI() {
  const niche = activeNiche();
  const bar = $('#activeNicheBar');
  if (bar) {
    bar.classList.toggle('hidden', !niche);
    if (niche) {
      $('#activeNicheName').textContent = niche.name;
      const bits = [niche.audience || 'beginners'];
      if (niche.angle) bits.push(niche.angle);
      $('#activeNicheMeta').textContent = bits.join(' · ');
    }
  }
  renderProjectSelect();
  updateNicheAiButton();
}

function renderProjectSelect() {
  const select = $('#projectSelect');
  if (!select) return;
  if (!state.niches.length) {
    select.innerHTML = '<option value="">No projects yet</option>';
    select.disabled = true;
    return;
  }
  select.disabled = false;
  const activeExists = state.niches.some((item) => item.id === state.activeNicheId);
  const placeholder = activeExists ? '' : '<option value="">Select a project…</option>';
  select.innerHTML =
    placeholder +
    state.niches
      .map(
        (niche) =>
          `<option value="${esc(niche.id)}">${esc(niche.name)}</option>`,
      )
      .join('');
  select.value = activeExists ? state.activeNicheId : '';
}

function syncResearchQueryFromNiche() {
  const niche = activeNiche();
  if (!niche) return;
  const queryEl = $('#rQuery');
  if (queryEl) queryEl.value = niche.name;
  state.sourceQueries.video = niche.name;
}

function renderStarterNiches() {
  const wrap = $('#starterNiches');
  if (!wrap) return;
  wrap.innerHTML = STARTER_NICHES.map(
    (item, index) =>
      `<button class="suggestion-chip" type="button" data-starter-niche="${index}" title="${esc(item.audience)} · ${esc(item.angle)}">${esc(item.name)}</button>`,
  ).join('');
}

function renderNiches() {
  const wrap = $('#nicheList');
  if (!wrap) return;
  if (!state.niches.length) {
    wrap.innerHTML =
      '<p class="niche-empty">No projects yet. Create one above — or click a starter niche to create a project and see ideas instantly.</p>';
    renderProjectSelect();
    return;
  }
  wrap.innerHTML = state.niches
    .map((niche) => {
      const active = niche.id === state.activeNicheId;
      const meta = [niche.audience || 'beginners', niche.angle].filter(Boolean).join(' · ');
      return `<div class="niche-item${active ? ' active' : ''}">
        <button class="niche-pick" type="button" data-pick-niche="${esc(niche.id)}">
          <strong>${esc(niche.name)}${active ? ' <span class="pill subtle">Active</span>' : ''}</strong>
          <span>${esc(meta)}</span>
        </button>
        <button class="niche-delete" type="button" data-delete-niche="${esc(niche.id)}" title="Delete project" aria-label="Delete project ${esc(niche.name)}">×</button>
      </div>`;
    })
    .join('');
  renderProjectSelect();
}

function hideNicheIdeasNotice() {
  const notice = $('#nicheIdeasNotice');
  if (!notice) return;
  notice.classList.add('hidden');
  notice.innerHTML = '';
}

function hideNicheIdeas() {
  state.nicheIdeas = [];
  state.nicheIdeasSource = '';
  hideNicheIdeasNotice();
  const section = $('#nicheIdeasSection');
  if (section) section.classList.add('hidden');
  const grid = $('#nicheIdeas');
  if (grid) grid.innerHTML = '';
}

function renderNicheIdeas() {
  const section = $('#nicheIdeasSection');
  const grid = $('#nicheIdeas');
  if (!section || !grid) return;
  const niche = activeNiche();
  if (!niche) {
    section.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }
  section.classList.remove('hidden');
  $('#nicheIdeasTitle').textContent = `Video ideas for ${niche.name}`;
  const sourceLabel =
    state.nicheIdeasSource === 'ai' ? 'AI-generated' : 'built-in idea generator';
  const metaBits = [niche.audience || 'beginners', state.nicheIdeas.length ? `${state.nicheIdeas.length} ideas` : '', sourceLabel];
  if (niche.angle) metaBits.push(`angle: ${niche.angle}`);
  $('#nicheIdeasMeta').textContent = metaBits.filter(Boolean).join(' · ');

  if (state.nicheIdeas.length === 0) {
    grid.innerHTML =
      '<div class="card"><p class="hint">No ideas yet. Click “New ideas” to generate suggestions for this niche.</p></div>';
    return;
  }
  grid.innerHTML = state.nicheIdeas
    .map(
      (idea, index) => `<article class="idea-card">
        <div class="idea-top">
          <span class="pill subtle">${esc(activeNiche()?.name || 'Video idea')}</span>
          <span class="idea-source-note">Idea ${index + 1}</span>
        </div>
        <h3>${esc(idea.title)}</h3>
        <p class="idea-hook">“${esc(idea.hook)}”</p>
        <p class="idea-angle">${esc(idea.angle || '')}</p>
        <p class="idea-why"><strong>Why it works:</strong> ${esc(idea.whyItWorks || '')}</p>
        <div class="idea-actions">
          <button class="btn primary small" type="button" data-use-idea="${index}">Use this idea →</button>
          <button class="btn ghost small" type="button" data-research-idea="${index}">Find inspiration</button>
        </div>
      </article>`,
    )
    .join('');
}

async function loadNicheIdeas(niche, {refresh = 0, useAi = false} = {}) {
  if (!niche) return;
  if (state.nicheIdeaBusy) return;
  state.nicheIdeaBusy = true;
  hideAlert($('#nicheError'));
  hideNicheIdeasNotice();
  const loading = $('#nicheIdeasLoading');
  const refreshBtn = $('#refreshIdeasBtn');
  const aiBtn = $('#aiIdeasBtn');
  const loadingHint = $('#nicheIdeasLoadingHint');
  if (loadingHint) {
    loadingHint.textContent = useAi
      ? 'Asking your connected AI provider for fresh niche ideas…'
      : 'Built-in idea generator — no API key needed.';
  }
  loading?.classList.remove('hidden');
  if (refreshBtn) refreshBtn.disabled = true;
  if (aiBtn) aiBtn.disabled = true;
  try {
    const data = await api('/api/niches/ideas', {
      method: 'POST',
      body: {niche: nicheSummary(niche), refresh, useAi},
    });
    if (state.activeNicheId !== niche.id) return;
    state.nicheIdeas = Array.isArray(data?.ideas) ? data.ideas : [];
    state.nicheIdeasSource = data?.source || 'local';
    state.nicheIdeasRefresh = refresh;
    const notice = $('#nicheIdeasNotice');
    if (notice && data?.warning) {
      notice.textContent = data.warning;
      notice.className = 'notice';
      notice.classList.remove('hidden');
    }
    renderNicheIdeas();
  } catch (error) {
    if (state.activeNicheId === niche.id) {
      state.nicheIdeas = [];
      state.nicheIdeasSource = '';
      renderNicheIdeas();
    }
    showAlert($('#nicheError'), error.message || 'Could not load niche ideas.');
  } finally {
    state.nicheIdeaBusy = false;
    loading?.classList.add('hidden');
    if (refreshBtn) refreshBtn.disabled = false;
    if (aiBtn) aiBtn.disabled = false;
    updateNicheAiButton();
  }
}

function clearProjectDraft() {
  for (const sel of Object.values(BRIEF_FIELDS)) {
    const el = $(sel);
    if (el) el.value = '';
  }
  saveBrief();
  resetGeneratedOutput();
}

async function handleNicheSubmit(event) {
  event.preventDefault();
  const previousActiveId = state.activeNicheId;
  const errorEl = $('#nicheError');
  hideAlert(errorEl);
  const name = $('#nName').value.trim();
  if (!name) {
    showAlert(errorEl, 'Give your project a niche name first — e.g. “chess openings”.');
    $('#nName').focus();
    return;
  }
  const nicheInput = {
    name,
    audience: $('#nAudience').value.trim(),
    angle: $('#nAngle').value.trim(),
  };
  const btn = $('#nicheBtn');
  const label = $('.btn-label', btn);
  const idleLabel = label?.textContent || 'Create project & get ideas';
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Creating project…';
  try {
    const data = await api('/api/niches', {method: 'POST', body: {niche: nicheInput}});
    state.niches = Array.isArray(data?.niches) ? data.niches : [];
    const niche = data?.niche;
    if (niche) {
      state.activeNicheId = niche.id;
      saveActiveNicheId();
      state.nicheIdeas = [];
      state.nicheIdeasSource = '';
      if (previousActiveId && previousActiveId !== niche.id) clearProjectDraft();
    }
    renderNiches();
    updateActiveNicheUI();
    syncResearchQueryFromNiche();
    renderNicheIdeas();
    if (niche) {
      await loadNicheIdeas(niche, {refresh: 0});
      toast(`Project “${niche.name}” ready — ${state.nicheIdeas.length} video ideas`);
    }
  } catch (error) {
    showAlert(errorEl, error.message || 'Could not create the project.');
  } finally {
    if (btn) btn.disabled = false;
    if (label) label.textContent = idleLabel;
  }
}

async function pickNiche(id) {
  const niche = state.niches.find((item) => item.id === id);
  if (!niche) return;
  const changed = state.activeNicheId !== niche.id;
  state.activeNicheId = niche.id;
  saveActiveNicheId();
  state.nicheIdeas = [];
  state.nicheIdeasSource = '';
  if (changed) clearProjectDraft();
  $('#nName').value = niche.name || '';
  $('#nAudience').value = niche.audience || '';
  $('#nAngle').value = niche.angle || '';
  hideAlert($('#nicheError'));
  hideNicheIdeasNotice();
  renderNiches();
  updateActiveNicheUI();
  syncResearchQueryFromNiche();
  renderNicheIdeas();
  await loadNicheIdeas(niche, {refresh: 0});
}

function startNewProject() {
  state.activeNicheId = null;
  saveActiveNicheId();
  $('#nName').value = '';
  $('#nAudience').value = '';
  $('#nAngle').value = '';
  const queryEl = $('#rQuery');
  if (queryEl) queryEl.value = '';
  state.sourceQueries.video = '';
  hideAlert($('#nicheError'));
  hideNicheIdeas();
  clearProjectDraft();
  renderNiches();
  updateActiveNicheUI();
  $('#nName')?.focus();
}

async function deleteNiche(id) {
  const niche = state.niches.find((item) => item.id === id);
  if (!niche) return;
  if (!window.confirm(`Delete the project “${niche.name}”?`)) return;
  hideAlert($('#nicheError'));
  try {
    const data = await api(`/api/niches/${encodeURIComponent(id)}`, {method: 'DELETE'});
    state.niches = Array.isArray(data?.niches) ? data.niches : [];
    if (state.activeNicheId === id) {
      state.activeNicheId = state.niches[0]?.id || null;
      saveActiveNicheId();
      clearProjectDraft();
      state.nicheIdeas = [];
      state.nicheIdeasSource = '';
      hideNicheIdeasNotice();
      renderNicheIdeas();
      updateActiveNicheUI();
      if (state.activeNicheId) {
        syncResearchQueryFromNiche();
        await loadNicheIdeas(activeNiche(), {refresh: 0});
      }
    }
    renderNiches();
    updateActiveNicheUI();
    toast('Project deleted');
  } catch (error) {
    showAlert($('#nicheError'), error.message || 'Could not delete the project.');
  }
}

async function useNicheIdea(index) {
  const idea = state.nicheIdeas[Number(index)];
  if (!idea) return;
  const ideaEl = $('#cIdea');
  if (ideaEl) ideaEl.value = String(idea.title || '').slice(0, 160);
  const headlineEl = $('#cHeadline');
  if (headlineEl) headlineEl.value = String(idea.hook || '').slice(0, 70);
  saveBrief();
  showView('create');
  try {
    await syncPresetFromIdea({force: false});
  } catch {
    /* ignore */
  }
  await refreshPromptFromInspiration();
  toast(`Idea loaded — ${idea.title}`);
}

function researchNiche(query) {
  const q = String(query || '').trim();
  if (!q) return;
  setResearchSource('video');
  const queryEl = $('#rQuery');
  if (queryEl) queryEl.value = q;
  state.sourceQueries.video = q;
  showView('research');
  if (typeof $('#researchForm').requestSubmit === 'function') {
    $('#researchForm').requestSubmit();
  } else {
    handleResearchSubmit(new Event('submit'));
  }
}

async function loadNiches() {
  try {
    const data = await api('/api/niches');
    state.niches = Array.isArray(data?.niches) ? data.niches : [];
  } catch {
    state.niches = [];
  }
  const saved = restoreActiveNicheId();
  state.activeNicheId = state.niches.some((item) => item.id === saved)
    ? saved
    : state.niches[0]?.id || null;
  saveActiveNicheId();
  renderStarterNiches();
  renderNiches();
  updateActiveNicheUI();
}

/* ------------------------------------------------------------------ */
/* Research                                                            */
/* ------------------------------------------------------------------ */

function setLoading(btn, loading, loadingText) {
  const label = $('.btn-label', btn);
  if (!label) return;
  if (!btn.dataset.idleLabel) btn.dataset.idleLabel = label.textContent;
  btn.disabled = loading;
  label.textContent = loading ? loadingText : btn.dataset.idleLabel;
}

async function loadLatestResearch() {
  try {
    const data = await api('/api/research/latest');
    if (data?.result) {
      state.research = data.result;
      renderResearch(data.result);
    }
  } catch {
    /* ignore */
  }
}

const SOURCE_UI = {
  video: {
    placeholder: 'e.g. chess openings for beginners',
    label: 'Research videos',
    loadingTitle: 'Searching YouTube and scoring viral potential…',
    loadingHint:
      'One search usually takes 2–5 seconds and uses ~102 API quota units. If results are thin it also runs a broader keyword search (~204 units total).',
    emptyMsg: 'Enter a niche or keyword to research videos.',
  },
  book: {
    placeholder: 'e.g. atomic habits, money mindset, investing',
    label: 'Search books',
    loadingTitle: 'Searching Open Library for books…',
    loadingHint: 'Searches books by title, author or topic. No API key needed.',
    emptyMsg: 'Enter a book title, author or topic to search.',
  },
  quote: {
    placeholder: 'e.g. compound interest, saving money, Warren Buffett',
    label: 'Search quotes',
    loadingTitle: 'Searching Wikiquote for quotes & ideas…',
    loadingHint: 'Searches Wikiquote pages for quotes and ideas. No API key needed.',
    emptyMsg: 'Enter a topic, author or phrase to search quotes.',
  },
};

function showResearchPane() {
  const source = state.researchSource;
  $('#researchResults')?.classList.toggle('hidden', !(source === 'video' && state.research));
  $('#bookResults')?.classList.toggle('hidden', !(source === 'book' && state.bookResearch));
  $('#quoteResults')?.classList.toggle('hidden', !(source === 'quote' && state.quoteResearch));
}

async function loadSuggestions() {
  try {
    const data = await api('/api/suggestions');
    if (data && typeof data === 'object') {
      state.suggestions = {
        video: Array.isArray(data.video) ? data.video : [],
        book: Array.isArray(data.book) ? data.book : [],
        quote: Array.isArray(data.quote) ? data.quote : [],
      };
    }
  } catch {
    /* suggestions are optional */
  }
  renderSuggestions();
}

function renderSuggestions() {
  const wrap = $('#suggestionChips');
  if (!wrap) return;
  const source = state.researchSource;
  const pool = state.suggestions[source] || [];
  const perPage = 10;
  const offset = state.suggestionOffsets[source] || 0;
  const shown = [];
  for (let i = 0; i < Math.min(perPage, pool.length); i++) {
    shown.push(pool[(offset + i) % pool.length]);
  }
  wrap.innerHTML = shown
    .map(
      (q) =>
        `<button class="suggestion-chip" type="button" data-suggestion="${esc(q)}">${esc(q)}</button>`,
    )
    .join('');
  const hint = $('#suggestionsHint');
  if (hint) {
    hint.textContent =
      source === 'video'
        ? 'Click a niche to search YouTube videos instantly.'
        : source === 'book'
          ? 'Click a book topic or title to search Open Library instantly.'
          : 'Click a quote topic or author to search Wikiquote instantly.';
  }
}

function shuffleSuggestions() {
  const source = state.researchSource;
  const pool = state.suggestions[source] || [];
  if (pool.length <= 10) {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    state.suggestions[source] = copy;
    state.suggestionOffsets[source] = 0;
  } else {
    const step = 10;
    state.suggestionOffsets[source] = ((state.suggestionOffsets[source] || 0) + step) % pool.length;
  }
  renderSuggestions();
}

function useSuggestion(query) {
  const q = String(query || '').trim();
  if (!q) return;
  const el = $('#rQuery');
  if (!el) return;
  el.value = q;
  state.sourceQueries[state.researchSource] = q;
  $('#researchError')?.classList.add('hidden');
  /* Trigger the normal research submit so one click fills and searches. */
  if (typeof $('#researchForm').requestSubmit === 'function') {
    $('#researchForm').requestSubmit();
  } else {
    handleResearchSubmit(new Event('submit'));
  }
}

function setResearchSource(source) {
  if (!SOURCE_UI[source]) return;
  const previous = state.researchSource;
  const queryEl = $('#rQuery');
  if (queryEl && previous) state.sourceQueries[previous] = queryEl.value;
  state.researchSource = source;
  if (queryEl) {
    queryEl.value = state.sourceQueries[source] || '';
    queryEl.placeholder = SOURCE_UI[source].placeholder;
  }
  document.querySelectorAll('.source-tab').forEach((btn) => {
    const active = btn.dataset.source === source;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  const form = $('#researchForm');
  if (form) form.classList.toggle('no-video', source !== 'video');
  document.querySelectorAll('.video-filter').forEach((el) => {
    el.classList.toggle('hidden', source !== 'video');
  });
  const label = $('#researchBtn .btn-label');
  if (label) label.textContent = SOURCE_UI[source].label;
  $('#researchError')?.classList.add('hidden');
  showResearchPane();
  renderSuggestions();
}

async function handleResearchSubmit(event) {
  event.preventDefault();
  const btn = $('#researchBtn');
  const errorEl = $('#researchError');
  hideAlert(errorEl);
  const source = state.researchSource;
  const query = $('#rQuery').value.trim();
  if (!query) {
    showAlert(errorEl, SOURCE_UI[source].emptyMsg);
    $('#rQuery').focus();
    return;
  }
  state.sourceQueries[source] = query;
  $('#researchLoadingTitle').textContent = SOURCE_UI[source].loadingTitle;
  $('#researchLoadingHint').textContent = SOURCE_UI[source].loadingHint;
  $('#researchLoading').classList.remove('hidden');
  setLoading(
    btn,
    true,
    source === 'video' ? 'Researching…' : source === 'book' ? 'Searching books…' : 'Searching quotes…',
  );
  try {
    if (source === 'video') {
      const payload = {
        query,
        timeframeDays: Number($('#rTimeframe').value),
        regionCode: $('#rRegion').value,
        order: $('#rOrder').value,
        minViews: Number($('#rMinViews').value) || 0,
        shortsOnly: $('#rShorts').checked,
        maxResults: 50,
      };
      const result = await api('/api/research', {method: 'POST', body: payload});
      state.research = result;
      renderResearch(result);
    } else if (source === 'book') {
      const result = await api('/api/research/books', {method: 'POST', body: {query}});
      state.bookResearch = result;
      renderBooks(result);
    } else {
      const result = await api('/api/research/quotes', {method: 'POST', body: {query}});
      state.quoteResearch = result;
      renderQuotes(result);
    }
  } catch (error) {
    showAlert(
      errorEl,
      error.message || 'Research failed. Please try again.',
      source === 'video',
    );
  } finally {
    $('#researchLoading').classList.add('hidden');
    setLoading(btn, false);
  }
}

function renderResearch(result) {
  const root = $('#researchResults');
  root.classList.remove('hidden');

  /* Notice banner */
  const notice = $('#researchNotice');
  notice.className = 'notice';
  if (result.demo) {
    notice.innerHTML = `<span><strong>Sample data.</strong> These realistic example results show how live research works. Add your free YouTube API key to analyze real videos in your niche.</span><button class="btn primary-ghost" type="button" data-open-settings>Add YouTube API key</button>`;
  } else {
    notice.classList.add('live');
    const extra = [];
    if (Array.isArray(result.params?.searchedQueries) && result.params.searchedQueries.length > 1) {
      extra.push(`also searched “${result.params.searchedQueries.slice(1).join('”, “')}”`);
    }
    if (result.filterRelaxed) {
      extra.push('minimum-views filter relaxed — nothing passed');
    }
    notice.innerHTML = `<span><strong>Live YouTube data.</strong> ${result.totals?.analyzed ?? result.videos.length} videos analyzed${extra.length ? ` · ${esc(extra.join(' · '))}` : ''} · updated ${esc(fmtDateTime(result.fetchedAt))}</span>`;
  }
  notice.classList.remove('hidden');

  /* Stat cards */
  const stats = result.stats || {};
  const cards = [
    {
      label: 'Top outlier',
      value: stats.topOutlier ? `${Number(stats.topOutlier).toFixed(1)}×` : '—',
      sub: 'top video vs. its channel’s average',
      tone: 'gold',
    },
    {
      label: 'Median views · top 10',
      value: compact(stats.medianViewsTop10),
      sub: 'typical reach of the top performers',
    },
    {
      label: 'Avg engagement · top 10',
      value: `${Number(stats.avgEngagementTop10 || 0).toFixed(1)}%`,
      sub: 'likes + comments ÷ views',
    },
    {
      label: 'Best length',
      value: stats.bestLength || '—',
      sub: 'highest average viral score',
      tone: 'green',
    },
  ];
  $('#researchStats').innerHTML = cards
    .map(
      (c) => `<div class="stat-card ${esc(c.tone || '')}">
        <div class="stat-label">${esc(c.label)}</div>
        <div class="stat-value">${esc(c.value)}</div>
        <div class="stat-sub">${esc(c.sub)}</div>
      </div>`,
    )
    .join('');

  /* Insights */
  const insights = Array.isArray(result.insights) ? result.insights : [];
  $('#insightList').innerHTML = insights.length
    ? insights.map((line) => `<li>${esc(line)}</li>`).join('')
    : '<li>No strong patterns found yet — try a broader keyword or a longer timeframe.</li>';

  const patterns = Array.isArray(result.titlePatterns) ? result.titlePatterns : [];
  $('#titlePatterns').innerHTML = patterns
    .map(
      (p) =>
        `<span class="chip ${p.count > 0 ? '' : 'zero'}">${esc(p.label)} <strong>${p.count}/${p.total}</strong></span>`,
    )
    .join('');

  const hooks = Array.isArray(result.topHooks) ? result.topHooks : [];
  $('#topHooks').innerHTML = hooks.length
    ? hooks
        .map(
          (h, i) => `<li>
            <span class="hook-rank">${i + 1}</span>
            <div>
              <div class="hook-title">${esc(h.title)}</div>
              <div class="hook-meta">${compact(h.views)} views${h.outlier ? ` · ${Number(h.outlier).toFixed(1)}× outlier` : ''} · score ${Math.round(h.viralScore)}</div>
            </div>
          </li>`,
        )
        .join('')
    : '<li><div></div><div class="hook-title">No hooks to show yet.</div></li>';

  const keywords = Array.isArray(result.keywords) ? result.keywords : [];
  $('#keywordsLine').innerHTML = keywords.length
    ? `Recurring words in winners: <strong>${esc(keywords.slice(0, 9).join(', '))}</strong>`
    : '';

  /* Meta line */
  const params = result.params || {};
  const parts = [`Query: “${params.query || ''}”`];
  if (params.timeframeDays) parts.push(`last ${params.timeframeDays} days`);
  else parts.push('any time');
  if (params.regionCode) parts.push(`region ${params.regionCode}`);
  else parts.push('worldwide');
  if (params.shortsOnly === false) parts.push('all lengths');
  else parts.push('Shorts ≤ 3 min');
  if (params.minViews) parts.push(`min ${compact(params.minViews)}+ views`);
  if (Array.isArray(params.searchedQueries) && params.searchedQueries.length > 1) {
    parts.push(`searched “${params.searchedQueries.join('” + “')}”`);
  }
  parts.push(`${result.videos?.length ?? 0} shown of ${result.totals?.fetched ?? result.totals?.scanned ?? result.videos?.length ?? 0} fetched`);
  $('#researchMeta').textContent = parts.join(' · ');

  renderVideoList();
  showResearchPane();
  renderResearchSelectionBar();
}

function renderBooks(result) {
  const root = $('#bookResults');
  root.classList.remove('hidden');
  const notice = $('#bookNotice');
  notice.className = 'notice live';
  notice.innerHTML = `<span><strong>Open Library.</strong> ${result.results?.length ?? 0} books found · no API key needed · updated ${esc(fmtDateTime(result.fetchedAt))}</span>`;
  notice.classList.remove('hidden');
  $('#bookMeta').textContent = `Query: “${result.query || ''}” · ${result.results?.length ?? 0} books · Open Library`;

  const list = $('#bookList');
  const books = Array.isArray(result.results) ? result.results : [];
  if (books.length === 0) {
    list.innerHTML =
      '<div class="card"><p class="hint">No books found. Try a different title, author or broader topic.</p></div>';
  } else {
    list.innerHTML = books
      .map((book, index) => {
        const item = normalizeBookInspiration(book);
        const selected = isInspirationSelected(item);
        const cover = item.coverUrl
          ? `<img src="${esc(item.coverUrl)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
          : '';
        const subjects = (item.subjects || [])
          .slice(0, 5)
          .map((s) => `<span class="chip">${esc(s)}</span>`)
          .join('');
        return `<article class="video-card book-card">
          <div class="video-rank">#${index + 1}</div>
          <div class="video-thumb book-cover">
            <span class="thumb-fallback">${esc((item.title || 'Book').slice(0, 18))}</span>
            ${cover}
          </div>
          <div class="video-main">
            <div class="video-head">
              <h3 class="video-title">${esc(item.title)}${item.subtitle ? ` <span class="book-subtitle">${esc(item.subtitle)}</span>` : ''}</h3>
            </div>
            <div class="video-channel">${esc(item.author || 'Unknown author')}${item.year ? ` · ${item.year}` : ''}</div>
            ${subjects ? `<div class="book-subjects">${subjects}</div>` : ''}
            <div class="video-actions">
              <span class="pill subtle">Hook potential ${item.hookScore != null ? `${item.hookScore}/100` : '—'}</span>
              <button class="btn ${selected ? 'primary' : 'primary-ghost'}" type="button" data-toggle-inspiration="${esc(inspKey(item))}">${selected ? 'Added ✓' : 'Add to inspiration +'}</button>
              ${item.url ? `<a class="link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Open on Open Library ↗</a>` : ''}
            </div>
          </div>
        </article>`;
      })
      .join('');
  }
  showResearchPane();
  renderResearchSelectionBar();
}

function renderQuotes(result) {
  const root = $('#quoteResults');
  root.classList.remove('hidden');
  const notice = $('#quoteNotice');
  notice.className = 'notice live';
  notice.innerHTML = `<span><strong>Wikiquote.</strong> ${result.results?.length ?? 0} quotes / ideas found · no API key needed · updated ${esc(fmtDateTime(result.fetchedAt))}</span>`;
  notice.classList.remove('hidden');
  $('#quoteMeta').textContent = `Query: “${result.query || ''}” · ${result.results?.length ?? 0} results · Wikiquote`;

  const list = $('#quoteList');
  const quotes = Array.isArray(result.results) ? result.results : [];
  if (quotes.length === 0) {
    list.innerHTML =
      '<div class="card"><p class="hint">No quotes found. Try a broader topic, an author name, or a different phrase.</p></div>';
  } else {
    list.innerHTML = quotes
      .map((quote) => {
        const item = normalizeQuoteInspiration(quote);
        const selected = isInspirationSelected(item);
        const source = [item.title, item.source].filter(Boolean).join(' · ');
        return `<article class="quote-card">
          <div class="quote-mark" aria-hidden="true">“</div>
          <div class="video-main">
            <h3 class="quote-text">${esc(item.text)}</h3>
            <div class="quote-source">${esc(source || 'Wikiquote')}${item.hookScore != null ? ` · Hook potential ${item.hookScore}/100` : ''}</div>
            <div class="video-actions">
              <button class="btn ${selected ? 'primary' : 'primary-ghost'}" type="button" data-toggle-inspiration="${esc(inspKey(item))}">${selected ? 'Added ✓' : 'Add to inspiration +'}</button>
              ${item.url ? `<a class="link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Open on Wikiquote ↗</a>` : ''}
            </div>
          </div>
        </article>`;
      })
      .join('');
  }
  showResearchPane();
  renderResearchSelectionBar();
}

function sortedResearchVideos() {
  const videos = [...(state.research?.videos || [])];
  switch (state.sort) {
    case 'views':
      videos.sort((a, b) => b.views - a.views);
      break;
    case 'outlier':
      videos.sort((a, b) => (b.outlier || 0) - (a.outlier || 0));
      break;
    case 'recent':
      videos.sort((a, b) => a.daysOld - b.daysOld);
      break;
    case 'engagement':
      videos.sort((a, b) => b.engagementRate - a.engagementRate);
      break;
    default:
      videos.sort((a, b) => b.viralScore - a.viralScore);
  }
  return videos;
}

function renderVideoList() {
  const list = $('#videoList');
  const videos = sortedResearchVideos();
  if (videos.length === 0) {
    list.innerHTML =
      '<div class="card"><p class="hint">No videos found. Try a broader keyword, a longer timeframe, or turn off “Shorts only”.</p></div>';
    return;
  }
  list.innerHTML = videos
    .map((v, index) => {
      const subs =
        v.channel?.subscribers != null
          ? `${compact(v.channel.subscribers)} subs`
          : v.channel?.hiddenSubs
            ? 'subs hidden'
            : 'subs n/a';
      const thumb = v.thumbnail
        ? `<div class="video-thumb">
            <span class="thumb-fallback">${esc(v.channel?.title?.slice(0, 18) || 'Video')}</span>
            <img src="${esc(v.thumbnail)}" alt="" loading="lazy" onerror="this.style.display='none'" />
            <span class="duration-badge">${esc(v.durationLabel || '')}</span>
          </div>`
        : `<div class="video-thumb">
            <span class="thumb-fallback">Sample clip</span>
            <span class="duration-badge">${esc(v.durationLabel || '')}</span>
          </div>`;
      const outlierClass = (v.outlier || 0) >= 10 ? 'metric-hot' : '';
      const ytLink = v.url
        ? `<a class="link" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>`
        : '';
      return `<article class="video-card">
        <div class="video-rank">#${index + 1}</div>
        ${thumb}
        <div class="video-main">
          <div class="video-head">
            <h3 class="video-title">${esc(v.title)}</h3>
            <div class="score-badge" title="Viral potential score">
              <strong>${Math.round(v.viralScore)}</strong>
              <small>viral</small>
            </div>
          </div>
          <div class="video-channel">${esc(v.channel?.title || 'Unknown channel')} · ${esc(subs)} · ${esc(v.durationLabel || '')} · ${v.daysOld}d ago</div>
          <div class="video-metrics">
            <span><strong>${compact(v.views)}</strong> views</span>
            <span class="${outlierClass}"><strong>${v.outlier ? `${Number(v.outlier).toFixed(1)}×` : '—'}</strong> channel avg</span>
            <span><strong>${Number(v.engagementRate || 0).toFixed(1)}%</strong> engagement</span>
            <span><strong>${compact(v.likes)}</strong> likes</span>
            <span><strong>${v.hookScore != null ? `${v.hookScore}/100` : '—'}</strong> hook potential</span>
          </div>
          <div class="video-actions">
            ${(() => {
              const item = videoToInspiration(v);
              const selected = isInspirationSelected(item);
              return `<button class="btn ${selected ? 'primary' : 'primary-ghost'}" type="button" data-toggle-inspiration="${esc(inspKey(item))}">${selected ? 'Added ✓' : 'Add to inspiration +'}</button>`;
            })()}
            ${ytLink}
          </div>
        </div>
      </article>`;
    })
    .join('');
}

function guessFormat(title) {
  const t = String(title || '').toLowerCase();
  if (/\b(motivat\w*|never\s+give\s+up|never\s+quit|discipline|consistency|aura|polarexpress|success\w*|atomic\s+habits?|small\s+habits?|tiny\s+habits?|mindset|obsess\w*)\b/.test(t)) {
    return 'system';
  }
  if (/\b(myth|truth|born|really|secret)\b/.test(t)) return 'myth';
  if (/\b(mistake|stop|don't|instead|wrong|avoid)\b|\bnever\b(?!\s+(?:give\s+up|quit))/.test(t)) {
    return 'mistake';
  }
  if (/\b(jars?|method|system|steps?|rule|routine|phrases|ways?|habits?)\b/.test(t)) return 'system';
  return 'contrast';
}

const inspKey = (item) => `${item.type || 'video'}:${item.id}`;

function videoToInspiration(video) {
  return {
    type: 'video',
    id: String(video.id),
    title: video.title || '',
    channel: video.channel?.title || video.channel || '',
    views: video.views ?? null,
    outlier: video.outlier ?? null,
    daysOld: video.daysOld ?? null,
    durationSec: video.durationSec ?? null,
    viralScore: video.viralScore ?? null,
    hookScore: video.hookScore ?? null,
  };
}

function normalizeBookInspiration(book) {
  return {
    type: 'book',
    id: String(book.id ?? book.key ?? book.title),
    title: book.title || 'Untitled book',
    subtitle: book.subtitle || '',
    author: book.author || '',
    year: book.year || null,
    subjects: Array.isArray(book.subjects) ? book.subjects : [],
    coverUrl: book.coverUrl || null,
    url: book.url || '',
    hookScore: book.hookScore ?? null,
  };
}

function normalizeQuoteInspiration(quote) {
  return {
    type: 'quote',
    id: String(quote.id ?? quote.pageid ?? quote.title),
    title: quote.title || '',
    author: quote.author || '',
    text: quote.text || '',
    source: quote.source || 'Wikiquote',
    url: quote.url || '',
    hookScore: quote.hookScore ?? null,
  };
}

function isInspirationSelected(item) {
  const key = inspKey(item);
  return state.inspirations.some((x) => inspKey(x) === key);
}

function primaryInspiration() {
  return state.inspirations[0] || null;
}

function inspirationSourceText(item) {
  if (!item) return '';
  if (item.type === 'quote') return item.title || item.text || '';
  return item.title || '';
}

function inspirationShortText(item) {
  if (item.type === 'quote') {
    return item.text.length > 110 ? `${item.text.slice(0, 110)}…` : item.text;
  }
  return item.title;
}

function inspirationMeta(item) {
  if (item.type === 'book') {
    return [item.author, item.year, ...(item.subjects || []).slice(0, 3)]
      .filter(Boolean)
      .join(' · ');
  }
  if (item.type === 'quote') {
    return [item.title, item.source].filter(Boolean).join(' · ');
  }
  return [
    item.channel || 'YouTube video',
    item.views ? `${compact(item.views)} views` : '',
    item.outlier ? `${Number(item.outlier).toFixed(1)}× outlier` : '',
    item.daysOld != null ? `${item.daysOld}d old` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function inspirationTypeLabel(item) {
  return item.type === 'book' ? 'Book' : item.type === 'quote' ? 'Quote' : 'Video';
}

function inspirationPillHtml(item) {
  return `<div class="inspiration-pill">
    <span class="pill-type">${inspirationTypeLabel(item)}</span>
    <span class="pill-label">“${esc(inspirationShortText(item))}”${item.type !== 'quote' && item.author ? ` — ${esc(item.author)}` : ''}</span>
    <button type="button" data-remove-inspiration="${esc(inspKey(item))}" aria-label="Remove inspiration">×</button>
  </div>`;
}

function findResearchCandidate(key) {
  const videos = (state.research?.videos || []).map(videoToInspiration);
  const books = (state.bookResearch?.results || []).map(normalizeBookInspiration);
  const quotes = (state.quoteResearch?.results || []).map(normalizeQuoteInspiration);
  return [...videos, ...books, ...quotes].find((item) => inspKey(item) === key) || null;
}

function saveInspirations() {
  try {
    localStorage.setItem(LS.inspirations, JSON.stringify(state.inspirations));
  } catch {
    /* ignore */
  }
  renderInspirationChip();
  renderResearchSelectionBar();
}

function rerenderResearchLists() {
  if (state.research) renderVideoList();
  if (state.bookResearch) renderBooks(state.bookResearch);
  if (state.quoteResearch) renderQuotes(state.quoteResearch);
}

function handleInspirationSelectionChange(oldPrimaryKey) {
  const primary = primaryInspiration();
  const newPrimaryKey = primary ? inspKey(primary) : null;
  if (newPrimaryKey && newPrimaryKey !== oldPrimaryKey) {
    regenerateFromPrimaryInspiration({navigate: false, announce: false}).then((outcome) => {
      if (outcome?.result) toast('Idea + video plan refreshed from selected inspiration');
    });
    return;
  }
  if (!state.generated) return;
  refreshPromptFromInspiration().then((result) => {
    if (!result) return;
    toast(
      newPrimaryKey
        ? 'Niche prompt updated from selected sources'
        : 'Inspiration cleared — niche prompt refreshed',
    );
  });
}

function toggleInspiration(item) {
  const oldPrimary = primaryInspiration();
  const oldPrimaryKey = oldPrimary ? inspKey(oldPrimary) : null;
  const key = inspKey(item);
  const idx = state.inspirations.findIndex((x) => inspKey(x) === key);
  if (idx >= 0) state.inspirations.splice(idx, 1);
  else state.inspirations.push(item);
  saveInspirations();
  rerenderResearchLists();
  handleInspirationSelectionChange(oldPrimaryKey);
}

function removeInspirationByKey(key) {
  const oldPrimary = primaryInspiration();
  const oldPrimaryKey = oldPrimary ? inspKey(oldPrimary) : null;
  const idx = state.inspirations.findIndex((x) => inspKey(x) === key);
  if (idx < 0) return;
  state.inspirations.splice(idx, 1);
  saveInspirations();
  rerenderResearchLists();
  handleInspirationSelectionChange(oldPrimaryKey);
}

function clearAllInspirations() {
  if (state.inspirations.length === 0) return;
  const oldPrimary = primaryInspiration();
  const oldPrimaryKey = oldPrimary ? inspKey(oldPrimary) : null;
  state.inspirations = [];
  saveInspirations();
  rerenderResearchLists();
  handleInspirationSelectionChange(oldPrimaryKey);
}

function renderResearchSelectionBar() {
  const bar = $('#inspirationBar');
  if (!bar) return;
  const n = state.inspirations.length;
  bar.classList.toggle('hidden', n === 0);
  if (n === 0) {
    const list = $('#inspirationList');
    if (list) list.innerHTML = '';
    return;
  }
  $('#inspirationCount').textContent = `${n} inspiration source${n === 1 ? '' : 's'} selected`;
  $('#inspirationList').innerHTML = state.inspirations.map(inspirationPillHtml).join('');
  $('#useInspirationsBtn').textContent = `Use ${n} as inspiration →`;
}

async function regenerateFromPrimaryInspiration({navigate = false, announce = true} = {}) {
  const primary = primaryInspiration();
  if (!primary) return null;
  const sourceText = inspirationSourceText(primary) || activeNiche()?.name || 'Video idea';
  $('#cIdea').value = sourceText.slice(0, 160);
  $('#cHeadline').value = '';
  saveBrief();
  renderInspirationChip();
  if (navigate) showView('create');
  const result = await refreshPromptFromInspiration();
  if (result && announce) {
    const n = state.inspirations.length;
    toast(`Video prompt + plan updated · ${n} inspiration source${n === 1 ? '' : 's'}`);
  }
  return {result, preset: null};
}

async function applySelectedInspirations() {
  if (state.inspirations.length === 0) {
    toast('Select at least one video, book or quote in Research first');
    return;
  }
  await regenerateFromPrimaryInspiration({navigate: true, announce: true});
}

function renderInspirationChip() {
  const chip = $('#inspirationChip');
  if (!chip) return;
  const isRanking = $('#cFormat')?.value === 'ranking';
  if (isRanking || state.inspirations.length === 0) {
    chip.classList.add('hidden');
    chip.innerHTML = '';
    return;
  }
  chip.innerHTML = `<div class="inspiration-items">
    ${state.inspirations
      .map(
        (item) => `<div class="inspiration-item">
          <div>
            <strong>${inspirationTypeLabel(item)}: “${esc(inspirationShortText(item))}”${item.type !== 'quote' && item.author ? ` — ${esc(item.author)}` : ''}</strong>
            <span>${esc(inspirationMeta(item))}</span>
          </div>
          <button type="button" data-remove-inspiration="${esc(inspKey(item))}">Remove</button>
        </div>`,
      )
      .join('')}
  </div>`;
  chip.classList.remove('hidden');
}

/* ------------------------------------------------------------------ */
/* Generate                                                            */
/* ------------------------------------------------------------------ */

function populateFormats() {
  /* The Generate form no longer exposes a video-format picker. */
}

function updateFormatHint() {
  /* No format hint in the simplified Generate form. */
}

function currentIdeaInput() {
  const fmt = $('#cFormat')?.value;
  if (fmt === 'ranking') {
    return ($('#rankTitle')?.value.trim() || $('#cIdea')?.value.trim() || 'Ranking video');
  }
  return $('#cIdea')?.value.trim() || '';
}

function suggestIndicatorFromTitle(title) {
  const t = String(title || '').toLowerCase();
  const map = [
    [/gdp per capita|per capita/, 'NY.GDP.PCAP.CD'],
    [/\bpopulation\b/, 'SP.POP.TOTL'],
    [/inflation/, 'FP.CPI.TOTL.ZG'],
    [/savings/, 'NY.GNS.ICTR.ZS'],
    [/debt/, 'GC.DOD.TOTL.GD.ZS'],
    [/remittance/, 'BX.TRF.PWKR.CD.DT'],
    [/foreign direct|fdi/, 'BX.KLT.DINV.CD.WD'],
    [/stock market|market cap/, 'CM.MKT.LCAP.GD.ZS'],
  ];
  const match = map.find(([re]) => re.test(t));
  const select = $('#wbIndicator');
  if (match && select && [...select.options].some((o) => o.value === match[1])) {
    select.value = match[1];
  }
}

function updateRankingUI() {
  const isRanking = $('#cFormat')?.value === 'ranking';
  const panel = $('#rankingPanel');
  if (panel) panel.classList.toggle('hidden', !isRanking);
  const details = $('#detailsBox');
  if (details && isRanking) details.classList.remove('open');
  if (details) details.classList.toggle('hidden', isRanking);
  $('#ideaField')?.classList.toggle('hidden', isRanking);
  $('#headlineField')?.classList.toggle('hidden', isRanking);
  $('#personalBlock')?.classList.toggle('hidden', isRanking);
  if (isRanking) {
    const defaults = state.rankingDefaults || {};
    const titleEl = $('#rankTitle');
    const csvEl = $('#rankCsv');
    const disclaimerEl = $('#rankDisclaimer');
    if (titleEl && !titleEl.value.trim() && defaults.title) titleEl.value = defaults.title;
    if (csvEl && !csvEl.value.trim() && defaults.csv) csvEl.value = defaults.csv;
    if (disclaimerEl && !disclaimerEl.value.trim() && defaults.disclaimer) {
      disclaimerEl.value = defaults.disclaimer;
    }
    const title = titleEl?.value.trim();
    if (title && $('#cIdea')) $('#cIdea').value = title;
    updateFormatHint();
  }
  renderInspirationChip();
}

let rankingRefreshTimer = null;
function scheduleRankingRefresh() {
  saveBrief();
  clearTimeout(rankingRefreshTimer);
  rankingRefreshTimer = setTimeout(() => {
    if (!state.generated) return;
    if ($('#cFormat')?.value !== 'ranking') return;
    refreshPromptFromInspiration();
  }, 900);
}

async function loadRankingTopics() {
  try {
    const data = await api('/api/ranking/topics');
    state.rankingTopics = Array.isArray(data?.topics) ? data.topics : [];
  } catch {
    state.rankingTopics = [];
  }
  renderRankingTopics();
}

function renderRankingTopics() {
  const wrap = $('#rankingTopicChips');
  if (!wrap) return;
  if (!state.rankingTopics.length) {
    wrap.innerHTML =
      '<span class="hint">Topic ideas need the local server — restart the app to load them.</span>';
    return;
  }
  wrap.innerHTML = state.rankingTopics
    .map(
      (topic) =>
        `<button class="suggestion-chip" type="button" data-ranking-topic="${esc(topic.id)}" title="${esc(topic.hint || '')}">${esc(topic.label)}</button>`,
    )
    .join('');
}

function applyRankingFetchResult(data) {
  if (!data) return;
  if (data.title !== undefined && $('#rankTitle')) $('#rankTitle').value = data.title || '';
  if (data.csv !== undefined && $('#rankCsv')) $('#rankCsv').value = data.csv || '';
  if (data.commentary !== undefined && $('#rankCommentary')) {
    $('#rankCommentary').value = data.commentary || '';
  }
  if (data.disclaimer !== undefined && $('#rankDisclaimer')) {
    $('#rankDisclaimer').value = data.disclaimer || '';
  }
  if (data.unit !== undefined && $('#rankUnit')) $('#rankUnit').value = data.unit || '';
  if ($('#cIdea') && $('#rankTitle')) $('#cIdea').value = $('#rankTitle').value.trim();
  saveBrief();
}

function showRankingFetchError(message) {
  const text = message || 'Could not fetch World Bank data. Try again.';
  showAlert($('#wbError'), text);
  showAlert($('#topicFetchError'), text);
}

function clearRankingFetchError() {
  hideAlert($('#wbError'));
  hideAlert($('#topicFetchError'));
}

async function handleRankingTopicClick(topicId, btn) {
  if (!topicId) return;
  clearRankingFetchError();
  const chips = $$('#rankingTopicChips .suggestion-chip');
  chips.forEach((chip) => {
    chip.disabled = true;
  });
  if (btn) btn.textContent = 'Fetching data…';
  try {
    const data = await api('/api/ranking/topic', {method: 'POST', body: {id: topicId}});
    const req = data.request || {};
    if (req.indicator && $('#wbIndicator')) {
      const select = $('#wbIndicator');
      if ([...select.options].some((o) => o.value === req.indicator)) select.value = req.indicator;
    }
    if ($('#wbCustom')) $('#wbCustom').value = '';
    if (req.countries && $('#wbCountries')) $('#wbCountries').value = req.countries;
    if (req.startYear && $('#wbStart')) $('#wbStart').value = String(req.startYear);
    if (req.endYear && $('#wbEnd')) $('#wbEnd').value = String(req.endYear);
    if (req.yearCount && $('#wbYearCount')) $('#wbYearCount').value = String(req.yearCount);
    if (req.countries && $('#wbPreset')) {
      const preset = $('#wbPreset');
      if ([...preset.options].some((o) => o.value === req.countries)) preset.value = req.countries;
    }
    applyRankingFetchResult(data);
    toast(
      `${data.topic?.label || 'Topic'} loaded — ${data.countries?.length || 0} countries · ${data.years?.length || 0} year columns`,
    );
    if (state.generated && $('#cFormat')?.value === 'ranking') {
      await refreshPromptFromInspiration();
    }
  } catch (error) {
    showRankingFetchError(error.message);
  } finally {
    chips.forEach((chip) => {
      chip.disabled = false;
    });
    renderRankingTopics();
  }
}

async function handleCustomTopicSearch() {
  const input = $('#customTopicInput');
  const btn = $('#customTopicBtn');
  const topic = (input?.value || '').trim();
  const matchEl = $('#customTopicMatch');
  clearRankingFetchError();
  if (matchEl) {
    matchEl.classList.add('hidden');
    matchEl.textContent = '';
  }
  if (!topic) {
    showAlert($('#topicFetchError'), 'Type a topic first — e.g. “military spending” or “tourism arrivals”.');
    input?.focus();
    return;
  }
  const originalLabel = btn?.textContent || 'Get data';
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Searching…';
  }
  try {
    const data = await api('/api/ranking/topic-search', {method: 'POST', body: {topic}});
    const req = data.request || {};
    if (req.indicator && $('#wbIndicator')) {
      const select = $('#wbIndicator');
      if ([...select.options].some((o) => o.value === req.indicator)) {
        select.value = req.indicator;
        if ($('#wbCustom')) $('#wbCustom').value = '';
      } else if ($('#wbCustom')) {
        $('#wbCustom').value = req.indicator;
      }
    }
    if (req.countries && $('#wbCountries')) $('#wbCountries').value = req.countries;
    if (req.startYear && $('#wbStart')) $('#wbStart').value = String(req.startYear);
    if (req.endYear && $('#wbEnd')) $('#wbEnd').value = String(req.endYear);
    if (req.yearCount && $('#wbYearCount')) $('#wbYearCount').value = String(req.yearCount);
    if (req.countries && $('#wbPreset')) {
      const preset = $('#wbPreset');
      if ([...preset.options].some((o) => o.value === req.countries)) preset.value = req.countries;
    }
    applyRankingFetchResult(data);
    const matched = data.matchedIndicator;
    if (matchEl) {
      matchEl.textContent = matched
        ? `Matched World Bank indicator: ${matched.label} (${matched.code})`
        : `Matched World Bank data for “${topic}”`;
      matchEl.classList.remove('hidden');
    }
    toast(
      `“${topic}” → ${data.countries?.length || 0} countries · ${data.years?.length || 0} year columns fetched`,
    );
    if (state.generated && $('#cFormat')?.value === 'ranking') {
      await refreshPromptFromInspiration();
    }
  } catch (error) {
    showRankingFetchError(error.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = originalLabel;
    }
  }
}

async function handleWorldBankFetch() {
  const btn = $('#wbFetchBtn');
  clearRankingFetchError();
  const countries = ($('#wbCountries')?.value || '').trim();
  if (!countries) {
    showAlert($('#wbError'), 'Enter at least one World Bank country code (e.g. USA, CHN, JPN).');
    $('#wbCountries')?.focus();
    return;
  }
  const payload = {
    countries,
    indicator: $('#wbIndicator')?.value || 'NY.GDP.MKTP.CD',
    customIndicator: ($('#wbCustom')?.value || '').trim(),
    startYear: Number($('#wbStart')?.value) || 1990,
    endYear: Number($('#wbEnd')?.value) || new Date().getFullYear() - 1,
    yearCount: Number($('#wbYearCount')?.value) || 8,
  };
  setLoading(btn, true, 'Fetching World Bank data…');
  try {
    const data = await api('/api/ranking/worldbank', {method: 'POST', body: payload});
    applyRankingFetchResult(data);
    toast(
      `World Bank data loaded — ${data.countries?.length || 0} countries · ${data.years?.length || 0} year columns`,
    );
    if (state.generated && $('#cFormat')?.value === 'ranking') {
      await refreshPromptFromInspiration();
    }
  } catch (error) {
    showRankingFetchError(error.message);
  } finally {
    setLoading(btn, false);
  }
}

function collectBrief() {
  const brief = {};
  for (const [key, sel] of Object.entries(BRIEF_FIELDS)) {
    const el = $(sel);
    if (!el) continue;
    brief[key] = el.value;
  }
  return brief;
}

function saveBrief() {
  try {
    localStorage.setItem(LS.brief, JSON.stringify(collectBrief()));
  } catch {
    /* ignore */
  }
}

function applyStoredBrief() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(LS.brief) || 'null');
  } catch {
    stored = null;
  }
  const formatSelect = $('#cFormat');
  if (!stored || typeof stored !== 'object') {
    /* Clear browser-restored values so a fresh Generate form opens empty. */
    for (const sel of Object.values(BRIEF_FIELDS)) {
      const el = $(sel);
      if (!el) continue;
      if (el.tagName === 'SELECT') continue;
      el.value = '';
    }
    const durationEl = $('#cDuration');
    if (durationEl) durationEl.value = '60';
    if (formatSelect && state.formats.some((f) => f.id === formatSelect.value) === false) {
      formatSelect.value = state.formats[0]?.id || 'system';
    }
    if (formatSelect && !formatSelect.value) formatSelect.value = state.formats[0]?.id || 'system';
    updateFormatHint();
    return;
  }
  for (const [key, sel] of Object.entries(BRIEF_FIELDS)) {
    const el = $(sel);
    if (!el) continue;
    if (stored[key] !== undefined && stored[key] !== null && stored[key] !== '') {
      el.value = String(stored[key]);
    }
  }
  const durationEl = $('#cDuration');
  if (durationEl && ![...durationEl.options].some((o) => o.value === durationEl.value)) {
    durationEl.value = '60';
  }
  // In case the saved format is missing from the select, fall back.
  if (formatSelect && ![...formatSelect.options].some((o) => o.value === formatSelect.value)) {
    formatSelect.value = state.formats[0]?.id || 'system';
  }
  updateFormatHint();
}

function readDetailFields() {
  const out = {};
  for (const key of DETAIL_KEYS) {
    const el = $(BRIEF_FIELDS[key]);
    if (el) out[key] = String(el.value ?? '');
  }
  return out;
}

function detailsMatch(a, b) {
  return DETAIL_KEYS.every((k) => String(a?.[k] ?? '') === String(b?.[k] ?? ''));
}

function detailsUntouched() {
  const current = readDetailFields();
  if (detailsMatch(current, DEFAULT_DETAILS)) return true;
  return Boolean(state.appliedPreset && detailsMatch(current, state.appliedPreset));
}

function setDetailFields(details) {
  for (const key of DETAIL_KEYS) {
    const el = $(BRIEF_FIELDS[key]);
    if (el && details?.[key] !== undefined && details[key] !== null) {
      el.value = String(details[key]);
    }
  }
}

function rememberPreset(details) {
  state.appliedPreset = {...details};
  try {
    localStorage.setItem(LS.preset, JSON.stringify(state.appliedPreset));
  } catch {
    /* ignore */
  }
}

function loadAppliedPreset() {
  try {
    const saved = JSON.parse(localStorage.getItem(LS.preset) || 'null');
    state.appliedPreset = saved && typeof saved === 'object' ? saved : null;
  } catch {
    state.appliedPreset = null;
  }
}

/** The Generate form is now generic across niches — no money-habit presets. */
async function syncPresetFromIdea() {
  return null;
}

const normTitleKey = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Generic Generate form: no automatic title rewrites. */
async function migrateInspiredIdeaIfNeeded() {
  return false;
}

/** Keep user-entered optional fields exactly as typed. */
function syncDetailsFromBrief() {
  /* no-op: the generic generator handles defaults server-side */
}

/* ------------------------------------------------------------------ */
/* Personal inspiration (books / articles / personal stories)          */
/* ------------------------------------------------------------------ */

function collectPersonalInspiration() {
  const type = $('#pSourceType')?.value || 'book';
  const title = ($('#pSourceTitle')?.value || '').trim();
  const author = ($('#pSourceAuthor')?.value || '').trim();
  const note = ($('#pSourceNote')?.value || '').trim();
  if (!title && !author && !note) return null;
  return {type, title, author, note};
}

function updatePersonalClear() {
  const btn = $('#clearPersonalBtn');
  if (btn) btn.classList.toggle('hidden', !collectPersonalInspiration());
}

function savePersonalInspiration() {
  try {
    localStorage.setItem(LS.personal, JSON.stringify(collectPersonalInspiration() || {}));
  } catch {
    /* ignore */
  }
  updatePersonalClear();
}

function applyStoredPersonalInspiration() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(LS.personal) || 'null');
  } catch {
    stored = null;
  }
  if (stored && typeof stored === 'object') {
    const typeEl = $('#pSourceType');
    if (typeEl && [...typeEl.options].some((o) => o.value === stored.type)) {
      typeEl.value = stored.type;
    }
    if ($('#pSourceTitle') && stored.title) $('#pSourceTitle').value = String(stored.title);
    if ($('#pSourceAuthor') && stored.author) $('#pSourceAuthor').value = String(stored.author);
    if ($('#pSourceNote') && stored.note) $('#pSourceNote').value = String(stored.note);
  }
  updatePersonalClear();
}

let personalRefreshTimer = null;
function schedulePersonalInspirationRefresh() {
  savePersonalInspiration();
  clearTimeout(personalRefreshTimer);
  personalRefreshTimer = setTimeout(() => {
    if (!state.generated) return;
    refreshPromptFromInspiration();
  }, 750);
}

function clearPersonalInspiration() {
  for (const id of ['#pSourceTitle', '#pSourceAuthor', '#pSourceNote']) {
    const el = $(id);
    if (el) el.value = '';
  }
  const typeEl = $('#pSourceType');
  if (typeEl) typeEl.value = 'book';
  savePersonalInspiration();
  if (state.generated) {
    refreshPromptFromInspiration().then((result) => {
      if (result) toast('Personal inspiration removed — niche prompt refreshed');
    });
  }
}

function buildResearchContext() {
  if ($('#cFormat')?.value === 'ranking') return null;
  const personalInspiration = collectPersonalInspiration();
  const inspirations = state.inspirations;
  const niche = nicheSummary();
  if (!state.research && inspirations.length === 0 && !personalInspiration && !niche) return null;
  const firstVideo = inspirations.find((item) => item.type === 'video') || null;
  return {
    inspirations,
    selectedVideo: firstVideo,
    insights: state.research?.insights ?? [],
    titlePatterns: state.research?.titlePatterns ?? [],
    keywords: state.research?.keywords ?? [],
    demo: state.research?.demo ?? null,
    personalInspiration,
    ...(niche ? {niche} : {}),
  };
}

/** Regenerate the plan + niche prompt right away when the inspiration changes. */
async function refreshPromptFromInspiration() {
  const idea = currentIdeaInput();
  if (!idea) return null;
  if ($('#cFormat')?.value === 'ranking' && $('#cIdea') && $('#cIdea').value !== idea) {
    $('#cIdea').value = idea;
  }
  const seq = ++state.promptRefreshSeq;
  const btn = $('#generateBtn');
  const promptEl = $('#promptText');
  const note = $('#promptInspiredNote');
  const output = $('#generateOutput');
  const empty = $('#generateEmpty');
  const previousPrompt = promptEl ? promptEl.textContent : '';
  const sourceCount = state.inspirations.length;
  const primary = primaryInspiration();
  const primaryText = primary ? inspirationShortText(primary) : '';
  if (btn) setLoading(btn, true, 'Updating prompt…');
  if (empty) empty.classList.add('hidden');
  if (output) output.classList.remove('hidden');
  if (note) {
    note.textContent = sourceCount
      ? `Adapting niche prompt from ${sourceCount} source${sourceCount === 1 ? '' : 's'}: “${primaryText}”…`
      : 'Updating prompt…';
    note.classList.remove('hidden');
  }
  if (promptEl) {
    promptEl.textContent = sourceCount
      ? `Updating niche prompt from ${sourceCount} inspiration source${sourceCount === 1 ? '' : 's'}…`
      : 'Removing inspiration sources from this niche prompt…';
  }
  try {
    if ($('#cFormat')?.value !== 'ranking') await syncPresetFromIdea({force: false});
    const brief = collectBrief();
    brief.idea = idea;
    saveBrief();
    const result = await api('/api/generate', {
      method: 'POST',
      body: {brief, researchContext: buildResearchContext()},
    });
    if (seq !== state.promptRefreshSeq) return null;
    state.generated = result;
    syncDetailsFromBrief(result.brief);
    renderGenerated(result);
    updateRenderView();
    return result;
  } catch (error) {
    if (seq === state.promptRefreshSeq) {
      if (promptEl) promptEl.textContent = previousPrompt;
      toast(error.message || 'Could not update the niche prompt');
    }
    return null;
  } finally {
    if (seq === state.promptRefreshSeq && btn) setLoading(btn, false);
  }
}

async function loadLatestGenerated() {
  try {
    const data = await api('/api/generated/latest');
    if (data?.result) {
      state.generated = data.result;
      renderGenerated(data.result);
    }
  } catch {
    /* ignore */
  }
}

async function handleImprovePlan() {
  if (!state.generated) {
    toast('Generate a video plan first');
    return;
  }
  const idea = currentIdeaInput() || state.generated.brief?.idea || '';
  if (!idea) {
    toast('Write a video idea first');
    return;
  }
  const btn = $('#improvePlanBtn');
  const brief = collectBrief();
  brief.idea = idea;
  saveBrief();
  const previousLevel = Number(state.generated?.improveLevel || 0);
  const nextLevel = previousLevel + 1;
  setLoading(btn, true, 'Improving…');
  try {
    const researchContext =
      buildResearchContext() || state.generated.researchContext || null;
    const result = await api('/api/generate', {
      method: 'POST',
      body: {brief, researchContext, improve: true, improveLevel: nextLevel},
    });
    state.generated = result;
    if (result.brief?.headline && $('#cHeadline')) {
      $('#cHeadline').value = result.brief.headline;
    }
    saveBrief();
    renderGenerated(result);
    updateRenderView();
    toast(
      `Video plan revised (pass ${result.improveLevel || nextLevel}) — attention score ${result.attention?.score ?? '—'}/100`,
    );
  } catch (error) {
    toast(error.message || 'Could not improve the plan');
  } finally {
    setLoading(btn, false);
  }
}

async function handleGenerateSubmit(event) {
  event.preventDefault();
  const btn = $('#generateBtn');
  const idea = currentIdeaInput();
  if (!idea) {
    toast('Write a video idea first');
    $('#cIdea').focus();
    return;
  }
  if ($('#cFormat')?.value === 'ranking' && $('#cIdea')) {
    $('#cIdea').value = idea;
  }
  setLoading(btn, true, 'Generating…');
  try {
    if ($('#cFormat')?.value !== 'ranking') await syncPresetFromIdea({force: false});
    const brief = collectBrief();
    brief.idea = idea;
    saveBrief();
    const result = await api('/api/generate', {
      method: 'POST',
      body: {brief, researchContext: buildResearchContext()},
    });
    state.generated = result;
    syncDetailsFromBrief(result.brief);
    renderGenerated(result);
    updateRenderView();
    toast('Video plan ready');
    const output = $('#generateOutput');
    if (window.innerWidth < 1080) {
      output.scrollIntoView({behavior: 'smooth', block: 'start'});
    } else {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  } catch (error) {
    toast(error.message || 'Could not generate the script');
  } finally {
    setLoading(btn, false);
  }
}

function sceneLabel(scene) {
  if (scene.headline) return scene.headline;
  const v = scene.visual || {};
  if (v.type === 'ranking') return `Ranking race — ${v.title || 'bar-chart race'}`;
  if (Array.isArray(v.lines) && v.lines.length) {
    return v.lines.map((l) => l.text).join(' ');
  }
  if (v.type === 'outro') return 'Outro card & follow button';
  if (v.type === 'jar') return `${v.label || 'Jar'} — ${v.amountText || ''}`;
  if (v.type === 'jars') return v.header || 'Jars';
  if (v.type === 'receipt') return v.title || 'Receipt';
  if (v.type === 'checklist') return v.header || 'Checklist';
  if (v.type === 'choice') return 'Quick quiz';
  return `${v.type || 'Visual'} scene`;
}

function renderCheckBlock(check) {
  if (!check || !Array.isArray(check.metrics)) return '';
  const gradeClass =
    check.score >= 80 ? 'grade-strong' : check.score >= 65 ? 'grade-ok' : 'grade-weak';
  const metrics = check.metrics
    .map(
      (m) => `<div class="check-metric">
        <div class="check-metric-top"><span>${esc(m.label)}</span><strong>${Math.round(Number(m.score) || 0)}/100</strong></div>
        <div class="check-bar"><i class="${esc(m.status || '')}" style="width:${Math.max(0, Math.min(100, Number(m.score) || 0))}%"></i></div>
        <p class="check-detail">${esc(m.detail || '')}</p>
        ${m.fix ? `<p class="check-fix">Fix: ${esc(m.fix)}</p>` : ''}
      </div>`,
    )
    .join('');
  return `<div class="check-top">
      <div class="check-score ${gradeClass}"><strong>${check.score}</strong><span>/100</span><span>${esc(check.grade || '')}</span></div>
      <span class="check-total-label">Built-in viral potential score</span>
    </div>
    <p class="check-summary">${esc(check.summary || '')}</p>
    <div class="check-metrics">${metrics}</div>`;
}

function renderAttentionCard(attention) {
  const card = $('#attentionCard');
  const body = $('#attentionBody');
  if (!card || !body) return;
  if (!attention || typeof attention !== 'object') {
    card.classList.add('hidden');
    body.innerHTML = '';
    return;
  }
  body.innerHTML = renderCheckBlock(attention);
  card.classList.remove('hidden');
}

function resetGeneratedOutput() {
  state.generated = null;
  $('#generateOutput')?.classList.add('hidden');
  $('#generateEmpty')?.classList.remove('hidden');
  const aiPlanReview = $('#aiPlanReview');
  if (aiPlanReview) {
    aiPlanReview.classList.add('hidden');
    aiPlanReview.innerHTML = '';
  }
  renderInspirationChip();
  updateRenderView();
}

function renderGenerated(result) {
  if (!result) return;
  $('#generateEmpty').classList.add('hidden');
  const output = $('#generateOutput');
  output.classList.remove('hidden');

  $('#promptText').textContent = result.prompt || '';
  $('#descText').textContent = result.description || '';
  const inspiredNote = $('#promptInspiredNote');
  if (inspiredNote) {
    const rankingVisual =
      result.episode?.scenes?.[0]?.visual?.type === 'ranking'
        ? result.episode.scenes[0].visual
        : null;
    if (rankingVisual) {
      const entities = Array.isArray(rankingVisual.entities) ? rankingVisual.entities : [];
      const years = [
        ...new Set(entities.flatMap((e) => (e.values || []).map((v) => v.year))),
      ].sort((a, b) => a - b);
      const firstYear = years[0];
      const lastYear = years[years.length - 1];
      const spanYears = years.length ? lastYear - firstYear + 1 : 0;
      const yearText = !years.length
        ? 'no years'
        : years.length === spanYears
          ? `${years.length} year${years.length === 1 ? '' : 's'} (${firstYear}–${lastYear})`
          : `${spanYears}-year span (${firstYear}–${lastYear}) · ${years.length} data points`;
      inspiredNote.textContent = `Ranking race built from your data — ${entities.length} entities · ${yearText} · background beat, no voiceover`;
    } else {
    const ctxInsp = Array.isArray(result.researchContext?.inspirations)
      ? result.researchContext.inspirations
      : [];
    const videos = ctxInsp.filter((i) => (i.type || 'video') === 'video' && i.title);
    const books = ctxInsp.filter((i) => i.type === 'book' && (i.title || i.author));
    const quotes = ctxInsp.filter((i) => i.type === 'quote' && (i.text || i.title));
    const legacyVideo = result.researchContext?.selectedVideo || result.researchContext?.video;
    if (legacyVideo?.title && !videos.some((v) => cleanTitle(v.title) === cleanTitle(legacyVideo.title))) {
      videos.push(legacyVideo);
    }
    const parts = [];
    if (videos.length) {
      parts.push(
        videos.length === 1
          ? `inspired video “${videos[0].title}”`
          : `${videos.length} inspired videos (incl. “${videos[0].title}”)`,
      );
    }
    if (books.length) {
      parts.push(
        books.length === 1
          ? `book “${books[0].title}”${books[0].author ? ` by ${books[0].author}` : ''}`
          : `${books.length} books`,
      );
    }
    if (quotes.length) {
      parts.push(
        quotes.length === 1
          ? `quote from ${quotes[0].title || quotes[0].source || 'Wikiquote'}`
          : `${quotes.length} quotes`,
      );
    }
    const personal = result.researchContext?.personalInspiration;
    const personalName = personal?.title || personal?.author || personal?.note || '';
    const personalLabel = personalName
      ? `${personalName}${personal.author && personal.author !== personalName ? ` by ${personal.author}` : ''}`
      : '';
    const labels = [];
    if (parts.length) labels.push(parts.join(' + '));
    if (personalLabel) labels.push(`personal source “${personalLabel}”`);
    if (labels.length) {
      inspiredNote.textContent = `Auto-adapted from ${labels.join(' + ')}`;
    } else {
      inspiredNote.textContent = activeNiche()
        ? `Built from the “${activeNiche().name}” niche — add inspiration sources in Research if you want more direction.`
        : 'Create a niche in Step 1 or add inspiration sources in Research to adapt this prompt.';
    }
    }
    inspiredNote.classList.remove('hidden');
  }
  renderAttentionCard(result.attention || null);
  const aiPlanReview = $('#aiPlanReview');
  if (aiPlanReview) {
    aiPlanReview.classList.add('hidden');
    aiPlanReview.innerHTML = '';
  }

  $('#titleList').innerHTML = (result.titles || [])
    .map(
      (t) =>
        `<li data-copy-title="${esc(t)}" title="Click to copy"><span>${esc(t)}</span><span class="copy-hint">Copy</span></li>`,
    )
    .join('');
  $('#hookList').innerHTML = (result.hooks || [])
    .map((h) => `<li>${esc(h)}</li>`)
    .join('');
  $('#tagsWrap').innerHTML = (result.tags || [])
    .map((t) => `<span class="chip">${esc(t)}</span>`)
    .join('');
  renderUploadKit();

  const meta = result.meta || {};
  const sceneCount = result.episode?.scenes?.length ?? meta.sceneCount ?? 0;
  const topicSuffix =
    meta.topicLabel && meta.topic && meta.topic !== 'general' ? ` · ${meta.topicLabel}` : '';
  const sceneWord = `${sceneCount} scene${sceneCount === 1 ? '' : 's'}`;
  const durationLabel =
    meta.format === 'ranking'
      ? `${meta.estimatedSeconds ?? '—'}s · background beat (no voiceover)`
      : `~${meta.estimatedSeconds ?? '—'}s voiced`;
  const revisionLevel = Number(result.improveLevel || 0);
  $('#planMeta').textContent = `${sceneWord} · ${durationLabel}${topicSuffix}${revisionLevel ? ` · revised ${revisionLevel}×` : ''}`;


  const scenes = result.episode?.scenes || [];
  $('#sceneList').innerHTML = scenes
    .map((scene, index) => {
      const captions = (scene.captions || [])
        .map((c) => (typeof c === 'string' ? c : c?.text || ''))
        .filter(Boolean)
        .join(' ');
      return `<li class="scene-item">
        <span class="scene-num">${String(index + 1).padStart(2, '0')}</span>
        <div>
          <div class="scene-top">
            <span class="scene-headline">${esc(sceneLabel(scene))}</span>
            <span class="type-tag">${esc(scene.visual?.type || 'scene')}</span>
          </div>
          <p class="scene-text"><span class="label">Narration</span>${esc(captions || '—')}</p>
        </div>
      </li>`;
    })
    .join('');

  renderInspirationChip();
  updateRenderView();
}

/** Title / description / tags / thumbnail for the upload kit in Render. */
function renderUploadKit(job = null) {
  const gen = state.generated;
  const title = gen?.episode?.meta?.title || job?.title || 'Untitled video';
  const description = gen?.description || job?.description || '';
  const tags = Array.isArray(gen?.tags) && gen.tags.length ? gen.tags : Array.isArray(job?.tags) ? job.tags : [];
  const titleEl = $('#uploadTitle');
  if (!titleEl) return;
  titleEl.textContent = title;
  $('#uploadDesc').textContent = description || 'Generate a plan to get a description.';
  $('#uploadTags').textContent = tags.length ? tags.join(', ') : '—';

  const thumbUrl = job?.thumbnailUrl || state.lastRenderThumbUrl || null;
  const img = $('#resultThumb');
  const fallback = $('#resultThumbFallback');
  const dl = $('#downloadThumbLink');
  if (thumbUrl) {
    img.src = thumbUrl;
    img.classList.remove('hidden');
    fallback.classList.add('hidden');
    dl.href = thumbUrl;
    const thumbName = job?.thumbnailFileName || `${(job?.fileName || 'boring-cents.mp4').replace(/\.mp4$/i, '')}.jpg`;
    dl.setAttribute('download', thumbName);
    dl.classList.remove('hidden');
  } else {
    img.removeAttribute('src');
    img.classList.add('hidden');
    fallback.classList.remove('hidden');
    dl.classList.add('hidden');
  }
}

/** Title / description / tags / thumbnail for the upload kit in Render. */
function renderVideoCheck(check) {
  const card = $('#videoCheckCard');
  const body = $('#videoCheckBody');
  if (!card || !body) return;
  if (!check || typeof check !== 'object') {
    card.classList.add('hidden');
    body.innerHTML = '';
    return;
  }
  body.innerHTML = renderCheckBlock(check);
  card.classList.remove('hidden');
  const aiReview = $('#aiVideoReview');
  if (aiReview) {
    aiReview.classList.add('hidden');
    aiReview.innerHTML = '';
  }
}

/* ------------------------------------------------------------------ */
/* Optional AI review (OpenAI / Gemini / OpenRouter)                   */
/* ------------------------------------------------------------------ */

function gatherInspirationReviewContext() {
  const typeLabels = {video: 'video', book: 'book', quote: 'quote'};
  return {
    sources: state.inspirations.map((item) => ({
      type: typeLabels[item.type] || item.type,
      title: item.title || '',
      author: item.author || '',
      text: item.text || '',
      channel: item.channel || '',
      views: item.views ?? null,
      outlier: item.outlier ?? null,
      year: item.year ?? null,
      subjects: Array.isArray(item.subjects) ? item.subjects.slice(0, 8) : [],
      hookScore: item.hookScore ?? null,
    })),
    personalInspiration: collectPersonalInspiration(),
  };
}

function gatherPlanReviewContext() {
  const g = state.generated;
  if (!g) return null;
  return {
    idea: g.brief?.idea || '',
    format: g.meta?.formatLabel || '',
    topic: g.meta?.topicLabel || '',
    titles: (g.titles || []).slice(0, 8),
    hooks: (g.hooks || []).slice(0, 8),
    description: g.description || '',
    tags: (g.tags || []).slice(0, 20),
    attention: g.attention
      ? {
          score: g.attention.score,
          summary: g.attention.summary,
          metrics: (g.attention.metrics || []).map((m) => ({
            label: m.label,
            score: m.score,
            detail: m.detail,
          })),
        }
      : null,
    scenes: (g.episode?.scenes || []).map((scene, index) => ({
      n: index + 1,
      headline: scene.headline || '',
      visual: scene.visual?.type || '',
      narration: (scene.captions || [])
        .map((c) => (typeof c === 'string' ? c : c?.text || ''))
        .join(' '),
    })),
  };
}

function gatherVideoReviewContext() {
  const g = state.generated;
  const job = state.lastVideoCheckJob;
  return {
    title: job?.title || g?.episode?.meta?.title || '',
    description: g?.description || '',
    tags: (g?.tags || []).slice(0, 20),
    durationSec: job?.durationSec ?? null,
    fileName: job?.fileName || null,
    videoCheck: job?.videoCheck || null,
    scenes: (g?.episode?.scenes || []).map((scene, index) => ({
      n: index + 1,
      headline: scene.headline || '',
      visual: scene.visual?.type || '',
      narration: (scene.captions || [])
        .map((c) => (typeof c === 'string' ? c : c?.text || ''))
        .join(' '),
    })),
  };
}

function renderAiReview(el, review, provider) {
  if (!el) return;
  const list = (items, cls) =>
    Array.isArray(items) && items.length
      ? `<ul class="ai-list ${cls}">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
      : '';
  const strengths = list(review?.strengths, 'good');
  const risks = list(review?.risks, 'bad');
  const fixes = list(review?.fixes, 'fix');
  const titleIdeas = Array.isArray(review?.titleIdeas) && review.titleIdeas.length
    ? `<div><span class="mini-label">Title ideas</span><div class="chips">${review.titleIdeas.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div></div>`
    : '';
  el.innerHTML = `<div class="ai-review-head">
      <strong>AI review${provider ? ` · ${esc(provider)}` : ''}</strong>
      ${review?.score != null ? `<span class="pill">${review.score}/100</span>` : ''}
    </div>
    ${review?.verdict ? `<p class="ai-verdict">${esc(review.verdict)}</p>` : ''}
    ${strengths || risks ? `<div class="ai-coach-grid">${strengths ? `<div><span class="mini-label">What works</span>${strengths}</div>` : ''}${risks ? `<div><span class="mini-label">Risks</span>${risks}</div>` : ''}</div>` : ''}
    ${fixes ? `<div><span class="mini-label">Suggested fixes</span>${fixes}</div>` : ''}
    ${titleIdeas}`;
  el.classList.remove('hidden');
}

async function requestAiReview(stage, context, resultEl, btn) {
  if (!resultEl) return;
  if (!state.status?.aiConfigured) {
    resultEl.innerHTML = `<p class="hint">Add an AI review key in Setup to use AI checks. The built-in scorecards above work without it. <button class="link" type="button" data-open-settings>Add AI key</button></p>`;
    resultEl.classList.remove('hidden');
    return;
  }
  const originalLabel = btn?.textContent || '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Reviewing…';
  }
  resultEl.innerHTML = '<p class="hint">Asking AI to review this…</p>';
  resultEl.classList.remove('hidden');
  try {
    const data = await api('/api/ai/review', {
      method: 'POST',
      body: {stage, context},
    });
    renderAiReview(resultEl, data.review, data.provider);
  } catch (error) {
    if (error.code === 'no-ai-key' && state.status) state.status.aiConfigured = false;
    resultEl.innerHTML = `<div class="alert error">${esc(error.message || 'AI review failed.')} <button class="link" type="button" data-open-settings>Setup</button></div>`;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = originalLabel;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */

function restorePrefs() {
  try {
    const voice = localStorage.getItem(LS.voice);
    const speed = localStorage.getItem(LS.speed);
    const voiceEl = $('#voiceSelect');
    const speedEl = $('#speedSelect');
    if (voice && [...voiceEl.options].some((o) => o.value === voice)) voiceEl.value = voice;
    if (speed && [...speedEl.options].some((o) => o.value === speed)) speedEl.value = speed;
  } catch {
    /* ignore */
  }
}

function savePrefs() {
  try {
    localStorage.setItem(LS.voice, $('#voiceSelect').value);
    localStorage.setItem(LS.speed, $('#speedSelect').value);
  } catch {
    /* ignore */
  }
}

function updateRenderWarnings() {
  const warn = $('#renderWarn');
  if (!warn) return;
  const st = state.status;
  if (!st) {
    warn.classList.add('hidden');
    return;
  }
  if (!st.modelReady) {
    warn.innerHTML =
      'Neural voice (Kokoro) is not set up yet. Run <code>npm run setup:tts</code> once in the project folder, then reload.';
    warn.classList.remove('hidden');
  } else if (!st.rendererReady) {
    warn.innerHTML = 'Remotion is not installed. Run <code>npm install</code> in the project folder.';
    warn.classList.remove('hidden');
  } else {
    warn.classList.add('hidden');
    warn.innerHTML = '';
  }
}

function updateRenderView() {
  const ready = $('#renderReady');
  const empty = $('#renderEmpty');
  const generated = state.generated;
  if (!generated?.episode) {
    ready.classList.add('hidden');
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  ready.classList.remove('hidden');
  const ep = generated.episode;
  const meta = generated.meta || {};
  const title = ep.meta?.title || 'Untitled video';
  $('#renderPlanTitle').textContent = title;
  const count = ep.scenes?.length ?? 0;
  const estimate = meta.estimatedSeconds ?? Math.round(count * 3.5);
  const noVoice = ep.settings?.voiceoverEngine === 'none';
  $('#renderPlanMeta').textContent = `${count} scene${count === 1 ? '' : 's'} · ${estimate}s${noVoice ? ' · background beat (no voiceover)' : ' voiced'}`;
  const voiceControls = $('#voiceControls');
  if (voiceControls) voiceControls.classList.toggle('hidden', noVoice);
  const outputHint = $('#renderOutputHint');
  if (outputHint) {
    outputHint.textContent = noVoice
      ? 'Output: 1080×1920, 30 fps, H.264 + AAC. This template uses the built-in viral-style background beat instead of voiceover.'
      : 'Output: 1080×1920, 30 fps, H.264 + AAC. Uses the built-in Boring Cents template with your watermark and Subscribe outro.';
  }
  updateRenderWarnings();
}

function updateJobUI(job) {
  $('#jobPanel').classList.remove('hidden');
  $('#jobStep').textContent = job.step || 'Working…';
  $('#jobPct').textContent = `${job.progress ?? 0}%`;
  $('#jobBar').style.width = `${Math.max(0, Math.min(100, job.progress || 0))}%`;
  const logEl = $('#jobLog');
  const text = (job.logs || []).join('\n');
  const atBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 40;
  logEl.textContent = text;
  if (atBottom) logEl.scrollTop = logEl.scrollHeight;

  const errorEl = $('#jobError');
  if (job.status === 'error' && job.error) {
    errorEl.innerHTML = `${esc(job.error)}${state.status?.hasApiKey ? '' : ''}`;
    errorEl.classList.remove('hidden');
  } else {
    errorEl.classList.add('hidden');
    errorEl.innerHTML = '';
  }

  const btn = $('#renderBtn');
  if (job.status === 'narrating' || job.status === 'rendering' || job.status === 'queued') {
    btn.disabled = true;
    btn.querySelector('.btn-label').textContent =
      job.status === 'narrating' ? 'Writing voiceover…' : `Rendering… ${job.progress ?? 0}%`;
  } else {
    btn.disabled = false;
    btn.querySelector('.btn-label').textContent = 'Render video';
  }
}

function stopPolling() {
  if (state.pollTimer) {
    clearTimeout(state.pollTimer);
    state.pollTimer = null;
  }
}

async function pollJob(jobId) {
  stopPolling();
  if (state.activeJobId !== jobId) return;
  try {
    const job = await api(`/api/render/${jobId}`);
    if (state.activeJobId !== jobId) return;
    updateJobUI(job);
    if (job.status === 'done') {
      onJobDone(job);
      return;
    }
    if (job.status === 'error') {
      onJobError(job);
      return;
    }
  } catch (error) {
    // Keep polling through transient errors; the job is local.
    const logEl = $('#jobLog');
    if (logEl && !logEl.textContent.includes('Connection hiccup')) {
      logEl.textContent += `\nConnection hiccup: ${error.message}`;
    }
  }
  state.pollTimer = setTimeout(() => pollJob(jobId), 850);
}

function onJobDone(job) {
  stopPolling();
  state.activeJobId = null;
  $('#jobPanel').classList.add('hidden');
  const resultPanel = $('#resultPanel');
  resultPanel.classList.remove('hidden');
  const video = $('#resultVideo');
  video.src = job.videoUrl;
  video.load();
  const dl = $('#downloadLink');
  dl.href = job.videoUrl;
  dl.setAttribute('download', job.fileName || 'boring-cents.mp4');
  const bits = [job.fileName || 'video.mp4'];
  if (job.sizeLabel) bits.push(job.sizeLabel);
  if (job.durationSec) bits.push(`${job.durationSec}s`);
  bits.push('1080×1920 · 30 fps · H.264 + AAC');
  $('#resultMeta').textContent = bits.join(' · ');
  state.lastRenderThumbUrl = job.thumbnailUrl || null;
  renderUploadKit(job);
  state.lastVideoCheckJob = job;
  renderVideoCheck(job.videoCheck || null);
  const btn = $('#renderBtn');
  btn.disabled = false;
  btn.querySelector('.btn-label').textContent = 'Render video';
  loadRenders();
  toast('Render complete — your video is ready');
  setTimeout(() => resultPanel.scrollIntoView({behavior: 'smooth', block: 'nearest'}), 80);
}

function onJobError(job) {
  stopPolling();
  state.activeJobId = null;
  const btn = $('#renderBtn');
  if (btn) {
    btn.disabled = false;
    btn.querySelector('.btn-label').textContent = 'Render video';
  }
  toast('Render failed — see the error log');
}

async function handleRenderClick() {
  if (state.activeJobId) return;
  const episode = state.generated?.episode;
  if (!episode) {
    toast('Generate a video plan first');
    showView('create');
    return;
  }
  const btn = $('#renderBtn');
  hideAlert($('#jobError'));
  $('#resultPanel').classList.add('hidden');
  $('#videoCheckCard')?.classList.add('hidden');
  $('#jobPanel').classList.remove('hidden');
  updateJobUI({status: 'queued', step: 'Starting render…', progress: 0, logs: []});
  btn.disabled = true;
  btn.querySelector('.btn-label').textContent = 'Starting…';
  try {
    const res = await api('/api/render', {
      method: 'POST',
      body: {
        episode,
        voice: $('#voiceSelect').value,
        speed: Number($('#speedSelect').value),
        description: state.generated?.description || '',
        tags: Array.isArray(state.generated?.tags) ? state.generated.tags : [],
      },
    });
    state.activeJobId = res.jobId;
    updateJobUI(res.job);
    pollJob(res.jobId);
  } catch (error) {
    btn.disabled = false;
    btn.querySelector('.btn-label').textContent = 'Render video';
    const errEl = $('#jobError');
    errEl.textContent = error.message || 'Could not start the render.';
    errEl.classList.remove('hidden');
    if (error.data?.activeRenderId) {
      state.activeJobId = error.data.activeRenderId;
      pollJob(state.activeJobId);
    }
  }
}

function renderRenders() {
  const list = $('#recentRenders');
  const renders = Array.isArray(state.renders) ? state.renders : [];
  if (renders.length === 0) {
    list.innerHTML =
      '<div class="recent-empty">No renders yet. Your finished MP4s will appear here and in <code>out/renders/</code>.</div>';
    return;
  }
  list.innerHTML = renders
    .map((r) => {
      const meta = [
        fmtDate(r.createdAt),
        r.sizeLabel,
        r.durationSec ? `${r.durationSec}s` : null,
        r.videoCheck ? `Viral check ${r.videoCheck.score}/100` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const href = esc(r.videoUrl);
      const thumb = r.thumbnailUrl
        ? `<img class="recent-thumb" src="${esc(r.thumbnailUrl)}" alt="" loading="lazy" />`
        : '';
      const thumbLink = r.thumbnailUrl
        ? `<a class="link" href="${esc(r.thumbnailUrl)}" download="${esc(r.thumbnailFileName || '')}">Download thumbnail</a>`
        : '';
      const hasDesc = Boolean(r.description);
      const descBlock = hasDesc
        ? `<div class="recent-desc-wrap">
            <div class="recent-desc-head">
              <span class="mini-label">Description</span>
              <button class="btn ghost small" type="button" data-copy-render-desc="${esc(r.fileName)}">Copy description</button>
            </div>
            <pre class="small-pre recent-desc">${esc(r.description)}</pre>
            ${
              Array.isArray(r.tags) && r.tags.length
                ? `<div class="recent-desc-head">
                    <span class="mini-label">Tags</span>
                    <button class="btn ghost small" type="button" data-copy-render-tags="${esc(r.fileName)}">Copy tags</button>
                  </div>
                  <div class="recent-tags">${esc(r.tags.join(', '))}</div>`
                : ''
            }
          </div>`
        : `<p class="recent-no-desc hint">No description saved for this older render — generate a plan and render again to attach one.</p>`;
      return `<div class="recent-item">
        <div class="recent-main">
          ${thumb}
          <div class="recent-body">
            <strong>${esc(r.title || r.fileName)}</strong>
            <div class="recent-meta">${esc(meta)}</div>
            <div class="recent-links">
              <a class="link" href="${href}" download="${esc(r.fileName)}">Download MP4</a>
              ${thumbLink}
              <a class="link" href="${href}" target="_blank" rel="noopener noreferrer">Open in new tab ↗</a>
            </div>
            ${descBlock}
          </div>
        </div>
      </div>`;
    })
    .join('');
}

async function loadRenders() {
  try {
    const data = await api('/api/renders');
    state.renders = data.renders || [];
    renderRenders();
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* Events + init                                                       */
/* ------------------------------------------------------------------ */

function bindEvents() {
  /* Nav */
  document.addEventListener('click', (event) => {
    const settingsTrigger = event.target.closest('[data-open-settings]');
    if (settingsTrigger) {
      openSettings();
      return;
    }
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      showView(nav.dataset.nav);
      return;
    }
    const viewBtn = event.target.closest('[data-view]');
    if (viewBtn) showView(viewBtn.dataset.view);
  });

  /* Projects (niche workspace) */
  $('#projectSelect')?.addEventListener('change', (event) => {
    if (event.target.value) {
      pickNiche(event.target.value);
    } else {
      startNewProject();
    }
  });
  $('#newProjectBtn')?.addEventListener('click', startNewProject);
  $('#nicheForm').addEventListener('submit', handleNicheSubmit);
  $('#nName')?.addEventListener('input', () => {
    /* Hide old niche idea cards while the creator is typing a different niche. */
    hideNicheIdeas();
  });
  $('#starterNiches').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-starter-niche]');
    if (!btn) return;
    const item = STARTER_NICHES[Number(btn.dataset.starterNiche)];
    if (!item) return;
    $('#nName').value = item.name;
    $('#nAudience').value = item.audience;
    $('#nAngle').value = item.angle;
    if (typeof $('#nicheForm').requestSubmit === 'function') {
      $('#nicheForm').requestSubmit();
    } else {
      handleNicheSubmit(new Event('submit'));
    }
  });
  $('#nicheList').addEventListener('click', (event) => {
    const deleteBtn = event.target.closest('[data-delete-niche]');
    if (deleteBtn) {
      deleteNiche(deleteBtn.dataset.deleteNiche);
      return;
    }
    const pickBtn = event.target.closest('[data-pick-niche]');
    if (pickBtn) pickNiche(pickBtn.dataset.pickNiche);
  });
  $('#nicheIdeas').addEventListener('click', (event) => {
    const useBtn = event.target.closest('[data-use-idea]');
    if (useBtn) {
      useNicheIdea(useBtn.dataset.useIdea);
      return;
    }
    const researchBtn = event.target.closest('[data-research-idea]');
    if (researchBtn) {
      const idea = state.nicheIdeas[Number(researchBtn.dataset.researchIdea)];
      if (idea) researchNiche(idea.researchQuery || activeNiche()?.name || '');
    }
  });
  $('#refreshIdeasBtn')?.addEventListener('click', () => {
    const niche = activeNiche();
    if (niche) loadNicheIdeas(niche, {refresh: state.nicheIdeasRefresh + 1});
  });
  $('#aiIdeasBtn')?.addEventListener('click', () => {
    const niche = activeNiche();
    if (!niche) return;
    if (!state.status?.aiConfigured) {
      toast('Add an AI key in Setup to generate AI ideas');
      return;
    }
    loadNicheIdeas(niche, {refresh: state.nicheIdeasRefresh + 1, useAi: true});
  });
  $('#nicheResearchBtn')?.addEventListener('click', () => {
    const niche = activeNiche();
    if (niche) researchNiche(niche.name);
  });

  /* Research */
  $('#researchForm').addEventListener('submit', handleResearchSubmit);
  document.querySelectorAll('.source-tab').forEach((btn) => {
    btn.addEventListener('click', () => setResearchSource(btn.dataset.source));
  });
  $('#videoSort').addEventListener('change', (event) => {
    state.sort = event.target.value;
    renderVideoList();
  });
  for (const sel of ['#videoList', '#bookList', '#quoteList']) {
    $(sel)?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-toggle-inspiration]');
      if (!btn) return;
      const item = findResearchCandidate(btn.dataset.toggleInspiration);
      if (item) toggleInspiration(item);
    });
  }
  $('#inspirationList').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-remove-inspiration]');
    if (btn) removeInspirationByKey(btn.dataset.removeInspiration);
  });
  $('#clearInspirationsBtn').addEventListener('click', clearAllInspirations);
  $('#useInspirationsBtn').addEventListener('click', applySelectedInspirations);
  $('#suggestionChips').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-suggestion]');
    if (btn) useSuggestion(btn.dataset.suggestion);
  });
  $('#shuffleSuggestionsBtn').addEventListener('click', shuffleSuggestions);
  $('#aiInspirationBtn')?.addEventListener('click', () => {
    if (state.inspirations.length === 0 && !collectPersonalInspiration()) {
      toast('Select at least one inspiration source first');
      return;
    }
    requestAiReview(
      'inspiration',
      gatherInspirationReviewContext(),
      $('#aiInspirationReview'),
      $('#aiInspirationBtn'),
    );
  });
  $('#aiPlanBtn')?.addEventListener('click', () => {
    if (!state.generated) {
      toast('Generate a video plan first');
      return;
    }
    requestAiReview('plan', gatherPlanReviewContext(), $('#aiPlanReview'), $('#aiPlanBtn'));
  });
  $('#improvePlanBtn')?.addEventListener('click', handleImprovePlan);
  $('#aiVideoBtn')?.addEventListener('click', () => {
    if (!state.lastVideoCheckJob) {
      toast('Render a video first');
      return;
    }
    requestAiReview('video', gatherVideoReviewContext(), $('#aiVideoReview'), $('#aiVideoBtn'));
  });

  /* Generate */
  $('#wbFetchBtn')?.addEventListener('click', handleWorldBankFetch);
  $('#rankingTopicChips')?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-ranking-topic]');
    if (!btn || btn.disabled) return;
    handleRankingTopicClick(btn.dataset.rankingTopic, btn);
  });
  $('#customTopicBtn')?.addEventListener('click', handleCustomTopicSearch);
  $('#customTopicInput')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleCustomTopicSearch();
    }
  });
  $('#wbPreset')?.addEventListener('change', (event) => {
    const input = $('#wbCountries');
    if (input) input.value = event.target.value;
    $('#wbError')?.classList.add('hidden');
  });
  for (const sel of [
    '#rankTitle',
    '#rankCsv',
    '#rankCommentary',
    '#rankDisclaimer',
    '#rankUnit',
    '#rankMaxBars',
    '#rankDuration',
  ]) {
    const el = $(sel);
    if (!el) continue;
    el.addEventListener('input', () => {
      if (sel === '#rankTitle' && $('#cFormat')?.value === 'ranking') {
        const title = $('#rankTitle').value.trim();
        if (title && $('#cIdea')) $('#cIdea').value = title;
        suggestIndicatorFromTitle(title);
      }
      scheduleRankingRefresh();
    });
  }
  $('#cIdea').addEventListener('change', async () => {
    const preset = await syncPresetFromIdea({force: false});
    if (preset && preset.topic !== 'general') {
      toast(`${preset.label} story details applied`);
    }
  });
  $('#cIdea').addEventListener('input', () => {
    if (!$('#cIdea').value.trim() && state.generated) {
      resetGeneratedOutput();
    }
  });
  $('#createForm').addEventListener('input', saveBrief);
  $('#createForm').addEventListener('change', saveBrief);
  for (const sel of ['#pSourceType', '#pSourceTitle', '#pSourceAuthor', '#pSourceNote']) {
    const el = $(sel);
    if (!el) continue;
    el.addEventListener('input', schedulePersonalInspirationRefresh);
    el.addEventListener('change', schedulePersonalInspirationRefresh);
  }
  $('#clearPersonalBtn')?.addEventListener('click', clearPersonalInspiration);
  $('#createForm').addEventListener('submit', handleGenerateSubmit);
  $('#inspirationChip').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-remove-inspiration]');
    if (btn) removeInspirationByKey(btn.dataset.removeInspiration);
  });
  $('#copyPromptBtn').addEventListener('click', () => {
    copyText($('#promptText').textContent || '', 'Niche prompt copied');
  });
  $('#copyDescBtn').addEventListener('click', () => {
    copyText(state.generated?.description || '', 'Description copied');
  });
  $('#copyTagsBtn').addEventListener('click', () => {
    copyText((state.generated?.tags || []).join(', '), 'Tags copied');
  });
  $('#copyUploadTitleBtn').addEventListener('click', () => {
    copyText($('#uploadTitle').textContent || '', 'Title copied');
  });
  $('#copyUploadDescBtn').addEventListener('click', () => {
    copyText(state.generated?.description || '', 'Description copied');
  });
  $('#copyUploadTagsBtn').addEventListener('click', () => {
    copyText((state.generated?.tags || []).join(', '), 'Tags copied');
  });
  $('#titleList').addEventListener('click', (event) => {
    const li = event.target.closest('[data-copy-title]');
    if (li) copyText(li.dataset.copyTitle || '', 'Title copied');
  });
  $('#toRenderBtn').addEventListener('click', () => {
    if (!state.generated) {
      toast('Generate a prompt and video plan first');
      return;
    }
    updateRenderView();
    showView('render');
  });

  /* Render */
  $('#voiceSelect').addEventListener('change', savePrefs);
  $('#speedSelect').addEventListener('change', savePrefs);
  $('#renderBtn').addEventListener('click', handleRenderClick);
  $('#renderAgainBtn').addEventListener('click', () => {
    const video = $('#resultVideo');
    video.pause();
    video.removeAttribute('src');
    video.load();
    $('#resultPanel').classList.add('hidden');
    $('#renderReady').classList.remove('hidden');
    updateRenderView();
  });
  $('#refreshRendersBtn').addEventListener('click', loadRenders);
  $('#recentRenders').addEventListener('click', (event) => {
    const descBtn = event.target.closest('[data-copy-render-desc]');
    if (descBtn) {
      const render = state.renders.find((r) => r.fileName === descBtn.dataset.copyRenderDesc);
      if (render) copyText(render.description || '', 'Description copied');
      return;
    }
    const tagsBtn = event.target.closest('[data-copy-render-tags]');
    if (tagsBtn) {
      const render = state.renders.find((r) => r.fileName === tagsBtn.dataset.copyRenderTags);
      if (render) copyText((render.tags || []).join(', '), 'Tags copied');
    }
  });

  /* Keyboard: Esc handled natively by <dialog> */
}

async function init() {
  bindEvents();
  initSettingsEvents();
  restorePrefs();

  /* Restore saved multi-source inspiration selection (migrate legacy single video). */
  try {
    const saved = JSON.parse(localStorage.getItem(LS.inspirations) || 'null');
    if (Array.isArray(saved)) {
      state.inspirations = saved
        .filter((item) => item && item.type && item.id)
        .map((item) =>
          item.type === 'book'
            ? normalizeBookInspiration(item)
            : item.type === 'quote'
              ? normalizeQuoteInspiration(item)
              : videoToInspiration(item),
        );
    }
    if (state.inspirations.length === 0) {
      const legacy = JSON.parse(localStorage.getItem(LS.selected) || 'null');
      if (legacy && legacy.title) {
        state.inspirations = [videoToInspiration({...legacy, id: legacy.id || legacy.title})];
      }
    }
  } catch {
    state.inspirations = [];
  }
  setResearchSource('video');
  renderInspirationChip();
  renderResearchSelectionBar();

  loadAppliedPreset();
  await refreshStatus();
  await Promise.all([loadSuggestions(), loadRankingTopics(), loadNiches()]);
  syncResearchQueryFromNiche();
  state.rankingDefaults = {
    title: $('#rankTitle')?.defaultValue || '',
    csv: $('#rankCsv')?.defaultValue || '',
    commentary: $('#rankCommentary')?.defaultValue || '',
    disclaimer: $('#rankDisclaimer')?.defaultValue || '',
  };
  applyStoredBrief();
  updateRankingUI();
  applyStoredPersonalInspiration();
  const migratedIdea = await migrateInspiredIdeaIfNeeded();
  await syncPresetFromIdea({force: false});
  renderInspirationChip();

  const [researchRes, rendersRes] = await Promise.allSettled([
    api('/api/research/latest'),
    api('/api/renders'),
  ]);

  if (researchRes.status === 'fulfilled' && researchRes.value?.result) {
    state.research = researchRes.value.result;
    renderResearch(state.research);
  }
  if (rendersRes.status === 'fulfilled') {
    state.renders = rendersRes.value.renders || [];
    renderRenders();
  }
  /* Start with a clean Generate view — old saved plans are not auto-loaded. */
  state.generated = null;
  $('#generateOutput')?.classList.add('hidden');
  $('#generateEmpty')?.classList.remove('hidden');

  /* Niche ideas load only after creating or clicking a niche — not on page load. */
  hideNicheIdeas();

  /* Keep the saved niche+video plan in sync with the selected inspiration. */
  let needsInspirationPlanResync = false;
  try {
    needsInspirationPlanResync = localStorage.getItem('bc.inspirationSync.v1') !== 'v4';
    localStorage.setItem('bc.inspirationSync.v1', 'v4');
  } catch {
    /* ignore */
  }
  if (needsInspirationPlanResync && state.inspirations.length && state.generated) {
    regenerateFromPrimaryInspiration({navigate: false, announce: false}).then((outcome) => {
      if (outcome?.result) toast('Niche prompt + video plan refreshed from your selected inspiration');
    });
  } else if (state.generated) {
    const sig = (list) =>
      JSON.stringify(
        (Array.isArray(list) ? list : [])
          .map((x) => `${x?.type || 'video'}:${x?.id ?? ''}:${x?.title ?? ''}:${x?.text ?? ''}`)
          .sort(),
      );
    const currentSig = sig(state.inspirations);
    const promptCtx = state.generated?.researchContext || {};
    const promptList = Array.isArray(promptCtx.inspirations)
      ? promptCtx.inspirations
      : promptCtx.selectedVideo
        ? [{...promptCtx.selectedVideo, type: 'video'}]
        : [];
    const promptSig = sig(promptList);
    const currentPersonal = collectPersonalInspiration();
    const promptPersonal = state.generated?.researchContext?.personalInspiration || null;
    const samePersonal =
      JSON.stringify(currentPersonal || {}) === JSON.stringify(promptPersonal || {});
    if (migratedIdea || currentSig !== promptSig || !samePersonal) {
      refreshPromptFromInspiration();
    }
  }

  updateRenderView();

  /* Resume an in-progress render after reload */
  if (state.status?.activeRenderId) {
    state.activeJobId = state.status.activeRenderId;
    showView('render', {scroll: false});
    pollJob(state.activeJobId);
  } else {
    showView('niche', {scroll: false});
  }
}

/* Clear browser-restored form values when no local brief is saved. */
window.addEventListener('pageshow', () => {
  try {
    if (!localStorage.getItem(LS.brief)) applyStoredBrief();
  } catch {
    /* ignore */
  }
});

init();
