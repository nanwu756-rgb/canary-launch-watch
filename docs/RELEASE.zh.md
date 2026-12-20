# Canary 发布与参赛清单

北京时间 2026 年 12 月 20 日。HackQuest 已报名，项目尚未正式提交。[产品站](https://canary-launch-watch.pages.dev/)、[代码库](https://github.com/nanwu756-rgb/canary-launch-watch)及[演示视频](https://canary-launch-watch.pages.dev/film)已获发布授权，X 帖仍待确认。主办方[总截止](https://www.bnbchain.org/en/blog/introducing-the-bnb-chain-privacy-hackathon-with-65-000-in-base-prizes)为北京时间 **2027 年 1 月 16 日 07:59**。赛道独立截止、标注模拟的最终资格及合作方表单是否必交仍待确认，见[赛事核对表](RULES.zh.md)。

## 先看作品

已生成的版本可以从项目目录运行 `npm run preview:site`。本机预览只监听 127.0.0.1，停止后才能在同一端口重开。源码目录首次使用请先按下方步骤构建。

- [产品站](http://127.0.0.1:43186/)直接进入 Launch signal。点 **Run a private round**，保留 4 份模拟举报，点 **Generate proofs locally**。组内显示 4 份举报和 1 份跳过，公开卡仅展示 3 份举报证明。截图或分享整个生成页会泄漏本轮准确票数。公开对象仅是 **Save proof card** 导出的 JSON。
- 点 **Open in Moderator**，管理员标签页独立验证同一轮 20 份证明。查看虚构公告，勾选两个核查项才能起草提醒。页面不会发送消息。若新标签被拦截，可在 **Inspect data** 下载模拟回执，用 **Field receipt** 手动导入。
- 点 **Compare cards**，展开冲突样例，保存两张卡，选文件并点 **Use test pin**。A+A 显示三个相同标识，A+B 显示一个重叠且暂停结论。展示不同结果时可从新标签或刷新重新开始，组件不会跨刷新保留冲突记录。真实使用须从独立可信渠道取得名册指纹。
- [视频页](http://127.0.0.1:43186/film.html)包含 2 分 48 秒演示、21 个章节、中英文可选字幕、英文逐段文字与下载入口。英文画面和器乐配乐，无配音。网站首页不自动下载影片。

## 三个交付包

| 文件 | 适用场景 | 包含内容 |
| --- | --- | --- |
| `Canary-site.zip` | 经本人批准后用于静态站 | 解压根目录为 index.html。带证明所需二进制文件、对应源码下载、版权与许可、演示视频、双语字幕、封面及响应头。无需 API、数据库、私钥或链上操作。 |
| `Canary-source.zip` | 供评委检查和重新构建 | 解压后为 bnb-privacy 目录。保留锁文件、源码、可公开的测试数据、文档、演示脚本及字幕。省略 MP4 和可复取的证明二进制文件。网站的 /source.zip 与此包逐字节相同。 |
| `Canary-submission.zip` | 完整归档及候选公开仓库内容 | 轻量源码包的全部内容，另加 demo/Canary.mp4。仅从解压后的 bnb-privacy 目录准备独立仓库，勿上传工作区。使用此包保留现成影片，避免重录。 |

三个包均带 SHA256SUMS。在包含该文件的解压目录执行 `shasum -a 256 -c SHA256SUMS` 检查文件。校验值用于比对文件，无法证明发布者身份。站点包内无服务端入口。配套的下载源码包含本机开发、测试和部署工具，但不含运行时账户状态。不要把整个项目、上级目录、.local、dist、钱包、志愿者材料、管理员工作台或个人回执发布成站点。

## 重建和验收

使用 Node 22.13+、npm、Python 3.10+ 和桌面 Chrome。在完整版的 bnb-privacy 目录运行。安装和首次取证明文件可能访问 npm 及上游文件服务器，测试本身无需钱包。

```sh
npm ci --ignore-scripts
npm run artifacts
npm test
python3 -B scripts/pack_test.py
npm run verify:launch
npm run verify:bsc
npm run verify:signal
npm run verify:field
npm run release
npm run preview:site
```

`npm run release` 仅生成和检查本地包。它会覆盖旧的发行 ZIP 和生成目录 site/。单独核对已生成文件可用 `python3 scripts/pack.py --verify` 和 `python3 scripts/pack.py --site --verify`。允许名单、文件名、常见敏感字段、源码副本、证明文件、媒体及字幕、资源引用和大小均受检查。脚本无法替代对截图、视频和最终公开身份关联的人工审阅。

仅持有轻量源码包时，在安装依赖并取回证明文件后运行 `python3 scripts/pack.py --source-only` 及 `npm run build:site`。此时能用产品，未包含影片。若需重制影片，安装带 libx264 的 FFmpeg，运行 `npm run movie` 后再执行 `npm run release`。重制会生成一次新模拟，画面中的随机指纹会变化。需要更新图像时，先执行 `node scripts/cover.js`，重建站点，再执行 `npm run check:site -- --capture` 并重新打包，避免站点内的源码副本过期。

## 发布方案与后续检查

建议将静态版独立部署至域名根路径。已按 [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) 与 [静态响应头](https://developers.cloudflare.com/pages/configuration/headers/)准备。本项目使用 canary-launch-watch.pages.dev。Direct Upload 与 Git 集成是不同建站方式。优先选择直接上传解压后的站点文件夹，控制台单文件限制为 25 MiB。不要启用第三方分析、脚本注入、登录墙或对未知路径统一返回首页。使用其他支持 HTTPS 的静态服务时，要应用等效的响应头和媒体类型。共享房间与本机操作台保持离线。

**站点授权范围包括站内 MP4 和下载源码。** 作品含可公开查验的 WATCH [部署交易](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4)。站点、源码、脚本、截图及视频可使部署地址与参赛身份发生关联。托管商可以看见访客 IP、页面、证明文件请求与播放时间。演示仅使用合成投票，不承诺隐藏网络身份。账户资料、姓名、邮箱、测试凭证秘密和本机数据库均不应被放入发布包。

| 发布环节 | 具体准备 | 通过条件 |
| --- | --- | --- |
| 公开源码 | 确定仓库归属和名称。使用独立目录发布已审阅的代码、GPL-3.0-only 和上游声明。 | 无登录可访问并能按 README 构建。 |
| 发布产品与视频 | 确认托管账户、域名、源码下载与视频披露。上传站点包的展开内容。 | HTTPS 根路径打开主产品。用无登录浏览器检查新一轮、同轮复核、反例、手机版、视频、字幕、404、源码及响应头。 |
| 发布 X | 从[英文文案](PITCH.md)选一版，替换 APP_URL，配[横版封面](screens/cover.png)。 | 真实 X 帖永久链接可公开访问。 |
| 正式提交 | 确认队伍成员、贡献说明与必要联系资料。使用[短版](PITCH.md)和[长版](SUBMISSION.md)，核对赛道要求。 | 逐一打开四个链接，再经本人确认提交，留存回执。如有必填合作方表单，另行核实。 |

产品站链接使用域名根路径。视频候选链接为同域 /film.html，亦有 /Canary.mp4 原件。如提交表单限定视频平台，再经本人授权单独上传。站内源码下载不替代正式代码仓库链接。以上打包和本地演示都不需要新签名、交易或额外测试币。
