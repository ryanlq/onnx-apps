import React from "react";
import { useT } from "../../i18n";
import type { RefObject } from "react";

interface UploadSectionProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

/** 初始上传区（仅在无书籍且无原文时显示） */
const UploadSection: React.FC<UploadSectionProps> = ({
  fileInputRef,
  onFileUpload,
}) => {
  const t = useT();
  return (
  <div className="upload-section">
    <div className="upload-notice">
      📖 <strong>{t("支持 txt 格式小说，自动识别章节，本地处理")}</strong>
    </div>
    <div className="upload-area" onClick={() => fileInputRef.current?.click()}>
      <div className="upload-icon">📄</div>
      <div className="upload-text">{t("点击上传 TXT 文件")}</div>
      <div className="upload-subtext">{t("自动识别章节并分割")}</div>
      <input
        ref={fileInputRef}
        type="file"
        onChange={onFileUpload}
        accept=".txt,.epub"
        style={{ display: "none" }}
      />
    </div>
  </div>
);
};

export default UploadSection;
