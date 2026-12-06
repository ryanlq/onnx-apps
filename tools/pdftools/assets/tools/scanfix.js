/* 扫描件整理：EXIF 方向纠正 + 智能去白边 + 旋转 + 灰度 → 合成 PDF
 * 全部纯 JS（canvas），无额外依赖；编码用浏览器原生 JPEG。
 */
import { chrome, bindDropzone, fmtBytes, showMsg, hideMsg, downloadBlob } from '../common.js';

chrome('scanfix');

const $ = id => document.getElementById(id);
const dropzone = $('dropzone'), listWrap = $('listWrap'), filelist = $('filelist');
const optTrim = $('optTrim'), optGray = $('optGray'), layoutSel = $('layout'), marginSel = $('margin');
const btnFix = $('btnFix'), btnClear = $('btnClear');
const progWrap = $('progWrap'), progBar = $('progBar'), progText = $('progText');
const msg = $('msg');

const A4 = [595.28, 841.89];
const A4L = [841.89, 595.28];
const QUALITY = 0.9;

const items = [];   // { id, file, w, h, rot, bmp, trim:{x,y,w,h}|null, trimRatio }
let seq = 0, running = false;

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 载入（含 EXIF 方向纠正） ---------- */
async function addFile(file) {
  // imageOrientation: 'from-image' → 浏览器按 EXIF 方向位自动摆正
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const it = { id: ++seq, file, bmp, w: bmp.width, h: bmp.height, rot: 0, trim: null, trimRatio: 0 };
  items.push(it);
  computeTrim(it);
  return it;
}

/* ---------- 智能去白边：缩略图上找内容包围盒 ---------- */
async function computeTrim(it) {
  try {
    const long = Math.max(it.w, it.h);
    const s = Math.min(1, 600 / long);
    const tw = Math.max(1, Math.round(it.w * s)), th = Math.max(1, Math.round(it.h * s));
    const c = document.createElement('canvas');
    c.width = tw; c.height = th;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(it.bmp, 0, 0, tw, th);
    const d = ctx.getImageData(0, 0, tw, th).data;

    // 1) 背景色 = 四周边框像素的中位数
    const ring = [];
    const sampleAt = (x, y) => { const i = (y * tw + x) * 4; ring.push([d[i], d[i + 1], d[i + 2]]); };
    for (let x = 0; x < tw; x++) { sampleAt(x, 0); sampleAt(x, th - 1); }
    for (let y = 0; y < th; y++) { sampleAt(0, y); sampleAt(tw - 1, y); }
    const med = ch => { const a = ring.map(p => p[ch]).sort((u, v) => u - v); return a[a.length >> 1]; };
    const bg = [med(0), med(1), med(2)];

    // 2) 找与背景差异明显的像素包围盒
    const near = 36;                       // 单通道容差（灰度近似）
    let x0 = tw, y0 = th, x1 = -1, y1 = -1;
    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const i = (y * tw + x) * 4;
        if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > near * 3) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return;                    // 整页近空白，不裁
    // 3) 留 2% 呼吸边，并校验裁掉量（<1% 或 >90% 都不裁）
    const mx = Math.max(2, Math.round(tw * 0.02)), my = Math.max(2, Math.round(th * 0.02));
    x0 = Math.max(0, x0 - mx); y0 = Math.max(0, y0 - my);
    x1 = Math.min(tw - 1, x1 + mx); y1 = Math.min(th - 1, y1 + my);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    if (cw * ch / (tw * th) > 0.99) return;
    if (cw * ch / (tw * th) < 0.1) return;
    it.trim = {
      x: x0 / s, y: y0 / s, w: cw / s, h: ch / s,
    };
    it.trimRatio = 1 - (cw * ch) / (tw * th);
    updateRow(it);
  } catch (_) { /* 去边计算失败不影响主流程 */ }
}

/* ---------- 列表渲染 ---------- */
function render() {
  listWrap.classList.toggle('hidden', items.length === 0);
  btnFix.disabled = items.length === 0 || running;
  btnClear.disabled = items.length === 0 || running;
  filelist.innerHTML = '';
  for (const it of items) {
    const row = document.createElement('div');
    row.className = 'mfile';
    row.dataset.id = it.id;
    row.innerHTML = `
      <span class="idx">${items.indexOf(it) + 1}</span>
      <img class="sf-thumb" alt="">
      <span class="fname">${esc(it.file.name)}</span>
      <span class="fmeta" data-meta></span>
      <span class="spacer"></span>
      <button class="small" data-act="rot" title="顺时针旋转 90°">旋转</button>
      <button class="small" data-act="remove" title="移除">移除</button>`;
    const img = row.querySelector('img');
    drawThumb(it, img);
    updateMeta(it, row);
    filelist.appendChild(row);
  }
}

function updateRow(it) {
  const row = filelist.querySelector(`.mfile[data-id="${it.id}"]`);
  if (!row) return;
  drawThumb(it, row.querySelector('img'));
  updateMeta(it, row);
}

function updateMeta(it, row) {
  const tw = it.trim ? Math.round(it.trim.w) : it.w;
  const th = it.trim ? Math.round(it.trim.h) : it.h;
  let meta = `${it.w}×${it.h}`;
  if (it.trim) meta += ` → <b>${tw}×${th}</b>（去边 -${Math.round(it.trimRatio * 100)}%）`;
  if (it.rot) meta += ` · 旋转 ${it.rot}°`;
  row.querySelector('[data-meta]').innerHTML = meta + ` · ${fmtBytes(it.file.size)}`;
}

