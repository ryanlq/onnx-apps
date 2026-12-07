import type { CSSProperties } from "react";

export interface BackgroundStyleConfig {
  name: string;
  style: CSSProperties;
}

/**
 * RMBG 结果背景样式配置（5 套透明棋盘格 + 纯色）。
 * backgroundImage 等内联色值为功能性配置，取值逐字保留。
 */
export const backgroundStyles: Record<string, BackgroundStyleConfig> = {
  "checkerboard-dark": {
    name: "深色棋盘格",
    style: {
      backgroundColor: "#1a1a1a",
      backgroundImage: `
          linear-gradient(45deg, #2a2a2a 25%, transparent 25%),
          linear-gradient(-45deg, #2a2a2a 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, #2a2a2a 75%),
          linear-gradient(-45deg, transparent 75%, #2a2a2a 75%)
        `,
      backgroundSize: "20px 20px",
      backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
    },
  },
  "checkerboard-light": {
    name: "浅色棋盘格",
    style: {
      backgroundColor: "#ffffff",
      backgroundImage: `
          linear-gradient(45deg, #e0e0e0 25%, transparent 25%),
          linear-gradient(-45deg, #e0e0e0 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, #e0e0e0 75%),
          linear-gradient(-45deg, transparent 75%, #e0e0e0 75%)
        `,
      backgroundSize: "20px 20px",
      backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
    },
  },
  "checkerboard-blue": {
    name: "蓝色棋盘格",
    style: {
      backgroundColor: "#ffffff",
      backgroundImage: `
          linear-gradient(45deg, #d4e5f7 25%, transparent 25%),
          linear-gradient(-45deg, #d4e5f7 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, #d4e5f7 75%),
          linear-gradient(-45deg, transparent 75%, #d4e5f7 75%)
        `,
      backgroundSize: "20px 20px",
      backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
    },
  },
  "checkerboard-pink": {
    name: "粉色棋盘格",
    style: {
      backgroundColor: "#ffffff",
      backgroundImage: `
          linear-gradient(45deg, #ffeef8 25%, transparent 25%),
          linear-gradient(-45deg, #ffeef8 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, #ffeef8 75%),
          linear-gradient(-45deg, transparent 75%, #ffeef8 75%)
        `,
      backgroundSize: "20px 20px",
      backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
    },
  },
  "solid-white": {
    name: "纯白色",
    style: {
      backgroundColor: "#ffffff",
    },
  },
  "solid-gray": {
    name: "浅灰色",
    style: {
      backgroundColor: "#f0f0f0",
    },
  },
  "solid-black": {
    name: "纯黑色",
    style: {
      backgroundColor: "#000000",
    },
  },
};

/** 获取当前背景样式（未知 key 回退到深色棋盘格） */
export function getBackgroundStyle(backgroundType: string): CSSProperties {
  const bg = backgroundStyles[backgroundType];
  return bg?.style || backgroundStyles["checkerboard-dark"].style;
}
