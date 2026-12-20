# BNB Chain Privacy Hackathon 参赛核对表

2026-12-19 初查，**北京时间 2026-12-20 复核**。范围仅限 2026 年 12 月开赛的线上赛。日期依据 [BNB Chain 12 月 15 日公告](https://www.bnbchain.org/en/blog/introducing-the-bnb-chain-privacy-hackathon-with-65-000-in-base-prizes)，九个赛道的要求和评分依据 [HackQuest 当届赛事页的 Prizes & Judging、Schedule 和 Resource](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)。下文的「取舍」记录选题时的工程判断，无法据此预测获奖率。

**已完成 HackQuest 报名，作品尚未提交。目标赛道为 Four.meme · Private Moves, Public Memes。** 赛道明确列出匿名证明社区资格的用例，允许测试资产。隐私、生态、创新合占暂定分数的 75%。截至复核，待确认项包括模拟环节的最终资格、赛道独立截止时间，以及合作方表单是否另须提交。报名成功不代表赛道资格或项目获批。

## 日期与入口

| 节点 | UTC | 北京时间（UTC+8） |
| --- | --- | --- |
| 开始注册及交件 | 2026-12-15 12:00 | 2026-12-15 20:00 |
| Zama 开发者答疑 | 2026-12-22 10:00 | 2026-12-22 18:00 |
| HackQuest 注册和总提交截止 | 2027-01-15 23:59 | **2027-01-16 07:59** |
| 主办方评审结束 | 2027-01-22 23:59 | 2027-01-23 07:59 |

HackQuest 将最后一个时间标为奖励公布，BNB Chain 公告将之列为评审结束，并说明决赛演示及获奖公布在 1 月 22 日之后，确切时间另告。按后者保留待定状态。基础奖池合计 65,000 美元，实际分配可能调整。

**各赛道的独立期限需分别核对。** Zama 明列与总截止一致。Four.meme 明列独立期限待定。其余七个赛道在本次核对的赛事页中未另列时间。表中的「总窗口」表示按总截止规划并在提交前再查各自指南，仍可能有更早的合作方截止时间。主办方与赛事资源页都指向 [BNB Hackers 官方群](https://t.me/+MhiOLT0YUnlmNWFk)。此次只核对公开邀请页，未加入群聊或读取置顶消息。若后续明确要求双交，应分别满足各自截止时间。

## 资格与公开范围

- **交件。** [HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) 统一要求四个可用链接，分别指向代码库、产品网站、介绍产品的 X 帖和视频演示。还须满足所选赛道要求。未见指定的统一开源许可证、X 标签或视频平台。公开赛事页没有给出完整地区限制、团队人数、跨赛道重复投稿或独立真人测试要求。不能由此推定个人必然适格。
- **账号和领奖。** [HackQuest 服务条款](https://www.hackquest.io/terms-of-service)（2026-07-13 版）要求账号资料真实、准确、及时更新。年龄条款列出年满 18 岁、达到所在司法辖区成年年龄，或当地法律允许时取得监护人明确同意。发奖涉及反女巫等合规检查，在法律要求时可能核验身份或筛查制裁名单。不要将一次技术试点的五个席位申报为五名参与者。
- **既有成果和权利。** 同一条款的 Hackathon Operations and Developer Competitions 部分明确，抄袭、未披露旧作、违反开源许可或使用恶意代码会导致取消资格。Four.meme 要求交代已有成果和本次新增内容。披露 [参考工作](PRIOR-ART.md)、[许可与署名](ATTRIBUTION.md)、开工日期、测试数据来源及 AI 辅助范围。未找到统一 AI 声明格式。条款默认原创权利归作者，交件时会授权平台及指定联合主办方、赞助商在全球范围非独占、免版税地审阅、测试、评判及公开展示作品，赛事专门规则可能另有约定。
- **信息可见性。** [HackQuest 隐私政策](https://www.hackquest.io/privacy-policy)（2026-07-13 版）说明注册活动后资料及提交详情会分享给相应联合主办方、赞助商和评委。不要据此推断报名姓名必然公开或必然保密。Canary 的 [WATCH 测试网部署](WATCH.md) 可追溯至部署地址，公开作品可能关联参赛身份。对外材料不含报名联系方式、私人回执、操作台数据库、凭证秘密或账户信息。源码、网站与视频已获发布授权，X 帖和正式交件需本人另行确认。

## 九赛道决策表

各行还须叠加通用四链接。无数字的分项在赛事页未公布数值权重，不能自行等分。金额为对应赛道总额。

| 赛道与技术资料 | 金额及期限 | 必需的核心流程和额外交付 | 评审要点 | 取舍 |
| --- | --- | --- | --- | --- |
| [NEAR Intents](https://docs.near-intents.org/) | $10,000，总窗口 | 机密智能体、DeFi、支付三选一，在核心流程使用 confidential intents 并演示保密价值 | 原创性、明确真实用户和用途、生产就绪度 | 仅本地意图示例较难证明已接入执行流程 |
| [Zama](https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain) · [协议与网络](https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc) | 10,000 cUSDT，明确同总截止 | 在 BSC 测试网实际部署 Zama FHE 应用并提供在线演示、合约及前端源码、文档、3 分钟视频、X 串文或文章 | 用例、保密设计与解密权限、完整功能、体验、主网上线准备 | 需测试网交易和公开部署 |
| [Shielded Labs × NoirWallet](https://github.com/NoirWallet/zcash-wallet-adapter) | $10,000，总窗口 | 与 BNB Chain 有实质关联的可核验 ZEC 流程。原生 ZEC 和该适配器受鼓励，也接受兼容方案。可访问演示或复现步骤、GitHub 集成说明、适用时提供交易哈希等证据，说明问题、价值与新增能力 | 功能、ZEC 采用、BNB 生态价值、体验、推广潜力 | 缺少可验证的跨生态流程证据时说服力弱 |
| [AnomaPay](https://docs.anoma.net/anoma-pay-introduction) · [SDK](https://docs.anoma.net/sdk-overview) | $10,000，总窗口 | 用 AnomaPay 改善隐私使用或理解，允许技术、LLM 辅助和非代码项目 | 暂定为集成或采用、用户价值、易用性、成品质量，技术深度加分 | 可做无交易教程，较难同时展示本项目的隐私验证深度 |
| [Nym](https://nym.com/docs/developers/mix-fetch) · [路由核验](https://nym.com/docs/developers/integrating) | $10,000，总窗口 | BNB 钱包、应用或代理实际走混合网络。逐项列出出站流量和明网例外，比较回显 IP，展示防绕过检查，至少三种真实流程比较延迟。排除网格交易、MEV 敏感交换、大批上传、B402 商家至中介流量和链上地址隐私 | 覆盖 30%、报告 25%、端到端功能 25%、BNB 技术栈 20% | 需要实际网络出口和源 IP 测试，离线复现能力有限 |
| [Flap](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch) · [示例](https://github.com/flap-sh/FlapPoolLaunchVaultExample) | $5,000，总窗口 | 将隐私机制与 Flap Pool Launch 实际集成，端到端演示原型。详细条件仍初步 | 暂定为集成、隐私、原创与实用、原型可运行 | 有潜力，但需要直接接入发行流程，资格证明用例与 Four.meme 更匹配 |
| [Four.meme](https://openfour.dev/) · [开发文档](https://github.com/four-meme-community/openfour-docs) | $5,000，**独立截止待定** | 展示 BNB 资产交互中的隐私，解释谁可见、谁能核验规则。具体材料见下节 | 暂定为隐私与威胁 30%、生态 25%、创新 20%、执行 15%、体验 10% | 首选。可用测试资产演示真正的隐私验证，另需说明 OpenFour 对接 |
| [Privacy Pools v2](https://docs.privacypools.com/sdk) · [部署](https://docs.privacypools.com/deployments/bnb) | $2,500，总窗口 | 用 v2 TypeScript SDK 做存入、转账、提取、交换或收益之一。在 BNB 主网或测试网演示。公开仓库、安装及演示、已部署合约地址、至多 3 分钟视频和问题、SDK、隐私短文 | 实用性 30%、v2 特性 25%、体验 20%、隐私设计 15%、技术执行 10% | 公开文档所列 BNB 部署为主网，不应假设已具备可用的测试网环境 |
| [Hinkal](https://hinkal.io/docs/choose-your-integration-comparison) · [SDK](https://hinkal.io/docs/hinkal-sdk-hinkal-sdk) | $2,500，总窗口 | 通过 SDK、API、WaaS 或 MCP 在 BNB 主网完成端到端私密交易，展示完整过程、用户问题、接入方式与隐藏细节 | 暂定为实用性、主网完整集成、隐私、可用性 | 必须走主网交易，超出授权 |

[Zama 12 月 15 日公告](https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain)另列 10,000 cUSDT 社区加奖池。须曾提交过 Zama Developer Program 作品，以相同 GitHub 账号、集成 Zama 协议并赢得本届任一赛道。未核实本项目满足这些条件，不计入基础奖池。

## Four.meme 提交前复核

1. **确认通道和日期。** [HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) 列出 [合作方表单](https://forms.gle/PHLkDp7UPaMd7tog8)、[OpenFour Builder Guide](https://app.notion.com/p/OpenFour-Builder-Guide-41c82432581b808f939ec82bfda3b890) 和 [开发者公告](https://x.com/openfour_dev/status/2114977125715554408)，并要求遵循主办方最终指示。12 月 20 日短链仍跳转至 [Google Forms](https://docs.google.com/forms/d/e/1FAIpQLSfaACVqvw1RXe2Zzady5fI8pS6frn8vicGlPu_FlLTW-rs3IQ/viewform)。三处正文均未能独立读全，表单字段、双交通道和独立截止均待确认。表单不能替代 HackQuest。奖金暂列第一名 $3,000、第二名 $2,000。
2. **核实模拟资格。** 赛道要求使用合成数据或测试资产，无须主网部署或购币。明确标注的模拟方案仍取决于最终规则。Canary 的 WATCH 合约部署与五席分配来自 BSC 测试网。MORE 的发行记录来自第三方 OpenFour 分叉。卡片在浏览器执行真实验证，选择由一人模拟，举报留在链下。没有五名真人持有者证据，不能声称已接入官方线上服务。
3. **交代生态接入。** 直接接入受鼓励，应给出与 OpenFour 和 BNB Chain 的可信衔接。[官方站](https://openfour.dev/) 链接的 [集成指南](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md) 推荐按网络配置 Registry，由 `openFourCore()` 解析 Core，按 `TokenCreated` 的来源和 `presetId` 核查发行，业务 API 的 `templateId` 与链上 `presetId` 对应。见 [Canary 的接入边界](OPENFOUR.md) 与 [组件接口](BOOST.md)。自定义模块另查 [开发指南](https://github.com/four-meme-community/openfour-docs/blob/main/docs/developer-guide.md)。[BSC RPC 文档](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) 供核对网络。技术指南不替代赛事条款。
4. **备齐四链接及补充材料。** 团队与项目详情、目标用户、痛点和生态价值，附许可证、归属声明和复现步骤的可访问源码，运行原型，2–3 分钟真实操作演示。文档须覆盖架构、隐私边界、测试、局限、滥用风险、下一里程碑及已有成果与原创增量。
5. **让评委能独立判断。** 建议演示一条通过和至少一条失败路径，展示公开数据与秘密输入的差别、观察者仍能推断什么、如何复核失败原因。公开前用无登录环境逐个检查链接。以上为项目验收建议。

### 规则未更新时可向主办方确认的问题

以下英文草稿尚未发送，不含个人信息、合约地址或私密数据。

> For the Four.meme track, is the partner Google Form required in addition to HackQuest? Is there a separate submission deadline in UTC? Our prototype verifies a real OpenFour fork launch and five test-asset allocations on BSC testnet. One operator controls the five credentials and simulates the choices. The browser generates and verifies real proofs. Does this meet the track requirements if we disclose those limits in the app, video and README?
