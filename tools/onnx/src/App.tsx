import { useState, Suspense } from "react";
import { ToastContainer } from "react-toastify";
import "./App.css";
import { apps, resolveToolId } from "./app/registry";

// 加载状态组件
function AppLoader() {
  return (
    <div className="app-loader">
      <div className="loader-spinner"></div>
      <p>加载中...</p>
    </div>
  );
}

// 获取分类标签
function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    image: "图像处理",
    video: "视频处理",
    audio: "音频处理",
    other: "其他工具",
  };
  return labels[category] || category;
}

function App() {
  // 静态落地页通过 ?app=<id> 直接打开对应工具（如 /onnx/?app=rmbg）
  // legacyIds（rmbg-worker / migan-simple 等历史 id）同样命中。
  // 用惰性初始化读取一次 URL，避免 effect 内同步 setState。
  const [currentApp, setCurrentApp] = useState<string | null>(() => {
    const app = new URLSearchParams(window.location.search).get("app");
    return app ? resolveToolId(app) : null;
  });

  // 唯一 ToastContainer：props 按当前激活工具读取（各工具原 props 逐字保留）
  const activeTool = currentApp ? apps.find((a) => a.id === currentApp) : null;

  // 如果选择了某个应用，显示该应用
  if (activeTool) {
    const AppComponent = activeTool.component;
    return (
      <>
        <ToastContainer {...activeTool.toast} />
        <Suspense fallback={<AppLoader />}>
          <div className="app-wrapper">
            <AppComponent onBack={() => setCurrentApp(null)} />
          </div>
        </Suspense>
      </>
    );
  }

  // 显示首页应用列表
  return (
    <>
      <ToastContainer />
      <div className="home-container">
        <div className="home-header">
          <h1 className="home-title">AI 工具</h1>
          <p className="home-subtitle">
            图片一键去背景、图像修复、图像超分辨率增强、语音转文字、AI
            小说去水——全部在浏览器本地运行
          </p>
          <p className="home-back">
            <a href="/">← 回 indie 工具箱</a>
          </p>
        </div>

        <div className="apps-grid">
          {apps.map((app) => (
            <div
              key={app.id}
              className="app-card"
              onClick={() => setCurrentApp(app.id)}
            >
              {app.badge && <div className="app-badge">{app.badge}</div>}
              <div className="app-icon">{app.icon}</div>
              <h3 className="app-title">{app.title}</h3>
              <p className="app-description">{app.description}</p>
              <div className="app-category">
                <span className={`category-badge ${app.category}`}>
                  {getCategoryLabel(app.category)}
                </span>
              </div>
            </div>
          ))}
          <a className="app-card" href="/pdftools/">
            <div className="app-icon">📄</div>
            <h3 className="app-title">PDF 工坊</h3>
            <p className="app-description">
              21 个本地 PDF 工具：合并、拆分、压缩、OCR……文件不上传
            </p>
            <div className="app-category">
              <span className="category-badge other">其他工具</span>
            </div>
          </a>
        </div>

        <div className="home-footer">
          <p>Powered by ONNX Runtime Web</p>
        </div>
      </div>
    </>
  );
}

export default App;
