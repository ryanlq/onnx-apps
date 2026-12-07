export interface ProcessingOverlayProps {
  title: string;
  subtitle?: string;
}

/** 全屏处理中遮罩（spinner + 文案），与原 rmbg-/app- processing-overlay 一致 */
export function ProcessingOverlay({ title, subtitle }: ProcessingOverlayProps) {
  return (
    <div className="ui-processing-overlay show">
      <div className="ui-processing-content">
        <div className="ui-spinner"></div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  );
}
