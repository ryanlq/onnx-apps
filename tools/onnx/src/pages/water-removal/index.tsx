import React from "react";
import { toast } from "react-toastify";
import ToolHeader from "../../components/ui/ToolHeader";
import { useWaterRemoval } from "./useWaterRemoval";
import HeaderActions from "./HeaderActions";
import UploadSection from "./UploadSection";
import ChapterSidebar from "./ChapterSidebar";
import SettingsModal from "./SettingsModal";
import BatchProgressModal from "./BatchProgressModal";
import ParagraphList from "./ParagraphList";
import ProcessingOverlay from "./ProcessingOverlay";
import "./WaterRemovalReader.css";

interface WaterRemovalReaderProps {
  onBack: () => void;
}

/**
 * 去水阅读页面外壳：状态与流程在 useWaterRemoval（内部按原顺序装配
 * useModelInit / useChapterProcessing / useBatchProcessing / useBookStorage /
 * useFileUpload），UI 块全部拆为子组件。
 */
const WaterRemovalReader: React.FC<WaterRemovalReaderProps> = ({ onBack }) => {
  const vm = useWaterRemoval();
  const {
    rawText,
    chapters,
    currentChapter,
    paragraphs,
    visibleParagraphs,
    isProcessing,
    progress,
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
    batchProcessing,
    setBatchProcessing,
    batchProgress,
    batchPaused,
    setBatchPaused,
    guideExpanded,
    setGuideExpanded,
    expandedPlaceholders,
    setExpandedPlaceholders,
    fileInputRef,
    batchPausedRef,
    batchCancelledRef,
    handleChapterChange,
    handleBatchProcess,
    handleClearBook,
    handleFileUpload,
    handleExport,
    reprocessCurrentChapter,
  } = vm;

  // 折叠占位符展开 / 收起
  const handleTogglePlaceholder = (paraId: number) => {
    if (expandedPlaceholders.has(paraId)) {
      // 恢复折叠
      setExpandedPlaceholders(
        new Set([...expandedPlaceholders].filter((id) => id !== paraId)),
      );
    } else {
      // 展开这些段落（在占位符中显示原文）
      setExpandedPlaceholders(new Set([...expandedPlaceholders, paraId]));
    }
  };

  return (
    <div className="water-removal-reader">
      <ToolHeader
        title="去水阅读"
        icon="📖"
        onBack={onBack}
        style={{
          position: "fixed",
          width: "100%",
          top: "0px",
          left: "0px",
        }}
        actions={
          <HeaderActions
            chaptersLength={chapters.length}
            currentChapter={currentChapter}
            batchProcessing={batchProcessing}
            settingsOpen={settingsOpen}
            removalStats={removalStats}
            onPrevChapter={() => {
              if (currentChapter > 0) handleChapterChange(currentChapter - 1);
            }}
            onNextChapter={() => {
              if (currentChapter < chapters.length - 1)
                handleChapterChange(currentChapter + 1);
            }}
            onBatchProcess={handleBatchProcess}
            onExport={handleExport}
            onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
            onToggleSettings={() => setSettingsOpen(!settingsOpen)}
            onClearBook={handleClearBook}
          />
        }
      />

      <div className="water-removal-content">
        {/* 上传区域 */}
        {chapters.length === 0 && !rawText && (
          <UploadSection
            fileInputRef={fileInputRef}
            onFileUpload={handleFileUpload}
          />
        )}

        {/* 章节导航侧边栏 */}
        {sidebarOpen && (
          <ChapterSidebar
            chapters={chapters}
            currentChapter={currentChapter}
            onSelectChapter={handleChapterChange}
            onClose={() => setSidebarOpen(false)}
          />
        )}

        {/* 主内容区域 */}
        {chapters.length > 0 && (
          <div className="text-editor-section">
            {/* 设置面板弹窗 */}
            {settingsOpen && (
              <SettingsModal
                guideExpanded={guideExpanded}
                onToggleGuide={() => setGuideExpanded(!guideExpanded)}
                waterRemovalLevel={waterRemovalLevel}
                onChangeLevel={setWaterRemovalLevel}
                onChangeKeepThreshold={setKeepThreshold}
                onChangeFoldThreshold={setFoldThreshold}
                currentChapter={currentChapter}
                chapters={chapters}
                onReprocess={reprocessCurrentChapter}
                autoWaterRemoval={autoWaterRemoval}
                onChangeAutoWaterRemoval={setAutoWaterRemoval}
                protectDialogue={protectDialogue}
                onChangeProtectDialogue={setProtectDialogue}
                keepThreshold={keepThreshold}
                foldThreshold={foldThreshold}
                onClearBook={handleClearBook}
                batchProcessing={batchProcessing}
                onClose={() => setSettingsOpen(false)}
              />
            )}

            {/* 批量处理进度弹窗 */}
            {batchProcessing && (
              <BatchProgressModal
                batchProgress={batchProgress}
                batchPaused={batchPaused}
                onTogglePause={() => {
                  const newPausedState = !batchPaused;
                  batchPausedRef.current = newPausedState;
                  setBatchPaused(newPausedState);
                }}
                onCancel={() => {
                  if (window.confirm("确定要取消批量处理吗？")) {
                    batchCancelledRef.current = true; // ✅ 设置取消标志
                    batchPausedRef.current = false;
                    setBatchProcessing(false);
                    setBatchPaused(false);
                    toast.info("正在取消批量处理...");
                  }
                }}
              />
            )}

            {paragraphs.length === 0 ? (
              <div className="empty-chapter-hint">
                <p>📖 正在加载章节内容...</p>
              </div>
            ) : (
              <ParagraphList
                paragraphs={paragraphs}
                visibleParagraphs={visibleParagraphs}
                expandedPlaceholders={expandedPlaceholders}
                onTogglePlaceholder={handleTogglePlaceholder}
              />
            )}
          </div>
        )}

        {/* 进度显示 */}
        {isProcessing && <ProcessingOverlay progress={progress} />}
      </div>
    </div>
  );
};

export default WaterRemovalReader;
