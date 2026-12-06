/* N-up 拼版：PDF.js 逐页渲染 PNG → pdf-lib 网格拼接 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName, pdfjs } from '../common.js';

chrome('nup');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const nSel = document.getElementById('n');
const gapSel = document.getElementById('gap');
const marginSel = document.getElementById('margin');
const dpiSel = document.getElementById('dpi');
const btnApply = document.getElementById('btnApply');
const msg = document.getElementById('msg');

let current = null;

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
    showMsg(msg, `已读取 ${current.pageCount} 页，选择布局后点「生成拼版并下载」`, 'info');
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
  const n = parseInt(nSel.value, 10);
  const cols = Math.round(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const gap = parseFloat(gapSel.value);
  const margin = parseFloat(marginSel.value);
  const scale = parseFloat(dpiSel.value);
  btnApply.disabled = true;

  try {
    const { PDFDocument } = window.PDFLib;
    showMsg(msg, '正在渲染页面…', 'info');
    const pdf = await pdfjs.getDocument({ data: current.bytes.slice() }).promise;

    // 第一页信息确定输出页面尺寸（以第一页的显示方向为准）
    const first = await pdf.getPage(1);
    let rot = ((first.rotate || 0) % 360 + 360) % 360;
    let fvp = first.getViewport({ scale: 1 });
    let pw = fvp.width, ph = fvp.height;
    // 用 pdf-lib 拿第一页的 MediaBox 尺寸（pdf.js viewport 已含旋转，取其显示尺寸）
    const srcDoc = await loadPdfDoc(current.bytes);
    const sheetW = pw, sheetH = ph;
    first.cleanup();

    const outDoc = await PDFDocument.create();
    const total = pdf.numPages;
    const perSheet = cols * rows;
    const sheets = Math.ceil(total / perSheet);

    // 预渲染全部页面
    const pngs = [];
    for (let i = 1; i <= total; i++) {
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
      const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      pngs.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: canvas.width, h: canvas.height });
      if (i % 5 === 0 || i === total) showMsg(msg, `已渲染 ${i} / ${total} 页…`, 'info');
      canvas.width = 0; canvas.height = 0;
    }

    showMsg(msg, '正在拼版…', 'info');
    const cellW = (sheetW - margin * 2 - gap * (cols - 1)) / cols;
    const cellH = (sheetH - margin * 2 - gap * (rows - 1)) / rows;

    for (let s = 0; s < sheets; s++) {
      const sheet = outDoc.addPage([sheetW, sheetH]);
      for (let k = 0; k < perSheet; k++) {
        const idx = s * perSheet + k;
        if (idx >= total) break;
        const png = pngs[idx];
        const img = await outDoc.embedPng(png.bytes);
        // 适配单元格（等比）
        const sc = Math.min(cellW / png.w, cellH / png.h);
        const dw = png.w * sc, dh = png.h * sc;
        const r = Math.floor(k / cols), c = k % cols;
        const x = margin + c * (cellW + gap) + (cellW - dw) / 2;
        const y = sheetH - margin - (r + 1) * cellH - r * gap + (cellH - dh) / 2;
        sheet.drawImage(img, { x, y, width: dw, height: dh });
      }
    }

    const out = await outDoc.save();
    const name = `${baseName(current.name)}_${n}up_${sheets}页版.pdf`;
    downloadBlob(new Blob([out], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：${total} 页 → ${sheets} 张拼版纸（每张 ${perSheet} 页），正在下载「${name}」（${fmtBytes(out.length)}）`, 'ok');
  } catch (e) {
    showMsg(msg, '处理失败：' + e.message, 'err');
  } finally {
    btnApply.disabled = false;
  }
});