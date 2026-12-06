/* PDF 压缩（扫描件 / 图片型 PDF 重编码）
 * 流程：pdf.js 逐页渲染 → JPEG 重编码 → pdf-lib 按原页面尺寸重建
 * 注意：压缩后页面变成图片，原有文字层会丢失（页面上有检测与提示）
 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName, loadPdfDoc, pdfjs } from '../common.js';

chrome('compress');

const $ = id => document.getElementById(id);
const dropzone = $('dropzone'), panel = $('panel');
const fname = $('fname'), fmeta = $('fmeta'), btnChange = $('btnChange');
const textWarn = $('textWarn');
const levelSel = $('level'), targetRow = $('targetRow'), targetKB = $('targetKB'), grayChk = $('gray');
const btnRun = $('btnRun'), btnStop = $('btnStop');
const progWrap = $('progWrap'), progBar = $('progBar'), progText = $('progText');
const msg = $('msg');
const resultCard = $('resultCard'), resultHint = $('resultHint'), sizeCompare = $('sizeCompare'), btnDl = $('btnDl');

const MAX_PIXELS = 16e6;   // 单页像素上限，防止超大页面撑爆内存
const MAX_SIDE = 8192;

const LEVELS = {
  light: { dpi: 200, q: 0.82 },
  standard: { dpi: 150, q: 0.72 },
  strong: { dpi: 118, q: 0.58 },
};
// 目标体积模式下的候选档位（从大到小）
const CANDIDATES = [
  [220, 0.86], [200, 0.82], [180, 0.78], [160, 0.74], [150, 0.70],
  [140, 0.68], [130, 0.64], [118, 0.58], [110, 0.54], [96, 0.50], [80, 0.45],
];

let current = null;      // { name, bytes, pdf, numPages }
let running = false, cancelFlag = false;
let result = null;       // { blob, name, before, after, usedDpi, usedQ }

/* ---------- 载入 ---------- */
bindDropzone(dropzone, async files => {
  if (!files.length) return;
  hideMsg(msg);
  resultCard.classList.add('hidden');
  try {
    const file = files[0];
    const bytes = await readBytes(file);
    const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    current = { name: file.name, bytes, pdf, numPages: pdf.numPages };

    dropzone.classList.add('hidden');
    panel.classList.remove('hidden');
    fname.textContent = file.name;
    fmeta.textContent = `${pdf.numPages} 页 · ${fmtBytes(bytes.length)}`;

    // 采样检测文字层
    let chars = 0;
    const sample = [...new Set([1, Math.ceil(pdf.numPages / 2), pdf.numPages])].filter(n => n >= 1 && n <= pdf.numPages);
    for (const n of sample) {
      try {
        const page = await pdf.getPage(n);
        const tc = await page.getTextContent();
        chars += tc.items.reduce((a, it) => a + (it.str || '').trim().length, 0);
        page.cleanup();
      } catch (_) { /* 单页失败不影响 */ }
    }
    const perPage = chars / Math.max(1, sample.length);
    const hasText = perPage >= 20;
    textWarn.classList.toggle('hidden', !hasText);
    current.hasText = hasText;

    showMsg(msg, hasText
      ? `已载入 ${pdf.numPages} 页，检测到文字层；压缩后文字会变成图片。`
      : `已载入 ${pdf.numPages} 页，未检测到文字层（扫描件），适合压缩。`, hasText ? 'warn' : 'info');
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
});

btnChange.addEventListener('click', () => {
  if (running) return;
  current = null; result = null;
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  resultCard.classList.add('hidden');
  progWrap.classList.add('hidden');
  textWarn.classList.add('hidden');
  hideMsg(msg);
});

levelSel.addEventListener('change', () => {
  targetRow.classList.toggle('hidden', levelSel.value !== 'target');
});

/* ---------- 渲染 ---------- */
async function renderPageJpeg(pdf, pageNo, dpi, quality, gray) {
  const page = await pdf.getPage(pageNo);
  const base = page.getViewport({ scale: 1 });   // 已含页面旋转
  let scale = dpi / 72;
  let w = base.width * scale, h = base.height * scale;
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)), MAX_SIDE / Math.max(w, h));
  if (k < 1) scale *= k;
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(vp.width));
  canvas.height = Math.max(1, Math.round(vp.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  page.cleanup();

  if (gray) {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
  }

  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', quality));
  if (!blob) throw new Error('页面编码失败');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  canvas.width = canvas.height = 0;   // 尽快释放
  return { bytes, wPt: base.width, hPt: base.height };
}

/* ---------- 目标体积：先采样估总量 ---------- */
async function pickCandidate(pdf, numPages, targetBytes, gray) {
  const sample = [...new Set([1, Math.ceil(numPages / 2), numPages])].filter(n => n >= 1 && n <= numPages).slice(0, 3);
  for (const [dpi, q] of CANDIDATES) {
    let sum = 0;
    for (const n of sample) {
      const { bytes } = await renderPageJpeg(pdf, n, dpi, q, gray);
      sum += bytes.length;
    }
    const est = (sum / sample.length) * numPages * 1.03;
    if (est <= targetBytes) return { dpi, q, est };
  }
  const [dpi, q] = CANDIDATES[CANDIDATES.length - 1];
  return { dpi, q, est: Infinity };
}

/* ---------- 压缩 ---------- */
function setProg(ratio, text) {
  progBar.style.width = Math.round(Math.max(0, Math.min(1, ratio)) * 100) + '%';
  if (text != null) progText.textContent = text;
}

btnStop.addEventListener('click', () => {
  cancelFlag = true;
  btnStop.disabled = true;
  btnStop.textContent = '正在停止…';
});

btnRun.addEventListener('click', async () => {
  if (running || !current) return;
  const mode = levelSel.value;
  const gray = grayChk.checked;
  const targetBytes = mode === 'target' ? Math.max(20, parseInt(targetKB.value, 10) || 500) * 1024 : 0;

  running = true; cancelFlag = false; result = null;
  btnRun.disabled = true;
  btnStop.disabled = false;
  btnStop.textContent = '停止';
  btnStop.classList.remove('hidden');
  resultCard.classList.add('hidden');
  progWrap.classList.remove('hidden');
  setProg(0, '准备中…');

  try {
    let dpi, q;
    if (mode === 'target') {
      setProg(0.02, `正在估算合适画质（目标 ${fmtBytes(targetBytes)}）…`);
      const picked = await pickCandidate(current.pdf, current.numPages, targetBytes, gray);
      dpi = picked.dpi; q = picked.q;
      if (!isFinite(picked.est)) {
        showMsg(msg, `按最低档位（${dpi} DPI）估算仍可能超过目标体积，将使用最低档继续压缩。`, 'warn');
      }
    } else {
      ({ dpi, q } = LEVELS[mode]);
    }

    const out = await window.PDFLib.PDFDocument.create();
    const outBytes = [];
    for (let i = 1; i <= current.numPages; i++) {
      if (cancelFlag) break;
      setProg((i - 1) / current.numPages, `正在压缩第 ${i} / ${current.numPages} 页…（${dpi} DPI，质量 ${Math.round(q * 100)}%）`);
      const page = await renderPageJpeg(current.pdf, i, dpi, q, gray);
      const img = await out.embedJpg(page.bytes);
      const p = out.addPage([page.wPt, page.hPt]);
      p.drawImage(img, { x: 0, y: 0, width: page.wPt, height: page.hPt });
      outBytes.push(page.bytes.length);
      await new Promise(r => setTimeout(r, 0));
    }

    if (cancelFlag) {
      setProg(1, `已停止，完成 ${outBytes.length} / ${current.numPages} 页`);
      showMsg(msg, '已停止，未生成文件。', 'warn');
      return;
    }

    setProg(0.99, '正在生成 PDF…');
    try {
      const src = await loadPdfDoc(current.bytes);
      const title = src.getTitle(), author = src.getAuthor(), subject = src.getSubject(), keywords = src.getKeywords();
      if (title) out.setTitle(title);
      if (author) out.setAuthor(author);
      if (subject) out.setSubject(subject);
      if (keywords) out.setKeywords(keywords);
    } catch (_) { /* 元数据读不到就不复制 */ }

    const saved = await out.save();
    const blob = new Blob([saved], { type: 'application/pdf' });
    const before = current.bytes.length, after = blob.size;
    const pct = before ? Math.round((1 - after / before) * 100) : 0;

    result = { blob, name: baseName(current.name) + '_压缩.pdf', before, after, dpi, q };
    setProg(1, '完成');

    resultHint.textContent = `${current.numPages} 页 · ${dpi} DPI · 质量 ${Math.round(q * 100)}%${gray ? ' · 灰度' : ''}`;
    sizeCompare.innerHTML = `
      <div class="sc-cell"><span class="sc-k">原文件</span><b>${fmtBytes(before)}</b></div>
      <div class="sc-arrow">→</div>
      <div class="sc-cell"><span class="sc-k">压缩后</span><b class="ok">${fmtBytes(after)}</b></div>
      <div class="sc-cell"><span class="sc-k">变化</span><b class="${pct > 0 ? 'ok' : 'warn'}">${pct > 0 ? '-' + pct + '%' : '+' + Math.abs(pct) + '%'}</b></div>`;

    resultCard.classList.remove('hidden');
    if (after >= before * 0.98) {
      showMsg(msg, `压缩后体积几乎没有变化（${fmtBytes(before)} → ${fmtBytes(after)}）。这份文件可能本来就是文字型 PDF，转成图片反而更大；建议换“轻度”或保留原文件。`, 'warn');
    } else {
      showMsg(msg, `完成：${fmtBytes(before)} → ${fmtBytes(after)}，减少 ${pct}%`, 'ok');
    }
  } catch (e) {
    showMsg(msg, '压缩失败：' + (e.message || e), 'err');
  } finally {
    running = false;
    btnRun.disabled = false;
    btnStop.classList.add('hidden');
    btnStop.disabled = false;
    setTimeout(() => { if (!running) progWrap.classList.add('hidden'); }, 2500);
  }
});

btnDl.addEventListener('click', () => {
  if (!result) return;
  downloadBlob(result.blob, result.name);
  showMsg(msg, `已下载「${result.name}」`, 'ok');
});