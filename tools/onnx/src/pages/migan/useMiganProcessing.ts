import { useState } from "react";
import { toast } from "react-toastify";
import inpaint from "../../adapters/migan-adapter";
import type { RefObject } from "react";

export interface HistoryItem {
  id: string;
  imageSrc: string; // 该历史记录的图片数据URL
  timestamp: number;
  label: string; // 显示标签（如"原始图片"、"修复 #1"等）
}

interface UseMiganProcessingArgs {
  imageFile: File | null;
  imageCanvasRef: RefObject<HTMLCanvasElement | null>;
  maskCanvasRef: RefObject<HTMLCanvasElement | null>;
  syncImageSize: () => void;
  setHasMask: (v: boolean) => void;
  setShowComparison: (v: boolean) => void;
  setSliderValue: (v: number) => void;
  setImageFile: (f: File | null) => void;
}

/**
 * MI-GAN 处理 hook：修复管线（适配器 inpaint）+ 修复历史记录。
 * 修复完成后回调 onCanvasRedrawn 由外壳同步画布尺寸等。
 */
export function useMiganProcessing({
  imageFile,
  imageCanvasRef,
  maskCanvasRef,
  syncImageSize,
  setHasMask,
  setShowComparison,
  setSliderValue,
  setImageFile,
}: UseMiganProcessingArgs) {
  const [resultSrc, setResultSrc] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [currentHistoryId, setCurrentHistoryId] = useState<string | null>(null);

  // 处理图片
  const handleProcess = async () => {
    if (!imageFile || !maskCanvasRef.current) {
      toast.error("请先绘制蒙版再修复");
      return;
    }

    setIsProcessing(true);

    try {
      console.log("[MIGANApp] 开始处理...");
      toast.info("正在修复...");

      const maskDataUrl = maskCanvasRef.current.toDataURL();
      const result = await inpaint(imageFile, maskDataUrl);

      setResultSrc(result);

      // 将修复结果加载到 canvas 上，作为新的底图
      const img = new Image();
      img.onload = () => {
        if (imageCanvasRef.current && maskCanvasRef.current) {
          imageCanvasRef.current.width = img.width;
          imageCanvasRef.current.height = img.height;
          maskCanvasRef.current.width = img.width;
          maskCanvasRef.current.height = img.height;

          const ctx = imageCanvasRef.current.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
          }

          // 清空蒙版
          const maskCtx = maskCanvasRef.current.getContext("2d");
          if (maskCtx) {
            maskCtx.clearRect(
              0,
              0,
              maskCanvasRef.current.width,
              maskCanvasRef.current.height,
            );
          }

          setHasMask(false);
          setShowComparison(false);
          setSliderValue(50);
          syncImageSize();

          // 更新 imageFile 为修复结果，以便下次修复使用
          fetch(result)
            .then((res) => res.blob())
            .then((blob) => {
              const file = new File([blob], "migan_result.png", {
                type: "image/png",
              });
              setImageFile(file);
            });

          // 添加到历史记录
          const repairCount =
            history.filter((h) => h.label.startsWith("修复")).length + 1;
          const newHistoryId = `repair_${Date.now()}`;
          const newHistoryItem: HistoryItem = {
            id: newHistoryId,
            imageSrc: result,
            timestamp: Date.now(),
            label: `修复 #${repairCount}`,
          };

          // 历史里存的是整张图片的 DataURL，限制条数避免持续修复后内存累积
          setHistory((prev) => [...prev, newHistoryItem].slice(-8));
          setCurrentHistoryId(newHistoryId);

          toast.success("修复完成！可继续修复或点击对比");
        }
      };
      img.src = result;
    } catch (error) {
      console.error("[MIGANApp] 处理错误:", error);
      toast.error(
        `处理失败: ${error instanceof Error ? error.message : "未知错误"}`,
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // 点击历史记录项，恢复到该状态
  const handleHistoryItemClick = (historyItem: HistoryItem) => {
    const img = new Image();
    img.onload = () => {
      if (imageCanvasRef.current && maskCanvasRef.current) {
        imageCanvasRef.current.width = img.width;
        imageCanvasRef.current.height = img.height;
        maskCanvasRef.current.width = img.width;
        maskCanvasRef.current.height = img.height;

        const ctx = imageCanvasRef.current.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0);
        }

        // 清空蒙版
        const maskCtx = maskCanvasRef.current.getContext("2d");
        if (maskCtx) {
          maskCtx.clearRect(
            0,
            0,
            maskCanvasRef.current.width,
            maskCanvasRef.current.height,
          );
        }

        syncImageSize();

        // 更新状态
        setCurrentHistoryId(historyItem.id);
        setHasMask(false);
        setShowComparison(false);
        setResultSrc(historyItem.imageSrc);

        // 更新 imageFile
        fetch(historyItem.imageSrc)
          .then((res) => res.blob())
          .then((blob) => {
            const file = new File([blob], "history_restore.png", {
              type: "image/png",
            });
            setImageFile(file);
          });
      }
    };
    img.src = historyItem.imageSrc;
  };

  return {
    resultSrc,
    setResultSrc,
    isProcessing,
    history,
    setHistory,
    currentHistoryId,
    setCurrentHistoryId,
    handleProcess,
    handleHistoryItemClick,
  };
}
