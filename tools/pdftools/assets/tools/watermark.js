/* PDF 加水印：文字（canvas 支持中文）或图片水印 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, loadPdfDoc, baseName } from '../common.js';

chrome('watermark');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const textRow = document.getElementById('textRow');
const imgRow = document.getElementById('imgRow');
const wtext = document.getElementById('wtext');
const tsize = document.getElementById('tsize');
const imgzone = document.getElementById('imgzone');
const iscale = document.getElementById('iscale');
const opacitySel = document.getElementById('opacity');
const posSel = document.getElementById('pos');
const rotSel = document.getElementById('rot');
const btnApply = document.getElementById('btnApply');
const msg = document.getElementById('msg');

let current = null;
let imgFile = null;      // 图片水印 PNG 字节
let imgMime = '';

function setMode() {
  const t = document.querySelector('input[name="wtype"]:checked').value;
  textRow.classList.toggle('hidden', t !== 'text');
  imgRow.classList.toggle('hidden', t !== 'image');
  btnApply.disabled = !current || (t === 'image' && !imgFile);
}
document.querySelectorAll('input[name="wtype"]').forEach(r => r.addEventListener('change', setMode));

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
    setMode();
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
});

bindDropzone(imgzone, async files => {
  if (!files.length) return;
  const f = files[0];
  if (f.type === 'image/png') { imgMime = 'image/png'; }
  else if (f.type === 'image/jpeg') { imgMime = 'image/jpeg'; }
  else { showMsg(msg, '图片水印仅支持 PNG / JPG', 'warn'); return; }
  imgFile = new Uint8Array(await f.arrayBuffer());
  imgzone.querySelector('.z-main').textContent = `已选水印图：${f.name}`;
  setMode();
}, { accept: 'image/png,image/jpeg,.png,.jpg,.jpeg' });

btnChange.addEventListener('click', () => {
  current = null; imgFile = null;
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  hideMsg(msg);
});

/** 用 canvas 把中文文字渲染成 PNG（带透明度与旋转），绕开 pdf-lib 字体嵌入问题 */
async function textToPng(text, fontSize, alpha, rotDeg) {
  const pad = fontSize * 0.8;
  const rad = rotDeg * Math.PI / 180;
  // 画布尺寸：旋转后的包围盒
  const tw = text.length * fontSize * 1.0; // 粗略宽度（中文按等宽处理，安全上界）
  const w = Math.ceil(Math.abs(Math.cos(rad)) * tw + Math.abs(Math.sin(rad)) * fontSize + pad * 2);
  const h = Math.ceil(Math.abs(Math.sin(rad)) * tw + Math.abs(Math.cos(rad)) * fontSize + pad * 2);
  const c = document.createElement('canvas');
  c.width = Math.max(w, 10);
  c.height = Math.max(h, 10);
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(rad);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#4b5563';
  ctx.font = `bold ${fontSize}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  const blob = await new Promise(res => c.toBlob(res, 'image/png'));
  return { png: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
}

btnApply.addEventListener('click', async () => {
  if (!current) return;
  const wtype = document.querySelector('input[name="wtype"]:checked').value;
  const opacity = parseFloat(opacitySel.value);
  const pos = posSel.value;
  const rot = parseFloat(rotSel.value);
  btnApply.disabled = true;
  showMsg(msg, '正在添加水印…', 'info');
  try {
    const { PDFDocument, degrees } = window.PDFLib;
    const doc = await loadPdfDoc(current.bytes);
    let pngImg = null, imgDims = null;

    if (wtype === 'text') {
      const text = wtext.value.trim() || '机密文件';
      const fontSize = parseFloat(tsize.value);
      const r = await textToPng(text, fontSize, opacity, rot);
      pngImg = await doc.embedPng(r.png);
      imgDims = { w: r.w, h: r.h };
      // 文字图已含透明度（通过 globalAlpha 淡化未直接支持，这里用 opacity 的方式：将 alpha 烘进像素）
    } else {
      if (!imgFile) { showMsg(msg, '请先选择水印图片', 'warn'); return; }
      pngImg = imgMime === 'image/png' ? await doc.embedPng(imgFile) : await doc.embedJpg(imgFile);
      imgDims = { w: pngImg.width, h: pngImg.height };
    }

    const pages = doc.getPages();
    for (const p of pages) {
      const rotA = ((p.getRotation().angle || 0) % 360 + 360) % 360;
      const { width: W, height: H } = p.getSize();
      const dispW = (rotA === 90 || rotA === 270) ? H : W;
      const dispH = (rotA === 90 || rotA === 270) ? W : H;

      // 计算显示坐标里的目标矩形
      let dw, dh;
      if (wtype === 'text') { dw = imgDims.w; dh = imgDims.h; }
      else {
        const scaleW = dispW * parseFloat(iscale.value) / imgDims.w;
        dw = imgDims.w * scaleW;
        dh = imgDims.h * scaleW;
      }

      const place = (vx, vy) => {
        // 视觉坐标 → 页面坐标（同 pagenum 的变换）
        let x, y;
        if (rotA === 90) { x = W - vy - dh; y = vx; }
        else if (rotA === 180) { x = W - vx - dw; y = H - vy - dh; }
        else if (rotA === 270) { x = vy; y = H - vx - dw; }
        else { x = vx; y = vy; }
        p.drawImage(pngImg, { x, y, width: dw, height: dh, opacity });
      };

      if (pos === 'tile') {
        const stepX = Math.max(dispW / 3, dw * 1.1);
        const stepY = Math.max(dispH / 3, dh * 1.1);
        for (let vy = 0; vy < dispH; vy += stepY) {
          for (let vx = 0; vx < dispW; vx += stepX) {
            place(vx, vy);
          }
        }
      } else {
        const margin = 30;
        let vx, vy;
        if (pos === 'center') { vx = (dispW - dw) / 2; vy = (dispH - dh) / 2; }
        else if (pos === 'br') { vx = dispW - dw - margin; vy = margin; }
        else { vx = dispW - dw - margin; vy = dispH - dh - margin; }
        place(vx, vy);
      }
    }
    const out = await doc.save();
    const name = `${baseName(current.name)}_水印.pdf`;
    downloadBlob(new Blob([out], { type: 'application/pdf' }), name);
    showMsg(msg, `完成：已为 ${pages.length} 页添加水印，正在下载「${name}」（${fmtBytes(out.length)}）`, 'ok');
  } catch (e) {
    showMsg(msg, '处理失败：' + e.message, 'err');
  } finally {
    btnApply.disabled = false;
  }
});