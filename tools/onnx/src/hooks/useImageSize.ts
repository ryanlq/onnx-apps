import { useState, useEffect, type RefObject } from "react";

export interface ImageSize {
  width: number;
  height: number;
}

/**
 * 计算图片显示尺寸以适应可见区域（与 RMBG 原实现一致）。
 * 容器宽度取 result-section 宽度；高度留出 header/底部空间。
 */
export function computeDisplaySize(
  container: HTMLDivElement | null,
  imgWidth: number,
  imgHeight: number,
): ImageSize | null {
  if (!container) return null;

  const containerRect = container.getBoundingClientRect();
  const availableWidth = containerRect.width;
  const availableHeight = window.innerHeight - containerRect.top - 31;

  const imgRatio = imgWidth / imgHeight;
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
  return {
    width: Math.floor(finalWidth),
    height: Math.floor(finalHeight),
  };
}

/**
 * 图片显示尺寸 hook：容器尺寸 + 图片尺寸变化时重算，窗口 resize 重算。
 * image 为 null（重置/换图）时直接返回 null（渲染期派生，不依赖 effect 清空）。
 * image 可为 HTMLImageElement 或任意 {width,height} 结构。
 */
export function useImageSize(
  containerRef: RefObject<HTMLDivElement | null>,
  image: { width: number; height: number } | null,
): ImageSize | null {
  const [measuredSize, setMeasuredSize] = useState<ImageSize | null>(null);

  // 图片被清除时（resetAll 等）尺寸立即为 null
  const imageSize = image ? measuredSize : null;

  useEffect(() => {
    if (!image || !containerRef.current) return;

    const size = computeDisplaySize(containerRef.current, image.width, image.height);
    if (size) {
      setMeasuredSize(size);
    }

    const handleResize = () => {
      const size = computeDisplaySize(
        containerRef.current,
        image.width,
        image.height,
      );
      if (size) {
        setMeasuredSize(size);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [image, containerRef]);

  return imageSize;
}
