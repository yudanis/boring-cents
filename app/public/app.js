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

const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
};

const STARTER_PROJECTS = [
  {name: 'chess openings for beginners', audience: 'adult beginners', angle: 'simple rules and one deadly trap'},
  {name: 'home cooking for busy adults', audience: 'busy beginners', angle: '15-minute meals with simple ingredients'},
  {name: 'beginner fitness at home', audience: 'complete beginners', angle: 'short routines, no gym'},
  {name: 'money habits for adults', audience: 'working adults', angle: 'small automatic systems, no spreadsheets'},
];

const state = {
  status: null,
  projects: [],
  activeProjectId: null,
  ideas: [],
  ideasSource: '',
  ideasRefresh: 0,
  ideasBusy: false,
  generated: null,
  renders: [],
  activeJobId: null,
  pollTimer: null,
  lastRenderThumbUrl: null,
  view: 'projects',
};

const LS = {
  activeProject: 'bc.activeNiche.v1',
  brief: 'bc.brief.v5',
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
    error.data = data;
    throw error;
  }
  return data;
}

let toastTimer = null;
function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

async function copyText(text, okMessage = 'Copied') {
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
      toast('Could not copy — select the text and press Cmd+C');
    }
    ta.remove();
  }
}

function showAlert(el, message) {
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
}
function hideAlert(el) {
  if (!el) return;
  el.classList.add('hidden');
  el.textContent = '';
}

