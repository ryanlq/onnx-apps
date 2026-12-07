import React, { useState, useRef, useEffect } from "react";
import { useT } from "../../i18n";
import { backgroundStyles } from "./backgroundStyles";

interface BackgroundPickerProps {
  backgroundType: string;
  onChange: (type: string) => void;
}

/** 背景选择器：触发按钮 + 面板 + 点击外部关闭（自包含） */
const BackgroundPicker: React.FC<BackgroundPickerProps> = ({
  backgroundType,
  onChange,
}) => {
  const t = useT();
  const [showBackgroundPicker, setShowBackgroundPicker] = useState(false);
  const backgroundPickerRef = useRef<HTMLDivElement>(null);

  // 点击背景选择器外部时关闭面板
  useEffect(() => {
    if (!showBackgroundPicker) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        backgroundPickerRef.current &&
        !backgroundPickerRef.current.contains(e.target as Node)
      ) {
        setShowBackgroundPicker(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showBackgroundPicker]);

  return (
    <div className="background-picker-container" ref={backgroundPickerRef}>
      <button
        className="background-picker-toggle"
        onClick={() => setShowBackgroundPicker(!showBackgroundPicker)}
        title={t("切换背景")}
      >
        🎨
      </button>
      {showBackgroundPicker && (
        <div className="background-picker-panel">
          <div className="background-picker-header">{t("背景样式")}</div>
          <div className="background-picker-options">
            {Object.entries(backgroundStyles).map(([key, config]) => (
              <button
                key={key}
                className={`background-option ${backgroundType === key ? "active" : ""}`}
                onClick={() => {
                  onChange(key);
                }}
                title={config.name}
              >
                <div className="background-preview" style={config.style} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default BackgroundPicker;
