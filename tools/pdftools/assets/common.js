/* PDF 工坊 · 工具页通用组件（ESM）
 * 依赖：vendor/pdf-lib.min.js（window.PDFLib）、vendor/jszip.min.js（window.JSZip）
 * 全部处理在本机浏览器完成，无任何网络请求（除本页面静态资源）。
 */
import * as pdfjs from '../vendor/pdfjs/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;

export { pdfjs };

/* ---------- 多语言：运行时文案 ----------
 * 静态文案由 shared/i18n/i18n.js 在加载时按 data-i18n 翻译；JS 在运行中
 * 才设置的文案（进度、完成、报错）走这里：查同一份 window.I18N.en 词典。
 * 语言判定与 i18n.js 的 detect() 一致：?lang= → localStorage → 浏览器语言。 */
export function isEn() {
  try {
    const m = /[?&]lang=([^&]*)/.exec(location.search);
    if (m) return m[1].toLowerCase().indexOf('en') === 0;
    const s = localStorage.getItem('indie-lang');
    if (s) return s === 'en';
  } catch (e) { /* 隐私模式下 localStorage 不可用 */ }
  return (navigator.language || '').toLowerCase().indexOf('en') === 0;
}

export function t(s) {
  if (!isEn()) return s;
  const d = window.I18N && window.I18N.en;
  return d && d[s] !== undefined ? d[s] : s;
}

/* ---------- 页面框架（导航 / 侧边栏 / 页脚，纯外壳，不触碰工具逻辑） ---------- */
export function chrome(active) {
  const groups = [
    ['页面组织', [
      ['merge', '合并 PDF', 'merge.html'],
      ['split', '拆分 PDF', 'split.html'],
      ['rotate', '旋转页面', 'rotate.html'],
      ['delete', '删除页面', 'delete.html'],
      ['extract', '提取页面', 'extract.html'],
      ['organize', '页面重排', 'organize.html'],
    ]],
    ['图片与 PDF', [
      ['img2pdf', '图片转 PDF', 'img2pdf.html'],
      ['pdf2img', 'PDF 转图片', 'pdf2img.html'],
      ['compress', '压缩 PDF', 'compress.html'],
      ['imgcompress', '图片压缩', 'imgcompress.html'],
      ['scanfix', '扫描件整理', 'scanfix.html'],
      ['extractimg', '提取图片', 'extractimg.html'],
    ]],
    ['编辑与增强', [
      ['crop', '页面裁剪', 'crop.html'],
      ['nup', 'N-up 拼版', 'nup.html'],
      ['grayscale', '灰度化', 'grayscale.html'],
      ['watermark', '加水印', 'watermark.html'],
      ['pagenum', '添加页码', 'pagenum.html'],
      ['metadata', '元数据查看', 'metadata.html'],
      ['pdftotext', '提取文字', 'pdftotext.html'],
      ['pdf2md', 'PDF 转 Markdown', 'pdf2md.html'],
      ['docx2pdf', 'Word 转 PDF', 'docx2pdf.html'],
      ['pdf2word', 'PDF 转 Word', 'pdf2word.html'],
      ['ocr', 'OCR 文字识别', 'ocr.html'],
      ['compare', 'PDF 对比', 'compare.html'],
    ]],
    ['安全与加密', [
      ['encrypt', 'PDF 加密', 'encrypt.html'],
      ['decrypt', 'PDF 解密', 'decrypt.html'],
    ]],
  ];
  const docIcon = '<svg class="side-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>';
  const sideNav = groups.map(([label, items]) =>
    `<div class="side-group-label" data-i18n="${label}">${label}</div>` +
    items.map(([id, name, href]) =>
      `<a class="side-link${id === active ? ' active' : ''}" href="${href}"${id === active ? ' aria-current="page"' : ''}>${docIcon}<span data-i18n="${name}">${name}</span></a>`
    ).join('')
  ).join('');

  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="inner">
      <a class="brand" href="/"><img class="brand-cat" src="/assets/cat-logo.png" alt="">GetDone</a>
      <nav class="main-nav">
        <a class="nav-link active" href="../index.html" data-i18n="工具">工具</a>
        <a class="nav-link" href="/guides/" data-i18n="指南">指南</a>
        <a class="nav-link" href="/about/" data-i18n="关于">关于</a>
      </nav>
      <span class="badge-privacy" data-i18n="✓ 文件只在本机处理，不上传">✓ 文件只在本机处理，不上传</span>
    </div>`;
  document.body.prepend(header);

  const layout = document.createElement('div');
  layout.className = 'tool-layout';
  const aside = document.createElement('aside');
  aside.className = 'tool-sidebar';
  aside.innerHTML = `<div class="side-title" data-i18n="PDF 工具">PDF 工具</div><nav>${sideNav}</nav>`;
  const main = document.querySelector('main.page');
  layout.appendChild(aside);
  if (main && main.parentNode) {
    main.parentNode.insertBefore(layout, main);
    layout.appendChild(main);
  } else {
    document.body.appendChild(layout);
  }

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="footer-inner">
      <div><img class="footer-cat" src="/assets/cat-footer.png" alt=""></div>
      <div class="footer-brand">GetDone<small data-i18n="强大工具，就在你的浏览器里。">强大工具，就在你的浏览器里。</small></div>
      <div class="footer-links">
        <a href="/about/" data-i18n="关于">关于</a><a href="/contact/" data-i18n="联系">联系</a>
        <a href="/privacy/" data-i18n="隐私政策">隐私政策</a><a href="/terms/" data-i18n="服务条款">服务条款</a>
      </div>
      <div class="footer-social">
        <a href="https://github.com/ryanlq/onnx-apps" target="_blank" rel="noopener" aria-label="GitHub"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg></a>
        <a href="/" aria-label="首页"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg></a>
        <a href="/guides/" aria-label="指南"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z"/><path d="M8 7h7M8 11h7"/></svg></a>
      </div>
    </div>`;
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
        if (a === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || a === '.docx') return f.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || /\.docx$/i.test(f.name);
        if (a.startsWith('.')) return new RegExp(a.replace('.', '\\.') + '$', 'i').test(f.name);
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