import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import ONNXWorkerManager from "../../utils/onnxWorkerManager";
import { getModelUrls } from "../../config/deployment";

/** MI-GAN 初始化 hook：加载 ONNX 模型（OpenCV 延迟到首次修复时由适配器加载） */
export function useMiganInit() {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const initialize = async () => {
      try {
        console.log("[MIGANApp] 开始初始化 ONNX Worker...");

        // 显示持久化的加载提示
        const loadingToast = toast.info("⏳ 正在加载模型...", {
          autoClose: false,
          closeButton: false,
          closeOnClick: false,
          draggable: false,
        });

        // 加载 ONNX 模型（必须完成）
        const mgr = ONNXWorkerManager.getInstance();

        if (!mgr.isModelLoaded("migan")) {
          console.log("[MIGANApp] 加载 MI-GAN 模型...");
          const modelUrls = getModelUrls("migan_pipeline_v2.ort");
          console.log("[MIGANApp] 模型 URL:", modelUrls);

          await mgr.loadModel("migan", modelUrls, {
            onProgress: (progress) => {
              // 更新 toast 显示进度
              toast.update(loadingToast, {
                render: `⏳ 正在加载模型... ${progress}%`,
              });
            },
          });
        } else {
          console.log("[MIGANApp] MI-GAN 模型已加载，跳过");
        }

        // ❌ 不预加载 OpenCV，避免 8MB data URL 导致页面卡死
        // OpenCV 将在用户首次点击"开始修复"时才加载

        setIsInitialized(true);
        toast.dismiss(loadingToast);
        toast.success('✅ 模型已就绪！上传图片并涂抹蒙版后点击"开始修复"');
        console.log("✅ [MIGANApp] 初始化完成");
      } catch (error) {
        console.error("[MIGANApp] 初始化错误:", error);
        toast.error(
          `初始化失败: ${error instanceof Error ? error.message : "未知错误"}`,
        );
      }
    };

    initialize();

    return () => {
      // 全局 Worker 由 Manager 统一管理
    };
  }, []);

  return { isInitialized };
}
