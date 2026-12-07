import React from "react";
import { ActionButton } from "../../components/ui/ActionButton";

interface RmbgHeaderActionsProps {
  hasImage: boolean;
  hasResult: boolean;
  isProcessing: boolean;
  isInitialized: boolean;
  onProcess: () => void;
  onUseResult: () => void;
  onReset: () => void;
  onDownload: () => void;
}

/** 去背景页头部操作按钮（按状态条件渲染） */
const RmbgHeaderActions: React.FC<RmbgHeaderActionsProps> = ({
  hasImage,
  hasResult,
  isProcessing,
  isInitialized,
  onProcess,
  onUseResult,
  onReset,
  onDownload,
}) => (
  <>
    {hasImage && !hasResult && (
      <ActionButton onClick={onProcess} disabled={!isInitialized || isProcessing}>
        {isProcessing ? "处理中（Worker）..." : "⚡ Worker处理"}
      </ActionButton>
    )}
    {hasResult && (
      <ActionButton onClick={onUseResult} disabled={isProcessing}>
        🔄 使用结果再次处理
      </ActionButton>
    )}
    {hasImage && (
      <ActionButton variant="secondary" onClick={onReset}>
        🗑️ 重新开始
      </ActionButton>
    )}
    {hasResult && (
      <ActionButton onClick={onDownload}>💾 下载结果</ActionButton>
    )}
  </>
);

export default RmbgHeaderActions;
