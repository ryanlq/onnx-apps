/* OCR 文字识别（lw.PPOCR.C · PP-OCRv6 Tiny，全部本地运行）
 * 引擎按需加载：只有点了「开始识别」才拉 vendor/lwocr/web-sdk.js（约 10MB）
 * 智能排版：用文字行坐标重建阅读顺序、段落与表格（见 ocr-layout.js）
 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, renderThumbs, pdfjs } from '../common.js';
import { buildBlocks, blocksToText, blocksToMarkdown, dropRepeatedMargins } from './ocr-layout.js';

chrome('ocr');

const $ = id => document.getElementById(id);
const dropzone = $('dropzone');
const panel = $('panel');
const fname = $('fname'), fmeta = $('fmeta'), btnChange = $('btnChange');
const pickWrap = $('pickWrap'), pickBar = $('pickBar'), pickHint = $('pickHint');
const thumbsEl = $('thumbs'), imgList = $('imgList');
const btnAll = $('btnAll'), btnInvert = $('btnInvert'), btnNone = $('btnNone');
const btnRun = $('btnRun'), btnStop = $('btnStop');
const progWrap = $('progWrap'), progBar = $('progBar'), progText = $('progText');
const msg = $('msg');
const resultCard = $('resultCard'), resultsBox = $('results'), stats = $('stats');
const btnCopy = $('btnCopy'), btnTxt = $('btnTxt'), btnMd = $('btnMd'), btnJson = $('btnJson');
const chkSmart = $('chkSmart');

const LOW_SCORE = 0.6;      // 低于此置信度标黄
const LONG_SIDE = 1560;     // 送识别前的最长边上限
const MAX_RENDER = 1600;    // 引擎 maxImageSide，须 >= LONG_SIDE

let src = null;             // { kind:'pdf'|'image', name, bytes?, doc?, numPages?, images? }
let thumbsCtl = null;
let engine = null;
let running = false, cancelFlag = false, loadedScript = false;
let results = [];           // [{ page, lines:[{text,score,box}], error?, w,h }]
let pageBlocks = [];        // [{ page, lines, blocks, error }]
let smart = true;           // 智能排版开关

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 引擎按需加载 ---------- */
let enginePromise = null;
function loadEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      if (!window.LwPpocr) {
        await new Promise((res, rej) => {
          const s = document.createElement('script');
          s.src = new URL('../../vendor/lwocr/web-sdk.js', import.meta.url).href;
          s.onload = () => { loadedScript = true; res(); };
          s.onerror = () => rej(new Error('识别引擎加载失败，请确认 vendor/lwocr/web-sdk.js 存在，并通过本地服务器打开本页'));
          document.head.appendChild(s);
        });
      }
      return await window.LwPpocr.create({ useCls: true, maxImageSide: MAX_RENDER, readingOrder: 'horizontal-ltr' });
    })().catch(e => { enginePromise = null; throw e; });
  }
  return enginePromise;
}

