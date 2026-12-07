import React from "react";
import { useT } from "../../i18n";
import type { RefObject } from "react";
import {
  AVAILABLE_MODELS,
  type WhisperOptions,
} from "../../adapters/whisper-adapter";

interface WhisperWorkspaceProps {
  audioUrl: string;
  audioRef: RefObject<HTMLAudioElement | null>;
  isProcessing: boolean;
  isModelLoading: boolean;
  loadingProgress: number;
  loadingFile: string;
  transcript: string;
  chunks: Array<{ text: string; timestamp: [number, number | null] }>;
  model: WhisperOptions["model"];
  onTranscribe: () => void;
  onClearTranscript: () => void;
}

/** 工作区：音频播放器 + 开始转录 + 加载进度 + 转录结果 */
const WhisperWorkspace: React.FC<WhisperWorkspaceProps> = ({
  audioUrl,
  audioRef,
  isProcessing,
  isModelLoading,
  loadingProgress,
  loadingFile,
  transcript,
  chunks,
  model,
  onTranscribe,
  onClearTranscript,
}) => {
  const t = useT();
  // 格式化时间戳
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="whisper-workspace">
      {/* 音频播放器 */}
      <div className="whisper-audio-player">
        <audio
          ref={audioRef}
          controls
          src={audioUrl}
          className="whisper-audio-element"
        />
      </div>

      {/* 开始转录按钮 */}
      {!isProcessing && !transcript && (
        <div className="whisper-actions">
          <button
            className="whisper-transcribe-button"
            onClick={onTranscribe}
          >
            {t("🎙️ 开始转录")}
          </button>
          <p className="whisper-hint">
            {t("首次使用需要下载模型文件 ({n})", {
              n: AVAILABLE_MODELS[model as keyof typeof AVAILABLE_MODELS].size,
            })}
          </p>
        </div>
      )}

      {/* 加载进度 */}
      {(isProcessing || isModelLoading) && (
        <div className="whisper-loading">
          <div className="whisper-spinner"></div>
          <h3>{isModelLoading ? t("加载模型中...") : t("转录中...")}</h3>
          {loadingProgress > 0 && (
            <div className="whisper-progress">
              <div className="whisper-progress-bar">
                <div
                  className="whisper-progress-fill"
                  style={{ width: `${loadingProgress}%` }}
                />
              </div>
              <span className="whisper-progress-text">
                {loadingFile} - {Math.round(loadingProgress)}%
              </span>
            </div>
          )}
          {transcript && (
            <div className="whisper-preview">
              <h4>{t("实时转录:")}</h4>
              <p>{transcript}</p>
            </div>
          )}
        </div>
      )}

      {/* 转录结果 */}
      {transcript && !isProcessing && (
        <div className="whisper-result">
          <div className="whisper-result-header">
            <h3>{t("转录结果")}</h3>
            <div className="whisper-result-actions">
              <button
                className="whisper-action-button"
                onClick={onClearTranscript}
              >
                {t("🔄 重新转录")}
              </button>
            </div>
          </div>
          <div className="whisper-transcript-box">
            {chunks.length > 0 ? (
              <div className="whisper-chunks">
                {chunks.map((chunk, index) => (
                  <div key={index} className="whisper-chunk">
                    <span className="whisper-chunk-time">
                      [{formatTime(chunk.timestamp[0])}
                      {chunk.timestamp[1] !== null
                        ? ` - ${formatTime(chunk.timestamp[1])}]`
                        : "]"}
                    </span>
                    <span className="whisper-chunk-text">
                      {chunk.text}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p>{transcript}</p>
            )}
          </div>

          {/* 统计信息 */}
          <div className="whisper-stats">
            <div className="whisper-stat">
              <span className="whisper-stat-label">{t("字符数:")}</span>
              <span className="whisper-stat-value">
                {transcript.length}
              </span>
            </div>
            <div className="whisper-stat">
              <span className="whisper-stat-label">{t("片段数:")}</span>
              <span className="whisper-stat-value">{chunks.length}</span>
            </div>
            {chunks.length > 0 && (
              <div className="whisper-stat">
                <span className="whisper-stat-label">{t("总时长:")}</span>
                <span className="whisper-stat-value">
                  {formatTime(chunks[chunks.length - 1].timestamp[1] || 0)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default WhisperWorkspace;
