/* PDF 转 Markdown · 工具页逻辑
 *
 * 转换内核：handlemyfile wasm (PDF→DOCX) + mammoth.js (DOCX→Markdown)。
 * 复用 pdf2word 的 Worker 封装与部首修复逻辑。
 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName } from '../common.js';
import { createConverter, ConvertError, fixRadicals } from './pdf2word/hmyf-convert.mjs';

chrome('pdf2md');

const $ = (id) => document.getElementById(id);
const dropzone = $('dropzone'), panel = $('panel'), fname = $('fname'), fmeta = $('fmeta');
const btnChange = $('btnChange'), btnRun = $('btnRun'), btnReset = $('btnReset');
const gate = $('gate'), timeoutInput = $('timeout');
const progWrap = $('progWrap'), progBar = $('progBar'), progText = $('progText'), msg = $('msg');
const resultCard = $('resultCard'), flagsEl = $('flags'), metricsEl = $('metrics');
const previewEl = $('preview'), btnDl = $('btnDl'), metaEl = $('meta');

let file = null;
let bytes = null;
let converter = null;
let lastMd = null;
let lastMetrics = null;

const WASM_URL = new URL('./pdf2word/vendor/handlemyfile_bg.wasm', import.meta.url).href;
const MODULE_URL = new URL('./pdf2word/vendor/hmyf.js', import.meta.url).href;

async function ensureConverter() {
  if (!converter) converter = await createConverter({ worker: true, wasmUrl: WASM_URL, moduleUrl: MODULE_URL });
  return converter;
}

function reset() {
  file = null; bytes = null; lastMd = null; lastMetrics = null;
  panel.classList.add('hidden'); resultCard.classList.add('hidden');
  progWrap.classList.add('hidden'); progBar.style.width = '0';
  hideMsg(msg); progText.textContent = '';
  btnRun.disabled = true;
}

bindDropzone(dropzone, (files) => {
  const f = files && files[0];
  if (!f) { showMsg(msg, '只支持 PDF 文件', 'warn'); return; }
  pick(f);
});

async function pick(f) {
  file = f;
  try {
    bytes = await readBytes(f);
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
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
  progText.textContent = '读取文件…';
  hideMsg(msg);

  const timeoutMs = Number(timeoutInput.value) || 0;
  try {
    progText.textContent = '初始化引擎…';
    const conv = await ensureConverter();
    let pages = 0;
    const t0 = performance.now();
    const res = await conv.convert(bytes, {
      timeoutMs,
      onProgress: ({ current, total, stage }) => {
        if (total) pages = total;
        progBar.style.width = (total ? Math.min(95, 6 + (current / total) * 89) : 30) + '%';
        progText.textContent = `${stage} · 第 ${current}/${total || '?'} 页`;
      },
    });
    const totalMs = Math.round(performance.now() - t0);
    progBar.style.width = '96%';
    progText.textContent = '转换为 Markdown…';

    // 修复部首变体
    const { docx, repaired } = await repairDocxRadicals(res.docx);

    // DOCX → Markdown（用全局 JSZip 解析，避免 mammoth 内置 unzip 不兼容）
    const md = await docxToMarkdown(docx);
    lastMd = md;
    lastMetrics = res.metrics;

    progBar.style.width = '100%';
    progText.textContent = '转换完成';
    await render(res, totalMs, repaired, md);
  } catch (err) {
    progBar.style.width = '100%';
    progText.textContent = '失败 · ' + (err instanceof ConvertError ? err.code : 'INTERNAL');
    const code = err instanceof ConvertError ? err.code : 'INTERNAL';
    const messages = {
      NOT_PDF: '这个文件不是 PDF，已拒绝处理。',
      ENCRYPTED: err.message || 'PDF 已加密，请先解除密码保护再来转换。',
      CORRUPT: 'PDF 结构损坏，无法解析。',
      TIMEOUT: '转换超时，已终止（这类文档偏大或偏复杂）。',
      ABORTED: '转换已取消。',
      INIT: '转换引擎加载失败，请刷新页面重试。如果刚上线，可能是引擎文件还在部署。',
      INTERNAL: '转换内核报错：' + (err.message || '未知错误'),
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
  const zip = await window.JSZip.loadAsync(docx);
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

/* ---- DOCX → Markdown ---- */
async function docxToMarkdown(docxBytes) {
  const zip = await window.JSZip.loadAsync(docxBytes);
  const xml = await zip.file('word/document.xml').async('string');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const body = doc.getElementsByTagName('w:body')[0] || doc.documentElement;
  const lines = [];
  const children = Array.from(body.childNodes);
  for (const node of children) {
    if (node.nodeName === 'w:p') {
      lines.push(paragraphToMd(node));
      lines.push('');
    } else if (node.nodeName === 'w:tbl') {
      lines.push(tableToMd(node));
      lines.push('');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function paragraphToMd(p) {
  const pStyle = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || '';
  const numPr = p.getElementsByTagName('w:numPr')[0];
  const isList = !!numPr;
  const runs = Array.from(p.getElementsByTagName('w:r'));
  let text = '';
  for (const r of runs) {
    const tNodes = Array.from(r.getElementsByTagName('w:t'));
    const runText = tNodes.map((t) => t.textContent || '').join('');
    if (!runText) {
      // handle breaks
      if (r.getElementsByTagName('w:br').length) text += '\n';
      continue;
    }
    const bold = !!r.getElementsByTagName('w:b').length;
    const italic = !!r.getElementsByTagName('w:i').length;
    let chunk = runText;
    if (bold && italic) chunk = '***' + chunk + '***';
    else if (bold) chunk = '**' + chunk + '**';
    else if (italic) chunk = '*' + chunk + '*';
    text += chunk;
  }
  text = text.trim();
  if (!text) return '';
  const headingMatch = pStyle.match(/^Heading(\d)$/);
  if (headingMatch) {
    const level = Math.min(6, parseInt(headingMatch[1], 10));
    return '#'.repeat(level) + ' ' + text;
  }
  if (isList) return '- ' + text;
  return text;
}

function tableToMd(tbl) {
  const rows = Array.from(tbl.getElementsByTagName('w:tr'));
  if (!rows.length) return '';
  const matrix = rows.map((tr) =>
    Array.from(tr.getElementsByTagName('w:tc')).map((tc) => {
      const ps = Array.from(tc.getElementsByTagName('w:p'));
      return ps.map((p) => paragraphToMd(p)).join(' ').trim().replace(/\|/g, '\\|');
    })
  );
  const colCount = Math.max(...matrix.map((r) => r.length));
  const pad = (r) => { while (r.length < colCount) r.push(''); return r; };
  const out = [];
  out.push('| ' + pad(matrix[0]).join(' | ') + ' |');
  out.push('| ' + pad(matrix[0]).map(() => '---').join(' | ') + ' |');
  for (let i = 1; i < matrix.length; i++) {
    out.push('| ' + pad(matrix[i]).join(' | ') + ' |');
  }
  return out.join('\n');
}

async function render(res, totalMs, repaired, md) {
  const m = res.metrics;
  const blocked = gate.checked && m.textless;
  lastMetrics = m;

  resultCard.classList.remove('hidden');
  if (blocked) {
    flagsEl.innerHTML = `<div class="flag bad">这份 PDF 没有文字层（输出里是 ${m.media} 张整页图片，仅 ${m.chars} 个字符）。按你的门禁设置已拦下，建议先用 OCR 工具识别，或直接提示「扫描件请先 OCR」。</div>`;
  } else if (m.textless) {
    flagsEl.innerHTML = `<div class="flag warn">没有检出文字层，输出是图片版，能看不能编辑。</div>`;
  } else {
    flagsEl.innerHTML = `<div class="flag ok">转换成功：${m.chars} 字，${m.paragraphs} 段，${m.tables} 个表格，${m.headings} 个标题样式${repaired ? ` · 已修复 ${repaired} 处部首变体` : ''}。</div>`;
  }

  metricsEl.innerHTML = [
    ['字数', m.chars], ['段落', m.paragraphs], ['表格', m.tables],
    ['标题', m.headings], ['图片', m.media], ['耗时', `${res.ms}ms`],
  ].map(([k, v]) => `<div class="m"><b>${v}</b><span>${k}</span></div>`).join('');

  const preview = md.slice(0, 500);
  previewEl.textContent = preview ? preview + (md.length > 500 ? '\n…' : '') : '（无文字内容）';

  btnDl.disabled = blocked;
  btnDl.onclick = () => {
    if (blocked || !lastMd) return;
    downloadBlob(new Blob([lastMd], { type: 'text/markdown;charset=utf-8' }), baseName(file.name) + '.md');
    metaEl.textContent = `${file.name} → ${lastMd.length} 字符 · 端到端 ${totalMs}ms`;
  };
  metaEl.textContent = blocked
    ? '已拦截，不提供下载'
    : `${file.name} → ${lastMd.length} 字符 · 端到端 ${totalMs}ms · 点击下载 .md`;
}
