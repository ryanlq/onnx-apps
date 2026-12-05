/**
 * 部署环境配置 + 模型双通道（Hugging Face / ModelScope）
 *
 * 用于管理不同环境下的模型资源路径。
 * 模型加载默认走 Hugging Face 主通道；HF 不可达时自动切换到 ModelScope 备用通道。
 *
 * 环境变量：
 * - VITE_MODEL_BASE_URL：主通道基址（默认 HF 仓库，见 HF_MODEL_BASE_URL）
 * - VITE_MODEL_BASE_URL_MS：备用通道基址，指向你自己的 ModelScope 仓库，
 *   例如 https://modelscope.cn/models/<用户名>/<仓库名>/resolve/master；
 *   不设置时，四个 .ort 模型走下方已验证的公开镜像（见 MS_MODEL_OVERRIDES）
 * - VITE_MODEL_CHANNELS：通道顺序，逗号分隔，默认 "hf,ms"；改为 "ms,hf" 可优先走 ModelScope
 */

// Hugging Face 默认仓库（B3：无环境变量时的回退；旧默认值 /onnx-models/ 在
// public/ 和 dist/ 里都不存在，模型初始化即 404）
export const HF_MODEL_BASE_URL =
  "https://huggingface.co/ryanli123/onnx/resolve/main";

// ModelScope 备用通道基址（仅当设置 VITE_MODEL_BASE_URL_MS 时启用）
const MS_MODEL_BASE_URL = import.meta.env.VITE_MODEL_BASE_URL_MS || "";

// 通道顺序
const MODEL_CHANNELS: string[] = (
  import.meta.env.VITE_MODEL_CHANNELS || "hf,ms"
)
  .split(",")
  .map((s: string) => s.trim().toLowerCase())
  .filter(Boolean);

// 已验证真实存在的 ModelScope 公开镜像（2026-12-06 实测 200，模型结构逐一
// 核对过输入输出，与代码的输入输出合同一致）：
// - BGE：Xenova 的 bge-small-zh-v1.5 int8 ONNX 导出，与 HF 的 model_int8.ort
//   同源（同一模型的不同格式），ONNX Runtime 可直接加载。
// - MI-GAN：RuidaL/ledtools-inpaint-migan 的 migan_pipeline_v2.onnx，与作者
//   的 .ort 同名同大小，几乎可以确定就是其源文件，零代价替换。
// - RMBG：AI-ModelScope/RMBG-1.4 的 onnx/model.onnx，同款 44M 参数、输入固定
//   1024×1024、输出单通道 mask；但 fp32 176MB，约为量化版 .ort（45MB）的 4 倍。
// - Real-ESRGAN：starwhisper9/Real-ESRGAN-onnx 的 RealESRGAN_x4plus.onnx，
//   完整 16.7M 参数 x4plus；但 67MB，约为作者 5MB .ort 的 13 倍，仅适合当备用。
// 设置了 VITE_MODEL_BASE_URL_MS（自己的仓库）时优先走自己的仓库；否则走这里。
const MS_MODEL_OVERRIDES: Record<string, string> = {
  "bge-small-zh-v1.5/model_int8.ort":
    "https://modelscope.cn/models/Xenova/bge-small-zh-v1.5/resolve/master/onnx/model_int8.onnx",
  "rmbg_quantized.ort":
    "https://modelscope.cn/models/AI-ModelScope/RMBG-1.4/resolve/master/onnx/model.onnx",
  "migan_pipeline_v2.ort":
    "https://modelscope.cn/models/RuidaL/ledtools-inpaint-migan/resolve/master/migan_pipeline_v2.onnx",
  "RealESR_Gx4_fp16.ort":
    "https://modelscope.cn/models/starwhisper9/Real-ESRGAN-onnx/resolve/master/RealESRGAN_x4plus.onnx",
};

/**
 * 主通道（HF 或自定义 R2/CDN）基址
 */
