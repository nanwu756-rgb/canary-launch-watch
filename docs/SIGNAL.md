# What can a token page verify?

Open [Launch signal](http://127.0.0.1:43181/signal.html) after [starting Canary](../README.md). Compare **Review case** and **Hold case** for the fictional `claim-moonfin.example`. At least three reports request human review. At least three passes support a hold. Neither establishes whether the link is safe.

One operator simulated all choices. The [review](example/signal-review.json) and [hold](example/signal-hold.json) samples share a [bench invitation](example/field-invite.json). Each uses five fresh credentials. Neither roster overlaps the other or [Field’s public rehearsal](example/field-bench.json). Their full receipts are omitted. Different roster pins make these two outcomes compatible.

**Try it with a fresh group.** Select **Run a private round** with four reports, then **Inspect data**. Choose **Open in Moderator** to check the same round in a second tab. If the browser blocks the new tab, save the group receipt and use [Moderator’s file import](http://127.0.0.1:43181/moderator.html#field-import). Under **View evidence**, **Save proof card** reproduces the public export for that receipt. Only bench receipts can generate a card. Never share the full receipt or use it as an independent source for the expected pin.

## Choose the evidence

| Entry point | What the verifier sees |
| --- | --- |
| [Launch signal](../signal.html) · **Verify a file** | **13 Semaphore proofs** covering five WATCH grants, five enrollments and three matching choices. The card exposes the roster, outcome and three decision nullifiers. It omits the other choices, log digest and acknowledgments. |
| [Moderator · Field receipt](http://127.0.0.1:43181/moderator.html#field-import) | **20 proofs** covering the same first ten, all five choices and five acknowledgments. Anyone with this file can reconstruct the exact tally. |

The [exporter](../src/quorum.js) verifies a complete receipt first. A deterministic shuffle seeded by the log digest selects three matching proofs. Re-exporting the same receipt reveals the same subset. Different logs can reveal more. A card alone cannot establish the exact count, completeness, acknowledgment or independent human participation. Keep the full receipt private. Local access, copies and delivery metadata can still expose choices or participants.

## Reproduce the checks offline

After installation, run the [verifier](../scripts/verify-signal.js) from the project root.

```sh
npm run verify:signal
npm run verify:signal -- CARD.json ROSTER_PIN
```

The default run checks the samples with the Semaphore SDK and Solidity in memory. It rejects a swapped pin. The [sample pins](example/signal-pins.json) are test inputs. For another card, obtain the full roster pin independently. [Launch verification](BOOST.md) also relies on trusted BSC testnet checkpoints.

**Conflicting votes** uses a [separate pair](example/signal-conflict.json) under one pin. One credential [deliberately chose both ways](../src/signal-round.js). Two groups of three among five must overlap. These cards share one nullifier, exposing both choices for that credential. The alternate card makes no claim to a second finalized receipt. The [reader](../src/launch-signal.js) suppresses the verdict on conflict. Reloading clears its memory. A withheld card can go undetected.


## Compare what two readers received

In **Compare cards**, expand **Try the two conflicting samples**. Save card A and B. Choose one file for each reader, click **Use test pin**, then **Verify both cards**. The [comparison](screens/public-conflict.png) blocks the verdict. Try a reload and submit the same A file twice. All three identifiers match. Neither card gains votes from duplication. Mixing rosters or using a different pin rejects the comparison and preserves the prior preview.

A real comparison requires an independent pin. The two files can expose more decisions than a single file even when they agree. The reader compares what it actually receives. There is no discovery service, synchronization or permanent record.
