import React, { useState, useRef } from "react";
import { useT } from "../../i18n";
import ToolHeader from "../../components/ui/ToolHeader";
import { useImageSize } from "../../hooks/useImageSize";
import { Dropzone } from "../../components/ui/Dropzone";
import { ImageCompare } from "../../components/ui/ImageCompare";
import { ProcessingOverlay } from "../../components/ui/ProcessingOverlay";
import RmbgHeaderActions from "./RmbgHeaderActions";
import BackgroundPicker from "./BackgroundPicker";
import { useRmbgInference } from "./rmbgInference";
import { getBackgroundStyle } from "./backgroundStyles";
import "../../styles/components.css";
import "./RmbgApp.css";
import { toast } from "react-toastify";

interface RMBGAppProps {
  onBack: () => void;
}

/**
 * 一键去背景（Worker 模式）页面外壳。
 * 推理管线在 useRmbgInference，背景配置在 backgroundStyles，
 * 头部按钮与背景选择器为独立组件；此文件只做状态编排与布局。
 */
const RMBGApp: React.FC<RMBGAppProps> = ({ onBack }) => {
  const t = useT();
  const [currentImage, setCurrentImage] = useState<HTMLImageElement | null>(
    null,
  );
  const [sliderValue, setSliderValue] = useState<number>(100); // 100 = 只显示原图，50 = 对比
  const [backgroundType, setBackgroundType] =
    useState<string>("checkerboard-dark"); // 背景类型

  const containerRef = useRef<HTMLDivElement>(null);

  // 图片显示尺寸（容器可见区域自适应 + resize 重算）
  const imageSize = useImageSize(containerRef, currentImage);

  // 处理完成：滑块复位到对比位
  const handleProcessed = () => setSliderValue(50);

  const {
    isInitialized,
    isProcessing,
    processedResult,
    processImage,
    clearResult,
  } = useRmbgInference(currentImage, handleProcessed);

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
        clearResult(); // 清空之前的结果
        setSliderValue(100); // 设置为只显示原图（divider 在最右侧）
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // 使用当前处理结果作为新的输入图片
  const useResultAsInput = () => {
    if (!processedResult || !currentImage) return;

    const img = new Image();
    img.onload = () => {
      setCurrentImage(img);
      clearResult();
      setSliderValue(100);
    };
    img.src = processedResult!;
  };

  // 下载处理结果
  const downloadResult = () => {
    if (!processedResult) return;

    const link = document.createElement("a");
    link.download = `rmbg_worker_result_${Date.now()}.png`;
    link.href = processedResult;
    link.click();
  };

  // 重置到初始状态
  const resetAll = () => {
    setCurrentImage(null);
    clearResult();
    setSliderValue(100);
  };

  // 滑块容器尺寸（无尺寸时容器不给 width/height，内层滑块保留 100% 回退）
  const sliderBoxStyle = imageSize
    ? {
        width: imageSize.width,
        height: imageSize.height,
        maxHeight: imageSize.height,
      }
    : {};
  const sliderStyle = imageSize
    ? {
        width: imageSize.width,
        height: imageSize.height,
        maxHeight: imageSize.height,
      }
    : { height: "100%", width: "100%" };

  return (
    <div className="rmbg-container">
      <ToolHeader
        title={t("一键去背景")}
        iconSvg="ic-rmbg"
        onBack={onBack}
        actions={
          <RmbgHeaderActions
            hasImage={!!currentImage}
            hasResult={!!processedResult}
            isProcessing={isProcessing}
            isInitialized={isInitialized}
            onProcess={processImage}
            onUseResult={useResultAsInput}
            onReset={resetAll}
            onDownload={downloadResult}
          />
        }
      />

      <div className="rmbg-content">
        {!currentImage && (
          <>
          <Dropzone
            onFile={handleFileSelect}
            accept="image/*"
            notice={
              <div
                className="upload-notice"
                style={{
                  // background: '#e3f2fd',
                  padding: "2px",
                  borderRadius: "5px",
                  marginBottom: "5px",
                  textAlign: "center",
                  fontSize: "12px",
                }}
              >
                ⚡ <strong>{t("本地运行，不会上传您的照片")}</strong>
              </div>
            }
          >
            <div className="ui-dropzone-icon">📸</div>
            <div className="ui-dropzone-text">{t("点击上传图片")}</div>
            <div className="ui-dropzone-subtext">
              {t("拖拽图片到这里 (支持 JPG, PNG, WebP)")}
            </div>
          </Dropzone>
          <div className="rmbg-model-info">
            {t("模型约 43 MB · 首次使用需下载，之后由浏览器缓存 · 建议使用现代浏览器（WebGPU 更快）")}
          </div>
          </>
        )}

        {currentImage && (
          <div className="rmbg-result-section" ref={containerRef}>
            <ImageCompare
              containerClassName="rmbg-slider-container"
              containerStyle={{
                ...sliderBoxStyle,
                ...getBackgroundStyle(backgroundType),
                border: "1px solid rgba(255, 255, 255, 0.05)",
              }}
              className="img-slider"
              style={sliderStyle}
              value={sliderValue}
              // 只在有结果时才允许拖动
              onSlide={
                processedResult ? (value) => setSliderValue(value) : undefined
              }
              firstSrc={currentImage.src}
              secondSrc={processedResult || currentImage.src}
            />
          </div>
        )}
      </div>

      {currentImage && (
        <BackgroundPicker backgroundType={backgroundType} onChange={setBackgroundType} />
      )}

      {isProcessing && <ProcessingOverlay title={t("正在处理中...")} />}
    </div>
  );
};

export default RMBGApp;
