import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import ONNXWorkerManager from "../../utils/onnxWorkerManager";
import { getModelUrls } from "../../config/deployment";

/** Real-ESRGAN 初始化 hook：加载 ONNX 模型（Worker 模式） */
export function useRealesrganInit() {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const initialize = async () => {
      try {
        console.log("[RealESRGANApp] 开始初始化 ONNX Worker...");

        const loadingToast = toast.info("⏳ 正在加载模型...", {
          autoClose: false,
          closeButton: false,
          closeOnClick: false,
          draggable: false,
        });

        const manager = ONNXWorkerManager.getInstance();

        if (!manager.isModelLoaded("realesrgan")) {
          console.log("[RealESRGANApp] 加载 Real-ESRGAN 模型...");
          const modelUrls = getModelUrls("RealESR_Gx4_fp16.ort");

          await manager.loadModel("realesrgan", modelUrls, {
            onProgress: (progress) => {
              toast.update(loadingToast, {
                render: `⏳ 正在加载模型... ${progress}%`,
              });
            },
          });
        } else {
          console.log("[RealESRGANApp] Real-ESRGAN 模型已加载，跳过");
        }

        setIsInitialized(true);
        toast.dismiss(loadingToast);
        toast.success("✅ 模型已就绪！上传图片开始增强");
        console.log("✅ [RealESRGANApp] 初始化完成");
      } catch (error) {
        console.error("[RealESRGANApp] 初始化错误:", error);
        toast.error(
          `初始化失败: ${error instanceof Error ? error.message : "未知错误"}`,
        );
      }
    };

    initialize();
  }, []);

  return { isInitialized };
}
