/* 拆分 PDF */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName, parseRanges } from '../common.js';

chrome('split');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const rowEvery = document.getElementById('rowEvery');
const rowRange = document.getElementById('rowRange');
const everyN = document.getElementById('everyN');
const rangeStr = document.getElementById('rangeStr');
const btnSplit = document.getElementById('btnSplit');
const msg = document.getElementById('msg');

let current = null; // { name, bytes, pageCount }

function setMode() {
  const mode = document.querySelector('input[name="mode"]:checked').value;
  rowEvery.classList.toggle('hidden', mode === 'range');
  rowRange.classList.toggle('hidden', mode !== 'range');
  everyN.disabled = mode === 'single';
  if (mode === 'single') everyN.value = 1;
}
document.querySelectorAll('input[name="mode"]').forEach(r => r.addEventListener('change', setMode));
setMode();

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
    showMsg(msg, `已读取 ${current.pageCount} 页，选择拆分方式后点「拆分并下载」`, 'info');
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

async function buildPart(indices) {
  const { PDFDocument } = window.PDFLib;
  const src = await loadPdfDoc(current.bytes);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, indices);
  pages.forEach(p => out.addPage(p));
  return out.save();
}

btnSplit.addEventListener('click', async () => {
  if (!current) return;
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const n = current.pageCount;
  hideMsg(msg);

  // 计算各组页码（0 起始）
  let groups = []; // [{ label, indices }]
  try {
    if (mode === 'single') {
      for (let i = 0; i < n; i++) groups.push({ label: `第${i + 1}页`, indices: [i] });
    } else if (mode === 'every') {
      const k = Math.max(1, parseInt(everyN.value, 10) || 1);
      for (let s = 0; s < n; s += k) {
        const e = Math.min(n, s + k);
        const idx = [];
        for (let i = s; i < e; i++) idx.push(i);
        groups.push({ label: e - s === 1 ? `第${e}页` : `第${s + 1}-${e}页`, indices: idx });
      }
    } else {
      // 按范围：每段生成一份
      const parts = rangeStr.value.split(/[,，;；\s]+/).filter(Boolean);
      if (!parts.length) throw new Error('请输入页码范围，例如 1-3,5,8-10');
      for (const p of parts) {
        const idx = parseRanges(p, n);
        if (!idx.length) throw new Error(`「${p}」超出页码范围`);
        const a = idx[0] + 1, b = idx[idx.length - 1] + 1;
        groups.push({ label: idx.length === 1 ? `第${a}页` : `第${a}-${b}页`, indices: idx });
      }
    }
  } catch (e) {
    showMsg(msg, e.message, 'warn');
    return;
  }

  if (groups.length <= 1) {
    // 单组：直接输出 PDF
    try {
      btnSplit.disabled = true;
      showMsg(msg, '正在拆分…', 'info');
      const bytes = await buildPart(groups[0].indices);
      const name = `${baseName(current.name)}_${groups[0].label}.pdf`;
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
      showMsg(msg, `完成：已下载「${name}」`, 'ok');
    } catch (e) {
      showMsg(msg, '拆分失败：' + e.message, 'err');
    } finally {
      btnSplit.disabled = false;
    }
    return;
  }

  // 多组：打包 ZIP
  try {
    btnSplit.disabled = true;
    showMsg(msg, `正在生成 ${groups.length} 个文件…`, 'info');
    const { PDFDocument } = window.PDFLib;
    const src = await loadPdfDoc(current.bytes);
    const zip = new window.JSZip();
    for (const g of groups) {
      const out = await PDFDocument.create();
      const pages = await out.copyPages(src, g.indices);
      pages.forEach(p => out.addPage(p));
      const bytes = await out.save();
      zip.file(`${baseName(current.name)}_${g.label}.pdf`, bytes);
    }
    const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    const zipName = `${baseName(current.name)}_拆分_${groups.length}份.zip`;
    downloadBlob(blob, zipName);
    showMsg(msg, `完成：已拆成 ${groups.length} 份，打包为「${zipName}」（${fmtBytes(blob.size)}）`, 'ok');
  } catch (e) {
    showMsg(msg, '拆分失败：' + e.message, 'err');
  } finally {
    btnSplit.disabled = false;
  }
});