import { useState, useEffect } from "react";
import type { RefObject } from "react";

export interface ImageSize {
  width: number;
  height: number;
}

/**
 * 计算图片在容器内的显示尺寸（适应可见区域），并在窗口 resize 时重算。
 * 逻辑与 RMBG / MIGAN / RealESRGAN 三处逐字相同的 calculateImageSize 一致：
 * 读 containerRef.getBoundingClientRect()，availableHeight =
 * window.innerHeight - rect.top - 31，按宽高比取整。
 */
export function useImageSize(
  containerRef: RefObject<HTMLDivElement | null>,
  image: HTMLImageElement | null,
): ImageSize | null {
  const [size, setSize] = useState<ImageSize | null>(null);

  useEffect(() => {
    if (!image) {
      setSize(null);
      return;
    }

    const calculate = () => {
      const container = containerRef.current;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();

      // 减去 padding、边框和 slider 组件内部的空间
      const availableWidth = containerRect.width; // 预留更多空间给边框和间隙
      const availableHeight = window.innerHeight - containerRect.top - 31; // 留出 header、底部和状态提示的空间

      // 计算宽高比
      const imgRatio = image.width / image.height;
      const containerRatio = availableWidth / availableHeight;

      let finalWidth: number;
      let finalHeight: number;

      if (imgRatio > containerRatio) {
        // 图片更宽，以宽度为基准
        finalWidth = availableWidth;
        finalHeight = availableWidth / imgRatio;
      } else {
        // 图片更高，以高度为基准
        finalHeight = availableHeight;
        finalWidth = availableHeight * imgRatio;
      }

      // 向下取整避免小数
      setSize({
        width: Math.floor(finalWidth),
        height: Math.floor(finalHeight),
      });
    };

    calculate();
    window.addEventListener("resize", calculate);
    return () => window.removeEventListener("resize", calculate);
  }, [image, containerRef]);

  return size;
}
