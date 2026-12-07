import React from "react";
import { ActionButton } from "../../components/ui/ActionButton";

interface RealesrganHeaderActionsProps {
  hasImage: boolean;
  hasResult: boolean;
  isProcessing: boolean;
  isInitialized: boolean;
  onProcess: () => void;
  onCancel: () => void;
  onUseResult: () => void;
  onReset: () => void;
  onDownload: () => void;
}

/** 增强页头部操作：4x 增强 / 取消 / 再次增强 / 重新开始 / 下载 */
const RealesrganHeaderActions: React.FC<RealesrganHeaderActionsProps> = ({
  hasImage,
  hasResult,
  isProcessing,
  isInitialized,
  onProcess,
  onCancel,
  onUseResult,
  onReset,
  onDownload,
}) => (
  <>
    {hasImage && !hasResult && !isProcessing && (
      <ActionButton onClick={onProcess} disabled={!isInitialized}>
        🔍 4x 增强
      </ActionButton>
    )}
    {isProcessing && (
      <ActionButton variant="secondary" onClick={onCancel}>
        ❌ 取消
      </ActionButton>
    )}
    {hasResult && (
      <ActionButton onClick={onUseResult}>🔄 再次增强</ActionButton>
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

export default RealesrganHeaderActions;
