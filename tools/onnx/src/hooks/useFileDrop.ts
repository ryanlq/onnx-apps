import { useRef, useCallback } from "react";
import type { RefObject } from "react";

export interface FileDropHandlers {
  inputRef: RefObject<HTMLInputElement | null>;
  areaRef: RefObject<HTMLDivElement | null>;
  openPicker: () => void;
  handleFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDragLeave: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
}

export interface UseFileDropOptions {
  /** 是否在拖放时切换 area 的 drag-over class（Whisper 页不使用，默认 true） */
  toggleDragOver?: boolean;
}

/**
 * 统一的"拖放 + 文件选择"逻辑。
 * 默认行为与 RMBG / MIGAN / RealESRGAN 一致（toggle drag-over class）；
 * Whisper 传 toggleDragOver: false 即可复用。
 */
export function useFileDrop(
  onFile: (file: File) => void,
  options?: UseFileDropOptions,
): FileDropHandlers {
  const { toggleDragOver = true } = options ?? {};

  const inputRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  const openPicker = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        onFile(file);
        // 清空 input 值，保证重复选择同一文件也能触发 onChange
        e.target.value = "";
      }
    },
    [onFile],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (toggleDragOver) areaRef.current?.classList.add("drag-over");
    },
    [toggleDragOver],
  );

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (toggleDragOver) areaRef.current?.classList.remove("drag-over");
    },
    [toggleDragOver],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (toggleDragOver) areaRef.current?.classList.remove("drag-over");
      const file = e.dataTransfer.files[0];
      if (file) onFile(file);
    },
    [onFile, toggleDragOver],
  );

  return {
    inputRef,
    areaRef,
    openPicker,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}
