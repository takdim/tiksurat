/**
 * Sidebar "Isian": scans variables from editor HTML, tracks X/Y filled count,
 * syncs input values in real time, and supports adding/clearing variables.
 */
import { normalizeVarKey } from './editor-setup.js';

function formatLabel(key) {
  return key
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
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
    getEditor()?.updateVariableValues(values);
    render();
    onValuesChange?.(values);
  });

  function setSchema(varsArray = [], initialValues = {}) {
    schemaMeta = new Map();
    for (const v of varsArray) {
      if (!v?.key) continue;
      schemaMeta.set(v.key, v);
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

  function render() {
    const fields = scanFromEditor();
    updateCounters(fields);

    const activeKey = document.activeElement?.getAttribute?.('data-field');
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
      const card = document.createElement('div');
      card.className = `p-3 rounded-lg border border-outline flex flex-col gap-2 ${
        isFilled ? 'bg-surface' : 'bg-surface-subtle'
      }`;

      card.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            ${
              isFilled
                ? '<span class="material-symbols-outlined text-success" style="font-size: 15px;">check_circle</span>'
                : ''
            }
            <label for="field-${f.key}" class="text-[12px] font-medium text-on-surface truncate">${f.label}</label>
          </div>
          <span class="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-surface-desk text-on-surface-muted tabular-nums">${f.count}×</span>
        </div>
        <input id="field-${f.key}" data-field="${f.key}" type="text" placeholder="${f.placeholder}"
          class="w-full px-2.5 py-1.5 rounded-md bg-surface border border-outline text-[12px] text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none" />
      `;

      const input = card.querySelector('input');
      input.value = val;
      input.addEventListener('input', (e) => {
        values[f.key] = e.target.value;
        getEditor()?.updateVariableValues(values);
        updateCounters(fields);
        onValuesChange?.(values);
      });

      listEl.appendChild(card);
    }

    if (activeKey) {
      const el = listEl.querySelector(`input[data-field="${activeKey}"]`);
      if (el) el.focus();
    }
  }

  return {
    render,
    setOpen,
    setSchema,
    getValues: () => ({ ...values }),
    addMeta: (key, placeholder) => {
      schemaMeta.set(key, { key, label: formatLabel(key), placeholder });
    },
  };
}
