import React from "react";
import { toast } from "react-toastify";
import { parseEpub } from "../../utils/epubParser";
import {
  splitIntoParagraphs,
  cleanText,
  splitIntoChapters,
} from "../../utils/textProcessing";
import {
  saveBookData as saveBookDataToIndexedDB,
  deleteBookData as deleteBookDataFromIndexedDB,
  deleteBatchProgress as deleteBatchProgressFromIndexedDB,
} from "../../utils/indexedDBStorage";
import type { WaterRemovalState } from "./state";
import type { ReaderChapter } from "./types";

/**
 * 文件上传（txt / epub）：解析 → 切章节 → 初始化第一章显示 → 自动去水 → 存 IndexedDB。
 * 逻辑与原 handleFileUpload 逐字一致。
 */
export function useFileUpload(
  s: WaterRemovalState,
  processChapter: (chapterIndex: number, skipOverlay?: boolean) => Promise<unknown>,
) {
  const {
    chapters,
    setChapters,
    setRawText,
    setParagraphs,
    setVisibleParagraphs,
    setFileName,
    setIsProcessing,
    setProgress,
    isInitialized,
    autoWaterRemoval,
    autoProcessTriggeredRef,
    readMode,
    waterRemovalLevel,
    keepThreshold,
    foldThreshold,
    protectDialogue,
  } = s;

  // 文件上传
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // ✅ 保存文件名（去除扩展名）
    const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
    setFileName(nameWithoutExt);

    setIsProcessing(true);
    setProgress(0);

    // ✅ 上传新文件时，清除旧的书籍数据
    if (chapters.length > 0) {
      await deleteBookDataFromIndexedDB();
      await deleteBatchProgressFromIndexedDB();
      console.log("[文件上传] 已清除旧的书籍数据");
    }

    // 重置自动处理触发器，确保新文件上传时会自动处理
    autoProcessTriggeredRef.current = false;

    try {
      let cleanedText = "";
      let chapterData: Array<{
        title: string;
        content: string;
        index: number;
      }> = [];

      // 判断文件类型
      if (file.name.endsWith(".epub")) {
        // EPUB 文件
        const _toast_epub_parse = toast.info("📖 正在解析 EPUB 文件...", {
          autoClose: false,
          closeButton: false,
        });

        const epubChapters = await parseEpub(file);

        // 转换为章节数据
        chapterData = epubChapters.map((chap, idx) => ({
          title: chap.title,
          content: chap.content,
          index: idx,
        }));

        cleanedText = chapterData.map((ch) => ch.content).join("\n\n");

        // 清除加载提示
        toast.dismiss(_toast_epub_parse);

        if (chapterData.length === 0) {
          toast.error(
            `⚠️ EPUB 解析完成，但未找到有效章节（文件可能损坏或格式不兼容）`,
            { autoClose: 5000 },
          );
        } else {
          toast.success(`✅ EPUB 解析成功，共 ${chapterData.length} 章`, {
            autoClose: 2000,
          });
        }
      } else {
        // TXT 文件
        const text = await file.text();
        cleanedText = cleanText(text);

        // 分割章节
        // toast.info("📚 正在识别章节...");
        chapterData = splitIntoChapters(cleanedText);
        // toast.success(`✅ TXT 文件加载成功，共 ${chapterData.length} 章`);
      }

      setRawText(cleanedText);

      // 为每个章节添加ID和空段落数组
      const chaptersWithParagraphs: ReaderChapter[] = chapterData.map(
        (chap, idx) => ({
          id: idx,
          title: chap.title,
          content: chap.content,
          paragraphs: [],
        }),
      );

      setChapters(chaptersWithParagraphs);

      // 初始化第一章的段落显示（使用本地数据，不依赖状态更新）
      if (chaptersWithParagraphs.length > 0) {
        const firstChapter = chaptersWithParagraphs[0];
        const paragraphs = splitIntoParagraphs(firstChapter.content);
        const paragraphsWithVisible = paragraphs.map((p) => ({
          ...p,
          visible: true,
        }));
        setParagraphs(paragraphsWithVisible);
        const visibleSet = new Set(paragraphs.map((p) => p.id));
        setVisibleParagraphs(visibleSet);

        // 如果模型已初始化且自动去水开启，立即处理第一章
        if (isInitialized && autoWaterRemoval) {
          // 稍微延迟，等待状态更新完成
          setTimeout(() => {
            processChapter(0);
          }, 100);
        }

        // ✅ 保存书籍数据到 IndexedDB
        setTimeout(async () => {
          const saved = await saveBookDataToIndexedDB({
            id: "current",
            rawText: cleanedText,
            chapters: chaptersWithParagraphs,
            currentChapter: 0,
            timestamp: Date.now(),
            bookTitle: nameWithoutExt,
            fileName: nameWithoutExt,
            readMode,
            waterRemovalLevel,
            keepThreshold,
            foldThreshold,
            protectDialogue,
          });
          if (saved) {
            console.log("[文件上传] 书籍数据已自动保存");
          }
        }, 500);
      }
    } catch (error) {
      console.error("File parsing error:", error);
      toast.error(
        `文件解析失败: ${error instanceof Error ? error.message : "未知错误"}`,
      );
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  return { handleFileUpload };
}
