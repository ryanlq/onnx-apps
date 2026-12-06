/* PDF 转图片 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName, pdfjs } from '../common.js';

chrome('pdf2img');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const formatSel = document.getElementById('format');
const scaleSel = document.getElementById('scale');
const qualitySel = document.getElementById('quality');
const qualityRow = document.getElementById('qualityRow');
const btnConvert = document.getElementById('btnConvert');
const msg = document.getElementById('msg');

let current = null;

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

function syncQuality() {
  qualityRow.style.display = formatSel.value === 'image/png' ? 'none' : 'flex';
}
formatSel.addEventListener('change', syncQuality);
syncQuality();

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
    showMsg(msg, `已读取 ${current.pageCount} 页，选择格式后点「转换为图片并下载」`, 'info');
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

btnConvert.addEventListener('click', async () => {
  if (!current) return;
  const fmt = formatSel.value;
  const ext = EXT[fmt];
  const scale = parseFloat(scaleSel.value);
  const quality = parseFloat(qualitySel.value);
  btnConvert.disabled = true;
  showMsg(msg, '正在渲染第 1 页…', 'info');

  try {
    const pdf = await pdfjs.getDocument({ data: current.bytes.slice() }).promise;
    const canvases = [];
    const blobs = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      // 单页尺寸保护：超过 8192px 自动降倍率
      let s = scale;
      if (Math.max(vp.width, vp.height) > 8192) {
        s = scale * (8192 / Math.max(vp.width, vp.height));
      }
      const vp2 = page.getViewport({ scale: s });
      canvas.width = Math.floor(vp2.width);
      canvas.height = Math.floor(vp2.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp2 }).promise;
      page.cleanup();
      const blob = await new Promise(res => fmt === 'image/png' ? canvas.toBlob(res, fmt) : canvas.toBlob(res, fmt, quality));
      if (!blob) throw new Error(`第 ${i} 页编码失败`);
      blobs.push(blob);
      canvases.push(canvas);
      showMsg(msg, `已转换 ${i} / ${pdf.numPages} 页…`, 'info');
    }

    const base = baseName(current.name);
    if (blobs.length === 1) {
      const name = `${base}.${ext}`;
      downloadBlob(blobs[0], name);
      showMsg(msg, `完成：1 页已转为 ${ext.toUpperCase()}，正在下载「${name}」（${fmtBytes(blobs[0].size)}）`, 'ok');
    } else {
      const zip = new window.JSZip();
      for (let i = 0; i < blobs.length; i++) {
        const num = String(i + 1).padStart(3, '0');
        zip.file(`${base}_${num}.${ext}`, blobs[i]);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      const zipName = `${base}_图片_${blobs.length}张.zip`;
      downloadBlob(zipBlob, zipName);
      const total = blobs.reduce((s, b) => s + b.size, 0);
      showMsg(msg, `完成：${blobs.length} 页已转为 ${ext.toUpperCase()}，打包「${zipName}」（${fmtBytes(total)}）`, 'ok');
    }
    for (const c of canvases) { c.width = 0; c.height = 0; }
  } catch (e) {
    showMsg(msg, '转换失败：' + e.message, 'err');
  } finally {
    btnConvert.disabled = false;
  }
});