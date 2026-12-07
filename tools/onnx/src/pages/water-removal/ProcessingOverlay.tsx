import React from "react";

interface ProcessingOverlayProps {
  progress: number;
}

/** 处理中遮罩（使用本工具自己的无前缀类名，不走共享 ui-processing-overlay） */
const ProcessingOverlay: React.FC<ProcessingOverlayProps> = ({ progress }) => (
  <div className="processing-overlay">
    <div className="processing-content">
      <div className="spinner"></div>
      <h3>正在处理...</h3>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <p>{progress}%</p>
    </div>
  </div>
);

export default ProcessingOverlay;
