import { useEffect, useState } from "react";
import { disposeModel } from "../../adapters/whisper-adapter";

/** Whisper 初始化 hook：预加载 Transformers.js 环境，卸载时释放模型 */
export function useWhisperInit() {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const initTransformers = async () => {
      try {
        // 动态导入以触发初始化
        await import("@huggingface/transformers");
        console.log("[WhisperApp] Transformers.js loaded");
        setIsInitialized(true);
      } catch (error) {
        console.error("[WhisperApp] Failed to load Transformers.js:", error);
      }
    };

    initTransformers();

    // 组件卸载时释放模型
    return () => {
      disposeModel();
    };
  }, []);

  return { isInitialized };
}
