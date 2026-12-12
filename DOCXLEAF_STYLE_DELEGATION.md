# 委托文档：docxleaf-wasm 样式保真度改进

## 项目背景

`docxleaf-wasm` 是本仓库 PDF 工坊中多条工具链的核心引擎：

```
PDF → hmyf (PDF→DOCX) → docxleaf-wasm (DOCX→Markdown / DOCX→AST) → 用户
DOCX → docxleaf-wasm (DOCX→AST) → HTML 渲染 → dompdf.js (HTML→PDF) → 用户
```

- 仓库：https://github.com/ryanlq/docxleaf-wasm
- 本仓库 vendor 路径：`tools/pdftools/vendor/docxleaf/`
- 调用点：
  - `tools/pdftools/assets/tools/pdf2md.js` → `dl.docx_to_markdown_with_options(docx, {})`
  - `tools/pdftools/assets/tools/docx2pdf.js` → `dl.docx_to_ast(docx)` → 自定义 HTML 渲染器 → dompdf.js

## 问题描述

### 1. 样式信息严重缺失

当前 `docxleaf` 的 AST 只携带极少量的文本样式：

```rust
pub struct TextStyle {
    pub bold: bool,
    pub italic: bool,
    pub strike: bool,
    pub underline: bool,
    pub highlight: bool,
    pub vertical: Vertical,   // Baseline / Superscript / Subscript
    pub caps: bool,
    pub small_caps: bool,
    pub code: bool,
}
```

`Paragraph` 只有 `role` 和 `inlines`，无对齐、间距、缩进等段落属性。

`Table`/`Cell` 只有 `rows`/`columns`/`rows`（rowspan），无列宽、内边距、边框、底纹。

`Section` 有 `titlePage`/`headers`/`footers`/`start`，无页面尺寸、页边距、方向。

**后果**：
- DOCX→PDF 转换时，所有字体、字号、颜色、对齐、间距、页边距全部丢失，输出 PDF 只保留基本结构（标题/段落/表格/粗斜体）
- DOCX→Markdown 转换时，无法输出对齐、颜色等信息
- 用户反馈："word的样式全部丢失"

### 2. 样式继承未解析

DOCX 的样式系统基于继承：段落样式（`w:pStyle`）引用命名样式（如 "Heading 1"、"Normal"），命名样式定义了字体、字号、颜色、间距等。当前 docxleaf 的 `Role` 枚举（Heading/Title/Quote/Code 等）是通过样式名匹配推断的，但样式定义中的具体格式属性（如 Heading 1 的字号 16pt、颜色 #2E5496）没有被提取。

### 3. 直接格式（Direct Formatting）未提取

除了样式继承，DOCX 还支持直接格式（`w:rPr`/`w:pPr` 中的 `w:sz`、`w:color`、`w:rFonts`、`w:jc` 等）。这些属性当前完全被忽略。

## 改进需求

### A. 扩展 TextStyle（Run 级别）

```rust
pub struct TextStyle {
    // 现有字段保持不变
    pub bold: bool,
    pub italic: bool,
    pub strike: bool,
    pub underline: bool,
    pub highlight: bool,
    pub vertical: Vertical,
    pub caps: bool,
    pub small_caps: bool,
    pub code: bool,

    // 新增字段
    /// 字号（半点，如 24 = 12pt）。None 表示继承样式默认值。
    pub font_size: Option<u32>,
    /// 字体族名称。None 表示继承。
    pub font_family: Option<String>,
    /// 文本颜色（十六进制，如 "#FF0000"）。None 表示默认（通常是黑色）。
    pub color: Option<String>,
    /// 背景色/底纹（十六进制）。None 表示无底纹。
    pub shading: Option<String>,
    /// 字间距（twips）。None 表示默认。
    pub letter_spacing: Option<i32>,
}
```

### B. 扩展 Paragraph（段落级别）

```rust
pub struct Paragraph {
    pub role: Role,
    pub inlines: Vec<Inline>,

    // 新增字段
    /// 段落对齐方式。
    pub alignment: Alignment,
    /// 段前间距（twips）。
    pub space_before: Option<u32>,
    /// 段后间距（twips）。
    pub space_after: Option<u32>,
    /// 行高（twips，或百分比）。None 表示默认。
    pub line_height: Option<u32>,
    /// 左缩进（twips）。
    pub indent_left: Option<u32>,
    /// 右缩进（twips）。
    pub indent_right: Option<u32>,
    /// 首行缩进（twips，可为负值表示悬挂缩进）。
    pub indent_first_line: Option<i32>,
}

pub enum Alignment {
    Left,       // 默认
    Center,
    Right,
    Justify,
    Distribute,
}
```

### C. 扩展 Table / Cell / Row

