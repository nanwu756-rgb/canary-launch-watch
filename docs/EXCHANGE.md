# Run a Canary room on separate computers

Install the same project version on each computer. Follow the [setup instructions](../README.md) through `npm run build`. Keep each local server running. Canary sends no files automatically.

- **Moderator** — Run `npm run rooms` and open [the room server](http://127.0.0.1:43181/).
- **Participants** — Run `npm start` and open [the static client](http://127.0.0.1:43179/room.html). Each computer generates its own proofs locally.

## Enroll and compare the roster

1. **Moderator** — Select **Create room** with the default five seats. Use **Copy** to give each participant a different single-use invitation privately.
2. **Participants** — Choose **Use a separate device**. Paste the invitation into the local form. Do not open the invitation link directly. Select **Create enrollment file** and return that file to the moderator. Use one tab per participant per room. **Keep this tab open without refreshing** through the final check.
3. **Moderator** — Select **Import enrollments**. You can select multiple files. Once every seat is claimed, choose **Export log** and distribute the same initial log to everyone.
4. **Participants** — Select **Load room log**. Compare the full policy pin with each other over a separate trusted channel. Stop if the pins differ.

## Report and verify

Choose a listed fictional domain and select **Save report file**. The file contains only `host` and `proof`. Pass it to the moderator.

The moderator selects **Import reports** for one or several files, then uses **Export log** to share the update with everyone. In the original tab, select **Load room log** again. Check that your report appears and earlier entries remain intact. Choose **Save receipt** and keep it separately. It protects the history through that entry.

## Privacy limits

File transfers can expose sender identities, filenames and timing. Sending a report from a named account can identify its author to the moderator. Canary provides no transport anonymity. This exercise counts test passes. One person can control multiple seats.

The moderator client randomizes the order of files within each batch before processing them. This avoids copying file picker order into the public log. The moderator still has access to the original files. A duplicate is rejected individually. Other accepted entries in the same batch remain saved.

## Verify a recorded batch

The [log](example/exchange-log.json) and [participant receipt](example/exchange-receipt.json) were captured by a separate five-client [browser test](../scripts/exchange-ui.js). It used one computer, five isolated static contexts and a local host. None of these files represents real participants. Recount them from the project directory.

```sh
npm run audit:room -- docs/example/exchange-log.json docs/example/exchange-receipt.json
```

The result is five local ROOM units and three verified reports. The original enrollment files and invitation secrets are excluded.
