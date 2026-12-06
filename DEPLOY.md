# 🚀 快速部署到 Cloudflare Pages

## 项目结构（平级工具集）

```
.
├── index.html            # 枢纽首页（静态）
├── tools/
│   ├── onnx/             # ONNX SPA（Vite + React 19 + TS，部署在 /onnx/）
│   └── pdftools/         # PDF 工具箱（纯静态，21 个工具）
├── scripts/
│   └── build-site.sh     # 组装 dist/ 的构建脚本
```

构建产物 `dist/` = 枢纽首页 + `onnx/` + `pdftools/` + `_headers`
（COOP/COEP 只作用于 `/onnx/*`，由构建脚本生成）。

> 例外：仓库根目录的 `public/bge-small-zh-v1.5/model_int8.ort`（24MB）暂时留
> 在原处，没有跟着搬进 `tools/onnx/public/`。BGE 模型运行时从 HF/ModelScope
> 加载，本地这份目前用不上；它留在这里是因为文件推送通道传不了二进制大
> 文件。以后用正常 git 提交做一次清理时可以删掉它（以及整个根 `public/`）。

## 方式 1：通过 GitHub 自动部署（推荐）

### 步骤 1：准备 Git 仓库

```bash
# 初始化 Git（如果还没有）
git init

# 添加所有文件
git add .

# 提交
git commit -m "feat: deploy ONNX web apps to Cloudflare Pages"

# 添加远程仓库（替换为你的仓库地址）
git remote add origin https://github.com/ryanlq/onnx-apps.git

# 推送代码
git push -u origin main
```

### 步骤 2：在 Cloudflare Pages 创建项目

