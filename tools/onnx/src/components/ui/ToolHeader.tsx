import React from "react";
import "./ToolHeader.css";
import { useT } from "../../i18n";
import LangSwitcher from "../../i18n/LangSwitcher";

interface ToolHeaderProps {
  title: string;
  icon?: string;
  iconSvg?: string;
  actions?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const ToolHeader: React.FC<ToolHeaderProps> = ({
  title,
  actions,
  className = "",
  style = {},
}) => {
  const t = useT();
  return (
    <div className={`app-header ${className}`.trim()} style={style}>
      <nav className="app-header-crumbs">
        <img className="app-header-cat" src="/assets/cat-logo.webp" alt="" aria-hidden="true" />
        <a href="/">{t("首页")}</a>
        <span className="crumb-sep">/</span>
        <a href="/onnx/">{t("AI 工具")}</a>
        <span className="crumb-sep">/</span>
        <span className="crumb-title">{t(title)}</span>
      </nav>
      <div className="app-header-actions">
        {actions}
        <LangSwitcher />
      </div>
    </div>
  );
};

export default ToolHeader;