import { useState, useEffect } from "react";
import ONNXWorkerManager from "../../utils/onnxWorkerManager";
import { getModelUrls } from "../../config/deployment";
import { toast } from "react-toastify";

/** manager.run 的结果结构（仅取用到的字段） */
interface RmbgRunResult {
  output?: RmbgTensor;
  [key: string]: RmbgTensor | undefined;
}

interface RmbgTensor {
  data: Float32Array;
  dims: number[];
}

/** 预处理：resize 到 1024 + 归一化，返回 Worker 输入 */
function preprocessImage(img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("无法创建2D上下文");

  const modelConfig = {
    do_normalize: true,
    do_rescale: true,
    rescale_factor: 0.00392156862745098,
    image_mean: [0.5, 0.5, 0.5],
    image_std: [1.0, 1.0, 1.0],
  };

  const targetSize = 1024;
  canvas.width = targetSize;
  canvas.height = targetSize;

  ctx.drawImage(img, 0, 0, targetSize, targetSize);

  const imageData = ctx.getImageData(0, 0, targetSize, targetSize);
  const data = imageData.data;

  const input = new Float32Array(3 * targetSize * targetSize);

  for (let i = 0; i < data.length; i += 4) {
    const pixelIndex = i / 4;
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (modelConfig.do_rescale) {
      r = r * modelConfig.rescale_factor;
      g = g * modelConfig.rescale_factor;
      b = b * modelConfig.rescale_factor;
    }

    if (modelConfig.do_normalize) {
      r = (r - modelConfig.image_mean[0]) / modelConfig.image_std[0];
      g = (g - modelConfig.image_mean[1]) / modelConfig.image_std[1];
      b = (b - modelConfig.image_mean[2]) / modelConfig.image_std[2];
    }

    input[pixelIndex] = r;
    input[pixelIndex + targetSize * targetSize] = g;
    input[pixelIndex + 2 * targetSize * targetSize] = b;
  }

  // 创建适合 Worker 的输入格式
  return {
    input: {
      // 模型期望的输入名称
      data: input,
      dims: [1, 3, targetSize, targetSize],
      type: "float32" as const,
    },
  };
}

/** 后处理：mask 阈值化 + 全分辨率合成，返回 PNG dataURL */
async function postprocessResult(
  result: RmbgRunResult,
  originalImg: HTMLImageElement,
): Promise<string> {
  const outputTensor = result.output || result[Object.keys(result)[0]];
  if (!outputTensor) throw new Error("推理输出为空");
  const outputData = outputTensor.data;
  const outputDims = outputTensor.dims;

  const height = outputDims[2];
  const width = outputDims[3];

  console.log("[RMBGWorkerApp] 输出维度:", outputDims);

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskCtx = maskCanvas.getContext("2d");

  if (!maskCtx) throw new Error("无法创建蒙版2D上下文");

  const maskImageData = maskCtx.createImageData(width, height);
  const processedData = new Float32Array(width * height);

  for (let i = 0; i < outputData.length; i++) {
    let value = outputData[i];
    if (value > 10 || value < -10) {
      value = 1 / (1 + Math.exp(-value));
    }
    value = Math.max(0, Math.min(1, value));
    processedData[i] = value;
  }

  const otsuThreshold = calculateOtsuThreshold(processedData, width, height);

  for (let i = 0; i < processedData.length; i++) {
    const value = processedData[i] > otsuThreshold ? 1.0 : 0.0;
    const pixelIndex = i * 4;
    maskImageData.data[pixelIndex] = value * 255;
    maskImageData.data[pixelIndex + 1] = value * 255;
    maskImageData.data[pixelIndex + 2] = value * 255;
    maskImageData.data[pixelIndex + 3] = value * 255;
  }

  maskCtx.putImageData(maskImageData, 0, 0);

  const fullResCanvas = document.createElement("canvas");
  const fullResCtx = fullResCanvas.getContext("2d");
  if (!fullResCtx) throw new Error("无法创建高分辨率canvas");
  fullResCanvas.width = originalImg.width;
  fullResCanvas.height = originalImg.height;

  fullResCtx.drawImage(originalImg, 0, 0);

  const fullResMaskCanvas = document.createElement("canvas");
  const fullResMaskCtx = fullResMaskCanvas.getContext("2d");
  if (!fullResMaskCtx) throw new Error("无法创建高分辨率蒙版canvas");
  fullResMaskCanvas.width = originalImg.width;
  fullResMaskCanvas.height = originalImg.height;

  fullResMaskCtx.drawImage(
    maskCanvas,
    0,
    0,
    width,
    height,
    0,
    0,
    originalImg.width,
    originalImg.height,
  );

  fullResCtx.globalCompositeOperation = "destination-in";
  fullResCtx.drawImage(fullResMaskCanvas, 0, 0);
  fullResCtx.globalCompositeOperation = "source-over";

  return fullResCanvas.toDataURL("image/png");
}

