import React from "react";
import { useT } from "../../i18n";
import type { HistoryItem } from "./useMiganProcessing";

interface MiganHistoryProps {
  history: HistoryItem[];
  currentHistoryId: string | null;
  onItemClick: (item: HistoryItem) => void;
}

/** 修复历史侧边栏 */
const MiganHistory: React.FC<MiganHistoryProps> = ({
  history,
  currentHistoryId,
  onItemClick,
}) => {
  const t = useT();
  return (
  <div className="history-sidebar">
    <div className="history-header">
      <h3>{t("修复历史")}</h3>
    </div>
    <div className="history-list">
      {history.map((item) => (
        <div
          key={item.id}
          className={`history-item ${
            item.id === currentHistoryId ? "history-item-active" : ""
          }`}
          onClick={() => onItemClick(item)}
        >
          <div className="history-item-thumbnail">
            <img src={item.imageSrc} alt={item.label} />
          </div>
          <div className="history-item-info">
            <div className="history-item-label">{item.label}</div>
            <div className="history-item-time">
              {new Date(item.timestamp).toLocaleTimeString()}
            </div>
          </div>
          {item.id === currentHistoryId && (
            <div className="history-item-indicator">✓</div>
          )}
        </div>
      ))}
    </div>
  </div>
);
};

export default MiganHistory;
