# Verification record

Rechecked on 20 December 2026. The BSC deployment is public. The observation logs are controlled experiments. The WATCH operator controlled five credentials. Browser counts for the ROOM exercise refer to isolated test contexts.

## Static release · 20 December 2026

The [release check](../scripts/site-ui.js) exercises the static directory over loopback in headless Chrome, including extensionless URLs, the deployment headers, file downloads and a custom 404. External requests, cookies, POSTs and API traffic from the browser fail the check. This is a local rehearsal with emulated viewport widths. Hosted behavior and physical phones need separate verification.

| Case | Observed result |
| --- | --- |
| [Desktop](screens/public-home.png) and [390 px](screens/public-mobile.png) | Root opens the signal. Mobile and desktop widths from 320 to 1366 px checked for horizontal overflow. The site omits shared-room navigation and WATCH seat imports. |
| [Four of five](screens/public-round.png), [mobile](screens/public-round-mobile.png) | Three report proofs exposed, two choices withheld. A blocked new tab offers the private-file fallback. |
| [Same-round handoff](screens/public-moderator.png) | Fresh rounds with 0, 2, 4 and 5 reports produced the same public card before and after transfer. The moderator verified all 20 proofs. Zero and five warned of unanimity. Refresh required another transfer. |
| [Two readers](screens/public-conflict.png) | Unrelated roster rejected. The same card twice produced three matches and no extra votes. Two valid opposing files shared one decision identifier and suppressed the verdict. |
| [Pitch page](screens/public-film.png) | 168 seconds at 1920 × 1080. Native playback, seeking, HTTP range reads and two caption tracks with 21 cues each. |
| Release archives | Six Python packaging tests cover reproducibility, checksums, sensitive fields, links, stale files, graph coverage and movie/caption drift. Run `python3 -B scripts/pack_test.py`. |

The [handoff unit tests](../test/receipt-transfer.test.js) include an unexpected sender, wrong origin, invalid ports, cancellation, timeout and blocked pop-up. A verification error unrelated to the deliberate edit cannot produce a successful drill result. See the [release procedure](RELEASE.zh.md).

## Public card and launch evidence

Run `npm run verify:launch` and `npm run verify:signal`. Two BSC testnet endpoints independently supplied the same [receipt path](LAUNCH-PROOF.md). The offline verifier rejected a one-bit edit in the vault address. The SDK and Solidity implementation agreed on the two samples and both sides of the [conflict drill](example/signal-conflict.json). Comparing the latter detected a shared nullifier. See [launch tests](../test/launch-proof.test.js), [card selection tests](../test/quorum.test.js) and [integration tests](../test/launch-signal.test.js).

With the local room server running, `npm run check:signal` exercised the [token page](screens/signal.png) at widths from 320 to 1366 pixels including a [390-pixel layout](screens/signal-mobile.png). A new single-browser simulation with four reports produced a [group receipt](screens/signal-private.png) and a card with only three decision proofs. The same receipt imported into Moderator showed four reports and yielded an identical card. The independent element loaded on a different local page. No API calls or outside requests were permitted. The script also checked invalid pins, wrong token, duplicate, [edited launch](screens/signal-launch.png) and [opposing majorities](screens/signal-conflict.png).

The 2:48 video shows a new simulation and deliberately displays its internal count. The two bundled demonstration cards come from separate rosters. Their full receipts are excluded. The demonstration relies on local fixtures for trusted roster pins and does not verify real token owners.

## Five-response Field rehearsal

The archived [Field receipt](example/field-bench.json) contains five WATCH sponsorship proofs, five fresh enrollments, three reports, two passes and five acknowledgments. Both the SDK and the local Solidity verifier accepted all 20 proofs. The [result](screens/field-result.png) is an automated test on one machine. No independent people took part.

The [browser test](../scripts/field-ui-test.js) exercised separate host, five participant, relay and reviewer contexts with network access disabled. It rejected an incorrect host file, duplicate joins, duplicate ciphertexts, a modified batch, changed choice and repeated confirmation. Each participant verified the final receipt. See [entry](screens/field-start.png), [check-in](screens/field-checkin.png) and [choice](screens/field-choice.png). A separate unopened witness round passed the offline host pairing check without enrolling anyone.

After setup, `npm run check:field -- --review` tests the public receipt and missing-confirmation rejection using desktop Chrome. A source-only install defaults to that path. A full new rehearsal also needs the operator’s private bench mailbox in `.local/field/bench01`. It is excluded from the distribution. The [moderator browser test](../scripts/moderator-ui.js) covers [desktop](screens/field-inbox.png) and [mobile layout](screens/field-inbox-mobile.png), changed checkpoints, missing acknowledgments, oversized files and draft approval gates.

## Deployed WATCH

