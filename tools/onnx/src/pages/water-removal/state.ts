import { useRef, useState } from "react";
import type {
  BatchProgress,
  ReadMode,
  ReaderChapter,
  RemovalStats,
  ScoredParagraph,
  WaterRemovalLevelKey,
} from "./types";

/**
 * 去水阅读的全部 state / ref（不含 effect 与 handler）。
 * 拆成独立 hook 只是为了把页面外壳压薄；hook 调用顺序与原实现完全一致。
 */
export function useWaterRemovalState() {
  // 文本和段落
  const [rawText, setRawText] = useState<string>("");
  const [chapters, setChapters] = useState<ReaderChapter[]>([]);
  const [currentChapter, setCurrentChapter] = useState<number>(0);
  const [paragraphs, setParagraphs] = useState<ScoredParagraph[]>([]);
  const [fileName, setFileName] = useState<string>(""); // ✅ 存储上传的文件名

  // 处理状态
  const [isProcessing, setIsProcessing] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [progress, setProgress] = useState(0);

  // 阅读模式
  const [readMode, setReadMode] = useState<ReadMode>("normal"); // 默认为去水模式
  const [visibleParagraphs, setVisibleParagraphs] = useState<Set<number>>(
    new Set(),
  );

  // 侧边栏状态
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // 配置
  const [waterRemovalLevel, setWaterRemovalLevel] =
    useState<WaterRemovalLevelKey>("MEDIUM"); // 档位选择
  const [keepThreshold, setKeepThreshold] = useState(0.5); // 降低默认值
  const [foldThreshold, setFoldThreshold] = useState(0.25); // 降低默认值
  const [autoWaterRemoval, setAutoWaterRemoval] = useState(true); // 自动去水开关，默认开启
  const [protectDialogue, setProtectDialogue] = useState(false); // 对话保护开关，默认关闭

  // 去水统计
  const [removalStats, setRemovalStats] = useState<RemovalStats | null>(null);

  // 批量处理状态
  const [batchProcessing, setBatchProcessing] = useState(false);
  const [batchProgress, setBatchProgress] = useState<BatchProgress>({
    total: 0,
    processed: 0,
    currentChapter: "",
  });
  const [batchPaused, setBatchPaused] = useState(false);

  // 新手引导是否展开
  const [guideExpanded, setGuideExpanded] = useState(false);

  // 跟踪哪些占位符是展开状态（显示原文内容）
  const [expandedPlaceholders, setExpandedPlaceholders] = useState<Set<number>>(
    new Set(),
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoProcessTriggeredRef = useRef(false);
  const modelInitToastShownRef = useRef(false); // 跟踪是否已经触发过自动处理
  const modelInitializingRef = useRef(false); // ✅ 跟踪模型是否正在初始化，避免重复初始化
  const batchCancelledRef = useRef(false); // 跟踪批量处理是否被取消
  const batchPausedRef = useRef(false); // 跟踪批量处理暂停状态（使用 ref 避免 stale closure）
  const chaptersRef = useRef<ReaderChapter[]>([]); // ✅ 修复: 使用 ref 避免 processChapter 中的 stale closure

  return {
    rawText,
    setRawText,
    chapters,
    setChapters,
    currentChapter,
    setCurrentChapter,
    paragraphs,
    setParagraphs,
    fileName,
    setFileName,
    isProcessing,
    setIsProcessing,
    isInitialized,
    setIsInitialized,
    progress,
    setProgress,
    readMode,
    setReadMode,
    visibleParagraphs,
    setVisibleParagraphs,
    sidebarOpen,
    setSidebarOpen,
    settingsOpen,
    setSettingsOpen,
    waterRemovalLevel,
    setWaterRemovalLevel,
    keepThreshold,
    setKeepThreshold,
    foldThreshold,
    setFoldThreshold,
    autoWaterRemoval,
    setAutoWaterRemoval,
    protectDialogue,
    setProtectDialogue,
    removalStats,
    setRemovalStats,
    batchProcessing,
    setBatchProcessing,
    batchProgress,
    setBatchProgress,
    batchPaused,
    setBatchPaused,
    guideExpanded,
    setGuideExpanded,
    expandedPlaceholders,
    setExpandedPlaceholders,
    fileInputRef,
    autoProcessTriggeredRef,
    modelInitToastShownRef,
    modelInitializingRef,
    batchCancelledRef,
    batchPausedRef,
    chaptersRef,
  };
}

export type WaterRemovalState = ReturnType<typeof useWaterRemovalState>;
