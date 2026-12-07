import { toast } from "react-toastify";
import {
  saveBatchProgress as saveBatchProgressToIndexedDB,
  saveBookData as saveBookDataToIndexedDB,
  deleteBatchProgress as deleteBatchProgressFromIndexedDB,
} from "../../utils/indexedDBStorage";
import type { WaterRemovalState } from "./state";

/**
 * 批量处理所有章节（分批保存 + 暂停 / 取消）。
 * 逻辑与原 handleBatchProcess 逐字一致。
 */
export function useBatchProcessing(
  s: WaterRemovalState,
  processChapter: (
    chapterIndex: number,
    skipOverlay?: boolean,
  ) => Promise<{
    success: boolean;
    paragraphCount: number;
    updatedChapter?: import("./types").ReaderChapter;
  }>,
) {
  const {
    chapters,
    chaptersRef,
    currentChapter,
    setCurrentChapter,
    isInitialized,
    batchProcessing,
    setBatchProcessing,
    setBatchPaused,
    setBatchProgress,
    setChapters,
    batchCancelledRef,
    batchPausedRef,
    rawText,
    fileName,
    readMode,
    waterRemovalLevel,
    keepThreshold,
    foldThreshold,
    protectDialogue,
  } = s;

  // 批量处理所有章节
  const handleBatchProcess = async () => {
    if (chapters.length === 0) {
      toast.warn("请先上传书籍文件");
      return;
    }

    if (!isInitialized) {
      toast.warn("模型正在加载中，请稍候...");
      return;
    }

    if (batchProcessing) {
      return;
    }

    // 初始化取消标志
    batchCancelledRef.current = false;
    batchPausedRef.current = false;

    setBatchProcessing(true);
    setBatchPaused(false);
    setBatchProgress({
      total: chapters.length,
      processed: 0,
      currentChapter: "",
    });

    let successCount = 0;
    let failCount = 0;

    // 保存原始章节索引，避免批量处理时 UI 跳动
    const originalChapter = currentChapter;

    // ✅ 修复: 创建本地副本用于累积更新，避免异步状态更新导致的数据丢失
    const batchChapters = [...chaptersRef.current];

    // ✅ 分批处理配置：每批处理的章节数
    const BATCH_SIZE = 10; // 每批处理 10 章，可根据实际情况调整

    for (let i = 0; i < chapters.length; i++) {
      // ✅ 修复1: 检查是否取消
      if (batchCancelledRef.current) {
        toast.info("⚠️ 批量处理已取消");
        break;
      }

      // ✅ 修复2: 使用 ref 检查暂停，避免 stale closure
      while (batchPausedRef.current && !batchCancelledRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      // 再次检查取消（可能暂停期间被取消）
      if (batchCancelledRef.current) {
        toast.info("⚠️ 批量处理已取消");
        break;
      }

      // 检查是否已处理（使用本地副本 batchChapters）
      if (!batchChapters[i].paragraphs || batchChapters[i].paragraphs.length === 0) {
        setBatchProgress({
          total: chapters.length,
          processed: i,
          currentChapter: batchChapters[i].title,
        });

        console.log("[批量处理] 开始处理第 " + (i + 1) + " 章: " + batchChapters[i].title);

        // ✅ 修复: 使用返回的对象，包含 success, paragraphCount 和 updatedChapter
        const result = await processChapter(i, true);
        console.log("[批量处理] 第 " + (i + 1) + " 章处理" + (result.success ? "成功" : "失败"));

        if (result.success) {
          successCount++;
          console.log("[批量处理] 第 " + (i + 1) + " 章段落数据: " + result.paragraphCount + " 个");
          // ✅ 修复: 使用返回的 updatedChapter 更新本地副本
          if (result.updatedChapter) {
            batchChapters[i] = result.updatedChapter;
          }
        } else {
          failCount++;
          console.log("[批量处理] 第 " + (i + 1) + " 章处理失败");
        }
      } else {
        successCount++;
      }

      setBatchProgress({
        total: chapters.length,
        processed: i + 1,
        currentChapter: batchChapters[i].title,
      });

      // ✅ 分批保存：每处理 BATCH_SIZE 章保存一次进度
      if ((i + 1) % BATCH_SIZE === 0 || i === chapters.length - 1) {
        // 更新状态和 ref
        setChapters([...batchChapters]);
        chaptersRef.current = [...batchChapters];

        // 保存到 IndexedDB
        await saveBatchProgressToIndexedDB(batchChapters);
        console.log("[分批保存] 已保存 " + (i + 1) + "/" + chapters.length + " 章的处理进度");

        // ✅ 同时保存书籍数据（包括处理结果）
        await saveBookDataToIndexedDB({
          id: "current",
          rawText,
          chapters: [...batchChapters],
          currentChapter,
          timestamp: Date.now(),
          bookTitle: fileName || rawText.split("\n")[0].substring(0, 50),
          fileName,
          readMode,
          waterRemovalLevel,
          keepThreshold,
          foldThreshold,
          protectDialogue,
        });
      }
    }

    // ✅ 批量处理完成，一次性更新所有章节状态
    setChapters(batchChapters);
    chaptersRef.current = batchChapters;

    // 恢复原始章节
    setCurrentChapter(originalChapter);

    setBatchProcessing(false);
    setBatchPaused(false);
    setBatchProgress({
      total: 0,
      processed: 0,
      currentChapter: "",
    });

    // 批量处理结束，记录统计
    console.log("[批量处理结束] 共处理 " + successCount + " 章，失败 " + failCount + " 章");
    console.log("[批量处理结束] 各章节数据:");
    for (let j = 0; j < batchChapters.length; j++) {
      const ch = batchChapters[j];
      console.log(
        "  " + (j + 1) + ". " + ch.title + ", 段落数: " + (ch.paragraphs ? ch.paragraphs.length : 0) + " 个",
      );
    }

    // ✅ 批量处理完成，清除 IndexedDB 中的进度
    if (!batchCancelledRef.current && failCount === 0) {
      await deleteBatchProgressFromIndexedDB();
      console.log("[批量处理完成] 已清除保存的进度");
      toast.success(`✅ 批量处理完成！共处理 ${successCount} 章`);
    } else if (!batchCancelledRef.current) {
      // 有失败的章节，保存当前进度
      await saveBatchProgressToIndexedDB(batchChapters);
      toast.warn(
        `⚠️ 批量处理完成！成功 ${successCount} 章，失败 ${failCount} 章\n进度已保存，可继续处理失败的章节`,
      );
    } else {
      // 被取消，保存当前进度
      await saveBatchProgressToIndexedDB(batchChapters);
      toast.info(`⏸️ 批量处理已取消，已处理 ${successCount} 章的进度已保存`);
    }
  };

  return { handleBatchProcess };
}
