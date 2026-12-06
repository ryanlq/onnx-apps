/* 合并 PDF */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName } from '../common.js';

chrome('merge');

const dropzone = document.getElementById('dropzone');
const listWrap = document.getElementById('listWrap');
const filelist = document.getElementById('filelist');
const btnMerge = document.getElementById('btnMerge');
const btnClear = document.getElementById('btnClear');
const msg = document.getElementById('msg');

const items = []; // { id, file, bytes, pageCount, name }

let seq = 0;

function render() {
  listWrap.classList.toggle('hidden', items.length === 0);
  btnMerge.disabled = items.length < 2;
  btnClear.disabled = items.length === 0;
  filelist.innerHTML = '';
  items.forEach((f, i) => {
    const row = document.createElement('div');
    row.className = 'mfile';
    row.dataset.id = f.id;
    row.innerHTML = `
      <span class="idx">${i + 1}</span>
      <span class="fname">${escapeHtml(f.name)}</span>
      <span class="fmeta">${f.pageCount} 页 · ${fmtBytes(f.bytes.length)}</span>
      <span class="spacer"></span>
      <button class="small" data-act="up" ${i === 0 ? 'disabled' : ''} title="上移">↑</button>
      <button class="small" data-act="down" ${i === items.length - 1 ? 'disabled' : ''} title="下移">↓</button>
      <button class="small" data-act="remove" title="移除">移除</button>`;
    filelist.appendChild(row);
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

filelist.addEventListener('click', e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const row = e.target.closest('.mfile');
  const id = parseInt(row.dataset.id, 10);
  const idx = items.findIndex(f => f.id === id);
  if (idx < 0) return;
  const act = btn.dataset.act;
  if (act === 'up' && idx > 0) {
    [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
  } else if (act === 'down' && idx < items.length - 1) {
    [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
  } else if (act === 'remove') {
    items.splice(idx, 1);
  }
  render();
});

bindDropzone(dropzone, async files => {
  if (!files.length) { showMsg(msg, '没有识别到 PDF 文件，请选择 .pdf 文件', 'warn'); return; }
  hideMsg(msg);
  for (const file of files) {
    try {
      const bytes = await readBytes(file);
      const doc = await loadPdfDoc(bytes);
      items.push({ id: ++seq, file, bytes, pageCount: doc.getPageCount(), name: file.name });
    } catch (e) {
      showMsg(msg, `无法读取「${file.name}」：${e.message}`, 'err');
    }
  }
  render();
});

btnClear.addEventListener('click', () => {
  items.length = 0;
  render();
  hideMsg(msg);
});

btnMerge.addEventListener('click', async () => {
  if (items.length < 2) return;
  const { PDFDocument } = window.PDFLib;
  btnMerge.disabled = true;
  showMsg(msg, '正在合并…', 'info');
  try {
    const out = await PDFDocument.create();
    let total = 0;
    for (const f of items) {
      const src = await loadPdfDoc(f.bytes);
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach(p => out.addPage(p));
      total += pages.length;
    }
    const bytes = await out.save();
    const name = `${baseName(items[0].name)}_merged.pdf`;
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：${items.length} 个文件、共 ${total} 页，已开始下载「${name}」（${fmtBytes(bytes.length)}）`, 'ok');
  } catch (e) {
    showMsg(msg, '合并失败：' + e.message, 'err');
  } finally {
    btnMerge.disabled = false;
  }
});