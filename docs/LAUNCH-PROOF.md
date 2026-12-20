# OpenFour launch receipt proof

Canary verifies that an OpenFour Core emitted the expected `TokenCreated` event in a successful transaction on BSC testnet. The [sample](REAL-LAUNCH.md) comes from [MORE's public OpenFour fork](https://www.hackquest.io/projects/MORE). It predates Canary. This evidence concerns the launch token, independently of the WATCH credentials or any reporter's choices.

## Replay

Run the first two commands offline after installing the locked dependencies. The third is optional and sends public queries to two testnet providers.

```sh
node scripts/launch-proof.js
node --test test/launch-proof.test.js
node scripts/launch-proof.js --live
```

The [browser and Node module](../src/launch-proof.js) exposes `await verifyLaunchProof()`. It checks the [bundled path](example/launch-proof.json) against constants embedded separately in the module. Passing `alteredLaunchProof()` instead toggles a single bit of the vault address in a copy. The receipt still decodes, but its leaf no longer matches the committed branch. The offline command requires both a successful verification and rejection of the altered copy.

## Checkpoint

| Item | Pinned value |
| --- | --- |
| BSC testnet | Chain 97, [block 145080101](https://testnet.bscscan.com/block/145080101), 2026-11-27 01:03:16 UTC |
| Block hash | `0xb688dcddb5b28607b2cc5f0a7ad2b3e90f68aa5f812c898f762f3fe12d24c091` |
| Block header receipts root | `0xf6f4241fd987699a3e116913f68ec73ea7e9745bc8c7ff362bc33bc26d4e05a6` |
| [Creation transaction](https://testnet.bscscan.com/tx/0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3) | Zero-based transaction index 2, RLP key `0x02` |
| Event position | Index 19 within the receipt, index 23 across the block |
| Saved path | Two branch nodes and one leaf, 3,690 bytes before JSON and hex encoding |

On 2026-12-19 the [BNB Chain testnet endpoint](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) and [PublicNode](https://bsc-testnet.publicnode.com) returned matching block hashes and receipt roots. The [capture script](../scripts/launch-proof.js) read four receipts per provider, rebuilt both tries in memory and required identical paths. The `--live` replay also matched the saved path. The `--emit` option prints the reconstructed evidence for comparison. Public nodes can observe the caller's IP and queries. Historical serving and rate limits may change.

## What is checked

- [EIP-2718](https://eips.ethereum.org/EIPS/eip-2718#receipts) specifies the receipt key as the RLP-encoded transaction index. The script uses that key directly. The receipt stores the [execution status](https://eips.ethereum.org/EIPS/eip-658), cumulative gas, bloom and ordered logs. This block contained legacy receipts. The [offline tests](../test/launch-proof.test.js) also cover synthetic type 1–4 envelopes and reject unknown encodings.
- [EthereumJS MPT](https://github.com/ethereumjs/ethereumjs-monorepo/tree/master/packages/mpt) reconstructs a sparse trie using the pinned root. The verifier retrieves the receipt at the exact key and requires the canonical ordered path. It rejects missing, extra and reordered nodes.
- The [OpenFour interface](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/contracts/interfaces/IOpenFourCore.sol) defines the event. The verifier checks the emitting Core, topics and full encoded data against the [public launch reference](real-launch.json). It re-encodes the event and checks the token, preset, launch vault, name, symbol and maximum supply.

## Boundaries

The receipt root is a trusted input. For independent assurance, compare it to a trusted finalized header at the pinned height. This verifier does not establish BSC consensus. A transaction hash and a block-wide log index are absent from a consensus receipt. The online capture checks the hash at position 2 against the block's transaction list and counts preceding logs to obtain index 23. Offline, the proof authenticates the receipt at index 2 and the event at position 19 within it. The returned `logIndex` is the pinned block-wide reference.

Only the target receipt leaf and necessary branch nodes are retained. Sibling entries contain hashes. The target leaf necessarily includes all twenty public logs of this one receipt, including public address topics such as the launch creator. No other receipts, RPC sender fields, raw transactions, transaction signatures or participant data are exported. A launch receipt establishes neither ownership nor eligibility. See the [separate balance checkpoint](BALANCE-PROBE.md) for storage evidence.
