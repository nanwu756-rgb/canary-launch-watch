# A real OpenFour launch on BSC testnet

Canary’s [archived read](real-launch.json) checks an existing public launch against two RPC providers. The asset and its contracts belong to [MORE’s public OpenFour testnet fork](https://www.hackquest.io/projects/MORE). MORE published its Core, Registry, example token and graduation transaction. This is third-party interoperability evidence. Canary did not deploy those contracts, launch this token, send these transactions or recruit its holders.

## Reproduce the read

After `npm ci`, run from the project root.

```sh
node scripts/find-launch.js --check
```

Omit `--check` to print JSON. The script reads [PublicNode](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/README.md) and [OnFinality](https://www.onfinality.io/en/rpc-assistant/binance-smart-chain-developer). It requires matching reports. Allow roughly two minutes for paced public requests and retries. A timeout, pruned historical state or exhausted rate limit can prevent replay. The command exits with an error if either provider fails. Neither endpoint receives any enrollment, commitment or proof. Each provider can see your IP, the public transaction hashes and queried contracts.

## Evidence and interpretation

1. Read `Core.tokens(token).createBlock` for [TSLA Market 41395](https://testnet.bscscan.com/token/0x54cFa364f251c062cd018216Ba26fa99b5868bEE). The resulting height, 145080101, narrows the original log search to a single block. Filter on the Core emitter, `TokenCreated` signature and indexed token topic. Replay uses the discovered [creation receipt](https://testnet.bscscan.com/tx/0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3). The script checks the canonical block response, success, exact ABI re-encoding, all shared configuration fields and the mint to the launch vault.
2. Pin subsequent state reads to [block 145080118](https://testnet.bscscan.com/block/145080118), the [graduation transaction](https://testnet.bscscan.com/tx/0x750cfa5e44a7ef1d817b888da3edad0d90ba9bd649a3b483e812d857fb4fc7b1) block. Verify Registry ↔ Core discovery. Read the [ERC-1967 implementation slot](https://eips.ethereum.org/EIPS/eip-1967) at both fork proxies and both [OpenFour developer-source proxies](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/source/bsctestnet.json). The respective addresses match at that height. Presets, owner privileges and module parameters can differ by fork.
3. Infer the pool from the graduation transfer out of the vault for the supply reserved outside the sale. Confirm both addresses have code and the pool returns the launch token as `token0()`. Read [ERC-20](https://eips.ethereum.org/EIPS/eip-20) decimals, supply and balances at that same end-of-block state.

| Public contract | TSLAM41395 balance, 18 decimals | Simple positive-balance predicate |
| --- | ---: | --- |
| [Pool](https://testnet.bscscan.com/address/0x6aa99fde57a3d102bb047d24445dad504d38b526) | 200,000 | Pass |
| [Launch vault](https://testnet.bscscan.com/address/0xcadb6af7945f1adf43e90e61a76306f15c9da801) | 0 | Fail |

These two contracts illustrate a policy pitfall. Automatically enrolling every address with a positive balance would grant the liquidity pool a seat. A production issuer would need explicit rules for pools, vaults and smart accounts, plus proof of control and a publicly pinned eligibility snapshot. Neither contract participates in the synthetic Moonfin board.

This replay relies on RPC responses for block history and receipt inclusion. Consensus verification lies outside its scope. A [separate offline storage proof](BALANCE-PROBE.md) checks the same two contract balances against a later checkpoint at block 149353790. It does not cover these earlier receipts.

The original launch is dated 2026-11-27. Sources and reads were checked 2026-12-19. See [OpenFour interface attribution](OPENFOUR.md) for ABI provenance.
