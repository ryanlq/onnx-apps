// 必须在最开始导入配置（副作用顺序：transformersConfig 先于一切）
import "../../utils/transformersConfig";

import { useT } from "../../i18n";
import { useRef, useState } from "react";
import ToolHeader from "../../components/ui/ToolHeader";
import { useWhisperInit } from "./useWhisperInit";
import { useWhisperTranscribe } from "./useWhisperTranscribe";
import WhisperUpload from "./WhisperUpload";
import WhisperWorkspace from "./WhisperWorkspace";
import "./WhisperApp.css";
import { toast } from "react-toastify";
import type { WhisperOptions } from "../../adapters/whisper-adapter";

interface WhisperAppProps {
  onBack: () => void;
}

/**
 * Whisper 语音识别页面外壳。
 * 初始化 useWhisperInit、转录管线 useWhisperTranscribe，
 * 上传/工作区为独立组件；此文件只做状态编排与布局。
 */
export default function WhisperApp({ onBack }: WhisperAppProps) {
  const t = useT();
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>("");

  // 设置选项
  const [language, setLanguage] = useState<string>("zh");
  const [model, setModel] = useState<WhisperOptions["model"]>(
    "Xenova/whisper-tiny",
  );
  const [task, setTask] = useState<WhisperOptions["task"]>("transcribe");

  const audioRef = useRef<HTMLAudioElement>(null);

  const { isInitialized } = useWhisperInit();

  const {
    isProcessing,
    isModelLoading,
    transcript,
    chunks,
    loadingProgress,
    loadingFile,
    handleTranscribe,
    downloadTranscript,
    clearTranscript,
  } = useWhisperTranscribe({
    audioFile,
    isInitialized,
    model,
    language,
    task,
  });

  // 文件上传处理
  const handleFileSelect = (file: File) => {
    if (!file || !file.type.startsWith("audio/")) {
      toast.error(t("请选择音频文件"));
      return;
    }

    setAudioFile(file);

    // 创建音频预览 URL
    const url = URL.createObjectURL(file);
    setAudioUrl(url);

    // 重置状态
    clearTranscript();
  };

  // 重置到初始状态
  const resetAll = () => {
    setAudioFile(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioUrl("");
    clearTranscript();
  };

  return (
    <div className="app-container">
      <ToolHeader
        title={t("语音识别")}
        iconSvg="ic-whisper"
        onBack={onBack}
        actions={
          audioFile &&
          !isProcessing && (
            <>
              <button
                className="app-header-btn app-header-btn-secondary"
                onClick={resetAll}
              >
                {t("🗑️ 重新开始")}
              </button>
              {transcript && (
                <button
                  className="app-header-btn app-header-btn-primary"
                  onClick={downloadTranscript}
                >
                  {t("💾 下载结果")}
                </button>
              )}
            </>
          )
        }
      />

      <div className="app-content">
        {!audioFile ? (
          <WhisperUpload
            onFile={handleFileSelect}
            language={language}
            setLanguage={setLanguage}
            model={model}
            setModel={setModel}
            task={task}
            setTask={setTask}
          />
        ) : (
          <WhisperWorkspace
            audioUrl={audioUrl}
            audioRef={audioRef}
            isProcessing={isProcessing}
            isModelLoading={isModelLoading}
            loadingProgress={loadingProgress}
            loadingFile={loadingFile}
            transcript={transcript}
            chunks={chunks}
            model={model}
            onTranscribe={handleTranscribe}
            onClearTranscript={clearTranscript}
          />
        )}
      </div>

    </div>
  );
}
