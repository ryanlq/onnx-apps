/**
 * handlemyfile 封装层（原型）
 *
 * 把 npm 包真实发货的 wasm 入口，包成站点可直接调用的 convert()：
 *  - Node / 浏览器双入口，init 缓存、并发共享一次初始化
 *  - 预检：非 PDF、加密 PDF 在读之前就拒绝
 *  - 转换：进度回调；浏览器内真超时（Worker 终止）
 *  - 产物体检：解 zip 读 word/document.xml，给出字符/段落/表格/标题/图片数，
 *    并判定是否"扫描件贴图"（无文字层）
 */

export class ConvertError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = "ConvertError";
    this.code = code;
    Object.assign(this, extra);
  }
}

const isNode = typeof process !== "undefined" && Boolean(process.versions?.node);
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

const DEFAULT_WASM = "./vendor/handlemyfile_bg.wasm";
const DEFAULT_MODULE = () => (isNode ? "handlemyfile" : "./vendor/hmyf.js");

const latin1 = (bytes) => new TextDecoder("latin1").decode(bytes);

/* ---------------- 部首变体修复 ---------------- */

/**
 * handlemyfile 的 wasm 会把部分汉字写成 CJK 部首变体（U+2F00–U+2FD5），
 * 如 山→⼭、骨→⻣、目→⽬。码点不同，搜索与复制都会错。
 * 只换部首区：全角标点（！，。等）不在此区，不会被 NFKC 误伤，
 * 所以这里不用整串 NFKC，只对部首字符逐字取 NFKC 形。
 */
/* ---------------- 部首变体修复 ---------------- */

/**
 * handlemyfile 的 wasm 会把部分汉字写成部首变体，码点不同，搜索与复制都会错：
 *  - Kangxi 部首区 U+2F00–U+2FD5（如 山→⼭、目→⽬）：有兼容分解，走 NFKC。
 *  - 增补部首区 U+2E80–U+2EF3（如 风→⻛、骨→⻣、见→⻅）：没有兼容分解，
 *    NFKC 换不动，用下面这张对照表（来源：Unicode NamesList.txt 的 x / # 交叉
 *    引用，官方码表核对；只剩 U+2E80 重复号与保留位没有统一汉字对应）。
 * 只换部首区：全角标点（！，。等）不在此区，不会被 NFKC 误伤，所以不用整串 NFKC。
 */
/* CJK Radicals Supplement（U+2E80–U+2EF3）→ 统一汉字对照表。
 * 来源：Unicode NamesList.txt（x / # 交叉引用）+ 官方码表核对。
 * NFKC 覆盖不了这一区（这些字没有兼容分解），所以用表查。
 * Kangxi 部首区（U+2F00–U+2FD5）走 NFKC，不在这里。 */
