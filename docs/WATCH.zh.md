# WATCH 测试网试点

**BSC 测试网已完成一笔真实部署。** 五个专用合约席位各持有一枚独立的 WATCH 测试凭证。本轮由同一名操作者控制全部五份凭证。完成的是技术验证，不能据此宣称有五名真人、五个独立钱包或五名 MORE 代币持有人。

[查看真实部署](http://127.0.0.1:43181/pilot.html#bsc) · [管理员复核](http://127.0.0.1:43181/moderator.html#bsc) · [英文技术说明](WATCH.md)

## 先看结果

| 项目 | 已核验内容 |
| --- | --- |
| 网络 | BSC 测试网，链 ID 97，[区块 149367427](https://testnet.bscscan.com/block/149367427) |
| 创建交易 | [`0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4`](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4) |
| WATCH 合约 | [`0x407d1b672CFC7ca559E23E67608EeF779e59045d`](https://testnet.bscscan.com/address/0x407d1b672CFC7ca559E23E67608EeF779e59045d) |
| 双节点核对 | PublicNode 与 OnFinality 对交易成功、终局、代码、总供应量和逐席余额的核对一致。此处依赖节点的历史记录，未独立验证 BSC 共识。 |
| 链下举报 | 激活后从零重新生成三份针对虚构域名 `claim-moonfin.example` 的有效报告，一次重复提交和一次域名替换被拒绝。Semaphore SDK 和本地 EVM 中的 Solidity 验证器均完成复核。举报没有上链。 |

## 无需钱包即可复验

按[中文上手](START.zh.md)安装并启动本机服务。打开上方真实部署与管理员页面，查看五个席位、三份报告和人工审核状态。若要离线复核[已保存的试点日志](example/bsc-pilot.json)和[回执](example/bsc-receipt.json)，在另一个终端运行以下命令。

```sh
npm run verify:bsc
```

离线检查使用[已保存的账户及存储证明](example/bsc-storage.json)，按区块 **149367796** 的[固定状态根](../src/bsc-example.js)校验 7 个账户和 24 个存储槽，包括席位、余额和控制凭证承诺。这个区块晚于部署区块，证据不能独立证明更早创建交易的收录情况。

如需重新向两家公开节点核对链上记录，可选用以下只读命令。节点会看到 IP、时间、交易哈希和合约查询。历史数据被裁剪、限流或两端不一致都可能导致复查失败。两个命令均无需签名、领币或再次部署。

```sh
npm run watch -- audit docs/example/bsc-pilot.json docs/example/bsc-receipt.json --rpc
```

## 这枚测试凭证证明什么

[WATCH 合约](../contracts/CanaryCohort.sol)在构造时读取 [MORE 第三方 OpenFour 分叉](REAL-LAUNCH.md)的 Registry 和 Core，检查代币与预设，再核验每个席位的零知识报名证明。每个专用合约只获得一枚无价值、不可转让的 WATCH。它由 Canary 独立发行，不赋予 TSLAM41395 所有权，也不能说明平台已收录 Canary。直接从开发源发行的权限限制见[发行实验](PILOT-OPENFOUR.md)。

举报按本轮策略和域名去重，三票只触发人工审核。可见信息包括承诺、席位、余额、域名、顺序及证明。旁观者无法从报告字段直接读到是哪一席举报，但同一操作者掌握所有凭证，能关联自己生成的记录。小组规模、全员参与、文件发送账号和时间也可能暴露参与者。

## 保留两个独立练习

- [WATCH 预演](http://127.0.0.1:43181/pilot.html)使用另一组一次性样例。`npm run watch -- example verify` 可离线重算。区块 149359118 的[双节点模拟](watch-probe.json)估算为 7,278,228 gas，不能当成本次实际费用。预演未产生部署交易，原报告也没有移入真实试点。
- [ROOM 五席房间](http://127.0.0.1:43181/)使用 SQLite 中继与内存 EVM，邀请入组后可以跨标签页报告。该资产没有部署到 BSC。另有[独立凭证报名步骤](WATCH.md#assemble-a-fresh-roster)，供未来经自愿同意的试验使用。

**公开前需本人决定。** 交易已公开可查，项目文档、日志和视频中的交易哈希能关联部署地址及创建参数。公开材料可能进一步关联参赛身份。未经本人决定不要将这些材料外发，也不要上传凭证秘密、钱包信息或本机操作台数据。本轮无需重新部署。