```rust
pub struct Table {
    pub rows: Vec<Row>,
    // 新增
    /// 表格整体宽度（twips 或百分比）。None 表示自动。
    pub width: Option<u32>,
    /// 表格对齐。
    pub alignment: Option<Alignment>,
    /// 单元格默认内边距（twips）。
    pub cell_margin: Option<u32>,
}

pub struct Row {
    pub cells: Vec<Cell>,
    // 新增
    /// 行高（twips）。None 表示自动。
    pub height: Option<u32>,
    /// 是否为表头行（重复显示）。
    pub is_header: bool,
}

pub struct Cell {
    pub blocks: Vec<Block>,
    pub columns: u32,
    pub rows: u32,
    // 新增
    /// 单元格宽度（twips）。
    pub width: Option<u32>,
    /// 单元格内边距（twips）。None 表示继承表格默认。
    pub padding: Option<u32>,
    /// 单元格底纹（十六进制）。
    pub shading: Option<String>,
    /// 单元格垂直对齐。
    pub vertical_align: Option<VerticalAlign>,
}

pub enum VerticalAlign {
    Top,
    Center,
    Bottom,
}
```

### D. 扩展 Section（页面级别）

```rust
pub struct Section {
    pub titlePage: bool,
    pub headers: HashMap<...>,  // 现有
    pub footers: HashMap<...>,  // 现有
    pub start: String,          // 现有

    // 新增
    /// 页面宽度（twips）。
    pub page_width: Option<u32>,
    /// 页面高度（twips）。
    pub page_height: Option<u32>,
    /// 页边距（twips）。
    pub margin_top: Option<u32>,
    pub margin_bottom: Option<u32>,
    pub margin_left: Option<u32>,
    pub margin_right: Option<u32>,
    /// 页面方向。
    pub orientation: Option<Orientation>,
}

pub enum Orientation {
    Portrait,   // 默认
    Landscape,
}
```

### E. 样式解析策略

1. **读取 styles.xml**：解析 `word/styles.xml` 中的命名样式，建立样式名→格式属性映射
2. **样式继承链**：处理 `w:basedOn` 继承，合并父样式属性
3. **直接格式优先**：`w:rPr`/`w:pPr` 中的属性覆盖样式继承的属性
4. **默认样式**：`w:docDefaults` 提供文档默认字体/字号
5. **主题颜色**：`w:color w:val="accent1"` 等主题颜色引用需要解析 `word/theme/theme1.xml`

### F. 向后兼容

- 所有新增字段使用 `Option<T>` 或带默认值的枚举，确保旧代码仍能编译
- `docx_to_markdown` 和 `docx_to_markdown_with_options` 保持现有行为（Markdown 不输出样式信息，或可选输出）
- `docx_to_ast` 返回的 JSON 中新增字段为可选（serde `skip_serializing_if = "Option::is_none"`）
- 现有 897+ 测试应继续通过

### G. Markdown 输出（可选增强）

建议在 `MarkdownOptions` 中增加 `include_styles: bool` 选项（默认 false），当开启时：
- 输出 HTML 标签或内联样式：`<span style="color:#FF0000;font-size:14pt">文本</span>`
- 或输出 Markdown 扩展语法（如 `==highlight==`）

默认 false 保持当前纯文本行为。

## 使用场景

### 场景 1：DOCX→PDF（本仓库 docx2pdf.js）

当前：AST → HTML 渲染器只读 bold/italic，输出无样式
改进后：AST 包含完整样式 → HTML 渲染器输出 `<span style="font-size:14pt;color:#2E5496">` 等 → dompdf.js 渲染保真 PDF

### 场景 2：DOCX→Markdown（本仓库 pdf2md.js）

当前：纯文本 Markdown，无样式信息
改进后：可选输出内联 HTML 样式，或保持纯文本（默认）

### 场景 3：DOCX→HTML（未来可能）

当前：无此功能
改进后：`docx_to_html(bytes, options)` → 完整保真 HTML

## 验收标准

1. 使用一个包含以下元素的测试 DOCX：
   - 标题（Heading 1/2，不同字号/颜色）
   - 正文（不同字体、字号、颜色、对齐）
   - 表格（不同列宽、底纹、边框）
   - 段落间距和缩进
   - 页面设置（A4/Letter、页边距）

2. `docx_to_ast` 输出的 JSON 包含新增的样式字段，值与 DOCX 源文件一致

3. 现有 897+ 测试继续通过

4. WASM 体积增加不超过 200KB（当前 ~1MB）

## 优先级

| 优先级 | 改进项 | 影响 |
|---|---|---|
| P0 | Run 级别：font_size, color, font_family | 文本基本样式 |
| P0 | Paragraph 级别：alignment, space_before/after | 段落布局 |
| P1 | 样式继承解析（w:basedOn, w:docDefaults） | 样式准确性 |
| P1 | Table/Cell：width, shading, padding | 表格保真 |
| P1 | Section：page_width/height, margins, orientation | 页面设置 |
| P2 | 主题颜色解析 | 颜色准确性 |
| P2 | 直接格式 vs 样式继承的优先级 | 边缘情况 |
| P3 | Markdown 可选样式输出 | 可选增强 |

## 联系

本委托文档由 `onnx-apps` 项目维护者提供。改进完成后，请通知本项目更新 `tools/pdftools/vendor/docxleaf/` 中的 WASM 文件，以便 `docx2pdf` 工具利用新增样式信息。
EOF
echo "written"