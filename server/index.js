import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';

import {
  PAPER_DIMENSIONS,
  applyVariablesToHtml,
  enforceEmptyTemplate,
  escapeHtml,
  isValidId,
  normalizePageSettings,
  sanitizeHtml,
  scanVariables,
  slugifyId,
} from '../core/document-engine.js';
import { BLOCK_SNIPPETS } from '../core/block-snippets.js';
import { closePdfBrowser, renderDocumentPdf } from './pdf-renderer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const TEMPLATES_DIR = path.join(DATA_DIR, 'templates');
const DRAFTS_DIR = path.join(DATA_DIR, 'drafts');
const WEB_DIR = path.join(ROOT_DIR, 'web');

const PORT = Number(process.env.PORT || 3000);
const BASE_URL = (process.env.BASE_URL || `http://127.0.0.1:${PORT}`).replace(/\/+$/, '');
const API_KEY = process.env.API_KEY || '';
const ADMIN_PIN = process.env.ADMIN_PIN || '';
const COOKIE_SECRET = process.env.COOKIE_SECRET || crypto.randomBytes(24).toString('hex');
const INTERNAL_PRINT_TOKEN = crypto.randomBytes(24).toString('hex');

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

function signSession(payload) {
  const sig = crypto.createHmac('sha256', COOKIE_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySession(token) {
  if (!token || typeof token !== 'string') return false;
  const idx = token.lastIndexOf('.');
  if (idx === -1) return false;
  const payload = token.slice(0, idx);
  const expected = signSession(payload);
  return timingSafeEqualStr(token, expected);
}

function safeResolve(dir, id) {
  if (!isValidId(id)) return null;
  const target = path.resolve(dir, `${id}.json`);
  if (!target.startsWith(dir + path.sep)) return null;
  return target;
}

async function readJsonFile(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

async function writeJsonFile(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

async function listTemplatesFromDisk() {
  await fs.mkdir(TEMPLATES_DIR, { recursive: true });
  const files = await fs.readdir(TEMPLATES_DIR);
  const items = [];
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    try {
      const tpl = await readJsonFile(path.join(TEMPLATES_DIR, file));
      items.push(tpl);
    } catch {
      // skip malformed file
    }
  }
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

function hasValidApiKey(req) {
  if (!API_KEY) return false;
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return false;
  const token = auth.slice(7).trim();
  return timingSafeEqualStr(token, API_KEY);
}

function hasValidAdminSession(req) {
  const cookies = parseCookies(req);
  return verifySession(cookies.tiksurat_session);
}

function isSameOriginBrowser(req) {
  // When no API_KEY is configured, local dev allows direct requests
  if (!API_KEY) return true;
  if (hasValidApiKey(req)) return true;
  if (hasValidAdminSession(req)) return true;
  return false;
}

function requireApiAuth(req, res, next) {
  if (isSameOriginBrowser(req)) return next();
  return res.status(401).json({
    ok: false,
    error: 'UNAUTHORIZED',
    message: 'Sertakan header Authorization: Bearer <API_KEY> atau login sebagai admin.',
  });
}

function buildPageCss(pageSettings) {
  const ps = normalizePageSettings(pageSettings);
  const dim = PAPER_DIMENSIONS[ps.paperSize] || PAPER_DIMENSIONS.a4;
  const widthMm = ps.orientation === 'landscape' ? dim.heightMm : dim.widthMm;
  const heightMm = ps.orientation === 'landscape' ? dim.widthMm : dim.heightMm;

  const pageNumberRule = ps.showPageNumbers
    ? `
      @bottom-center {
        content: "Halaman " counter(page) " dari " counter(pages);
        font-family: "Inter", sans-serif;
        font-size: 9pt;
        color: #475569;
      }`
    : '';

  return `
    @page {
      size: ${widthMm}mm ${heightMm}mm;
      margin: ${ps.margins.top}mm ${ps.margins.right}mm ${ps.margins.bottom}mm ${ps.margins.left}mm;${pageNumberRule}
    }
    :root {
      --paper-width: ${widthMm}mm;
      --paper-height: ${heightMm}mm;
      --margin-top: ${ps.margins.top}mm;
      --margin-right: ${ps.margins.right}mm;
      --margin-bottom: ${ps.margins.bottom}mm;
      --margin-left: ${ps.margins.left}mm;
      --paper-font: "${ps.fontFamily}", "Tinos", serif;
      --paper-font-size: ${ps.fontSize}pt;
    }
  `;
}

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.json({ limit: '25mb' }));

  // Health & AI Discovery Schema
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'tiksurat',
      version: '2.0.0',
      authRequired: Boolean(API_KEY),
      adminPinEnabled: Boolean(ADMIN_PIN),
    });
  });

  app.get('/api/schema', (req, res) => {
    res.json({
      ok: true,
      name: 'TikSurat API v2.0',
      variableSyntax: ['[nama_variabel]', '{{nama_variabel}}'],
      paperSizes: Object.keys(PAPER_DIMENSIONS),
      endpoints: [
        { method: 'GET', path: '/api/templates', query: ['q', 'category'] },
        { method: 'GET', path: '/api/templates/:id' },
        { method: 'POST', path: '/api/templates', body: ['id?', 'name', 'category?', 'html', 'variables?', 'pageSettings?'] },
        { method: 'GET', path: '/api/documents/:id', query: ['token?'] },
        { method: 'POST', path: '/api/documents', body: ['docId?', 'templateId?', 'title?', 'variables?', 'html?', 'pageSettings?'] },
        { method: 'GET', path: '/api/documents/:id/pdf', query: ['token?'] },
        { method: 'GET', path: '/api/blocks' },
      ],
    });
  });

  // Admin PIN login endpoint (for Web UI when ADMIN_PIN is configured)
  app.post('/api/auth/login', (req, res) => {
    if (!ADMIN_PIN) {
      return res.json({ ok: true, required: false });
    }
    const pin = String(req.body?.pin || '');
    if (!timingSafeEqualStr(pin, ADMIN_PIN)) {
      return res.status(401).json({ ok: false, error: 'INVALID_PIN', message: 'PIN salah.' });
    }
    const sessionToken = signSession(`admin:${Date.now()}`);
    res.setHeader(
      'Set-Cookie',
      `tiksurat_session=${encodeURIComponent(sessionToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`
    );
    return res.json({ ok: true });
  });

  app.get('/api/auth/status', (req, res) => {
    // Issue a signed HttpOnly UI session cookie automatically when ADMIN_PIN is not set
    if (!ADMIN_PIN && !hasValidAdminSession(req)) {
      const sessionToken = signSession(`ui:${Date.now()}`);
      res.setHeader(
        'Set-Cookie',
        `tiksurat_session=${encodeURIComponent(sessionToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`
      );
    }
    res.json({
      ok: true,
      pinRequired: Boolean(ADMIN_PIN),
      authenticated: !ADMIN_PIN || hasValidAdminSession(req),
    });
  });

  app.get('/api/blocks', (req, res) => {
    res.json({ ok: true, blocks: BLOCK_SNIPPETS });
  });

  // 1. GET /api/templates
  app.get('/api/templates', requireApiAuth, async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();

    let templates = await listTemplatesFromDisk();
    if (q) {
      templates = templates.filter(
        (t) =>
          (t.name || '').toLowerCase().includes(q) ||
          (t.id || '').toLowerCase().includes(q)
      );
    }
    if (category) {
      templates = templates.filter((t) => (t.category || '').toLowerCase() === category);
    }

    res.json({
      ok: true,
      count: templates.length,
      templates: templates.map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category || 'custom',
        badge: t.badge || null,
        variables: t.variables || [],
        pageSettings: normalizePageSettings(t.pageSettings),
        updatedAt: t.updatedAt,
      })),
    });
  });

  // GET /api/templates/:id (for Web Editor & AI inspection)
  app.get('/api/templates/:id', requireApiAuth, async (req, res) => {
    const filePath = safeResolve(TEMPLATES_DIR, req.params.id);
    if (!filePath) {
      return res.status(400).json({ ok: false, error: 'INVALID_ID', message: 'ID templat tidak valid.' });
    }
    try {
      const tpl = await readJsonFile(filePath);
      return res.json({ ok: true, template: tpl });
    } catch {
      return res.status(404).json({ ok: false, error: 'TEMPLATE_NOT_FOUND', message: 'Templat tidak ditemukan.' });
    }
  });

  // 2. POST /api/templates (always enforces empty variable values)
  app.post('/api/templates', requireApiAuth, async (req, res) => {
    const { id, name, category, badge, html, variables, pageSettings } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'Field "name" wajib diisi.',
      });
    }
    if (!html || typeof html !== 'string') {
      return res.status(400).json({
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'Field "html" wajib diisi.',
      });
    }

    const templateId = id ? String(id).trim() : slugifyId(name);
    const filePath = safeResolve(TEMPLATES_DIR, templateId);
    if (!filePath) {
      return res.status(400).json({
        ok: false,
        error: 'INVALID_ID',
        message: 'ID templat hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_).',
      });
    }

    const sanitized = sanitizeHtml(html);
    const emptyHtml = enforceEmptyTemplate(sanitized);
    const scannedVars = scanVariables(emptyHtml, variables);
    const normalizedSettings = normalizePageSettings(pageSettings);

    const record = {
      id: templateId,
      name: name.trim().slice(0, 120),
      category: category === 'builtin' ? 'builtin' : 'custom',
      badge: badge || (category === 'builtin' ? null : 'AI'),
      pageSettings: normalizedSettings,
      variables: scannedVars,
      html: emptyHtml,
      updatedAt: new Date().toISOString(),
    };

    await writeJsonFile(filePath, record);

    return res.json({
      ok: true,
      templateId,
      editTemplateUrl: `${BASE_URL}/?template=${encodeURIComponent(templateId)}`,
      variables: scannedVars,
      pageSettings: normalizedSettings,
    });
  });

  // Helper: verify doc access via API Key, Admin Session, or doc accessToken
  async function loadAuthorizedDraft(req, docId) {
    const filePath = safeResolve(DRAFTS_DIR, docId);
    if (!filePath) return { errorStatus: 400, error: 'INVALID_ID', message: 'ID dokumen tidak valid.' };

    let draft;
    try {
      draft = await readJsonFile(filePath);
    } catch {
      return { errorStatus: 404, error: 'DOCUMENT_NOT_FOUND', message: 'Draf surat tidak ditemukan.' };
    }

    const token = String(req.query.token || req.headers['x-doc-token'] || '');
    const internalToken = String(req.query.internalToken || '');

    const authorized =
      isSameOriginBrowser(req) ||
      (token && timingSafeEqualStr(token, draft.accessToken)) ||
      (internalToken && timingSafeEqualStr(internalToken, INTERNAL_PRINT_TOKEN));

    if (!authorized) {
      return { errorStatus: 401, error: 'UNAUTHORIZED', message: 'Token dokumen atau API key tidak valid.' };
    }

    return { draft, filePath };
  }

  app.get('/api/documents/:id', async (req, res) => {
    const result = await loadAuthorizedDraft(req, req.params.id);
    if (result.error) {
      return res.status(result.errorStatus).json({ ok: false, error: result.error, message: result.message });
    }
    const { accessToken, ...safeDraft } = result.draft;
    return res.json({ ok: true, document: safeDraft });
  });

  // 3. POST /api/documents (create or update draft from templateId + variables, or direct html)
  app.post('/api/documents', async (req, res) => {
    const { docId, templateId, title, variables, html: customHtml, pageSettings } = req.body || {};

    // Allow update if user has valid doc token, otherwise require API/admin auth
    let existingDraft = null;
    const requestedDocId = docId ? String(docId).trim() : `doc-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    const draftPath = safeResolve(DRAFTS_DIR, requestedDocId);
    if (!draftPath) {
      return res.status(400).json({ ok: false, error: 'INVALID_ID', message: 'docId tidak valid.' });
    }

    try {
      existingDraft = await readJsonFile(draftPath);
    } catch {
      existingDraft = null;
    }

    const providedDocToken = String(req.query.token || req.headers['x-doc-token'] || req.body?.token || '');
    const hasDocAuth = existingDraft && providedDocToken && timingSafeEqualStr(providedDocToken, existingDraft.accessToken);
    if (!isSameOriginBrowser(req) && !hasDocAuth) {
      return res.status(401).json({
        ok: false,
        error: 'UNAUTHORIZED',
        message: 'Sertakan header Authorization: Bearer <API_KEY> atau token dokumen yang valid.',
      });
    }

    let sourceHtml = '';
    let sourceVarsMeta = [];
    let sourceSettings = existingDraft?.pageSettings || {};
    let resolvedTemplateId = templateId || existingDraft?.templateId || null;
    let resolvedTitle = typeof title === 'string' && title.trim() ? title.trim() : existingDraft?.title || 'Surat Baru';

    if (templateId && !customHtml) {
      const tplPath = safeResolve(TEMPLATES_DIR, String(templateId));
      if (!tplPath) {
        return res.status(400).json({ ok: false, error: 'INVALID_TEMPLATE_ID', message: 'templateId tidak valid.' });
      }
      try {
        const tpl = await readJsonFile(tplPath);
        sourceHtml = tpl.html || '';
        sourceVarsMeta = tpl.variables || [];
        sourceSettings = tpl.pageSettings || {};
        if (!title) resolvedTitle = tpl.name || resolvedTitle;
      } catch {
        const available = (await listTemplatesFromDisk()).map((t) => t.id);
        return res.status(404).json({
          ok: false,
          error: 'TEMPLATE_NOT_FOUND',
          message: `Templat "${templateId}" tidak ditemukan.`,
          hint: available.length ? `Templat tersedia: ${available.join(', ')}` : 'Belum ada templat tersimpan.',
        });
      }
    } else if (typeof customHtml === 'string') {
      sourceHtml = sanitizeHtml(customHtml);
      sourceVarsMeta = existingDraft?.variablesSchema || [];
      if (sourceVarsMeta.length === 0 && resolvedTemplateId) {
        const tplPath = safeResolve(TEMPLATES_DIR, String(resolvedTemplateId));
        if (tplPath) {
          try {
            const tpl = await readJsonFile(tplPath);
            sourceVarsMeta = tpl.variables || [];
          } catch {
            // ignore missing template
          }
        }
      }
    } else if (existingDraft) {
      sourceHtml = existingDraft.html || '';
      sourceVarsMeta = existingDraft.variablesSchema || [];
    } else {
      return res.status(400).json({
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'Wajib menyertakan "templateId" atau "html".',
      });
    }

    const mergedValues = {
      ...(existingDraft?.variableValues || {}),
      ...(variables && typeof variables === 'object' ? variables : {}),
    };

    const applied = applyVariablesToHtml(sourceHtml, mergedValues);
    const variablesSchema = scanVariables(applied.html, sourceVarsMeta);
    const normalizedSettings = normalizePageSettings(pageSettings || sourceSettings);
    const accessToken = existingDraft?.accessToken || crypto.randomBytes(16).toString('hex');

    const draftRecord = {
      id: requestedDocId,
      templateId: resolvedTemplateId,
      title: resolvedTitle.slice(0, 140),
      pageSettings: normalizedSettings,
      variablesSchema,
      variableValues: applied.normalizedValues,
      html: applied.html,
      accessToken,
      updatedAt: new Date().toISOString(),
    };

    await writeJsonFile(draftPath, draftRecord);

    const editUrl = `${BASE_URL}/?doc=${encodeURIComponent(requestedDocId)}&token=${encodeURIComponent(accessToken)}`;
    const pdfUrl = `${BASE_URL}/api/documents/${encodeURIComponent(requestedDocId)}/pdf?token=${encodeURIComponent(accessToken)}`;

    return res.json({
      ok: true,
      docId: requestedDocId,
      accessToken,
      editUrl,
      pdfUrl,
      filledCount: applied.filledCount,
      totalVariables: applied.totalVariables,
      missingVariables: applied.missingVariables,
    });
  });

  // 4. GET /api/documents/:id/pdf
  app.get('/api/documents/:id/pdf', async (req, res) => {
    const result = await loadAuthorizedDraft(req, req.params.id);
    if (result.error) {
      return res.status(result.errorStatus).json({ ok: false, error: result.error, message: result.message });
    }

    try {
      const localBase = `http://127.0.0.1:${PORT}`;
      const pdfBuffer = await renderDocumentPdf(localBase, result.draft.id, INTERNAL_PRINT_TOKEN);
      const safeFilename = `${slugifyId(result.draft.title || result.draft.id)}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);
      return res.send(pdfBuffer);
    } catch (err) {
      console.error('[PDF Render Error]', err);
      return res.status(500).json({
        ok: false,
        error: 'PDF_RENDER_FAILED',
        message: 'Gagal merender PDF dengan Playwright.',
        detail: err?.message || String(err),
      });
    }
  });

  // Clean print route /print/:id for Playwright & manual print
  app.get('/print/:id', async (req, res) => {
    const result = await loadAuthorizedDraft(req, req.params.id);
    if (result.error) {
      return res.status(result.errorStatus).send(`<h1>${escapeHtml(result.message)}</h1>`);
    }

    const draft = result.draft;
    const printTemplatePath = path.join(WEB_DIR, 'print.html');
    let printShell = await fs.readFile(printTemplatePath, 'utf8');

    const dynamicPageCss = buildPageCss(draft.pageSettings);
    const safeHtml = sanitizeHtml(draft.html);
    const ps = normalizePageSettings(draft.pageSettings);

    const headerHtml = ps.headerText
      ? `<div class="print-running-header">${escapeHtml(ps.headerText)}</div>`
      : '';
    const footerHtml = ps.footerText
      ? `<div class="print-running-footer">${escapeHtml(ps.footerText)}</div>`
      : '';

    printShell = printShell
      .replace('<!--DYNAMIC_PAGE_CSS-->', `<style>${dynamicPageCss}</style>`)
      .replace('<!--DOCUMENT_TITLE-->', escapeHtml(draft.title || 'Surat'))
      .replace(
        '<!--PRINT_CONTENT-->',
        `${headerHtml}<div class="paper-sheet paper-print-root" style="font-family: '${escapeHtml(ps.fontFamily)}', 'Tinos', serif; font-size: ${ps.fontSize}pt;">${safeHtml}</div>${footerHtml}`
      );

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(printShell);
  });

  // Static Web UI
  app.use(express.static(WEB_DIR));

  return app;
}

export async function startServer(port = PORT) {
  const app = createApp();
  if (!API_KEY) {
    console.warn('[TikSurat] PERINGATAN: API_KEY belum diset di .env — endpoint API terbuka untuk akses lokal.');
  }
  const server = await new Promise((resolve) => {
    const s = app.listen(port, () => {
      console.log(`[TikSurat] Server berjalan di http://127.0.0.1:${port}`);
      resolve(s);
    });
  });

  const shutdown = async () => {
    await closePdfBrowser();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
