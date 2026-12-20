# Four.meme 试点前核查

核查于 **北京时间 2026-12-19 17:10**（UTC 09:10）。本页仅记录公开资料。没有登录、连接钱包、申领测试币、发送交易、报名、发布或提交。

**当前建议保留本地 ROOM 演练和 OpenFour 测试网只读证据。** 现有公开赛道规则没有要求参赛者自行发行测试币。若为验证真实持有人报名而另做测试网试点，应单独决定是否值得承担公开地址、签名和链上操作。当前的[历史持仓普查](CENSUS.md)发现，样本在毕业区块只有一个正余额且无运行时代码的地址，连三份报告的门槛也达不到。

## 赛道页面实际确认了什么

| 事项 | 公开规则与对 Canary 的影响 |
| --- | --- |
| 测试资产与合成数据 | [HackQuest 当届赛事页](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)的 Four.meme 栏明确使用合成数据或测试资产，无需购买代币或部署主网。清楚标注的模拟方案仍须符合最终规则。未发现要求自行发币、禁止自建测试资产或保证自发测试币一定合格的条款。 |
| OpenFour 接入 | 同一赛道鼓励直接集成，并要求展示可信的 OpenFour 与 BNB Chain 对接路径。既有测试网分叉的公开事件读取、真实合约余额核验与可复现的拒绝路径可作为工程证据。当前没有进入 OpenFour 官方产品、通过平台审核或确认合作。 |
| 提交及权限 | [主办方 12 月 15 日公告](https://www.bnbchain.org/en/blog/introducing-the-bnb-chain-privacy-hackathon-with-65-000-in-base-prizes)要求在 HackQuest 注册、选择赛道并提交代码、产品站、X 介绍帖及视频四个链接。公开页未明确谁可以代表队伍点击提交、是否限队长、团队人数及完整资格条件。不得拿其他赛事的资格条款填补空白。由参赛本人核对账户权限、队友授权、公开范围及最终条款。 |
| 赛道材料 | 补齐项目与团队信息、目标用户及生态价值、可访问且有许可和署名的源码、可复现原型、2–3 分钟演示。披露架构、隐私边界、测试、局限、滥用风险、下一步、既有工作与本次新增内容。模拟部分要在画面和文档里说明。 |
| 截止 | [HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)注册和总交件截止按主办方 UTC 时区换算，为 **北京时间 2027-01-16 07:59**（2027-01-15 23:59 UTC）。Four.meme 独立期限仍为待定，不能假定与总截止一致。 |
| 另交表单 | 赛事页指向[合作方表单](https://forms.gle/PHLkDp7UPaMd7tog8)、[Builder Guide](https://app.notion.com/p/OpenFour-Builder-Guide-41c82432581b808f939ec82bfda3b890)和[开发者公告](https://x.com/openfour_dev/status/2114977125715554408)。表单跳转后超时，Notion 匿名读取只返回网页外壳，X 正文也未能核实。是否双交、独立日期和额外字段仍未知。[OpenFour 官网](https://openfour.dev/)的 [Boost 申请](https://forms.gle/y7MkHHdj7yGVwS5m7)使用另一链接，不可当作参赛入口。 |

[九赛道核对表](RULES.zh.md)保留暂定评审权重。未查到上述赛道条款有新修订。

## 对接和自建测试资产的区别

- **现有本地演练**由 [RoomPass](../contracts/RoomPass.sol) 在内存 EVM 分配不可转移的 ROOM。持有标签由公开承诺派生，报告证明的是在册凭证。未证明有人控制链上钱包。被引用的 [MORE 测试网发行](REAL-LAUNCH.md) 和[两个公开合约的余额证明](BALANCE-PROBE.md)单独核验。
- **自行部署普通测试 ERC-20** 可以用来测试地址余额与报名逻辑。它本身不构成 OpenFour 发行证据，也不能把同一人控制的多个测试地址描述成独立用户。若要公开链上演练，应避免把真实身份、邀请、承诺对应表或举报记录写入公开合约。
- **OpenFour 开发者分叉**有[官方开发工具说明](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/README.md)。开发者可以在本地分叉验证，也可在 BSC 测试网建立自有代理。后者需要测试 BNB 和链上操作，测试创建受分叉 Core 的签名配置约束。分叉拥有者与平台运营方的权限不同。
- **生产平台创建**的[官方集成指南第 6.7 节](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md)要求创建接口返回 Core 认可的参数和签名。平台签名、用户授权、机制上架审核、赛事提交是不同环节。任何一项都不能从另外几项推定。

## 官方免费 tBNB 渠道的条件

以下只讨论 [BSC 测试网，链 ID 97](https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/)。官方 FAQ 说明 tBNB 只用于开发和测试，不具有实际金融价值。免费发放仍可能有申请门槛。

| 渠道 | 已确认的条件 | 隐私与未确认事项 |
| --- | --- | --- |
| [BNB Chain 网页水龙头](https://www.bnbchain.org/en/testnet-faucet) | 页面明确要求 **BSC 主网已有 0.002 BNB**，填写测试网接收地址。核查时界面显示 0.3 测试 BNB，FAQ 写明各币种合计每 24 小时一次。页面将前者列作余额门槛，未将其列作领取费用。 | 网站接收地址，可关联访问记录。复用已持币地址会增加主网与测试网活动被关联的可能。不能承诺全新零余额地址可领取。 |
| [官方 Discord 工单或 Telegram 支持机器人](https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/) | 2026-05-04 开发文档列出 Discord 工单及 `@bnbchain_official_bot`，提供测试网接收地址，成功后返回交易哈希。每用户每日最多 0.3 tBNB。 | 平台及客服可能把社交账号与接收地址关联。该文档没有明确说明是否检查主网余额，不能保证免门槛或必定成功。 |
| 专属支持群、第三方 | [专属客户群 FAQ](https://docs.bnbchain.org/faq/what-daily-test-token-limits-apply-to-dedicated-bnb-chain-support-groups/)列出的每日 10 tBNB 只适用于指定群体。官方网页列出的 QuickNode 和 Chainstack 由独立第三方运营。 | 不把专属群额度当成公共额度，也不假定第三方采用相同的资格条件和数据政策。 |

[2025 年旧博客](https://www.bnbchain.org/en/blog/what-is-bnb-testnet-faucet)曾将 0.002 BNB 门槛写为测试网余额，与当前申领页冲突。准备试点时以实际申领页面为准。[BNB Chain 隐私声明](https://www.bnbchain.org/en/privacy-policy)说明可能处理钱包地址、交易信息、社交资料、IP、设备和访问时间等信息。成功领取会在公共测试网留下转账记录。测试币并不会隐去资金流。

**本人的决定点**包括是否另设隔离的测试身份、是否接受向服务提供方披露地址或账号、是否授权具体签名和测试网操作，以及是否公开提交材料。现有演练和已保存的公开数据校验都不需要水龙头。没有必要为本地复现购买主网 BNB 或复用个人钱包。