The [WATCH creation transaction](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4) finalized on BSC testnet, chain 97, at block **149367427**. PublicNode and OnFinality agreed on the [contract](https://testnet.bscscan.com/address/0x407d1b672CFC7ca559E23E67608EeF779e59045d), deployed code and allocation. Each of five dedicated seat contracts held one WATCH. This independent credential gives no claim on the reference OpenFour token.

After activation the log started empty. Three credentials reported `claim-moonfin.example`. The exercise rejected one duplicate and one edited hostname. Only the accepted reports appear in the [pilot export](example/bsc-pilot.json). The [saved receipt](example/bsc-receipt.json) covers all three. The SDK and Solidity verifier in memory checked these fictional observations offchain.

Run the first command offline. The second is optional and requests fresh historical checks from both public RPCs. They can observe IP, timing and the public transaction and contract identifiers. Neither check requires a wallet or writes to the chain.

```sh
npm run verify:bsc
npm run watch -- audit docs/example/bsc-pilot.json docs/example/bsc-receipt.json --rpc
```

The [offline verifier](../scripts/verify-bsc.js) matched the [creation summary](bsc-receipt.json) to the saved allocation and verified [seven accounts and 24 storage slots](example/bsc-storage.json) against the pinned root for block **149367796**. It compared the constructor input hash and runtime hashes with the local build. It replayed the three saved proofs from zero and exercised the duplicate and edited-domain controls. This later checkpoint proves state relative to the pinned root. It does not prove receipt inclusion in the earlier creation block.

The browser also replayed five submissions and rejected an edited balance. The [desktop](screens/bsc.png) and [mobile viewport](screens/bsc-mobile.png) checks downloaded exact copies of the log, receipt and state proof, then opened the moderator view with the same three reports. The automated browser check blocked API and third-party requests. The explorer link is optional and leaves the local app.

The [pilot page](http://127.0.0.1:43181/pilot.html#bsc) and [moderator page](http://127.0.0.1:43181/moderator.html#bsc) display the saved round. An offline check does not independently validate chain consensus. The hash in local materials links to a public deployment address. Obtain approval before publishing the project’s association with that address.

## Separate WATCH rehearsal

Run `npm run watch -- example verify` after installation. Both engines verified three different sample reports and the local contract accepted five enrollment proofs. [Two providers](watch-probe.json) returned the expected token runtime at block 149359118 for the same **read-only** input. The rehearsal produced no transaction. The [27 chain acceptance tests](../test/watch-chain.test.js) use mocked providers. The [operator tests](../test/watch-order.test.js) use an inert object without a wallet. The full suite passed 185 tests, including the [deployed pilot](../test/bsc-pilot.test.js) and [state path tests](../test/bsc-storage.test.js). See [WATCH](WATCH.md) for limitations and [the constructor tests](../test/watch-evm.test.js) for negative cases.

`npm run check:watch` opened one organizer and five isolated participants, loaded a fresh empty log, rejected a wrong credential, accepted three reports, rejected one duplicate and an edited domain, and detected rollback. A second local trial assembled five separately generated enrollment responses. All controls ran on one computer. No API or cross-origin requests were needed from the WATCH page. [Desktop](screens/pilot.png), [mobile viewport](screens/pilot-mobile.png) and [node evidence](screens/pilot-probe.png) are included.

## Moderator workflow

Run `npm run check:moderator` with the loopback room server and Chrome. [Desktop](screens/inbox.png) and [mobile](screens/inbox-mobile.png) captures cover ROOM and WATCH. The browser rejected a rollback even with a matching replacement receipt, disabled closure and drafting before both manual checks, and downloaded English and Chinese versions of the [exercise draft](screens/moderator-caution.png). The file and sample checks blocked API and external requests. Separately, `npm run check:rooms` tested the moderator link from a new three-seat room and refreshed the log via a local read. [Decision tests](../test/moderation.test.js) check that new reports for the selected domain invalidate a prior decision.

## Recount the five-seat ROOM exercise

From the room homepage, select **Verify a saved room** → **Verify five-seat log** → **Test a missing report**. The [omission test](screens/omission.png) recomputes the head after removing one report. Both remaining proofs pass. The three-entry receipt detects the rollback. You can also import an exported log and a receipt kept separately.

```sh
npm run audit:room -- docs/example/five-seats.json docs/example/five-receipt.json
npm run audit:room -- docs/example/room.json docs/example/first-receipt.json
npm run audit:room -- docs/example/room.json docs/example/receipt.json
node scripts/probe-balance.js
npm test
```

The [ROOM log](example/five-seats.json) and [observer receipt](example/five-receipt.json) come from five separate browser contexts plus the observer. Five commitments locked with no preloaded signals. One participant reported, then made a duplicate attempt. Two more contexts submitted concurrently. Two remained silent. All views reached three verified entries for the first fictional domain. The independent CLI replays five local ROOM balances, three proofs and a three-entry prefix.

The [minimum room test](example/rooms-result.json) uses three isolated participants and one observer. It starts at zero, generates three distinct credentials, submits four requests and counts three. It checks that each report body contains only the domain and proof, that cookie, referrer and authorization headers are absent, and that there were no off-origin browser requests. The observer and a participant can independently export checkpoints at sizes three and one. Both are valid against [the longer log](example/room.json). At unanimity the UI warns that participation is inferable.

Run `npm run check:rooms` with the room server listening on 43181 and Google Chrome installed. [Desktop](screens/rooms.png), [mobile](screens/rooms-mobile.png), [observer](screens/moderator.png), [reporter](screens/reporter-mobile.png) and [state proof](screens/chain-proof.png) captures are included. The automated Chrome tests simulate mobile viewport sizes. This is not a physical-device test.

### Separate installations over files

With both `npm run rooms` and `npm start` running, `npm run check:exchange` opens an observer on 43181 and five isolated contexts on the static client on 43179. See the [instructions](EXCHANGE.md), [mobile roster](screens/device-mobile.png) and [inclusion check](screens/device.png). The test rejects all participant API calls, non-GET participant requests and off-origin requests. Participants exchange JSON files through the test driver. No enrollment file contains a raw invitation. The observer rejects a mismatched invitation proof. Three reports count after a duplicate and a domain edit are rejected. Two passes abstain. All five validate the final history. A participant rejects a rollback and the separate auditor verifies the saved files in both engines. This is a single-machine test without external participants.

The shared room browser test also modifies the relay response, retaining its success flags and both balance amounts while deleting a pool proof node. The browser independently rejects it. The static client can run the same state check without a relay.

## Independent layers

| Check | Evidence |
|---|---|
| Real issuance and graduation | [Archived receipt](REAL-LAUNCH.md). PublicNode and OnFinality returned matching evidence. The reference deployment belongs to MORE. Canary created the separate WATCH contract. |
| Public state | [EIP-1186 proof](BALANCE-PROBE.md). A local verifier accepts the pinned snapshot and rejects an altered amount, wrong root, damaged paths and a mismatched vault. |
| Holders | [Census](CENSUS.md) and [preflight test](../test/preflight.test.js). The real sample cannot support private enrollment. An [existing SIWE example](../test/siwe-fixture.test.js) tests successful signer recovery and a mismatched address. No Canary challenge was signed. External wallet enrollment in ROOM remains disabled. |
| Issuance and reports | [ROOM contract tests](../test/ledger.test.js) and [room tests](../test/room.test.js). Includes proof of enrollment credential possession, duplicate allocation, concurrent writes, persistence across reopen, wrong group, cross-room and invalidated history. |
| Independent audit | The CLI replays the local ERC-20 contract and verifies each proof via the SDK and the [Solidity verifier](EVM.md) in addition to the application rules. The ROOM audit needs no wallet or chain write. |

## Earlier solo walkthrough

Checked locally on 2026-12-19. The [example log](example/log.json) and [moderator brief](example/review.txt) were downloaded by the browser test. Later solo UI tests create fresh sessions, so their random values differ. The expected counts are identical.

### Recount the saved browser export

Run from the project directory with the locked packages installed. Verification alone needs no proving files.

```sh
npm run verify -- docs/example/log.json 0x8cfe0525ed04e09185df3d9ede262a11e1efafd6b146cc854ca71373148dcaf8 0x6c98ac0290f1f9790afc7577a272c00c7b0db0029e48ca26c3277cdb96c84795 --evm
```

Both engines accepted **4 proofs**. Counts were 3 for `claim-moonfin.example`, 1 for `fin-rewards.example` and 0 for `moonfin-drop.example`. Only the first domain entered the review queue. The example pins are shipped together for reproducibility. A real reviewer must get the trusted pin and digest independently.

To test a negative case, change the last digit of the digest in the command. Expect `Rejected: Log digest mismatch` and a nonzero exit. To exercise an actual invalid proof with an unchanged policy, use **Test replay & tampering** in the browser or run the tests below.

### Local validation matrix

| Check | Reproduce | Observed result |
|---|---|---|
| Enrollment, scopes, exports, local artifacts | `node --test test/board.test.js` | 13 passed. Includes competing submissions, different valid proofs with the same nullifier, wrong domain, wrong roster, modified records, missing rows and ineligible identity. |
| Launch provenance | `node --test test/launch.test.js` | 4 passed. Includes fabricated and malformed events and a mocked RPC receipt. |
| Solidity compatibility | `node --test test/evm.test.js` | 1 passed. Valid proof and negative cases for changed message, scope, root and nullifier. |
| Browser → JSON → local EVM | `npm run check:ui` with the preview running | Pass A triggers review. A retry and a non-holder are refused. The JSON passes in memory, a truncated file fails in the browser and the correct file passes. |
| Responsive UI | Same Chrome script | [1366 px](screens/watchlist.png) and [390 px](screens/mobile.png) captures, [proof log](screens/proof-lab.png) and overflow checks at 320, 360, 768, 1024 and 1200 px. No browser errors or off-origin requests observed in the tested flow. |
| Testnet | `npm run read:openfour -- --block 149351181 --publicnode` | Matched the saved registry, Core, tools, block and preset data via a second public endpoint. Historical RPC retention may vary. |
| License inventory | `npm run notices -- --check` | Matched the static notices generated from the build graphs. |

These checks are functional evidence on one development machine. No physical phone testing, browser compatibility matrix, production audit, independent human enrollment, public project uploads or external notifications are claimed.
