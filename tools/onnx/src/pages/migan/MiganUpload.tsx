import React from "react";
import { useT } from "../../i18n";
import { Dropzone } from "../../components/ui/Dropzone";

interface MiganUploadProps {
  onFile: (file: File) => void;
}

/** 上传区：提示条通过 Dropzone 的 notice 传入（不额外包一层 .app-upload-section） */
const MiganUpload: React.FC<MiganUploadProps> = ({ onFile }) => {
  const t = useT();
  return (
  <Dropzone
    onFile={onFile}
    accept="image/*"
    notice={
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
        ✨ <strong>{t("本地运行，不会上传您的照片")}</strong>
      </div>
    }
  >
    <div className="ui-dropzone-icon">📸</div>
    <div className="ui-dropzone-text">{t("点击上传图片")}</div>
    <div className="ui-dropzone-subtext">
      {t("拖拽图片到这里，上传后涂抹需要修复的区域")}
    </div>
  </Dropzone>
);
};

export default MiganUpload;
