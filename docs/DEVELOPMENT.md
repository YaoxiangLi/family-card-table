# 开发与验收

Node 20.20.2 或 Node 22。项目入口为 src/main.tsx。npm install 后用 npm run dev 开发，npm run build 生成 dist，npm run preview 检查发行构建。页面、图标、Worker 和邀请链接共享 /family-card-table/ 前缀。

## 分阶段交付记录

| 阶段 | 主要文件 | 验证与状态 |
| --- | --- | --- |
| 0 工作区 | package.json、.gitignore、.env.example | 初始目录没有应用源码或有效 Git 元数据。Node 20.20.2、npm 11.15.0。 |
| 1 界面 | src/app、src/features/Home.tsx、src/components、src/styles、src/i18n | 中文默认、语言持久化、响应式入口、设置、选牌和排序已编写。首次 build 因无法安装项目依赖而退出。 |
| 2 斗地主 | src/games/doudizhu、src/features/Practice.tsx、src/features/Table.tsx | 纯引擎实跑至结算。检查十四种牌型、等价物理动作、叫分与抢地主、过牌、春天和倍数。 |
| 3 双升 | src/games/tractor、docs/TRACTOR_RULES.md | 纯引擎实跑至结算。检查亮反主、跟牌结构、毙牌、平手、抠底、换庄、升级和过 A。 |
| 4 AI | src/ai、src/workers、scripts/benchmark.ts | 规则、观察、策略、Worker 源码通过独立 TypeScript 严格检查。96 局 Node 自动对战详见 BENCHMARK.md。 |
| 5 联机 | src/multiplayer、src/features/Room.tsx、firebase/database.rules.json | 已编写匿名登录、加入、配对、私有视图、请求串行化、去重、连接状态和托管。尚待 Emulator 和多手机联机验收。 |
| 6 测试与部署 | tests、playwright.config.ts、.github/workflows、public/manifest.json | CI、Pages 发布工作流及浏览器测试已编写。工作区没有已部署站点。 |

## 本次可复验的结果

规则套件的 39 项检查由系统 Babel 转译后通过 Node 自带的 test runner 执行，39 通过、0 失败。同一份规则用例也注册到 Vitest。包含 100 手牌的全子集比对与 500 个种子的发牌、跟牌检查。另有依赖 fast-check 的随机属性测试等待运行。系统附带的 TypeScript 5.8.3 单独检查纯规则、策略与 Worker 模块通过。Babel 可以解析项目全部 TS/TSX 源码。

| 命令 | 本次工作区结果 |
| --- | --- |
| npm install | registry.npmjs.org 无法解析，EAI_AGAIN。离线缓存缺少 @firebase/rules-unit-testing 等包，ENOTCACHED。未生成依赖锁。 |
| npm run lint | 系统 ESLint 6.4 无法加载项目的 ESLint 9 flat config。 |
| npm run typecheck / npm run build | 项目 tsc 尚未安装，未生成 dist。 |
| npm test | 项目 vitest 尚未安装。 |
| npm run test:firebase | firebase-tools 尚未安装，规则尚未在 Emulator 中执行。 |
| npm run test:e2e | 项目 Playwright CLI 尚未安装。另行尝试启动缓存的 Chromium 时，浏览器沙箱初始化返回 Operation not permitted。 |
| GitHub Actions / Pages | 尚无可用 Git 远端，未触发 CI 或发布。 |

## 接受家庭试用前

在可访问 npm 的环境执行 npm install，保存其生成的 package-lock.json，依次运行 lint、typecheck、test、build、test:firebase。安装 Chromium 和 WebKit 后运行 Playwright。本地完整模拟器 E2E 流程及 Vite 环境变量见 .github/workflows/deploy.yml。

浏览器套件覆盖语言持久化、360/375/390/430/768/1200 宽度、两种单人牌局、真人和 AI 混合、四真人完整双升、同 UID 刷新、托管交还及房主离线恢复。iPhone 和 Android 的 Playwright profile 模拟屏幕与浏览器环境。真机请分别在 Safari、Chrome 检查键盘弹出、底部安全区、横滑手牌、长按连续选牌、锁屏重连、房主恢复、托管交还及扫码邀请。联机设置和 Pages 配置见 FIREBASE_SETUP.md。
