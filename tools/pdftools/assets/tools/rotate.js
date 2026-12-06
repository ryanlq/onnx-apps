/* 旋转页面 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName, renderThumbs } from '../common.js';

chrome('rotate');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const thumbsEl = document.getElementById('thumbs');
const selCount = document.getElementById('selCount');
const btnRotate = document.getElementById('btnRotate');
const msg = document.getElementById('msg');

let current = null; // { name, bytes, pageCount }
let ctrl = null;

function refreshCount() {
  if (!ctrl) return;
  const n = ctrl.selected().length;
  selCount.textContent = n;
  btnRotate.disabled = n === 0;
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

btnRotate.addEventListener('click', async () => {
  if (!current || !ctrl) return;
  const sel = ctrl.selected();
  if (!sel.length) return;
  const deg = parseInt(document.getElementById('angle').value, 10);
  const { PDFDocument, degrees } = window.PDFLib;
  btnRotate.disabled = true;
  showMsg(msg, '正在旋转…', 'info');
  try {
    const src = await loadPdfDoc(current.bytes);
    const all = src.getPageIndices();
    const selSet = new Set(sel);
    // 保持原顺序输出，仅对选中页追加旋转
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, all);
    pages.forEach((p, i) => {
      if (selSet.has(i)) {
        const base = p.getRotation().angle || 0;
        p.setRotation(degrees((base + deg) % 360));
      }
      out.addPage(p);
    });
    const bytes = await out.save();
    const name = `${baseName(current.name)}_rotated.pdf`;
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：已旋转 ${sel.length} 页（每页 +${deg}°），正在下载「${name}」`, 'ok');
  } catch (e) {
    showMsg(msg, '旋转失败：' + e.message, 'err');
  } finally {
    btnRotate.disabled = false;
  }
});