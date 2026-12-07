import React from "react";
import { ActionButton } from "../../components/ui/ActionButton";

interface MiganHeaderActionsProps {
  hasImage: boolean;
  showComparison: boolean;
  hasResult: boolean;
  isProcessing: boolean;
  isInitialized: boolean;
  hasMask: boolean;
  brushSize: number;
  onBrushChange: (v: number) => void;
  onClearMask: () => void;
  onProcess: () => void;
  onExitComparison: () => void;
  onShowComparison: () => void;
  onReset: () => void;
  onDownload: () => void;
}

/** 修复页头部操作：笔刷、清空蒙版、开始修复、对比切换、重置、下载 */
const MiganHeaderActions: React.FC<MiganHeaderActionsProps> = ({
  hasImage,
  showComparison,
  hasResult,
  isProcessing,
  isInitialized,
  hasMask,
  brushSize,
  onBrushChange,
  onClearMask,
  onProcess,
  onExitComparison,
  onShowComparison,
  onReset,
  onDownload,
}) => (
  <>
    {hasImage && (
      <>
        {!showComparison && (
          <>
            <div className="migan-brush-row">
              <label
                style={{
                  color: "#9ca3af",
                  fontSize: "12px",
                  whiteSpace: "nowrap",
                }}
              >
                笔刷: {brushSize}
              </label>
              <input
                className="migan-brush-slider"
                type="range"
                min="10"
                max="100"
                value={brushSize}
                onChange={(e) => onBrushChange(Number(e.target.value))}
              />
            </div>
            <ActionButton variant="secondary" onClick={onClearMask} disabled={!hasMask}>
              清空蒙版
            </ActionButton>
            <ActionButton
              onClick={onProcess}
              disabled={!isInitialized || isProcessing || !hasMask}
            >
              {isProcessing ? "处理中..." : "✨ 开始修复"}
            </ActionButton>
          </>
        )}
        {hasResult && showComparison && (
          <ActionButton onClick={onExitComparison}>✏️ 返回编辑</ActionButton>
        )}
        {hasResult && !showComparison && (
          <ActionButton onClick={onShowComparison}>🔍 对比原图</ActionButton>
        )}
        {hasResult && (
          <>
            <ActionButton variant="secondary" onClick={onReset} disabled={isProcessing}>
              🗑️ 重新开始
            </ActionButton>
            <ActionButton onClick={onDownload}>💾 下载结果</ActionButton>
          </>
        )}
      </>
    )}
  </>
);

export default MiganHeaderActions;
