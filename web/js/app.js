/**
 * TikSurat App Bootstrap:
 * - Auth PIN gate (when ADMIN_PIN is enabled and no valid doc token)
 * - Loads ?doc=<id>&token=<token> or ?template=<id> or default template
 * - Syncs Page Settings CSS variables & @page rules
 * - Handles Template Dropdown, File Menu, Save Draft, Save Template, & Print/PDF
 */
import { createLetterEditor, normalizeVarKey } from './editor-setup.js';
import { createIsianSidebar } from './sidebar-isian.js';
import { setupToolbar } from './toolbar.js';

const PAPER_DIMS = {
  a4: { label: 'A4', w: 210, h: 297 },
  f4: { label: 'F4', w: 215, h: 330 },
  letter: { label: 'Letter', w: 216, h: 279 },
};

const state = {
  docId: null,
  docToken: null,
  templateId: null,
  pageSettings: {
    paperSize: 'a4',
    orientation: 'portrait',
    margins: { top: 20, bottom: 20, left: 25, right: 25 },
    fontFamily: 'Times New Roman',
    fontSize: 12,
    headerText: '',
    footerText: '',
    showPageNumbers: false,
  },
  templates: [],
};

let editor = null;
let sidebar = null;
let toolbar = null;

const titleInput = document.getElementById('doc-title-input');
const saveStatusBadge = document.getElementById('save-status-badge');
const statusText = document.getElementById('status-text');
const dynamicPageStyle = document.getElementById('dynamic-page-style');

function apiHeaders(extra = {}) {
  const headers = { 'Content-Type': 'application/json', ...extra };
  if (state.docToken) headers['x-doc-token'] = state.docToken;
  return headers;
}

function applyPageSettings(ps) {
  state.pageSettings = { ...state.pageSettings, ...ps };
  const s = state.pageSettings;
  const dim = PAPER_DIMS[s.paperSize] || PAPER_DIMS.a4;
  const w = s.orientation === 'landscape' ? dim.h : dim.w;
  const h = s.orientation === 'landscape' ? dim.w : dim.h;

  const root = document.documentElement.style;
  root.setProperty('--paper-width', `${w}mm`);
  root.setProperty('--paper-height', `${h}mm`);
  root.setProperty('--margin-top', `${s.margins.top}mm`);
  root.setProperty('--margin-right', `${s.margins.right}mm`);
  root.setProperty('--margin-bottom', `${s.margins.bottom}mm`);
  root.setProperty('--margin-left', `${s.margins.left}mm`);
  root.setProperty('--paper-font', `"${s.fontFamily}", "Tinos", serif`);
  root.setProperty('--paper-font-size', `${s.fontSize}pt`);

  const pageNumberRule = s.showPageNumbers
    ? `
      @bottom-center {
        content: "Halaman " counter(page) " dari " counter(pages);
        font-family: "Inter", sans-serif;
        font-size: 9pt;
        color: #475569;
      }`
    : '';

  dynamicPageStyle.textContent = `
    @page {
      size: ${w}mm ${h}mm;
      margin: ${s.margins.top}mm ${s.margins.right}mm ${s.margins.bottom}mm ${s.margins.left}mm;${pageNumberRule}
    }
  `;
  updateStatusBar();
}

function updateStatusBar() {
  if (!editor) return;
  const text = (editor.getText() || '').trim();
  const words = text ? text.split(/\s+/).length : 0;
  const dim = PAPER_DIMS[state.pageSettings.paperSize] || PAPER_DIMS.a4;
  const pages = Math.max(1, document.querySelectorAll('.paper-sheet div[data-page-break="true"]').length + 1);
  statusText.textContent = `${pages} halaman · ${dim.label} · ${words} kata`;
}

async function fetchTemplates(q = '') {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  const res = await fetch(`/api/templates${qs}`);
  if (!res.ok) return [];
  const data = await res.json();
  state.templates = data.templates || [];
  renderTemplateDropdown();
  return state.templates;
}