1. 访问 [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. 点击 **Workers & Pages**
3. 点击 **Create application**
4. 选择 **Pages** → **Connect to Git**
5. 选择 **GitHub** 并授权
6. 选择仓库：`onnx-apps`
7. 配置构建设置：

```
Project name: onnx-apps
Production branch: main
Build command: bash scripts/build-site.sh
Build output directory: dist
Root directory: (留空)
```

> ⚠️ 构建命令必须改成 `bash scripts/build-site.sh`。旧命令
> `pnpm install --ignore-scripts && pnpm run build` 只构建 ONNX SPA，
> 会丢掉枢纽首页和 PDF 工具。
>
> 脚本内部会构建 ONNX SPA（`tools/onnx` 里 `pnpm install --ignore-scripts`
> 仍需要：`@huggingface/transformers 3.8.1` 依赖的 `onnxruntime-node@1.21.0`
> 其 postinstall 会下载预编译二进制，当前该地址 404，导致 `pnpm install`
> 失败、构建无法开始。该包只在 Node 环境用得上，浏览器构建不需要它。
> `pnpm-lock.yaml` 已提交，依赖版本已锁定。）
> 脚本在本机没有 pnpm 时会直接用 `tools/onnx/node_modules/.bin/` 里的
> tsc + vite 构建（与 `pnpm run build` 等价）。

8. 添加环境变量：

```
NODE_ENV=production
VITE_MODEL_BASE_URL=https://huggingface.co/ryanli123/onnx/resolve/main
```

模型双通道（可选，用于 Hugging Face 不可达时自动切换到 ModelScope）：

```
# 备用通道基址：指向你自己的 ModelScope 模型仓库（与 HF 仓库文件布局一致）
VITE_MODEL_BASE_URL_MS=https://modelscope.cn/models/<用户名>/<仓库名>/resolve/master
# 通道顺序，默认 hf,ms；改为 ms,hf 可优先走 ModelScope
VITE_MODEL_CHANNELS=hf,ms
```

> 注意：五个工具的模型都已有公开的 ModelScope 镜像，无需上传即可自动切换——
> BGE 与 Whisper 走 Xenova 同名仓库；RMBG 走 AI-ModelScope/RMBG-1.4、
> MI-GAN 走 RuidaL/ledtools-inpaint-migan、Real-ESRGAN 走
> starwhisper9/Real-ESRGAN-onnx（三个地址均已验证，见 `src/config/deployment.ts`
> 的 MS_MODEL_OVERRIDES）。想摆脱对第三方仓库的依赖、或让图像增强继续用
> 5MB 的小模型而不是 67MB 的 x4plus，可按「模型上传到 ModelScope」一节把
> 文件传到自己的仓库并设置 `VITE_MODEL_BASE_URL_MS`（设置后优先走自己的仓库）。

9. 点击 **Save and Deploy**

### 步骤 3：等待部署完成

- 构建时间：约 3-5 分钟
- 部署完成后会显示：`https://onnx-apps.pages.dev`

---

## 方式 2：手动上传部署

### 步骤 1：构建

```bash
# 构建整个站点（枢纽首页 + ONNX SPA + PDF 工具箱）
bash scripts/build-site.sh

# 检查构建产物
ls dist/
```

应该看到：`index.html`（枢纽首页）、`onnx/`、`pdftools/`、`_headers`。

### 步骤 2：上传

1. 访问 [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. 点击 **Workers & Pages**
3. 点击 **Create application**
4. 选择 **Pages** → **Upload Assets**
5. 上传整个 `dist/` 文件夹
6. 部署完成

---

## ✅ 部署后检查

### 测试清单

- [ ] 访问应用主页
- [ ] 测试 RMBG（背景移除）
- [ ] 测试 MIGAN（图像修复）
- [ ] 测试 Whisper（语音识别）
- [ ] 检查浏览器控制台（无错误）
- [ ] 验证模型从 Hugging Face 加载

---

## 🔧 配置文件说明

### `dist/_headers`（由 `scripts/build-site.sh` 生成）

配置 COOP/COEP 头部以支持 `SharedArrayBuffer`，**只作用于 `/onnx/*`**：

```
/onnx/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

枢纽首页和 PDF 工具不加 COOP/COEP（PDF 工具的全部资源均为同源，不受影响）。
不要在 `tools/onnx/public/` 里再放一份 `_headers`——根 `_headers` 是唯一的来源。

### `wrangler.toml.example`

Cloudflare Workers 配置示例（可选）

### `.env`

环境变量配置：

```bash
VITE_MODEL_BASE_URL=https://huggingface.co/ryanli123/onnx/resolve/main
# 备用通道（可选）：自己的 ModelScope 仓库基址 + 通道顺序
# VITE_MODEL_BASE_URL_MS=https://modelscope.cn/models/<用户名>/<仓库名>/resolve/master
# VITE_MODEL_CHANNELS=hf,ms
```

---

## 📦 模型上传到 ModelScope（备用通道，可选）

RMBG / MI-GAN / Real-ESRGAN 已有公开镜像接进备用通道（见上文），不上传
也能用。上传到自己的仓库是可选项，好处有两个：一是不依赖第三方仓库，
二是图像增强可以继续用 5MB 的小模型，而不是公开镜像里 67MB 的 x4plus。

1. 在 [modelscope.cn](https://modelscope.cn/) 新建一个模型仓库（例如 `<用户名>/onnx`），
   保持与 Hugging Face 仓库相同的文件布局：
   - `rmbg_quantized.ort`（去背景，约 45MB）
   - `migan_pipeline_v2.ort`（图像修复，约 28MB）
   - `RealESR_Gx4_fp16.ort`（图像增强，约 5MB）
   - `bge-small-zh-v1.5/model_int8.ort`（可选；BGE 已有 Xenova 公开镜像）
2. 上传方式（二选一）：
   - 网页：仓库页面 → Files → Add file → Upload files
   - 命令行：`pip install modelscope` 后 `modelscope upload <用户名>/<仓库名> <本地文件> <仓库内路径>`
3. 在 Cloudflare Pages 设置 `VITE_MODEL_BASE_URL_MS=https://modelscope.cn/models/<用户名>/<仓库名>/resolve/master`
   （分支用 `master`；若你的仓库默认分支是 `main`，则把 `master` 改为 `main`），
   然后重新部署。
4. 验证：浏览器打开任一工具，断掉 Hugging Face（或直接把 `VITE_MODEL_CHANNELS`
   临时设为 `ms,hf`），确认模型仍能加载。

---

## 📚 详细文档

查看完整部署指南：[CLOUDFLARE_PAGES_DEPLOYMENT.md](./CLOUDFLARE_PAGES_DEPLOYMENT.md)

---

## 🆘 需要帮助？

- [Cloudflare Pages 文档](https://developers.cloudflare.com/pages/)
- [部署常见问题](https://developers.cloudflare.com/pages/platform/troubleshooting/)
- [GitHub Issues](https://github.com/ryanlq/onnx-apps/issues)
