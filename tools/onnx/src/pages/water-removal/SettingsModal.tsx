import React from "react";
import { useT } from "../../i18n";
import { toast } from "react-toastify";
import {
  WATER_REMOVAL_PRESETS,
  WaterRemovalLevel,
} from "../../adapters/waterRemoval";
import GuideSection from "./GuideSection";
import type { ReaderChapter, WaterRemovalLevelKey } from "./types";

interface SettingsModalProps {
  guideExpanded: boolean;
  onToggleGuide: () => void;
  waterRemovalLevel: WaterRemovalLevelKey;
  onChangeLevel: (level: WaterRemovalLevelKey) => void;
  onChangeKeepThreshold: (v: number) => void;
  onChangeFoldThreshold: (v: number) => void;
  currentChapter: number;
  chapters: ReaderChapter[];
  onReprocess: (keepThreshold: number, foldThreshold: number) => Promise<void>;
  autoWaterRemoval: boolean;
  onChangeAutoWaterRemoval: (v: boolean) => void;
  protectDialogue: boolean;
  onChangeProtectDialogue: (v: boolean) => void;
  keepThreshold: number;
  foldThreshold: number;
  onClearBook: () => void;
  batchProcessing: boolean;
  onClose: () => void;
}

/** 高级设置弹窗：引导 + 去水档位 + 开关 + 阈值 + 新任务 */
const SettingsModal: React.FC<SettingsModalProps> = ({
  guideExpanded,
  onToggleGuide,
  waterRemovalLevel,
  onChangeLevel,
  onChangeKeepThreshold,
  onChangeFoldThreshold,
  currentChapter,
  chapters,
  onReprocess,
  autoWaterRemoval,
  onChangeAutoWaterRemoval,
  protectDialogue,
  onChangeProtectDialogue,
  keepThreshold,
  foldThreshold,
  onClearBook,
  batchProcessing,
  onClose,
}) => {
  const t = useT();
  // 档位切换：更新状态 + 提示 +（若当前章节已处理）用新阈值重算
  const applyLevel = async (level: WaterRemovalLevelKey, message: string) => {
    // ✅ 修复：使用正确的key访问preset（bracket notation）
    const preset = WATER_REMOVAL_PRESETS[WaterRemovalLevel[level]];
    onChangeLevel(level);
    onChangeKeepThreshold(preset.keepThreshold);
    onChangeFoldThreshold(preset.foldThreshold);
    toast.info(message);

    // ✅ 关键修复：传递新阈值参数给重新处理函数
    if (
      currentChapter !== null &&
      chapters[currentChapter]?.paragraphs?.length > 0
    ) {
      await onReprocess(preset.keepThreshold, preset.foldThreshold);
    }
  };

  return (
    <div className="settings-modal-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-modal-header">
          <h3>{t("⚙️ 高级设置")}</h3>
          <button className="settings-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="settings-modal-body">
          {/* 新手引导 */}
          <GuideSection expanded={guideExpanded} onToggle={onToggleGuide} />

          {/* 去水强度档位选择 */}
          <div className="setting-item setting-item-full">
            <label className="setting-label">
              <span>{t("去水强度档位")}</span>
            </label>
            <div className="level-selector">
              <button
                className={`level-btn ${waterRemovalLevel === "LIGHT" ? "active" : ""}`}
                onClick={() => applyLevel("LIGHT", t("已切换为轻度去水"))}
              >
                {t("🍃 轻度")}
                <span className="level-desc">{t("保守模式")}</span>
              </button>
              <button
                className={`level-btn ${waterRemovalLevel === "MEDIUM" ? "active" : ""}`}
                onClick={() => applyLevel("MEDIUM", t("已切换为中度去水"))}
              >
                {t("⚖️ 中度")}
                <span className="level-desc">{t("平衡模式")}</span>
              </button>
              <button
                className={`level-btn ${waterRemovalLevel === "HEAVY" ? "active" : ""}`}
                onClick={() => applyLevel("HEAVY", t("已切换为重度去水"))}
              >
                {t("🔥 重度")}
                <span className="level-desc">{t("激进模式")}</span>
              </button>
              <button
                className={`level-btn ${waterRemovalLevel === "EXTREME" ? "active" : ""}`}
                onClick={() => applyLevel("EXTREME", t("已切换为极限去水"))}
              >
                {t("💥 极限")}
                <span className="level-desc">{t("最大压缩")}</span>
              </button>
            </div>
          </div>

          <div className="setting-item">
            <label className="setting-label">
              <input
                type="checkbox"
                checked={autoWaterRemoval}
                onChange={(e) => onChangeAutoWaterRemoval(e.target.checked)}
              />
              <span>{t("自动去水（切换章节时自动处理）")}</span>
            </label>
          </div>
          <div className="setting-item">
            <label className="setting-label">
              <input
                type="checkbox"
                checked={protectDialogue}
                onChange={(e) => onChangeProtectDialogue(e.target.checked)}
              />
              <span>{t("保护对话段落（保留对话内容）")}</span>
            </label>
          </div>
          <div className="setting-item">
            <label>
              {t("保留阈值: {n}", { n: keepThreshold.toFixed(1) })}
              <input
                type="range"
                min="0.1"
                max="0.9"
                step="0.1"
                value={keepThreshold}
                onChange={(e) => onChangeKeepThreshold(parseFloat(e.target.value))}
              />
            </label>
          </div>
          <div className="setting-item">
            <label>
              {t("折叠阈值: {n}", { n: foldThreshold.toFixed(1) })}
              <input
                type="range"
                min="0.1"
                max="0.7"
                step="0.1"
                value={foldThreshold}
                onChange={(e) => onChangeFoldThreshold(parseFloat(e.target.value))}
              />
            </label>
          </div>

          {/* ✅ 清空书籍按钮 */}
          <div className="setting-item setting-item-full">
            <button
              className="setting-btn setting-btn-warning"
              onClick={onClearBook}
              disabled={chapters.length === 0 || batchProcessing}
              style={{ width: "100%", padding: "12px" }}
            >
              {t("🗑️ 新任务")}
            </button>
            <p className="setting-hint">
              {t("清除所有书籍数据和缓存，回到初始上传状态")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
