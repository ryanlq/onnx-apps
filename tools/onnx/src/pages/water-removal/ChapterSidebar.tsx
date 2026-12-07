import React from "react";
import { useT } from "../../i18n";
import type { ReaderChapter } from "./types";

interface ChapterSidebarProps {
  chapters: ReaderChapter[];
  currentChapter: number;
  onSelectChapter: (index: number) => void;
  onClose: () => void;
}

/** 章节目录侧边栏 */
const ChapterSidebar: React.FC<ChapterSidebarProps> = ({
  chapters,
  currentChapter,
  onSelectChapter,
  onClose,
}) => {
  const t = useT();
  return (
  <div className="sidebar-overlay" onClick={onClose}>
    <div className="chapter-sidebar" onClick={(e) => e.stopPropagation()}>
      <div className="sidebar-header">
        <h3>{t("📑 章节目录")}</h3>
        <button className="sidebar-close" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="sidebar-content">
        {chapters.map((chapter, index) => {
          const isProcessed = chapter.paragraphs && chapter.paragraphs.length > 0;
          return (
            <div
              key={chapter.id}
              className={`chapter-item ${currentChapter === index ? "active" : ""} ${isProcessed ? "processed" : ""}`}
              onClick={() => onSelectChapter(index)}
            >
              <span className="chapter-index">{index + 1}.</span>
              <span className="chapter-title">{chapter.title}</span>
              {isProcessed && <span className="chapter-status">✓</span>}
            </div>
          );
        })}
      </div>
    </div>
  </div>
);
};

export default ChapterSidebar;
