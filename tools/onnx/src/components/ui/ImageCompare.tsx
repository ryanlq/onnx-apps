import type { CSSProperties } from "react";
import { ImgComparisonSlider } from "@img-comparison-slider/react";
import { useT } from "../../i18n";

export interface ImageCompareProps {
  /** 外层容器类名（如 "rmbg-slider-container"） */
  containerClassName?: string;
  /** 外层容器样式（尺寸 + 背景等） */
  containerStyle?: CSSProperties;
  /** 滑块组件类名（如 "img-slider"） */
  className?: string;
  /** 滑块组件样式 */
  style?: CSSProperties;
  value: number;
  /** 拖动回调；未传时不启用拖动 */
  onSlide?: (value: number) => void;
  firstSrc: string;
  secondSrc: string;
  firstAlt?: string;
  secondAlt?: string;
}

/**
 * @img-comparison-slider 对比滑块的薄封装。
 * value / onSlide / slot / style 语义与原用法一致。
 */
export function ImageCompare({
  containerClassName,
  containerStyle,
  className,
  style,
  value,
  onSlide,
  firstSrc,
  secondSrc,
  firstAlt,
  secondAlt,
}: ImageCompareProps) {
  const t = useT();
  return (
    <div className={containerClassName} style={containerStyle}>
      <ImgComparisonSlider
        className={className}
        value={value}
        style={style}
        onSlide={
          onSlide
            ? (event) => onSlide(Number(event.target.value))
            : undefined
        }
      >
        <img
          slot="first"
          src={firstSrc}
          alt={firstAlt ?? t("原始图片")}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            objectPosition: "center",
          }}
        />
        <img
          slot="second"
          src={secondSrc}
          alt={secondAlt ?? t("处理后图片")}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            objectPosition: "center",
          }}
        />
      </ImgComparisonSlider>
    </div>
  );
}
