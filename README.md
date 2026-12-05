# 牌桌 · Family Card Table

手机优先的亲友牌桌。打开后选斗地主或双升，可以单人练习，也可以通过房间号或二维码邀人。默认简体中文，支持英语。

```sh
npm install
npm run dev
```

打开终端给出的 /family-card-table/ 地址。单人练习无需 Firebase 配置。亲友联机需要启用匿名登录、部署 RTDB 规则并设置 Vite 环境变量。

- [开发与验收](docs/DEVELOPMENT.md)
- [Firebase 和 GitHub Pages 配置](docs/FIREBASE_SETUP.md)
- [系统架构](docs/ARCHITECTURE.md)
- [斗地主](docs/GAME_RULES.md) · [双升家庭规则](docs/TRACTOR_RULES.md)
- [AI 设计](docs/AI_DESIGN.md) · [基准实测](docs/BENCHMARK.md)
