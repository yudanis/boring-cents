/* Boring Cents — simple prompt-to-video studio */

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
  prompts: [],
  inspiration: null,
  renders: [],
  activeJobId: null,
  pollTimer: null,
  lastRenderThumbUrl: null,
  view: 'build',
};

const LS = {
  activeProject: 'bc.activeNiche.v1',
  voice: 'bc.voice.v2',
  duration: 'bc.duration.v1',
};

/* Utilities */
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
  }
  btn.disabled = loading;
}

function cleanPrompt(raw) {
  let s = String(raw || '').trim();
  s = s.replace(
    /^(please\s+)?(build|make|create|generate|produce|do)\s+(me\s+)?(a\s+|an\s+|the\s+)?(video\s+(about|on|for)\s+)?/i,
    '',
  ).trim();
  s = s.replace(/[.!?]+$/, '').trim();
  if (!s) s = String(raw || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/* Navigation */
function showView(view, {scroll = true} = {}) {
  if (!['build', 'projects'].includes(view)) return;
  state.view = view;
  $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${view}`));
  $$('.workflow-step').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.view === view),
  );
  if (view === 'build') loadRenders();
  if (scroll) window.scrollTo({top: 0, behavior: 'smooth'});
}

async function refreshStatus() {
  try {
    state.status = await api('/api/status');
  } catch {
    state.status = null;
  }
  updateBuildWarnings();
}

/* Projects */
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
  const placeholder = activeExists ? '' : '<option value="">No project context</option>';
  select.innerHTML =
    placeholder +
    state.projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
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
  $('#ideasSection')?.classList.add('hidden');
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
          <button class="btn primary small" type="button" data-use-idea="${index}">Build this idea →</button>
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
  loading?.classList.remove('hidden');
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
    loading?.classList.add('hidden');
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

function startNewProject() {
  state.activeProjectId = null;
  saveActiveProjectId();
  $('#pName').value = '';
  $('#pAudience').value = '';
  $('#pAngle').value = '';
  hideAlert($('#projectError'));
  hideIdeas();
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
  state.activeProjectId = project.id;
  saveActiveProjectId();
  state.ideas = [];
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

function useIdea(index) {
  const idea = state.ideas[Number(index)];
  if (!idea) return;
  $('#bPrompt').value = idea.title || '';
  showView('build');
  startBuild();
}

/* Build */
function restorePrefs() {
  try {
    const voice = localStorage.getItem(LS.voice);
    const duration = localStorage.getItem(LS.duration);
    const voiceEl = $('#bVoice');
    const durEl = $('#bDuration');
    if (voice && voiceEl && [...voiceEl.options].some((o) => o.value === voice)) voiceEl.value = voice;
    if (duration && durEl && [...durEl.options].some((o) => o.value === duration)) durEl.value = duration;
  } catch {
    /* ignore */
  }
}

function savePrefs() {
  try {
    localStorage.setItem(LS.voice, $('#bVoice').value);
    localStorage.setItem(LS.duration, $('#bDuration').value);
  } catch {
    /* ignore */
  }
}

function clearInspirationPreview() {
  state.inspiration = null;
  const preview = $('#inspirationPreview');
  if (preview) {
    preview.classList.add('hidden');
    preview.innerHTML = '';
  }
  const meta = $('#inspirationMeta');
  if (meta) {
    meta.textContent =
      'Load a reference video to borrow its angle and style — never to copy it.';
  }
}

function renderInspirationPreview(item) {
  if (!item || (!item.title && !item.thumbnailUrl)) {
    clearInspirationPreview();
    return;
  }
  state.inspiration = item;
  const preview = $('#inspirationPreview');
  if (!preview) return;
  const thumb = item.thumbnailUrl
    ? `<img src="${esc(item.thumbnailUrl)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
    : '';
  const sub = [item.author, item.description ? item.description.slice(0, 130) : '']
    .filter(Boolean)
    .join(' · ');
  preview.innerHTML = `${thumb}<div><strong>${esc(item.title || 'Reference video')}</strong>${
    sub ? `<span>${esc(sub)}</span>` : ''
  }</div>`;
  preview.classList.remove('hidden');
  const meta = $('#inspirationMeta');
  if (meta) {
    meta.textContent = item.title
      ? `Loaded inspiration: ${item.title}${item.author ? ` — ${item.author}` : ''}`
      : 'Inspiration loaded';
  }
}

async function loadInspiration({quiet = false} = {}) {
  const input = $('#bInspiration');
  const raw = input?.value.trim() || '';
  if (!raw) {
    if (!quiet) toast('Paste a YouTube URL or video title first');
    clearInspirationPreview();
    return null;
  }
  const btn = $('#loadInspirationBtn');
  if (btn) btn.disabled = true;
  try {
    const data = await api('/api/inspiration', {method: 'POST', body: {url: raw}});
    const insp = data.inspiration || {};
    renderInspirationPreview(insp);
    if (!quiet) toast(insp.title ? `Inspiration loaded: ${insp.title}` : 'Inspiration loaded');
    return insp;
  } catch (error) {
    if (!quiet) toast(error.message || 'Could not load the inspiration video');
    clearInspirationPreview();
    return null;
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderSavedPrompts() {
  const list = $('#savedPromptList');
  if (!list) return;
  const prompts = Array.isArray(state.prompts) ? state.prompts : [];
  if (!prompts.length) {
    list.innerHTML =
      '<p class="empty-hint">No saved prompts yet. Write a prompt and click “Save prompt”.</p>';
    return;
  }
  const voiceLabels = {
    af_bella: 'Bella',
    af_heart: 'Heart',
    af_sarah: 'Sarah',
    am_michael: 'Michael',
    am_fenrir: 'Fenrir',
    bf_emma: 'Emma',
    bm_george: 'George',
  };
  list.innerHTML = prompts
    .map((prompt) => {
      const meta = [
        `${prompt.duration || 60}s`,
        voiceLabels[prompt.voice] || prompt.voice || 'Bella',
        fmtDate(prompt.updatedAt || prompt.createdAt),
      ]
        .filter(Boolean)
        .join(' · ');
      return `<div class="saved-prompt-item">
        <div class="saved-prompt-body">
          <p>${esc(prompt.text)}</p>
          <span class="saved-prompt-meta">${esc(meta)}</span>
        </div>
        <div class="saved-prompt-actions">
          <button class="btn primary small" type="button" data-use-saved-prompt="${esc(prompt.id)}">Use</button>
          <button class="saved-prompt-delete" type="button" data-delete-saved-prompt="${esc(prompt.id)}" title="Remove prompt" aria-label="Remove saved prompt">×</button>
        </div>
      </div>`;
    })
    .join('');
}

async function loadPrompts() {
  try {
    const data = await api('/api/prompts');
    state.prompts = Array.isArray(data?.prompts) ? data.prompts : [];
  } catch {
    state.prompts = [];
  }
  renderSavedPrompts();
}

async function saveCurrentPrompt() {
  const text = $('#bPrompt').value.trim();
  if (!text) {
    toast('Write a prompt before saving it');
    $('#bPrompt').focus();
    return;
  }
  const btn = $('#savePromptBtn');
  if (btn) btn.disabled = true;
  try {
    const data = await api('/api/prompts', {
      method: 'POST',
      body: {
        prompt: {
          text,
          duration: Number($('#bDuration').value) || 60,
          voice: $('#bVoice').value || 'af_bella',
          inspiration: (() => {
            const rawInsp = $('#bInspiration').value.trim();
            const note = $('#bInspirationNote').value.trim();
            const base = state.inspiration || (rawInsp
              ? {
                  url: /^https?:\/\//i.test(rawInsp) ? rawInsp : '',
                  title: /^https?:\/\//i.test(rawInsp) ? '' : rawInsp,
                  author: '',
                  thumbnailUrl: '',
                  description: '',
                  keywords: [],
                }
              : null);
            return base ? {...base, note} : null;
          })(),
        },
      },
    });
    state.prompts = Array.isArray(data?.prompts) ? data.prompts : [];
    renderSavedPrompts();
    toast('Prompt saved');
  } catch (error) {
    toast(error.message || 'Could not save the prompt');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function useSavedPrompt(id) {
  const prompt = state.prompts.find((item) => item.id === id);
  if (!prompt) return;
  $('#bPrompt').value = prompt.text || '';
  const durationEl = $('#bDuration');
  const voiceEl = $('#bVoice');
  if (durationEl && [...durationEl.options].some((o) => o.value === String(prompt.duration))) {
    durationEl.value = String(prompt.duration);
  }
  if (voiceEl && [...voiceEl.options].some((o) => o.value === prompt.voice)) {
    voiceEl.value = prompt.voice;
  }
  const insp = prompt.inspiration && typeof prompt.inspiration === 'object' ? prompt.inspiration : null;
  const inspInput = $('#bInspiration');
  const inspNote = $('#bInspirationNote');
  if (insp && (insp.url || insp.title)) {
    if (inspInput) inspInput.value = insp.url || insp.title;
    if (inspNote) inspNote.value = insp.note || '';
    renderInspirationPreview(insp);
  } else {
    if (inspInput) inspInput.value = '';
    if (inspNote) inspNote.value = '';
    clearInspirationPreview();
  }
  savePrefs();
  toast('Saved prompt loaded');
  $('#buildBtn')?.focus();
  window.scrollTo({top: 0, behavior: 'smooth'});
}

async function deleteSavedPrompt(id) {
  const prompt = state.prompts.find((item) => item.id === id);
  if (!prompt) return;
  try {
    const data = await api(`/api/prompts/${encodeURIComponent(id)}`, {method: 'DELETE'});
    state.prompts = Array.isArray(data?.prompts) ? data.prompts : [];
    renderSavedPrompts();
    toast('Prompt removed');
  } catch (error) {
    toast(error.message || 'Could not remove the prompt');
  }
}

function updateBuildWarnings() {
  const warn = $('#buildError');
  if (!warn) return;
  const st = state.status;
  if (!st) return;
  if (!st.modelReady) {
    warn.textContent =
      'Neural voice (Kokoro) is not set up. Run “npm run setup:tts” once in the project folder, then reload.';
    warn.classList.remove('hidden');
  } else if (!st.rendererReady) {
    warn.textContent = 'Remotion is not installed. Run “npm install” in the project folder.';
    warn.classList.remove('hidden');
  }
}

function stopPolling() {
  if (state.pollTimer) {
    clearTimeout(state.pollTimer);
    state.pollTimer = null;
  }
}

function updateJobUI(job) {
  $('#buildEmpty')?.classList.add('hidden');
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
  const btn = $('#buildBtn');
  if (btn) {
    if (['narrating', 'rendering', 'queued'].includes(job.status)) {
      btn.disabled = true;
      const label = $('.btn-label', btn);
      if (label) {
        label.textContent =
          job.status === 'queued'
            ? 'Building video…'
            : job.status === 'narrating'
              ? 'Writing voiceover…'
              : `Rendering… ${job.progress ?? 0}%`;
      }
    } else {
      btn.disabled = false;
      const label = $('.btn-label', btn);
      if (label) label.textContent = 'Build video ✨';
    }
  }
}

async function startBuild() {
  hideAlert($('#buildError'));
  hideAlert($('#jobError'));
  const raw = $('#bPrompt').value.trim();
  const inspInput = $('#bInspiration').value.trim();
  let inspiration = state.inspiration;
  if (inspInput && !inspiration) {
    inspiration = await loadInspiration({quiet: true});
  }
  const sourceText = raw || inspiration?.title || inspInput;
  if (!sourceText) {
    toast('Describe the video you want first');
    $('#bPrompt').focus();
    return;
  }
  let promptText = sourceText;
  if (inspiration?.title && (!raw || /\b(similar|like this|same video|copy this)\b/i.test(raw))) {
    promptText = inspiration.title;
  }
  const prompt = cleanPrompt(promptText);
  if (!$('#bPrompt').value.trim()) $('#bPrompt').value = prompt;
  const inspirationContext = inspiration
    ? {
        url: inspiration.url || '',
        title: inspiration.title || '',
        author: inspiration.author || '',
        description: inspiration.description || '',
        keywords: Array.isArray(inspiration.keywords) ? inspiration.keywords : [],
        note: $('#bInspirationNote').value.trim(),
      }
    : null;
  const duration = Number($('#bDuration').value) || 60;
  const voice = $('#bVoice').value || 'af_bella';
  savePrefs();
  stopPolling();
  state.activeJobId = null;
  $('#resultPanel')?.classList.add('hidden');
  $('#buildEmpty')?.classList.add('hidden');
  $('#jobPanel')?.classList.remove('hidden');
  updateJobUI({status: 'queued', step: 'Writing script…', progress: 2, logs: ['Building: ' + prompt]});
  const btn = $('#buildBtn');
  setLoading(btn, true, 'Writing script…');
  try {
    const gen = await api('/api/generate', {
      method: 'POST',
      body: {
        brief: {idea: prompt, duration},
        researchContext: {
          niche: projectSummary(),
          ...(inspirationContext ? {inspiration: inspirationContext} : {}),
        },
        improve: true,
        improveLevel: 2,
      },
    });
    updateJobUI({
      status: 'queued',
      step: 'Starting voiceover + render…',
      progress: 5,
      logs: ['Script ready.', 'Starting render job…'],
    });
    const res = await api('/api/render', {
      method: 'POST',
      body: {
        episode: gen.episode,
        voice,
        speed: 1.05,
        description: gen.description || '',
        tags: Array.isArray(gen.tags) ? gen.tags : [],
      },
    });
    state.activeJobId = res.jobId;
    updateJobUI(res.job);
    pollJob(res.jobId);
  } catch (error) {
    showAlert($('#buildError'), error.message || 'Could not build the video.');
    $('#jobPanel')?.classList.add('hidden');
    $('#buildEmpty')?.classList.remove('hidden');
    setLoading(btn, false);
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
  const title = job?.title || 'Untitled video';
  const description = job?.description || '';
  const tags = Array.isArray(job?.tags) ? job.tags : [];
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
  $('#buildEmpty')?.classList.add('hidden');
  $('#resultPanel')?.classList.remove('hidden');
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
  const btn = $('#buildBtn');
  if (btn) {
    btn.disabled = false;
    const label = $('.btn-label', btn);
    if (label) label.textContent = 'Build video ✨';
  }
  loadRenders();
  toast('Video ready');
  setTimeout(() => $('#resultPanel')?.scrollIntoView({behavior: 'smooth', block: 'start'}), 80);
}

function onJobError(job) {
  stopPolling();
  state.activeJobId = null;
  $('#jobStep').textContent = job.step || 'Render failed';
  const errorEl = $('#jobError');
  if (errorEl) {
    errorEl.textContent = job.error || 'Render failed';
    errorEl.classList.remove('hidden');
  }
  const btn = $('#buildBtn');
  if (btn) {
    btn.disabled = false;
    const label = $('.btn-label', btn);
    if (label) label.textContent = 'Build video ✨';
  }
  toast(job.error || 'Build failed');
}

function renderRenders() {
  const list = $('#recentRenders');
  if (!list) return;
  const renders = Array.isArray(state.renders) ? state.renders : [];
  if (!renders.length) {
    list.innerHTML = '<p class="empty-hint">No videos yet. Your finished videos will appear here.</p>';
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

/* Events + init */
function bindEvents() {
  document.addEventListener('click', (event) => {
    const viewBtn = event.target.closest('[data-view]');
    if (viewBtn) showView(viewBtn.dataset.view);
  });

  /* Build */
  $('#buildForm').addEventListener('submit', (event) => {
    event.preventDefault();
    startBuild();
  });
  $('#bVoice')?.addEventListener('change', savePrefs);
  $('#bDuration')?.addEventListener('change', savePrefs);
  $('#savePromptBtn')?.addEventListener('click', saveCurrentPrompt);
  $('#loadInspirationBtn')?.addEventListener('click', () => loadInspiration());
  $('#bInspiration')?.addEventListener('input', () => {
    if (state.inspiration) clearInspirationPreview();
  });
  $('#savedPromptList')?.addEventListener('click', (event) => {
    const useBtn = event.target.closest('[data-use-saved-prompt]');
    if (useBtn) {
      useSavedPrompt(useBtn.dataset.useSavedPrompt);
      return;
    }
    const deleteBtn = event.target.closest('[data-delete-saved-prompt]');
    if (deleteBtn) deleteSavedPrompt(deleteBtn.dataset.deleteSavedPrompt);
  });
  $('#renderAgainBtn')?.addEventListener('click', () => {
    const video = $('#resultVideo');
    video?.pause();
    video?.removeAttribute('src');
    video?.load();
    $('#resultPanel')?.classList.add('hidden');
    $('#buildEmpty')?.classList.remove('hidden');
    $('#bPrompt')?.focus();
    window.scrollTo({top: 0, behavior: 'smooth'});
  });
  $('#copyUploadTitleBtn')?.addEventListener('click', () => {
    copyText($('#uploadTitle')?.textContent || '', 'Title copied');
  });
  $('#copyUploadDescBtn')?.addEventListener('click', () => {
    copyText($('#uploadDesc')?.textContent || '', 'Description copied');
  });
  $('#copyUploadTagsBtn')?.addEventListener('click', () => {
    copyText($('#uploadTags')?.textContent || '', 'Tags copied');
  });
  $('#refreshRendersBtn')?.addEventListener('click', loadRenders);

  /* Projects */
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
}

async function init() {
  bindEvents();
  restorePrefs();
  await refreshStatus();
  await loadProjects();
  updateActiveProjectUI();
  await Promise.all([loadPrompts(), loadRenders()]);

  if (state.status?.activeRenderId) {
    state.activeJobId = state.status.activeRenderId;
    showView('build', {scroll: false});
    $('#buildEmpty')?.classList.add('hidden');
    $('#jobPanel')?.classList.remove('hidden');
    pollJob(state.activeJobId);
  } else {
    showView('build', {scroll: false});
  }
}

init();
