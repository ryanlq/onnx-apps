import { useState } from "react";
import { toast } from "react-toastify";
import { transcribe, type WhisperOptions } from "../../adapters/whisper-adapter";

interface UseWhisperTranscribeArgs {
  audioFile: File | null;
  isInitialized: boolean;
  model: WhisperOptions["model"];
  language: string;
  task: WhisperOptions["task"];
}

/** Whisper 转录 hook：模型加载进度 + 转录管线 + 结果下载 */
export function useWhisperTranscribe({
  audioFile,
  isInitialized,
  model,
  language,
  task,
}: UseWhisperTranscribeArgs) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [transcript, setTranscript] = useState<string>("");
  const [chunks, setChunks] = useState<
    Array<{ text: string; timestamp: [number, number | null] }>
  >([]);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [loadingFile, setLoadingFile] = useState<string>("");

  const handleTranscribe = async () => {
    if (!audioFile) {
      toast.error("请先上传音频文件");
      return;
    }

    if (!isInitialized) {
      toast.error("正在初始化，请稍候...");
      return;
    }

    setIsProcessing(true);
    setIsModelLoading(true);
    setLoadingProgress(0);
    setTranscript("");
    setChunks([]);

    try {
      toast.info("⏳ 正在加载模型...");

      console.log("[WhisperApp] Starting transcription with model:", model);
      console.log(
        "[WhisperApp] Audio file:",
        audioFile.name,
        audioFile.size,
        "bytes",
      );

      const result = await transcribe(audioFile, {
        model,
        language,
        task,
        quantized: true,
        onProgress: (progress, file) => {
          setLoadingProgress(progress);
          setLoadingFile(file);
          console.log(`[WhisperApp] Loading ${file}: ${progress}%`);
        },
        onUpdate: (text, newChunks) => {
          setTranscript(text);
          setChunks(newChunks);
          console.log("[WhisperApp] Update:", text.substring(0, 50) + "...");
        },
      });

      setTranscript(result.text);
      setChunks(result.chunks);

      toast.success("✅ 转录完成！");
    } catch (error) {
      console.error("[WhisperApp] Transcription error:", error);
      toast.error(
        `转录失败: ${error instanceof Error ? error.message : "未知错误"}`,
      );
    } finally {
      setIsProcessing(false);
      setIsModelLoading(false);
      setLoadingProgress(0);
    }
  };

  const downloadTranscript = () => {
    if (!transcript) return;

    const blob = new Blob([transcript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `transcript_${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  /** 清空转录结果（"重新转录"按钮） */
  const clearTranscript = () => {
    setTranscript("");
    setChunks([]);
  };

  return {
    isProcessing,
    isModelLoading,
    transcript,
    chunks,
    loadingProgress,
    loadingFile,
    handleTranscribe,
    downloadTranscript,
    clearTranscript,
  };
}
