# OpenFour launch provenance

A ticker can be reused by unrelated projects. In the shared room, reviewers agree on the same launch by checking the [room policy](../src/room-policy.js). It binds the chain, fork Core, token, preset, creation transaction, graduation block and hash, a digest of the complete launch record and a later state checkpoint. The roster, room ID, local allocation and question are part of the same pin. Replacing any of them changes which proofs the room will count.

**The reference asset is TSLAM41395 from [MORE’s public OpenFour fork](https://www.hackquest.io/projects/MORE) on BSC testnet.** Canary reads an existing deployment. MORE’s token is a test reference for a fictional exercise. No participant receives that token, and Canary makes no allegation about it.

## Token page integration

The [component](BOOST.md) verifies an actual [TokenCreated inclusion path](LAUNCH-PROOF.md) in the browser for the reference launch. It compares the trusted page's chain, Core, token and preset to the event and the WATCH policy. It requires the expected roster pin independently of the [card](SIGNAL.md). Only this test launch is supported. The demo does not call a hosted Boost service.

## Three additional checks

| Check | Result | What it establishes |
| --- | --- | --- |
| [Launch record](REAL-LAUNCH.md) · [JSON](real-launch.json) | Creation at block 145080101 and graduation at 145080118. PublicNode and OnFinality agreed on the recorded evidence. | The creation log matches the OpenFour ABI, the token record and vault mint. The fork’s Core and Registry implementation addresses matched their developer-source counterparts at graduation. Fork configuration and administration can still differ. |
| [Candidate census](CENSUS.md) · [JSON](census.json) | At graduation, four addresses appeared in transfers. Two held zero, one positive holder had code, and one positive holder had empty code. | Even a rule counting every positive address would have admitted at most two. The candidate list cannot support the three-report threshold or the five-seat policy for holder enrollment. |
| [Storage proof](BALANCE-PROBE.md) · [JSON](state-proof.json) | At a later block, 149353790, the pool held 200,000 units and the vault held zero. | The saved proof authenticates two public contract balances relative to a pinned state root and a specific storage layout. It does not establish receipt inclusion, consensus finality, or ownership of any wallet. |

The standard server disables wallet enrollment. The [preflight check](../src/room-policy.js) also blocks the historical snapshot based on the saved census. A code-free address is only a candidate. It may be inaccessible or controlled by someone who also controls other addresses. A testnet balance cannot be substituted for a proof of control.

## What a shared room verifies locally

The [evidence service](../server/evidence.js) runs at startup and when a participant requests the balance check. It validates the account and storage paths and requires rejection of a pool balance inflated by one base unit. The [browser verifier](../src/state-proof.js) repeats the full path and altered-value checks against the pinned root. It ignores the server’s verdict. The [CLI auditor](../scripts/audit-room.js) replays the evidence separately. None of these steps needs a live blockchain connection.

Invited browsers use **ROOM**, a local exercise asset. [The Solidity contract](../contracts/RoomPass.sol) gives one non-transferable unit to each of 3–8 public labels, derived from the room ID and a Semaphore commitment. [The relay](../scripts/ledger.js) executes the constructor in memory and reads every balance, total supply and decimals. The room policy checks the runtime code hash and complete allocation. The offline auditor executes the contract again. These labels have no corresponding signing requirement. The enrollment proof establishes knowledge of a pass secret and carries no BSC balance claim.

## Reproduce the evidence

After installing the full locked dependencies, these checks work offline.

```sh
node scripts/probe-balance.js
node --test test/balance.test.js test/launch.test.js test/ledger.test.js
npm run audit:room -- docs/example/room.json docs/example/receipt.json
```

The following optional commands send read-only queries to public BSC testnet providers. Run them individually. Providers can see IP, timing, public addresses, transaction hashes and block queries. Historical reads can fail if state is pruned or requests are rate-limited.

```sh
node scripts/find-launch.js --check
node scripts/census.js
node scripts/cohort-check.js --check
node scripts/probe-balance.js --live
npm run read:openfour
npm run read:openfour -- --block 149351181 --publicnode
```

The first four commands check the MORE launch, recompute the eligibility census, [recheck eight token supplies](CENSUS.md) and request a fresh balance sample respectively. The last two inspect the separate **developer-source deployment** at the latest finalized block and at the archived height. The [developer-source snapshot](testnet-read.json) at 149351181 recorded Registry and Core pointing to each other, the published Tools address and an active Bonding V1 preset. The [reader](../scripts/read-launch.js) also supports a public Bonding V1 receipt via `--tx`. Its receipt path is covered by mock RPC tests. The MORE launch uses [a dedicated fork reader](../scripts/find-launch.js).

## Solo exercise and future integration

The 32-pass solo walkthrough uses [a synthetic Moonfin event](../src/launch.js) with the public developer-source ABI and addresses. Its fixed snapshot, members and balances are simulated. The separate [solo policy](../src/policy.js) accepts exactly that fixture. Anyone can fabricate an ABI-compatible event, so successful decoding alone provides no chain evidence.

[OpenFour](https://openfour.dev/) offers Contract Hub for launch mechanisms and Boost for branded launchpads. A developer-controlled frontend can use the local component to display the verified threshold outcome for the supported launch. Canary currently has no listing or partnership. The [classic Four.meme TokenManager2](https://github.com/four-meme-community/fourmeme-docs/blob/main/docs/integration-guide.md) emits an incompatible `TokenCreate` event.

For a pilot, independently validate the launch receipt and snapshot, define fair rules for pools, vaults and smart accounts, and check that enough participants can enroll. Verify control only with consent. Publish a single independently witnessed group root and separate enrollment from report delivery. Avoid holder-specific RPC queries when a user submits a report.

## Source baseline

Reviewed 2026-12-19 at Four.meme’s [OpenFour documentation revision 079a45e](https://github.com/four-meme-community/openfour-docs/tree/079a45e9c3358c9f357c84f336c7d915c9f0e9fc). The solo fixture’s developer addresses and Bonding V1 ID come from the [testnet developer-source configuration](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/source/bsctestnet.json). Event and method declarations follow the MIT-marked [IOpenFourCore](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/contracts/interfaces/IOpenFourCore.sol) and [IOpenFourRegistry](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/contracts/interfaces/IOpenFourRegistry.sol) interfaces. See the [integration guide](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/docs/integration-guide.md) §§2–4 and 10–11 for discovery, runtime fields, indexed topics and packed tags.
