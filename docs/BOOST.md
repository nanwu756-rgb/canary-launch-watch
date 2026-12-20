# A community review signal for an OpenFour token page

**Local prototype · BSC testnet · Sources checked 19 December 2026**

[OpenFour Boost](https://openfour.dev/) offers branded launchpads by application. The [OpenFour integration guide](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md) documents protocol reads. We found no public Boost widget API. Canary’s component targets developer-controlled pages. Hosted embedding would require operator support. Canary has no Boost listing or partnership.

## Establish the page identity first

1. From a trusted network, Registry and token address at a fixed block, resolve [`Registry.openFourCore()`](https://github.com/four-meme-community/openfour-docs/blob/main/contracts/interfaces/IOpenFourRegistry.sol), confirm [`Core.registry()`](https://github.com/four-meme-community/openfour-docs/blob/main/contracts/interfaces/IOpenFourCore.sol) points back and read `Core.tokens(token)`. Check `exists`, token, `presetId` and `createBlock`. Keep the preset as a decimal string. Never identify a launch by ticker or request ID.
2. This build accepts only [MORE’s third-party fork](real-launch.json) on chain 97 and its reference launch with preset `1795700948232`. [Developer forks](https://github.com/four-meme-community/openfour-docs/tree/main/developer/fork-deploy) have separate proxies. The [local verifier](../src/launch-proof.js) checks the successful receipt’s [Merkle Patricia trie path](https://eips.ethereum.org/EIPS/eip-2718#receipts) against the pinned root at block 145080101, transaction index 2. Receipt log 19 must match the trusted Core’s [`TokenCreated`](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md#101-tokencreated) event with indexed preset, creator and token. This trusts the checkpoint without verifying consensus.
3. Fix the full [roster fingerprint](FIELD.md) for this launch and round independently. Never take the expected `pin` or page identity from the card.

## Check the card locally

Serve the complete build assets from the page origin. Add [`<canary-signal></canary-signal>`](../src/signal-element.js) beside the link. In a `type="module"` script, pass the trusted context and untrusted JSON separately. The [reader](../src/launch-signal.js) compares the page, receipt and WATCH reference.

```js
import '/assets/canary-signal.js'

export async function checkSignal(page, card) {
  const element = document.querySelector('canary-signal')
  try {
    const { chainId, core, token, presetId, pin } = page ?? {}
    await element.check({ chainId, core, token, presetId, pin }, card)
    const state = element.getAttribute('data-state')
    return ['review', 'hold'].includes(state) ? state : 'unknown'
  } catch {
    return 'unknown'
  }
}
```

| Component state | Page behavior for the fictional `claim-moonfin.example` |
| --- | --- |
| `review` | At least three distinct credentials reported the link. Request human review. |
| `hold` | At least three passed. Defer escalation for this round. The link’s safety is undetermined. |
| `checking` or `unknown` | Suppress the verdict while pending or if evidence is missing, invalid or mismatched. |
| `conflict` | Opposing valid majorities. Keep the verdict unknown and investigate. |

Check successive cards on **the same element**. Two majorities among five must overlap. Opposite outcomes lock that context in conflict. Reloading loses this history. Withheld cards remain undetectable.

**What the card reveals.** One operator controlled five [WATCH](WATCH.md) credentials sponsoring five simulated `bench` credentials. The [card](../src/quorum.js) discloses the roster and 13 proofs covering five grants, five enrollments and three matching anonymous decisions with nullifiers. It omits other choices and acknowledgments. The full rehearsal log reveals every choice. The card establishes no exact tally, independent attendance, ownership of the reference token or wrongdoing.
