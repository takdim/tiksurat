/**
 * Sidebar "Isian": scans variables from editor HTML, tracks X/Y filled count,
 * syncs input/dropdown values in real time (including linked fields), and supports
 * switching between preset dropdown options and manual text input.
 */
import { normalizeVarKey } from './editor-setup.js';

function formatLabel(key) {
  return key
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeOptions(rawOptions) {
  if (!Array.isArray(rawOptions)) return [];
  const out = [];
  for (const item of rawOptions) {
    if (typeof item === 'string') {
      const value = item.trim();
      if (value) out.push({ value, label: value });
    } else if (item && typeof item === 'object' && item.value) {
      const value = String(item.value).trim();
      if (!value) continue;
      const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : value;
      const opt = { value, label };
      if (item.linked && typeof item.linked === 'object') {
        opt.linked = { ...item.linked };
      }
      out.push(opt);
    }
  }
  return out;
}

export function createIsianSidebar({ getEditor, onValuesChange }) {
  const sidebar = document.getElementById('isian-sidebar');
  const toggleBtn = document.getElementById('toggle-isian-btn');
  const closeBtn = document.getElementById('close-isian-btn');
  const clearBtn = document.getElementById('clear-isian-btn');
  const pillLabel = document.getElementById('isian-pill-label');
  const badgeCount = document.getElementById('isian-badge-count');
  const listEl = document.getElementById('isian-fields-list');

  let values = {};
  let schemaMeta = new Map();
  const manualKeys = new Set();

  function setOpen(isOpen) {
    sidebar.classList.toggle('hidden', !isOpen);
    toggleBtn.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
    toggleBtn.classList.toggle('bg-primary-container', isOpen);
    toggleBtn.classList.toggle('text-on-primary-container', isOpen);
    toggleBtn.classList.toggle('border-primary', isOpen);
    toggleBtn.classList.toggle('bg-surface', !isOpen);
    toggleBtn.classList.toggle('text-on-surface-muted', !isOpen);
    toggleBtn.classList.toggle('border-outline', !isOpen);
  }

  toggleBtn.addEventListener('click', () => {
    setOpen(sidebar.classList.contains('hidden'));
  });
  closeBtn.addEventListener('click', () => setOpen(false));

  clearBtn.addEventListener('click', () => {
    values = {};
    manualKeys.clear();
    getEditor()?.updateVariableValues(values);
    render();
    onValuesChange?.(values);
  });

  function setSchema(varsArray = [], initialValues = {}) {
    schemaMeta = new Map();
    manualKeys.clear();
    for (const v of varsArray) {
      if (!v?.key) continue;
      schemaMeta.set(v.key, {
        ...v,
        options: normalizeOptions(v.options),
      });
    }
    values = { ...(initialValues || {}) };
    render();
  }

  function scanFromEditor() {
    const editor = getEditor();
    if (!editor) return [];
    const container = document.createElement('div');
    container.innerHTML = editor.getHTML();

    const counts = new Map();
    const order = [];
    container.querySelectorAll('[data-var]').forEach((el) => {
      const key = normalizeVarKey(el.getAttribute('data-var') || '');
      if (!key) return;
      if (!counts.has(key)) {
        counts.set(key, 0);
        order.push(key);
      }
      counts.set(key, counts.get(key) + 1);

      const emptyLabel = el.getAttribute('data-empty-label') || `[${key}]`;
      const txt = (el.textContent || '').trim();
      if (txt && txt !== emptyLabel && !values[key]) {
        values[key] = txt;
      }
    });

    return order.map((key) => {
      const meta = schemaMeta.get(key) || {};
      return {
        key,
        label: meta.label || formatLabel(key),
        placeholder: meta.placeholder || `mis. ${formatLabel(key)}`,
        options: normalizeOptions(meta.options),
        count: counts.get(key) || 1,
      };
    });
  }

  function updateCounters(fields) {
    const total = fields.length;
    const filled = fields.filter((f) => (values[f.key] || '').trim().length > 0).length;
    pillLabel.textContent = `Isian (${filled}/${total})`;
    badgeCount.textContent = `${filled}/${total} terisi`;
  }

  function setFieldValue(key, val, { applyLinked = true, shouldRender = true } = {}) {
    const cleanVal = val === null || val === undefined ? '' : String(val);
    values[key] = cleanVal;

    if (applyLinked && cleanVal) {
      const meta = schemaMeta.get(key);
      const matched = meta?.options?.find((opt) => opt.value === cleanVal);
      if (matched?.linked) {
        for (const [linkedKey, linkedVal] of Object.entries(matched.linked)) {
          manualKeys.delete(linkedKey);
          values[linkedKey] = linkedVal;
        }
      }
    }

    getEditor()?.updateVariableValues(values);
    if (shouldRender) {
      render();
    }
    onValuesChange?.(values);
  }

  function render() {
    const fields = scanFromEditor();
    updateCounters(fields);

    const activeEl = document.activeElement;
    const activeKey = activeEl?.getAttribute?.('data-field');
    const selStart = activeEl?.tagName === 'INPUT' ? activeEl.selectionStart : null;
    const selEnd = activeEl?.tagName === 'INPUT' ? activeEl.selectionEnd : null;
    listEl.innerHTML = '';

    if (fields.length === 0) {
      listEl.innerHTML = `
        <div class="p-4 text-center text-[12px] text-on-surface-muted border border-dashed border-outline rounded-lg">
          Belum ada variabel di surat. Ketik <code>[nama_var]</code> atau klik tombol <strong>{ }</strong> di toolbar.
        </div>`;
      return;
    }

    for (const f of fields) {
      const val = values[f.key] || '';
      const isFilled = val.trim().length > 0;
      const hasOptions = f.options.length > 0;
      const matchesOption = hasOptions && f.options.some((opt) => opt.value === val);
      const isManualMode = hasOptions && (manualKeys.has(f.key) || (isFilled && !matchesOption));

      const card = document.createElement('div');
      card.className = `p-3 rounded-lg border border-outline flex flex-col gap-2 ${
        isFilled ? 'bg-surface' : 'bg-surface-subtle'
      }`;

      const headerHtml = `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            ${
              isFilled
                ? '<span class="material-symbols-outlined text-success" style="font-size: 15px;">check_circle</span>'
                : ''
            }
            <label for="field-${escapeHtml(f.key)}" class="text-[12px] font-medium text-on-surface truncate">${escapeHtml(f.label)}</label>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            ${
              isManualMode
                ? `<button type="button" data-back-dropdown="${escapeHtml(f.key)}" class="text-[11px] font-medium text-primary hover:underline px-1">Daftar</button>`
                : ''
            }
            <span class="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-surface-desk text-on-surface-muted tabular-nums">${f.count}×</span>
          </div>
        </div>`;

      if (hasOptions && !isManualMode) {
        const optionTags = [
          `<option value="">-- Pilih ${escapeHtml(f.label)} --</option>`,
          ...f.options.map(
            (opt) =>
              `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`
          ),
          '<option value="__manual__">✎ Ketik manual...</option>',
        ].join('');

        card.innerHTML = `
          ${headerHtml}
          <select id="field-${escapeHtml(f.key)}" data-field="${escapeHtml(f.key)}"
            class="w-full px-2.5 py-1.5 rounded-md bg-surface border border-outline text-[12px] text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none">
            ${optionTags}
          </select>
        `;

        const select = card.querySelector('select');
        select.value = matchesOption ? val : '';
        select.addEventListener('change', (e) => {
          if (e.target.value === '__manual__') {
            manualKeys.add(f.key);
            render();
            const inputEl = listEl.querySelector(`input[data-field="${f.key}"]`);
            if (inputEl) inputEl.focus();
            return;
          }
          setFieldValue(f.key, e.target.value, { applyLinked: true, shouldRender: true });
        });
      } else {
        card.innerHTML = `
          ${headerHtml}
          <input id="field-${escapeHtml(f.key)}" data-field="${escapeHtml(f.key)}" type="text" placeholder="${escapeHtml(f.placeholder)}"
            class="w-full px-2.5 py-1.5 rounded-md bg-surface border border-outline text-[12px] text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none" />
        `;

        const input = card.querySelector('input');
        input.value = val;
        input.addEventListener('input', (e) => {
          setFieldValue(f.key, e.target.value, { applyLinked: false, shouldRender: false });
          updateCounters(fields);
        });

        const backBtn = card.querySelector(`[data-back-dropdown="${f.key}"]`);
        if (backBtn) {
          backBtn.addEventListener('click', () => {
            manualKeys.delete(f.key);
            if (values[f.key] && !f.options.some((opt) => opt.value === values[f.key])) {
              values[f.key] = '';
              getEditor()?.updateVariableValues(values);
              onValuesChange?.(values);
            }
            render();
            const selEl = listEl.querySelector(`select[data-field="${f.key}"]`);
            if (selEl) selEl.focus();
          });
        }
      }

      listEl.appendChild(card);
    }

    if (activeKey) {
      const el = listEl.querySelector(`[data-field="${activeKey}"]`);
      if (el) {
        el.focus();
        if (el.tagName === 'INPUT' && selStart !== null && selEnd !== null) {
          try {
            el.setSelectionRange(selStart, selEnd);
          } catch {
            // ignore non-selectable input states
          }
        }
      }
    }
  }

  function focusField(key, { manual = false } = {}) {
    setOpen(true);
    if (manual) {
      manualKeys.add(key);
      render();
    }
    const el = listEl.querySelector(`[data-field="${key}"]`);
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
      el.focus();
    }
  }

  return {
    render,
    setOpen,
    setSchema,
    setFieldValue,
    focusField,
    getValues: () => ({ ...values }),
    getFieldMeta: (key) => schemaMeta.get(key) || null,
    getSchema: () => Array.from(schemaMeta.values()),
    addMeta: (key, placeholder) => {
      schemaMeta.set(key, { key, label: formatLabel(key), placeholder });
    },
  };
}
