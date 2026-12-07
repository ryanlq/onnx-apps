import React from "react";
import { useT } from "../../i18n";
import { useFileDrop } from "../../hooks/useFileDrop";

interface RealesrganUploadProps {
  onFile: (file: File) => void;
}

/** 上传区：提示 + 拖拽/点击上传 + 使用提示（与 RealESRGAN 原 DOM 一致） */
const RealesrganUpload: React.FC<RealesrganUploadProps> = ({ onFile }) => {
  const t = useT();
  const {
    inputRef,
    areaRef,
    openPicker,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(onFile);

  return (
    <div className="rmbg-upload-section">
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
        🔍 <strong>{t("本地运行，支持任意尺寸图片")}</strong>
      </div>
      <div
        className="rmbg-upload-area"
        ref={areaRef}
        onClick={openPicker}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="rmbg-upload-icon">📸</div>
        <div className="rmbg-upload-text">{t("点击上传图片")}</div>
        <div className="rmbg-upload-subtext">
          {t("支持 4x 超分辨率增强 • 自动切片处理大图")}
        </div>
        <input
          ref={inputRef}
          type="file"
          onChange={handleFileInputChange}
          accept="image/*"
          style={{ display: "none" }}
        />
      </div>
      <div
        style={{
          marginTop: "20px",
          padding: "15px",
          background: "rgba(59, 130, 246, 0.1)",
          borderRadius: "8px",
          fontSize: "14px",
          color: "#9ca3af",
        }}
      >
        <h3 style={{ margin: "0 0 10px 0", color: "#60a5fa" }}>
          {t("💡 使用提示")}
        </h3>
        <ul style={{ margin: 0, paddingLeft: "20px" }}>
          <li>{t("✅ 支持任意尺寸的图片（自动切片处理）")}</li>
          <li>{t("✅ 大图片会分块处理，显示实时进度")}</li>
          <li>{t("✅ 处理过程中可随时取消")}</li>
          <li>{t("模型大小：5.05 MB（FP16）")}</li>
          <li>{t("首次加载需要下载模型，请耐心等待")}</li>
        </ul>
      </div>
    </div>
  );
};

export default RealesrganUpload;
