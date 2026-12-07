import React from "react";
import { useT } from "../../i18n";
import type { RemovalStats } from "./types";

interface HeaderActionsProps {
  chaptersLength: number;
  currentChapter: number;
  batchProcessing: boolean;
  settingsOpen: boolean;
  removalStats: RemovalStats | null;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onBatchProcess: () => void;
  onExport: () => void;
  onToggleSidebar: () => void;
  onToggleSettings: () => void;
  onClearBook: () => void;
}

/** 头部操作区：章节导航 / 批量处理 / 导出 / 目录 / 设置 / 字数统计 / 新任务 */
const HeaderActions: React.FC<HeaderActionsProps> = ({
  chaptersLength,
  currentChapter,
  batchProcessing,
  settingsOpen,
  removalStats,
  onPrevChapter,
  onNextChapter,
  onBatchProcess,
  onExport,
  onToggleSidebar,
  onToggleSettings,
  onClearBook,
}) => {
  const t = useT();
  return (
  <>
    {chaptersLength > 0 && (
      <>
        {/* 章节导航 */}
        <div className="chapter-nav-header">
          <button
            className="app-header-btn app-header-btn-secondary"
            onClick={onPrevChapter}
            disabled={currentChapter === 0}
            title={t("上一章")}
          >
            ←
          </button>
          <span className="chapter-nav-current">
            {t("第{n}章", { n: currentChapter + 1 })}
          </span>
          <button
            className="app-header-btn app-header-btn-secondary"
            onClick={onNextChapter}
            disabled={currentChapter === chaptersLength - 1}
            title={t("下一章")}
          >
            →
          </button>
        </div>

        {/* 分隔线 */}
        <div className="header-divider"></div>

        {/* ✅ 修复1: 批量处理和导出按钮 */}
        <button
          className="app-header-btn app-header-btn-secondary"
          onClick={onBatchProcess}
          disabled={batchProcessing || chaptersLength === 0}
          title={t("批量处理所有章节")}
          style={{ marginLeft: "8px" }}
        >
          {batchProcessing ? t("🔄 处理中...") : t("📥 批量处理")}
        </button>

        <button
          className="app-header-btn app-header-btn-secondary"
          onClick={onExport}
          disabled={chaptersLength === 0}
          title={t("导出去水后的文本")}
          style={{ marginLeft: "4px" }}
        >
          {t("📤 导出")}
        </button>

        {/* 目录按钮 */}
        <button
          className="app-header-btn app-header-btn-secondary"
          onClick={onToggleSidebar}
          title={t("目录")}
        >
          {t("📑目录({n})", { n: chaptersLength })}
        </button>

        {/* 设置按钮 */}
        <button
          className={`app-header-btn ${settingsOpen ? "app-header-btn-primary" : "app-header-btn-secondary"}`}
          onClick={onToggleSettings}
          title={t("高级设置")}
        >
          ⚙️
        </button>

        {/* 字数统计（紧凑显示） */}
        {removalStats && (
          <div className="stats-compact">
            <span className="stats-compact-value">{removalStats.keptWords}</span>
            <span className="stats-compact-slash">/</span>
            <span className="stats-compact-total">{removalStats.originalWords}</span>
            <span className="stats-compact-unit">{t("字")}</span>
            <span className="stats-compact-reduction">
              -{removalStats.removalRate}%
            </span>
          </div>
        )}

        <button
          className="setting-btn setting-btn-warning"
          onClick={onClearBook}
          disabled={chaptersLength === 0 || batchProcessing}
        >
          {t("🗑️ 新任务")}
        </button>
      </>
    )}
  </>
);
};

export default HeaderActions;
