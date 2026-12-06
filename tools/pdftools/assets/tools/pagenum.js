/* 添加页码（支持旋转页面方向校正） */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName } from '../common.js';

chrome('pagenum');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const fmtSel = document.getElementById('fmt');
const posSel = document.getElementById('pos');
const startInput = document.getElementById('start');
const sizeSel = document.getElementById('size');
const btnApply = document.getElementById('btnApply');
const msg = document.getElementById('msg');

let current = null;

/** 视觉坐标 → 页面坐标（考虑页面 /Rotate） */
function visualToPage(vx, vy, W, H, rot) {
  switch (rot) {
    case 90: return { x: W - vy, y: vx };
    case 180: return { x: W - vx, y: H - vy };
    case 270: return { x: vy, y: H - vx };
    default: return { x: vx, y: vy };
  }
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
    showMsg(msg, `已读取 ${current.pageCount} 页，设置后点「添加页码并下载」`, 'info');
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
});

btnChange.addEventListener('click', () => {
  current = null;
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  hideMsg(msg);
});

btnApply.addEventListener('click', async () => {
  if (!current) return;
  const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib;
  const fmt = fmtSel.value;
  const pos = posSel.value;
  const startNo = Math.max(1, parseInt(startInput.value, 10) || 1);
  const size = parseFloat(sizeSel.value);
  btnApply.disabled = true;
  showMsg(msg, '正在添加页码…', 'info');
  try {
    const doc = await loadPdfDoc(current.bytes);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const total = doc.getPageCount();
    const pages = doc.getPages();
    const margin = 26; // 距边的 pt
    pages.forEach((p, i) => {
      const no = startNo + i;
      const text = fmt === 'n' ? String(no) : fmt === 'nofN' ? `${no} / ${total}` : `Page ${no}`;
      const tw = font.widthOfTextAtSize(text, size);
      const rot = ((p.getRotation().angle || 0) % 360 + 360) % 360;
      const { width: W, height: H } = p.getSize();
      const dispW = (rot === 90 || rot === 270) ? H : W;
      const dispH = (rot === 90 || rot === 270) ? W : H;

      let vx, vy;
      if (pos === 'bc') { vx = dispW / 2 - tw / 2; vy = margin; }
      else if (pos === 'br') { vx = dispW - margin - tw; vy = margin; }
      else { vx = dispW - margin - tw; vy = dispH - margin - size; }

      const pt = visualToPage(vx, vy, W, H, rot);
      p.drawText(text, {
        x: pt.x,
        y: pt.y,
        size,
        font,
        color: rgb(0.35, 0.35, 0.38),
        rotate: degrees(rot),
      });
    });
    const out = await doc.save();
    const name = `${baseName(current.name)}_页码.pdf`;
    downloadBlob(new Blob([out], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：已为 ${total} 页添加页码（起始编号 ${startNo}），正在下载「${name}」（${fmtBytes(out.length)}）`, 'ok');
  } catch (e) {
    showMsg(msg, '处理失败：' + e.message, 'err');
  } finally {
    btnApply.disabled = false;
  }
});