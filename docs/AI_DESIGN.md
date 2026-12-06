# 策略与评估

默认「无敌」档在本地协调器或联机房主的 Worker 内读取实际牌局，以阵营为单位做限时、逐层加深的 alpha-beta 搜索。候选按启发式筛选，超时时沿用上一完整深度的合法动作。叫分也考虑底牌与对手牌力。玩家提示、普通和强力档沿用玩家视角。

玩家视角策略的决策入口为 chooseAction(observation, difficulty, ...)。普通策略评估候选动作，斗地主考虑剩余孤张、组合长度、控牌成本、炸弹、队友上手和敌家报单。双升考虑当前墩赢家、计分牌和主牌成本；扣底倾向留对、保主、减少短门。跟长拖拉机时抽取多组满足最大结构要求的跟法，避免为选一个响应而列举大量补牌。

强力从未知的实体牌集合抽样，考虑已出牌、本人手牌、手数、已亮明的牌和公开暴露的缺门。每种候选按基本策略向后推演，以团队结果和分数衡量收益。低手数残局延长推演。预算在推演步之间检查，一次合法动作生成仍可能超过目标毫秒数。Worker 可被终止，React 不承担策略搜索。当前实现是确定化抽样加短程 rollout；策略强度由对照实验衡量。

DouZero 把合法动作的编码和自我对战结合起来。ShengJi+ 针对双升研究团队奖励及隐藏信息。两者的训练程序依赖 Python 生态。浏览器接入还需确认每份权重的授权、转换可用性、观测与本项目规则的对应、数值一致性、模型体积及手机推理延迟。当前使用自研 TypeScript 策略，未打包任何外部模型权重。

[DouZero 论文](https://proceedings.mlr.press/v139/zha21a.html) · [DouZero 实现](https://github.com/kwai/DouZero) · [ShengJi+ Berkeley 报告](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2023/EECS-2023-127.pdf) · [ShengJi+ 实现](https://github.com/TheMoon2000/shengji_plus)

执行 npm run benchmark:doudizhu 或 npm run benchmark:tractor。额外参数指定每个基线的局数，例如 npm run benchmark:tractor -- 100。实验使用种子 417 起的连续牌局，轮换受测座位。双升的整队采用受测策略；斗地主受测座位的另外两家均使用基线。为复现动作，benchmark 固定每次四轮抽样，浏览器则使用墙钟预算。报告逐局记录角色、分数、升级数、决策数、决策耗时和非法动作。基线版本可固化后用于策略回归。

可把旧版本连同依赖留在另一份 checkout 中，用第三个脚本参数指定其 policy.ts。例如 `npm run benchmark:tractor -- 100 ../previous/src/ai/policy.ts`。旧模块须导出兼容的 chooseAction 接口。首版目前只有随机与基础策略对照数据。随机基线均匀选取规则生成的动作，扣底均匀抽取八张实体牌。

象棋使用独立 Worker 搜索分支，按双方完全可见的局面进行逐层加深的 negamax 和 alpha-beta 剪枝。前一层的最佳走法优先搜索，吃子按目标价值排序，静态搜索继续检查交换和应将。估值考虑子力、兵卒过河、马的位置与车炮活动。移动设备按硬件并行度缩减时间预算，超时使用已完成深度的走法。回归检查覆盖初始局面三层走法树与一步杀；暂未测定等级分。

中国象棋最高档及双方的「提示」优先调用象棋小巫师 JavaScript 引擎。引擎、开局库和许可证位于 public/engines/xqwlight，独立的经典 Worker 可在静态 Pages 上运行。应用将公开盘面转成 FEN，收到走法后再次按本桌规则校验。引擎无法加载、超时且未返回合法走法时，使用内置最高档搜索。提示只在请求者自己的棋盘标出起点与落点，玩家确认落点才向房间提交行动。尚未进行与其他象棋引擎的等级分对照。

[象棋小巫师上游源码](https://github.com/xqbase/xqwlight/tree/6221733f1f79b3acb44cce6f83dc6100443cb2c9/JavaScript)
