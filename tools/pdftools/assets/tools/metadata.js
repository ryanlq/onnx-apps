/* 元数据查看与清除 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName } from '../common.js';

chrome('metadata');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const metaTable = document.getElementById('metaTable');
const btnClear = document.getElementById('btnClear');
const btnSave = document.getElementById('btnSave');
const msg = document.getElementById('msg');

let current = null;
const FIELDS = [
  ['Title', '标题'],
  ['Author', '作者'],
  ['Subject', '主题'],
  ['Keywords', '关键词'],
  ['Creator', '创建工具'],
  ['Producer', '生成器'],
  ['CreationDate', '创建时间'],
  ['ModDate', '修改时间'],
];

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
    renderTable(doc);
    showMsg(msg, '元数据已列出，可逐项编辑或一键清除', 'info');
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
});

function getVal(doc, key) {
  try {
    const getter = { Title: 'getTitle', Author: 'getAuthor', Subject: 'getSubject', Creator: 'getCreator', Producer: 'getProducer', CreationDate: 'getCreationDate', ModDate: 'getModificationDate', Keywords: 'getKeywords' }[key];
    if (!getter || typeof doc[getter] !== 'function') return '';
    const v = doc[getter]();
    if (v == null || v === undefined) return '';
    if (key === 'CreationDate' || key === 'ModDate') {
      if (v instanceof Date) return v.toISOString().replace('T', ' ').slice(0, 19);
      return String(v);
    }
    if (Array.isArray(v)) return v.join(', ');
    return String(v);
  } catch { return ''; }
}

function renderTable(doc) {
  metaTable.innerHTML = '';
  const head = document.createElement('tr');
  head.innerHTML = '<th>字段</th><th>值（可编辑）</th>';
  const thead = document.createElement('thead');
  thead.appendChild(head);
  metaTable.appendChild(thead);
  const tbody = document.createElement('tbody');
  for (const [key, label] of FIELDS) {
    const tr = document.createElement('tr');
    const v = getVal(doc, key);
    tr.innerHTML = `<td style="width:32%"><b>${label}</b><br><span style="font-size:11px;color:var(--muted)">${key}</span></td>
      <td><input type="text" data-key="${key}" value="${escapeAttr(v)}" placeholder="（空）" style="width:100%;min-width:200px"></td>`;
    tbody.appendChild(tr);
  }
  metaTable.appendChild(tbody);
}

function escapeAttr(s) { return s.replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

btnChange.addEventListener('click', () => {
  current = null;
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  hideMsg(msg);
});

async function applyAndSave(clearAll) {
  if (!current) return;
  const { PDFDocument } = window.PDFLib;
  btnClear.disabled = true;
  btnSave.disabled = true;
  showMsg(msg, '正在处理…', 'info');
  try {
    const doc = await loadPdfDoc(current.bytes);
    for (const [key] of FIELDS) {
      let v = '';
      if (!clearAll) v = document.querySelector(`input[data-key="${key}"]`)?.value ?? '';
      if (!v) continue; // 空值清除该字段
      if (key === 'CreationDate' || key === 'ModDate') {
        const d = new Date(v);
        if (!isNaN(d)) {
          key === 'CreationDate' ? doc.setCreationDate(d) : doc.setModificationDate(d);
          continue;
        }
      }
      doc['set' + key]?.(v);
    }
    if (clearAll) {
      doc.setTitle('');
      doc.setAuthor('');
      doc.setSubject('');
      doc.setKeywords([]);
      doc.setCreator('');
      doc.setProducer('');
    }
    const out = await doc.save();
    const name = `${baseName(current.name)}${clearAll ? '_已清除元数据' : '_元数据修改'}.pdf`;
    downloadBlob(new Blob([out], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：正在下载「${name}」（${fmtBytes(out.length)}）`, 'ok');
  } catch (e) {
    showMsg(msg, '处理失败：' + e.message, 'err');
  } finally {
    btnClear.disabled = false;
    btnSave.disabled = false;
  }
}

btnClear.addEventListener('click', () => applyAndSave(true));
btnSave.addEventListener('click', () => applyAndSave(false));