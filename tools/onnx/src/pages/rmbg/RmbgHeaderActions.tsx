import React from "react";
import { useT } from "../../i18n";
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
}) => {
  const t = useT();
  return (
  <>
    {hasImage && !hasResult && (
      <ActionButton onClick={onProcess} disabled={!isInitialized || isProcessing}>
        {isProcessing ? t("处理中（Worker）...") : t("⚡ Worker处理")}
      </ActionButton>
    )}
    {hasResult && (
      <ActionButton onClick={onUseResult} disabled={isProcessing}>
        {t("🔄 使用结果再次处理")}
      </ActionButton>
    )}
    {hasImage && (
      <ActionButton variant="secondary" onClick={onReset}>
        {t("🗑️ 重新开始")}
      </ActionButton>
    )}
    {hasResult && (
      <ActionButton onClick={onDownload}>{t("💾 下载结果")}</ActionButton>
    )}
  </>
);
};

export default RmbgHeaderActions;
