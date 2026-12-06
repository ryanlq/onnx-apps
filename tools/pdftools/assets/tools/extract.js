/* 提取页面 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName, renderThumbs, parseRanges } from '../common.js';

chrome('extract');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const thumbsEl = document.getElementById('thumbs');
const selCount = document.getElementById('selCount');
const rangeStr = document.getElementById('rangeStr');
const btnApplyRange = document.getElementById('btnApplyRange');
const btnExtract = document.getElementById('btnExtract');
const msg = document.getElementById('msg');

let current = null;
let ctrl = null;

function refreshCount() {
  if (!ctrl) return;
  const n = ctrl.selected().length;
  selCount.textContent = n;
  btnExtract.disabled = n === 0;
}

document.getElementById('btnAll').addEventListener('click', () => { ctrl?.selectAll('all'); refreshCount(); });
document.getElementById('btnNone').addEventListener('click', () => { ctrl?.selectAll('none'); refreshCount(); });
document.getElementById('btnInvert').addEventListener('click', () => { ctrl?.selectAll('invert'); refreshCount(); });
thumbsEl.addEventListener('click', () => setTimeout(refreshCount, 0));

btnApplyRange.addEventListener('click', () => {
  if (!ctrl) return;
  try {
    const idx = parseRanges(rangeStr.value, ctrl.numPages);
    if (!idx.length) { showMsg(msg, '该范围没有匹配到页面', 'warn'); return; }
    ctrl.setSelected(idx);
    refreshCount();
    hideMsg(msg);
  } catch (e) {
    showMsg(msg, e.message, 'warn');
  }
});

bindDropzone(dropzone, async files => {
  if (!files.length) return;
  hideMsg(msg);
  try {
    const file = files[0];
    const bytes = await readBytes(file);
    const doc = await loadPdfDoc(bytes);
    current = { name: file.name, bytes, pageCount: doc.getPageCount() };
    dropzone.classList.add('hidden');
    panel.classList.remove('hidden');
    fname.textContent = file.name;
    fmeta.textContent = `${current.pageCount} 页 · ${fmtBytes(bytes.length)}`;
    showMsg(msg, '正在渲染缩略图…', 'info');
    ctrl = await renderThumbs(bytes, thumbsEl, { selectable: true });
    hideMsg(msg);
    refreshCount();
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
});

btnChange.addEventListener('click', () => {
  current = null; ctrl = null;
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  thumbsEl.innerHTML = '';
  hideMsg(msg);
});

btnExtract.addEventListener('click', async () => {
  if (!current || !ctrl) return;
  const sel = ctrl.selected();
  if (!sel.length) return;
  const { PDFDocument } = window.PDFLib;
  btnExtract.disabled = true;
  showMsg(msg, '正在提取…', 'info');
  try {
    const src = await loadPdfDoc(current.bytes);
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, sel);
    pages.forEach(p => out.addPage(p));
    const bytes = await out.save();
    const name = `${baseName(current.name)}_extracted.pdf`;
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：已提取 ${sel.length} 页，正在下载「${name}」`, 'ok');
  } catch (e) {
    showMsg(msg, '提取失败：' + e.message, 'err');
  } finally {
    btnExtract.disabled = false;
  }
});