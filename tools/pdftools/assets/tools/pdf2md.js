/* PDF 转 Markdown · 工具页逻辑
 *
 * 转换内核：handlemyfile wasm (PDF→DOCX) + docxleaf-wasm (DOCX→Markdown)。
 * docxleaf：Rust/WASM，CommonMark + GitHub 表格/脚注，质量优于手写解析器。
 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName, t, isEn } from '../common.js';
import { createConverter, ConvertError, fixRadicals } from './pdf2word/hmyf-convert.mjs';

chrome('pdf2md');

const $ = (id) => document.getElementById(id);
const dropzone = $('dropzone'), panel = $('panel'), fname = $('fname'), fmeta = $('fmeta');
const btnChange = $('btnChange'), btnRun = $('btnRun'), btnReset = $('btnReset');
const gate = $('gate'), keepMarkers = $('keepMarkers'), timeoutInput = $('timeout');
const progWrap = $('progWrap'), progBar = $('progBar'), progText = $('progText'), msg = $('msg');
const resultCard = $('resultCard'), flagsEl = $('flags'), metricsEl = $('metrics');
const previewEl = $('preview'), btnDl = $('btnDl'), btnDlZip = $('btnDlZip'), metaEl = $('meta');

let file = null;
let bytes = null;
let converter = null;
let lastMd = null;
let lastMdInline = null;
let lastZip = null;
let lastImageEntries = [];
let lastMetrics = null;
let docxleaf = null;

const WASM_URL = new URL('./pdf2word/vendor/handlemyfile_bg.wasm', import.meta.url).href;
const MODULE_URL = new URL('./pdf2word/vendor/hmyf.js', import.meta.url).href;
const DOCXLEAF_URL = new URL('../../vendor/docxleaf/docxleaf_wasm.js', import.meta.url).href;

async function ensureConverter() {
  if (!converter) converter = await createConverter({ worker: true, wasmUrl: WASM_URL, moduleUrl: MODULE_URL });
  return converter;
}

async function ensureDocxleaf() {
  if (docxleaf) return docxleaf;
  const mod = await import(DOCXLEAF_URL);
  await mod.default();
  docxleaf = mod;
  return docxleaf;
}

function reset() {
  file = null; bytes = null; lastMd = null; lastMdInline = null; lastMetrics = null; lastZip = null; lastImageEntries = [];
  panel.classList.add('hidden'); resultCard.classList.add('hidden');
  progWrap.classList.add('hidden'); progBar.style.width = '0';
  hideMsg(msg); progText.textContent = '';
  btnRun.disabled = true;
}

bindDropzone(dropzone, (files) => {
  const f = files && files[0];
  if (!f) { showMsg(msg, t('只支持 PDF 文件'), 'warn'); return; }
  pick(f);
});

async function pick(f) {
  file = f;
  try {
    bytes = await readBytes(f);
  } catch (e) {
    showMsg(msg, t('无法读取文件：') + e.message, 'err');
    return;
  }
  fname.textContent = f.name;
  fmeta.textContent = fmtBytes(f.size);
  panel.classList.remove('hidden');
  resultCard.classList.add('hidden');
  hideMsg(msg);
  btnRun.disabled = false;
}

btnChange.addEventListener('click', () => dropzone.click());
btnReset.addEventListener('click', reset);

btnRun.addEventListener('click', async () => {
  if (!file || !bytes) return;
  btnRun.disabled = true;
  resultCard.classList.add('hidden');
  progWrap.classList.remove('hidden');
  progBar.style.width = '6%';
  progText.textContent = t('读取文件…');
  hideMsg(msg);

  const timeoutMs = Number(timeoutInput.value) || 0;
  try {
    progText.textContent = t('初始化引擎…');
    const conv = await ensureConverter();
    let pages = 0;
    const t0 = performance.now();
    const res = await conv.convert(bytes, {
      timeoutMs,
      onProgress: ({ current, total, stage }) => {
        if (total) pages = total;
        progBar.style.width = (total ? Math.min(95, 6 + (current / total) * 89) : 30) + '%';
        progText.textContent = isEn()
          ? `${stage} · Page ${current} of ${total || '?'}`
          : `${stage} · 第 ${current}/${total || '?'} 页`;
      },
    });
    const totalMs = Math.round(performance.now() - t0);
    progBar.style.width = '96%';
    progText.textContent = t('转换为 Markdown…');

    if (!res.docx || !(res.docx instanceof Uint8Array) || res.docx.length < 100) {
      throw new ConvertError('CORRUPT', t('转换引擎未返回有效的 DOCX 数据'));
    }
    const { docx, repaired } = await repairDocxRadicals(res.docx);

    // docxleaf: DOCX → Markdown
    const dl = await ensureDocxleaf();
    let md = dl.docx_to_markdown_with_options(docx, {});
    if (!keepMarkers.checked) md = md.replace(/<!--\s*page\s*\d+\s*-->/gi, '').replace(/\n{3,}/g, '\n\n');
    md = md.replace(/^Image unavailable:.*$/gim, '');

    if (keepImages.checked) {
      // 保留图片资源：生成内联 base64 版本 + zip 包
      lastMdInline = md.replace(/^Image unavailable:.*$/gim, '');
      const _refDefs = {};
      lastMdInline = lastMdInline.replace(/^\[image-(\d+)\]:\s*(data:image\/[^\s]+)$/gim, (_, n, url) => { _refDefs['image-' + n] = url; return ''; });
      lastMdInline = lastMdInline.replace(/!\[\]\[image-(\d+)\]/g, (_, n) => {
        const url = _refDefs['image-' + n];
        return url ? `![image-${n}](${url})` : `![][image-${n}]`;
      });

      // 提取图片为独立文件 + 相对路径引用，并生成 zip
      const refDefs = {};
      md = md.replace(/^\[image-(\d+)\]:\s*(data:image\/[^\s]+)$/gim, (_, n, url) => {
        refDefs['image-' + n] = url;
        return '';
      });
      const imageEntries = [];
      md = md.replace(/!\[\]\[image-(\d+)\]/g, (_, n) => {
        const url = refDefs['image-' + n];
        if (!url) return `![][image-${n}]`;
        const m = url.match(/^data:image\/(\w+);base64,(.+)$/);
        if (!m) return `![][image-${n}]`;
        const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
        const b64 = m[2];
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const imgName = `image-${n}.${ext}`;
        imageEntries.push({ name: imgName, data: bytes });
        return `![image-${n}](images/${imgName})`;
      });
      md = md.replace(/\n{3,}/g, '\n\n');

      lastZip = null;
      if (imageEntries.length > 0) {
        const zip = new window.JSZip();
        zip.file('output.md', md);
        const imgFolder = zip.folder('images');
        for (const img of imageEntries) {
          imgFolder.file(img.name, img.data);
        }
        lastZip = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      }
      lastImageEntries = imageEntries;
    } else {
      // 不保留图片资源：移除所有图片引用，纯文字版本
      md = md.replace(/!\[\]\[image-(\d+)\]/g, '');
      md = md.replace(/^\[image-(\d+)\]:\s*data:image\/[^\s]+$/gim, '');
      md = md.replace(/\n{3,}/g, '\n\n');
      lastMdInline = null;
      lastZip = null;
      lastImageEntries = [];
    }

    progBar.style.width = '100%';
    progText.textContent = t('转换完成');
    await render(res, totalMs, repaired, md);
  } catch (err) {
    progBar.style.width = '100%';
    progText.textContent = t('失败') + ' · ' + (err instanceof ConvertError ? err.code : 'INTERNAL');
    const code = err instanceof ConvertError ? err.code : 'INTERNAL';
    const messages = {
      NOT_PDF: t('这个文件不是 PDF，已拒绝处理。'),
      ENCRYPTED: err.message ? t(err.message) : t('PDF 已加密，请先解除密码保护再来转换。'),
      CORRUPT: t('PDF 结构损坏，无法解析。'),
      TIMEOUT: t('转换超时，已终止（这类文档偏大或偏复杂）。'),
      ABORTED: t('转换已取消。'),
      INIT: t('转换引擎加载失败，请刷新页面重试。如果刚上线，可能是引擎文件还在部署。'),
      INTERNAL: t('转换内核报错：') + (err.message || t('未知错误')),
    };
    showMsg(msg, messages[code] || err.message, 'err');
    resultCard.classList.add('hidden');
  } finally {
    btnRun.disabled = false;
  }
});

/* ---- 输出修复：只换 <w:t> 里的部首变体 ---- */
const RADICAL_TEST = /[\u2E80-\u2EF3\u2F00-\u2FD5]/;
const WT_RE = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;