function drawThumb(it, img) {
  const t = it.trim;
  const sx = t ? t.x : 0, sy = t ? t.y : 0;
  const sw = t ? t.w : it.w, sh = t ? t.h : it.h;
  const rw = it.rot % 180 ? sh : sw, rh = it.rot % 180 ? sw : sh;
  const k = 44 / Math.max(rw, rh);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(rw * k));
  c.height = Math.max(1, Math.round(rh * k));
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(it.rot * Math.PI / 180);
  ctx.drawImage(it.bmp, sx, sy, sw, sh, -sw * k / 2, -sh * k / 2, sw * k, sh * k);
  ctx.restore();
  img.src = c.toDataURL();
}

bindDropzone(dropzone, async files => {
  const imgs = files.filter(f => /^image\//.test(f.type));
  if (!imgs.length) { showMsg(msg, '请选择图片文件（JPG / PNG / WebP）', 'warn'); return; }
  hideMsg(msg);
  let ok = 0;
  for (const f of imgs) {
    try { await addFile(f); ok++; } catch (e) { showMsg(msg, `无法解码「${f.name}」：${e.message}`, 'err'); }
  }
  if (ok) { render(); showMsg(msg, `已载入 ${ok} 张图片；默认开启智能去白边，点「开始整理」即可。`, 'info'); }
});

filelist.addEventListener('click', e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn || running) return;
  const id = parseInt(e.target.closest('.mfile').dataset.id, 10);
  const idx = items.findIndex(it => it.id === id);
  if (idx < 0) return;
  if (btn.dataset.act === 'rot') {
    items[idx].rot = (items[idx].rot + 90) % 360;
    updateRow(items[idx]);
  } else {
    items.splice(idx, 1);
    render();
  }
});

btnClear.addEventListener('click', () => {
  if (running) return;
  items.length = 0;
  render(); hideMsg(msg);
});

/* ---------- 整理 ---------- */
function setProg(ratio, text) {
  progBar.style.width = Math.round(Math.max(0, Math.min(1, ratio)) * 100) + '%';
  if (text != null) progText.textContent = text;
}

function toGray(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
}

btnFix.addEventListener('click', async () => {
  if (running || !items.length) return;
  const useTrim = optTrim.checked;
  const useGray = optGray.checked;
  const margin = parseInt(marginSel.value, 10);

  running = true;
  btnFix.disabled = true; btnClear.disabled = true;
  progWrap.classList.remove('hidden');
  setProg(0, '准备中…');
  hideMsg(msg);

  try {
    const { PDFDocument } = window.PDFLib;
    const out = await PDFDocument.create();
    const jpegs = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      setProg(i / items.length, `正在处理 ${i + 1} / ${items.length}：${it.file.name}`);
      const sx = useTrim && it.trim ? it.trim.x : 0;
      const sy = useTrim && it.trim ? it.trim.y : 0;
      const sw = useTrim && it.trim ? it.trim.w : it.w;
      const sh = useTrim && it.trim ? it.trim.h : it.h;

      const c = document.createElement('canvas');
      let cw = Math.round(sw), chh = Math.round(sh);
      if (it.rot % 180) [cw, chh] = [chh, cw];
      c.width = cw; c.height = chh;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, chh);
      if (it.rot) {
        ctx.translate(cw / 2, chh / 2);
        ctx.rotate(it.rot * Math.PI / 180);
        ctx.translate(-sw / 2, -sh / 2);
      }
      ctx.drawImage(it.bmp, sx, sy, sw, sh, 0, 0, sw, sh);
      if (useGray) toGray(ctx, cw, chh);

      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', QUALITY));
      if (!blob) throw new Error(`${it.file.name} 编码失败`);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const img = await out.embedJpg(bytes);
      jpegs.push({ img, w: cw, h: chh });
      c.width = c.height = 0;
      await new Promise(r => setTimeout(r, 0));
    }

    setProg(0.9, '正在生成 PDF…');
    const layout = layoutSel.value;
    for (const j of jpegs) {
      let pw, ph;
      if (layout === 'orig') {
        pw = j.w; ph = j.h;
        out.addPage([pw, ph]).drawImage(j.img, { x: 0, y: 0, width: pw, height: ph });
      } else {
        [pw, ph] = layout === 'a4' ? A4 : A4L;
        const page = out.addPage([pw, ph]);
        const availW = pw - margin * 2, availH = ph - margin * 2;
        const k = Math.min(availW / j.w, availH / j.h);
        const dw = j.w * k, dh = j.h * k;
        page.drawImage(j.img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
      }
    }

    const saved = await out.save();
    const blob = new Blob([saved], { type: 'application/pdf' });
    const name = items.length === 1
      ? items[0].file.name.replace(/\.[^.]+$/, '') + '_整理.pdf'
      : `扫描件整理_${items.length}张.pdf`;
    setProg(1, '完成');
    downloadBlob(blob, name);
    const kb = blob.size / 1024;
    const trimmed = useTrim ? items.filter(it => it.trim).length : 0;
    showMsg(msg, `完成：${items.length} 页已整理并下载「${name}」（${fmtBytes(blob.size)}）${trimmed ? `，其中 ${trimmed} 张做了去边` : ''}`, 'ok');
  } catch (e) {
    showMsg(msg, '整理失败：' + (e.message || e), 'err');
  } finally {
    running = false;
    render();
    setTimeout(() => { if (!running) progWrap.classList.add('hidden'); }, 2500);
  }
});