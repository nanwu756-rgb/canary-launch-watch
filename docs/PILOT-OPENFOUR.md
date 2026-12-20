# Can we issue an OpenFour token for five test holders?

**The public developer Core rejects an unsigned launch.** A direct issuance pilot on that Core needs an authorized issuer, a separate distribution step and five independent participants willing to enroll. No token was created. No wallet, credentials, approvals, signatures or transactions were used.

## Reproduce the negative result

After installing the locked dependencies, run the pinned check from the project root.

```sh
node scripts/openfour-pilot.js --block 149358847
```

Omit `--block` to inspect the latest finalized state. The [script](../scripts/openfour-pilot.js) uses PublicNode's public BSC testnet RPC. It restricts requests to chain, block and contract reads plus gas estimation. The provider sees the caller's IP, requested contracts and synthetic launch inputs. The caller field is the zero address, the value is zero and the signature is empty. No state overrides are involved.

On **2026-12-19 at 09:10:06 UTC**, the testnet snapshot gave the following results. A second run pinned to [block 149358847](https://testnet.bscscan.com/block/149358847) reproduced them.

| Check | Result |
| --- | --- |
| Chain and block hash | BSC 97, `0x9fa9df328b94ba505fd31d390d6d8af6554d4402200530701c55e54ba28eab1f` |
| Registry, Core and Tools | Matched the [published developer source][source]. Core pointed back to Registry and had code. |
| Bonding V1 | Preset `1778027615722` active, creation enabled, signer nonzero. The six module schemas required no additional fields. |
| Quote | Testnet WBNB `0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd` |
| FeeRouter | Global trade configuration applied. Protocol 50 basis points and developer pool 50 basis points. These are trading parameters. |
| Proposed creation | 10 billion units, 8 billion offered, 0.1 WBNB raise target, zero creation fee and presale quote in the input, no anti-sniper option. |
| Encoded argument hash | `0x2e946f26c1d9add6a02549ffbeb4ebd86cf8222f17ee42e9be457b98f1c3821a` |
| `eth_call` and `eth_estimateGas` | Both returned RPC error 3 with `ECDSA: invalid signature length`. No gas estimate was available. |

Exit code 0 means both calls reached the expected rejection. An RPC failure, unsupported historical state, changed schema or a different result causes a nonzero exit. The check establishes the signature gate only. It cannot establish that later validation, the proposed fee or the token parameters would succeed after authorization.

## Shortest credible paths

1. **Partner-assisted pilot.** A willing operator with an existing testnet Core could authorize a test launch or supply an existing eligible asset. The [integration guide][guide] describes a partner-issued signature. The [fork guide][fork] uses the fork's configured signer. The operator must confirm support for the particular testnet Core. An ordinary wallet signature offers no evidence of this permission.
2. **Developer-owned fork.** The official [deployment script][deploy] reuses existing implementations. It deploys five proxies for Registry, FeeRouter, CreateDeployer, Core and Tools. It then makes five cross-reference writes, sets fee configuration and funds a new CreateDeployer up to 1 gwei of test BNB. Token implementations, modules and presets require additional registrations. Even counting only one token implementation, five standard modules and one preset brings the reference workflow to at least 19 transactions before creation on a fresh deployment. The bundled multi-preset setup adds tax and Stock4 infrastructure. This count comes from the source code. Actual gas costs remain unmeasured. A developer-owned fork needs explicit authorization for deployment, funding, operator control and later launch actions.
3. **Current no-transaction demo.** Keep the [real public read](REAL-LAUNCH.md) and [aggregate eligibility check](CENSUS.md) separate from the synthetic Moonfin group. A [second check of eight related launches](cohort-check.json) found that at most two addresses per asset covered the full supply, including contracts. This says nothing about other launches.

## Why issuing alone does not fill the room

The [standard token reference][token] mints the initial supply into the vault. In the zero-presale [Bonding V1 example][create], there is no free creator allocation. The 0.1 WBNB figure is a fundraising parameter. A real pilot needs test BNB for gas and a separate source of tokens for its participants. The bundled smoke script can wrap test BNB, approve spending, buy and trigger migration. It is a state-changing tool and was not run here.

For a future pilot, verify the exact deployed token's transfer rules and get each participant’s consent before any distribution. Five addresses alone cannot establish five people. Recheck balances after finality, exclude protocol infrastructure under a published policy and obtain separate evidence of wallet control at enrollment. Even five genuine holders would form a small anonymity set. No current evidence links any owner to a Canary report.

Sources reviewed 2026-12-19 at OpenFour revision `079a45e9c3358c9f357c84f336c7d915c9f0e9fc`. Only public interfaces and examples were consulted.

[source]: https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/source/bsctestnet.json
[guide]: https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/docs/integration-guide.md
[fork]: https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/README.md
[deploy]: https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/fork-from-chain.js
[create]: https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/create-test-preset.js
[token]: https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/contracts/token/OpenFourToken.sol
