import React from 'react';
import './ToolHeader.css';
import { useT } from '../../i18n';
import LangSwitcher from '../../i18n/LangSwitcher';

interface ToolHeaderProps {
  title: string;
  icon?: string;
  iconSvg?: string;
  actions?: React.ReactNode;
  onBack?: () => void;
  className?: string; // 自定义 CSS 类名
  style?: React.CSSProperties; // 自定义内联样式
}

const ToolHeader: React.FC<ToolHeaderProps> = ({
  title,
  icon,
  iconSvg,
  actions,
  onBack,
  className = "",
  style = {}
}) => {
  const t = useT();
  return (
    <div
      className={`app-header ${className}`.trim()}
      style={style}
    >
      <div className="app-header-left">
        {onBack && (
          <button className="app-header-back-btn" onClick={onBack} aria-label={t("返回首页")}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
              <polyline points="9 22 9 12 15 12 15 22"></polyline>
            </svg>
          </button>
        )}
        {iconSvg ? (
          <svg className="app-header-icon" aria-hidden="true"><use href={`/assets/icons.svg#${iconSvg}`}/></svg>
        ) : icon ? (
          <span className="app-header-icon" aria-hidden="true">{icon}</span>
        ) : null}
        <div className="app-header-text">
          <nav className="app-header-crumbs">
            <a href="/">{t("首页")}</a> / <a href="/onnx/">{t("AI 工具")}</a> / {t(title)}
          </nav>
          <h3 className="app-header-title">{t(title)}</h3>
        </div>
      </div>
      <div className="app-header-actions">
        {actions}
        <LangSwitcher />
      </div>
    </div>
  );
};

export default ToolHeader;
