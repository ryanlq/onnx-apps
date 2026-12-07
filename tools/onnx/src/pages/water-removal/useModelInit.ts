import { useEffect } from "react";
import { toast } from "react-toastify";
import { initializeBGEModel } from "../../adapters/bge-embedding-adapter";
import type { WaterRemovalState } from "./state";

/**
 * BGE 模型初始化。
 * effect 顺序与原实现一致：紧随 chaptersRef 同步之后、autoProcess 之前。
 */
export function useModelInit(s: WaterRemovalState) {
  const {
    isInitialized,
    setIsInitialized,
    modelInitializingRef,
    modelInitToastShownRef,
  } = s;

  useEffect(() => {
    // ✅ 避免重复初始化：如果已经初始化或正在初始化，跳过
    if (isInitialized || modelInitializingRef.current) {
      return;
    }

    const init = async () => {
      // 标记正在初始化
      modelInitializingRef.current = true;

      try {
        const loadingToast = toast.info("⏳ 正在加载 BGE 模型...", {
          autoClose: false,
          closeButton: false,
          closeOnClick: false,
          draggable: false,
        });

        await initializeBGEModel();

        setIsInitialized(true);
        toast.dismiss(loadingToast);
        // 只在第一次初始化时显示成功 toast
        if (!modelInitToastShownRef.current) {
          toast.success("✅ 模型加载完成");
          modelInitToastShownRef.current = true;
        }
      } catch (error) {
        toast.error(
          `模型加载失败: ${error instanceof Error ? error.message : "未知错误"}`,
        );
      } finally {
        // 标记初始化完成
        modelInitializingRef.current = false;
      }
    };

    init();
    // ✅ 只依赖 isInitialized，避免其他状态变化触发重复初始化（与原实现一致）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized]);
}
