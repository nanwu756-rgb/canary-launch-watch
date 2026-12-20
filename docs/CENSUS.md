# Can the historical testnet launch support three reporters?

**No.** At the end of BSC testnet block 145080118, this token had **one positive-balance address with empty runtime code** and **one positive-balance contract**. Including both would still leave the board below its three-address threshold. Do not request signatures or enroll participants for this snapshot.

## Reproduce the aggregate check

Run `node scripts/census.js` after `npm ci`. Compare the output with [the saved aggregate](census.json). On 2026-12-19 the check returned the following counts for the third-party [MORE launch](REAL-LAUNCH.md).

| Measurement | Count |
| --- | ---: |
| Inclusive blocks, 145080101 through 145080118 | 18 |
| Transfer logs, including zero-value events | 4 |
| Distinct nonzero addresses in those events | 4 |
| Addresses with positive balance and empty code | 1 |
| Addresses with positive balance and deployed code | 1 |
| Addresses with zero balance | 2 |

The script verifies chain ID and the two pinned block hashes. It scans this token’s [ERC-20 Transfer events](https://eips.ethereum.org/EIPS/eip-20#transfer-1) from creation to graduation. For every nonzero address in the events, it checks the net amount against `balanceOf` and queries `eth_getCode` at the same end-of-block state. The summed balances and net issuance both match `totalSupply`. A provider or reconciliation error prevents a result.

The [public testnet RPC](https://bsc-testnet.publicnode.com) sees the caller’s IP, timing and public queries. Candidate addresses stay in process memory and are used for those reads. The script prints aggregate counts only and suppresses provider errors that might echo calldata. It writes no roster or transaction data. As with any RPC read, these results depend on that provider’s historical data and the token’s reported accounting.

An empty code response cannot establish who controls the address. This census demonstrates no ownership, unique people or willingness to participate. The historical sample supports read-only checks of launch provenance and eligibility limits. The synthetic Moonfin board remains a separate demonstration.

## A second check across eight launches

At BSC testnet [block 149356018](https://testnet.bscscan.com/block/149356018) on 19 December 2026, **each of eight sampled tokens had its entire supply covered by at most two addresses**, even including contracts. This finding covers only the sampled launches on MORE’s OpenFour fork. It says nothing about the rest of the network.

Run `node scripts/cohort-check.js --check` to reproduce the [aggregate](cohort-check.json). The [script](../scripts/cohort-check.js) uses public creation logs from blocks 145075102–145085100, then early Transfer events to select candidate addresses. It queries the candidates’ balances and total supply at the same later block. Their sums match the full positive supply in all eight cases. This relies on ordinary ERC-20 accounting, including nonnegative balances, and a single RPC provider. The transfer window alone would be insufficient to establish that upper bound. The script retains no list of holder addresses. The RPC provider can see the public queries and the caller’s IP.
