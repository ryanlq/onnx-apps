import React from "react";
import { useT } from "../../i18n";
import { useFileDrop } from "../../hooks/useFileDrop";
import {
  SUPPORTED_LANGUAGES,
  AVAILABLE_MODELS,
  type WhisperOptions,
} from "../../adapters/whisper-adapter";

interface WhisperUploadProps {
  onFile: (file: File) => void;
  language: string;
  setLanguage: (v: string) => void;
  model: WhisperOptions["model"];
  setModel: (v: WhisperOptions["model"]) => void;
  task: WhisperOptions["task"];
  setTask: (v: WhisperOptions["task"]) => void;
}

/** 上传区：提示 + 拖拽/点击上传（不切 drag-over class）+ 语言/模型/任务设置 + 模型对比表 */
const WhisperUpload: React.FC<WhisperUploadProps> = ({
  onFile,
  language,
  setLanguage,
  model,
  setModel,
  task,
  setTask,
}) => {
  const t = useT();
  const {
    inputRef,
    openPicker,
    handleFileInputChange,
    handleDragOver,
    handleDrop,
  } = useFileDrop(onFile, { toggleDragOver: false });

  return (
    <div className="whisper-upload-section">
      <div
        className="upload-notice"
        style={{
          padding: "2px",
          borderRadius: "5px",
          marginBottom: "5px",
          textAlign: "center",
          fontSize: "12px",
        }}
      >
        ✨ <strong>{t("本地运行，不会上传您的音频文件")}</strong>
      </div>
      <div
        className="whisper-upload-area"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={openPicker}
      >
        <div className="whisper-upload-icon">🎤</div>
        <div className="whisper-upload-text">{t("点击上传音频文件")}</div>
        <div className="whisper-upload-subtext">
          {t("支持 WAV, MP3, M4A, OGG 等格式")}
          <br />
          {t("或拖拽音频文件到这里")}
        </div>
        <input
          ref={inputRef}
          type="file"
          onChange={handleFileInputChange}
          accept="audio/*"
          style={{ display: "none" }}
        />
      </div>

      {/* 设置区域 */}
      <div className="whisper-settings">
        <div className="whisper-setting-group">
          <label>{t("语言")}</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {Object.entries(SUPPORTED_LANGUAGES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="whisper-setting-group">
          <label>{t("模型")}</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value as typeof model)}
          >
            {Object.entries(AVAILABLE_MODELS).map(([key, info]) => (
              <option key={key} value={key}>
                {info.name} - {info.size} - {info.description}
              </option>
            ))}
          </select>
        </div>

        <div className="whisper-setting-group">
          <label>{t("任务")}</label>
          <select
            value={task}
            onChange={(e) => setTask(e.target.value as typeof task)}
          >
            <option value="transcribe">{t("转录（保持原语言）")}</option>
            <option value="translate">{t("翻译（翻译成英文）")}</option>
          </select>
        </div>
      </div>

      {/* 模型信息卡片 */}
      <div className="whisper-model-info">
        <h3>{t("模型对比")}</h3>
        <div className="whisper-model-table">
          <div className="whisper-model-table-header">
            <span>{t("模型")}</span>
            <span>{t("大小")}</span>
            <span>{t("速度")}</span>
            <span>{t("准确度")}</span>
          </div>
          {Object.entries(AVAILABLE_MODELS).map(([key, info]) => (
            <div
              key={key}
              className={`whisper-model-table-row ${model === key ? "active" : ""}`}
              onClick={() => setModel(key as typeof model)}
            >
              <span>{info.name}</span>
              <span>{info.size}</span>
              <span>{info.speed}</span>
              <span>{info.accuracy}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default WhisperUpload;