async function repairDocxRadicals(docx) {
  let zip;
  try {
    zip = await window.JSZip.loadAsync(docx);
  } catch (e) {
    // DOCX 不是有效 zip（可能 hmyf 输出异常），跳过部首修复
    return { docx, repaired: 0 };
  }
  const parts = Object.keys(zip.files).filter((n) => /^word\/(document|header\d+|footer\d+)\.xml$/.test(n));
  let fixed = 0;
  for (const name of parts) {
    const xml = await zip.file(name).async('string');
    if (!RADICAL_TEST.test(xml)) continue;
    const next = xml.replace(WT_RE, (m, t) => {
      const fixedT = fixRadicals(t);
      if (fixedT === t) return m;
      fixed += (t.match(/[\u2E80-\u2EF3\u2F00-\u2FD5]/g) || []).length;
      const openEnd = m.indexOf('>');
      const closeStart = m.lastIndexOf('<');
      return m.slice(0, openEnd + 1) + fixedT + m.slice(closeStart);
    });
    zip.file(name, next);
  }
  if (!fixed) return { docx, repaired: 0 };
  const out = new Uint8Array(await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } }));
  return { docx: out, repaired: fixed };
}

async function render(res, totalMs, repaired, md) {
  const m = res.metrics;
  const blocked = gate.checked && m.textless;
  lastMetrics = m;
  lastMd = md;

  resultCard.classList.remove('hidden');
  if (blocked) {
    flagsEl.innerHTML = `<div class="flag bad">${t('这份 PDF 没有文字层（输出里是 ')}${m.media}${t(' 张整页图片，仅 ')}${m.chars}${t(' 个字符）。按你的门禁设置已拦下，建议先用 OCR 工具识别，或直接提示「扫描件请先 OCR」。')}</div>`;
  } else if (m.textless) {
    flagsEl.innerHTML = `<div class="flag warn">${t('没有检出文字层，输出是图片版，能看不能编辑。')}</div>`;
  } else {
    flagsEl.innerHTML = `<div class="flag ok">${t('转换成功：')}${m.chars}${t(' 字，')}${m.paragraphs}${t(' 段，')}${m.tables}${t(' 个表格，')}${m.headings}${t(' 个标题样式')}${repaired ? t(' · 已修复 ') + repaired + t(' 处部首变体') : ''}${t('。')}</div>`;
  }

  metricsEl.innerHTML = [
    [t('字数'), m.chars], [t('段落'), m.paragraphs], [t('表格'), m.tables],
    [t('标题'), m.headings], [t('图片'), m.media], [t('耗时'), `${res.ms}ms`],
  ].map(([k, v]) => `<div class="m"><b>${v}</b><span>${k}</span></div>`).join('');

  const preview = md.slice(0, 500);
  previewEl.textContent = preview ? preview + (md.length > 500 ? '\n…' : '') : t('（无文字内容）');

  btnDl.disabled = blocked;
  if (keepImages.checked) {
    btnDl.onclick = () => {
      if (blocked || !lastMdInline) return;
      downloadBlob(new Blob([lastMdInline], { type: 'text/markdown;charset=utf-8' }), baseName(file.name) + '.md');
      metaEl.textContent = `${file.name} → ${lastMdInline.length}${t(' 字符 · 端到端 ')}${totalMs}ms`;
    };
    btnDlZip.classList.remove('hidden');
    btnDlZip.disabled = blocked || !lastZip;
    btnDlZip.onclick = () => {
      if (blocked || !lastZip) return;
      downloadBlob(lastZip, baseName(file.name) + '.zip');
      metaEl.textContent = `${file.name} → .zip${t('（含 ')}${lastImageEntries.length}${t(' 张图片）')}${t(' · 点击下载')}`;
    };
    metaEl.textContent = blocked
      ? t('已拦截，不提供下载')
      : `${file.name} → ${lastMd.length}${t(' 字符 · ')}${t('点击下载 .md（内联 Base64，适用于支持 Base64 图片的 Markdown 阅读器）或 .zip')}`;
  } else {
    btnDl.onclick = () => {
      if (blocked || !lastMd) return;
      downloadBlob(new Blob([lastMd], { type: 'text/markdown;charset=utf-8' }), baseName(file.name) + '.md');
      metaEl.textContent = `${file.name} → ${lastMd.length}${t(' 字符 · 端到端 ')}${totalMs}ms`;
    };
    btnDlZip.classList.add('hidden');
    metaEl.textContent = blocked
      ? t('已拦截，不提供下载')
      : `${file.name} → ${lastMd.length}${t(' 字符 · 点击下载 .md（纯文字）')}`;
  }
}
