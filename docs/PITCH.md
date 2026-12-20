# Canary · Entry copy and judge’s card

**BNB Chain Privacy Hackathon** · **Four.meme — Private Moves, Public Memes**

Draft for [HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) and any applicable partner form. Lengths are writing targets.

## Project copy

**Tagline · under 60 characters**

Flag a claim link without publishing the vote count.

**One line · under 120 characters**

Canary lets a token page verify three anonymous reports about a claim link while the group keeps the exact count.

**Short description · under 250 characters**

Four of five simulated credentials report a fictional claim link. Canary gives an OpenFour token page three anonymous decision proofs. A moderator checks all five replies and decides whether to act. One operator controls the demo.

**Project overview · under 850 characters**

A claim link appears in a launch chat. How can a moderator ask who else saw it without collecting wallet addresses or screenshots?

Canary asks about one fictional domain. In the demo, four of five credentials report it. The moderator checks all five replies and confirmations. A token page verifies three matching anonymous decisions. From that public card alone, the true count could be three, four or five. The moderator checks the claim. No alert goes out automatically.

The browser checks one launch from MORE’s OpenFour fork and Canary’s WATCH allocation on BSC testnet against pinned checkpoints. One operator controls the five WATCH seats and simulates the votes. Anyone can reuse the test invitation to form another group. The page must obtain the expected roster fingerprint independently.

### Architecture and contribution

A browser worker generates Semaphore proofs locally. A token-page component checks the launch, the Solidity WATCH contract’s allocation and the majority. This prevents reusing one launch’s evidence on a different token page. Re-exporting one receipt always selects the same three proofs, limiting disclosure across exports. If the verifier sees opposing majorities for one roster, it suppresses the verdict.

### Prior work and AI disclosure

Canary started on 19 December 2026 with no earlier Canary code. MORE supplied the existing fork and launch. We used Semaphore v4, EthereumJS and OpenZeppelin. Codex assisted with research, design, code, tests, documentation, visuals and video. Canary’s original code uses GPL-3.0-only.

### Privacy and abuse

Anyone with the trusted launch context, independent roster pin and card can verify the majority. Public data includes the domain, roster commitments, outcome and three linkable decision identifiers. The group receipt reveals all five choices without labeling their authors. Unanimity, collusion or delivery metadata can identify voters. A publisher can withhold a conflicting card. Reloading clears conflict history.

### Limits and next step

WATCH authorizes a reusable test invitation. The credentials cannot establish ownership of the launch token, independent human participation or the truth of a report. The demo supports one launch without a live Boost integration. Next, test pin distribution between independent observers and check whether moderators recognize false reports against a benign link.

## Judge’s card

**Four simulated reports. Three public decision proofs. A moderator decides what to do.** Start on Launch signal. No wallet, signature or transaction is needed.

| What to check | What to do | Expected result |
| --- | --- | --- |
| Privacy | Run a private round with four reports. Open **Inspect data**. | The group receipt shows four reports and one pass. The public card leaves two choices out. |
| Moderator workflow | Open the same round locally in Moderator or import the private receipt. Read the sample bulletin. | All five confirmations verify. The moderator can draft a caution. Nothing is posted. |
| OpenFour fit | Inspect **OpenFour launch**. Try **Swap token** on a verified card. | The event matches the pinned Core, asset and preset. The substituted token fails. |
| Duplicate control | Select **Reuse proof**. | Two distinct credentials and a repeated proof cannot reach three. |
| Conflicting decisions | Select **Conflicting votes**. Compare the opposing cards for that separate roster. | Each verifies alone. One credential appears on both sides. The combined evidence suspends the signal. |

**Proof count** · Both files carry five WATCH grants and five enrollments. The receipt adds five decisions and five confirmations (20 proofs). The card adds three decisions (13 proofs). The card cannot establish delivery of all replies.

**BSC testnet** · Compare the [launch receipt](LAUNCH-PROOF.md) at block 145080101, [WATCH deployment](https://testnet.bscscan.com/tx/0x81462b35dab95180db3749d399b5b5be1bc9529e8c8ac542e3ff985432de7bb4) at 149367427 and [seat balances](WATCH.md) at 149367796. Offline checks trust the pinned roots.

After [setup](../README.md), replay the samples. The signal check uses the Semaphore SDK and Solidity in memory.

```sh
npm run verify:launch
npm run verify:bsc
npm run verify:signal
```

[Integration](BOOST.md) · [Threat model](PRIVACY.md) · [Prior work](PRIOR-ART.md) · [Test record](VERIFICATION.md) · [Credits](ATTRIBUTION.md)

## Release copy

### X · choose one

**A · Privacy**

A claim link lands in a launch chat. Who else saw it? In Canary, the moderator counts 4 reports. An OpenFour token page can verify 3 without learning the tally. Real BSC testnet launch, one operator, simulated votes. #BNBChain #FourMeme https://canary-launch-watch.pages.dev/

**B · Conflicting evidence**

Can a launch community trust a vote on a claim link? Try “Conflicting votes” in Canary. Two valid cards from the same group disagree. The token page withholds its verdict. BSC testnet, one operator, simulated votes. #BNBChain #FourMeme https://canary-launch-watch.pages.dev/

### Video title and description

**Canary | Four reports, three public decision proofs**

Watch a moderator check five replies while an OpenFour token page verifies only the three matching decisions it needs. Try a wrong token, a reused proof and two conflicting majorities. The BSC testnet launch and WATCH deployment are real. One operator simulates all five votes. https://canary-launch-watch.pages.dev/ https://github.com/nanwu756-rgb/canary-launch-watch

### Link map

| Submission field | Entry link |
| --- | --- |
| Codebase | https://github.com/nanwu756-rgb/canary-launch-watch · Public repository with reproducible setup and licenses |
| App website | https://canary-launch-watch.pages.dev/ · Direct entry to Launch signal |
| Product introduction | [POST_URL] · Permalink to the chosen X post |
| Video pitch | https://canary-launch-watch.pages.dev/film · Viewable pitch with captions |

### Owner confirmation pending

- Team name, members, individual contributions, presenter, public profiles and contact.
- X account, public post and formal submission. Exclude private credentials and participant files.
- Recheck [track requirements](RULES.zh.md) and test all four URLs signed out. Obtain separate approval for submission.