export const SUPPLEMENT_MAP = {
  '\u2E81': '\u5382', // ⺁ → 厂
  '\u2E82': '\u4E5B', // ⺂ → 乛
  '\u2E83': '\u4E5A', // ⺃ → 乚
  '\u2E84': '\u4E59', // ⺄ → 乙
  '\u2E85': '\u4EBB', // ⺅ → 亻
  '\u2E86': '\u5182', // ⺆ → 冂
  '\u2E87': '\u51E0', // ⺇ → 几
  '\u2E88': '\u5200', // ⺈ → 刀
  '\u2E89': '\u5202', // ⺉ → 刂
  '\u2E8A': '\u535C', // ⺊ → 卜
  '\u2E8B': '\u353E', // ⺋ → 㔾
  '\u2E8C': '\u5C0F', // ⺌ → 小
  '\u2E8D': '\u5C0F', // ⺍ → 小
  '\u2E8E': '\u5C22', // ⺎ → 尢
  '\u2E8F': '\u5C23', // ⺏ → 尣
  '\u2E90': '\u5C22', // ⺐ → 尢
  '\u2E91': '\u5C23', // ⺑ → 尣
  '\u2E92': '\u5DF3', // ⺒ → 巳
  '\u2E93': '\u5E7A', // ⺓ → 幺
  '\u2E94': '\u5F51', // ⺔ → 彑
  '\u2E95': '\u5F50', // ⺕ → 彐
  '\u2E96': '\u5FC4', // ⺖ → 忄
  '\u2E97': '\u38FA', // ⺗ → 㣺
  '\u2E98': '\u624C', // ⺘ → 扌
  '\u2E99': '\u6535', // ⺙ → 攵
  '\u2E9B': '\u65E1', // ⺛ → 旡
  '\u2E9C': '\u5183', // ⺜ → 冃
  '\u2E9D': '\u6708', // ⺝ → 月
  '\u2E9E': '\u6B7A', // ⺞ → 歺
  '\u2E9F': '\u6BCD', // ⺟ → 母
  '\u2EA0': '\u6C11', // ⺠ → 民
  '\u2EA1': '\u6C35', // ⺡ → 氵
  '\u2EA2': '\u6C3A', // ⺢ → 氺
  '\u2EA3': '\u706C', // ⺣ → 灬
  '\u2EA4': '\u722B', // ⺤ → 爫
  '\u2EA5': '\u722B', // ⺥ → 爫
  '\u2EA6': '\u4E2C', // ⺦ → 丬
  '\u2EA7': '\u725B', // ⺧ → 牛
  '\u2EA8': '\u72AD', // ⺨ → 犭
  '\u2EA9': '\u738B', // ⺩ → 王
  '\u2EAA': '\u758B', // ⺪ → 疋
  '\u2EAB': '\u76EE', // ⺫ → 目
  '\u2EAC': '\u793A', // ⺬ → 示
  '\u2EAD': '\u793B', // ⺭ → 礻
  '\u2EAE': '\u7AF9', // ⺮ → 竹
  '\u2EAF': '\u7CF9', // ⺯ → 糹
  '\u2EB0': '\u7E9F', // ⺰ → 纟
  '\u2EB1': '\u7F53', // ⺱ → 罓
  '\u2EB2': '\u7F52', // ⺲ → 罒
  '\u2EB3': '\u34C1', // ⺳ → 㓁
  '\u2EB4': '\u34C1', // ⺴ → 㓁
  '\u2EB5': '\u{2626B}', // ⺵ → 𦉫
  '\u2EB6': '\u7F8A', // ⺶ → 羊
  '\u2EB7': '\u7F8A', // ⺷ → 羊
  '\u2EB8': '\u7F8B', // ⺸ → 羋
  '\u2EB9': '\u8002', // ⺹ → 耂
  '\u2EBA': '\u8080', // ⺺ → 肀
  '\u2EBB': '\u807F', // ⺻ → 聿
  '\u2EBC': '\u8089', // ⺼ → 肉
  '\u2EBD': '\u81FC', // ⺽ → 臼
  '\u2EBE': '\u8279', // ⺾ → 艹
  '\u2EBF': '\u8279', // ⺿ → 艹
  '\u2EC0': '\u8279', // ⻀ → 艹
  '\u2EC1': '\u864E', // ⻁ → 虎
  '\u2EC2': '\u8864', // ⻂ → 衤
  '\u2EC3': '\u8980', // ⻃ → 覀
  '\u2EC4': '\u897F', // ⻄ → 西
  '\u2EC5': '\u89C1', // ⻅ → 见
  '\u2EC6': '\u89D2', // ⻆ → 角
  '\u2EC7': '\u{278B2}', // ⻇ → 𧢲
  '\u2EC8': '\u8BA0', // ⻈ → 讠
  '\u2EC9': '\u8D1D', // ⻉ → 贝
  '\u2ECA': '\u8DB3', // ⻊ → 足
  '\u2ECB': '\u8F66', // ⻋ → 车
  '\u2ECC': '\u8FB6', // ⻌ → 辶
  '\u2ECD': '\u8FB6', // ⻍ → 辶
  '\u2ECE': '\u8FB6', // ⻎ → 辶
  '\u2ECF': '\u9091', // ⻏ → 邑
  '\u2ED0': '\u9485', // ⻐ → 钅
  '\u2ED1': '\u9577', // ⻑ → 長
  '\u2ED2': '\u9578', // ⻒ → 镸
  '\u2ED3': '\u957F', // ⻓ → 长
  '\u2ED4': '\u95E8', // ⻔ → 门
  '\u2ED5': '\u961C', // ⻕ → 阜
  '\u2ED6': '\u961D', // ⻖ → 阝
  '\u2ED7': '\u96E8', // ⻗ → 雨
  '\u2ED8': '\u9752', // ⻘ → 青
  '\u2ED9': '\u97E6', // ⻙ → 韦
  '\u2EDA': '\u9875', // ⻚ → 页
  '\u2EDB': '\u98CE', // ⻛ → 风
  '\u2EDC': '\u98DE', // ⻜ → 飞
  '\u2EDD': '\u98DF', // ⻝ → 食
  '\u2EDE': '\u{2967F}', // ⻞ → 𩙿
  '\u2EDF': '\u98E0', // ⻟ → 飠
  '\u2EE0': '\u9963', // ⻠ → 饣
  '\u2EE1': '\u{29810}', // ⻡ → 𩠐
  '\u2EE2': '\u9A6C', // ⻢ → 马
  '\u2EE3': '\u9AA8', // ⻣ → 骨
  '\u2EE4': '\u9B3C', // ⻤ → 鬼
  '\u2EE5': '\u9C7C', // ⻥ → 鱼
  '\u2EE6': '\u9E1F', // ⻦ → 鸟
  '\u2EE7': '\u5364', // ⻧ → 卤
  '\u2EE8': '\u9EA6', // ⻨ → 麦
  '\u2EE9': '\u9EC4', // ⻩ → 黄
  '\u2EEA': '\u9EFE', // ⻪ → 黾
  '\u2EEB': '\u6589', // ⻫ → 斉
  '\u2EEC': '\u9F50', // ⻬ → 齐
  '\u2EED': '\u6B6F', // ⻭ → 歯
  '\u2EEE': '\u9F7F', // ⻮ → 齿
  '\u2EEF': '\u7ADC', // ⻯ → 竜
  '\u2EF0': '\u9F99', // ⻰ → 龙
  '\u2EF1': '\u9F9C', // ⻱ → 龜
  '\u2EF2': '\u4E80', // ⻲ → 亀
  '\u2EF3': '\u9F9F', // ⻳ → 龟
};

