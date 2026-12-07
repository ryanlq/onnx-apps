import type { ReactNode } from "react";
import { useFileDrop } from "../../hooks/useFileDrop";

export interface DropzoneProps {
  /** 选中/拖入文件后的回调（文件类型校验由调用方负责） */
  onFile: (file: File) => void;
  accept?: string;
  /** 上传区上方的提示条（如"本地运行，不会上传"） */
  notice?: ReactNode;
  className?: string;
  children?: ReactNode;
}

/**
 * 统一的上传区：点击打开文件选择器 + 拖放接收。
 * DOM 结构与原 RMBG 上传区一致（notice → area → input）。
 */
export function Dropzone({
  onFile,
  accept,
  notice,
  className,
  children,
}: DropzoneProps) {
  const { inputRef, areaRef, openPicker, handleFileInputChange, handleDragOver, handleDragLeave, handleDrop } =
    useFileDrop(onFile);

  return (
    <div className={`ui-dropzone ${className ?? ""}`.trim()}>
      {notice}
      <div
        className="ui-dropzone-area"
        ref={areaRef}
        onClick={openPicker}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {children}
        <input
          ref={inputRef}
          type="file"
          onChange={handleFileInputChange}
          accept={accept}
          style={{ display: "none" }}
        />
      </div>
    </div>
  );
}