export function getModelBaseUrl(): string {
  return import.meta.env.VITE_MODEL_BASE_URL || HF_MODEL_BASE_URL;
}

export interface DeploymentConfig {
  // 模型来源类型
  modelSource: "local" | "r2" | "cdn";
  // R2 或 CDN 的基础 URL
  modelBaseUrl?: string;
  // 可用的模型列表
  availableModels: string[];
}

/**
 * 获取当前环境的配置
 *
 * 使用方式：
 * 1. 本地开发：从 .env 读取
 * 2. Cloudflare Pages：从环境变量读取
 * 3. 默认：使用本地路径
 */
export function getDeploymentConfig(): DeploymentConfig {
  // 从环境变量读取配置
  const modelBaseUrl = import.meta.env.VITE_MODEL_BASE_URL || "";

  // 判断是否使用远程存储
  const useRemoteStorage = Boolean(modelBaseUrl);

  return {
    modelSource: useRemoteStorage ? "r2" : "local",
    modelBaseUrl: useRemoteStorage ? modelBaseUrl : undefined,
    // 根据实际情况列出你的模型
    availableModels: [
      "rmbg_quantized.ort",
      "migan_pipeline_v2.ort",
      "whisper-base-ONNX",
      "RealESR_Gx4_fp16.ort", // Real-ESRGAN 图像增强
      // 添加其他小模型...
    ],
  };
}

/**
 * 获取模型的完整 URL（主通道，兼容旧调用）
 */
export function getModelUrl(modelName: string): string {
  return getModelUrls(modelName)[0];
}

/**
 * 获取模型的所有候选 URL（按通道顺序排列）
 *
 * HF 候选恒存在；ModelScope 候选的来源（按优先级）：
 * 1. 设置了 VITE_MODEL_BASE_URL_MS（作者自己的 ModelScope 仓库，与 HF 仓库
 *    文件布局一致）——优先用自己的仓库；
 * 2. 该模型在 MS_MODEL_OVERRIDES 里有已验证的公开镜像（四个 .ort 模型都有）。
 */
export function getModelUrls(modelName: string): string[] {
  const hfUrl = `${getModelBaseUrl()}/${modelName}`;
  const msUrl = MS_MODEL_BASE_URL
    ? `${MS_MODEL_BASE_URL}/${modelName}`
    : MS_MODEL_OVERRIDES[modelName] || "";

  const byChannel: Record<string, string> = { hf: hfUrl, ms: msUrl };
  const urls: string[] = [];
  for (const channel of MODEL_CHANNELS) {
    const url = byChannel[channel];
    if (url && !urls.includes(url)) urls.push(url);
  }
  // 兜底：通道配置写错（例如拼写错误）时至少返回 HF 主通道
  if (urls.length === 0) urls.push(hfUrl);
  return urls;
}

/**
 * 检查模型是否可用
 *
 * 对于大模型，建议只在用户需要时才显示选项
 */
export function isModelAvailable(modelName: string): boolean {
  const config = getDeploymentConfig();

  // 如果是本地模式，检查文件大小
  if (config.modelSource === "local") {
    // 建议只加载小于 25MB 的模型
    const smallModels = [
      "rmbg_quantized.ort",
      "migan_pipeline_v2.ort",
      "whisper-base-ONNX",
      "RealESR_Gx4_fp16.ort", // 5.05 MB
    ];
    return smallModels.includes(modelName);
  }

  // 远程存储模式，所有列出的模型都可用
  return config.availableModels.includes(modelName);
}

/**
 * 获取模型的显示名称
 */
export function getModelDisplayName(modelName: string): string {
  const displayNames: Record<string, string> = {
    "rmbg_quantized.ort": "背景移除 (RMBG)",
    "migan_pipeline_v2.ort": "图像修复 (MI-GAN)",
    "whisper-base-ONNX": "语音识别 (Whisper)",
    "RealESR_Gx4_fp16.ort": "图像增强 (Real-ESRGAN)",
  };

  return displayNames[modelName] || modelName;
}
