import React, { useState, useRef, useEffect } from "react";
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
      <div
        className={`background-picker-trigger ${
          showBackgroundPicker ? "active" : ""
        }`}
        onClick={() => setShowBackgroundPicker(!showBackgroundPicker)}
      >
        <div className="background-picker-icon">🎨</div>
        <span className="background-picker-text">背景</span>
      </div>

      {showBackgroundPicker && (
        <div className="background-picker-panel">
          {Object.entries(backgroundStyles).map(([key, config]) => (
            <div
              key={key}
              className={`background-picker-item ${
                backgroundType === key ? "selected" : ""
              }`}
              onClick={() => {
                onChange(key);
                setShowBackgroundPicker(false);
              }}
            >
              <div className="background-picker-color" style={config.style}></div>
              <span>{config.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default BackgroundPicker;