export const RADICAL_RE = /[\u2E80-\u2EF3\u2F00-\u2FD5]/g;
const RADICAL_TEST = /[\u2E80-\u2EF3\u2F00-\u2FD5]/;
export function fixRadicals(text) {
  if (!text || !RADICAL_TEST.test(text)) return text;
  return text.replace(RADICAL_RE, (c) => SUPPLEMENT_MAP[c] || c.normalize('NFKC'));
}

/* ---------------- 预检 ---------------- */

export function preflight(bytes) {
  if (!bytes || bytes.length < 16) throw new ConvertError("NOT_PDF", "文件为空或过小，不是 PDF");
  const head = latin1(bytes.subarray(0, 1024));
  if (!head.includes("%PDF-")) throw new ConvertError("NOT_PDF", "缺少 %PDF- 文件头，不是 PDF");
  const tail = latin1(bytes.subarray(Math.max(0, bytes.length - 8192)));
  if (head.includes("/Encrypt") || tail.includes("/Encrypt")) {
    throw new ConvertError("ENCRYPTED", "PDF 已加密（含 /Encrypt 字典），请先解除密码保护再来转换");
  }
}

/* ---------------- 引擎加载 ---------------- */

let engine = null;

export function loadEngine({ moduleUrl, wasmUrl = DEFAULT_WASM } = {}) {
  if (engine) return engine;
  engine = (async () => {
    const spec = moduleUrl ?? DEFAULT_MODULE();
    const mod = await import(spec).catch((e) => {
      throw new ConvertError("INIT", `加载 handlemyfile 模块失败：${e.message}`, { cause: e });
    });
    try {
      if (isNode) {
        const { readFileSync } = await import("node:fs");
        const p = wasmUrl instanceof URL ? wasmUrl : String(wasmUrl);
        mod.initSync({ module: readFileSync(p) });
      } else {
        await mod.default({ module_or_path: wasmUrl });   // 浏览器：fetch 同源 wasm
      }
    } catch (e) {
      engine = null;
      throw new ConvertError("INIT", `wasm 初始化失败：${e.message}`, { cause: e });
    }
    return mod;
  })();
  return engine;
}

