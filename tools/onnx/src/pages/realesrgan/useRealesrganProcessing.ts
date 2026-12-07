import { useState, useRef, useEffect } from "react";
import { toast } from "react-toastify";
import enhance, { type EnhanceOptions } from "../../adapters/realesrgan-adapter";

interface UseRealesrganProcessingArgs {
  currentImage: HTMLImageElement | null;
  setCurrentImage: (img: HTMLImageElement | null) => void;
  setSliderValue: (v: number) => void;
}

/**
 * Real-ESRGAN 处理 hook：4x 增强管线（切片 + AbortController 取消）+
 * 结果复用与下载。进度状态 processingProgress / processingStatus 供 UI 展示。
 */
export function useRealesrganProcessing({
  currentImage,
  setCurrentImage,
  setSliderValue,
}: UseRealesrganProcessingArgs) {
  const [processedResult, setProcessedResult] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState<number>(0);
  const [processingStatus, setProcessingStatus] = useState<string>("");

  // AbortController 用 ref 持有（避免 effect 依赖告警，语义与原实现一致：
  // 卸载或取消时中止进行中的处理）
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // 取消处理
  const cancelProcessing = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsProcessing(false);
      setProcessingProgress(0);
      setProcessingStatus("");
      toast.info("已取消处理");
    }
  };

  // 处理图片
  const processImage = async () => {
    if (!currentImage) return;

    // 创建 AbortController
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setIsProcessing(true);
      setProcessingProgress(0);
      setProcessingStatus("正在准备...");

      console.time("[RealESRGANApp] 处理时间");

      const options: EnhanceOptions = {
        tileSize: 256,
        overlap: 16,
        concurrency: 1, // 串行处理，避免 OOM
        signal: controller.signal,
        onProgress: (progress, message) => {
          setProcessingProgress(progress);
          setProcessingStatus(message);
        },
      };

      const resultDataUrl = await enhance(currentImage, options);

      console.timeEnd("[RealESRGANApp] 处理时间");

      setProcessedResult(resultDataUrl);
      setSliderValue(50);
      setProcessingProgress(1);
      setProcessingStatus("处理完成");

      toast.success("✅ 增强完成！拖动滑块对比效果");
    } catch (error) {
      if (error instanceof Error && error.message.includes("cancelled")) {
        toast.info("已取消处理");
      } else {
        toast.error(
          `处理失败: ${error instanceof Error ? error.message : "未知错误"}`,
        );
        console.error("[RealESRGANApp] 处理错误:", error);
      }
    } finally {
      setIsProcessing(false);
      abortControllerRef.current = null;
    }
  };

  // 使用结果再次处理
  const useResultAsInput = () => {
    if (!processedResult || !currentImage) return;

    const img = new Image();
    img.onload = () => {
      setCurrentImage(img);
      setProcessedResult(null);
      setSliderValue(100);
      setProcessingProgress(0);
    };
    img.src = processedResult;
  };

  const downloadResult = () => {
    if (!processedResult) return;

    const link = document.createElement("a");
    link.download = `realesrgan_enhanced_${Date.now()}.png`;
    link.href = processedResult;
    link.click();
  };

  /** 清空结果与进度（换图/重置时调用，与原实现一致） */
  const resetProcessing = () => {
    setProcessedResult(null);
    setProcessingProgress(0);
    setProcessingStatus("");
  };

  return {
    processedResult,
    isProcessing,
    processingProgress,
    processingStatus,
    processImage,
    cancelProcessing,
    useResultAsInput,
    downloadResult,
    resetProcessing,
  };
}
