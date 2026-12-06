/* PDF 工坊 · 工具页通用组件（ESM）
 * 依赖：vendor/pdf-lib.min.js（window.PDFLib）、vendor/jszip.min.js（window.JSZip）
 * 全部处理在本机浏览器完成，无任何网络请求（除本页面静态资源）。
 */
import * as pdfjs from '../vendor/pdfjs/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;

export { pdfjs };

/* ---------- 页面框架 ---------- */
export function chrome(active) {
  const tools = [
    ['merge', '合并 PDF', 'merge.html'],
    ['split', '拆分 PDF', 'split.html'],
    ['rotate', '旋转页面', 'rotate.html'],
    ['delete', '删除页面', 'delete.html'],
    ['extract', '提取页面', 'extract.html'],
    ['organize', '页面重排', 'organize.html'],
  ];
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="inner">
      <a class="brand" href="../index.html"><span class="logo">PDF</span>PDF 工坊</a>
      <span class="badge-privacy">✓ 文件只在本机处理，不上传</span>
    </div>`;
  document.body.prepend(header);

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `全部处理在您的浏览器本地完成，文件不会离开本机。${active ? '' : ''}
    <span class="sep">|</span><a href="../index.html">返回首页</a>`;
  document.body.appendChild(footer);
}

/* ---------- 小工具 ---------- */
export function fmtBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}

export function showMsg(el, text, type = 'info') {
  el.className = 'msg show ' + type;
  el.textContent = text;
}
export function hideMsg(el) { el.className = 'msg'; el.textContent = ''; }

export function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}

export function baseName(name) { return name.replace(/\.pdf$/i, ''); }

/* 解析页码范围 "1-3,5,7-"（1 起始）→ 0 起始索引数组（去重、保序、过滤越界） */
export function parseRanges(str, numPages) {
  const out = [];
  const seen = new Set();
  const parts = String(str || '').split(/[,，;；\s]+/).filter(Boolean);
  for (const p of parts) {
    let a, b;
    const m = p.match(/^(\d+)?\s*-\s*(\d+)?$/);
    if (m) {
      a = m[1] ? parseInt(m[1], 10) : 1;
      b = m[2] ? parseInt(m[2], 10) : numPages;
    } else if (/^\d+$/.test(p)) {
      a = b = parseInt(p, 10);
    } else {
      throw new Error(`无法识别的页码："${p}"`);
    }
    for (let i = a; i <= b; i++) {
      if (i >= 1 && i <= numPages && !seen.has(i)) { seen.add(i); out.push(i - 1); }
    }
  }
  return out;
}

/* ---------- 文件选择 / 拖放 ---------- */
export function bindDropzone(zone, onFile, opts = {}) {
  const accept = opts.accept || zone.dataset.accept || '.pdf,application/pdf';
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.multiple = !!zone.dataset.multiple;
  input.className = 'hidden';
  document.body.appendChild(input);
  if (!zone.dataset.multiple) input.multiple = false;

  zone.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    if (input.files.length) onFile([...input.files]);
    input.value = '';
  });

  let depth = 0;
  zone.addEventListener('dragenter', e => { e.preventDefault(); depth++; zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; zone.classList.remove('dragover'); } });
  zone.addEventListener('dragover', e => e.preventDefault());
  zone.addEventListener('drop', e => {
    e.preventDefault();
    depth = 0;
    zone.classList.remove('dragover');
    const files = [...e.dataTransfer.files];
    const accept = input.accept || '';
    const filtered = files.filter(f => {
      if (!accept) return true;
      return accept.split(',').some(a => {
        a = a.trim();
        if (a === 'image/*') return f.type.startsWith('image/');
        if (a === 'application/pdf' || a === '.pdf') return f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
        return false;
      });
    });
    if (!filtered.length) { onFile([]); return; }
    if (!zone.dataset.multiple) onFile([filtered[0]]);
    else onFile(filtered);
  });
}

export async function readBytes(file) {
  return new Uint8Array(await file.arrayBuffer());
}

/* ---------- 缩略图渲染与选页 ---------- */
/**
 * opts: { selectable: true, draggable: false, maxRender: 200 }
 * 返回控制器：{ numPages, selected(), order(), selectAll(mode), setEnabled(bool) }
 */
export async function renderThumbs(bytes, gridEl, opts = {}) {
  gridEl.innerHTML = '';
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const numPages = doc.numPages;
  const state = { selected: new Set(), order: [] };

  for (let i = 0; i < numPages; i++) state.order.push(i);

  const MAXR = opts.maxRender || 200;
  const thumbs = [];
  for (let i = 0; i < numPages; i++) {
    const t = document.createElement('div');
    t.className = 'thumb';
    t.dataset.index = i;
    t.innerHTML = `<span class="thumb-no">${i + 1}</span><span class="thumb-check"></span><span class="thumb-loading">…</span>`;
    gridEl.appendChild(t);
    thumbs.push(t);
    if (opts.draggable) t.draggable = true;

    if (opts.selectable) {
      t.addEventListener('click', () => {
        if (state.selected.has(i)) { state.selected.delete(i); t.classList.remove('selected'); }
        else { state.selected.add(i); t.classList.add('selected'); }
      });
    }
  }

  // 拖拽排序
  if (opts.draggable) {
    let dragEl = null;
    gridEl.addEventListener('dragstart', e => {
      const t = e.target.closest('.thumb');
      if (!t) return;
      dragEl = t;
      t.draggable = true;
      e.dataTransfer.effectAllowed = 'move';
      setTimeout(() => t.style.opacity = '0.4', 0);
    });
    gridEl.addEventListener('dragend', e => {
      if (dragEl) { dragEl.style.opacity = ''; dragEl = null; }
      syncOrder();
    });
    gridEl.addEventListener('dragover', e => {
      e.preventDefault();
      const t = e.target.closest('.thumb');
      if (!t || t === dragEl) return;
      t.classList.add('drag-over');
    });
    gridEl.addEventListener('dragleave', e => {
      const t = e.target.closest('.thumb');
      if (t) t.classList.remove('drag-over');
    });
    gridEl.addEventListener('drop', e => {
      e.preventDefault();
      const t = e.target.closest('.thumb');
      if (t) t.classList.remove('drag-over');
      if (!t || t === dragEl || !dragEl) return;
      const rect = t.getBoundingClientRect();
      const beforeMid = (e.clientY - rect.top) < rect.height / 2;
      // 同列横向时按左右判断
      const sameRow = Math.abs(t.offsetTop - dragEl.offsetTop) < 10;
      const insertBefore = sameRow ? (e.clientX - rect.left) < rect.width / 2 : beforeMid;
      if (insertBefore) gridEl.insertBefore(dragEl, t);
      else gridEl.insertBefore(dragEl, t.nextSibling);
      syncOrder();
    });
  }

  function syncOrder() {
    state.order = [...gridEl.querySelectorAll('.thumb')].map(t => parseInt(t.dataset.index, 10));
    // 重排后刷新页码标签，显示当前顺序
    [...gridEl.querySelectorAll('.thumb')].forEach((t, idx) => {
      const no = t.querySelector('.thumb-no');
      if (no) no.textContent = idx + 1;
    });
  }

  // 并发渲染（4 路）
  let next = 0;
  async function worker() {
    while (next < Math.min(numPages, MAXR)) {
      const i = next++;
      const t = thumbs[i];
      try {
        const page = await doc.getPage(i + 1);
        const base = page.getViewport({ scale: 1 });
        const scale = 150 / base.width;
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(vp.width);
        canvas.height = Math.ceil(vp.height);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        const loading = t.querySelector('.thumb-loading');
        if (loading) loading.remove();
        t.insertBefore(canvas, t.firstChild);
        page.cleanup();
      } catch (_) { /* 单页渲染失败不中断 */ }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);

  if (numPages > MAXR) {
    // 超长文档：仅渲染前 MAXR 页，其余可选不渲染
    for (let i = MAXR; i < numPages; i++) {
      const l = thumbs[i].querySelector('.thumb-loading');
      if (l) l.textContent = '未预览';
    }
  }

  return {
    numPages,
    selected: () => [...state.selected].sort((a, b) => a - b),
    order: () => [...state.order],
    setSelected(indices) {
      state.selected = new Set(indices.filter(i => i >= 0 && i < numPages));
      for (const [i, t] of thumbs.entries()) {
        t.classList.toggle('selected', state.selected.has(i));
      }
    },
    selectAll(mode = 'all') {
      for (const [i, t] of thumbs.entries()) {
        if (mode === 'all') { state.selected.add(i); t.classList.add('selected'); }
        else if (mode === 'none') { state.selected.delete(i); t.classList.remove('selected'); }
        else if (mode === 'invert') {
          if (state.selected.has(i)) { state.selected.delete(i); t.classList.remove('selected'); }
          else { state.selected.add(i); t.classList.add('selected'); }
        }
      }
    },
  };
}

/* ---------- pdf-lib 封装 ---------- */
export async function loadPdfDoc(bytes) {
  const { PDFDocument } = window.PDFLib;
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch (e) {
    if (/encrypted/i.test(String(e))) throw new Error('该 PDF 已加密，需要先解除密码保护才能处理');
    throw e;
  }
}

export async function buildFromIndices(srcBytes, indices, { rotate = 0, name = '' } = {}) {
  const { PDFDocument, degrees } = window.PDFLib;
  const src = await loadPdfDoc(srcBytes);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, indices);
  for (const p of pages) {
    if (rotate) {
      const base = p.getRotation().angle || 0;
      p.setRotation(degrees((base + rotate) % 360));
    }
    out.addPage(p);
  }
  if (name) out.setTitle(name);
  return out.save();
}