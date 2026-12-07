import React from "react";
import { useT } from "../../i18n";
import type { BatchProgress } from "./types";

interface BatchProgressModalProps {
  batchProgress: BatchProgress;
  batchPaused: boolean;
  onTogglePause: () => void;
  onCancel: () => void;
}

/** 批量处理进度弹窗（暂停 / 取消） */
const BatchProgressModal: React.FC<BatchProgressModalProps> = ({
  batchProgress,
  batchPaused,
  onTogglePause,
  onCancel,
}) => {
  const t = useT();
  return (
  <div className="batch-progress-overlay">
    <div className="batch-progress-modal">
      <div className="batch-progress-header">
        <h3>{t("📥 批量处理中...")}</h3>
      </div>
      <div className="batch-progress-body">
        <div className="progress-bar-container">
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{
                width: `${(batchProgress.processed / batchProgress.total) * 100}%`,
              }}
            />
          </div>
          <div className="progress-text">
            {t("{done} / {all} chapters", {
              done: batchProgress.processed,
              all: batchProgress.total,
            })}{" "}
            ({Math.round((batchProgress.processed / batchProgress.total) * 100)}%)
          </div>
        </div>

        {batchProgress.currentChapter && (
          <div className="current-chapter">
            {t("当前章节：{n}", { n: batchProgress.currentChapter })}
          </div>
        )}

        <div className="batch-progress-actions">
          <button className="progress-btn" onClick={onTogglePause}>
            {batchPaused ? t("▶ 继续") : t("⏸ 暂停")}
          </button>
          <button
            className="progress-btn progress-btn-cancel"
            onClick={onCancel}
          >
            {t("✕ 取消")}
          </button>
        </div>
      </div>
    </div>
  </div>
);
};

export default BatchProgressModal;
