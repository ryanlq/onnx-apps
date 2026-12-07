import React from "react";

import { useT } from "../../i18n";
interface GuideSectionProps {
  expanded: boolean;
  onToggle: () => void;
}

/** 新手引导（设置弹窗内的折叠说明） */
const GuideSection: React.FC<GuideSectionProps> = ({ expanded, onToggle }) => {
  const t = useT();
  return (
  <div className="setting-item setting-item-full">
    <div className="guide-section">
      <div
        className={`guide-title ${expanded ? "expanded" : ""}`}
        onClick={onToggle}
      >
        <span className="guide-icon">💡</span>
        <span>{t('什么是"去水"阅读？')}</span>
        <span className="guide-toggle">{expanded ? "▼" : "▶"}</span>
      </div>
      {expanded && (
        <div className="guide-content">
          <p className="guide-description">
            {t('AI 自动识别并折叠小说中的"水"内容，如：')}
          </p>
          <ul className="guide-list">
            <li>{t("重复的描述和对话")}</li>
            <li>{t("过长的环境描写")}</li>
            <li>{t("不必要的细节铺垫")}</li>
            <li>{t("水字数较多的章节")}</li>
          </ul>
        </div>
      )}
    </div>
  </div>
);
};

export default GuideSection;