/* ---------- 载入文件 ---------- */
bindDropzone(dropzone, async files => {
  if (!files.length) return;
  hideMsg(msg);
  btnRun.disabled = false;
  resultCard.classList.add('hidden');
  results = []; pageBlocks = [];

  const pdf = files.find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  try {
    if (pdf) {
      const bytes = await readBytes(pdf);
      const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
      src = { kind: 'pdf', name: pdf.name, bytes, doc, numPages: doc.numPages };
      fname.textContent = pdf.name;
      fmeta.textContent = `${doc.numPages} 页 · ${fmtBytes(bytes.length)}`;
      pickWrap.classList.remove('hidden');
      pickBar.classList.remove('hidden');
      thumbsEl.classList.remove('hidden');
      imgList.classList.add('hidden');
      thumbsCtl = await renderThumbs(bytes, thumbsEl, { selectable: true });
      thumbsCtl.setSelected(thumbsCtl.order());
      updatePickHint();
    } else {
      const images = files.filter(f => /^image\//.test(f.type));
      if (!images.length) { showMsg(msg, '只支持 PDF、JPG、PNG、WebP 文件', 'warn'); return; }
      src = { kind: 'image', name: images.length === 1 ? images[0].name : `${images.length} 张图片`, images };
      const total = images.reduce((a, f) => a + f.size, 0);
      fname.textContent = src.name;
      fmeta.textContent = `${images.length} 张 · ${fmtBytes(total)}`;
      pickWrap.classList.remove('hidden');
      pickBar.classList.add('hidden');
      thumbsEl.classList.add('hidden');
      thumbsEl.innerHTML = '';
      imgList.classList.remove('hidden');
      imgList.innerHTML = '';
      images.forEach((f, i) => {
        const row = document.createElement('div');
        row.className = 'mfile';
        row.innerHTML = `<span class="idx">${i + 1}</span><span class="fname">${esc(f.name)}</span><span class="fmeta">${fmtBytes(f.size)}</span>`;
        imgList.appendChild(row);
      });
      thumbsCtl = null;
    }
    dropzone.classList.add('hidden');
    panel.classList.remove('hidden');
    showMsg(msg, src.kind === 'pdf'
      ? `已载入 ${src.numPages} 页，默认全选；点「开始识别」即可（约每页 2 秒）。`
      : `已载入 ${src.images.length} 张图片，点「开始识别」即可（约每张 2 秒）。`, 'info');
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
}, { accept: '.pdf,application/pdf,image/*' });

function updatePickHint() {
  if (!thumbsCtl) return;
  const k = thumbsCtl.selected().length;
  pickHint.textContent = `已选 ${k} / ${thumbsCtl.numPages} 页 · 预计约 ${Math.max(2, k * 2)} 秒`;
  btnRun.disabled = k === 0;
}
thumbsEl.addEventListener('click', e => { if (e.target.closest('.thumb')) updatePickHint(); });
btnAll.addEventListener('click', () => { thumbsCtl && (thumbsCtl.selectAll('all'), updatePickHint()); });
btnInvert.addEventListener('click', () => { thumbsCtl && (thumbsCtl.selectAll('invert'), updatePickHint()); });
btnNone.addEventListener('click', () => { thumbsCtl && (thumbsCtl.selectAll('none'), updatePickHint()); });

/* 智能排版开关 */
smart = !chkSmart || chkSmart.checked;
if (chkSmart) {
  chkSmart.addEventListener('change', () => {
    smart = chkSmart.checked;
    if (results.length) renderResults();
  });
}

btnChange.addEventListener('click', () => {
  if (running) return;
  src = null; thumbsCtl = null; results = []; pageBlocks = [];
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  resultCard.classList.add('hidden');
  progWrap.classList.add('hidden');
  thumbsEl.innerHTML = ''; imgList.innerHTML = '';
  hideMsg(msg);
});

/* ---------- 页面转位图 ----------
 * 注意：SDK 0.1.x 在「内部需要缩放」（长边 > maxImageSide）时会抛
 * drawImage TypeError，因此这里一律自行把长边控制在 LONG_SIDE 以内，
 * 保证引擎拿到的图不会被二次缩放。
 */
async function pdfPageToCanvas(index) {
  const page = await src.doc.getPage(index + 1);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(3, LONG_SIDE / Math.max(base.width, base.height));
  const vp = page.getViewport({ scale });
  const c = document.createElement('canvas');
  c.width = Math.ceil(vp.width);
  c.height = Math.ceil(vp.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  page.cleanup();
  return fitLongSide(c);
}

async function imageToCanvas(file) {
  const bmp = await createImageBitmap(file);
  let w = bmp.width, h = bmp.height;
  const s = Math.min(1, LONG_SIDE / Math.max(w, h));
  w = Math.round(w * s); h = Math.round(h * s);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return c;
}

/* 兜底：确保长边不超过引擎阈值（避免 SDK 缩放路径的 bug） */
function fitLongSide(c) {
  const long = Math.max(c.width, c.height);
  if (long <= LONG_SIDE) return c;
  const s = LONG_SIDE / long;
  const out = document.createElement('canvas');
  out.width = Math.round(c.width * s);
  out.height = Math.round(c.height * s);
  out.getContext('2d').drawImage(c, 0, 0, out.width, out.height);
  return out;
}

/* ---------- 识别 ---------- */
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
  if (running || !src) return;
  const targets = src.kind === 'pdf' ? thumbsCtl.selected() : src.images.map((_, i) => i);
  if (!targets.length) { showMsg(msg, '请至少选择一页再识别', 'warn'); return; }

  running = true; cancelFlag = false; results = [];
  btnRun.disabled = true;
  btnStop.disabled = false;
  btnStop.textContent = '停止';
  btnStop.classList.remove('hidden');
  btnAll.disabled = btnInvert.disabled = btnNone.disabled = true;
  resultCard.classList.add('hidden');
  progWrap.classList.remove('hidden');
  setProg(0, '正在准备识别引擎…');

  try {
    if (!engine) {
      showMsg(msg, '正在加载识别引擎（首次约 10 MB，请稍候）…', 'info');
      const t0 = performance.now();
      engine = await loadEngine();
      const info = (window.LwPpocr && window.LwPpocr.modelInfo) || {};
      showMsg(msg, `引擎就绪（${info.model || 'PP-OCRv6 Tiny'}，${Math.round(performance.now() - t0)} ms）`, 'info');
    }

    for (let k = 0; k < targets.length; k++) {
      if (cancelFlag) break;
      const idx = targets[k];
      const label = src.kind === 'pdf' ? `第 ${k + 1} / ${targets.length} 页` : `第 ${k + 1} / ${targets.length} 张`;
      setProg(k / targets.length, `正在识别${label}…`);
      try {
        const canvas = src.kind === 'pdf' ? await pdfPageToCanvas(idx) : await imageToCanvas(src.images[idx]);
        const r = await engine.recognize(canvas);
        results.push({
          page: idx + 1,
          w: canvas.width, h: canvas.height,
          lines: (r.lines || []).map(l => ({
            text: l.text,
            score: typeof l.rec_score === 'number' ? l.rec_score : 0,
            box: Array.isArray(l.box) ? l.box : null,
          })),
          timing: r.timing || null,
        });
      } catch (e) {
        results.push({ page: idx + 1, lines: [], error: e.message || String(e) });
      }
      // 及时释放大画布
      await new Promise(r => setTimeout(r, 0));
    }

    const stopped = cancelFlag;
    setProg(1, stopped ? `已停止，完成 ${results.length} / ${targets.length} 页` : `识别完成，共 ${results.length} 页`);
    renderResults();
    const chars = countChars();
    showMsg(msg, stopped
      ? `已停止：完成 ${results.length} 页，识别 ${chars} 个字符（已有结果可导出）`
      : `完成：${results.length} 页，识别 ${chars} 个字符`, stopped ? 'warn' : 'ok');
  } catch (e) {
    showMsg(msg, '识别失败：' + (e.message || e) + (e.code ? `（${e.code}）` : ''), 'err');
  } finally {
    running = false;
    btnRun.disabled = false;
    btnStop.classList.add('hidden');
    btnAll.disabled = btnInvert.disabled = btnNone.disabled = false;
    setTimeout(() => { if (!running) progWrap.classList.add('hidden'); }, 2500);
  }
});

/* ---------- 结果渲染 ---------- */
function textOf(r) { return r.lines.map(l => l.text).join('\n'); }
function fullText() {
  return results.map(r => `【第 ${r.page} 页】\n` + (r.error ? `（识别失败：${r.error}）` : textOf(r))).join('\n\n');
}
function smartText() {
  return pageBlocks.map(pg => `【第 ${pg.page} 页】\n` + (pg.error ? `（识别失败：${pg.error}）` : blocksToText(pg.blocks))).join('\n\n');
}
function countChars() { return results.reduce((a, r) => a + textOf(r).replace(/\s/g, '').length, 0); }

/* 智能排版：跨页去页眉页脚 + 逐页重建段落与表格 */
function computeAll() {
  let pages = results.map(r => ({ page: r.page, lines: r.lines, width: r.w, height: r.h, error: r.error, timing: r.timing }));
  if (pages.length >= 3) {
    const { pages: filtered } = dropRepeatedMargins(pages);
    pages = filtered;
  }
  pageBlocks = pages.map(pg => ({
    page: pg.page,
    error: pg.error,
    lines: pg.lines,
    blocks: pg.error ? [] : buildBlocks(pg.lines, pg.width, pg.height),
  }));
}

function renderBlock(blocks, host) {
  for (const b of blocks) {
    if (b.type === 'table') {
      const table = document.createElement('table');
      table.className = 'ocr-table';
      const thead = document.createElement('thead');
      const trh = document.createElement('tr');
      for (const c of b.rows[0] || []) {
        const th = document.createElement('th');
        th.textContent = c;
        trh.appendChild(th);
      }
      thead.appendChild(trh);
      table.appendChild(thead);
      const tbody = document.createElement('tbody');
      for (const row of b.rows.slice(1)) {
        const tr = document.createElement('tr');
        for (const c of row) {
          const td = document.createElement('td');
          td.textContent = c;
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      host.appendChild(table);
    } else if (b.type === 'heading') {
      const h = document.createElement(b.level === 1 ? 'div' : 'div');
      h.className = 'ocr-heading' + (b.level === 1 ? ' lv1' : '');
      h.textContent = b.text;
      host.appendChild(h);
    } else {
      const p = document.createElement('p');
      p.className = 'ocr-para';
      p.textContent = b.text;
      host.appendChild(p);
    }
  }
}

function renderResults() {
  resultsBox.innerHTML = '';
  let low = 0, empty = 0, failed = 0, tables = 0;

  if (smart) computeAll();

  const pages = smart
    ? pageBlocks.map(pg => ({ page: pg.page, error: pg.error, lines: pg.lines, blocks: pg.blocks }))
    : results.map(r => ({ page: r.page, error: r.error, lines: r.lines }));

  pages.forEach((r, n) => {
    const d = document.createElement('details');
    d.className = 'ocr-page';
    if (n === 0) d.open = true;
    const pageLow = r.lines.filter(l => (l.score || 0) < LOW_SCORE).length;
    low += pageLow;
    if (!r.lines.length && !r.error) empty++;
    if (r.error) failed++;
    if (r.blocks) tables += r.blocks.filter(b => b.type === 'table').length;

    const sum = document.createElement('summary');
    let meta = r.error ? '识别失败' : (r.lines.length ? `${r.lines.length} 行` : '无文字');
    if (r.blocks && tables) {
      const t = r.blocks.filter(b => b.type === 'table').length;
      if (t) meta += ` · ${t} 个表格`;
    }
    if (pageLow) meta += ` · ${pageLow} 行低置信`;
    sum.innerHTML = `第 ${r.page} 页 <span class="s">${esc(meta)}</span>`;
    d.appendChild(sum);

    const body = document.createElement('div');
    body.className = 'ocr-body';
    if (r.error) {
      body.innerHTML = `<div class="ocr-empty" style="color:var(--danger)">识别失败：${esc(r.error)}</div>`;
    } else if (!r.lines.length) {
      body.innerHTML = `<div class="ocr-empty">（本页没有识别到文字）</div>`;
    } else if (smart) {
      renderBlock(r.blocks, body);
    } else {
      for (const l of r.lines) {
        const line = document.createElement('div');
        line.className = 'ocr-line' + ((l.score || 0) < LOW_SCORE ? ' low' : '');
        const t = document.createElement('span');
        t.className = 't';
        t.textContent = l.text;
        const s = document.createElement('span');
        s.className = 's';
        s.title = '识别置信度';
        s.textContent = (l.score || 0).toFixed(2);
        line.appendChild(t); line.appendChild(s);
        body.appendChild(line);
      }
    }
    d.appendChild(body);
    resultsBox.appendChild(d);
  });

  const bits = [`共 ${results.length} 页`, `${countChars()} 个字符`];
  if (smart && tables) bits.push(`${tables} 个表格已还原`);
  if (low) bits.push(`${low} 行置信度偏低（已标黄，建议人工复核）`);
  if (empty) bits.push(`${empty} 页无文字`);
  if (failed) bits.push(`${failed} 页失败`);
  stats.textContent = bits.join(' · ');
  resultCard.classList.remove('hidden');
  const hasText = results.some(r => r.lines.length);
  btnTxt.disabled = btnJson.disabled = btnCopy.disabled = btnMd.disabled = !hasText;
}

/* ---------- 导出 ---------- */
function outBase() {
  if (!src) return 'OCR';
  return src.kind === 'pdf' ? src.name.replace(/\.pdf$/i, '') : src.name.replace(/\.[^.]+$/, '').replace(/\s*·\s*$/, '');
}

btnTxt.addEventListener('click', () => {
  const name = `${outBase()}_OCR.txt`;
  const text = smart ? smartText() : fullText();
  downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), name);
  showMsg(msg, `已下载「${name}」`, 'ok');
});

btnMd.addEventListener('click', () => {
  if (smart) computeAll();
  const md = pageBlocks.length
    ? pageBlocks.map(pg => `## 第 ${pg.page} 页\n\n` + (pg.error ? `> 识别失败：${pg.error}` : blocksToMarkdown(pg.blocks))).join('\n\n')
    : blocksToMarkdown(buildBlocks(results[0].lines, results[0].w, results[0].h));
  const name = `${outBase()}_OCR.md`;
  downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), name);
  showMsg(msg, `已下载「${name}」`, 'ok');
});

