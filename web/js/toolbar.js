/**
 * Binds Row 1 formatting toolbar, Row 2 blocks/clear-format,
 * and Row 3 contextual table toolbar (#table-context-bar).
 */

export function setupToolbar({ getEditor, blocks = [], onOpenAddVar }) {
  const tableBar = document.getElementById('table-context-bar');
  const headingSelect = document.getElementById('heading-select');
  const fontSelect = document.getElementById('font-family-select');
  const fontSizeDisplay = document.getElementById('font-size-display');
  const lineHeightSelect = document.getElementById('line-height-select');
  const textColorInput = document.getElementById('text-color-input');
  const cellBgInput = document.getElementById('cell-bg-input');
  const colWidthInput = document.getElementById('col-width-input');

  const insertTableBtn = document.getElementById('insert-table-btn');
  const tableGridPicker = document.getElementById('table-grid-picker');
  const tableGridCells = document.getElementById('table-grid-cells');
  const tableGridLabel = document.getElementById('table-grid-label');

  const blocksMenuBtn = document.getElementById('blocks-menu-btn');
  const blocksDropdown = document.getElementById('blocks-dropdown');

  let currentFontPt = 12;

  function runTiptap(fn) {
    const ed = getEditor();
    if (!ed) return;
    if (ed.mode === 'tiptap' && ed.raw) {
      fn(ed.raw);
    }
  }

  // Row 1 commands
  document.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.getAttribute('data-cmd');
      const ed = getEditor();
      if (!ed) return;
      if (ed.mode === 'fallback') {
        if (cmd === 'bold') document.execCommand('bold');
        if (cmd === 'italic') document.execCommand('italic');
        if (cmd === 'underline') document.execCommand('underline');
        if (cmd === 'strike') document.execCommand('strikeThrough');
        if (cmd === 'bulletList') document.execCommand('insertUnorderedList');
        if (cmd === 'orderedList') document.execCommand('insertOrderedList');
        if (cmd === 'hr') ed.insertHTML('<hr />');
        if (cmd === 'pageBreak') ed.insertHTML('<div data-page-break="true"></div>');
        return;
      }
      const r = ed.raw;
      const map = {
        undo: () => r.chain().focus().undo().run(),
        redo: () => r.chain().focus().redo().run(),
        bold: () => r.chain().focus().toggleBold().run(),
        italic: () => r.chain().focus().toggleItalic().run(),
        underline: () => r.chain().focus().toggleUnderline().run(),
        strike: () => r.chain().focus().toggleStrike().run(),
        highlight: () => r.chain().focus().toggleHighlight({ color: '#FEF08A' }).run(),
        bulletList: () => r.chain().focus().toggleBulletList().run(),
        orderedList: () => r.chain().focus().toggleOrderedList().run(),
        hr: () => r.chain().focus().setHorizontalRule().run(),
        pageBreak: () => r.chain().focus().insertContent({ type: 'pageBreak' }).run(),
        clearFormat: () => r.chain().focus().unsetAllMarks().clearNodes().run(),
      };
      map[cmd]?.();
      syncToolbarState();
    });
  });

  // Alignment
  document.querySelectorAll('[data-align]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const align = btn.getAttribute('data-align');
      runTiptap((r) => r.chain().focus().setTextAlign(align).run());
      syncToolbarState();
    });
  });

  // Heading
  headingSelect.addEventListener('change', () => {
    const v = headingSelect.value;
    runTiptap((r) => {
      if (v === 'paragraph') r.chain().focus().setParagraph().run();
      else r.chain().focus().toggleHeading({ level: Number(v.slice(1)) }).run();
    });
  });

  // Font Family
  fontSelect.addEventListener('change', () => {
    runTiptap((r) => r.chain().focus().setFontFamily(fontSelect.value).run());
  });

  // Font Size stepper
  function applyFontSize(pt) {
    currentFontPt = Math.min(36, Math.max(8, pt));
    fontSizeDisplay.textContent = String(currentFontPt);
    runTiptap((r) => r.chain().focus().setMark('textStyle', { fontSize: `${currentFontPt}pt` }).run());
  }
  document.getElementById('font-dec-btn').addEventListener('click', () => applyFontSize(currentFontPt - 1));
  document.getElementById('font-inc-btn').addEventListener('click', () => applyFontSize(currentFontPt + 1));

  // Line height
  lineHeightSelect.addEventListener('change', () => {
    const lh = lineHeightSelect.value;
    runTiptap((r) => {
      r.chain().focus().updateAttributes('paragraph', { lineHeight: lh }).run();
      r.chain().focus().updateAttributes('heading', { lineHeight: lh }).run();
    });
  });

  // Text color
  textColorInput.addEventListener('input', () => {
    runTiptap((r) => r.chain().focus().setColor(textColorInput.value).run());
  });

  // 8x8 Table Picker
  for (let r = 1; r <= 8; r++) {
    for (let c = 1; c <= 8; c++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'w-4 h-4 rounded-[2px] border border-outline bg-surface-subtle hover:bg-primary-container';
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);
      cell.addEventListener('mouseenter', () => {
        tableGridLabel.textContent = `${r} × ${c} tabel`;
        tableGridCells.querySelectorAll('button').forEach((b) => {
          const br = Number(b.dataset.row);
          const bc = Number(b.dataset.col);
          b.classList.toggle('bg-primary-container', br <= r && bc <= c);
          b.classList.toggle('border-primary', br <= r && bc <= c);
        });
      });
      cell.addEventListener('click', () => {
        runTiptap((ed) => ed.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: false }).run());
        tableGridPicker.classList.add('hidden');
        syncToolbarState();
      });
      tableGridCells.appendChild(cell);
    }
  }

  insertTableBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    tableGridPicker.classList.toggle('hidden');
  });

  // Image upload (Data URL)
  document.getElementById('insert-image-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        runTiptap((r) => r.chain().focus().setImage({ src: reader.result }).run());
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  // Insert variable modal trigger
  document.getElementById('insert-var-btn').addEventListener('click', () => onOpenAddVar?.());

  // Blocks dropdown
  blocksDropdown.innerHTML = '';
  for (const blk of blocks) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'w-full text-left px-3 py-2 hover:bg-surface-subtle flex flex-col gap-0.5';
    item.innerHTML = `
      <span class="text-[12px] font-medium text-on-surface">${blk.name}</span>
      <span class="text-[11px] text-on-surface-muted">${blk.description}</span>
    `;
    item.addEventListener('click', () => {
      getEditor()?.insertHTML(blk.html);
      blocksDropdown.classList.add('hidden');
    });
    blocksDropdown.appendChild(item);
  }

  blocksMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    blocksDropdown.classList.toggle('hidden');
  });

  document.addEventListener('click', () => {
    tableGridPicker.classList.add('hidden');
    blocksDropdown.classList.add('hidden');
  });

  // Contextual Table Toolbar commands
  document.querySelectorAll('[data-tcmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tcmd = btn.getAttribute('data-tcmd');
      if (tcmd === 'clearCellBg') {
        getEditor()?.setCellAttr({ backgroundColor: null });
        return;
      }
      runTiptap((r) => r.chain().focus()[tcmd]?.().run());
      syncToolbarState();
    });
  });

  document.querySelectorAll('[data-border-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-border-mode');
      getEditor()?.setTableBorderMode(mode);
      syncToolbarState();
    });
  });

  document.querySelectorAll('[data-valign]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const valign = btn.getAttribute('data-valign');
      getEditor()?.setCellAttr({ verticalAlign: valign });
    });
  });

  cellBgInput.addEventListener('input', () => {
    getEditor()?.setCellAttr({ backgroundColor: cellBgInput.value });
  });

  colWidthInput.addEventListener('change', () => {
    const val = colWidthInput.value.trim();
    const num = Number(val);
    getEditor()?.setCellAttr({ width: Number.isFinite(num) && num > 0 ? `${num}mm` : null });
  });

  function syncToolbarState() {
    const ed = getEditor();
    if (!ed) return;
    const inTable = ed.isInTable();
    tableBar.classList.toggle('hidden', !inTable);

    if (inTable) {
      const mode = ed.getTableBorderMode();
      document.querySelectorAll('[data-border-mode]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.getAttribute('data-border-mode') === mode);
      });
    }

    if (ed.mode === 'tiptap' && ed.raw) {
      const r = ed.raw;
      ['bold', 'italic', 'underline', 'strike', 'bulletList', 'orderedList'].forEach((cmd) => {
        const btn = document.querySelector(`[data-cmd="${cmd}"]`);
        if (btn) btn.classList.toggle('is-active', r.isActive(cmd));
      });
      ['left', 'center', 'right', 'justify'].forEach((al) => {
        const btn = document.querySelector(`[data-align="${al}"]`);
        if (btn) btn.classList.toggle('is-active', r.isActive({ textAlign: al }));
      });
    }
  }

  return { syncToolbarState };
}
