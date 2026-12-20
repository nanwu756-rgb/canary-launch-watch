# Canary field round · Judge’s guide

**What a receipt proves.** Five WATCH credentials authorized an invitation. Five distinct session credentials each submitted one choice about `claim-moonfin.example` and acknowledged the same complete log. Three or more reports request human review. Passing is an explicit response. The domain is fictional. The claim itself remains unverified.

## Verify a receipt offline

Use Node.js 22.13+ and install the full lockfile once with `npm ci --ignore-scripts`. Run either command from the project root.

```sh
npm run verify:field
npm run verify:field -- PATH
```

The default `docs/example/field-bench.json` records an automated rehearsal with five browser contexts on **one machine**. Replace `PATH` with a complete receipt JSON file up to 64 KiB. Verification needs no server, proving files, wallet, RPC or participant secrets.

The [verifier](../scripts/field-verify.js) checks all 20 depth-five Semaphore proofs with the SDK and again with Solidity in an in-memory EVM. Both runs share JavaScript policy checks and must agree. Rejection returns a nonzero exit code.

Compare `mode`, `session`, the full roster fingerprint `pin` and the final log digest `head` against values saved independently during the exercise. A valid receipt can be replayed. The verifier cannot establish freshness or attendance.

The [moderator inbox](http://127.0.0.1:43181/moderator.html#field) checks the automated example locally. Use [Field receipt](http://127.0.0.1:43181/moderator.html#field-import) for a different complete file. The downloadable moderator checkpoint is smaller and cannot replace the full receipt.

## What binds the evidence

At [BSC testnet block 149367796](../src/bsc-example.js) on chain 97, the [saved state proofs](example/bsc-storage.json) cover [seven accounts and 24 storage slots](../src/bsc-storage.js). The verifier checks contract code hashes, five balances of one WATCH each and their controller commitments. It trusts the pinned state root without verifying consensus or querying current balances.

[One operator controlled all five original test credentials](WATCH.md). No WATCH moves to participants and the exercise establishes no personal wallet balance or ownership of the referenced OpenFour token.

| Stage | Checks in the [protocol](../src/field.js) |
| --- | --- |
| 5 grants | Distinct original WATCH credentials authorize the mode, random round, host mailbox key, domain, group size and threshold under the pinned WATCH policy. |
| 5 enrollments | Each enrollment proves knowledge of the secret behind a commitment. The roster excludes original WATCH commitments, duplicate commitments and duplicate check-in codes. Its fingerprint binds the session to the sorted commitments. |
| 5 actions | Each group proof binds `report` or `pass` to the domain. Both choices share one decision scope per roster. Repeated nullifiers fail. The log digest covers the fingerprint and ordered choices, nullifiers and proof points. |
| 5 acknowledgments | Each credential confirms the same log digest under a separate scope. The standard client checks that its own exact action appears before confirming. The receipt cannot prove a person read the screen. |

## Run a witnessed exercise

After [fetching the pinned proving files](ATTRIBUTION.md#offline-proof-files), run `npm run field:build`. Open `.local/field-reader/Canary.html` locally and load a public invitation. The [sample invitation](example/field-invite.json) is for `bench` only. The [builder](../scripts/field-build.js) embeds the client and proving files and writes a companion `SHA256.txt`. Compare the file hash through a trusted independent channel before opening a supplied build.

Only the original operator with all five synthetic WATCH credentials can [prepare](../scripts/field-prepare.js) a new invitation. Substitute a fresh directory name for `NAME` in both commands.

```sh
npm run field:prepare -- NAME witness
npm run field:build -- .local/field/NAME/invite.json
```

This build embeds the public invitation in `.local/field-kit/Canary.html`. For a private witness handout, run `python3 scripts/field-pack.py NAME` to include sources, notices, a checksum and [participant instructions](VOLUNTEER.zh.txt) alongside the offline page. See the [Chinese host guide](FIELD.zh.md). Only the host loads `HOST-PRIVATE.json`. Keep the session directory, mailbox secret and original seat files private.

1. Arrange a nonparticipating host and five volunteers with separate devices. One volunteer also runs the relay in a second tab. Keep every tab open. Agree on the invitation and who may see the results.
2. Each volunteer creates a fresh credential locally and gives the host the enrollment. In person or on a separate live call, compare each person's check-in code with the host's list. Everyone checks their own inclusion and compares the **entire** roster fingerprint before choosing.
3. Privately send each sealed choice to the relay only. The relay shuffles all five and gives the host one batch. The host opens it and returns the complete log to everyone.
4. Each volunteer checks inclusion, compares the common log digest and returns an acknowledgment. The host collects all five, exports the receipt and shares it with the agreed reviewers. Verify it independently.

`witness` identifies the requested procedure. Independent participation requires human observation. Canary has no built-in video, face check, real-name check or wallet signature. One person could create multiple credentials.

## Privacy and failure boundaries

- **Visible data.** The receipt shows the roster commitments, participation, every choice, proofs, nullifiers and counts. It omits the link between each choice and its author. Check-in codes can be recomputed. Observers can associate names with commitments. Sponsor nullifiers recur under the same WATCH policy. Public chain references can identify the deployer.
- **Delivery.** The [relay format](../src/field-mail.js) pads each action to 1,280 bytes and encrypts it with compact JWE using RSA-OAEP-256 and A256GCM. The relay sees ciphertexts and may know senders. The host's key can decrypt individual envelopes, including retained copies. Shuffling preserves ciphertexts, so a colluding host and relay can map choices to people. The receipt cannot attest to shuffling, deletion or separate devices.
- **Inference.** Unanimity, disclosed choices or four cooperating voters can expose a participant's decision. Message metadata, retained files, screen sharing, compromised clients and recordings can also reveal it. Keep choices off camera. Obtain separate consent before recording or publishing any evidence.
- **Abort and restart.** A missing response blocks completion. If a credential is lost through refresh or tab closure, a fingerprint differs, or the batch fails verification, stop and restart with a fresh invitation and five new credentials. Never fill a missing response with a pass. Keep the original tabs until the receipt verifies.
