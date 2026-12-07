import React from "react";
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
}) => (
  <div className="batch-progress-overlay">
    <div className="batch-progress-modal">
      <div className="batch-progress-header">
        <h3>📥 批量处理中...</h3>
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
            {batchProgress.processed} / {batchProgress.total} 章
            ({Math.round((batchProgress.processed / batchProgress.total) * 100)}%)
          </div>
        </div>

        {batchProgress.currentChapter && (
          <div className="current-chapter">
            当前章节：{batchProgress.currentChapter}
          </div>
        )}

        <div className="batch-progress-actions">
          <button className="progress-btn" onClick={onTogglePause}>
            {batchPaused ? "▶ 继续" : "⏸ 暂停"}
          </button>
          <button
            className="progress-btn progress-btn-cancel"
            onClick={onCancel}
          >
            ✕ 取消
          </button>
        </div>
      </div>
    </div>
  </div>
);

export default BatchProgressModal;
