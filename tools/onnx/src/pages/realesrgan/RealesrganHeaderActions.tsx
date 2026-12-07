import React from "react";
import { useT } from "../../i18n";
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
}) => {
  const t = useT();
  return (
  <>
    {hasImage && !hasResult && !isProcessing && (
      <ActionButton onClick={onProcess} disabled={!isInitialized}>
        {t("🔍 4x 增强")}
      </ActionButton>
    )}
    {isProcessing && (
      <ActionButton variant="secondary" onClick={onCancel}>
        {t("❌ 取消")}
      </ActionButton>
    )}
    {hasResult && (
      <ActionButton onClick={onUseResult}>{t("🔄 再次增强")}</ActionButton>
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

export default RealesrganHeaderActions;
