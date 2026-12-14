import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const BASE_URL = (process.env.TIKSURAT_URL || `http://127.0.0.1:${process.env.PORT || 3000}`).replace(/\/+$/, '');
const API_KEY = process.env.TIKSURAT_API_KEY || process.env.API_KEY || '';

async function apiRequest(endpoint, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (API_KEY) {
    headers.Authorization = `Bearer ${API_KEY}`;
  }
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (options.responseType === 'buffer') {
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text}`);
    }
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  const data = await res.json();
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.message || data?.error || `HTTP ${res.status}`);
  }
  return data;
}

const server = new McpServer({
  name: 'tiksurat',
  version: '2.0.0',
});

server.tool(
  'list_templates',
  'Daftar semua templat surat yang tersedia beserta skema variabelnya.',
  {
    query: z.string().optional().describe('Kata kunci pencarian nama atau ID templat.'),
    category: z.enum(['builtin', 'custom']).optional().describe('Filter kategori templat.'),
  },
  async ({ query, category }) => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (category) params.set('category', category);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await apiRequest(`/api/templates${qs}`);
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  }
);

server.tool(
  'save_template',
  'Simpan templat surat baru atau perbarui templat lama. Nilai variabel otomatis dikosongkan.',
  {
    id: z.string().optional().describe('ID templat opsional (slug huruf kecil & tanda hubung).'),
    name: z.string().describe('Nama templat surat, mis. "Surat Tugas CFD".'),
    category: z.enum(['builtin', 'custom']).optional().describe('Kategori templat (default: custom).'),
    html: z.string().describe('Konten HTML surat dengan variabel [nama_var] atau {{nama_var}}.'),
    variables: z
      .array(
        z.object({
          key: z.string(),
          label: z.string().optional(),
          placeholder: z.string().optional(),
          description: z.string().optional(),
          options: z
            .array(
              z.union([
                z.string(),
                z.object({
                  value: z.string(),
                  label: z.string().optional(),
                  linked: z.record(z.string()).optional(),
                }),
              ])
            )
            .optional(),
        })
      )
      .optional()
      .describe('Metadata variabel opsional (termasuk pilihan dropdown options).'),
    pageSettings: z
      .object({
        paperSize: z.enum(['a4', 'f4', 'letter']).optional(),
        orientation: z.enum(['portrait', 'landscape']).optional(),
        margins: z
          .object({
            top: z.number().optional(),
            bottom: z.number().optional(),
            left: z.number().optional(),
            right: z.number().optional(),
          })
          .optional(),
        fontFamily: z.string().optional(),
        fontSize: z.number().optional(),
      })
      .optional(),
  },
  async (args) => {
    const data = await apiRequest('/api/templates', {
      method: 'POST',
      body: JSON.stringify(args),
    });
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  }
);

server.tool(
  'fill_letter',
  'Isi templat surat dengan data variabel untuk membuat draf surat baru dan mendapatkan tautan edit online + PDF.',
  {
    docId: z.string().optional().describe('ID draf opsional jika memperbarui draf yang sudah ada.'),
    templateId: z.string().describe('ID templat yang akan diisi.'),
    title: z.string().optional().describe('Judul dokumen draf surat.'),
    variables: z.record(z.string()).describe('Objek pasangan key:value variabel surat.'),
  },
  async (args) => {
    const data = await apiRequest('/api/documents', {
      method: 'POST',
      body: JSON.stringify(args),
    });
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  }
);

server.tool(
  'render_letter_pdf',
  'Render draf surat menjadi file PDF presisi 1:1 lewat Headless Chromium.',
  {
    docId: z.string().describe('ID draf surat dari hasil fill_letter.'),
    saveToPath: z
      .string()
      .optional()
      .describe('Path file lokal opsional untuk menyimpan PDF (mis. /tmp/surat.pdf).'),
  },
  async ({ docId, saveToPath }) => {
    const safeId = String(docId).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) throw new Error('docId tidak valid.');

    const pdfUrl = `${BASE_URL}/api/documents/${encodeURIComponent(safeId)}/pdf`;
    const pdfBuffer = await apiRequest(`/api/documents/${encodeURIComponent(safeId)}/pdf`, {
      responseType: 'buffer',
    });

    const targetPath = saveToPath
      ? path.resolve(saveToPath)
      : path.resolve(process.cwd(), 'data', 'exports', `${safeId}.pdf`);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, pdfBuffer);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              ok: true,
              docId: safeId,
              bytes: pdfBuffer.length,
              savedPath: targetPath,
              pdfUrl,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[TikSurat MCP Error]', err);
  process.exit(1);
});