btnJson.addEventListener('click', () => {
  if (smart) computeAll();
  const data = {
    file: src && src.name,
    engine: (window.LwPpocr && window.LwPpocr.modelInfo && window.LwPpocr.modelInfo.model) || 'PP-OCRv6 Tiny',
    createdAt: new Date().toISOString(),
    summary: stats.textContent,
    smartLayout: smart,
    pages: results.map((r, i) => ({
      page: r.page,
      width: r.w, height: r.h,
      error: r.error || undefined,
      lines: r.lines.map(l => ({
        text: l.text,
        score: Number((l.score || 0).toFixed(4)),
        box: l.box || undefined,
      })),
      blocks: smart && pageBlocks[i]
        ? pageBlocks[i].blocks.map(b => b.type === 'table'
          ? { type: 'table', rows: b.rows }
          : { type: b.type, text: b.text, ...(b.level ? { level: b.level } : {}) })
        : undefined,
    })),
  };
  const name = `${outBase()}_OCR.json`;
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }), name);
  showMsg(msg, `已下载「${name}」`, 'ok');
});

btnCopy.addEventListener('click', async () => {
  if (smart) computeAll();
  const text = smart ? smartText() : fullText();
  try {
    await navigator.clipboard.writeText(text);
    showMsg(msg, `已复制 ${text.length} 个字符到剪贴板`, 'ok');
  } catch (_) {
    // 剪贴板不可用时退回选中文本
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    showMsg(msg, ok ? '已复制到剪贴板' : '复制失败，请手动选中文字复制', ok ? 'ok' : 'err');
  }
});