function setLoading(btn, loading, loadingText) {
  if (!btn) return;
  const label = $('.btn-label', btn);
  if (label) {
    if (!btn.dataset.idleLabel) btn.dataset.idleLabel = label.textContent;
    label.textContent = loading ? loadingText : btn.dataset.idleLabel;
  } else {
    if (!btn.dataset.idleLabel) btn.dataset.idleLabel = btn.textContent;
    btn.textContent = loading ? loadingText : btn.dataset.idleLabel;
  }
  btn.disabled = loading;
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

function showView(view, {scroll = true} = {}) {
  if (!['projects', 'create', 'render'].includes(view)) return;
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

async function refreshStatus() {
  try {
    state.status = await api('/api/status');
  } catch {
    state.status = null;
  }
  updateRenderWarnings();
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

const activeProject = () =>
  state.projects.find((project) => project.id === state.activeProjectId) || null;

function projectSummary(project = activeProject()) {
  if (!project?.name) return null;
  return {
    name: project.name,
    audience: project.audience || 'beginners',
    angle: project.angle || '',
  };
}

function saveActiveProjectId() {
  try {
    if (state.activeProjectId) localStorage.setItem(LS.activeProject, state.activeProjectId);
    else localStorage.removeItem(LS.activeProject);
  } catch {
    /* ignore */
  }
}

function restoreActiveProjectId() {
  try {
    return localStorage.getItem(LS.activeProject) || '';
  } catch {
    return '';
  }
}

function renderProjectSelect() {
  const select = $('#projectSelect');
  if (!select) return;
  if (!state.projects.length) {
    select.innerHTML = '<option value="">No projects yet</option>';
    select.disabled = true;
    return;
  }
  select.disabled = false;
  const activeExists = state.projects.some((item) => item.id === state.activeProjectId);
  const placeholder = activeExists ? '' : '<option value="">Select a project…</option>';
  select.innerHTML =
    placeholder +
    state.projects
      .map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)
      .join('');
  select.value = activeExists ? state.activeProjectId : '';
}

function renderProjects() {
  const wrap = $('#projectList');
  if (!wrap) return;
  if (!state.projects.length) {
    wrap.innerHTML =
      '<p class="empty-hint">No projects yet. Create one above — or click a quick-start chip.</p>';
    renderProjectSelect();
    return;
  }
  wrap.innerHTML = state.projects
    .map((project) => {
      const active = project.id === state.activeProjectId;
      const meta = [project.audience || 'beginners', project.angle].filter(Boolean).join(' · ');
      return `<div class="project-item${active ? ' active' : ''}">
        <button class="project-pick" type="button" data-pick-project="${esc(project.id)}">
          <strong>${esc(project.name)}${active ? ' <span class="pill subtle">Active</span>' : ''}</strong>
          <span>${esc(meta)}</span>
        </button>
        <button class="project-delete" type="button" data-delete-project="${esc(project.id)}" title="Delete project" aria-label="Delete project ${esc(project.name)}">×</button>
      </div>`;
    })
    .join('');
  renderProjectSelect();
}

function updateActiveProjectUI() {
  const project = activeProject();
  const bar = $('#activeProject');
  if (bar) {
    bar.classList.toggle('hidden', !project);
    if (project) {
      $('#activeProjectName').textContent = project.name;
      const bits = [project.audience || 'beginners'];
      if (project.angle) bits.push(project.angle);
      $('#activeProjectMeta').textContent = bits.join(' · ');
    }
  }
  renderProjectSelect();
}

function renderStarterProjects() {
  const wrap = $('#starterNiches');
  if (!wrap) return;
  wrap.innerHTML = STARTER_PROJECTS.map(
    (item, index) =>
      `<button class="suggestion-chip" type="button" data-starter-project="${index}" title="${esc(item.audience)} · ${esc(item.angle)}">${esc(item.name)}</button>`,
  ).join('');
}

function hideIdeas() {
  state.ideas = [];
  state.ideasSource = '';
  const notice = $('#ideasNotice');
  if (notice) {
    notice.classList.add('hidden');
    notice.textContent = '';
  }
  const section = $('#ideasSection');
  if (section) section.classList.add('hidden');
  const grid = $('#ideasGrid');
  if (grid) grid.innerHTML = '';
}

function renderIdeas() {
  const section = $('#ideasSection');
  const grid = $('#ideasGrid');
  if (!section || !grid) return;
  const project = activeProject();
  if (!project) {
    section.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }
  section.classList.remove('hidden');
  $('#ideasTitle').textContent = `Video ideas for ${project.name}`;
  const metaBits = [
    project.audience || 'beginners',
    state.ideas.length ? `${state.ideas.length} ideas` : '',
  ];
  if (project.angle) metaBits.push(`angle: ${project.angle}`);
  $('#ideasMeta').textContent = metaBits.filter(Boolean).join(' · ');

  if (!state.ideas.length) {
    grid.innerHTML = '<div class="card"><p class="hint">No ideas yet. Click “New ideas”.</p></div>';
    return;
  }
  grid.innerHTML = state.ideas
    .map(
      (idea, index) => `<article class="idea-card">
        <div class="idea-top">
          <span class="pill subtle">${esc(project.name)}</span>
          <span class="idea-source-note">Idea ${index + 1}</span>
        </div>
        <h3>${esc(idea.title)}</h3>
        <p class="idea-hook">“${esc(idea.hook)}”</p>
        <p class="idea-angle">${esc(idea.angle || '')}</p>
        <p class="idea-why"><strong>Why it works:</strong> ${esc(idea.whyItWorks || '')}</p>
        <div class="idea-actions">
          <button class="btn primary small" type="button" data-use-idea="${index}">Use this idea →</button>
        </div>
      </article>`,
    )
    .join('');
}

async function loadIdeas(project, {refresh = 0} = {}) {
  if (!project || state.ideasBusy) return;
  state.ideasBusy = true;
  hideAlert($('#projectError'));
  const loading = $('#ideasLoading');
  const refreshBtn = $('#refreshIdeasBtn');
  if (loading) loading.classList.remove('hidden');
  if (refreshBtn) refreshBtn.disabled = true;
  try {
    const data = await api('/api/niches/ideas', {
      method: 'POST',
      body: {niche: projectSummary(project), refresh},
    });
    if (state.activeProjectId !== project.id) return;
    state.ideas = Array.isArray(data?.ideas) ? data.ideas : [];
    state.ideasSource = data?.source || 'local';
    state.ideasRefresh = refresh;
    renderIdeas();
  } catch (error) {
    if (state.activeProjectId === project.id) {
      state.ideas = [];
      renderIdeas();
    }
    showAlert($('#projectError'), error.message || 'Could not load ideas.');
  } finally {
    state.ideasBusy = false;
    if (loading) loading.classList.add('hidden');
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

function clearProjectDraft() {
  for (const sel of Object.values(BRIEF_FIELDS)) {
    const el = $(sel);
    if (!el) continue;
    if (el.tagName === 'SELECT') continue;
    el.value = '';
  }
  const durationEl = $('#cDuration');
  if (durationEl) durationEl.value = '60';
  saveBrief();
  resetGeneratedOutput();
}

function startNewProject() {
  state.activeProjectId = null;
  saveActiveProjectId();
  $('#pName').value = '';
  $('#pAudience').value = '';
  $('#pAngle').value = '';
  hideAlert($('#projectError'));
  hideIdeas();
  clearProjectDraft();
  renderProjects();
  updateActiveProjectUI();
  $('#pName')?.focus();
}

async function handleProjectSubmit(event) {
  event.preventDefault();
  hideAlert($('#projectError'));
  const name = $('#pName').value.trim();
  if (!name) {
    showAlert($('#projectError'), 'Give your project a niche name first.');
    $('#pName').focus();
    return;
  }
  const previousActiveId = state.activeProjectId;
  const projectInput = {
    name,
    audience: $('#pAudience').value.trim(),
    angle: $('#pAngle').value.trim(),
  };
  const btn = $('#projectBtn');
  setLoading(btn, true, 'Creating project…');
  try {
    const data = await api('/api/niches', {method: 'POST', body: {niche: projectInput}});
    state.projects = Array.isArray(data?.niches) ? data.niches : [];
    const project = data?.niche;
    if (project) {
      state.activeProjectId = project.id;
      saveActiveProjectId();
      state.ideas = [];
      if (previousActiveId && previousActiveId !== project.id) clearProjectDraft();
    }
    renderProjects();
    updateActiveProjectUI();
    if (project) {
      await loadIdeas(project, {refresh: 0});
      toast(`Project ready — ${state.ideas.length} video ideas`);
    }
  } catch (error) {
    showAlert($('#projectError'), error.message || 'Could not create the project.');
  } finally {
    setLoading(btn, false);
  }
}

async function pickProject(id) {
  const project = state.projects.find((item) => item.id === id);
  if (!project) return;
  const changed = state.activeProjectId !== project.id;
  state.activeProjectId = project.id;
  saveActiveProjectId();
  state.ideas = [];
  if (changed) clearProjectDraft();
  $('#pName').value = project.name || '';
  $('#pAudience').value = project.audience || '';
  $('#pAngle').value = project.angle || '';
  hideAlert($('#projectError'));
  renderProjects();
  updateActiveProjectUI();
  renderIdeas();
  await loadIdeas(project, {refresh: 0});
}

async function deleteProject(id) {
  const project = state.projects.find((item) => item.id === id);
  if (!project) return;
  if (!window.confirm(`Delete the project “${project.name}”?`)) return;
  hideAlert($('#projectError'));
  try {
    const data = await api(`/api/niches/${encodeURIComponent(id)}`, {method: 'DELETE'});
    state.projects = Array.isArray(data?.niches) ? data.niches : [];
    if (state.activeProjectId === id) {
      state.activeProjectId = state.projects[0]?.id || null;
      saveActiveProjectId();
      clearProjectDraft();
      hideIdeas();
      updateActiveProjectUI();
      if (state.activeProjectId) {
        renderIdeas();
        await loadIdeas(activeProject(), {refresh: 0});
      }
    }
    renderProjects();
    updateActiveProjectUI();
    toast('Project deleted');
  } catch (error) {
    showAlert($('#projectError'), error.message || 'Could not delete the project.');
  }
}

async function loadProjects() {
  try {
    const data = await api('/api/niches');
    state.projects = Array.isArray(data?.niches) ? data.niches : [];
  } catch {
    state.projects = [];
  }
  const saved = restoreActiveProjectId();
  state.activeProjectId = state.projects.some((item) => item.id === saved)
    ? saved
    : state.projects[0]?.id || null;
  saveActiveProjectId();
  renderStarterProjects();
  renderProjects();
  updateActiveProjectUI();
}

async function useIdea(index) {
  const idea = state.ideas[Number(index)];
  if (!idea) return;
  $('#cIdea').value = String(idea.title || '').slice(0, 160);
  $('#cHeadline').value = String(idea.hook || '').slice(0, 70);
  saveBrief();
  showView('create');
  const btn = $('#generateBtn');
  setLoading(btn, true, 'Generating…');
  try {
    const result = await generatePlan();
    if (result) toast('Video plan ready');
  } finally {
    setLoading(btn, false);
  }
}

/* ------------------------------------------------------------------ */
/* Create / Generate                                                   */
/* ------------------------------------------------------------------ */

function collectBrief() {
  const brief = {};
  for (const [key, sel] of Object.entries(BRIEF_FIELDS)) {
    const el = $(sel);
    if (el) brief[key] = el.value;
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
  if (!stored || typeof stored !== 'object') {
    for (const sel of Object.values(BRIEF_FIELDS)) {
      const el = $(sel);
      if (!el || el.tagName === 'SELECT') continue;
      el.value = '';
    }
    const durationEl = $('#cDuration');
    if (durationEl) durationEl.value = '60';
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
}

function resetGeneratedOutput() {
  state.generated = null;
  $('#generateOutput')?.classList.add('hidden');
  $('#generateEmpty')?.classList.remove('hidden');
  updateRenderView();
}

async function generatePlan({improve = false, improveLevel = 1} = {}) {
  const idea = $('#cIdea').value.trim();
  if (!idea) {
    toast('Write a video idea first');
    $('#cIdea').focus();
    return null;
  }
  const brief = collectBrief();
  brief.idea = idea;
  saveBrief();
  const result = await api('/api/generate', {
    method: 'POST',
    body: {
      brief,
      researchContext: {niche: projectSummary()},
      improve,
      improveLevel,
    },
  });
  state.generated = result;
  if (improve && result.brief?.headline) {
    $('#cHeadline').value = result.brief.headline;
    saveBrief();
  }
  renderGenerated(result);
  updateRenderView();
  return result;
}

async function handleGenerateSubmit(event) {
  event.preventDefault();
  const btn = $('#generateBtn');
  setLoading(btn, true, 'Generating…');
  try {
    const result = await generatePlan();
    if (result) {
      toast('Video plan ready');
      const output = $('#generateOutput');
      if (window.innerWidth < 1080) {
        output.scrollIntoView({behavior: 'smooth', block: 'start'});
      }
    }
  } catch (error) {
    toast(error.message || 'Could not generate the plan');
  } finally {
    setLoading(btn, false);
  }
}

async function handleImprovePlan() {
  if (!state.generated) {
    toast('Generate a video plan first');
    return;
  }
  if (!$('#cIdea').value.trim()) {
    $('#cIdea').value = state.generated.brief?.idea || '';
  }
  const previousLevel = Number(state.generated?.improveLevel || 0);
  const nextLevel = previousLevel + 1;
  const btn = $('#improvePlanBtn');
  setLoading(btn, true, 'Improving…');
  try {
    const result = await generatePlan({improve: true, improveLevel: nextLevel});
    if (result) {
      toast(`Video plan revised (pass ${result.improveLevel || nextLevel}) — score ${result.attention?.score ?? '—'}/100`);
    }
  } catch (error) {
    toast(error.message || 'Could not improve the plan');
  } finally {
    setLoading(btn, false);
  }
}

function sceneLabel(scene) {
  if (scene.headline) return scene.headline;
  const v = scene.visual || {};
  if (Array.isArray(v.lines) && v.lines.length) return v.lines.map((l) => l.text).join(' ');
  if (v.type === 'outro') return 'Outro card';
  if (v.type === 'quote') return 'Quote card';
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

function renderGenerated(result) {
  if (!result) return;
  $('#generateEmpty')?.classList.add('hidden');
  $('#generateOutput')?.classList.remove('hidden');

  const meta = result.meta || {};
  const sceneCount = result.episode?.scenes?.length ?? meta.sceneCount ?? 0;
  const revisionLevel = Number(result.improveLevel || 0);
  $('#planMeta').textContent = `${sceneCount} scene${sceneCount === 1 ? '' : 's'} · ~${meta.estimatedSeconds ?? '—'}s${revisionLevel ? ` · revised ${revisionLevel}×` : ''}`;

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

  renderAttentionCard(result.attention || null);

  $('#titleList').innerHTML = (result.titles || [])
    .map(
      (t) =>
        `<li data-copy-title="${esc(t)}" title="Click to copy"><span>${esc(t)}</span><span class="copy-hint">Copy</span></li>`,
    )
    .join('');
  $('#descText').textContent = result.description || '';
  $('#tagsWrap').innerHTML = (result.tags || [])
    .map((t) => `<span class="chip">${esc(t)}</span>`)
    .join('');
  updateRenderView();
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
    if (voice && voiceEl && [...voiceEl.options].some((o) => o.value === voice)) voiceEl.value = voice;
    if (speed && speedEl && [...speedEl.options].some((o) => o.value === speed)) speedEl.value = speed;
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
  if (!ready || !empty) return;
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
  $('#renderPlanTitle').textContent = ep.meta?.title || 'Untitled video';
  const count = ep.scenes?.length ?? 0;
  const estimate = meta.estimatedSeconds ?? Math.round(count * 3.5);
  $('#renderPlanMeta').textContent = `${count} scene${count === 1 ? '' : 's'} · ~${estimate}s`;
  updateRenderWarnings();
}

function updateJobUI(job) {
  $('#jobPanel')?.classList.remove('hidden');
  $('#jobStep').textContent = job.step || 'Working…';
  $('#jobPct').textContent = `${job.progress ?? 0}%`;
  $('#jobBar').style.width = `${Math.max(0, Math.min(100, job.progress || 0))}%`;
  const logEl = $('#jobLog');
  if (logEl) {
    const text = (job.logs || []).join('\n');
    const atBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 40;
    logEl.textContent = text;
    if (atBottom) logEl.scrollTop = logEl.scrollHeight;
  }
  const errorEl = $('#jobError');
  if (errorEl) {
    if (job.status === 'error' && job.error) {
      errorEl.textContent = job.error;
      errorEl.classList.remove('hidden');
    } else {
      errorEl.classList.add('hidden');
      errorEl.textContent = '';
    }
  }
  const btn = $('#renderBtn');
  if (btn) {
    if (['narrating', 'rendering', 'queued'].includes(job.status)) {
      btn.disabled = true;
      const label = $('.btn-label', btn);
      if (label) {
        label.textContent =
          job.status === 'narrating' ? 'Writing voiceover…' : `Rendering… ${job.progress ?? 0}%`;
      }
    } else {
      btn.disabled = false;
      const label = $('.btn-label', btn);
      if (label) label.textContent = 'Render video';
    }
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
    const logEl = $('#jobLog');
    if (logEl && !logEl.textContent.includes('Connection hiccup')) {
      logEl.textContent += `\nConnection hiccup: ${error.message}`;
    }
  }
  state.pollTimer = setTimeout(() => pollJob(jobId), 850);
}

function renderResultUploadKit(job) {
  const title = job?.title || state.generated?.episode?.meta?.title || 'Untitled video';
  const description = job?.description || state.generated?.description || '';
  const tags = Array.isArray(job?.tags) && job.tags.length
    ? job.tags
    : Array.isArray(state.generated?.tags)
      ? state.generated.tags
      : [];
  $('#uploadTitle').textContent = title;
  $('#uploadDesc').textContent = description || '—';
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
    const thumbName = job?.thumbnailFileName || `${(job?.fileName || 'video.mp4').replace(/\.mp4$/i, '')}.jpg`;
    dl.setAttribute('download', thumbName);
    dl.classList.remove('hidden');
  } else {
    img.removeAttribute('src');
    img.classList.add('hidden');
    fallback.classList.remove('hidden');
    dl.classList.add('hidden');
  }
}

function onJobDone(job) {
  stopPolling();
  state.activeJobId = null;
  $('#jobPanel')?.classList.add('hidden');
  const resultPanel = $('#resultPanel');
  if (resultPanel) resultPanel.classList.remove('hidden');
  const video = $('#resultVideo');
  if (video) {
    video.src = job.videoUrl;
    video.load();
  }
  const dl = $('#downloadLink');
  if (dl) {
    dl.href = job.videoUrl;
    dl.setAttribute('download', job.fileName || 'video.mp4');
  }
  const bits = [job.fileName || 'video.mp4'];
  if (job.sizeLabel) bits.push(job.sizeLabel);
  if (job.durationSec) bits.push(`${job.durationSec}s`);
  bits.push('1080×1920 · 30 fps · H.264 + AAC');
  $('#resultMeta').textContent = bits.join(' · ');
  state.lastRenderThumbUrl = job.thumbnailUrl || null;
  renderResultUploadKit(job);
  const btn = $('#renderBtn');
  if (btn) {
    btn.disabled = false;
    const label = $('.btn-label', btn);
    if (label) label.textContent = 'Render video';
  }
  loadRenders();
  toast('Render complete — your video is ready');
  setTimeout(() => resultPanel?.scrollIntoView({behavior: 'smooth', block: 'nearest'}), 80);
}

function onJobError(job) {
  stopPolling();
  state.activeJobId = null;
  const btn = $('#renderBtn');
  if (btn) {
    btn.disabled = false;
    const label = $('.btn-label', btn);
    if (label) label.textContent = 'Render video';
  }
  toast(job.error || 'Render failed — see the log');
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
  $('#resultPanel')?.classList.add('hidden');
  $('#jobPanel')?.classList.remove('hidden');
  updateJobUI({status: 'queued', step: 'Starting render…', progress: 0, logs: []});
  btn.disabled = true;
  const label = $('.btn-label', btn);
  if (label) label.textContent = 'Starting…';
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
    if (label) label.textContent = 'Render video';
    showAlert($('#jobError'), error.message || 'Could not start the render.');
    if (error.data?.activeRenderId) {
      state.activeJobId = error.data.activeRenderId;
      pollJob(state.activeJobId);
    }
  }
}

function renderRenders() {
  const list = $('#recentRenders');
  if (!list) return;
  const renders = Array.isArray(state.renders) ? state.renders : [];
  if (!renders.length) {
    list.innerHTML = '<p class="empty-hint">No renders yet. Finished videos appear here.</p>';
    return;
  }
  list.innerHTML = renders
    .map((r) => {
      const meta = [
        fmtDate(r.createdAt),
        r.sizeLabel,
        r.durationSec ? `${r.durationSec}s` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const thumb = r.thumbnailUrl
        ? `<img class="recent-thumb" src="${esc(r.thumbnailUrl)}" alt="" loading="lazy" />`
        : '';
      const thumbLink = r.thumbnailUrl
        ? `<a class="link" href="${esc(r.thumbnailUrl)}" download="${esc(r.thumbnailFileName || '')}">Thumbnail</a>`
        : '';
      return `<div class="recent-item">
        ${thumb}
        <div class="recent-body">
          <strong>${esc(r.title || r.fileName)}</strong>
          <div class="recent-meta">${esc(meta)}</div>
          <div class="recent-links">
            <a class="link" href="${esc(r.videoUrl)}" download="${esc(r.fileName)}">Download MP4</a>
            ${thumbLink}
            <a class="link" href="${esc(r.videoUrl)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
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
  document.addEventListener('click', (event) => {
    const viewBtn = event.target.closest('[data-view]');
    if (viewBtn) {
      showView(viewBtn.dataset.view);
    }
  });

  $('#projectForm').addEventListener('submit', handleProjectSubmit);
  $('#pName')?.addEventListener('input', hideIdeas);
  $('#projectSelect')?.addEventListener('change', (event) => {
    if (event.target.value) pickProject(event.target.value);
    else startNewProject();
  });
  $('#newProjectBtn')?.addEventListener('click', startNewProject);
  $('#starterNiches').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-starter-project]');
    if (!btn) return;
    const item = STARTER_PROJECTS[Number(btn.dataset.starterProject)];
    if (!item) return;
    $('#pName').value = item.name;
    $('#pAudience').value = item.audience;
    $('#pAngle').value = item.angle;
    if (typeof $('#projectForm').requestSubmit === 'function') $('#projectForm').requestSubmit();
    else handleProjectSubmit(new Event('submit'));
  });
  $('#projectList').addEventListener('click', (event) => {
    const deleteBtn = event.target.closest('[data-delete-project]');
    if (deleteBtn) {
      deleteProject(deleteBtn.dataset.deleteProject);
      return;
    }
    const pickBtn = event.target.closest('[data-pick-project]');
    if (pickBtn) pickProject(pickBtn.dataset.pickProject);
  });
  $('#ideasGrid').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-use-idea]');
    if (btn) useIdea(btn.dataset.useIdea);
  });
  $('#refreshIdeasBtn')?.addEventListener('click', () => {
    const project = activeProject();
    if (project) loadIdeas(project, {refresh: state.ideasRefresh + 1});
  });

  $('#createForm').addEventListener('input', saveBrief);
  $('#createForm').addEventListener('change', saveBrief);
  $('#createForm').addEventListener('submit', handleGenerateSubmit);
  $('#cIdea').addEventListener('input', () => {
    if (!$('#cIdea').value.trim() && state.generated) resetGeneratedOutput();
  });
  $('#improvePlanBtn')?.addEventListener('click', handleImprovePlan);
  $('#toRenderBtn').addEventListener('click', () => {
    if (!state.generated) {
      toast('Generate a video plan first');
      return;
    }
    updateRenderView();
    showView('render');
  });
  $('#titleList').addEventListener('click', (event) => {
    const li = event.target.closest('[data-copy-title]');
    if (li) copyText(li.dataset.copyTitle || '', 'Title copied');
  });
  $('#copyDescBtn').addEventListener('click', () => {
    copyText(state.generated?.description || '', 'Description copied');
  });
  $('#copyTagsBtn').addEventListener('click', () => {
    copyText((state.generated?.tags || []).join(', '), 'Tags copied');
  });

  $('#voiceSelect').addEventListener('change', savePrefs);
  $('#speedSelect').addEventListener('change', savePrefs);
  $('#renderBtn').addEventListener('click', handleRenderClick);
  $('#renderAgainBtn').addEventListener('click', () => {
    const video = $('#resultVideo');
    video.pause();
    video.removeAttribute('src');
    video.load();
    $('#resultPanel').classList.add('hidden');
    updateRenderView();
  });
  $('#refreshRendersBtn').addEventListener('click', loadRenders);
}

async function init() {
  bindEvents();
  restorePrefs();
  await refreshStatus();
  await loadProjects();
  applyStoredBrief();
  updateActiveProjectUI();
  await loadRenders();

  if (state.status?.activeRenderId) {
    state.activeJobId = state.status.activeRenderId;
    showView('render', {scroll: false});
    pollJob(state.activeJobId);
  } else {
    showView('projects', {scroll: false});
  }
}

window.addEventListener('pageshow', () => {
  try {
    if (!localStorage.getItem(LS.brief)) applyStoredBrief();
  } catch {
    /* ignore */
  }
});

init();
