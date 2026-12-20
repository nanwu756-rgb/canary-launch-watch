# Check a Canary proof in a local EVM

From the project root, after installing the locked dependencies and preparing the local proving files, run

```sh
node --test test/evm.test.js
```

The test builds a synthetic launch session, generates a real Semaphore v4 proof for one of its members and checks it with two implementations. The JavaScript SDK and the compiled Solidity verifier must both accept the original and reject changes to the message, scope, group root or nullifier. It also tests malformed inputs and duplicate reports. The test requires no network, wallet, signatures, funds or chain transactions.

## What runs

1. [scripts/evm.js](../scripts/evm.js) reads the unmodified MIT-licensed `SemaphoreVerifier.sol`, `SemaphoreVerifierKeyPts.sol` and `Constants.sol` from the pinned `@semaphore-protocol/contracts` 4.14.5 package. The local Solidity compiler 0.8.30 targets Cancun. It accepts no contract code from the report.
2. [EthereumJS EVM](https://github.com/ethereumjs/ethereumjs-monorepo/tree/master/packages/evm) runs the constructor in memory, including the verification key table check. For each proof a fresh VM executes the resulting runtime bytecode with static calls and a fixed gas limit. There is no persisted contract address.
3. The adapter follows the point ordering and public signal preparation in [Semaphore.sol](https://github.com/semaphore-protocol/semaphore/blob/main/packages/contracts/contracts/Semaphore.sol). The four public inputs are the group root, nullifier, hashed message and hashed scope. Each hash is Keccak-256 of a 32-byte unsigned integer shifted right by eight bits. The adapter accepts the SDK's decimal-string format and depth 5.
4. The [board audit](../src/audit.js) independently enforces the expected pin, launch fixture, allowed hostname, statement, membership root and nullifier uniqueness. The raw Solidity verifier is stateless. Calling it twice on the same proof succeeds twice. A board containing the same report twice fails the audit.

For programmatic use, supply the verifier to the board audit. Obtain `expectedPin` independently of the untrusted file.

```js
import { makeEvmVerifier } from './scripts/evm.js'
import { audit } from './src/audit.js'

const verify = await makeEvmVerifier()
const result = await audit(board, expectedPin, verify)
```

## What the result means

A pass shows that this proof format works with the official Solidity verifier under local EVM execution. The verifier and SDK share the Semaphore circuit and setup. Agreement checks interoperability. It gives no assurance about the authenticity of the simulated roster, the truth of a report, the completeness of a supplied board, or the independence of credential owners. No stateful group contract runs here. A BSC deployment, chain-specific execution costs and real enrollment remain untested.

Sources checked on 19 December 2026 include the installed package sources, the [Semaphore proof guide](https://docs.semaphore.pse.dev/guides/proofs) and the [Solidity compiler interface](https://docs.soliditylang.org/en/latest/using-the-compiler.html#compiler-input-and-output-json-description).
