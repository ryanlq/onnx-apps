/* Word 转 PDF */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName, t } from '../common.js';

chrome('docx2pdf');

const $ = (id) => document.getElementById(id);
const dropzone = $('dropzone'), panel = $('panel'), fname = $('fname'), fmeta = $('fmeta');
const btnChange = $('btnChange'), btnRun = $('btnRun');
const progWrap = $('progWrap'), progBar = $('progBar'), progText = $('progText'), msg = $('msg');
const resultCard = $('resultCard'), flagsEl = $('flags'), metricsEl = $('metrics');
const previewEl = $('preview'), btnDl = $('btnDl'), metaEl = $('meta');

let file = null;
let bytes = null;
let lastPdf = null;
let docxleaf = null;
let dompdfFn = null;

const DOCXLEAF_URL = new URL('../../vendor/docxleaf/docxleaf_wasm.js', import.meta.url).href;

async function ensureDocxleaf() {
  if (docxleaf) return docxleaf;
  const mod = await import(DOCXLEAF_URL);
  await mod.default();
  docxleaf = mod;
  return docxleaf;
}

async function ensureDompdf() {
  if (dompdfFn) return dompdfFn;
  dompdfFn = window.dompdf;
  return dompdfFn;
}

function reset() {
  file = null; bytes = null; lastPdf = null;
  panel.classList.add('hidden'); resultCard.classList.add('hidden');
  progWrap.classList.add('hidden'); progBar.style.width = '0';
  hideMsg(msg); progText.textContent = '';
  btnRun.disabled = true;
}

bindDropzone(dropzone, (files) => {
  const f = files && files[0];
  if (!f) { showMsg(msg, t('只支持 DOCX 文件'), 'warn'); return; }
  pick(f);
});

async function pick(f) {
  file = f;
  try {
    bytes = await readBytes(f);
  } catch (e) {
    showMsg(msg, t('无法读取文件：') + e.message, 'err');
    return;
  }
  fname.textContent = f.name;
  fmeta.textContent = fmtBytes(f.size);
  panel.classList.remove('hidden');
  resultCard.classList.add('hidden');
  hideMsg(msg);
  btnRun.disabled = false;
}

btnChange.addEventListener('click', () => dropzone.click());

btnRun.addEventListener('click', async () => {
  if (!file || !bytes) return;
  btnRun.disabled = true;
  resultCard.classList.add('hidden');
  progWrap.classList.remove('hidden');
  progBar.style.width = '10%';
  progText.textContent = t('初始化引擎…');
  hideMsg(msg);

  try {
    const dl = await ensureDocxleaf();
    const dompdf = await ensureDompdf();
    progBar.style.width = '30%';
    progText.textContent = t('解析 DOCX…');
    const t0 = performance.now();
    const ast = dl.docx_to_ast(bytes);

    progBar.style.width = '60%';
    progText.textContent = t('渲染 HTML…');
    const html = renderAstToHtml(ast);
    const container = document.createElement('div');
    const styleTag = document.createElement('style');
    styleTag.textContent = 'body{font-family:serif;font-size:11pt;line-height:1.5;} h1{font-size:20pt;margin:16pt 0 8pt;} h2{font-size:16pt;margin:14pt 0 6pt;} h3{font-size:13pt;margin:12pt 0 4pt;} p{margin:6pt 0;} table{border-collapse:collapse;width:100%;margin:8pt 0;} td,th{border:1px solid #333;padding:4pt 6pt;font-size:10pt;} blockquote{margin:8pt 0;padding-left:12pt;border-left:3px solid #ccc;color:#555;} pre{background:#f5f5f5;padding:8pt;border-radius:4pt;font-size:9pt;} code{font-family:monospace;font-size:9pt;}';
    container.appendChild(styleTag);
    const contentDiv = document.createElement('div');
    contentDiv.innerHTML = html;
    container.appendChild(contentDiv);
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '800px';
    document.body.appendChild(container);

    progBar.style.width = '80%';
    progText.textContent = t('生成 PDF…');

    const pdfBlob = await dompdf(container, { format: 'a4', backgroundColor: '#ffffff' });
    const totalMs = Math.round(performance.now() - t0);

    document.body.removeChild(container);

    lastPdf = pdfBlob;
    progBar.style.width = '100%';
    progText.textContent = t('转换完成');

    resultCard.classList.remove('hidden');
    flagsEl.innerHTML = '<div class="flag ok">' + t('转换成功：') + ast.blocks.length + t(' 个顶层块 · 端到端 ') + totalMs + 'ms</div>';
    metricsEl.innerHTML = [
      [t('顶层块'), ast.blocks.length], [t('耗时'), totalMs + 'ms'],
      [t('大小'), (pdfBlob.size / 1024).toFixed(1) + ' KB'],
    ].map(([k, v]) => '<div class="m"><b>' + v + '</b><span>' + k + '</span></div>').join('');
    previewEl.textContent = t('PDF 已生成，点击下载保存。');
    btnDl.disabled = false;
    btnDl.onclick = () => downloadBlob(lastPdf, baseName(file.name) + '.pdf');
    metaEl.textContent = file.name + ' → ' + (pdfBlob.size / 1024).toFixed(1) + ' KB' + t(' · 点击下载 .pdf');
  } catch (err) {
    progBar.style.width = '100%';
    progText.textContent = t('失败');
    showMsg(msg, t('转换失败：') + (err && err.message ? err.message : err), 'err');
    resultCard.classList.add('hidden');
  } finally {
    btnRun.disabled = false;
  }
});

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inlineToHtml(inl) {
  if (!inl) return '';
  if (inl.text) {
    const t = inl.text;
    let html = escapeHtml(t.text || '');
    const st = t.style || {};
    if (st.code) html = '<code>' + html + '</code>';
    if (st.bold) html = '<strong>' + html + '</strong>';
    if (st.italic) html = '<em>' + html + '</em>';
    if (st.strike) html = '<s>' + html + '</s>';
    if (st.underline) html = '<u>' + html + '</u>';
    if (st.vertical === 'superscript') html = '<sup>' + html + '</sup>';
    if (st.vertical === 'subscript') html = '<sub>' + html + '</sub>';
    return html;
  }
  if (inl.link) {
    const inner = (inl.link.inlines || []).map(inlineToHtml).join('');
    const target = inl.link.target || '#';
    return '<a href="' + escapeHtml(target) + '">' + inner + '</a>';
  }
  if (inl.anchor) return '<a id="' + escapeHtml(inl.anchor) + '"></a>';
  if (inl.ruby) return '<ruby>' + escapeHtml(inl.ruby.base) + '<rt>' + escapeHtml(inl.ruby.reading) + '</rt></ruby>';
  if (inl.lineBreak) return '<br>';
  if (inl.noteRef != null) return '<sup>[' + (inl.noteRef + 1) + ']</sup>';
  return '';
}

