/* PDF 解密（qpdf-wasm） */
import { chrome, bindDropzone, readBytes, fmtBytes, showMsg, hideMsg, downloadBlob, baseName, t } from '../common.js';

chrome('decrypt');

const $ = id => document.getElementById(id);
const dropzone = $('dropzone');
const panel = $('panel');
const fname = $('fname'), fmeta = $('fmeta'), btnChange = $('btnChange');
const pwd = $('pwd');
const btnRun = $('btnRun'), btnStop = $('btnStop');
const progWrap = $('progWrap'), progBar = $('progBar'), progText = $('progText');
const msg = $('msg');
const resultCard = $('resultCard'), resultHint = $('resultHint'), btnDl = $('btnDl');

let current = null;
let running = false;
let resultBytes = null;

function setProg(ratio, text) {
  progBar.style.width = Math.round(Math.max(0, Math.min(1, ratio)) * 100) + '%';
  if (text != null) progText.textContent = text;
}

async function loadQpdf() {
  if (window.__qpdf) return window.__qpdf;
  try {
    const mod = await import('../../vendor/qpdf/qpdf.js');
    const init = mod.default || mod.init;
    const qpdf = await init({
      locateFile: (x) => (x.endsWith('.js') ? '/pdftools/vendor/qpdf/qpdf.js' : '/pdftools/vendor/qpdf/qpdf.wasm'),
    });
    window.__qpdf = qpdf;
    return qpdf;
  } catch (e) {
    throw e;
  }
}

bindDropzone(dropzone, async (files) => {
  if (!files.length) return;
  hideMsg(msg);
  const file = files[0];
  try {
    const bytes = await readBytes(file);
    current = { name: file.name, bytes };
    dropzone.classList.add('hidden');
    panel.classList.remove('hidden');
    fname.textContent = file.name;
    fmeta.textContent = fmtBytes(bytes.length);
    resultCard.classList.add('hidden');
    hideMsg(msg);
  } catch (e) {
    showMsg(msg, t('无法读取文件：') + e.message, 'err');
  }
}, { accept: '.pdf,application/pdf' });

btnChange.addEventListener('click', () => {
  if (running) return;
  current = null; resultBytes = null;
  dropzone.classList.remove('hidden');
  panel.classList.add('hidden');
  resultCard.classList.add('hidden');
  hideMsg(msg);
});

btnRun.addEventListener('click', async () => {
  if (running || !current) return;
  running = true;
  btnRun.disabled = true;
  btnStop.classList.remove('hidden');
  btnStop.disabled = false;
  btnStop.textContent = t('停止');
  resultCard.classList.add('hidden');
  progWrap.classList.remove('hidden');
  setProg(0, t('正在加载解密引擎…'));

  try {
    const qpdf = await loadQpdf();
    setProg(0.2, t('正在写入文件…'));
    qpdf.FS.mkdir('/input');
    qpdf.FS.mkdir('/output');
    try { qpdf.FS.unlink('/input/in.pdf'); } catch (e) {}
    try { qpdf.FS.unlink('/output/out.pdf'); } catch (e) {}
    qpdf.FS.writeFile('/input/in.pdf', current.bytes);

    const password = (pwd.value || '').trim();
    const args = ['--password=' + password, '--decrypt', '/input/in.pdf', '/output/out.pdf'];

    setProg(0.5, t('正在解密…'));
    qpdf.callMain(args);

    setProg(0.9, t('正在读取结果…'));
    resultBytes = qpdf.FS.readFile('/output/out.pdf');
    const blob = new Blob([resultBytes], { type: 'application/pdf' });
    resultHint.textContent = fmtBytes(resultBytes.length);
    resultCard.classList.remove('hidden');
    showMsg(msg, t('解密完成'), 'ok');

    btnDl.onclick = () => downloadBlob(blob, baseName(current.name) + '_decrypted.pdf');
  } catch (e) {
    let em = t('解密失败，请检查密码是否正确');
    if (e && e.message) em = e.message;
    else if (e && e.Ra === 44) em = t('密码错误或文件无法读取');
    showMsg(msg, t('解密失败：') + em, 'err');
  } finally {
    running = false;
    btnRun.disabled = false;
    btnStop.classList.add('hidden');
    btnStop.disabled = false;
    setTimeout(() => { if (!running) progWrap.classList.add('hidden'); }, 2500);
  }
});

btnStop.addEventListener('click', () => { running = false; btnStop.disabled = true; btnStop.textContent = t('正在停止…'); });
