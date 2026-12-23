# 素笺 Dossier · 插件开发接口说明书 (v1.0)

## 1. 运行方式
- 新功能写成单个自包含 JS 文件，放入 `./modules/模块名.js`，在 `index.html` 底部用 `<script src="./modules/模块名.js?v=1"></script>` 引入。
- 样式用 `DossierBus.mountStyle(id, css)` 注入，界面 DOM 用 `DossierBus.mountHtml(id, html)` 挂载。
- 存储统一使用 `DossierBus.core.db.save('dossier_xxx', data)` / `get('dossier_xxx')`（IndexedDB 15GB，前缀 `dossier_` 自动被「溯影」全量备份打包）。

## 2. 主题与设计规范
- 默认浅色新中式 / ins 极简线条风格，自动适配白昼/暗夜：`html[data-ui-theme="night"]`（复用 `--tech-wall-base`、`--tech-wall-bg`、`--tech-wall-surface`、`--tech-ink`、`--tech-ink-muted`、`--tech-accent-bg`、`--tech-accent-fg`）。
- 全屏覆盖层 z-index 建议 `1058`，关闭时调用 `DossierBus.core.setDockVisible(true)`（打开时传 `false`）。

## 3. 全员联动总线 API (`window.DossierBus`)
- `DossierBus.registerMessageType(type, { renderCard(msg, scope), quoteText(msg), previewText(msg), toastText(msg) })`
  → 注册后自动打通单聊/群聊卡片渲染、名录预览、顶部弹条与长按引用。
- `DossierBus.registerPromptHook(({ targetCharId, isGroup, sysText, payload }) => string)`
  → 自动向单聊/群聊 AI 注入新功能背景或新指令说明。
- `DossierBus.registerReplyTag(['TAG名', '中文别名'], { onParse(inner), onDeliver(burst, charId) })`
  → 自动解析 AI 主动发出的 `[TAG:内容]` 并回写新功能与单聊气泡。
- `DossierBus.registerCharCleanup(async (charId) => {})` → 角色销毁时自动清理数据。
- `DossierBus.registerOverlay(id, closeFn)` → 顶部弹条跳转单聊时自动关闭插件界面。

## 4. 可用主系统能力 (`DossierBus.core`)
- `db` (`DossierDB`), `getCharacters()`, `getCharacter(id)`, `getCharName(id)`, `getPersona(charId)`, `getTheme()`, `isCharBlocked(charId)`
- `getChatHistory(charId, limit)`, `getMemories(charId, hist)`, `getWorldbook(charId, hist)`, `getGroups()`
- `pushToSingleChat(charId, msgObj)`, `pushToGroupChat(groupId, msgObj)`, `openSingleChat(id)`, `openGroupChat(id)`
- `callLLM(sysPrompt, userPrompt, { model, minTokens, messages })`

## 5. 现有预留入口位置
- 主页 2x2 矩阵第 3/4 格「待开发」；2D 雅室与 3D 剑兰「连理 // SPACE」「留白 // PENDING」。
