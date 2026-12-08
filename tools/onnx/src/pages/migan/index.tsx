import { useState, useEffect } from "react";
import { useT } from "../../i18n";
import ToolHeader from "../../components/ui/ToolHeader";
import { ProcessingOverlay } from "../../components/ui/ProcessingOverlay";
import { useMiganInit } from "./useMiganInit";
import { useMiganCanvas } from "./useMiganCanvas";
import MiganWorkspace from "./MiganWorkspace";
import { useMiganProcessing } from "./useMiganProcessing";
import MiganHeaderActions from "./MiganHeaderActions";
import { downscaleImageFile } from "../../utils/downscaleImage";
import "../../styles/tool-common.css";
import "../../styles/components.css";
import "./MiganApp.css";
import { toast } from "react-toastify";

interface MiganAppProps {
  onBack: () => void;
}

/**
 * 图像修复（MI-GAN 简化版）页面外壳。
 * 初始化 useMiganInit、画布/笔刷 useMiganCanvas、修复管线与历史 useMiganProcessing，
 * 各区块 UI 为独立组件；此文件只做状态编排与布局。
 */
export default function MiganAppSimple({ onBack }: MiganAppProps) {
  const t = useT();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageSrc, setImageSrc] = useState<string>("");
  const [showComparison, setShowComparison] = useState(false); // 是否显示对比图
  const [sliderValue, setSliderValue] = useState<number>(100);

  const { isInitialized } = useMiganInit();

  const {
    imageCanvasRef,
    maskCanvasRef,
    containerRef,
    brushSize,
    setBrushSize,
    hasMask,
    imageSize,
    setHasMask,
    syncImageSize,
    resetImageSize,
    loadImageToCanvas,
    startDrawing,
    draw,
    stopDrawing,
    clearMask,
  } = useMiganCanvas();

  const {
    resultSrc,
    setResultSrc,
    isProcessing,
    history,
    setHistory,
    currentHistoryId,
    setCurrentHistoryId,
    handleProcess,
    handleHistoryItemClick,
  } = useMiganProcessing({
    imageFile,
    imageCanvasRef,
    maskCanvasRef,
    syncImageSize,
    setHasMask,
    setShowComparison,
    setSliderValue,
    setImageFile,
  });

  // 当从对比模式返回编辑模式时，重新绘制修复结果到 canvas
  useEffect(() => {
    if (!showComparison && resultSrc && imageCanvasRef.current) {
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

          // 更新容器尺寸
          syncImageSize();
        }
      };
      img.src = resultSrc;
    }
    // 与原实现一致：仅在 showComparison 变化时触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showComparison]);

  // 文件上传处理
  const handleFileSelect = async (file: File) => {
    if (!file || !file.type.startsWith("image/")) {
      toast.error(t("请选择图片文件"));
      return;
    }

    // 移动端内存保护：仅窄屏（移动端布局）限制推理输入的最长边，桌面端保留原图分辨率
    const isMobileViewport =
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(max-width: 768px)").matches;
    const { file: prepared, resized } = isMobileViewport
      ? await downscaleImageFile(file)
      : { file, resized: false };
    if (resized) toast.info(t("图片已缩小至 1600px 以内以保证稳定运行"));

    setImageFile(prepared);
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      setImageSrc(src);
      setResultSrc("");
      setHasMask(false);
      setSliderValue(100);
      setShowComparison(false);

      // 清空历史记录并添加原始图片
      const originalId = `original_${Date.now()}`;
      setHistory([
        {
          id: originalId,
          imageSrc: src,
          timestamp: Date.now(),
          label: t("原始图片"),
        },
      ]);
      setCurrentHistoryId(originalId);

      // 图片加载完成后初始化canvas
      loadImageToCanvas(src);
    };
    reader.readAsDataURL(prepared);
  };

  // 下载修复结果
  const downloadResult = () => {
    if (!resultSrc) return;

    const link = document.createElement("a");
    link.download = `migan_result_${Date.now()}.png`;
    link.href = resultSrc;
    link.click();
  };

  // 重置到初始状态
  const resetAll = () => {
    setImageFile(null);
    setImageSrc("");
    setResultSrc("");
    setSliderValue(100);
    resetImageSize();
    clearMask();
  };

  return (
    <div className="app-container">
      <ToolHeader
        title={t("图像修复")}
        iconSvg="ic-migan"
        onBack={onBack}
        actions={
          <MiganHeaderActions
            hasImage={!!imageSrc}
            showComparison={showComparison}
            hasResult={!!resultSrc}
            isProcessing={isProcessing}
            isInitialized={isInitialized}
            hasMask={hasMask}
            brushSize={brushSize}
            onBrushChange={setBrushSize}
            onClearMask={clearMask}
            onProcess={handleProcess}
            onExitComparison={() => setShowComparison(false)}
            onShowComparison={() => setShowComparison(true)}
            onReset={resetAll}
            onDownload={downloadResult}
          />
        }
      />

      <MiganWorkspace
        history={history}
        currentHistoryId={currentHistoryId}
        onHistoryItemClick={handleHistoryItemClick}
        imageSrc={imageSrc}
        showComparison={showComparison}
        resultSrc={resultSrc}
        sliderValue={sliderValue}
        imageSize={imageSize}
        containerRef={containerRef}
        imageCanvasRef={imageCanvasRef}
        maskCanvasRef={maskCanvasRef}
        startDrawing={startDrawing}
        draw={draw}
        stopDrawing={stopDrawing}
        onFile={handleFileSelect}
        onSlide={setSliderValue}
      />
      {isProcessing && <ProcessingOverlay title={t("正在修复中...")} />}
    </div>
  );
}