/* ---------------- 错误分类 ---------------- */

function classify(e) {
  if (e instanceof ConvertError) return e;
  const msg = String(e?.message ?? e ?? "");
  if (/password|encrypt/i.test(msg)) return new ConvertError("ENCRYPTED", "PDF 已加密，无法转换", { cause: e });
  if (/invalid|header|xref|corrupt|trailer|object/i.test(msg)) return new ConvertError("CORRUPT", `PDF 结构损坏：${msg}`, { cause: e });
  if (/memory|trap|unreachable/i.test(msg)) return new ConvertError("INTERNAL", `wasm 执行异常：${msg}`, { cause: e });
  return new ConvertError("INTERNAL", msg || "转换失败", { cause: e });
}

/* ---------------- 直接转换（同步 wasm 调用） ---------------- */

export async function convertDirect(bytes, { moduleUrl, wasmUrl, onProgress } = {}) {
  const mod = await loadEngine({ moduleUrl, wasmUrl });
  let pages = 0;
  const t = now();
  let docx;
  try {
    docx = mod.convert_pdf_to_docx_with_progress(bytes, (current, total, stage) => {
      if (total) pages = total;
      onProgress?.({ current, total, stage });
    });
  } catch (e) {
    throw classify(e);
  }
  return { docx, pages, ms: Math.round(now() - t) };
}

/* ---------------- docx 体检 ---------------- */

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

function findEocd(b) {
  const start = Math.max(0, b.length - 66000);
  for (let i = b.length - 22; i >= start; i--) {
    if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) return i;
  }
  return -1;
}

