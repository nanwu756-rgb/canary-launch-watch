# Canary

**Has the same suspicious claim link reached other members of this launch community?**

Canary turns five anonymous decisions into a verifiable review request for an OpenFour token page. A moderator can check a full receipt. The token page gets only three matching decisions, enough to request review or defer it. The other two choices and the exact tally stay out of the public card. Proofs never establish that the claim is true.

**[Try Canary](https://canary-launch-watch.pages.dev/) · [Watch the 2:48 pitch](https://canary-launch-watch.pages.dev/film)** · [Video transcript](docs/DEMO.md) · [Judge’s guide](docs/SIGNAL.md) · [Integration](docs/BOOST.md)

The [BSC testnet deployment](docs/WATCH.md) and [launch receipt](docs/LAUNCH-PROOF.md) are real. A single operator controls the test seats. All choices are fictional. No independent volunteers or original-token holders participated.

BNB Chain Privacy Hackathon · Four.meme · December 2026 · BSC testnet deployment and browser app

[中文上手](docs/START.zh.md) · [Demo script](docs/DEMO.md) · [Privacy and threats](docs/PRIVACY.md) · [OpenFour integration](docs/OPENFOUR.md) · [Prior work](docs/PRIOR-ART.md) · [Judge’s card](docs/PITCH.md) · [Static release](docs/RELEASE.zh.md)

![Four simulated reports reach a moderator. Only three matching decision proofs appear in the public card.](docs/screens/public-round.png)

## Try it in a minute

Open [the demo](https://canary-launch-watch.pages.dev/), select **Run a private round**, keep four simulated reports and generate the proofs. The public card shows three matching decisions. **Open in Moderator** verifies all five replies and reproduces the same card. Use **Conflicting votes** to see a verdict withdrawn. This is a simulation for one test launch. No wallet or real reports are needed.

## Start with the judging build

[Deployment guide](docs/RELEASE.zh.md) · [Video transcript](docs/DEMO.md) · [Disclosure comparison](docs/screens/public-round-mobile.png)

The self-contained site opens on Launch signal. It supports the testnet evidence, anonymous round, moderator handoff and independent card comparisons. The full release also serves the pitch at `/film.html` and corresponding source at `/source.zip`. Use Node 22.13+, npm and Python 3.10+.

```sh
npm ci --ignore-scripts
npm run artifacts
python3 scripts/pack.py --source-only
npm run build:site
npm run preview:site
```

Visit [Canary](http://127.0.0.1:43186/) and choose **Run a private round**. The source download omits the MP4. For that checkout, the pitch link is omitted until you run `npm run movie` with Chrome and FFmpeg and rebuild. With the movie present, `npm run release` generates and checks three local archives. It does not deploy anything. A fresh preview process reads the new files.

## Run the separate local workspace

Use Node.js 22.13+ with built-in SQLite and npm 10. Development used Node 23.11.0. From this directory, install the full lockfile including development dependencies.

```sh
npm ci --ignore-scripts
npm run artifacts
npm run build
npm run rooms
```

Open [Launch signal](http://127.0.0.1:43181/signal.html). The [room](http://127.0.0.1:43181/) is a separate exercise. The server listens only on this computer. Keep it running while using the app and stop it with Ctrl+C. Some Node releases print an experimental SQLite warning.

The first installation needs npm access. The [artifact script](scripts/artifacts.js) downloads missing Semaphore files and checks both SHA-256 values. After setup, the room, balance evidence and proof checks run locally. Use a recent browser with Web Crypto, WebAssembly and module workers. No wallet, signing, tokens, RPC account or outside service is needed for the demo.

## A two-minute review

1. In **Launch signal**, choose **OpenFour launch** and change a bit in the vault address. A receipt path from MORE’s testnet fork fails verification against the pinned root. **Swap token** also rejects valid evidence on the wrong token page.
2. **Run a private round** with four simulated reports. A browser worker creates five new credentials and proves each choice and confirmation. **Inspect data** shows four reports inside the group. **Save proof card** exposes only three anonymous decision proofs. Test **Reuse proof** to see a duplicate rejected.
3. Choose **Open in Moderator**. The group receipt is passed to a new tab in memory. If pop-ups are blocked, save the private test receipt and load it in [Moderator](http://127.0.0.1:43181/moderator.html#field-import). Use **View evidence** to export the same minimal card. Only the full receipt exposes the exact count. The review decision is separate and never goes out automatically.
4. Try **Conflicting votes**. Two cards for a separate roster individually verify. One credential chose both ways. Seeing both cards blocks the signal in this component until reload. A card withheld from a reader cannot be detected. To test two files yourself, open **Compare cards**, expand the samples and check the two cards against the supplied test pin.
5. To verify a downloaded card, select **Verify a file**. Use the full pin displayed under **Five fresh credentials**. A real integrator must receive it through a separate trusted channel. A card cannot pick its own pin.

```sh
npm run verify:launch
npm run verify:signal
npm run verify:signal -- CARD.json ROSTER_PIN
```

The first two commands replay bundled evidence without RPC. The last is for your own exported card. With the local server running and desktop Chrome installed, `npm run check:signal` also tests the embeddable browser component on another page, a fresh four-report round and its import into Moderator.

## Verify all five replies, including passes

Try the [moderator’s Field example](http://127.0.0.1:43181/moderator.html#field) or run `npm run verify:field` after installation. Five original WATCH credentials sponsor a new group. Each new browser credential returns a sealed **report or pass**, checks inclusion and acknowledges the same log. A reviewer can recount all 20 proofs offline. A missing response prevents completion. For another agreed receipt use [Field receipt](http://127.0.0.1:43181/moderator.html#field-import) or `npm run verify:field -- PATH`.

**The included receipt is a one-machine rehearsal.** Three reports and two passes were scripted. The closed group can expose a choice through unanimity or collusion. The [judge’s guide](docs/FIELD.md) and [中文主持手册](docs/FIELD.zh.md) separate verifiable credential counts from the live observation needed to attest that five different people took part. Human trials have been deferred. No personal token ownership is established.

## Start with the deployed WATCH pilot

Open the [five-seat BSC testnet case](http://127.0.0.1:43181/pilot.html#bsc). Select **Inspect deployment evidence** to inspect the [creation transaction](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4) and the [later storage proof](docs/example/bsc-storage.json). Choose **Replay 5 attempts**. Three reports count, one duplicate is rejected and a changed hostname fails. **Test a false balance** rejects a modified allocation. Choose **Review case** for the [moderator inbox](http://127.0.0.1:43181/moderator.html#bsc).

A [single constructor](contracts/CanaryCohort.sol) checked MORE’s OpenFour fork and verified five enrollment proofs. Each seat contract received one non-transferable WATCH at block 149367427. **One operator controlled all five test credentials.** The three reports are fictional, generated locally after deployment. None was sent onchain. The independent test asset carries no ownership rights to MORE’s reference token. The browser checks five balances and their credential commitments against a pinned state root at block 149367796. It relies on the selected checkpoint and does not verify consensus.

```sh
npm run verify:bsc
```

The offline verifier checks the pinned evidence, rebuilds contract code, and replays the exercise with the Semaphore SDK and the Solidity verifier in memory. See the [WATCH guide](docs/WATCH.md) for an optional two-provider RPC check. The [original simulation](http://127.0.0.1:43181/pilot.html) uses a different disposable cohort. Run `npm run watch -- example verify` to test that local path. The [2:48 film](docs/DEMO.md) shows the launch proof, WATCH, synthetic round, proof card and group review.

![WATCH pilot with five seats and three verified sightings](docs/screens/bsc.png)

## Review a report as a community moderator

Open the [moderator inbox](http://127.0.0.1:43181/moderator.html) to check a separate ROOM log or the [WATCH rehearsal](http://127.0.0.1:43181/moderator.html#watch). The shared-room observer can open their own board directly with a pinned receipt. Alternatively, load two files with **Load evidence**. Choose a log and a separately saved receipt. A later log must preserve the previously verified prefix in this tab. Use **Refresh** to recheck a connected room.

Select a flagged hostname. Open the fictional project bulletin and compare the stated domains and announcements. Choose **Keep investigating**, **Close without notice** or **Prepare a caution**. A draft or closure requires both manual checks. Preview the English or Chinese text, then download it locally. New sightings on the same domain reopen a prior decision. This workspace has no publishing integration or trusted moderator identities. See [privacy](docs/PRIVACY.md).

![Moderator checks a threshold case](docs/screens/inbox.png)

## Verify five ROOM passes without opening six tabs

Choose **Verify a saved room** → **Verify five-seat log**. The browser verifies three distinct reports against a five-pass roster. Select **Test a missing report**. Two valid proofs remain after a deletion, yet the saved receipt [detects the missing third entry](docs/screens/omission.png). The reference files ship together for this exercise. Keep real receipts independently.

```sh
npm run audit:room -- docs/example/five-seats.json docs/example/five-receipt.json
```

## Walk through a room

1. Select **Replay balance proof**. Both the local server and your browser check a saved BSC testnet proof against a pinned state root. Inspect the pool, empty vault and rejection of a balance changed by one base unit. Close the panel.
2. Select **Create room** with the default five invitations. Leave this window open as moderator. Select **Open seat** once on each row, then **Create my pass** in each new tab. Alternatively, copy one invitation into each of five separate browser profiles on this machine. Invitations are single-use secrets.
3. Once all seats are claimed, all six views show zero reports. In one participant tab, choose the first fictional domain and select **I saw this link**. Save that tab’s receipt. Try the same domain again. The duplicate leaves the count at one.
4. Report the same domain from two other participants. Leave the other two passes enrolled without reporting. The moderator now sees **In review**. Select **Recheck proofs**, **Save receipt** and **Export log**. Keep the receipt independently of the log you later review.
5. Run the audit below with the exported files. A receipt from the first report also works against the longer log. It protects only the prefix already observed.

**The minimum room has a privacy tradeoff.** With three reports and three seats, anyone who knows the roster can infer that every pass reported. Five seats leave more possibilities. One person can occupy several seats. Keep participant tabs open because the secrets live in tab session storage. The SQLite database in `.local/rooms.sqlite` persists across server restarts and cannot recover lost secrets.

![Moderator sees three verified reports, the review threshold and controls for independent verification](docs/screens/moderator.png)

## Participate from separate installations

The [file exchange guide](docs/EXCHANGE.md) lets the moderator keep the room server on loopback. Participants can run `npm start` and open [the static client](http://127.0.0.1:43179/room.html) on their own computers. Select **Use a separate device**. Return an enrollment file and check the locked roster, then return only a report file. The [participant can check inclusion](docs/screens/device.png) from the updated public export. File delivery can identify the sender. No file leaves the computer automatically.

With both ports running and Chrome installed, `npm run check:exchange` rehearses five isolated static clients and a separate host. The test prevents all participant API requests. It also checks a mixed batch of valid, duplicate and altered reports and a subsequent rollback.

## Verify the result

The included [room log](docs/example/room.json) and [receipt](docs/example/receipt.json) come from a separate three-seat browser test. They contain no real user reports. Run these commands in a second terminal.

```sh
npm run audit:room -- docs/example/room.json docs/example/receipt.json
npm run audit:room -- docs/example/room.json docs/example/first-receipt.json
npm test
npm run notices -- --check
```

Both audit commands verify three reports. The latest receipt covers all three entries, while the [first receipt](docs/example/first-receipt.json) covers only one. For a fresh run, replace those two paths with your exported log and separately saved receipt. The [auditor](scripts/audit-room.js) checks the saved public balance evidence, validates the receipt and every report, reconstructs the local ROOM allocation, and repeats the proof checks with Semaphore’s Solidity verifier in an in-memory EVM. The two verifiers share a setup. A matching log and receipt from a single untrusted source cannot prove completeness.

With **desktop Chrome installed** and the room server running, `npm run check:rooms` uses the minimum three-seat configuration in four isolated browser contexts, including a mobile viewport. It checks the request payloads, rejects a duplicate, verifies the count in each context and audits early and final receipts. The [recorded run](docs/example/rooms-result.json) accepted three of four attempts. The test creates a local room and writes captures to `docs/screens/` and temporary files to `.local/`. `npm run movie` recreates the local pitch and subtitles with Chrome and FFmpeg including libx264. This replaces the video, screenplay and subtitles. Build the static site first. The full simulated receipt passes between tabs in memory. The saved public card stays in the private local directory.

## What the evidence establishes

| Layer | What runs | Limits |
| --- | --- | --- |
| [Launch signal](docs/SIGNAL.md) | An embeddable component checks the OpenFour event, WATCH allocation, pinned roster and three matching anonymous decisions. | A card cannot establish the full receipt or the truth of a report. Only the local test launch is supported. |
| [OpenFour launch](docs/REAL-LAUNCH.md) | Saved creation and graduation reads from MORE’s public BSC testnet fork. Room proofs bind to a specific launch reference. | MORE supplied the reference contracts. Canary separately deployed WATCH. No affiliation is claimed. |
| [Contract balances](docs/BALANCE-PROBE.md) | At block 149353790 the pool held 200,000 TSLAM41395 and the vault held zero. EthereumJS verifies saved account and storage proofs against a pinned state root. | Neither contract is a reporter. This checks public state without authenticating the block through consensus. |
| [Holder eligibility](docs/CENSUS.md) | The test token had only one positive-balance address with empty code at block 145080118. Canary blocks holder enrollment for this snapshot. [All eight sampled launches](docs/cohort-check.json) had at most two funded addresses each at a later checkpoint. | The five-address minimum is a demonstration policy. Counting addresses cannot prove control or distinct people. |
| [RoomPass](contracts/RoomPass.sol) | An in-memory OpenZeppelin ERC-20 assigns one non-transferable ROOM unit to a derived label for each invitation commitment. | ROOM is a local test asset. There is no evidence of personal token ownership. Wallet enrollment is disabled. |
| [Reporting](src/room-worker.js) | Each participant creates a secret locally. Semaphore verifies possession at enrollment and membership at reporting. | The relay can correlate timing. A small roster, shared device or leaked invitation can identify participants. |
| [Moderation](server/store.js) | SQLite persists reports, prevents concurrent duplicates and supports checks against saved receipts. | Reports are public to room observers. No automatic blocking, external notification, independent witness or fraud verdict. |

All hostnames end in `.example`. This exercise makes no allegation about MORE, the test asset or any issuer. The launch evidence and ROOM allocation serve different purposes. A pool with a positive token balance illustrates why blindly accepting every positive address would admit nonhuman contracts.

## Architecture

```text
Browser enrollment → one-time invite + commitment + possession proof → local SQLite relay
All seats filled   → sorted commitments + replayable ROOM allocation → pinned group policy
Domain selected    → local Semaphore proof → relay checks proof and unique nullifier
Room observers     → verify records and save receipts → offline SDK + Solidity recount
```

The relay checks the saved state proof at startup. Room policies also commit to the launch data, room ID, roster, ledger, statement, domain list and review threshold. Anyone with the observer link and access to this loopback service can inspect the full roster of commitments and the report log. [Privacy details](docs/PRIVACY.md) cover leakage, enrollment trust and receipt limits. A static file host alone cannot run the shared room.

## Other ways to explore

- **Solo walkthrough.** Open [the 32-pass Moonfin demo](http://127.0.0.1:43181/index.html). A single worker generates the simulated roster and three example sightings. Add one report with Pass A, retry it, select Non-holder, then open Proof lab. Refresh resets the exercise. Its JSON format and verifier are separate from rooms.
- **Solo development.** `npm run dev` starts Vite on port 43179. `npm start` previews the built solo site there. With preview running, `npm run check:ui` runs the solo Chrome checks. `npm run sample` prints a matching `npm run verify -- PATH_TO_JSON POLICY_PIN LOG_DIGEST --evm` command. See [solo verification](docs/VERIFICATION.md).
- **Public testnet reads.** `node scripts/probe-balance.js` checks the archived proof offline. Optional commands in [OpenFour evidence](docs/OPENFOUR.md) query public providers and expose request metadata. No query is needed to report.

## Scope and release

Canary’s contribution is a specific moderation workflow combining an OpenFour launch reference, a constrained question, secret-bearing browser passes, per-domain duplicate checks and independently portable receipts. [Prior work](docs/PRIOR-ART.md) covers earlier anonymous reporting systems. No user adoption or fraud-prevention results are claimed. Codex assisted with research, design, implementation, testing and documentation.

Original code uses [GPL-3.0-only](LICENSE). See [notices](public/THIRD-PARTY.txt) and [attribution](docs/ATTRIBUTION.md). The source archive excludes proving binaries, local databases and browser secrets. Keep the upstream artifact notices with hosted files and review deployment security before release. The testnet transaction is public. This archive links it to the project, making the deployment address discoverable. HackQuest registration is complete. The X post and project submission are separate steps.