function paragraphToHtml(p) {
  if (!p) return '';
  const role = p.role;
  if (role === 'Title') return '<h1>' + p.inlines.map(inlineToHtml).join('') + '</h1>';
  if (role && role.Heading) {
    const level = Math.min(6, Math.max(1, role.Heading.level || 1));
    const label = role.Heading.label ? role.Heading.label + ' ' : '';
    return '<h' + level + '>' + label + p.inlines.map(inlineToHtml).join('') + '</h' + level + '>';
  }
  if (role === 'Quote') return '<blockquote>' + p.inlines.map(inlineToHtml).join('') + '</blockquote>';
  if (role === 'Code') return '<pre><code>' + p.inlines.map(inlineToHtml).join('') + '</code></pre>';
  if (role && role.ListItem) return '<li>' + p.inlines.map(inlineToHtml).join('') + '</li>';
  if (role && role.Continuation) return '<p style="margin-left:' + ((role.Continuation.depth || 0) * 2) + 'em">' + p.inlines.map(inlineToHtml).join('') + '</p>';
  return '<p>' + p.inlines.map(inlineToHtml).join('') + '</p>';
}

function tableToHtml(tbl) {
  if (!tbl || !tbl.rows) return '';
  let html = '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%">';
  for (const row of tbl.rows) {
    html += '<tr>';
    for (const cell of (row.cells || [])) {
      const tag = 'td';
      const colspan = cell.columns > 1 ? ' colspan="' + cell.columns + '"' : '';
      const rowspan = cell.rows > 1 ? ' rowspan="' + cell.rows + '"' : '';
      const inner = (cell.blocks || []).map(blockToHtml).join('');
      html += '<' + tag + colspan + rowspan + '>' + inner + '</' + tag + '>';
    }
    html += '</tr>';
  }
  html += '</table>';
  return html;
}

function blockToHtml(block) {
  if (!block) return '';
  if (block.paragraph) return paragraphToHtml(block.paragraph);
  if (block.table) return tableToHtml(block.table);
  if (block.pageBreak || block.manualPageBreak) return '<div style="page-break-after:always"></div>';
  if (block.sectionEnd) return '<hr>';
  return '';
}

function renderAstToHtml(ast) {
  const parts = [];
  let listStack = [];
  const blocks = ast.blocks || [];
  let i = 0;
  while (i < blocks.length) {
    const block = blocks[i];
    const para = block.paragraph;
    const isList = para && para.role && para.role.ListItem;
    if (isList) {
      const depth = para.role.ListItem.depth || 0;
      const marker = para.role.ListItem.marker;
      const isOrdered = marker && typeof marker.Number === 'number';
      while (listStack.length > 0 && listStack[listStack.length - 1].depth >= depth) {
        const ls = listStack.pop();
        parts.push(ls.type === 'ol' ? '</ol>' : '</ul>');
      }
      if (listStack.length === 0 || listStack[listStack.length - 1].depth < depth) {
        const type = isOrdered ? 'ol' : 'ul';
        parts.push('<' + type + '>');
        listStack.push({ type, depth });
      }
      parts.push(blockToHtml(block));
      i++;
    } else {
      while (listStack.length > 0) {
        const ls = listStack.pop();
        parts.push(ls.type === 'ol' ? '</ol>' : '</ul>');
      }
      parts.push(blockToHtml(block));
      i++;
    }
  }
  while (listStack.length > 0) {
    const ls = listStack.pop();
    parts.push(ls.type === 'ol' ? '</ol>' : '</ul>');
  }
  return parts.join('');
}
