# 启用亲友联机

1. 在 Firebase Console 创建项目并添加 Web 应用。打开 Authentication → Sign-in method，启用 Anonymous。把自己的 Pages 域名加入 Authorized domains。
2. 创建 Realtime Database，记下与区域对应的数据库 URL。在项目根目录运行 `npm install`。先用 `npm run test:firebase` 验证数据库规则，再运行 `npx firebase login` 和 `npx firebase deploy --only database --project YOUR_PROJECT_ID`。
3. 将根目录的 .env.example 复制为 .env.local，填入 Firebase Web 应用设置里的六项值，重启 Vite。配置会随前端一起发布；访问控制由 Firebase Rules 提供。
4. 将同样六个变量写入 GitHub 仓库 Settings → Secrets and variables → Actions → Variables。Pages 的 Source 选择 GitHub Actions，推送 main。部署工作流只上传 dist。
5. 在不同手机打开同一邀请链接，各自匿名登录并准备。房主保持页面打开。切到后台时手机系统可能暂停其 JavaScript；返回后继续。
6. 真机验收时检查多个标签页、手机锁屏、房主断网、客人刷新与托管交还。清理浏览器数据或更换设备可能得到新 UID。

Emulator 本地使用 demo-family-table 项目、RTDB 9000、Auth 9099。CI 工作流包含完整命令及模拟器环境变量。生产部署不要设置 VITE_USE_EMULATOR。练习模式无需创建 Firebase 项目。

[匿名身份验证](https://firebase.google.com/docs/auth/web/anonymous-auth) · [RTDB 安全规则](https://firebase.google.com/docs/database/security) · [逐连接 presence](https://firebase.google.com/docs/database/web/offline-capabilities) · [Vite 静态部署](https://vite.dev/guide/static-deploy)

若旧房间可以创建、唯独象棋被拒绝，请在 Realtime Database → Rules 对照最新仓库规则。meta/game 白名单应包含 xiangqi，board/seats 接受两人棋桌，actionType 接受 move。发布完整规则后用两个独立浏览器身份验证开房、加入和轮流走棋。GitHub Pages 工作流只部署网页，不修改生产 Firebase 权限。

新版练习观战使用四位数字房间号和房间下的 broadcast 节点。更新网页后，在 Realtime Database → Rules 发布同一版本的 firebase/database.rules.json，才能创建新号并同步练习局面。

发布安全规则后可以在 GitHub Actions 打开「牌桌」→ Run workflow，在 main 上勾选「仅检查正式站 Firebase 房间」。它使用 Pages 相同的 Web 配置，在生产库创建约 35 秒有效的测试房间，以另一匿名身份提交加入请求，然后清理该房间和测试账号。也可使用已登录项目的 Firebase CLI 在仓库根目录执行 `firebase deploy --only database --project family-card-table`。
