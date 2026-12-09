import React from 'react';
import './ToolHeader.css';
import { useT } from '../../i18n';
import LangSwitcher from '../../i18n/LangSwitcher';

interface ToolHeaderProps {
  title: string;
  icon?: string;
  iconSvg?: string;
  actions?: React.ReactNode;
  className?: string; // 自定义 CSS 类名
  style?: React.CSSProperties; // 自定义内联样式
}

const ToolHeader: React.FC<ToolHeaderProps> = ({
  title,
  icon,
  iconSvg,
  actions,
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
