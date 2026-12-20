# WATCH · BSC testnet pilot

**One deployed contract cohort, five test seats, one operator.** Canary checked an existing OpenFour fork and issued an independent credential on BSC testnet. Each of five dedicated seat contracts holds one locked WATCH. A single operator controlled all five test credentials and generated the reports. This demonstrates credential-level verification without establishing five independent people or ownership of the reference token.

[Inspect the deployed round](http://127.0.0.1:43181/pilot.html#bsc) · [Review it as moderator](http://127.0.0.1:43181/moderator.html#bsc) · [中文说明](WATCH.zh.md)

## Deployment record

| Field | Observed value |
| --- | --- |
| Network | BSC testnet, chain ID 97 |
| Creation transaction | [`0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4`](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4) |
| Block | [149367427](https://testnet.bscscan.com/block/149367427) |
| WATCH contract | [`0x407d1b672CFC7ca559E23E67608EeF779e59045d`](https://testnet.bscscan.com/address/0x407d1b672CFC7ca559E23E67608EeF779e59045d) |
| Allocation | Five separate contract seats, one WATCH each |
| Offchain result | Three accepted reports on `claim-moonfin.example` from an empty log. One replay and one domain substitution were rejected. |

PublicNode and OnFinality agreed on the successful finalized creation, runtime code and allocation. The [checker](../scripts/watch-chain.js) verifies receipt inclusion at the reported transaction index, derives the token address from creator and nonce, compares the complete constructor input, and reads the token, verifier and seats at the end of the creation block. It requires agreement between providers and relies on them for chain history. The reports are fictional. They were generated after activation and checked offchain with the Semaphore SDK and Solidity in memory. No report was posted to BSC.

## Verify without a wallet

Follow the [build instructions](../README.md) and run `npm run rooms` for the pages above. In a separate terminal run the offline check against the [deployed-round log](example/bsc-pilot.json) and [saved receipt](example/bsc-receipt.json).

```sh
npm run verify:bsc
```

The [saved account and storage proofs](example/bsc-storage.json) cover seven accounts and 24 storage slots at the later block **149367796**. The verifier uses a [pinned state root](../src/bsc-example.js) and checks code hashes, supply, seats, balances and credential commitments. This evidence describes the allocation at that checkpoint. It does not independently authenticate the earlier creation receipt or validate consensus. For an optional fresh, **read-only** cross-check, run the following command.

```sh
npm run watch -- audit docs/example/bsc-pilot.json docs/example/bsc-receipt.json --rpc
```

Both providers see request timing, IP and public transaction or contract identifiers. No private seat file or report goes to those RPCs. Pruned history, provider disagreement or rate limits can prevent a fresh check. Neither verification command issues a token or sends a transaction. There is no reason to redeploy to inspect this pilot.

### Check the two heights separately

The [deployment summary](bsc-receipt.json) records five mints at block 149367427, a transfer value of zero and 7,219,773 gas at 0.1 gwei for a fee of 0.0007219773 tBNB. `node scripts/watch-receipt.js` rechecks the public receipt and log entries through BNB Chain and PublicNode. It intentionally omits the sender address and full transaction input.

The proof provider could no longer serve storage proofs at the deployment height. The project captured a later [finalized state at block 149367796](https://testnet.bscscan.com/block/149367796). The token proof covers supply, round, roster length, verifier address, five holder addresses and their five balances. Five seat proofs cover each controller and verifier address. A seventh proof authenticates the verifier code hash. The [layout](../src/bsc-storage.js) follows the compiler output. This snapshot and the earlier creation checks support different claims. The [browser](screens/bsc-evidence.png) checks the later state paths and report proofs. It displays saved deployment metadata.

Run `node scripts/bsc-capture.js --check` to compare the saved header and its finality with both providers. Without arguments, the same command attempts a new read and writes JSON to standard output. A new snapshot will usually have a different root. Do not replace the bundled evidence or its trust anchor with an unchecked response.

**Release decision.** The public hash links to the deployer address and constructor data. Including this guide, the evidence files or footage of the deployment in a published package could connect that address with the project team. The submitter must decide whether to disclose that association before release. Never include private seat files, wallet data or local operator state.

## Separate rehearsal and shared room

The [WATCH rehearsal](http://127.0.0.1:43181/pilot.html) uses another disposable roster. The [probe](watch-probe.json) executed its constructor read-only on two endpoints at block 149359118, each estimating 7,278,228 gas. That estimate is unrelated to the deployed transaction’s actual fee. The local rehearsal substitutes the two OpenFour getter results. It has no deployment hash or height. Its proof scope cannot carry over to the activated round.

```sh
npm run watch -- example verify
```

The command checks [rehearsal enrollments](example/watch-batch.json), [local allocation and reports](example/watch-board.json) and [rehearsal receipt](example/watch-receipt.json). For fresh disposable data use `npm run watch:sample`. The Chrome test `npm run check:watch` requires the room server. The optional read-only probe `npm run watch:probe -- 149359118` submits the fixed public rehearsal input to both RPC providers. The [shared ROOM exercise](http://127.0.0.1:43181/) has a separate SQLite relay, invitation policy, in-memory token and log format.

## What makes a seat eligible

[CanaryCohort](../contracts/CanaryCohort.sol) uses an OpenZeppelin ERC-20 with zero decimals. Its constructor only accepts chain 97. It queries the Registry of [MORE’s existing OpenFour testnet fork](REAL-LAUNCH.md) for the Core, then checks the launch token and preset in Core.tokens. A different Registry target, token or preset causes a revert. This is a read integration with a third-party test launch. WATCH is an independent, no-value test credential. It confers no ownership of TSLAM41395. [Direct issuance on the developer Core](PILOT-OPENFOUR.md) needs operator authorization.

The constructor deploys Semaphore’s verifier and five to eight CanarySeat contracts. For each strictly increasing commitment, the seat verifies a depth-five singleton proof of knowledge with a scope bound to the network, reference Core, reference token and round. The message includes the commitment. Only then does that seat receive one WATCH. No later mint, approval or transfer is available. Seats have no general execution or withdrawal function. Never send them assets. A proof can be copied. Replaying an enrollment cannot transfer control of its secret. An issuer can still choose the roster, duplicate a cohort in a separate deployment or control many seats itself.

Each group is reconstructed from all the controller commitments in the allocation. A [room pin](../src/watch.js) binds the mode, launch, chain, round, roster, runtime, balances, credential contract addresses, deployment evidence, threshold and domain list. A report uses a different scope from enrollment, one per pin and domain. Anonymous proofs count distinct credentials. They do not establish different humans, a personal wallet balance, receipt of a link or harmful intent. A full count exposes participation. File delivery can reveal the author. Compare policy pins and keep receipts independently to detect changes to an observed history.

## Assemble a fresh roster

Optional local preparation for a new rehearsal creates five separate test secrets. These test secrets can all belong to one person. Skip this section to verify the deployed round. Each run needs a new name. Files are local, unencrypted and owner-readable. Keep every PRIVATE file away from public exports, screenshots, chat and source control.

```sh
npm run watch -- prepare trial
npm run watch -- review trial
npm run watch:desk -- trial
```

The last command prints a random loopback URL on port 43183. The default desk only displays the locally recompiled plan. Stop it with Ctrl+C. Files live in `.local/watch/trial/`. The disposable public example is unusable for deployment because its secrets were discarded.

For a participant-controlled trial, the organizer can run `npm run watch -- invite group`. After consent, give each participant the same `.local/watch/group/round.json`. Each runs `npm run watch -- join mine round.json` on an independent installation. They keep `.local/watch/mine/seat-PRIVATE.json` and return only `seat-enrollment.json`. Five to eight enrollment responses from that round can be assembled after renaming them locally to avoid collisions.

```sh
npm run watch -- assemble group a.json b.json c.json d.json e.json
npm run watch -- review group
```

The organizer can associate respondents with commitments. Before publication, obtain consent to disclose the commitments and enrollment proofs. No participation data is transmitted by these preparation commands.

## Run a report round

1. Open **Holder pilot** and **Load pilot** with `rehearsal.json` or a separately verified activated file. Compare the full pin under **View**. The browser only checks internal consistency, proof validity and history. An imported chain claim requires the separate RPC audit below.
2. On each participant’s installation, choose **Open private seat** with their own PRIVATE file. A worker derives the credential locally. It never posts the seed. **Save report file** produces only a domain and a proof. Use a delivery method appropriate to the privacy risk.
3. The organizer uses **Import reports**. Every file is independently checked, order randomized and duplicates rejected. A single organizer should keep one canonical copy. Export the new pilot after each batch. A refresh loses unsaved changes. This is a file workflow with no network anonymity, global consensus, rollback-proof storage or automatic transfer.
4. Participants load the latest export in the original tab, check inclusion and save an independent receipt. A fresh tab has no prior history. For an offline rehearsal use `npm run watch -- audit EXPORT.json RECEIPT.json`. Recheck each separately retained receipt to detect inconsistent versions.

## Future operator runs

The current deployment is complete. Any future deployment needs a separate decision about participants, publication of commitments and enrollment proofs, the operator wallet, and a new transaction. The [operator desk](../scripts/watch-desk.js) is separate from participant and observer pages. Keep it in review-only mode during rehearsal. Review [testnet faucet conditions](PILOT-RULES.zh.md) before considering another pilot.

A future activation must start with an empty report log and freshly scoped proofs. A successful WATCH deployment establishes a test-credential allocation. It confers no endorsement, financial value, trading rights or claim on the asset it references.
