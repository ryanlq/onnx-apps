/* 图片转 PDF */
import { chrome, bindDropzone, fmtBytes, showMsg, hideMsg, downloadBlob } from '../common.js';

chrome('img2pdf');

const dropzone = document.getElementById('dropzone');
const listWrap = document.getElementById('listWrap');
const filelist = document.getElementById('filelist');
const layoutSel = document.getElementById('layout');
const marginSel = document.getElementById('margin');
const qualitySel = document.getElementById('quality');
const btnConvert = document.getElementById('btnConvert');
const btnClear = document.getElementById('btnClear');
const msg = document.getElementById('msg');

const items = []; // { id, file, url, w, h }
let seq = 0;

const A4 = [595.28, 841.89];
const A4L = [841.89, 595.28];

function render() {
  listWrap.classList.toggle('hidden', items.length === 0);
  btnConvert.disabled = items.length === 0;
  btnClear.disabled = items.length === 0;
  filelist.innerHTML = '';
  items.forEach((it, i) => {
    const row = document.createElement('div');
    row.className = 'mfile';
    row.dataset.id = it.id;
    row.innerHTML = `
      <span class="idx">${i + 1}</span>
      <img src="${it.url}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;border:1px solid #e5e7eb" alt="">
      <span class="fname">${escapeHtml(it.file.name)}</span>
      <span class="fmeta">${it.w}×${it.h} · ${fmtBytes(it.file.size)}</span>
      <span class="spacer"></span>
      <button class="small" data-act="up" ${i === 0 ? 'disabled' : ''} title="上移">↑</button>
      <button class="small" data-act="down" ${i === items.length - 1 ? 'disabled' : ''} title="下移">↓</button>
      <button class="small" data-act="remove" title="移除">移除</button>`;
    filelist.appendChild(row);
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

filelist.addEventListener('click', e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = parseInt(e.target.closest('.mfile').dataset.id, 10);
  const idx = items.findIndex(f => f.id === id);
  if (idx < 0) return;
  const act = btn.dataset.act;
  if (act === 'up' && idx > 0) [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
  else if (act === 'down' && idx < items.length - 1) [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
  else if (act === 'remove') {
    URL.revokeObjectURL(items[idx].url);
    items.splice(idx, 1);
  }
  render();
});

async function decodeInfo(file) {
  const bitmap = await createImageBitmap(file);
  const w = bitmap.width, h = bitmap.height;
  bitmap.close();
  return { w, h };
}

const OK_TYPES = /^image\/(jpeg|png|webp|gif|bmp)$/;

bindDropzone(dropzone, async files => {
  const imgs = files.filter(f => OK_TYPES.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
  if (!imgs.length) { showMsg(msg, '没有识别到支持的图片（JPG / PNG / WebP / GIF / BMP）', 'warn'); return; }
  hideMsg(msg);
  for (const file of imgs) {
    try {
      const { w, h } = await decodeInfo(file);
      items.push({ id: ++seq, file, url: URL.createObjectURL(file), w, h });
    } catch (e) {
      showMsg(msg, `无法解码「${file.name}」：` + e.message, 'err');
    }
  }
  render();
});

btnClear.addEventListener('click', () => {
  for (const it of items) URL.revokeObjectURL(it.url);
  items.length = 0;
  render();
  hideMsg(msg);
});

async function toJpegBlob(file, quality) {
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', quality));
  return new Uint8Array(await blob.arrayBuffer());
}

async function fileBytes(file) {
  return new Uint8Array(await file.arrayBuffer());
}

btnConvert.addEventListener('click', async () => {
  if (!items.length) return;
  const { PDFDocument } = window.PDFLib;
  const layout = layoutSel.value;
  const margin = parseInt(marginSel.value, 10);
  const quality = parseFloat(qualitySel.value);
  btnConvert.disabled = true;
  let done = 0;
  showMsg(msg, `正在处理第 1 / ${items.length} 张…`, 'info');
  try {
    const doc = await PDFDocument.create();
    for (const it of items) {
      let bytes, isPng = false, mime = '';
      if (it.file.type === 'image/png') { bytes = await fileBytes(it.file); isPng = true; mime = 'image/png'; }
      else { bytes = await toJpegBlob(it.file, quality); mime = 'image/jpeg'; }

      let pw, ph;
      if (layout === 'a4') [pw, ph] = A4;
      else if (layout === 'a4l') [pw, ph] = A4L;
      else {
        // 原始尺寸：1px = 0.75pt
        pw = it.w * 0.75 + margin * 2;
        ph = it.h * 0.75 + margin * 2;
      }

      const page = doc.addPage([pw, ph]);
      const img = mime === 'image/png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      const availW = pw - margin * 2;
      const availH = ph - margin * 2;
      let w, h;
      if (layout === 'orig') { w = it.w * 0.75; h = it.h * 0.75; }
      else {
        const scale = Math.min(availW / img.width, availH / img.height);
        w = img.width * scale;
        h = img.height * scale;
      }
      page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      done++;
      showMsg(msg, `正在处理第 ${Math.min(done + 1, items.length)} / ${items.length} 张…`, 'info');
    }
    const out = await doc.save();
    const name = items[0].file.name.replace(/\.[^.]+$/, '') + '_图片转PDF.pdf';
    downloadBlob(new Blob([out], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：${items.length} 张图片 → ${items.length} 页 PDF（${fmtBytes(out.length)}），已开始下载「${name}」`, 'ok');
  } catch (e) {
    showMsg(msg, '转换失败：' + e.message, 'err');
  } finally {
    btnConvert.disabled = false;
  }
});