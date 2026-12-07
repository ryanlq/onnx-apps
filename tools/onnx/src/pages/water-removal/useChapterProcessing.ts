import { useEffect } from "react";
import { toast } from "react-toastify";
import {
  scoreParagraphs,
  applyWaterRemovalMode,
  type WaterRemovalConfig,
} from "../../adapters/waterRemoval";
import { splitIntoParagraphs } from "../../utils/textProcessing";
import { saveBookData as saveBookDataToIndexedDB } from "../../utils/indexedDBStorage";
import type { WaterRemovalState } from "./state";
import type { ReaderChapter } from "./types";

/**
 * 章节处理：单章去水（processChapter）、初始化显示（initializeChapterDisplay）、
 * 档位切换后重算（reprocessCurrentChapter）、切换章节（handleChapterChange），
 * 以及"模型就绪后自动处理第一章"的 effect。
 * 逻辑与原 WaterRemovalReader 逐字一致，只做位置搬移。
 */
export function useChapterProcessing(s: WaterRemovalState) {
  const {
    chapters,
    chaptersRef,
    currentChapter,
    setCurrentChapter,
    isInitialized,
    autoWaterRemoval,
    autoProcessTriggeredRef,
    keepThreshold,
    foldThreshold,
    protectDialogue,
    readMode,
    rawText,
    fileName,
    waterRemovalLevel,
    setChapters,
    setParagraphs,
    setVisibleParagraphs,
    setRemovalStats,
    setIsProcessing,
    setProgress,
    setSidebarOpen,
  } = s;

  // 处理单个章节，返回是否成功、段落数量和更新后的章节
  const processChapter = async (
    chapterIndex: number,
    skipOverlay: boolean = false,
  ): Promise<{
    success: boolean;
    paragraphCount: number;
    updatedChapter?: ReaderChapter;
  }> => {
    // ✅ 修复: 使用 ref 而不是状态，避免批量处理时的 stale closure
    const currentChapters = chaptersRef.current;
    if (currentChapters.length === 0) return { success: false, paragraphCount: 0 };

    const chapter = currentChapters[chapterIndex];
    if (!chapter) return { success: false, paragraphCount: 0 };

    // 检查模型是否准备好
    if (!isInitialized) {
      toast.warn("⏳ 模型正在加载中，请稍候...", {
        autoClose: 3000,
      });
      return { success: false, paragraphCount: 0 };
    }

    if (!skipOverlay) {
      setIsProcessing(true);
    }

    setProgress(0);

    // 保存处理前的字数统计
    const originalParagraphs = splitIntoParagraphs(chapter.content);
    const originalWordCount = originalParagraphs.reduce(
      (sum, p) => sum + p.text.length,
      0,
    );

    try {
      // 1. 分段
      const paras = splitIntoParagraphs(chapter.content);

      // 2. 生成 embeddings 并评分
      const config: WaterRemovalConfig = {
        keepThreshold,
        foldThreshold,
        windowSize: 5,
        minParagraphLength: 20,
        protectDialogue, // 添加对话保护选项
      };

      const scores = await scoreParagraphs(paras, config, (current, total) => {
        const prog = Math.round((current / total) * 100);
        setProgress(prog);
      });

      // 3. 应用当前模式
      const visibility = applyWaterRemovalMode(paras, scores, readMode);
      const visibleSet = new Set(
        visibility.filter((v) => v.visible).map((v) => v.id),
      );

      // 更新章节段落数据
      // ✅ 修复: 使用 currentChapters 而不是 chapters，确保批量处理时使用最新数据
      const updatedChapters = [...currentChapters];
      updatedChapters[chapterIndex] = {
        ...chapter,
        paragraphs: paras.map((para, idx) => ({
          ...para,
          score: scores.scores[idx],
          visible: visibleSet.has(para.id),
        })),
      };

      setChapters(updatedChapters);
      setParagraphs(updatedChapters[chapterIndex].paragraphs);
      setVisibleParagraphs(visibleSet);

      // 计算去水后的字数
      const keptWordCount = paras
        .filter((p) => visibleSet.has(p.id))
        .reduce((sum, p) => sum + p.text.length, 0);

      const removedWordCount = originalWordCount - keptWordCount;
      const removalRate = Math.round((removedWordCount / originalWordCount) * 100);

      // 更新统计信息
      setRemovalStats({
        originalParagraphs: paras.length,
        keptParagraphs: visibleSet.size,
        removedParagraphs: paras.length - visibleSet.size,
        originalWords: originalWordCount,
        keptWords: keptWordCount,
        removedWords: removedWordCount,
        removalRate,
      });

      return {
        success: true,
        paragraphCount: visibleSet.size,
        updatedChapter: updatedChapters[chapterIndex],
      };
    } catch (error) {
      toast.error(
        `处理失败: ${error instanceof Error ? error.message : "未知错误"}`,
      );
      console.error(error);
      return { success: false, paragraphCount: 0 };
    } finally {
      if (!skipOverlay) {
        setIsProcessing(false);
      }
      setProgress(0);
    }
  };

  // 初始化章节显示（不进行去水处理）
  const initializeChapterDisplay = async (chapterIndex: number) => {
    if (chapters.length === 0) return;

    const chapter = chapters[chapterIndex];
    if (!chapter) return;

    // 分割文本为段落
    const paragraphs = splitIntoParagraphs(chapter.content);

    // 标记所有段落为可见
    const paragraphsWithVisible = paragraphs.map((p) => ({
      ...p,
      visible: true,
    }));

    // 更新状态
    setParagraphs(paragraphsWithVisible);

    // 更新可见段落集合
    const visibleSet = new Set(paragraphs.map((p) => p.id));
    setVisibleParagraphs(visibleSet);
  };

  // 重新处理当前章节（用于档位切换后）
  const reprocessCurrentChapter = async (
    newKeepThreshold: number,
    newFoldThreshold: number,
  ) => {
    if (currentChapter === null) return;

    setIsProcessing(true);
    setProgress(0);
    setRemovalStats(null);

    try {
      const chapter = chapters[currentChapter];
      if (!chapter || !chapter.content) return;

      // 1. 分段
      const paras = splitIntoParagraphs(chapter.content);

      // 2. 使用传入的新阈值配置重新评分（而非依赖状态）
      const config: WaterRemovalConfig = {
        keepThreshold: newKeepThreshold,
        foldThreshold: newFoldThreshold,
        windowSize: 5,
        minParagraphLength: 20,
        protectDialogue,
      };

      const scores = await scoreParagraphs(paras, config, (current, total) => {
        const prog = Math.round((current / total) * 100);
        setProgress(prog);
      });

      // 3. 应用当前模式
      const visibility = applyWaterRemovalMode(paras, scores, readMode);
      const visibleSet = new Set(
        visibility.filter((v) => v.visible).map((v) => v.id),
      );

      // 更新章节段落数据
      const updatedChapters = [...chapters];
      updatedChapters[currentChapter] = {
        ...chapter,
        paragraphs: paras.map((para, idx) => ({
          ...para,
          score: scores.scores[idx],
          visible: visibleSet.has(para.id),
        })),
      };
      setChapters(updatedChapters);
      setParagraphs(updatedChapters[currentChapter].paragraphs);
      setVisibleParagraphs(visibleSet);

      // 计算去水后的字数
      const originalWordCount = paras.reduce((sum, p) => sum + p.text.length, 0);
      const keptWordCount = paras
        .filter((p) => visibleSet.has(p.id))
        .reduce((sum, p) => sum + p.text.length, 0);

      const removedWordCount = originalWordCount - keptWordCount;
      const removalRate = Math.round((removedWordCount / originalWordCount) * 100);

      // 更新统计信息
      setRemovalStats({
        originalParagraphs: paras.length,
        keptParagraphs: visibleSet.size,
        removedParagraphs: paras.length - visibleSet.size,
        originalWords: originalWordCount,
        keptWords: keptWordCount,
        removedWords: removedWordCount,
        removalRate,
      });

      toast.success(
        `✅ 档位应用完成！\n保留 ${visibleSet.size}/${paras.length} 段（${Math.round((visibleSet.size / paras.length) * 100)}%）\n字数：${keptWordCount}/${originalWordCount} 字（减少 ${removalRate}%）`,
        {
          autoClose: 5000,
        },
      );
    } catch (error) {
      toast.error(
        `重新处理失败: ${error instanceof Error ? error.message : "未知错误"}`,
      );
      console.error(error);
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  // 切换章节
  const handleChapterChange = async (index: number) => {
    setCurrentChapter(index);
    const chapter = chapters[index];

    // 重置统计信息
    setRemovalStats(null);

    // ✅ 修复3：检查章节是否已处理（必须有去水评分数据）
    if (!chapter) return;
    const hasProcessedData =
      chapter.paragraphs &&
      chapter.paragraphs.length > 0 &&
      chapter.paragraphs.some((p) => p.score !== undefined);

    if (hasProcessedData) {
      // 章节已处理，显示已有数据
      setParagraphs(chapter.paragraphs);
      const visibleSet = new Set(
        chapter.paragraphs.filter((p) => p.visible).map((p) => p.id),
      );
      setVisibleParagraphs(visibleSet);

      // 计算统计信息
      const totalWords = chapter.paragraphs.reduce(
        (sum: number, p) => sum + p.text.length,
        0,
      );
      const visibleParagraphsCount = visibleSet.size;
      const visibleWords = chapter.paragraphs
        .filter((p) => visibleSet.has(p.id))
        .reduce((sum: number, p) => sum + p.text.length, 0);

      setRemovalStats({
        originalParagraphs: chapter.paragraphs.length,
        keptParagraphs: visibleParagraphsCount,
        removedParagraphs: chapter.paragraphs.length - visibleParagraphsCount,
        originalWords: totalWords,
        keptWords: visibleWords,
        removedWords: totalWords - visibleWords,
        removalRate: Math.round(((totalWords - visibleWords) / totalWords) * 100),
      });
    } else {
      // 章节未处理，清空显示
      setParagraphs([]);
      setVisibleParagraphs(new Set());

      // ✅ 修复5: 首次显示时，如果自动去水开启且章节未处理，则自动去水
      if (autoWaterRemoval && isInitialized && !hasProcessedData) {
        await processChapter(index);
      } else {
        // 否则初始化章节显示（不进行去水）
        await initializeChapterDisplay(index);
      }
    }

    setSidebarOpen(false); // 关闭侧边栏

    // ✅ 切换章节时保存阅读位置
    await saveBookDataToIndexedDB({
      id: "current",
      rawText,
      chapters,
      currentChapter: index,
      timestamp: Date.now(),
      bookTitle: fileName || rawText.split("\n")[0].substring(0, 50),
      fileName,
      readMode,
      waterRemovalLevel,
      keepThreshold,
      foldThreshold,
      protectDialogue,
    });
  };

  // ✅ 模型加载完成后，如果开启了自动去水且有章节，自动处理第一章
  useEffect(() => {
    if (
      isInitialized &&
      autoWaterRemoval &&
      chapters.length > 0 &&
      !autoProcessTriggeredRef.current
    ) {
      autoProcessTriggeredRef.current = true;
      handleChapterChange(0);
    }
    // 只依赖这些值的变化（与原实现一致）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, autoWaterRemoval, chapters.length]);

  return {
    processChapter,
    initializeChapterDisplay,
    reprocessCurrentChapter,
    handleChapterChange,
  };
}
