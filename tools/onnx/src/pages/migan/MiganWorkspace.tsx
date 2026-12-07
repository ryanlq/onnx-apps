import React from "react";
import type { RefObject } from "react";
import MiganHistory from "./MiganHistory";
import MiganUpload from "./MiganUpload";
import MiganCanvasEditor from "./MiganCanvasEditor";
import MiganComparison from "./MiganComparison";
import type { HistoryItem } from "./useMiganProcessing";

interface MiganWorkspaceProps {
  history: HistoryItem[];
  currentHistoryId: string | null;
  onHistoryItemClick: (item: HistoryItem) => void;
  imageSrc: string;
  showComparison: boolean;
  resultSrc: string;
  sliderValue: number;
  imageSize: { width: number; height: number } | null;
  containerRef: RefObject<HTMLDivElement | null>;
  imageCanvasRef: RefObject<HTMLCanvasElement | null>;
  maskCanvasRef: RefObject<HTMLCanvasElement | null>;
  startDrawing: (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => void;
  draw: (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => void;
  stopDrawing: () => void;
  onFile: (file: File) => void;
  onSlide: (v: number) => void;
}

/** 主工作区：历史侧边栏 + 上传/编辑/对比 */
const MiganWorkspace: React.FC<MiganWorkspaceProps> = ({
  history,
  currentHistoryId,
  onHistoryItemClick,
  imageSrc,
  showComparison,
  resultSrc,
  sliderValue,
  imageSize,
  containerRef,
  imageCanvasRef,
  maskCanvasRef,
  startDrawing,
  draw,
  stopDrawing,
  onFile,
  onSlide,
}) => (
  <div
    className="app-content"
    style={{ display: "flex", flexDirection: "row" }}
  >
    {/* 历史记录侧边栏 */}
    {history.length > 0 && (
      <MiganHistory
        history={history}
        currentHistoryId={currentHistoryId}
        onItemClick={onHistoryItemClick}
      />
    )}

    {/* 主内容区域 */}
    <div
      className="app-main-content"
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      {!imageSrc ? (
        <MiganUpload onFile={onFile} />
      ) : (
        <>
          {/* 编辑模式 - 双层 canvas */}
          {!showComparison && (
            <MiganCanvasEditor
              containerRef={containerRef}
              imageCanvasRef={imageCanvasRef}
              maskCanvasRef={maskCanvasRef}
              imageSize={imageSize}
              startDrawing={startDrawing}
              draw={draw}
              stopDrawing={stopDrawing}
            />
          )}

          {/* 对比模式 */}
          {showComparison && resultSrc && (
            <MiganComparison
              imageSrc={imageSrc}
              resultSrc={resultSrc}
              sliderValue={sliderValue}
              imageSize={imageSize}
              onSlide={onSlide}
              containerRef={containerRef}
            />
          )}
        </>
      )}
    </div>
  </div>
);

export default MiganWorkspace;
