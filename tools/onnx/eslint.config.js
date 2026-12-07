import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  // ---- 冻结区 / 有意保留的写法：只关掉列出的规则，不做全局放宽 ----
  // 1) 冻结区（adapters / onnxWorkerManager / 手写 d.ts / vite-env）：
  //    这些文件在本次重构中不允许改动，其 any / @ts-ignore 属于既有实现。
  {
    files: [
      'src/adapters/**/*.ts',
      'src/utils/onnxWorkerManager.ts',
      'src/types/**/*.d.ts',
      'src/vite-env.d.ts',
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
    },
  },
  // 2) textProcessing.ts 的章节标题正则里有字符类内多余转义（\: \. \-）。
  //    删除转义虽然等价，但会影响章节切分这一核心行为，故保留原正则、只关规则。
  {
    files: ['src/utils/textProcessing.ts'],
    rules: {
      'no-useless-escape': 'off',
    },
  },
  // 3) indexedDBStorage.ts 的 chapters 字段为 any[]：改为具体类型会外溢到
  //    reader 的存取行为，收益不足以抵消风险，故保留原类型、只关规则。
  {
    files: ['src/utils/indexedDBStorage.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
])
