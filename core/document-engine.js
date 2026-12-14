import { JSDOM } from 'jsdom';
import createDOMPurify from 'dompurify';

const { window } = new JSDOM('');
const DOMPurify = createDOMPurify(window);

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
  'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'hr',
  'div', 'span', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'colgroup', 'col',
  'img', 'blockquote', 'pre', 'code', 'sub', 'sup', 'header', 'footer', 'section',
];

const ALLOWED_ATTR = [
  'class', 'style', 'data-var', 'data-empty-label', 'data-border', 'data-layout',
  'data-page-break', 'data-block', 'data-colwidth',
  'colspan', 'rowspan', 'src', 'alt', 'width', 'height', 'align', 'valign',
];

const SAFE_IMAGE_SRC_RE = /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpeg|jpg|gif|webp);base64,)/i;

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'IMG') {
    const src = node.getAttribute('src') || '';
    if (!SAFE_IMAGE_SRC_RE.test(src)) {
      node.removeAttribute('src');
    }
  }
  if (node.hasAttribute('style')) {
    const style = node.getAttribute('style') || '';
    if (/expression\s*\(|javascript:|url\s*\(/i.test(style)) {
      node.removeAttribute('style');
    }
  }
});

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHtml(html = '') {
  return DOMPurify.sanitize(String(html), {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'button'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus'],
  });
}

export function isValidId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
}

export function slugifyId(text = '') {
  const slug = String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || `item-${Date.now()}`;
}

