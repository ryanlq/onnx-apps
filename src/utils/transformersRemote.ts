/**
 * transformers.js 模型源切换（Hugging Face / ModelScope 双通道）
 *
 * transformers.js 通过全局 env.remoteHost + env.remotePathTemplate 拼接模型地址，
 * 默认是 https://huggingface.co/{model}/resolve/{revision}/。
 * ModelScope 的 resolve 地址结构与 HF 完全一致
 * （https://modelscope.cn/models/{model}/resolve/{revision}/），因此只需切换
 * remoteHost 即可复用同一套模型名与文件布局——前提是该模型在 ModelScope 上
 * 以同名仓库存在。已验证（2026-12-06 实测 200）：
 * - Xenova/whisper-tiny、Xenova/whisper-base、Xenova/whisper-small（全套配置文件 + 量化 ONNX）
 * - Xenova/bge-small-zh-v1.5（tokenizer + onnx/model_int8.onnx）
 *
 * 注意：transformers.js 会把下载过的文件按完整 URL 缓存在 Cache Storage 里，
 * HF 与 ModelScope 的 URL 不同，不会互相冲突；第一次尝试失败的实例不会被复用，
 * 重试时会重新创建 pipeline。
 */

import { env } from "@huggingface/transformers";

export const HF_REMOTE_HOST = "https://huggingface.co/";
export const MS_REMOTE_HOST = "https://modelscope.cn/models";

/**
 * 先用当前源（默认 HF，revision 为 main）执行 fn；失败则切换到 ModelScope
 * 再试一次。ModelScope 仓库的默认分支是 master（HF 是 main），因此重试时
 * revision 改为 master；两次都失败时恢复原来的 remoteHost 并抛出最后一次错误。
 */
export async function withModelScopeFallback<T>(
  fn: (revision: string) => Promise<T>,
): Promise<T> {
  try {
    return await fn("main");
  } catch (firstError) {
    console.warn(
      "[transformers.js] 主通道加载失败，切换到 ModelScope 重试:",
      firstError,
    );
    const prevHost = env.remoteHost;
    env.remoteHost = MS_REMOTE_HOST;
    try {
      return await fn("master");
    } catch (secondError) {
      env.remoteHost = prevHost;
      throw secondError;
    }
  }
}
