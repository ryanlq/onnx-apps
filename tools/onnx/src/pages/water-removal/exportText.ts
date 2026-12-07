import { toast } from "react-toastify";
import type { ReadMode, ReaderChapter } from "./types";

/**
 * 导出去水结果（只导出有段落数据且存在可见段落的章节）。
 * 逻辑与原 handleExport 逐字一致。
 */
export function exportWaterRemovedText(
  chapters: ReaderChapter[],
  fileName: string,
  readMode: ReadMode,
) {
  console.log("[导出开始] ==========");
  console.log("[导出] 当前模式: " + readMode);
  console.log("[导出] 总章节数: " + chapters.length);

  const processedChapters = chapters.filter(
    (ch) => ch.paragraphs && ch.paragraphs.length > 0,
  );

  console.log("[导出] 已处理的章节数: " + processedChapters.length);
  console.log("[导出] 已处理的章节列表:");
  processedChapters.forEach((ch, idx) => {
    console.log("  " + (idx + 1) + ". " + ch.title + " (段落数: " + ch.paragraphs.length + ")");
  });
  if (chapters.length === 0) {
    toast.warn("没有可导出的内容");
    return;
  }

  if (processedChapters.length === 0) {
    toast.warn("请先处理章节后再导出");
    return;
  }

  let content = "";
  let exportedChapterCount = 0;

  console.log("[导出遍历] 开始遍历所有章节...");
  chapters.forEach((chapter, index) => {
    const paragraphs = chapter.paragraphs || [];
    console.log(
      "[导出遍历] 第 " + (index + 1) + " 章: " + chapter.title + ", 段落总数: " + paragraphs.length,
    );

    // 只导出有段落数据的章节
    if (paragraphs.length === 0) {
      console.log("[导出遍历] 第 " + (index + 1) + " 章: 无段落数据，跳过");
      return;
    }

    // 只保留可见的段落
    const visibleParagraphs = paragraphs.filter((p) => p.visible);
    console.log("[导出遍历] 第 " + (index + 1) + " 章: 可见段落 " + visibleParagraphs.length + " 个");

    // 如果没有可见段落，跳过该章节
    if (visibleParagraphs.length === 0) {
      console.log("[导出遍历] 第 " + (index + 1) + " 章: 无可见段落，跳过");
      return;
    }

    exportedChapterCount++;
    console.log("[导出遍历] 第 " + (index + 1) + " 章: 开始添加到导出内容");

    // ✅ 章节标题（直接使用原章节名）
    content += `${chapter.title}\n\n`;

    // 段落内容（只导出可见段落）
    visibleParagraphs.forEach((para) => {
      content += `${para.text}\n\n`;
    });

    // ✅ 章节之间用两个换行符分隔
    content += "\n";
    console.log("[导出遍历] 第 " + (index + 1) + " 章: 已添加，当前内容长度: " + content.length);
  });

  console.log("[导出完成] 共导出 " + exportedChapterCount + " 章，内容总长度: " + content.length);

  // ✅ 生成文件名（使用上传的文件名）
  const exportFileName = fileName ? `${fileName}_去水版.txt` : "去水阅读_去水版.txt";

  // 触发下载
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = exportFileName; // ✅ 使用修改后的文件名
  a.click();
  URL.revokeObjectURL(url);

  toast.success("✅ 导出成功！");
}
