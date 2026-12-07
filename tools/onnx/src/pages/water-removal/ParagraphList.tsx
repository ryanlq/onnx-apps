import React from "react";
import { useT } from "../../i18n";
import type { ScoredParagraph } from "./types";

interface ParagraphListProps {
  paragraphs: ScoredParagraph[];
  visibleParagraphs: Set<number>;
  expandedPlaceholders: Set<number>;
  setExpandedPlaceholders: (next: Set<number>) => void;
}

/** 段落列表：可见段落直出，连续被折叠的段落合并成一个可展开的占位符 */
const ParagraphList: React.FC<ParagraphListProps> = ({
  paragraphs,
  visibleParagraphs,
  expandedPlaceholders,
  setExpandedPlaceholders,
}) => {
  const t = useT();
  // 连续被折叠的段落计数
  const countConsecutiveFolded = (index: number) => {
    let count = 0;
    for (let i = index; i < paragraphs.length; i++) {
      if (!visibleParagraphs.has(paragraphs[i].id)) {
        count++;
      } else {
        break;
      }
    }
    return count;
  };

  return (
    <div className="paragraphs-container">
      {paragraphs.map((para, index) => {
        const isVisible = visibleParagraphs.has(para.id);

        // 如果是第一个被折叠的段落，显示占位符
        if (
          !isVisible &&
          (index === 0 || visibleParagraphs.has(paragraphs[index - 1].id))
        ) {
          const foldedCount = countConsecutiveFolded(index);
          const isExpanded = expandedPlaceholders.has(para.id);

          return (
            <div
              key={`placeholder-${para.id}`}
              className={`folded-placeholder ${isExpanded ? "expanded" : ""}`}
              onClick={() => {
                if (isExpanded) {
                  // 恢复折叠
                  setExpandedPlaceholders(
                    new Set([...expandedPlaceholders].filter((id) => id !== para.id)),
                  );
                } else {
                  // 展开这些段落（在占位符中显示原文）
                  setExpandedPlaceholders(
                    new Set([...expandedPlaceholders, para.id]),
                  );
                }
              }}
            >
              {isExpanded ? (
                <div className="placeholder-content">
                  <div className="placeholder-header">
                    <span className="placeholder-icon">🔽</span>
                    <span className="placeholder-text">{t("点击折叠")}</span>
                  </div>
                  <div className="placeholder-texts">
                    {paragraphs.slice(index, index + foldedCount).map((p) => (
                      <p key={p.id} className="placeholder-paragraph">
                        {p.text}
                      </p>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <span className="placeholder-icon">•••</span>
                  <span className="placeholder-text">
                    {t("已折叠 {n} 段", { n: foldedCount })}
                  </span>
                </>
              )}
            </div>
          );
        }

        // 如果是被折叠的段落，跳过（不渲染）
        if (!isVisible) {
          return null;
        }

        // 显示可见段落
        return (
          <p key={para.id} className="paragraph visible">
            {para.text}
          </p>
        );
      })}
    </div>
  );
};

export default ParagraphList;
