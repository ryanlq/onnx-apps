import { Suspense } from "react";
import { ToastContainer } from "react-toastify";
import "./App.css";
import { apps, STATUS_TOAST } from "./app/registry";
import { useToolRoute } from "./app/router";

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
  const { navigate, activeTool } = useToolRoute();

  // 打开工具：唯一 ToastContainer 按注册表渲染（首页时为默认 props）
  if (activeTool) {
    const AppComponent = activeTool.component;
    return (
      <>
        <ToastContainer {...activeTool.toast} />
        <Suspense fallback={<AppLoader />}>
          <div className="app-wrapper">
            <AppComponent onBack={() => navigate(null)} />
          </div>
        </Suspense>
      </>
    );
  }

  // 首页应用列表
  return (
    <>
      <ToastContainer {...STATUS_TOAST} />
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
              onClick={() => navigate(app.id)}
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
