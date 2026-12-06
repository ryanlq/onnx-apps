/* 删除页面（点击选中 = 标记删除，未选中 = 保留） */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName, renderThumbs } from '../common.js';

chrome('delete');
document.body.classList.add('delete-mode');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const thumbsEl = document.getElementById('thumbs');
const delCount = document.getElementById('delCount');
const totalCount = document.getElementById('totalCount');
const btnApply = document.getElementById('btnApply');
const msg = document.getElementById('msg');

let current = null;
let ctrl = null;

function refreshCount() {
  if (!ctrl) return;
  const total = ctrl.numPages;
  const del = ctrl.selected().length;
  delCount.textContent = del;
  totalCount.textContent = total;
  btnApply.disabled = del === 0 || del === total;
  if (del === total) {
    showMsg(msg, '不能删除全部页面，至少保留 1 页', 'warn');
  } else {
    hideMsg(msg);
  }
}

document.getElementById('btnAll').addEventListener('click', () => { ctrl?.selectAll('all'); refreshCount(); });
document.getElementById('btnNone').addEventListener('click', () => { ctrl?.selectAll('none'); refreshCount(); });
document.getElementById('btnInvert').addEventListener('click', () => { ctrl?.selectAll('invert'); refreshCount(); });
thumbsEl.addEventListener('click', () => setTimeout(refreshCount, 0));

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
    ctrl.selectAll('none'); // 默认全部保留，点选即标记删除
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

btnApply.addEventListener('click', async () => {
  if (!current || !ctrl) return;
  const del = ctrl.selected();
  const keep = [];
  const delSet = new Set(del);
  for (let i = 0; i < ctrl.numPages; i++) {
    if (!delSet.has(i)) keep.push(i);
  }
  if (!keep.length) { showMsg(msg, '全部页面都被标记删除，至少保留 1 页', 'warn'); return; }
  const { PDFDocument } = window.PDFLib;
  btnApply.disabled = true;
  showMsg(msg, '正在处理…', 'info');
  try {
    const src = await loadPdfDoc(current.bytes);
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, keep);
    pages.forEach(p => out.addPage(p));
    const bytes = await out.save();
    const name = `${baseName(current.name)}_deleted.pdf`;
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：删除 ${current.pageCount - keep.length} 页，保留 ${keep.length} 页，正在下载「${name}」`, 'ok');
  } catch (e) {
    showMsg(msg, '处理失败：' + e.message, 'err');
  } finally {
    btnApply.disabled = false;
  }
});