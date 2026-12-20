# Why Canary asks about one domain

Public sources checked 19 December 2026. This is desk research and a local engineering demonstration. We have no user interviews, adoption figures or measured fraud prevention results.

## The moderator’s question

A launch moderator has seen a lookalike claim domain. Has it reached other members? Asking for screenshots and wallet addresses in public chat can tie a social identity to transaction history and private correspondence. Counting chat replies alone cannot show whether the same participant reported repeatedly.

BNB Chain DappBay’s [Pepe case study, 6 September 2023](https://dappbay.bnbchain.org/topic/141-decoding-bnb-chain-s-dapp-ecosystem-risky-dapps-and-smart-contracts-pt-3) identified more than 19 risky apps, sites and projects trading on the meme token’s name. It described changing domains and branding. [BNB Chain’s security guidance](https://www.bnbchain.org/en/blog/best-practices-for-security-in-web3) flags unsolicited links on social and messaging platforms. Whether private reporting increases participation remains an open question.

## What already exists

| Prior work | Documented capability | What Canary builds on |
| --- | --- | --- |
| [Chainabuse](https://chainabuse.com/faq) | Guests can report an address or URL with a description. A private option limits access to law enforcement partners. Moderators assess evidence and spam. | Private reporting exists. Canary collects one observation about a listed hostname. This reduces accidental disclosure and leaves less evidence for investigation. |
| [Scam Sniffer](https://www.scamsniffer.io/extension/) and [DappBay](https://dappbay.bnbchain.org/topic/141-decoding-bnb-chain-s-dapp-ecosystem-risky-dapps-and-smart-contracts-pt-3) | Browser warnings, site risk listings and contract checks support individual safety decisions. | A moderator can use these tools separately. Canary counts reported exposure within a group. It cannot classify sites or protect wallets at signing time. |
| [HeyAnoun](https://github.com/personaelabs/heyanoun) | Nouns participants can prove eligibility at a proposal snapshot and publish pseudonymous comments. | Snapshot-based holder speech has a precedent. Canary’s default room uses invitations and locally issued passes. |
| [Disphorea, ETHOnline 2025](https://ethglobal.com/showcase/disphorea-ouxeo) | An NFT-gated feedback board uses Semaphore and a per-period posting limit. | Anonymous posting and duplicate control are established techniques. Canary scopes each sighting to one domain and one room policy. |
| [MORE](https://www.hackquest.io/projects/MORE) | A third party ran an [OpenFour testnet launch](REAL-LAUNCH.md). | The launch and transactions are MORE’s prior work. Canary reads the public evidence, binds it to room rules and separately verifies two contract balances. |

## What Canary adds

**One decision that another observer can reproduce.** When the last invite is claimed, Canary freezes the roster and binds it to a specific [OpenFour launch](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md#101-tokencreated) and a fixed list of fictional domains. Each [Semaphore proof](https://docs.semaphore.pse.dev/guides/proofs) certifies a statement from a group member. A SQLite uniqueness constraint counts each pass once per domain. The third distinct pass prompts human review.

A reviewer can [replay the ROOM allocation and recount the log](../scripts/audit-room.js) with the SDK and Solidity. An earlier receipt checks that the log still begins with the same entries. This helps expose a deletion or rewrite of that prefix. It cannot detect every omitted submission or a separate history that nobody compares.

**A concrete enrollment pitfall.** A [real account and storage proof](BALANCE-PROBE.md) shows a liquidity pool held 200,000 TSLAM41395 at the pinned BSC testnet block. A simple positive-balance rule would give that pool a seat. The shared exercise instead assigns one local, non-transferable ROOM unit per enrolled commitment. The optional externally owned account check is disabled by default and has no successful real-signature test. The public balance evidence establishes no relationship between a reporting pass and a BSC holder.

**A token page needs less information than a moderator.** The [new renderer](BOOST.md) checks a launch receipt path and the precise page context before accepting a [three-proof majority](SIGNAL.md). In a five-pass group, a valid majority leaves two decisions out of the export. Selecting the same three from the same receipt limits leakage from repeated exports. A reader that sees two opposing majorities flags the overlap and suspends the decision. This is a product design built on standard proofs, with no new cryptographic primitive or claim of priority.

## Where the evidence stops

The shared browser test began with zero reports and exercised three isolated participant contexts and a separate observer. Four requests produced three accepted reports. One person can operate every seat. If every pass reports the same domain, an observer can infer that all passes participated. Timing or a targeted link may reveal more. The separate five-seat ROOM example leaves two credentials unused for reporting. The solo Moonfin exercise has three prefilled reports and one browser controls all test identities.

An initial study could compare ordinary chat with a shared room using consenting participants and fictional hostnames. Measure completion, accidental disclosure and time to a correct moderation decision. Include a repeated report and a benign domain reported by three different passes. The second case tests whether reviewers understand that an authentic count cannot establish harm.
