/**
 * handlemyfile 转换 Worker
 * 收到 { type:"convert", pdf, wasmUrl, moduleUrl }，回 progress / done / error。
 * 转换是同步 wasm 调用，跑在这里就不会卡页面主线程；主线程超时直接 terminate。
 */
import { convertDirect, analyzeDocx, ConvertError } from "./hmyf-convert.mjs";

self.onmessage = async (e) => {
  const m = e.data;
  if (m?.type !== "convert") return;
  try {
    const res = await convertDirect(new Uint8Array(m.pdf), {
      wasmUrl: m.wasmUrl,
      moduleUrl: m.moduleUrl,
      onProgress: (p) => self.postMessage({ type: "progress", ...p }),
    });
    const metrics = await analyzeDocx(res.docx);
    const docx = res.docx.slice().buffer;
    self.postMessage({ type: "done", docx, pages: res.pages, ms: res.ms, metrics }, [docx]);
  } catch (err) {
    const code = err instanceof ConvertError ? err.code : "INTERNAL";
    self.postMessage({ type: "error", code, message: String(err?.message ?? err) });
  }
};