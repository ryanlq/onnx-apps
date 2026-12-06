/* PDF 灰度化：逐页渲染 → canvas 灰度 → 重建 PDF */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName, pdfjs } from '../common.js';

chrome('grayscale');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const dpiSel = document.getElementById('dpi');
const fmtSel = document.getElementById('fmt');
const btnApply = document.getElementById('btnApply');
const msg = document.getElementById('msg');

let current = null;

bindDropzone(dropzone, async files => {
  if (!files.length) return;
  hideMsg(msg);
  try {
    const file = files[0];
    const bytes = await readBytes(file);
    const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    current = { name: file.name, bytes, pageCount: pdf.numPages };
    dropzone.classList.add('hidden');
    panel.classList.remove('hidden');
    fname.textContent = file.name;
    fmeta.textContent = `${pdf.numPages} 页 · ${fmtBytes(bytes.length)}`;
    showMsg(msg, `已读取 ${pdf.numPages} 页，点「灰度化并下载」开始`, 'info');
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
  const scale = parseFloat(dpiSel.value);
  const fmt = fmtSel.value;
  btnApply.disabled = true;
  try {
    const { PDFDocument } = window.PDFLib;
    const pdf = await pdfjs.getDocument({ data: current.bytes.slice() }).promise;
    const out = await PDFDocument.create();
    for (let i = 1; i <= pdf.numPages; i++) {
      showMsg(msg, `正在转换 ${i} / ${pdf.numPages} 页…`, 'info');
      const page = await pdf.getPage(i);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width);
      canvas.height = Math.ceil(vp.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      page.cleanup();
      // ITU-R BT.601 亮度公式
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = img.data;
      for (let k = 0; k < d.length; k += 4) {
        const g = (d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114) | 0;
        d[k] = d[k + 1] = d[k + 2] = g;
      }
      ctx.putImageData(img, 0, 0);
      const blob = await new Promise(res => fmt === 'image/png' ? canvas.toBlob(res, fmt) : canvas.toBlob(res, fmt, 0.9));
      const ubytes = new Uint8Array(await blob.arrayBuffer());
      const emb = fmt === 'image/png' ? await out.embedPng(ubytes) : await out.embedJpg(ubytes);
      // 页面尺寸 = 显示尺寸（pt）
      const base = page.getViewport ? null : null;
      const vp1 = await (async () => { const pg = await pdfjsGetPageDims(pdf, i); return pg; })();
      const pg = out.addPage([vp1.w, vp1.h]);
      pg.drawImage(emb, { x: 0, y: 0, width: vp1.w, height: vp1.h });
      canvas.width = 0; canvas.height = 0;
    }
    const outBytes = await out.save();
    const name = `${baseName(current.name)}_灰度.pdf`;
    downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：${pdf.numPages} 页已灰度化，正在下载「${name}」（${fmtBytes(outBytes.length)}）`, 'ok');
  } catch (e) {
    showMsg(msg, '处理失败：' + e.message, 'err');
  } finally {
    btnApply.disabled = false;
  }
});

/** 拿第 i 页的显示尺寸（pt，含旋转） */
async function pdfjsGetPageDims(pdf, i) {
  const page = await pdf.getPage(i);
  const vp = page.getViewport({ scale: 1 });
  page.cleanup();
  return { w: vp.width, h: vp.height };
}