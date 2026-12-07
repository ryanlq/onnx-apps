import { useEffect } from "react";
import { toast } from "react-toastify";
import { splitIntoParagraphs } from "../../utils/textProcessing";
import {
  loadBookData as loadBookDataFromIndexedDB,
  deleteBookData as deleteBookDataFromIndexedDB,
  loadBatchProgress as loadBatchProgressFromIndexedDB,
  deleteBatchProgress as deleteBatchProgressFromIndexedDB,
} from "../../utils/indexedDBStorage";
import type { WaterRemovalState } from "./state";
import type { ReaderChapter, WaterRemovalLevelKey } from "./types";

/**
 * IndexedDB 存取：
 * - 挂载时检查未完成的批量处理进度（effect 顺序：autoProcess 之后）
 * - 模型就绪后自动恢复上次打开的书籍
 * - handleClearBook：清空所有书籍数据回到初始上传状态
 * 逻辑与原实现逐字一致。
 */
export function useBookStorage(s: WaterRemovalState) {
  const {
    chapters,
    chaptersRef,
    setChapters,
    isInitialized,
    setRawText,
    setCurrentChapter,
    setReadMode,
    setWaterRemovalLevel,
    setKeepThreshold,
    setFoldThreshold,
    setProtectDialogue,
    setFileName,
    setParagraphs,
    setVisibleParagraphs,
    setRemovalStats,
    autoProcessTriggeredRef,
    batchProcessing,
  } = s;

  // ✅ 检查是否有未完成的批量处理进度
  useEffect(() => {
    const checkBatchProgress = async () => {
      const savedProgress = await loadBatchProgressFromIndexedDB();
      if (
        savedProgress &&
        savedProgress.processedCount > 0 &&
        savedProgress.processedCount < savedProgress.totalChapters
      ) {
        // 显示恢复进度的提示
        const restoreToast = toast.info(
          `📦 发现有未完成的批量处理进度：${savedProgress.processedCount}/${savedProgress.totalChapters} 章已处理\n点击按钮恢复`,
          {
            autoClose: false,
            closeButton: true,
            closeOnClick: false,
            draggable: false,
            onClick: () => {
              // 恢复进度
              setChapters(savedProgress.chapters as ReaderChapter[]);
              chaptersRef.current = savedProgress.chapters as ReaderChapter[];
              toast.dismiss(restoreToast);
              toast.success(`✅ 已恢复 ${savedProgress.processedCount} 章的处理进度`);
            },
          },
        );

        // 30秒后自动关闭提示
        setTimeout(() => {
          toast.dismiss(restoreToast);
        }, 30000);
      }
    };

    checkBatchProgress();
    // 只在组件挂载时检查一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ 自动恢复上次打开的书籍数据
  useEffect(() => {
    // 只在模型初始化后才恢复书籍，避免状态冲突
    if (!isInitialized) return;

    const restoreBook = async () => {
      const savedBook = await loadBookDataFromIndexedDB();
      if (savedBook && chapters.length === 0) {
        // 只有当前没有加载书籍时才自动恢复
        console.log("[自动恢复] 正在恢复书籍：" + savedBook.bookTitle);

        // 恢复书籍数据
        setRawText(savedBook.rawText);
        setChapters(savedBook.chapters as ReaderChapter[]);
        setCurrentChapter(savedBook.currentChapter);
        setReadMode(savedBook.readMode);
        setWaterRemovalLevel(savedBook.waterRemovalLevel as WaterRemovalLevelKey);
        setKeepThreshold(savedBook.keepThreshold);
        setFoldThreshold(savedBook.foldThreshold);
        setProtectDialogue(savedBook.protectDialogue);
        setFileName(savedBook.fileName); // ✅ 恢复文件名

        // 更新 ref
        chaptersRef.current = savedBook.chapters as ReaderChapter[];

        // 恢复当前章节的显示
        if (
          savedBook.chapters.length > 0 &&
          savedBook.chapters[savedBook.currentChapter]
        ) {
          const currentChapterData = savedBook.chapters[savedBook.currentChapter];
          if (currentChapterData.paragraphs && currentChapterData.paragraphs.length > 0) {
            setParagraphs(currentChapterData.paragraphs);
            const visibleSet = new Set<number>(
              currentChapterData.paragraphs
                .filter((p: { visible?: boolean }) => p.visible)
                .map((p: { id: number }) => p.id as number),
            );
            setVisibleParagraphs(visibleSet);
          } else {
            // 如果当前章节没有处理过，初始化显示
            const paragraphs = splitIntoParagraphs(currentChapterData.content);
            const paragraphsWithVisible = paragraphs.map((p) => ({
              ...p,
              visible: true,
            }));
            setParagraphs(paragraphsWithVisible);
            setVisibleParagraphs(new Set<number>(paragraphs.map((p) => p.id)));
          }
        }

        // 显示成功提示
        const processedCount = savedBook.chapters.filter(
          (ch: { paragraphs?: unknown[] }) => ch.paragraphs && ch.paragraphs.length > 0,
        ).length;
        toast.success(
          `✅ 已自动恢复：${savedBook.bookTitle}\n` +
            `📚 共 ${savedBook.chapters.length} 章，已处理 ${processedCount} 章\n` +
            `📍 当前位置：第 ${savedBook.currentChapter + 1} 章`,
          { autoClose: 5000 },
        );
      }
    };

    restoreBook();
    // 依赖模型初始化状态和当前章节数
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, chapters.length]);

  // ✅ 清空书籍：清除所有书籍数据，回到初始上传状态
  const handleClearBook = async () => {
    // 确认对话框
    const confirmed = window.confirm(
      "开始新任务，会清空当前书籍书籍，请确保结果导出！\n\n这将：\n• 清除所有书籍数据\n• 清除所有处理进度\n• 清除 IndexedDB 缓存",
    );

    if (!confirmed) return;

    // 如果正在批量处理，不允许清空
    if (batchProcessing) {
      toast.warn("批量处理中，无法清空书籍");
      return;
    }

    try {
      // 清除 IndexedDB 中的所有数据
      await deleteBookDataFromIndexedDB();
      await deleteBatchProgressFromIndexedDB();
      console.log("[清空书籍] 已清除 IndexedDB 数据");

      // 清空所有状态
      setRawText("");
      setChapters([]);
      chaptersRef.current = [];
      setCurrentChapter(0);
      setFileName("");
      setParagraphs([]);
      setVisibleParagraphs(new Set());
      setRemovalStats(null);

      // 重置自动处理触发器
      autoProcessTriggeredRef.current = false;

      toast.success("✅ 已清空所有数据！\n可以上传新书籍了", { autoClose: 3000 });
    } catch (error) {
      console.error("[清空书籍] 失败:", error);
      toast.error("清空书籍失败，请重试");
    }
  };

  return { handleClearBook };
}
