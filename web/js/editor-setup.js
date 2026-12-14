/**
 * Tiptap (ProseMirror) Editor Setup with Custom Table (data-border),
 * VariableNode ([var] / {{var}}), PageBreak, and offline contenteditable fallback.
 */

export function normalizeVarKey(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

export async function createLetterEditor({ element, content = '', onUpdate, onSelectionUpdate }) {
  try {
    const [
      { Editor, Node, Extension, InputRule, mergeAttributes },
      { default: StarterKit },
      { default: Underline },
      { default: TextAlign },
      { default: TextStyle },
      { default: FontFamily },
      { default: Color },
      { default: Highlight },
      { default: Table },
      { default: TableRow },
      { default: TableCell },
      { default: TableHeader },
      { default: Image },
      { default: HorizontalRule },
    ] = await Promise.all([
      import('https://esm.sh/@tiptap/core@2.11.5'),
      import('https://esm.sh/@tiptap/starter-kit@2.11.5'),
      import('https://esm.sh/@tiptap/extension-underline@2.11.5'),
      import('https://esm.sh/@tiptap/extension-text-align@2.11.5'),
      import('https://esm.sh/@tiptap/extension-text-style@2.11.5'),
      import('https://esm.sh/@tiptap/extension-font-family@2.11.5'),
      import('https://esm.sh/@tiptap/extension-color@2.11.5'),
      import('https://esm.sh/@tiptap/extension-highlight@2.11.5'),
      import('https://esm.sh/@tiptap/extension-table@2.11.5'),
      import('https://esm.sh/@tiptap/extension-table-row@2.11.5'),
      import('https://esm.sh/@tiptap/extension-table-cell@2.11.5'),
      import('https://esm.sh/@tiptap/extension-table-header@2.11.5'),
      import('https://esm.sh/@tiptap/extension-image@2.11.5'),
      import('https://esm.sh/@tiptap/extension-horizontal-rule@2.11.5'),
    ]);

    const VariableNode = Node.create({
      name: 'variable',
      group: 'inline',
      inline: true,
      atom: true,
      addAttributes() {
        return {
          name: {
            default: 'variabel',
            parseHTML: (el) => el.getAttribute('data-var') || 'variabel',
            renderHTML: (attrs) => ({ 'data-var': attrs.name }),
          },
          emptyLabel: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-empty-label') || `[${el.getAttribute('data-var') || 'variabel'}]`,
            renderHTML: (attrs) => ({ 'data-empty-label': attrs.emptyLabel || `[${attrs.name}]` }),
          },
          value: {
            default: '',
            parseHTML: (el) => {
              const txt = (el.textContent || '').trim();
              const empty = el.getAttribute('data-empty-label') || `[${el.getAttribute('data-var')}]`;
              return txt === empty ? '' : txt;
            },
            renderHTML: (attrs) => (attrs.value ? { 'data-filled': 'true' } : {}),
          },
        };
      },
      parseHTML() {
        return [{ tag: 'span[data-var]' }];
      },
      renderHTML({ node, HTMLAttributes }) {
        const display = node.attrs.value || node.attrs.emptyLabel || `[${node.attrs.name}]`;
        return ['span', mergeAttributes(HTMLAttributes), display];
      },
      addInputRules() {
        return [
          new InputRule({
            find: /(?:\[([a-zA-Z0-9_ -]+)\]|\{\{([a-zA-Z0-9_ -]+)\}\})$/,
            handler: ({ state, range, match }) => {
              const key = normalizeVarKey(match[1] || match[2]);
              if (!key) return;
              const node = this.type.create({
                name: key,
                emptyLabel: `[${key}]`,
                value: '',
              });
              state.tr.replaceWith(range.from, range.to, node);
            },
          }),
        ];
      },
    });

    const PageBreak = Node.create({
      name: 'pageBreak',
      group: 'block',
      atom: true,
      parseHTML() {
        return [{ tag: 'div[data-page-break="true"]' }];
      },
      renderHTML() {
        return ['div', { 'data-page-break': 'true' }];
      },
    });

    const FontSizeExt = Extension.create({
      name: 'fontSize',
      addGlobalAttributes() {
        return [
          {
            types: ['textStyle'],
            attributes: {
              fontSize: {
                default: null,
                parseHTML: (el) => el.style.fontSize || null,
                renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {}),
              },
            },
          },
        ];
      },
    });

    const LineHeightExt = Extension.create({
      name: 'lineHeight',
      addGlobalAttributes() {
        return [
          {
            types: ['paragraph', 'heading'],
            attributes: {
              lineHeight: {
                default: null,
                parseHTML: (el) => el.style.lineHeight || null,
                renderHTML: (attrs) => (attrs.lineHeight ? { style: `line-height: ${attrs.lineHeight}` } : {}),
              },
            },
          },
        ];
      },
    });

    const CustomTable = Table.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          borderMode: {
            default: 'full',
            parseHTML: (el) => el.getAttribute('data-border') || 'full',
            renderHTML: (attrs) => ({ 'data-border': attrs.borderMode || 'full' }),
          },
          isLayout: {
            default: false,
            parseHTML: (el) => el.getAttribute('data-layout') === 'true',
            renderHTML: (attrs) => (attrs.isLayout ? { 'data-layout': 'true' } : {}),
          },
        };
      },
    });

    const cellAttrs = {
      verticalAlign: {
        default: null,
        parseHTML: (el) => el.style.verticalAlign || null,
        renderHTML: (attrs) => (attrs.verticalAlign ? { style: `vertical-align: ${attrs.verticalAlign}` } : {}),
      },
      backgroundColor: {
        default: null,
        parseHTML: (el) => el.style.backgroundColor || null,
        renderHTML: (attrs) => (attrs.backgroundColor ? { style: `background-color: ${attrs.backgroundColor}` } : {}),
      },
      width: {
        default: null,
        parseHTML: (el) => el.style.width || null,
        renderHTML: (attrs) => (attrs.width ? { style: `width: ${attrs.width}` } : {}),
      },
    };

    const CustomTableCell = TableCell.extend({
      addAttributes() {
        return { ...this.parent?.(), ...cellAttrs };
      },
    });

    const CustomTableHeader = TableHeader.extend({
      addAttributes() {
        return { ...this.parent?.(), ...cellAttrs };
      },
    });

    const CustomHorizontalRule = HorizontalRule.extend({
      addAttributes() {
        return {
          dataBlock: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-block') || null,
            renderHTML: (attrs) => (attrs.dataBlock ? { 'data-block': attrs.dataBlock } : {}),
          },
        };
      },
    });

    const CustomImage = Image.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          width: {
            default: null,
            parseHTML: (el) => el.getAttribute('width') || el.style.width || null,
            renderHTML: (attrs) => {
              if (!attrs.width) return {};
              const raw = String(attrs.width).trim();
              const cssW = /^\d+(\.\d+)?$/.test(raw) ? `${raw}px` : raw;
              return {
                width: raw.replace(/px$/i, ''),
                style: `width: ${cssW}; height: auto;`,
              };
            },
          },
          height: {
            default: null,
            parseHTML: (el) => el.getAttribute('height') || null,
            renderHTML: (attrs) => (attrs.height ? { height: attrs.height } : {}),
          },
        };
      },
    });

    const extractImageFiles = (dataTransfer) => {
      if (!dataTransfer) return [];
      const seen = new Set();
      const images = [];
      for (const file of Array.from(dataTransfer.files || [])) {
        if (file?.type?.startsWith('image/')) {
          seen.add(file);
          images.push(file);
        }
      }
      for (const item of Array.from(dataTransfer.items || [])) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file && !seen.has(file)) {
            seen.add(file);
            images.push(file);
          }
        }
      }
      return images;
    };

    const insertImageFiles = (view, files, pos = null) => {
      for (const file of files) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result !== 'string') return;
          const imgNode = view.state.schema.nodes.image?.create({ src: reader.result });
          if (!imgNode) return;
          const tr = pos !== null
            ? view.state.tr.insert(pos, imgNode)
            : view.state.tr.replaceSelectionWith(imgNode);
          view.dispatch(tr);
        };
        reader.readAsDataURL(file);
      }
    };

    const editor = new Editor({
      element,
      content,
      extensions: [
        StarterKit.configure({
          horizontalRule: false,
        }),
        CustomHorizontalRule,
        Underline,
        TextStyle,
        FontFamily,
        FontSizeExt,
        LineHeightExt,
        Color,
        Highlight.configure({ multicolor: true }),
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        CustomTable.configure({ resizable: false }),
        TableRow,
        CustomTableCell,
        CustomTableHeader,
        CustomImage.configure({ inline: true, allowBase64: true }),
        VariableNode,
        PageBreak,
      ],
      editorProps: {
        handlePaste: (view, event) => {
          const files = extractImageFiles(event.clipboardData);
          if (files.length === 0) return false;
          event.preventDefault();
          insertImageFiles(view, files);
          return true;
        },
        handleDrop: (view, event, _slice, moved) => {
          if (moved) return false;
          const files = extractImageFiles(event.dataTransfer);
          if (files.length === 0) return false;
          event.preventDefault();
          const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
          insertImageFiles(view, files, coords ? coords.pos : null);
          return true;
        },
      },
      onUpdate: () => onUpdate?.(editor),
      onSelectionUpdate: () => onSelectionUpdate?.(editor),
    });

    return {
      mode: 'tiptap',
      raw: editor,
      getHTML: () => editor.getHTML(),
      getText: () => editor.getText(),
      setContent: (html) => editor.commands.setContent(html, false),
      insertHTML: (html) => {
        const cleanHtml = String(html).replace(/>\s+</g, '><').trim();
        // If cursor is inside a table, insert after the outermost table so blocks never nest or merge
        if (editor.isActive('table')) {
          const { $from } = editor.state.selection;
          const afterPos = $from.after(1);
          editor.chain().insertContentAt(afterPos, cleanHtml).focus().run();
          return;
        }
        editor.chain().focus().insertContent(cleanHtml).run();
      },
      insertVariable: (key) =>
        editor
          .chain()
          .focus()
          .insertContent({ type: 'variable', attrs: { name: key, emptyLabel: `[${key}]`, value: '' } })
          .run(),
      updateVariableValues: (valuesMap) => {
        const { state, view } = editor;
        let tr = state.tr;
        let changed = false;
        state.doc.descendants((node, pos) => {
          if (node.type.name === 'variable') {
            const key = node.attrs.name;
            const nextVal = valuesMap[key] || '';
            if (node.attrs.value !== nextVal) {
              tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, value: nextVal });
              changed = true;
            }
          }
        });
        if (changed) view.dispatch(tr);
      },
      isInTable: () => editor.isActive('table'),
      getTableBorderMode: () => editor.getAttributes('table')?.borderMode || 'full',
      setTableBorderMode: (mode) => editor.chain().focus().updateAttributes('table', { borderMode: mode }).run(),
      setCellAttr: (attrs) => {
        editor.chain().focus().updateAttributes('tableCell', attrs).run();
        editor.chain().focus().updateAttributes('tableHeader', attrs).run();
      },
      focus: () => editor.commands.focus(),
    };
  } catch (err) {
    console.warn('[TikSurat] Tiptap CDN tidak tersedia, menggunakan mode fallback contenteditable:', err);
    element.innerHTML = `<div class="editor-fallback" contenteditable="true">${content}</div>`;
    const editable = element.querySelector('.editor-fallback');
    editable.addEventListener('input', () => onUpdate?.());
    editable.addEventListener('keyup', () => onSelectionUpdate?.());
    editable.addEventListener('mouseup', () => onSelectionUpdate?.());
    editable.addEventListener('paste', (event) => {
      const files = Array.from(event.clipboardData?.files || []).filter((f) => f.type?.startsWith('image/'));
      if (files.length === 0) return;
      event.preventDefault();
      for (const file of files) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            document.execCommand('insertImage', false, reader.result);
          }
        };
        reader.readAsDataURL(file);
      }
    });

    return {
      mode: 'fallback',
      raw: null,
      editable,
      getHTML: () => editable.innerHTML,
      getText: () => editable.innerText || '',
      setContent: (html) => {
        editable.innerHTML = html;
      },
      insertHTML: (html) => {
        editable.focus();
        document.execCommand('insertHTML', false, html);
      },
      insertVariable: (key) => {
        editable.focus();
        document.execCommand(
          'insertHTML',
          false,
          `<span data-var="${key}" data-empty-label="[${key}]">[${key}]</span>`
        );
      },
      updateVariableValues: (valuesMap) => {
        editable.querySelectorAll('[data-var]').forEach((el) => {
          const key = el.getAttribute('data-var');
          const val = valuesMap[key] || '';
          const empty = el.getAttribute('data-empty-label') || `[${key}]`;
          el.textContent = val || empty;
          if (val) el.setAttribute('data-filled', 'true');
          else el.removeAttribute('data-filled');
        });
      },
      isInTable: () => {
        const sel = window.getSelection();
        return Boolean(sel?.anchorNode?.parentElement?.closest('table'));
      },
      getTableBorderMode: () => {
        const sel = window.getSelection();
        return sel?.anchorNode?.parentElement?.closest('table')?.getAttribute('data-border') || 'full';
      },
      setTableBorderMode: (mode) => {
        const sel = window.getSelection();
        const tbl = sel?.anchorNode?.parentElement?.closest('table');
        if (tbl) tbl.setAttribute('data-border', mode);
      },
      setCellAttr: () => {},
      focus: () => editable.focus(),
    };
  }
}
