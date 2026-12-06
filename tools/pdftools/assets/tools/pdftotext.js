/* PDF 提取文字（PDF.js 文本层） */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName, pdfjs } from '../common.js';

chrome('pdftotext');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const preview = document.getElementById('preview');
const btnDl = document.getElementById('btnDl');
const msg = document.getElementById('msg');

let current = null;
let fullText = '';
let charCount = 0;

bindDropzone(dropzone, async files => {
  if (!files.length) return;
  hideMsg(msg);
  btnDl.disabled = true;
  try {
    const file = files[0];
    const bytes = await readBytes(file);
    const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    current = { name: file.name, bytes, pageCount: pdf.numPages };
    dropzone.classList.add('hidden');
    panel.classList.remove('hidden');
    fname.textContent = file.name;
    fmeta.textContent = `${pdf.numPages} 页 · ${fmtBytes(bytes.length)}`;
    showMsg(msg, '正在提取文字…', 'info');

    const parts = [];
    let lastY = null, lastPage = -1;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      // 按行组装：同页内 y 变化即换行
      let line = '';
      const lines = [];
      for (const it of tc.items) {
        if (!it.str) continue;
        const y = Math.round(it.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          lines.push(line.trim());
          line = '';
        }
        line += it.str;
        if (it.hasEOL) { lines.push(line.trim()); line = ''; }
        lastY = y;
      }
      if (line.trim()) lines.push(line.trim());
      lastY = null;
      if (lines.length) parts.push(`【第 ${i} 页】\n` + lines.filter(Boolean).join('\n'));
      page.cleanup();
    }
    fullText = parts.join('\n\n');
    charCount = fullText.length;
    if (!charCount) {
      preview.textContent = '（没有提取到文字。该文件很可能是扫描件/图片型 PDF，需要 OCR 支持。）';
      showMsg(msg, '此 PDF 没有文字层（扫描件），无法提取文字', 'warn');
    } else {
      preview.textContent = fullText.slice(0, 1500) + (charCount > 1500 ? '\n…' : '');
      showMsg(msg, `已提取 ${charCount} 个字符（${pdf.numPages} 页）`, 'ok');
      btnDl.disabled = false;
    }
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
});

btnChange.addEventListener('click', () => {
  current = null; fullText = '';
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  preview.textContent = '';
  hideMsg(msg);
});

btnDl.addEventListener('click', () => {
  if (!fullText) return;
  const name = `${baseName(current.name)}.txt`;
  downloadBlob(new Blob([fullText], { type: 'text/plain;charset=utf-8' }), name);
  showMsg(msg, `完成：已下载「${name}」（${charCount} 字符）`, 'ok');
});