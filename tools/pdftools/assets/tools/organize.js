/* 页面重排（拖拽排序） */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName, renderThumbs } from '../common.js';

chrome('organize');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const thumbsEl = document.getElementById('thumbs');
const btnReset = document.getElementById('btnReset');
const btnApply = document.getElementById('btnApply');
const msg = document.getElementById('msg');

let current = null;
let ctrl = null;

async function loadThumbs() {
  showMsg(msg, '正在渲染缩略图…', 'info');
  ctrl = await renderThumbs(current.bytes, thumbsEl, { selectable: false, draggable: true });
  hideMsg(msg);
}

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
    await loadThumbs();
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

btnReset.addEventListener('click', async () => {
  if (!current) return;
  try {
    await loadThumbs();
  } catch (e) {
    showMsg(msg, '重置失败：' + e.message, 'err');
  }
});

btnApply.addEventListener('click', async () => {
  if (!current || !ctrl) return;
  const order = ctrl.order();
  const { PDFDocument } = window.PDFLib;
  btnApply.disabled = true;
  showMsg(msg, '正在按新顺序生成…', 'info');
  try {
    const src = await loadPdfDoc(current.bytes);
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, order);
    pages.forEach(p => out.addPage(p));
    const bytes = await out.save();
    const name = `${baseName(current.name)}_reordered.pdf`;
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：${order.length} 页按新顺序导出，正在下载「${name}」`, 'ok');
  } catch (e) {
    showMsg(msg, '导出失败：' + e.message, 'err');
  } finally {
    btnApply.disabled = false;
  }
});