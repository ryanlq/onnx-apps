import React from "react";
import { useT } from "../../i18n";
import type { RefObject } from "react";
import { ImageCompare } from "../../components/ui/ImageCompare";

interface RealesrganResultProps {
  containerRef: RefObject<HTMLDivElement | null>;
  currentImage: HTMLImageElement | null;
  processedResult: string | null;
  sliderValue: number;
  imageSize: { width: number; height: number } | null;
  isProcessing: boolean;
  processingProgress: number;
  processingStatus: string;
  onSlide: (v: number) => void;
}

/** 结果区：进度浮层（内联样式，蓝色渐变与原实现一致）+ 对比滑块 + 尺寸信息 */
const RealesrganResult: React.FC<RealesrganResultProps> = ({
  containerRef,
  currentImage,
  processedResult,
  sliderValue,
  imageSize,
  isProcessing,
  processingProgress,
  processingStatus,
  onSlide,
}) => {
  const t = useT();
  return (
  <div className="rmbg-result-section" ref={containerRef}>
    {/* 进度显示 */}
    {isProcessing && (
      <div
        style={{
          position: "absolute",
          top: "10px",
          left: "50%",
          transform: "translateX(-50%)",
          background: "rgba(0, 0, 0, 0.8)",
          color: "white",
          padding: "10px 20px",
          borderRadius: "8px",
          zIndex: 100,
          width: "min(300px, calc(100% - 24px))",
          boxSizing: "border-box",
          textAlign: "center",
        }}
      >
        <div style={{ marginBottom: "8px", fontSize: "14px" }}>
          {processingStatus}
        </div>
        <div
          style={{
            width: "100%",
            height: "6px",
            background: "rgba(255, 255, 255, 0.2)",
            borderRadius: "3px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${processingProgress * 100}%`,
              height: "100%",
              background: "linear-gradient(90deg, #3b82f6, #60a5fa)",
              transition: "width 0.3s ease",
            }}
          />
        </div>
        <div
          style={{
            marginTop: "8px",
            fontSize: "12px",
            color: "#9ca3af",
          }}
        >
          {Math.round(processingProgress * 100)}%
        </div>
      </div>
    )}

    <div
      className="rmbg-slider-container"
      style={{
        ...(imageSize
          ? { width: imageSize.width, height: imageSize.height }
          : {}),
        background: "#1a1a1a",
        border: "1px solid rgba(255, 255, 255, 0.1)",
      }}
    >
      <ImageCompare
        className="img-slider"
        style={
          imageSize
            ? { width: imageSize.width, height: imageSize.height }
            : { height: "100%", width: "100%" }
        }
        value={sliderValue}
        // 只在有结果时才允许拖动
        onSlide={processedResult ? onSlide : undefined}
        firstSrc={currentImage?.src ?? ""}
        secondSrc={processedResult || currentImage?.src || ""}
        firstAlt={t("原始图片")}
        secondAlt={t("增强后图片")}
      />

      {/* 显示尺寸信息 */}
      {processedResult && currentImage && (
        <div
          style={{
            position: "absolute",
            bottom: "10px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(0, 0, 0, 0.7)",
            color: "white",
            padding: "5px 15px",
            borderRadius: "5px",
            fontSize: "12px",
            pointerEvents: "none",
          }}
        >
          {currentImage.width} × {currentImage.height} →{" "}
          {currentImage.width * 4} × {currentImage.height * 4}
        </div>
      )}
    </div>
  </div>
);
};

export default RealesrganResult;
