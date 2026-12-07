import React from "react";
import { useT } from "../../i18n";
import type { RefObject } from "react";
import { ImageCompare } from "../../components/ui/ImageCompare";

interface MiganComparisonProps {
  imageSrc: string;
  resultSrc: string;
  sliderValue: number;
  imageSize: { width: number; height: number } | null;
  onSlide: (v: number) => void;
  containerRef: RefObject<HTMLDivElement | null>;
}

/** 对比模式：ImgComparisonSlider 对比原图与修复结果 */
const MiganComparison: React.FC<MiganComparisonProps> = ({
  imageSrc,
  resultSrc,
  sliderValue,
  imageSize,
  onSlide,
  containerRef,
}) => {
  const t = useT();
  return (
  <div className="app-result-section" ref={containerRef}>
    <div
      className="app-slider-container"
      style={{
        ...(imageSize
          ? { width: imageSize.width, height: imageSize.height }
          : {}),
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
        onSlide={onSlide}
        firstSrc={imageSrc}
        secondSrc={resultSrc}
        firstAlt={t("原始图片")}
        secondAlt={t("修复结果")}
      />
    </div>
  </div>
);
};

export default MiganComparison;