function listEntries(b) {
  const eocd = findEocd(b);
  if (eocd < 0) throw new ConvertError("CORRUPT", "输出 docx 不是有效 zip");
  const count = u16(b, eocd + 10);
  let off = u32(b, eocd + 16);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (u32(b, off) !== 0x02014b50) break;
    const method = u16(b, off + 10);
    const compSize = u32(b, off + 20);
    const nameLen = u16(b, off + 28);
    const extraLen = u16(b, off + 30);
    const commentLen = u16(b, off + 32);
    const localOff = u32(b, off + 42);
    const name = latin1(b.subarray(off + 46, off + 46 + nameLen));
    out.push({ name, method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function inflateRaw(bytes) {
  if (isNode) {
    const { inflateRawSync } = await import("node:zlib");
    return new Uint8Array(inflateRawSync(bytes));
  }
  const ds = new DecompressionStream("deflate-raw");
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function analyzeDocx(docx) {
  const entries = listEntries(docx);
  const media = entries.filter((e) => e.name.startsWith("word/media/")).length;
  const doc = entries.find((e) => e.name === "word/document.xml");
  if (!doc) throw new ConvertError("CORRUPT", "输出 docx 缺少 word/document.xml");

  const p = doc.localOff;
  const nameLen = u16(docx, p + 26);
  const extraLen = u16(docx, p + 28);
  const dataStart = p + 30 + nameLen + extraLen;
  const raw = docx.subarray(dataStart, dataStart + doc.compSize);
  // document.xml 是 UTF-8，入口名才是 ASCII/latin1
  const xml = new TextDecoder("utf-8").decode(doc.method === 0 ? raw : await inflateRaw(raw));

  const paras = xml.split("</w:p>").map((p) =>
    fixRadicals([...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join(""))
  ).filter((s) => s.trim());
  const texts = paras.join(" ");
  const chars = texts.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim().length;
  const paragraphs = (xml.match(/<w:p[ >]/g) || []).length;
  const tables = (xml.match(/<w:tbl>/g) || []).length;
  const headings = (xml.match(/w:pStyle w:val="Heading\d"/g) || []).length;

  return {
    chars,
    paragraphs,
    tables,
    headings,
    media,
    textless: media > 0 && chars < 40,
    preview: texts.replace(/\s+/g, " ").trim().slice(0, 120),
  };
}

/* ---------------- 浏览器 Worker 路径 ---------------- */

/* Worker 与工具页不在同一目录（工具页在 tools/，封装在 assets/tools/pdf2word/），
 * new Worker() 的相对路径按文档地址解析会找错位置，所以用 import.meta.url 定位。 */
const WORKER_URL = new URL("./hmyf-worker.mjs", import.meta.url).href;

function convertInWorker(bytes, { onProgress, timeoutMs = 0, signal, wasmUrl, moduleUrl } = {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_URL, { type: "module" });
    let timer = 0;
    let settled = false;

    const done = (fn, arg) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      signal?.removeEventListener?.("abort", onAbort);
      worker.terminate();
      fn(arg);
    };
    const onAbort = () => done(reject, new ConvertError("ABORTED", "转换已取消"));
    signal?.addEventListener?.("abort", onAbort);

    if (timeoutMs > 0) {
      timer = setTimeout(() => done(reject, new ConvertError("TIMEOUT", `转换超过 ${timeoutMs}ms，已终止`)), timeoutMs);
    }

    worker.onerror = (e) => done(reject, new ConvertError("INIT", `Worker 加载失败：${e.message || "未知错误"}`));
    worker.onmessage = async (e) => {
      const m = e.data;
      if (m.type === "progress") return onProgress?.(m);
      if (m.type === "error") return done(reject, new ConvertError(m.code, m.message));
      if (m.type === "done") {
        try {
          const metrics = await analyzeDocx(new Uint8Array(m.docx));
          done(resolve, { docx: new Uint8Array(m.docx), pages: m.pages, ms: m.ms, metrics });
        } catch (err) {
          done(reject, err);
        }
      }
    };

    const copy = bytes.slice().buffer;
    worker.postMessage({ type: "convert", pdf: copy, wasmUrl: wasmUrl ?? DEFAULT_WASM, moduleUrl }, [copy]);
  });
}

/* ---------------- 对外入口 ---------------- */

export async function createConverter(opts = {}) {
  const { worker = false, wasmUrl = DEFAULT_WASM, moduleUrl } = opts;
  const useWorker = worker && !isNode && typeof Worker !== "undefined";

  if (useWorker) {
    return {
      mode: "worker",
      async convert(bytes, { onProgress, timeoutMs = 0, signal } = {}) {
        preflight(bytes);
        if (signal?.aborted) throw new ConvertError("ABORTED", "转换已取消");
        return convertInWorker(bytes, { onProgress, timeoutMs, signal, wasmUrl, moduleUrl });
      },
    };
  }

  await loadEngine({ moduleUrl, wasmUrl });
  return {
    mode: isNode ? "node" : "inline",
    async convert(bytes, { onProgress, timeoutMs = 0, signal } = {}) {
      preflight(bytes);
      if (signal?.aborted) throw new ConvertError("ABORTED", "转换已取消");
      const res = await convertDirect(bytes, { moduleUrl, wasmUrl, onProgress });
      if (timeoutMs > 0 && res.ms > timeoutMs) throw new ConvertError("TIMEOUT", `转换耗时 ${res.ms}ms，超过 ${timeoutMs}ms 上限`);
      const metrics = await analyzeDocx(res.docx);
      return { ...res, metrics };
    },
  };
}