function renderTemplateDropdown() {
  const container = document.getElementById('templat-list-container');
  container.innerHTML = '';

  const custom = state.templates.filter((t) => t.category !== 'builtin');
  const builtin = state.templates.filter((t) => t.category === 'builtin');

  const renderGroup = (title, items) => {
    if (items.length === 0) return;
    const sec = document.createElement('section');
    sec.className = 'flex flex-col gap-1';
    sec.innerHTML = `<h3 class="px-2 pt-1 text-[11px] font-semibold text-on-surface-muted uppercase tracking-wider">${title}</h3>`;

    for (const tpl of items) {
      const isActive = tpl.id === state.templateId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-full text-left px-2.5 py-2 rounded-md flex items-start justify-between gap-2 ${
        isActive ? 'bg-primary-container border border-primary' : 'hover:bg-surface-subtle'
      }`;
      const dim = PAPER_DIMS[tpl.pageSettings?.paperSize || 'a4'] || PAPER_DIMS.a4;
      const orient = tpl.pageSettings?.orientation === 'landscape' ? 'Lanskap' : 'Potret';
      btn.innerHTML = `
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="text-[13px] font-medium text-on-surface truncate">${tpl.name}</span>
            ${tpl.badge ? `<span class="px-1.5 py-0.5 rounded bg-primary text-on-primary text-[10px] font-semibold">${tpl.badge}</span>` : ''}
          </div>
          <p class="text-[11px] text-on-surface-muted mt-0.5">${dim.label} ${orient} · ${(tpl.variables || []).length} isian</p>
        </div>
        ${isActive ? '<span class="material-symbols-outlined text-primary" style="font-size:18px;">check</span>' : ''}
      `;
      btn.addEventListener('click', async () => {
        await loadTemplate(tpl.id);
        document.getElementById('templat-dropdown').classList.add('hidden');
      });
      sec.appendChild(btn);
    }
    container.appendChild(sec);
  };

  renderGroup('Templat Kustom / Buatan AI', custom);
  renderGroup('Templat Bawaan', builtin);

  if (state.templates.length === 0) {
    container.innerHTML = '<p class="p-3 text-center text-[12px] text-on-surface-muted">Tidak ada templat cocok.</p>';
  }
}

async function loadTemplate(templateId) {
  const res = await fetch(`/api/templates/${encodeURIComponent(templateId)}`);
  if (!res.ok) return;
  const data = await res.json();
  const tpl = data.template;
  state.templateId = tpl.id;
  state.docId = null;
  state.docToken = null;
  titleInput.value = tpl.name || 'Surat Baru';
  applyPageSettings(tpl.pageSettings || {});
  editor.setContent(tpl.html || '<p></p>');
  sidebar.setSchema(tpl.variables || [], {});
  renderTemplateDropdown();
  updateStatusBar();
}

async function loadDocument(docId, token) {
  const qs = token ? `?token=${encodeURIComponent(token)}` : '';
  const res = await fetch(`/api/documents/${encodeURIComponent(docId)}${qs}`);
  if (!res.ok) return false;
  const data = await res.json();
  const doc = data.document;
  state.docId = doc.id;
  state.docToken = token || null;
  state.templateId = doc.templateId || null;
  titleInput.value = doc.title || 'Surat';
  applyPageSettings(doc.pageSettings || {});
  editor.setContent(doc.html || '<p></p>');
  sidebar.setSchema(doc.variablesSchema || [], doc.variableValues || {});
  updateStatusBar();
  return true;
}

async function saveDraft() {
  saveStatusBadge.textContent = 'Menyimpan...';
  const res = await fetch('/api/documents', {
    method: 'POST',
    headers: apiHeaders(),
    body: JSON.stringify({
      docId: state.docId || undefined,
      templateId: state.templateId || undefined,
      title: titleInput.value.trim() || 'Surat Baru',
      html: editor.getHTML(),
      variables: sidebar.getValues(),
      pageSettings: state.pageSettings,
      token: state.docToken || undefined,
    }),
  });
  const data = await res.json();
  if (data.ok) {
    state.docId = data.docId;
    state.docToken = data.accessToken;
    const url = new URL(window.location.href);
    url.searchParams.set('doc', data.docId);
    url.searchParams.set('token', data.accessToken);
    url.searchParams.delete('template');
    window.history.replaceState({}, '', url.toString());
    saveStatusBadge.textContent = 'Tersimpan';
    setTimeout(() => (saveStatusBadge.textContent = ''), 2500);
  } else {
    saveStatusBadge.textContent = 'Gagal simpan';
  }
}

async function ensureAdminAuthIfRequired(hasDocLink) {
  if (hasDocLink) return true;
  const res = await fetch('/api/auth/status');
  const status = await res.json();
  if (!status.pinRequired || status.authenticated) return true;

  const pinModal = document.getElementById('pin-modal');
  const pinInput = document.getElementById('pin-input');
  const pinError = document.getElementById('pin-error');
  const pinBtn = document.getElementById('pin-submit-btn');

  pinModal.classList.remove('hidden');
  return new Promise((resolve) => {
    const attempt = async () => {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.value }),
      });
      if (r.ok) {
        pinModal.classList.add('hidden');
        resolve(true);
      } else {
        pinError.textContent = 'PIN salah, coba lagi.';
        pinError.classList.remove('hidden');
      }
    };
    pinBtn.addEventListener('click', attempt);
    pinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') attempt();
    });
  });
}

function setupModals() {
  // Page Setup Modal
  const psModal = document.getElementById('page-setup-modal');
  const openPs = () => {
    const s = state.pageSettings;
    document.getElementById('ps-paper-size').value = s.paperSize;
    document.getElementById('ps-margin-top').value = s.margins.top;
    document.getElementById('ps-margin-bottom').value = s.margins.bottom;
    document.getElementById('ps-margin-left').value = s.margins.left;
    document.getElementById('ps-margin-right').value = s.margins.right;
    document.getElementById('ps-font-family').value = s.fontFamily;
    document.getElementById('ps-font-size').value = s.fontSize;
    document.getElementById('ps-header-text').value = s.headerText || '';
    document.getElementById('ps-footer-text').value = s.footerText || '';
    document.getElementById('ps-page-numbers').checked = Boolean(s.showPageNumbers);
    syncOrientButtons(s.orientation);
    psModal.classList.remove('hidden');
  };

  let tempOrient = state.pageSettings.orientation;
  const syncOrientButtons = (orient) => {
    tempOrient = orient;
    const potret = document.getElementById('ps-orient-portrait');
    const lanskap = document.getElementById('ps-orient-landscape');
    potret.className = orient === 'portrait'
      ? 'py-1.5 rounded text-[12px] font-medium bg-primary text-on-primary'
      : 'py-1.5 rounded text-[12px] font-medium text-on-surface-muted';
    lanskap.className = orient === 'landscape'
      ? 'py-1.5 rounded text-[12px] font-medium bg-primary text-on-primary'
      : 'py-1.5 rounded text-[12px] font-medium text-on-surface-muted';
  };

  document.getElementById('ps-orient-portrait').addEventListener('click', () => syncOrientButtons('portrait'));
  document.getElementById('ps-orient-landscape').addEventListener('click', () => syncOrientButtons('landscape'));
  document.getElementById('page-setup-btn').addEventListener('click', openPs);
  document.getElementById('close-page-setup-btn').addEventListener('click', () => psModal.classList.add('hidden'));
  document.getElementById('cancel-page-setup-btn').addEventListener('click', () => psModal.classList.add('hidden'));
  document.getElementById('apply-page-setup-btn').addEventListener('click', () => {
    applyPageSettings({
      paperSize: document.getElementById('ps-paper-size').value,
      orientation: tempOrient,
      margins: {
        top: Number(document.getElementById('ps-margin-top').value) || 20,
        bottom: Number(document.getElementById('ps-margin-bottom').value) || 20,
        left: Number(document.getElementById('ps-margin-left').value) || 25,
        right: Number(document.getElementById('ps-margin-right').value) || 25,
      },
      fontFamily: document.getElementById('ps-font-family').value,
      fontSize: Number(document.getElementById('ps-font-size').value) || 12,
      headerText: document.getElementById('ps-header-text').value,
      footerText: document.getElementById('ps-footer-text').value,
      showPageNumbers: document.getElementById('ps-page-numbers').checked,
    });
    psModal.classList.add('hidden');
  });

  // Add Variable Modal
  const addVarModal = document.getElementById('add-var-modal');
  const openAddVar = () => {
    document.getElementById('new-var-key').value = '';
    document.getElementById('new-var-placeholder').value = '';
    addVarModal.classList.remove('hidden');
    document.getElementById('new-var-key').focus();
  };
  document.getElementById('add-isian-btn').addEventListener('click', openAddVar);
  document.getElementById('cancel-add-var-btn').addEventListener('click', () => addVarModal.classList.add('hidden'));
  document.getElementById('confirm-add-var-btn').addEventListener('click', () => {
    const key = normalizeVarKey(document.getElementById('new-var-key').value);
    const placeholder = document.getElementById('new-var-placeholder').value.trim();
    if (!key) return;
    sidebar.addMeta(key, placeholder);
    editor.insertVariable(key);
    sidebar.render();
    addVarModal.classList.add('hidden');
  });

  // Save Template Modal
  const saveTplModal = document.getElementById('save-tpl-modal');
  const openSaveTpl = () => {
    document.getElementById('save-tpl-name').value = titleInput.value.trim() || '';
    saveTplModal.classList.remove('hidden');
  };
  document.getElementById('quick-save-template-btn').addEventListener('click', openSaveTpl);
  document.getElementById('dropdown-save-template-btn').addEventListener('click', () => {
    document.getElementById('templat-dropdown').classList.add('hidden');
    openSaveTpl();
  });
  document.getElementById('cancel-save-tpl-btn').addEventListener('click', () => saveTplModal.classList.add('hidden'));
  document.getElementById('confirm-save-tpl-btn').addEventListener('click', async () => {
    const name = document.getElementById('save-tpl-name').value.trim();
    if (!name) return;
    const res = await fetch('/api/templates', {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({
        name,
        category: 'custom',
        html: editor.getHTML(),
        variables: sidebar.getSchema(),
        pageSettings: state.pageSettings,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      state.templateId = data.templateId;
      await fetchTemplates();
      saveTplModal.classList.add('hidden');
      saveStatusBadge.textContent = 'Templat disimpan';
      setTimeout(() => (saveStatusBadge.textContent = ''), 2500);
    }
  });

  return { openAddVar, openSaveTpl };
}

function setupInlineVariablePopover() {
  const popover = document.createElement('div');
  popover.id = 'var-inline-popover';
  popover.className = 'no-print hidden fixed z-50 w-80 max-w-[calc(100vw-24px)] bg-surface border border-outline rounded-lg shadow-xl overflow-hidden';
  document.body.appendChild(popover);

  const hidePopover = () => {
    popover.classList.add('hidden');
    popover.innerHTML = '';
  };

  const escapeText = (str = '') =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const mountEl = document.getElementById('editor-mount');
  mountEl.addEventListener('click', (e) => {
    const chip = e.target.closest?.('span[data-var]');
    if (!chip) {
      hidePopover();
      return;
    }

    const key = normalizeVarKey(chip.getAttribute('data-var') || '');
    if (!key) return;
    const meta = sidebar.getFieldMeta(key);
    if (!meta?.options?.length) {
      hidePopover();
      sidebar.focusField(key);
      return;
    }

    e.stopPropagation();
    const currentVal = sidebar.getValues()[key] || '';

    const listButtons = meta.options
      .map((opt, idx) => {
        const isSelected = currentVal === opt.value;
        const linkedSummary = opt.linked
          ? Object.entries(opt.linked)
              .map(([lk, lv]) => (lk.startsWith('nip') ? `NIP. ${lv}` : lv))
              .join(' · ')
          : '';
        return `
          <button type="button" data-opt-idx="${idx}"
            class="w-full text-left px-3 py-2 flex items-start justify-between gap-2 text-[12px] hover:bg-primary-container/60 ${
              isSelected ? 'bg-primary-container text-on-primary-container font-medium' : 'text-on-surface'
            }">
            <div class="min-w-0">
              <div class="truncate">${escapeText(opt.value)}</div>
              ${linkedSummary ? `<div class="text-[11px] text-on-surface-muted truncate">${escapeText(linkedSummary)}</div>` : ''}
            </div>
            ${isSelected ? '<span class="material-symbols-outlined text-primary shrink-0" style="font-size:16px;">check</span>' : ''}
          </button>`;
      })
      .join('');

    popover.innerHTML = `
      <div class="px-3 py-2 border-b border-outline bg-surface-subtle flex items-center justify-between gap-2">
        <span class="text-[12px] font-semibold text-on-surface truncate">Pilih ${escapeText(meta.label || key)}</span>
        <button type="button" data-popover-close class="text-on-surface-muted hover:text-on-surface">
          <span class="material-symbols-outlined" style="font-size:16px;">close</span>
        </button>
      </div>
      <div class="max-h-64 overflow-y-auto py-1 divide-y divide-outline/50">
        ${listButtons}
      </div>
      <div class="px-3 py-2 border-t border-outline bg-surface-subtle flex items-center justify-between gap-2 text-[11px]">
        <button type="button" data-popover-manual class="text-primary font-medium hover:underline">Ketik manual...</button>
        ${currentVal ? '<button type="button" data-popover-clear class="text-error hover:underline">Kosongkan</button>' : ''}
      </div>
    `;

    popover.querySelector('[data-popover-close]')?.addEventListener('click', hidePopover);
    popover.querySelector('[data-popover-manual]')?.addEventListener('click', () => {
      hidePopover();
      sidebar.focusField(key, { manual: true });
    });
    popover.querySelector('[data-popover-clear]')?.addEventListener('click', () => {
      sidebar.setFieldValue(key, '', { applyLinked: false, shouldRender: true });
      hidePopover();
    });
    popover.querySelectorAll('[data-opt-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opt = meta.options[Number(btn.getAttribute('data-opt-idx'))];
        if (opt) {
          sidebar.setFieldValue(key, opt.value, { applyLinked: true, shouldRender: true });
        }
        hidePopover();
      });
    });

    popover.classList.remove('hidden');
    const rect = chip.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - popRect.width - 12);
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= popRect.height + 12 || spaceBelow >= rect.top
      ? Math.min(rect.bottom + 6, window.innerHeight - popRect.height - 12)
      : Math.max(12, rect.top - popRect.height - 6);

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  });

  popover.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', hidePopover);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hidePopover();
  });
  document.getElementById('workspace-main')?.addEventListener('scroll', hidePopover);
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const docParam = params.get('doc');
  const tokenParam = params.get('token');
  const tplParam = params.get('template');

  await ensureAdminAuthIfRequired(Boolean(docParam && tokenParam));

  const blocksRes = await fetch('/api/blocks');
  const blocksData = blocksRes.ok ? await blocksRes.json() : { blocks: [] };

  sidebar = createIsianSidebar({
    getEditor: () => editor,
    onValuesChange: () => updateStatusBar(),
  });

  const { openAddVar, openSaveTpl } = setupModals();
  setupInlineVariablePopover();

  editor = await createLetterEditor({
    element: document.getElementById('editor-mount'),
    content: '<p></p>',
    onUpdate: () => {
      sidebar.render();
      updateStatusBar();
    },
    onSelectionUpdate: () => {
      toolbar?.syncToolbarState();
    },
  });

  toolbar = setupToolbar({
    getEditor: () => editor,
    blocks: blocksData.blocks || [],
    onOpenAddVar: openAddVar,
  });

  // Top menus
  const fileBtn = document.getElementById('file-menu-btn');
  const fileDrop = document.getElementById('file-dropdown');
  const tplBtn = document.getElementById('templat-menu-btn');
  const tplDrop = document.getElementById('templat-dropdown');

  fileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    tplDrop.classList.add('hidden');
    fileDrop.classList.toggle('hidden');
  });

  tplBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileDrop.classList.add('hidden');
    tplDrop.classList.toggle('hidden');
  });

  document.addEventListener('click', () => {
    fileDrop.classList.add('hidden');
    tplDrop.classList.add('hidden');
  });
  tplDrop.addEventListener('click', (e) => e.stopPropagation());

  document.getElementById('templat-search').addEventListener('input', (e) => {
    fetchTemplates(e.target.value);
  });

  // File menu actions
  fileDrop.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-action');
      fileDrop.classList.add('hidden');
      if (act === 'new-doc') {
        state.docId = null;
        state.docToken = null;
        state.templateId = null;
        titleInput.value = 'Surat Baru';
        editor.setContent('<p></p>');
        sidebar.setSchema([], {});
      } else if (act === 'save-draft') {
        saveDraft();
      } else if (act === 'save-template') {
        openSaveTpl();
      } else if (act === 'print-pdf') {
        window.print();
      }
    });
  });

  function sanitizeClientHtml(rawHtml) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(String(rawHtml), 'text/html');
    doc.querySelectorAll('script, style, iframe, object, embed, form, input, textarea, button').forEach((el) => el.remove());
    doc.querySelectorAll('*').forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();
        if (name.startsWith('on') || ((name === 'src' || name === 'href') && /^javascript:/i.test(val))) {
          el.removeAttribute(attr.name);
        }
      }
    });
    return doc.body.innerHTML;
  }

  document.getElementById('import-html-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    editor.setContent(sanitizeClientHtml(text));
    sidebar.render();
    updateStatusBar();
    e.target.value = '';
  });

  document.getElementById('print-pdf-btn').addEventListener('click', () => {
    window.print();
  });

  // Load initial content
  await fetchTemplates();
  if (docParam) {
    const loaded = await loadDocument(docParam, tokenParam);
    if (!loaded && state.templates[0]) {
      await loadTemplate(state.templates[0].id);
    }
  } else if (tplParam) {
    await loadTemplate(tplParam);
  } else if (state.templates.find((t) => t.id === 'surat-tugas-cfd')) {
    await loadTemplate('surat-tugas-cfd');
  } else if (state.templates[0]) {
    await loadTemplate(state.templates[0].id);
  }
}

init();
