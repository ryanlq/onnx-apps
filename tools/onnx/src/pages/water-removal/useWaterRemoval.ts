import { useEffect } from "react";
import { useWaterRemovalState } from "./state";
import { useModelInit } from "./useModelInit";
import { useChapterProcessing } from "./useChapterProcessing";
import { useBatchProcessing } from "./useBatchProcessing";
import { useBookStorage } from "./useBookStorage";
import { useFileUpload } from "./useFileUpload";
import { exportWaterRemovedText } from "./exportText";

/**
 * 去水阅读的组合 hook：按原实现的 hook / effect 顺序装配各子 hook。
 *
 * effect 顺序（与原 WaterRemovalReader 完全一致）：
 *   1. chaptersRef 同步
 *   2. 模型初始化（useModelInit）
 *   3. 模型就绪后自动处理第一章（useChapterProcessing）
 *   4. 检查未完成的批量进度（useBookStorage）
 *   5. 自动恢复上次书籍（useBookStorage）
 *   6. ESC 关闭设置弹窗
 */
export function useWaterRemoval() {
  const state = useWaterRemovalState();
  const { chapters, chaptersRef, settingsOpen, setSettingsOpen } = state;

  // ✅ 同步 chaptersRef 与 chapters 状态
  useEffect(() => {
    chaptersRef.current = chapters;
  }, [chapters, chaptersRef]);

  useModelInit(state);

  const { processChapter, reprocessCurrentChapter, handleChapterChange } =
    useChapterProcessing(state);

  const { handleBatchProcess } = useBatchProcessing(state, processChapter);

  const { handleClearBook } = useBookStorage(state);

  // ESC 键关闭设置弹窗
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && settingsOpen) {
        setSettingsOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [settingsOpen, setSettingsOpen]);

  const { handleFileUpload } = useFileUpload(state, processChapter);

  // 导出去水结果
  const handleExport = () => {
    exportWaterRemovedText(state.chapters, state.fileName, state.readMode);
  };

  return {
    ...state,
    processChapter,
    reprocessCurrentChapter,
    handleChapterChange,
    handleBatchProcess,
    handleClearBook,
    handleFileUpload,
    handleExport,
  };
}

export type WaterRemovalViewModel = ReturnType<typeof useWaterRemoval>;
