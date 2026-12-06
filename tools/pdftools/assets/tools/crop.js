/* 页面裁剪（修改 CropBox，内容无损） */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName } from '../common.js';

chrome('crop');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const cropL = document.getElementById('cropL');
const cropR = document.getElementById('cropR');
const cropT = document.getElementById('cropT');
const cropB = document.getElementById('cropB');
const btnApply = document.getElementById('btnApply');
const msg = document.getElementById('msg');

let current = null;

function clampV(el) {
  let v = parseFloat(el.value);
  if (isNaN(v) || v < 0) v = 0;
  if (v > 45) v = 45;
  el.value = v;
  return v;
}

[cropL, cropR, cropT, cropB].forEach(el => el.addEventListener('input', () => {
  const total = clampV(cropL) + clampV(cropR);
  const totalV = clampV(cropT) + clampV(cropB);
  btnApply.disabled = !(total > 0 || totalV > 0);
  if (total >= 100 || totalV >= 100) { btnApply.disabled = true; }
}));

document.getElementById('btnPresetBlank').addEventListener('click', () => {
  [cropL, cropR, cropT, cropB].forEach(el => el.value = 5);
  btnApply.disabled = false;
});
document.getElementById('btnPresetReset').addEventListener('click', () => {
  [cropL, cropR, cropT, cropB].forEach(el => el.value = 0);
  btnApply.disabled = true;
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
    showMsg(msg, '已读取，设置四边裁剪比例后下载', 'info');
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
  const L = clampV(cropL) / 100, R = clampV(cropR) / 100;
  const T = clampV(cropT) / 100, B = clampV(cropB) / 100;
  if (L + R >= 1 || T + B >= 1) { showMsg(msg, '对边裁剪量之和不能达到 100%', 'warn'); return; }
  const { PDFDocument } = window.PDFLib;
  btnApply.disabled = true;
  showMsg(msg, '正在裁剪…', 'info');
  try {
    const doc = await loadPdfDoc(current.bytes);
    const pages = doc.getPages();
    for (const p of pages) {
      const { width: W, height: H } = p.getSize();
      // pdf-lib setCropBox 在（未旋转的）页面坐标系
      const x0 = W * L;
      const x1 = W * (1 - R);
      const y0 = H * B;   // 下方
      const y1 = H * (1 - T); // 上方
      p.setCropBox(x0, y0, x1 - x0, y1 - y0);
    }
    const out = await doc.save();
    const name = `${baseName(current.name)}_裁剪.pdf`;
    downloadBlob(new Blob([out], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：已裁剪 ${pages.length} 页（左${(L * 100).toFixed(0)}% 右${(R * 100).toFixed(0)}% 上${(T * 100).toFixed(0)}% 下${(B * 100).toFixed(0)}%），正在下载「${name}」`, 'ok');
  } catch (e) {
    showMsg(msg, '处理失败：' + e.message, 'err');
  } finally {
    btnApply.disabled = false;
  }
});