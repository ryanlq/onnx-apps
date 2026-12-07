/**
 * 工具注册表 —— 全站唯一的应用注册入口。
 *
 * - `id`：规范 id（hash 路由 / ?app= 均使用它）
 * - `legacyIds`：历史 id（旧落地页 CTA、旧链接），解析 ?app= 时一并接受
 * - `toast`：该工具专属的 ToastContainer props（各工具原 props 逐字保留）
 */
import { lazy } from "react";
import type { ComponentType } from "react";

export type ToolCategory = "image" | "video" | "audio" | "other";

export type ToastPosition =
  | "top-right"
  | "top-left"
  | "bottom-right"
  | "bottom-left"
  | "top-center"
  | "bottom-center";

export interface ToolToastProps {
  rtl?: boolean;
  autoClose?: number;
  limit?: number;
  newestOnTop?: boolean;
  position?: ToastPosition;
}

export interface ToolEntry {
  id: string;
  legacyIds: string[];
  title: string;
  description: string;
  icon: string;
  category: ToolCategory;
  badge?: string;
  toast: ToolToastProps;
  component: ComponentType<{ onBack: () => void }>;
}

// 路由级代码分割 - 按需加载应用组件
// 优势：减少首屏加载时间 ~70%
const RMBGApp = lazy(() => import("../pages/RMBGApp"));
const MIGANApp = lazy(() => import("../pages/MIGANApp"));
const WhisperApp = lazy(() => import("../pages/WhisperApp"));
const RealESRGANApp = lazy(() => import("../pages/RealESRGANApp"));
const WaterRemovalReader = lazy(() => import("../pages/WaterRemovalReader"));

export const apps: ToolEntry[] = [
  {
    id: "rmbg",
    legacyIds: ["rmbg-worker"],
    title: "一键去背景",
    description: "智能移除图片背景⚡",
    icon: "⚡",
    category: "image",
    badge: "NEW",
    toast: { rtl: true, autoClose: 2000, position: "bottom-right" },
    component: RMBGApp,
  },
  {
    id: "migan",
    legacyIds: ["migan-simple"],
    title: "图像修复",
    description: "",
    icon: "✨",
    category: "image",
    badge: "NEW",
    toast: { rtl: true, autoClose: 2000, position: "bottom-right" },
    component: MIGANApp,
  },
  {
    id: "realesrgan",
    legacyIds: [],
    title: "图像增强",
    description: "超分辨率放大，提升图片清晰度 🔍",
    icon: "🔍",
    category: "image",
    badge: "NEW",
    toast: { rtl: true, autoClose: 2000, position: "bottom-right" },
    component: RealESRGANApp,
  },
  {
    id: "water-removal",
    legacyIds: [],
    title: "去水阅读",
    description: "AI 小说去水，智能提取核心情节 📖",
    icon: "📖",
    category: "other",
    badge: "NEW",
    toast: { autoClose: 5000, position: "bottom-right", limit: 3, newestOnTop: true },
    component: WaterRemovalReader,
  },
  {
    id: "whisper",
    legacyIds: [],
    title: "语音识别 (Whisper)",
    description: "基于 Transformers.js 的语音转文字 🎤",
    icon: "🎤",
    category: "audio",
    badge: "NEW",
    toast: { rtl: true, autoClose: 2000, position: "bottom-right" },
    component: WhisperApp,
  },
];

/** id / legacyId → 规范 id；未注册的 id 返回 null */
export function resolveToolId(id: string): string | null {
  for (const app of apps) {
    if (app.id === id || app.legacyIds.includes(id)) return app.id;
  }
  return null;
}
