# A real balance checkpoint for an OpenFour test token

The [captured proof](state-proof.json) establishes two public storage values for **TSLA Market 41395** (`TSLAM41395`), a test token from the third-party MORE project. At BSC testnet [block 149353790](https://testnet.bscscan.com/block/149353790), 19 December 2026 at 08:32:07 UTC, the pool held **200,000 TSLAM41395** and the vault held **0 TSLAM41395**. Both addresses belong to contracts. This is a separate check of the balance input that a future enrollment service would need. No test contract receives a Canary credential.

The name and ticker come from separate historical `name()` and `symbol()` reads on PublicNode at that block. Only the account and balance paths are included in the proof. The test token's label implies no affiliation with an issuer or claim on shares.

| Field | Value |
| --- | --- |
| Chain | BSC testnet, 97 |
| TSLAM41395 contract | [0x54cFa364f251c062cd018216Ba26fa99b5868bEE](https://testnet.bscscan.com/address/0x54cFa364f251c062cd018216Ba26fa99b5868bEE) |
| Pool | [0x6AA99FdE57a3d102bb047d24445dad504D38B526](https://testnet.bscscan.com/address/0x6AA99FdE57a3d102bb047d24445dad504D38B526) |
| Vault | [0xCaDb6AF7945F1adf43e90E61a76306F15C9Da801](https://testnet.bscscan.com/address/0xCaDb6AF7945F1adf43e90E61a76306F15C9Da801) |
| Pool balance in base units | `200000000000000000000000` at 18 decimals |
| Block hash | `0x3a9f958819d1837402c060b9b273a98e25b9b894785c51b0798e6999a1b2526e` |
| State root | `0x863fbef24d9625d65a65edc1ff7cbaa81e536983496f94ef3497fd3605ac7690` |

## Reproduce the check

After installing the locked development dependencies, run these commands separately from the project root.

```sh
node scripts/probe-balance.js
node scripts/probe-balance.js --live
```

The first command runs offline. It uses a state root pinned in [the shared verifier](../src/state-proof.js) and the 8 account, 3 pool and 2 vault proof nodes in the JSON file. It checks the token account against that root, extracts its storage root and code hash, then verifies both storage paths. A valid absence proof yields a zero balance. The script uses [EthereumJS MPT](https://github.com/ethereumjs/ethereumjs-monorepo/tree/master/packages/mpt) and ethers' RLP decoder.

The optional second command obtains a **fresh** sample and prints JSON to standard output. No saved data changes. [PublicNode](https://bsc-testnet.publicnode.com) served [EIP-1186](https://eips.ethereum.org/EIPS/eip-1186) proofs for a recent head during testing. Its historical proof window was short, and the BNB endpoint declined the proof request. The script therefore requests the head and proof in a single batch on PublicNode. It discards mismatched roots, waits until each endpoint reports the same height or higher as finalized and repeats all following checks at the captured block number on both PublicNode and the [BNB Chain testnet endpoint](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/).

- Check chain ID, block hash, timestamp and state root.
- Check token code, contract presence, pool token ordering, vault and decimals.
- Match both `balanceOf` results to `eth_getStorageAt` and the locally verified state proof.

The two endpoints agreed on the saved sample. RPC operators see the caller's IP, timing, public contract addresses, keys and block queries. The CLI accepts no wallet address, signer, credentials or transaction data. Requests can fail if a provider is unavailable, changes proof support, rate limits requests or disagrees with its peer.

Run `node --test test/balance.test.js` for the [offline regression suite](../test/balance.test.js). It accepts the saved proof and rejects changed checkpoint data, falsified pool and vault balances, a truncated account proof, a pool proof supplied for the vault and a missing pool proof.

## What to trust

The header is an input to this check. For independent assurance, compare the pinned root with `eth_getBlockByNumber` at the exact height using a trusted BSC testnet node. The local check trusts the pinned metadata. It does not validate BSC consensus, RPC independence or the source of a redistributed copy of this repository.

The [OpenFour reference token](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/contracts/token/OpenFourToken.sol) inherits Initializable before ERC20. With the OpenZeppelin 4.x [initializer fields](https://github.com/OpenZeppelin/openzeppelin-contracts/blob/v4.9.6/contracts/proxy/utils/Initializable.sol) packed in slot 0, the [balances mapping](https://github.com/OpenZeppelin/openzeppelin-contracts/blob/v4.9.6/contracts/token/ERC20/ERC20.sol) follows in slot 1. The probe uses [Solidity's mapping layout](https://docs.soliditylang.org/en/latest/internals/layout_in_storage.html#mappings-and-dynamic-arrays) to derive each key as `keccak256(abi.encode(holder, uint256(1)))`. The token's runtime bytes match an [ERC-1167 proxy](https://eips.ethereum.org/EIPS/eip-1167), so both reads address proxy storage. The matching nonzero pool value supports this specific interpretation of the slot. This is no guarantee of source equivalence or of the same layout for any other token.

The proof is public. It links two known contracts to balances and establishes no wallet control, human identity, report truth or relationship to a Semaphore pass. A real issuer would need a policy for excluding liquidity pools and vaults, proof of address control, protection for wallet-to-commitment associations, and a common independently auditable roster. The fictional Moonfin board uses its own simulated enrollment.

Sources and chain responses checked on 19 December 2026.
