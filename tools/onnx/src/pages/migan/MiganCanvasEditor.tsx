import React from "react";
import type { RefObject } from "react";

interface MiganCanvasEditorProps {
  containerRef: RefObject<HTMLDivElement | null>;
  imageCanvasRef: RefObject<HTMLCanvasElement | null>;
  maskCanvasRef: RefObject<HTMLCanvasElement | null>;
  imageSize: { width: number; height: number } | null;
  startDrawing: (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => void;
  draw: (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => void;
  stopDrawing: () => void;
}

/** 编辑模式：双层 canvas（图片层 + 蒙版层叠加） */
const MiganCanvasEditor: React.FC<MiganCanvasEditorProps> = ({
  containerRef,
  imageCanvasRef,
  maskCanvasRef,
  imageSize,
  startDrawing,
  draw,
  stopDrawing,
}) => (
  <div className="app-result-section" ref={containerRef}>
    <div
      className="app-slider-container"
      style={{
        ...(imageSize
          ? { width: imageSize.width, height: imageSize.height }
          : {}),
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* 图片层 */}
      <canvas
        ref={imageCanvasRef}
        style={{
          display: "block",
          maxWidth: "100%",
          maxHeight: "100%",
          width: "auto",
          height: "auto",
          objectFit: "contain",
        }}
      />

      {/* 蒙版层 - 绝对定位叠加 */}
      <canvas
        ref={maskCanvasRef}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          maxWidth: "100%",
          maxHeight: "100%",
          width: "auto",
          height: "auto",
          cursor: "crosshair",
          zIndex: 1,
        }}
      />
    </div>
  </div>
);

export default MiganCanvasEditor;
