# Optional EOA pilot rehearsal

[CanaryPilot](../contracts/CanaryPilot.sol) is a fallback for a future, consent-based trial with externally owned accounts (EOAs). **No token was deployed.** PILOT is an independent, no-value exercise credential. Its constant `referenceToken()` points to [TSLAM41395 on MORE’s OpenFour testnet fork](REAL-LAUNCH.md) for context only. This grants no rights, affiliation or access to that asset. The normal shared-room exercise continues to use local ROOM passes.

## Run without a wallet

From the project root after installing the locked dependencies, run the following offline checks.

```sh
node scripts/pilot-token.js
node --test test/pilot-token.test.js
```

The [rehearsal](../scripts/pilot-token.js) compiles Solidity 0.8.30 with [OpenZeppelin ERC20](https://docs.openzeppelin.com/contracts/5.x/api/token/erc20) 5.4.0, Cancun and 200 optimizer runs. A fresh in-memory EthereumJS EVM uses chain ID 97. It executes the constructor with five deterministic labels, compares runtime bytecode exactly, then reads the allocation. The [tests](../test/pilot-token.test.js) exercise each supported roster size and invalid inputs.

The optional command below sends only the fixed synthetic test vector to a [BNB Chain public testnet node](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/). The provider can observe the caller’s IP, code and labels.

```sh
node scripts/pilot-token.js --rpc
```

After checking chain ID, the CLI pins a finalized block and runs [eth_call and eth_estimateGas](https://ethereum.org/developers/docs/apis/json-rpc/) for contract creation. There is no sender, wallet, signature or broadcast. The node discards execution state. A fresh run uses a new block and may produce a different estimate.

| Recorded 19 December 2026 | Result |
| --- | --- |
| Testnet block | [149358769](https://testnet.bscscan.com/block/149358769) |
| Block hash | `0x6fe5095b17cb3a8cd4c0cd1d044cea78416693defc9911215589c2da49a2820c` |
| Five-label creation input hash | `0x5de1930bad21f141d532ca738942bc0012d7c8f67d79d1baf797ccaa3b6b94ff` |
| Runtime hash, local and RPC | `0xe039476bb04a8b951630889afe7b3d013b4384f6870d741e1827b78777bd34a9` |
| Estimated creation gas | 501,163 gas units. No fee paid. |

## Scope and limitations

- The constructor requires [chain ID](https://docs.soliditylang.org/en/latest/units-and-global-variables.html#block-and-transaction-properties) 97 and five to eight distinct nonzero addresses without code at construction. Each receives one indivisible unit. Transfers and approvals revert. There is no owner, later mint, burn or recovery function.
- Code absence cannot establish control, personal identity or future code status. One person may control multiple addresses. Wallet authentication and any real enrollment require separate checks.
- `compilePilot()` returns the ABI and hex creation and runtime bytecode. `pilotData(addresses)` performs local ABI encoding only. It cannot check deployed code. The CLI has no roster input. Runtime bytes exclude roster-specific immutables. A matching runtime hash alone cannot authenticate the initial distribution.
- A deployment would reveal the address list in constructor data, mint events and balances. Never submit real participant data to a public simulation service. Any live trial requires separate authorization and informed consent.
