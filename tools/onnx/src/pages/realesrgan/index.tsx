import React, { useState, useRef } from "react";
import { useT } from "../../i18n";
import ToolHeader from "../../components/ui/ToolHeader";
import { useImageSize } from "../../hooks/useImageSize";
import RealesrganHeaderActions from "./RealesrganHeaderActions";
import RealesrganUpload from "./RealesrganUpload";
import RealesrganResult from "./RealesrganResult";
import { useRealesrganInit } from "./useRealesrganInit";
import { useRealesrganProcessing } from "./useRealesrganProcessing";
import "../../styles/tool-common.css";
import { toast } from "react-toastify";

interface RealESRGANAppProps {
  onBack: () => void;
}

/**
 * Real-ESRGAN 图像超分辨率（4x，支持切片处理）页面外壳。
 * 初始化 useRealesrganInit、处理管线 useRealesrganProcessing，
 * 上传/结果/头部为独立组件；此文件只做状态编排与布局。
 */
const RealESRGANApp: React.FC<RealESRGANAppProps> = ({ onBack }) => {
  const t = useT();
  const [currentImage, setCurrentImage] = useState<HTMLImageElement | null>(
    null,
  );
  const [sliderValue, setSliderValue] = useState<number>(100);

  const containerRef = useRef<HTMLDivElement>(null);

  // 图片显示尺寸（容器可见区域自适应 + resize 重算）
  const imageSize = useImageSize(containerRef, currentImage);

  const { isInitialized } = useRealesrganInit();

  const {
    processedResult,
    isProcessing,
    processingProgress,
    processingStatus,
    processImage,
    cancelProcessing,
    useResultAsInput,
    downloadResult,
    resetProcessing,
  } = useRealesrganProcessing({
    currentImage,
    setCurrentImage,
    setSliderValue,
  });

  // 文件上传处理
  const handleFileSelect = (file: File) => {
    if (!file || !file.type.startsWith("image/")) {
      toast.error(t("请选择图片文件"));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        setCurrentImage(img);
        resetProcessing();
        setSliderValue(100);

        // 显示图片信息
        const fileSize = (file.size / 1024 / 1024).toFixed(2);
        toast.success(
          `图片已加载: ${img.width}×${img.height} (${fileSize} MB)`,
        );
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // 重置到初始状态
  const resetAll = () => {
    if (isProcessing) {
      cancelProcessing();
    }
    setCurrentImage(null);
    resetProcessing();
    setSliderValue(100);
  };

  return (
    <div className="rmbg-container">
      <ToolHeader
        title={t("图像增强(4x)")}
        iconSvg="ic-realesrgan"
        onBack={onBack}
        actions={
          <RealesrganHeaderActions
            hasImage={!!currentImage}
            hasResult={!!processedResult}
            isProcessing={isProcessing}
            isInitialized={isInitialized}
            onProcess={processImage}
            onCancel={cancelProcessing}
            onUseResult={useResultAsInput}
            onReset={resetAll}
            onDownload={downloadResult}
          />
        }
      />

      <div className="rmbg-content">
        {!currentImage && <RealesrganUpload onFile={handleFileSelect} />}

        {currentImage && (
          <RealesrganResult
            containerRef={containerRef}
            currentImage={currentImage}
            processedResult={processedResult}
            sliderValue={sliderValue}
            imageSize={imageSize}
            isProcessing={isProcessing}
            processingProgress={processingProgress}
            processingStatus={processingStatus}
            onSlide={setSliderValue}
          />
        )}
      </div>
    </div>
  );
};

export default RealESRGANApp;