/** Otsu 全局阈值（保持与原实现一致） */
function calculateOtsuThreshold(
  data: Float32Array,
  width: number,
  height: number,
): number {
  const histogram = new Array(256).fill(0);
  for (let i = 0; i < data.length; i++) {
    const bin = Math.min(255, Math.floor(data[i] * 255));
    histogram[bin]++;
  }

  const total = width * height;
  let sum = 0;
  for (let i = 0; i < 256; i++) {
    sum += i * histogram[i];
  }

  let sumB = 0;
  let wB = 0;
  let wF = 0;
  let varMax = 0;
  let threshold = 0;

  for (let t = 0; t < 256; t++) {
    wB += histogram[t];
    if (wB === 0) continue;

    wF = total - wB;
    if (wF === 0) break;

    sumB += t * histogram[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;

    const varBetween = wB * wF * (mB - mF) * (mB - mF);

    if (varBetween > varMax) {
      varMax = varBetween;
      threshold = t;
    }
  }

  return threshold / 255;
}

/**
 * RMBG 推理 hook：Worker 初始化 + 处理管线。
 * 处理完成后回调 onProcessed（外壳负责滑块复位等 UI 状态）。
 */
export function useRmbgInference(
  image: HTMLImageElement | null,
  onProcessed: () => void,
) {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedResult, setProcessedResult] = useState<string | null>(null);

  // 初始化 ONNX Worker（全局共享 Worker）
  useEffect(() => {
    const initialize = async () => {
      try {
        console.log("[RMBGWorkerApp] 开始初始化 ONNX Worker...");

        // 显示持久化的加载提示
        const loadingToast = toast.info("⏳ 正在加载模型...", {
          autoClose: false,
          closeButton: false,
          closeOnClick: false,
          draggable: false,
        });
        const manager = ONNXWorkerManager.getInstance();

        // 加载模型（如果尚未加载）
        if (!manager.isModelLoaded("rmbg")) {
          console.log("[RMBGWorkerApp] 加载 RMBG 模型...");
          const modelUrls = getModelUrls("rmbg_quantized.ort");
          console.log("[RMBGWorkerApp] 模型 URL:", modelUrls);

          await manager.loadModel("rmbg", modelUrls, {
            onProgress: (progress) => {
              // 更新 toast 显示进度
              toast.update(loadingToast, {
                render: `⏳ 正在加载模型... ${progress}%`,
              });
            },
          });
        } else {
          console.log("[RMBGWorkerApp] RMBG 模型已加载，跳过");
        }

        setIsInitialized(true);
        toast.dismiss(loadingToast);
        toast.success("✅ 模型已就绪");
        console.log("✅ [RMBGWorkerApp] 初始化完成 (Worker 模式)");
      } catch (error) {
        console.error("[RMBGWorkerApp] 初始化错误:", error);
        toast.error(
          `初始化失败: ${error instanceof Error ? error.message : "未知错误"}`,
        );
      }
    };

    initialize();

    // 清理函数（不释放全局 Worker，只清理本地状态）
    return () => {
      // 全局 Worker 由 Manager 统一管理，这里不需要释放
    };
  }, []);

  const processImage = async () => {
    if (!image) return;

    setIsProcessing(true);
    toast.info("⏳ 正在处理...");

    try {
      const manager = ONNXWorkerManager.getInstance();
      console.log("[RMBGWorkerApp] 使用 Manager 处理图片...");

      // 预处理图片
      const processedInput = preprocessImage(image);

      console.log(
        "[RMBGWorkerApp] 输入张量大小:",
        processedInput.input.data.length,
        "个元素",
      );

      // 推理
      const result = await manager.run("rmbg", processedInput);
      console.log("[RMBGWorkerApp] 推理结果类型:", typeof result);

      // 后处理
      const resultDataUrl = await postprocessResult(result, image);

      console.log(
        "[RMBGWorkerApp] 后处理完成，结果数据URL长度:",
        resultDataUrl.length,
      );

      setProcessedResult(resultDataUrl);
      onProcessed();
      toast.success("✅ 处理完成！拖动滑块对比效果");
    } catch (error) {
      console.error("[RMBGWorkerApp] 处理失败:", error);
      toast.error(`处理失败: ${error instanceof Error ? error.message : "未知错误"}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    isInitialized,
    isProcessing,
    processedResult,
    processImage,
    clearResult: () => setProcessedResult(null),
  };
}
