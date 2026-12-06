/* 提取 PDF 内嵌图片（bitmap → PNG 导出，去重）
 * 说明：PDF.js 4.x 不暴露原始压缩流，此方案导出的是解码后的无损 PNG 重编码。
 */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName, pdfjs } from '../common.js';

chrome('extractimg');

const dropzone = document.getElementById('dropzone');
const panel = document.getElementById('panel');
const fname = document.getElementById('fname');
const fmeta = document.getElementById('fmeta');
const btnChange = document.getElementById('btnChange');
const skipSmall = document.getElementById('skipSmall');
const imglist = document.getElementById('imglist');
const btnDl = document.getElementById('btnDl');
const msg = document.getElementById('msg');

let current = null;
let extracted = []; // { name, blob }

bindDropzone(dropzone, async files => {
  if (!files.length) return;
  hideMsg(msg);
  try {
    const file = files[0];
    const bytes = await readBytes(file);
    const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    current = { name: file.name, pdf, pageCount: pdf.numPages };
    dropzone.classList.add('hidden');
    panel.classList.remove('hidden');
    fname.textContent = file.name;
    fmeta.textContent = `${pdf.numPages} 页 · ${fmtBytes(bytes.length)}`;
    await extract();
  } catch (e) {
    showMsg(msg, '无法读取文件：' + e.message, 'err');
  }
});

async function extract() {
  const { pdf } = current;
  imglist.innerHTML = '';
  extracted = [];
  btnDl.disabled = true;
  showMsg(msg, '正在扫描内嵌图片…', 'info');
  const seen = new Set();
  const skip = skipSmall.checked;
  skipSmall.disabled = true;

  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const ops = await page.getOperatorList();
      for (let k = 0; k < ops.fnArray.length; k++) {
        if (ops.fnArray[k] !== pdfjs.OPS.paintImageXObject) continue;
        const objName = ops.argsArray[k][0];
        const img = await new Promise(resolve => {
          let done = false;
          try {
            page.objs.get(objName, v => { done = true; resolve(v); });
          } catch { resolve(null); }
          setTimeout(() => { if (!done) resolve(null); }, 5000);
        });
        if (!img) continue;

        const w = img.width, h = img.height;
        if (!w || !h) continue;
        if (skip && Math.min(w, h) < 60) continue;

        // bitmap → canvas
        let bitmap = img.bitmap;
        if (!bitmap) continue;
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        // 像素指纹（缩小采样）
        const fp = document.createElement('canvas');
        fp.width = 16; fp.height = 16;
        const fctx = fp.getContext('2d');
        fctx.drawImage(canvas, 0, 0, 16, 16);
        const fd = fctx.getImageData(0, 0, 16, 16).data;
        let hsh = w + ':' + h + ':';
        for (let i = 0; i < fd.length; i += 16) hsh += fd[i].toString(16);
        if (seen.has(hsh)) continue;
        seen.add(hsh);

        const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
        const outName = `${baseName(current.name)}_p${p}_${extracted.length + 1}.png`;
        extracted.push({ name: outName, blob });

        const t = document.createElement('div');
        t.className = 'thumb';
        const im = document.createElement('img');
        im.src = URL.createObjectURL(blob);
        im.style.maxWidth = '100%';
        im.style.maxHeight = '100%';
        im.style.objectFit = 'contain';
        t.appendChild(im);
        const no = document.createElement('span');
        no.className = 'thumb-no';
        no.textContent = `P${p}`;
        t.appendChild(no);
        imglist.appendChild(t);
      }
      page.cleanup();
    }

    if (!extracted.length) {
      showMsg(msg, skip ? '没有找到内嵌图片（已过滤小图标），可尝试取消勾选"跳过小图标"后重新选文件' : '该 PDF 没有内嵌图片', 'warn');
    } else {
      btnDl.disabled = false;
      showMsg(msg, `找到 ${extracted.length} 张内嵌图片（已去重，PNG 无损导出）`, 'ok');
    }
    skipSmall.disabled = false;
  } catch (e) {
    showMsg(msg, '提取失败：' + e.message, 'err');
    skipSmall.disabled = false;
  }
}

btnChange.addEventListener('click', () => {
  current = null; extracted = [];
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  imglist.innerHTML = '';
  hideMsg(msg);
});

btnDl.addEventListener('click', async () => {
  if (!extracted.length) return;
  if (extracted.length === 1) {
    const r = extracted[0];
    downloadBlob(r.blob, r.name);
    showMsg(msg, `完成：已下载「${r.name}」`, 'ok');
    return;
  }
  const zip = new window.JSZip();
  for (const r of extracted) zip.file(r.name, r.blob);
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  const zipName = `${baseName(current.name)}_图片${extracted.length}张.zip`;
  downloadBlob(blob, zipName);
  showMsg(msg, `完成：${extracted.length} 张图片打包「${zipName}」（${fmtBytes(blob.size)}）`, 'ok');
});