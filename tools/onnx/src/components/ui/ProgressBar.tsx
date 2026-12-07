export interface ProgressBarProps {
  /** 0-1 或 0-100（由 value <= 1 时按百分比处理） */
  value: number;
  /** 是否显示百分比文本 */
  showText?: boolean;
}

/** 通用进度条，样式与原 whisper-progress* 一致 */
export function ProgressBar({ value, showText = true }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="ui-progress">
      <div className="ui-progress-bar">
        <div className="ui-progress-fill" style={{ width: `${percent}%` }} />
      </div>
      {showText && <div className="ui-progress-text">{percent}%</div>}
    </div>
  );
}
