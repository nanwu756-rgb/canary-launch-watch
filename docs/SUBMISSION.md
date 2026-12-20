# Canary · HackQuest submission draft

**BNB Chain Privacy Hackathon** · Four.meme · Private Moves, Public Memes  
**Status** Registered on HackQuest. BSC testnet pilot deployed. X post and project submission pending. See the [short answers, judge’s card and publication copy](PITCH.md).  
**Team** [Approved team name, members, individual contributions, profiles, presenter and contact.]

## Short description

**Does this claim link deserve review?** Canary gives an OpenFour token page evidence of a majority without exposing the exact tally. A five-credential group checks all five replies privately. The token page verifies three matching anonymous choices tied to one launch. Conflicting majorities suspend the signal. The moderator still checks the allegation.

## Why it matters

A public chat reply can connect a social identity to a wallet. A screenshot can expose a private conversation. Moderators need a way to distinguish repeated replies from separate reports. BNB Chain’s [Pepe case study](https://dappbay.bnbchain.org/topic/141-decoding-bnb-chain-s-dapp-ecosystem-risky-dapps-and-smart-contracts-pt-3) documents lookalike sites and changing domains. Canary asks one narrow question about a preselected hostname. The examples are fictional and make no allegation against any project.

## What to try first

Start with [Launch signal](https://canary-launch-watch.pages.dev/) or follow the [local setup](../README.md). Select **Run a private round** with four reports. **Inspect data** compares the 20-proof internal receipt with the 13-proof public card. Select **Open in Moderator**. The full receipt passes directly to the new tab. If needed, save it privately and use [file import](http://127.0.0.1:43181/moderator.html#field-import). The moderator sees four reports and can export the same minimal card from **View evidence**. The token-page reader can verify three matching choices. It cannot infer the other two from the card alone.

The [embeddable verifier](BOOST.md) checks an actual [TokenCreated receipt path](LAUNCH-PROOF.md) from MORE’s OpenFour fork, its page context, the WATCH allocation and a separately pinned roster. Try **Swap token**, **Edit receipt**, **Reuse proof** and **Conflicting votes**. In the final drill one credential intentionally supports opposing positions. The same component remembers the conflict until reload. An isolated observer who receives only one valid card cannot detect a second one elsewhere.

Run `npm run verify:signal` to test the [saved cases](SIGNAL.md) with the SDK and Solidity. The prototype supports a single BSC testnet launch. All decisions are simulated by one operator. The component has no live Boost connection or partner endorsement.

## Can a moderator leave a reply out?

[Try the Field receipt](http://127.0.0.1:43181/moderator.html#field). Five WATCH credentials sponsored a fresh roster. Five isolated browser contexts on **one machine** sent equal-size encrypted replies through a separate relay context. Three reported the fictional link and two passed. Each checked that its own reply was present before confirming the common log. Removing one confirmation invalidates the receipt. [Recount 20 proofs](FIELD.md) with `npm run verify:field`. The current video uses a separate fresh single-browser simulation.

The optional [witness procedure](FIELD.zh.md) has been deferred. A credential cannot establish a human identity. The original operator retained all WATCH seats. Choices can become identifiable if the relay cooperates with the host, the tally is unanimous or senders disclose their choices.

## WATCH deployed on BSC testnet

[Canary WATCH](WATCH.md) checked MORE’s OpenFour fork through its Registry and Core and verified five enrollment proofs. The [creation transaction](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4) finalized at block **149367427** on chain 97. Five contract seats each hold one locked unit of the [independent WATCH test asset](https://testnet.bscscan.com/address/0x407d1b672CFC7ca559E23E67608EeF779e59045d). PublicNode and OnFinality agreed on finality, deployed code and allocation.

**One operator controlled all five credentials.** The round started empty. Three accepted reports on the fictional `claim-moonfin.example` domain triggered review. The checks rejected one replay and one edited domain. Reports stayed offchain. The Semaphore SDK and Solidity verifier running locally checked the proofs. No reporting pass establishes ownership of MORE’s token or a distinct human identity.

After [setup](../README.md), open the [BSC pilot](http://127.0.0.1:43181/pilot.html#bsc) and [moderator view](http://127.0.0.1:43181/moderator.html#bsc). Run `npm run verify:bsc` to replay the reports and check [saved state proofs](example/bsc-storage.json) against a pinned root at block 149367796. That later snapshot covers seven accounts and 24 storage slots. For a fresh read-only comparison with the two public providers, use the following command. The providers can observe network metadata and public contract queries.

```sh
npm run watch -- audit docs/example/bsc-pilot.json docs/example/bsc-receipt.json --rpc
```

The [rehearsal](http://127.0.0.1:43181/pilot.html) uses a different disposable cohort and read-only constructor simulation. Reproduce that local path with `npm run watch -- example verify`. The shared ROOM demo below uses invitations and a different token in memory.

## Interactive ROOM walkthrough

1. After the [build](../README.md), run `npm run rooms`. Create five invitations. In separate tabs, claim all five and prove control of the corresponding credentials. The room locks with **zero reports**.
2. Report a domain, save a receipt and try again. Semaphore v4 returns the same identifier, called a nullifier, for that pass and domain in this room. SQLite rejects duplicates atomically, even under concurrent submissions.
3. Report from two more tabs. The observer sees **In review**. Export the log and verify it against the saved receipt. The CLI replays the ROOM allocation and checks each sighting with the Semaphore SDK and official Solidity verifier in memory.
4. Open **Moderator** from the room. Check the sample project bulletin and choose a local response. The moderator can prepare a [caution in English or Chinese](screens/moderator-caution.png) without exposing reporter identities or the count. There is no automatic post or block.

Select **Verify a saved room** on the home page to verify the five-seat ROOM log in the browser. Select **Test a missing report** to see the three-entry receipt detect a deletion even though both remaining proofs verify. The [five-seat ROOM log](example/five-seats.json) can be checked with `npm run audit:room -- docs/example/five-seats.json docs/example/five-receipt.json`.

The [separate-device workflow](EXCHANGE.md) runs a static client on each participant’s computer. A five-client test blocked participant API access, imported enrollment and report files, and detected a rollback from a participant’s saved history. A named file transfer can reveal the sender. No files are sent automatically.

A separate [automated test](example/rooms-result.json) used three isolated participant contexts and one observer. Four requests produced three accepted entries. Recheck the first entry against the final log with the command below. Swap in `receipt.json` to check all three.

```sh
npm run audit:room -- docs/example/room.json docs/example/first-receipt.json
```

The [solo walkthrough](http://127.0.0.1:43181/index.html) uses a fictional Moonfin launch, 32 simulated passes and three prefilled reports.

## What runs locally and what came from BSC

| Evidence | What it establishes |
| --- | --- |
| [Local ROOM contract](../contracts/RoomPass.sol) | An in-memory EVM assigns one non-transferable test token per commitment to a deterministic address label. Anyone can recompute the allocation. Invitations determine eligibility for this exercise. |
| [OpenFour testnet launch](REAL-LAUNCH.md) | The room pins a real third-party launch from [MORE’s OpenFour fork](https://www.hackquest.io/projects/MORE). Two RPC providers agreed on the creation and graduation evidence for TSLA Market 41395 (`TSLAM41395`). MORE deployed the reference contracts. Canary’s independent WATCH creation only reads them. |
| [Balance proof](BALANCE-PROBE.md) | At BSC testnet block 149353790, a saved account and storage proof verifies 200,000 TSLAM41395 in the pool and zero in the vault against a pinned state root. Altering the amount fails. Neither contract receives a seat. |
| [Optional wallet enrollment](../server/eligibility.js) | Disabled by default. The server includes a sign-in challenge and two-provider historical balance check for externally owned accounts. Tests use mock reads and an existing SIWE test vector. No Canary login signature or authenticated TSLAM41395 holder was used. |

The [holder census](CENSUS.md) found only one funded address without code at the graduation snapshot. Even with a sign-in adapter enabled, Canary blocks that roster before soliciting a signature. At a later block [eight sampled token supplies](cohort-check.json) were each covered by at most two addresses, including contracts. Our policy requires at least five candidate addresses. This leaves space for abstention at a three-report threshold, without guaranteeing anonymity.

A developer-controlled page can render the verified outcome for the supported Core, token, preset and roster. Canary has no live Boost integration or partner endorsement. The public contract proof demonstrates how a balance check can be audited. It cannot establish ownership of a reporting credential.

## Privacy and misuse

Observers see commitments, test allocations, domains, proofs, nullifiers, sequence and counts. Each report carries only a hostname and proof. The ROOM relay sees an invitation and commitment at enrollment. WATCH publishes commitments and enrollment proofs onchain. The deployment hash links to the creator address. An operator who controls all credentials can associate its own reports with those passes. Timing, connection metadata, browser access or a rare domain can identify participants. In a three-seat room, three reports on one domain reveal that **every pass participated**. One person can control several passes. The tally cannot establish that a report is true or that a site is dangerous.

A receipt checks whether the saved history remains intact through that entry. Keep it separately. An operator can still censor new reports or show different histories to isolated groups. **Compare cards** allows two observers to check their files with a separately supplied roster pin. The next milestone is independent distribution of trusted pins and validation with consenting moderators. Any volunteer study would require separate consent.

## Original work and disclosure

Canary began on 19 December 2026 for this event. No earlier Canary app was imported. [Prior work](PRIOR-ART.md) covers anonymous holder speech and rate limits. Our contribution combines launch receipt inclusion, a fixed-domain question, stable selection of three anonymous proofs from a complete group receipt, and conflict detection in a token-page component. Codex assisted with research, design, code, illustration, testing, documentation and video production. Confirm human contributions with the team before release.

[Privacy model](PRIVACY.md) · [Verification](VERIFICATION.md) · [Credits and licenses](ATTRIBUTION.md) · [Track checklist](RULES.zh.md)

## Release approval

This local draft, pilot exports and video can connect the public deployment address to the submitting team. The public deployment link and visible hashes make this association possible. Keep all private seat files and operator data out of the package. The testnet creation is already publicly visible.

## Four required links

| HackQuest field | Public URL | Local material |
| --- | --- | --- |
| Source | https://github.com/nanwu756-rgb/canary-launch-watch | [README](../README.md), [GPL-3.0-only](../LICENSE), [dependency notices](../public/THIRD-PARTY.txt) |
| App website | https://canary-launch-watch.pages.dev/ | The [static build](RELEASE.zh.md) opens the verifier at the root of a dedicated origin. ROOM stays local. Verify the HTTPS release before sharing. |
| Product introduction on X | [POST_URL] | Draft below |
| Video pitch | https://canary-launch-watch.pages.dev/film | Full archive includes `demo/Canary.mp4`. Dedicated video page with a searchable transcript. [Script](DEMO.md), [English](../demo/Canary.en.srt) and [Chinese](../demo/Canary.zh.srt) subtitles |

### X post draft

> Should a launch community flag a claim link? Canary checks a three-vote majority without sharing the exact tally. Try a wrong token or conflicting votes. BSC testnet · one operator · simulated choices. #BNBChain #FourMeme https://canary-launch-watch.pages.dev/

### Video description draft

In 2:48, verify a real OpenFour fork launch on BSC testnet. See four simulated reports produce a card with three matching anonymous decisions. Compare the full receipt, test a token mismatch and catch conflicting votes. A single tester controls all five WATCH seats. https://canary-launch-watch.pages.dev/ https://github.com/nanwu756-rgb/canary-launch-watch

Before submitting, confirm team details, final Four.meme eligibility, deadline, partner form and required tags. Check all four links in a signed-out browser.
