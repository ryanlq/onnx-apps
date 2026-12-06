/* 图片压缩（批量：质量档 / 目标体积二分 + 最长边限制） */
import { chrome, bindDropzone, fmtBytes, showMsg, hideMsg, downloadBlob } from '../common.js';

chrome('imgcompress');

const dropzone = document.getElementById('dropzone');
const listWrap = document.getElementById('listWrap');
const modeSel = document.getElementById('mode');
const qualityRow = document.getElementById('qualityRow');
const qualitySel = document.getElementById('quality');
const targetRow = document.getElementById('targetRow');
const targetKB = document.getElementById('targetKB');
const formatSel = document.getElementById('format');
const maxsideSel = document.getElementById('maxside');
const filelist = document.getElementById('filelist');
const btnCompress = document.getElementById('btnCompress');
const btnClear = document.getElementById('btnClear');
const msg = document.getElementById('msg');

const items = []; // { id, file, w, h }
let seq = 0;

function syncMode() {
  const m = modeSel.value;
  qualityRow.style.display = m === 'quality' ? 'flex' : 'none';
  targetRow.style.display = m === 'target' ? 'flex' : 'none';
}
modeSel.addEventListener('change', syncMode);
syncMode();

function render() {
  listWrap.classList.toggle('hidden', items.length === 0);
  btnCompress.disabled = items.length === 0;
  btnClear.disabled = items.length === 0;
  filelist.innerHTML = '';
  items.forEach((it, i) => {
    const row = document.createElement('div');
    row.className = 'mfile';
    row.dataset.id = it.id;
    row.innerHTML = `
      <span class="idx">${i + 1}</span>
      <span class="fname">${escapeHtml(it.file.name)}</span>
      <span class="fmeta" data-result>${it.w}×${it.h} · ${fmtBytes(it.file.size)}</span>
      <span class="spacer"></span>
      <button class="small" data-act="remove">移除</button>`;
    filelist.appendChild(row);
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

filelist.addEventListener('click', e => {
  const btn = e.target.closest('button[data-act="remove"]');
  if (!btn) return;
  const id = parseInt(e.target.closest('.mfile').dataset.id, 10);
  const idx = items.findIndex(f => f.id === id);
  if (idx >= 0) { items.splice(idx, 1); render(); }
});

const EXT = { 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/** 重编码一张图；targetBytes 为 0 时仅按 quality */
async function compressOne(file, fmt, quality, targetBytes, maxSide) {
  const bmp = await createImageBitmap(file);
  let w = bmp.width, h = bmp.height;
  let scale = 1;
  if (maxSide > 0 && Math.max(w, h) > maxSide) {
    scale = maxSide / Math.max(w, h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (fmt === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const encode = async q => {
    const blob = await new Promise(res => canvas.toBlob(res, fmt, q));
    return blob || new Blob();
  };
  if (!targetBytes) {
    return await encode(quality);
  }
  // 目标体积：二分搜质量
  let lo = 0.3, hi = 0.92, best = null;
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    const b = await encode(mid);
    if (b.size <= targetBytes) { best = b; lo = mid; }
    else { hi = mid; if (!best) best = b; }
  }
  if (!best) best = await encode(lo);
  // 若最低质量仍超目标，返回最小结果并提示
  return best;
}

bindDropzone(dropzone, async files => {
  const imgs = files.filter(f => f.type.startsWith('image/'));
  if (!imgs.length) { showMsg(msg, '没有识别到图片文件', 'warn'); return; }
  hideMsg(msg);
  for (const file of imgs) {
    try {
      const bmp = await createImageBitmap(file);
      items.push({ id: ++seq, file, w: bmp.width, h: bmp.height });
      bmp.close();
    } catch (e) {
      showMsg(msg, `无法解码「${file.name}」`, 'err');
    }
  }
  render();
});

btnClear.addEventListener('click', () => { items.length = 0; render(); hideMsg(msg); });

btnCompress.addEventListener('click', async () => {
  if (!items.length) return;
  const fmt = formatSel.value;
  const ext = EXT[fmt];
  const mode = modeSel.value;
  const quality = parseFloat(qualitySel.value);
  const targetBytes = mode === 'target' ? Math.max(20, parseInt(targetKB.value, 10) || 300) * 1024 : 0;
  const maxSide = parseInt(maxsideSel.value, 10);
  btnCompress.disabled = true;

  const results = [];
  let overCount = 0;
  try {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      showMsg(msg, `正在压缩 ${i + 1} / ${items.length}…`, 'info');
      const blob = await compressOne(it.file, fmt, quality, targetBytes, maxSide);
      const before = it.file.size, after = blob.size;
      const pct = before ? Math.round((1 - after / before) * 100) : 0;
      if (targetBytes && after > targetBytes) overCount++;
      results.push({ item: it, blob, ext });
      const cell = filelist.querySelector(`.mfile[data-id="${it.id}"] [data-result]`);
      if (cell) cell.innerHTML = `${fmtBytes(before)} → <b>${fmtBytes(after)}</b>（-${pct}%）`;
    }

    let overNote = overCount ? `；${overCount} 张达不到目标体积已用最低可行质量` : '';
    if (results.length === 1) {
      const r = results[0];
      const name = r.item.file.name.replace(/\.[^.]+$/, '') + '_压缩.' + r.ext;
      downloadBlob(r.blob, name);
      showMsg(msg, `完成：${name}${overNote}`, 'ok');
    } else {
      const zip = new window.JSZip();
      for (const r of results) {
        zip.file(r.item.file.name.replace(/\.[^.]+$/, '') + '_压缩.' + r.ext, r.blob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      const zipName = `图片压缩_${results.length}张.zip`;
      downloadBlob(zipBlob, zipName);
      showMsg(msg, `完成：${results.length} 张已压缩打包「${zipName}」${overNote}`, 'ok');
    }
  } catch (e) {
    showMsg(msg, '压缩失败：' + e.message, 'err');
  } finally {
    btnCompress.disabled = false;
  }
});