import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { computeDisplaySize, type ImageSize } from "../../hooks/useImageSize";

/**
 * MI-GAN 画布 hook：双层 canvas（图片层 + 蒙版层）、笔刷绘制、蒙版检测。
 * 同时管理图片显示尺寸（canvas 像素尺寸变化时由外部调用 syncImageSize）。
 */
export function useMiganCanvas() {
  const [brushSize, setBrushSize] = useState(40);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasMask, setHasMask] = useState(false);
  const [imageSize, setImageSize] = useState<ImageSize | null>(null);

  const imageCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 获取鼠标/触摸在 canvas 坐标系中的位置
  const getCoordinates = (
    e: ReactMouseEvent<HTMLCanvasElement> | ReactTouchEvent<HTMLCanvasElement>,
  ) => {
    const canvas = imageCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX: number, clientY: number;

    if ("touches" in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  // 开始绘制
  const startDrawing = (
    e: ReactMouseEvent<HTMLCanvasElement> | ReactTouchEvent<HTMLCanvasElement>,
  ) => {
    e.preventDefault();
    setIsDrawing(true);

    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) return;

    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) return;

    const { x, y } = getCoordinates(e);

    maskCtx.lineCap = "round";
    maskCtx.lineJoin = "round";
    maskCtx.lineWidth = brushSize;
    maskCtx.strokeStyle = "rgba(255, 0, 0, 0.5)";

    maskCtx.beginPath();
    maskCtx.moveTo(x, y);
  };

  // 绘制中
  const draw = (
    e: ReactMouseEvent<HTMLCanvasElement> | ReactTouchEvent<HTMLCanvasElement>,
  ) => {
    if (!isDrawing) return;
    e.preventDefault();

    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) return;

    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) return;

    const { x, y } = getCoordinates(e);

    maskCtx.lineTo(x, y);
    maskCtx.stroke();
  };

  // 停止绘制（并检测蒙版是否有内容）
  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) return;

    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) return;

    maskCtx.closePath();

    // 检查是否有蒙版
    const imageData = maskCtx.getImageData(
      0,
      0,
      maskCanvas.width,
      maskCanvas.height,
    );
    const data = imageData.data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 0) {
        setHasMask(true);
        return;
      }
    }
    setHasMask(false);
  };

  // 清空蒙版
  const clearMask = () => {
    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) return;

    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) return;

    maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
    setHasMask(false);
  };

  /** canvas 像素尺寸变化后同步显示尺寸与窗口 resize */
  const syncImageSize = useCallback(() => {
    const canvas = imageCanvasRef.current;
    if (!canvas) return;
    const size = computeDisplaySize(
      containerRef.current,
      canvas.width,
      canvas.height,
    );
    if (size) {
      setImageSize(size);
    }
  }, []);

  /** 重置显示尺寸（重新开始时） */
  const resetImageSize = useCallback(() => setImageSize(null), []);

  /** 将图片加载到双层 canvas（设置像素尺寸 + 绘制图片层） */
  const loadImageToCanvas = useCallback(
    (src: string) => {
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

          syncImageSize();
        }
      };
      img.src = src;
    },
    [syncImageSize],
  );

  // 窗口大小改变时重新计算
  useEffect(() => {
    syncImageSize();
    window.addEventListener("resize", syncImageSize);
    return () => window.removeEventListener("resize", syncImageSize);
  }, [syncImageSize]);

  return {
    imageCanvasRef,
    maskCanvasRef,
    containerRef,
    brushSize,
    setBrushSize,
    isDrawing,
    hasMask,
    setHasMask,
    imageSize,
    resetImageSize,
    startDrawing,
    draw,
    stopDrawing,
    clearMask,
    syncImageSize,
    loadImageToCanvas,
  };
}
