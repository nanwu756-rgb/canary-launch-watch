# Canary 中文上手说明

[在线试用](https://canary-launch-watch.pages.dev/) · [观看中英字幕演示](https://canary-launch-watch.pages.dev/film) · [GitHub 源码](https://github.com/nanwu756-rgb/canary-launch-watch)

Canary 帮助新币社区管理员回答一个问题。还有多少成员收到了同一个可疑认领链接？参与者只需确认预设域名。旁观者可以查验匿名报告的资格和去重计数，报告中不含举报人的钱包、群聊账号或聊天截图。

**[先看新版演示](http://127.0.0.1:43181/signal.html)** · **[查看 BSC 试点](http://127.0.0.1:43181/pilot.html#bsc)** · **[在本机打开多人版](http://127.0.0.1:43181/)** · [2 分 48 秒演示脚本](DEMO.md) · [中文字幕](../demo/Canary.zh.srt) · [英文投稿文案](PITCH.md)

## 评委看到的版本

[发布准备及验收](RELEASE.zh.md)里列出源码包、静态包和含视频的完整包。当前项目已构建好，可在项目目录执行 `npm run preview:site`，打开[演示首页](http://127.0.0.1:43186/)和[带可跳转章节的演示视频](http://127.0.0.1:43186/film.html)。视频默认不自动播放，通过播放器字幕菜单选择中文或英文。公开版不会运行共享房间服务。下文 43181 端口对应本机完整版。

## 先试新版公开卡片

1. 打开[代币页预览](http://127.0.0.1:43181/signal.html)，点 **OpenFour launch**，修改回执中金库地址的一位。固定回执根与改动后的证明不再匹配，验证失败。**Swap token** 另测一次把正确证明贴到错误代币的情况。
2. 点 **Run a private round**，选 4 份举报，点 **Generate proofs locally**。等待浏览器生成五份凭证、五次选择和五份确认。屏幕上会并排显示组内的 4 份举报和公开卡上的 3 份。点 **Open in Moderator** 可在新标签页复核同一轮，点 **Inspect data** 查看 20 份与 13 份证明的区别。弹窗被拦截时可导出模拟回执后手动导入。**Save proof card** 导出公开卡片，包含 5 份授权、5 份报名、3 份同向选择，另两份选择和精确计数留在组内。
3. **Five fresh credentials** 可显示完整名册指纹。点 **Verify a file** 加载卡片并输入对应指纹复验。真实使用时，需从独立可信渠道获得指纹。组内完整回执可在[管理员页面](http://127.0.0.1:43181/moderator.html#field-import)导入，再点 **View evidence** 导出相同的公开卡片。
4. 改试 **Hold case** 看暂缓复核，再点 **Conflicting votes**。一份凭证同时支持了两个相反结论，各自的三份证明单独都能通过。组件看见两份就撤下结论。也可用 **Compare cards** 展开样例，分别下载 A、B，选中这两个 JSON，点 **Use test pin** 后核对。把 A 填入两次只会显示三份相同证明。刷新会丢失冲突记录，没收到另一份时无法识别冲突。
5. 在项目目录运行 `npm run verify:launch` 和 `npm run verify:signal` 重验。独立测试网分叉由 MORE 部署。本项目核验该发行并自行部署 WATCH。所用区块根是预先固定的信任起点，未在本地重新验证共识。

**本轮跳过真人招募。** 单机可以完成上述所有操作。凭证数不能证明人数，也不能证明真人分别持有代币。现有演示视频里的四份举报属于另一轮模拟，另外两组卡片样例均未附原始投票记录。

## 可选的五人现场试点

先看[主持人手册](FIELD.zh.md)和[志愿者说明](VOLUNTEER.zh.txt)。主持人另约五个人，用独立设备和新凭证判断一条虚构消息，无需接触钱包。中转人收齐密封回件后只交整批。每个人都能核对自己的回件，五份确认齐全才能导出完整回执。

[单机自动演练结果](http://127.0.0.1:43181/moderator.html#field)可直接查看。真人尚未参与。现场结束后用[单文件导入](http://127.0.0.1:43181/moderator.html#field-import)复核本场回执。现场场次与公开卡片演示相互独立，现场回执不能导出公开卡片。

## 管理员如何接收和处理

打开[试点管理员收件箱](http://127.0.0.1:43181/moderator.html#bsc)，复验真实 WATCH 部署对应的三份虚构举报。[本机 ROOM 样例](http://127.0.0.1:43181/moderator.html)另用一套五席记录。也可从本机共享房间点击 **Moderator**，按原房间的回执读取最新日志，或通过 **Load evidence** 导入 ROOM、WATCH 日志和单独保存的回执。

1. 选择达到三份举报的域名，展开 **Check the fictional project bulletin**，核对练习中的官方域名和项目公告。两项都核对后才可生成提醒或结案。
2. 选择继续调查、关闭不发通知，或 **Prepare a caution**，再点 **Save local decision**。提醒草稿可切换简体中文和英文。域名已用方括号断开，草稿不含席位、钱包或举报数量。
3. 同一域名有新增举报时，原决定需要重审。决定只存在当前标签页，导出的复核记录是无签名的本机笔记。没有对外发帖、封禁网站、接通真实项目方或核验管理员身份。

## 先复核已部署的 WATCH

[BSC 测试网创建交易](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4)在区块 149367427 确认。[WATCH 合约](https://testnet.bscscan.com/address/0x407d1b672CFC7ca559E23E67608EeF779e59045d)为五个专用合约席位各分配一枚独立测试凭证。PublicNode 与 OnFinality 对交易终局、代码和分配核对一致。

**同一人控制五份凭证。** 从空日志开始生成三份指向 `claim-moonfin.example` 的有效测试举报，另有一次重放和一次改域被拒绝。举报始终保留在链下，Semaphore SDK 和本地 EVM 内的 Solidity 验证器分别复核。不能据此确认五名真人或五名第三方代币持有人。

网页里点 **Inspect deployment evidence** 查看交易与状态根。点 **Replay 5 attempts** 从零重算三份有效举报、一次重复和一次改域。点 **Review case** 进入本次试点对应的管理员收件箱。已付燃气费 0.0007219773 tBNB，转账为零。请勿再次部署。

启动后先运行 `npm run verify:bsc` 离线复核[试点数据](example/bsc-pilot.json)和[回执](example/bsc-receipt.json)。本机还会按后续区块 149367796 的固定状态根复验 7 个账户和 24 个存储槽。如需向两家公开节点重新查询，可选用以下只读命令。无需再次部署、连接钱包或签名。节点可看到 IP、时间和查询的公开标识。

```sh
npm run watch -- audit docs/example/bsc-pilot.json docs/example/bsc-receipt.json --rpc
```

[独立 WATCH 预演](http://127.0.0.1:43181/pilot.html)可用 `npm run watch -- example verify` 复现，预演使用不同凭证和模拟部署。详见[试点说明](WATCH.zh.md)及[发行实验](PILOT-OPENFOUR.md)。本地文档、视频与日志里的公开哈希可以关联部署地址，是否将这层关联对外公开由本人决定。

## 一分钟判断项目做到了什么

| 检查 | 结果 | 不能推出的结论 |
|---|---|---|
| [第三方 OpenFour 测试网发行](REAL-LAUNCH.md) | 两个 RPC 节点交叉核验 MORE 项目的真实发行及毕业回执 | MORE 的发行独立于 Canary 的 WATCH 部署 |
| [合约持仓证明](BALANCE-PROBE.md) | 区块 149353790，流动性池持有 200,000 枚 TSLAM41395，金库持有 0 枚。可按固定状态根离线复验 | 两个账户均为合约，不能冒充报名用户 |
| [发行时的规模检查](CENSUS.md) | 更早的区块 145080118，全部供应量核对后只找到一个正余额无代码地址。真实持有人入口被拦截 | 无代码地址不代表有人能证明控制权 |
| [多人房间](../server/store.js) | 独立标签页自行生成身份，真实证明入组和举报。服务器用 SQLite 持久保存，按房间与去重标识约束重复写入 | 一个人可以持有多张邀请，无法证明五位真人 |
| [ROOM 资产](../contracts/RoomPass.sol) | 本地 EVM 执行不可转让的 ERC-20 合约，给每份邀请承诺对应的标签分配一枚测试凭证，独立验证器可复算 | ROOM 没有上链，不代表对测试网代币的持有或控制 |

## 启动与复现

如已有构建和依赖，进入 `bnb-privacy` 后执行 `npm run rooms`。新机器先装 Node.js 22.13+ 和 npm 10，再在解压后的项目目录执行以下命令。

```sh
npm ci --ignore-scripts
npm run artifacts
npm run build
npm run rooms
```

预览监听本机 `127.0.0.1:43181`。若服务已在运行，直接打开上方链接。部分 Node 版本会对内置 SQLite 打印实验性提示。使用 Ctrl+C 停止自己启动的进程。首次安装和下载两个证明文件需要网络。`npm run artifacts` 会核对固定 SHA-256 值，详情见[来源与校验值](ATTRIBUTION.md)。浏览器报告、对账和验证保存的链上证据都能在本机运行。

## 半分钟复验本机 ROOM 样例

在首页点 **Verify a saved room**，选择 **Verify five-seat log**。浏览器会核验 ROOM 的五席名单、三份匿名举报及对应回执。再点 **Test a missing report**，程序会删掉最后一条并重新计算日志摘要。余下两份证明仍然有效，[之前留存的回执能识别删减](screens/omission.png)。这是副本上的试验，不改动原始记录。真实使用时请把回执独立保管。

## 另开一个本机 ROOM 演练房间

1. 点 **Replay balance proof**。本地服务和浏览器分别执行状态证明校验，查看真实的 200,000 与 0，再看篡改最小单位后的拒绝结果。注意发行时的地址数量检查使用的是更早的区块。关闭面板。
2. 保留默认五席，点 **Create room**。当前窗口作为观察者。在同一台电脑逐个点五行 **Open seat**，每个新标签点 **Create my pass**。也可以把每个邀请分别复制到本机不同浏览器。邀请只可用一次，勿公开分享。保持参与标签打开。
3. 五席到齐后，所有窗口从 **0 verified** 开始。第一位点 **I saw this link**，马上保存 **Save receipt**。重复点击，服务器会拒绝，计数仍为 1。
4. 第二、三位分别报告同一条链接，另外两位不参与。观察者端应显示 **3 verified** 和 **In review**。此时需要人工调查，不能据此判断网站有害。只用了虚构的 .example 域名。
5. 观察者点 **Recheck proofs**，再点 **Save receipt** 和 **Export log**。通过可信渠道独立保存回执。回执保护当时已看到的日志前缀，之后新增的记录不影响先前的回执。回执与日志一起被替换时，单独拿到两者无法发现问题。
6. 房间记录保存在项目 `.local/rooms.sqlite`。标签页会话存储中留有本人的临时秘密，关闭标签可能失去该席位。只有本机可访问中继。ROOM 练习不需远程用户、钱包签名或链上交易。

## 让不同电脑各自生成证明

1. 主持人在多人版创建默认五席，点 **Copy** 为每位参与者取得不同的私密邀请。其他电脑安装并构建项目后，各自运行 `npm start`，打开[本机静态客户端](http://127.0.0.1:43179/room.html)，点 **Use a separate device**。把邀请粘入输入框，勿在地址栏直接打开。整个过程保持此页开启且不要刷新。
2. 参与者点 **Create enrollment file**，把报名文件交给主持人。主持人点 **Import enrollments** 多选导入。五席到齐后，点 **Export log** 把同一份初始日志交给所有人。
3. 参与者点 **Load room log**，先和其他人核对完整的 Policy pin。若不一致就停止。选测试域名，点 **Save report file**。举报文件只含域名和证明，报名文件另行保管。
4. 主持人用 **Import reports** 批量导入，程序会打乱每批处理顺序。再次导出更新日志，参与者在原页面重新加载日志，核实自己的举报确实被收录，保存回执。若再导入更早的日志，应看到历史冲突提示。
5. 文件不会自动外发。真实传递可能通过文件名、发送账号和时间暴露举报人，打乱顺序无法消除这些风险。当前仅验证了本机隔离环境。详细步骤见[英文说明](EXCHANGE.md)。两个服务同时运行且有 Chrome 时，可执行 `npm run check:exchange` 重跑五席文件流程。

## 离线复核 ROOM 记录及状态证明

下面前两条分别使用ROOM 五席与自动化三席样例。第三条校验链上状态证明，第四条运行测试。可在另一终端进入同一项目目录执行。

```sh
npm run audit:room -- docs/example/five-seats.json docs/example/five-receipt.json
npm run audit:room -- docs/example/room.json docs/example/first-receipt.json
node scripts/probe-balance.js
npm test
```

命令行将核验状态证明，复算 ROOM 余额，用 Semaphore SDK 和官方 Solidity 验证器在本地 EVM 中分别验证报告，并检查回执。替换成自己导出的日志和回执文件也可复验。`npm run check:rooms` 需要正在运行的共享服务和本地 Chrome。先构建静态版，再运行 `npm run movie`，使用 Chrome 和 FFmpeg 重拍视频，另建一轮模拟并重制双语字幕，完整回执留在本机。

[八枚测试资产的统计](cohort-check.json)可用 `node scripts/cohort-check.js --check` 在线复查。另有可选公网只读操作 `node scripts/find-launch.js --check`、`node scripts/census.js` 和 `node scripts/probe-balance.js --live`。它们分别重新核验发行回执、历史候选地址数量以及最新可用的余额证明。RPC 提供商可以看到 IP、时间和所查公开数据。无需运行上述公网操作即可使用现有证据。

## 需要保留的隐私边界

- 报名时中继能看到邀请及承诺。举报请求只发送域名和证明。人数很少、时序、罕见域名、同设备访问或多人串通都可能暴露成员。三席三票时可推断所有人都参与了。五席并非匿名保证。
- [原单机版](http://127.0.0.1:43181/index.html)仍可运行，使用虚构的 Moonfin、32 个测试身份及三份预填证明。它和五席房间的格式、命令、用户状态彼此独立。
- [差距清单](GAPS.zh.md)与[英文提交草稿](SUBMISSION.md)说明待本人决定的签名、发布及参赛事项。
