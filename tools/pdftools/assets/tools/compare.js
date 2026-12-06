/* PDF 对比：逐页渲染 → 像素哈希比对 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, pdfjs } from '../common.js';

chrome('compare');

const zoneA = document.getElementById('zoneA');
const zoneB = document.getElementById('zoneB');
const barA = document.getElementById('barA');
const barB = document.getElementById('barB');
const fnameA = document.getElementById('fnameA');
const fmetaA = document.getElementById('fmetaA');
const fnameB = document.getElementById('fnameB');
const fmetaB = document.getElementById('fmetaB');
const resultCard = document.getElementById('resultCard');
const resultSummary = document.getElementById('resultSummary');
const pairs = document.getElementById('pairs');
const msg = document.getElementById('msg');

let docA = null, docB = null; // { name, pdf }

async function loadSide(zone, side) {
  return new Promise(resolve => {
    bindDropzone(zone, async files => {
      if (!files.length) { resolve(null); return; }
      try {
        const file = files[0];
        const bytes = await readBytes(file);
        const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
        const target = side === 'A' ? docA : docB;
        const info = { name: file.name, pdf, size: bytes.length };
        if (side === 'A') {
          docA = info;
          zoneA.classList.add('hidden');
          barA.classList.remove('hidden');
          fnameA.textContent = file.name;
          fmetaA.textContent = `${pdf.numPages} 页 · ${fmtBytes(bytes.length)}`;
        } else {
          docB = info;
          zoneB.classList.add('hidden');
          barB.classList.remove('hidden');
          fnameB.textContent = file.name;
          fmetaB.textContent = `${pdf.numPages} 页 · ${fmtBytes(bytes.length)}`;
        }
        resolve(info);
      } catch (e) {
        showMsg(msg, `文件 ${side} 读取失败：` + e.message, 'err');
        resolve(null);
      }
    });
  });
}

async function renderPage(pdf, i, width = 240) {
  const page = await pdf.getPage(i + 1);
  const base = page.getViewport({ scale: 1 });
  const scale = width / base.width;
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vp.width);
  canvas.height = Math.ceil(vp.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  page.cleanup();
  return canvas;
}

/** 轻量差异估计：缩到 32x45 后逐通道比较，返回差异像素比例 */
function diffRatio(canvasA, canvasB) {
  const W = 48, H = 64;
  const grab = c => {
    const t = document.createElement('canvas');
    t.width = W; t.height = H;
    const ctx = t.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(c, 0, 0, W, H);
    return ctx.getImageData(0, 0, W, H).data;
  };
  const a = grab(canvasA), b = grab(canvasB);
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.abs(a[i] - b[i]) + Math.abs(a[i+1] - b[i+1]) + Math.abs(a[i+2] - b[i+2]);
    if (d > 30) diff++;
  }
  return diff / (a.length / 4);
}

const pending = [];
let started = false;

async function maybeCompare() {
  if (started) return;
  if (!docA || !docB) return;
  started = true;
  hideMsg(msg);
  resultCard.classList.remove('hidden');
  pairs.innerHTML = '';
  showMsg(msg, '正在逐页比对…', 'info');

  try {
    const n = Math.max(docA.pdf.numPages, docB.pdf.numPages);
    let diffPages = 0;
    const ratios = [];
    for (let i = 0; i < n; i++) {
      const hasA = i < docA.pdf.numPages;
      const hasB = i < docB.pdf.numPages;
      let cls = 'same', r = 0;
      let canvasA = null, canvasB = null;
      if (hasA) canvasA = await renderPage(docA.pdf, i);
      if (hasB) canvasB = await renderPage(docB.pdf, i);
      if (hasA && hasB) {
        r = diffRatio(canvasA, canvasB);
        if (r > 0.005) { cls = 'diff'; diffPages++; }
      } else {
        cls = 'diff'; diffPages++;
        // 缺失侧画占位
        const miss = document.createElement('canvas');
        miss.width = 180; miss.height = 240;
        const mctx = miss.getContext('2d');
        mctx.fillStyle = '#f3f4f6';
        mctx.fillRect(0, 0, 180, 240);
        mctx.fillStyle = '#9ca3af';
        mctx.font = '13px sans-serif';
        mctx.textAlign = 'center';
        mctx.fillText(hasA ? '（B 缺此页）' : '（A 缺此页）', 90, 124);
        if (hasA) canvasB = miss; else canvasA = miss;
      }
      ratios.push(r);

      const pair = document.createElement('div');
      pair.className = 'pair ' + cls;
      pair.innerHTML = `
        <div class="pnum" style="grid-column:1/3">第 ${i + 1} 页
          <span class="diff-badge ${cls === 'same' ? 'same' : 'diff'}">${cls === 'same' ? '一致' : (hasA && hasB ? '差异 ' + (r * 100).toFixed(1) + '%' : '缺页')}</span>
        </div>
        <div class="pwrap"><div class="plabel">A</div></div>
        <div class="pwrap"><div class="plabel">B</div></div>`;
      const wraps = pair.querySelectorAll('.pwrap');
      canvasA.style.maxWidth = '100%';
      canvasB.style.maxWidth = '100%';
      wraps[0].appendChild(canvasA);
      wraps[1].appendChild(canvasB);
      pairs.appendChild(pair);
    }

    const sameCount = n - diffPages;
    resultSummary.innerHTML = `比对完成：共 ${n} 页，<span style="color:#059669">一致 ${sameCount} 页</span>，<span style="color:#dc2626">差异 ${diffPages} 页</span>${docA.pdf.numPages !== docB.pdf.numPages ? `（页数不同：A ${docA.pdf.numPages} 页 / B ${docB.pdf.numPages} 页）` : ''}`;
    showMsg(msg, '比对完成', 'ok');
  } catch (e) {
    showMsg(msg, '比对失败：' + e.message, 'err');
  }
}

// 绑定两侧拖放；任一侧加载完成后尝试比对
loadSide(zoneA, 'A').then(() => maybeCompare());
loadSide(zoneB, 'B').then(() => maybeCompare());
// 由于 bindDropzone 是回调式，改为内部触发
function bindRerun() { setTimeout(maybeCompare, 200); }
const obs = new MutationObserver(bindRerun);
obs.observe(document.body, { childList: true, subtree: true });