export function normalizeVariableKey(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

export function formatVariableLabel(key = '') {
  return String(key)
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Converts plain [var] and {{var}} markers outside existing data-var spans
 * into canonical <span data-var="key" data-empty-label="[key]">[key]</span> nodes.
 */
export function normalizeVariableSyntax(html = '') {
  const dom = new JSDOM(`<body>${sanitizeHtml(html)}</body>`);
  const doc = dom.window.document;

  const walker = doc.createTreeWalker(doc.body, dom.window.NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let current;
  while ((current = walker.nextNode())) {
    if (current.parentElement && current.parentElement.closest('[data-var]')) {
      continue;
    }
    if (/(\[[a-zA-Z0-9_ -]+\]|\{\{[a-zA-Z0-9_ -]+\}\})/.test(current.nodeValue || '')) {
      textNodes.push(current);
    }
  }

  for (const textNode of textNodes) {
    const text = textNode.nodeValue || '';
    const fragment = doc.createDocumentFragment();
    const regex = /(?:\[([a-zA-Z0-9_ -]+)\]|\{\{([a-zA-Z0-9_ -]+)\}\})/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        fragment.appendChild(doc.createTextNode(text.slice(lastIndex, match.index)));
      }
      const key = normalizeVariableKey(match[1] || match[2]);
      if (key) {
        const span = doc.createElement('span');
        span.setAttribute('data-var', key);
        span.setAttribute('data-empty-label', `[${key}]`);
        span.textContent = `[${key}]`;
        fragment.appendChild(span);
      } else {
        fragment.appendChild(doc.createTextNode(match[0]));
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      fragment.appendChild(doc.createTextNode(text.slice(lastIndex)));
    }
    textNode.parentNode.replaceChild(fragment, textNode);
  }

  return doc.body.innerHTML;
}

/**
 * Normalizes optional dropdown choices for a variable: [{ value, label, linked? }].
 */
export function normalizeVariableOptions(rawOptions) {
  if (!Array.isArray(rawOptions)) return [];
  const normalized = [];
  for (const item of rawOptions) {
    if (typeof item === 'string') {
      const value = item.trim();
      if (!value) continue;
      normalized.push({ value, label: value });
    } else if (item && typeof item === 'object') {
      const value = item.value === null || item.value === undefined ? '' : String(item.value).trim();
      if (!value) continue;
      const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : value;
      const opt = { value, label };
      if (item.linked && typeof item.linked === 'object') {
        const linked = {};
        for (const [rawK, rawV] of Object.entries(item.linked)) {
          const k = normalizeVariableKey(rawK);
          if (!k) continue;
          const v = rawV === null || rawV === undefined ? '' : String(rawV).trim();
          if (v) linked[k] = v;
        }
        if (Object.keys(linked).length > 0) {
          opt.linked = linked;
        }
      }
      normalized.push(opt);
    }
  }
  return normalized;
}

/**
 * Scans all variables in HTML and merges optional metadata (label, placeholder, description, options).
 */
export function scanVariables(html = '', existingMeta = []) {
  const normalized = normalizeVariableSyntax(html);
  const dom = new JSDOM(`<body>${normalized}</body>`);
  const doc = dom.window.document;

  const metaMap = new Map();
  if (Array.isArray(existingMeta)) {
    for (const item of existingMeta) {
      if (!item) continue;
      const key = normalizeVariableKey(typeof item === 'string' ? item : item.key || item.name);
      if (!key) continue;
      metaMap.set(key, typeof item === 'string' ? { key } : { ...item, key });
    }
  }

  const counts = new Map();
  const order = [];
  doc.querySelectorAll('[data-var]').forEach((el) => {
    const key = normalizeVariableKey(el.getAttribute('data-var') || '');
    if (!key) return;
    if (!counts.has(key)) {
      counts.set(key, 0);
      order.push(key);
    }
    counts.set(key, counts.get(key) + 1);
  });

  // Include any metadata-only variables at the end if not yet in HTML
  for (const key of metaMap.keys()) {
    if (!counts.has(key)) {
      counts.set(key, 0);
      order.push(key);
    }
  }

  return order.map((key) => {
    const meta = metaMap.get(key) || {};
    const options = normalizeVariableOptions(meta.options);
    const entry = {
      key,
      label: meta.label || formatVariableLabel(key),
      placeholder: meta.placeholder || `mis. ${formatVariableLabel(key)}`,
      description: meta.description || '',
      count: counts.get(key) || 0,
    };
    if (options.length > 0) {
      entry.options = options;
    }
    return entry;
  });
}

/**
 * Forces all variable nodes in a template to empty placeholder state ([key]).
 */
export function enforceEmptyTemplate(html = '') {
  const normalized = normalizeVariableSyntax(html);
  const dom = new JSDOM(`<body>${normalized}</body>`);
  const doc = dom.window.document;

  doc.querySelectorAll('[data-var]').forEach((el) => {
    const key = normalizeVariableKey(el.getAttribute('data-var') || '');
    if (!key) return;
    const emptyLabel = `[${key}]`;
    el.setAttribute('data-var', key);
    el.setAttribute('data-empty-label', emptyLabel);
    el.textContent = emptyLabel;
  });

  return doc.body.innerHTML;
}

/**
 * Substitutes variable values into HTML and reports filled/missing stats.
 */
export function applyVariablesToHtml(html = '', variables = {}) {
  const normalized = normalizeVariableSyntax(html);
  const dom = new JSDOM(`<body>${normalized}</body>`);
  const doc = dom.window.document;

  const cleanValues = {};
  if (variables && typeof variables === 'object') {
    for (const [rawKey, rawVal] of Object.entries(variables)) {
      const key = normalizeVariableKey(rawKey);
      if (!key) continue;
      const val = rawVal === null || rawVal === undefined ? '' : String(rawVal).trim();
      cleanValues[key] = val;
    }
  }

  const seenKeys = new Set();
  const missingSet = new Set();
  const filledSet = new Set();

  doc.querySelectorAll('[data-var]').forEach((el) => {
    const key = normalizeVariableKey(el.getAttribute('data-var') || '');
    if (!key) return;
    seenKeys.add(key);
    const emptyLabel = el.getAttribute('data-empty-label') || `[${key}]`;
    const val = cleanValues[key];
    if (val) {
      el.textContent = val;
      el.setAttribute('data-filled', 'true');
      filledSet.add(key);
    } else {
      el.textContent = emptyLabel;
      el.removeAttribute('data-filled');
      missingSet.add(key);
    }
  });

  return {
    html: doc.body.innerHTML,
    totalVariables: seenKeys.size,
    filledCount: filledSet.size,
    missingVariables: Array.from(missingSet),
    normalizedValues: cleanValues,
  };
}

export const PAPER_DIMENSIONS = {
  a4: { label: 'A4', widthMm: 210, heightMm: 297 },
  f4: { label: 'F4', widthMm: 215, heightMm: 330 },
  letter: { label: 'Letter', widthMm: 216, heightMm: 279 },
};

const ALLOWED_FONTS = [
  'Times New Roman',
  'Arial',
  'Calibri',
  'Georgia',
  'Courier New',
];

export function normalizePageSettings(input = {}) {
  const paperSize = PAPER_DIMENSIONS[input.paperSize] ? input.paperSize : 'a4';
  const orientation = input.orientation === 'landscape' ? 'landscape' : 'portrait';
  const clampMargin = (v, def) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    return Math.min(100, Math.max(0, Math.round(n * 10) / 10));
  };
  const m = input.margins || {};
  const margins = {
    top: clampMargin(m.top, 20),
    bottom: clampMargin(m.bottom, 20),
    left: clampMargin(m.left, 25),
    right: clampMargin(m.right, 25),
  };
  const fontFamily = ALLOWED_FONTS.includes(input.fontFamily)
    ? input.fontFamily
    : 'Times New Roman';
  const rawSize = Number(input.fontSize);
  const fontSize = Number.isFinite(rawSize)
    ? Math.min(24, Math.max(8, Math.round(rawSize)))
    : 12;

  return {
    paperSize,
    orientation,
    margins,
    fontFamily,
    fontSize,
    headerText: typeof input.headerText === 'string' ? input.headerText.slice(0, 200) : '',
    footerText: typeof input.footerText === 'string' ? input.footerText.slice(0, 200) : '',
    showPageNumbers: Boolean(input.showPageNumbers),
  };
}
