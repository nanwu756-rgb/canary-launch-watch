import test from 'node:test'
import assert from 'node:assert/strict'
import { AbiCoder, ZeroAddress, ZeroHash, id, toQuantity } from 'ethers'
import { OPENFOUR, TOKEN_CREATED_TOPIC, makeLaunchLog, decodeLaunch } from '../src/launch.js'
import { readLaunch } from '../scripts/read-launch.js'

test('OpenFour | deterministic JSON launch decodes the exact TokenCreated ABI', () => {
  const encoded = makeLaunchLog()
  assert.deepEqual(makeLaunchLog(), encoded)
  assert.equal(encoded.synthetic, true)
  assert.equal(TOKEN_CREATED_TOPIC, '0x7dae4dcd1b20eb0445e7cc1d02b3e2e7f32fa63081a0e764732c269f2b8f228f')
  const decoded = decodeLaunch(JSON.parse(JSON.stringify(encoded)))
  assert.deepEqual(JSON.parse(JSON.stringify(decoded)), decoded)
  assert.equal(decoded.chainId, 97)
  assert.equal(decoded.core, '0xd6DAC7815A3B007822E0829bcDB3f193041285Db')
  assert.equal(decoded.token, '0x194A85B25BB23866e8355897D5F04Af5072Bccd6')
  assert.equal(decoded.presetId, '1778027615722')
  assert.equal(decoded.name, 'Moonfin')
  assert.equal(decoded.symbol, 'FIN')
  assert.equal(decoded.tokenTagId, id('token.standard').slice(0, 18))
  assert.equal(decoded.blockHash, encoded.blockHash)
  assert.equal(decoded.blockNumber, encoded.blockNumber)
  assert.deepEqual(decoded, decodeLaunch({ ...encoded, address: OPENFOUR.core.toLowerCase() }))
})

test('OpenFour | refuses wrong network, emitter, removed and invalid block logs', () => {
  for (const mutation of [
    { chainId: 56 }, { chainId: undefined }, { address: ZeroAddress }, { address: OPENFOUR.registry },
    { removed: true }, { blockHash: '0xf00' }, { blockHash: ZeroHash }, { blockNumber: -1 }, { blockNumber: 1.5 },
  ]) {
    assert.throws(() => decodeLaunch({ ...makeLaunchLog(), ...mutation }))
  }
})

test('OpenFour | rejects incompatible signatures, malformed topics and noncanonical ABI data', () => {
  const { topics, data } = makeLaunchLog()
  for (const mutation of [
    { topics: [id('TokenCreated(address)'), ...topics.slice(1)] },
    { topics: topics.slice(0, 3) }, { topics: [...topics, ZeroHash] },
    { topics: [...topics.slice(0, 3), ZeroHash] },
    { topics: [TOKEN_CREATED_TOPIC, ZeroHash, ...topics.slice(2)] },
    { data: '0x00' }, { data: data.slice(0, -64) }, { data: data + '00'.repeat(32) },
    { data: data.replace('01b52489072136df05', '02b52489072136df05') },
  ]) {
    assert.throws(() => decodeLaunch({ ...makeLaunchLog(), ...mutation }))
  }
})

// Offline provider double. These responses exercise the optional receipt path,
// without depending on a historical testnet launch or publishing a transaction.
const fakeTx = id('OpenFour CLI test receipt, simulated')
function mockRpc({ status = '0x1', exists = true, active = true, canonical = true } = {}) {
  const coder = AbiCoder.defaultAbiCoder()
  const log = makeLaunchLog()
  const { token, vault, quoteAsset, name, symbol, blockNumber, blockHash } = decodeLaunch(log)
  const { presetId, core, registry, tools } = OPENFOUR
  const number = toQuantity(blockNumber)
  const address = value => coder.encode(['address'], [value])
  const state = coder.encode(
    ['uint32', 'address', 'uint256', 'address', 'string', 'string', 'uint256', 'uint256', 'uint256',
      'address', 'address', 'address', 'address', 'address', 'address', 'address', 'uint256', 'bool', 'bool', 'bool'],
    [1, ZeroAddress, presetId, token, name, symbol, 0, 0, 0, quoteAsset, vault, ZeroAddress,
      ZeroAddress, ZeroAddress, ZeroAddress, ZeroAddress, blockNumber, exists, false, false],
  )
  return async (method, params) => {
    switch (method) {
      case 'eth_chainId': return '0x61'
      case 'eth_getBlockByNumber':
        return { number, hash: blockHash, timestamp: '0x01', transactions: canonical ? [fakeTx] : [] }
      case 'eth_getCode':
        assert.deepEqual(params, [core, number])
        return '0x01'
      case 'eth_getTransactionReceipt':
        assert.deepEqual(params, [fakeTx])
        return { transactionHash: fakeTx, status, blockNumber: number, blockHash,
          logs: [{ ...log, blockNumber: number, transactionHash: fakeTx }] }
      case 'eth_call': {
        assert.equal(params[1], number)
        const { to, data } = params[0]
        const methods = to === registry
          ? { '0x7ba9413c': address(core), '0xe75dfb3c': address(tools),
              '0x3c3ef33c': coder.encode(['bool'], [active]), '0x40f985a9': coder.encode(['uint256'], [3]) }
          : { '0x7b103999': address(registry), [id('tokens(address)').slice(0, 10)]: state }
        return methods[data.slice(0, 10)]
      }
      default: throw new Error('Unexpected method: ' + method)
    }
  }
}

test('OpenFour | CLI cross-checks simulated receipt against block and Core at one height', async () => {
  const options = { tx: fakeTx }
  const result = await readLaunch(options, mockRpc())
  assert.deepEqual(result.checkedLaunch, { tx: fakeTx, ...decodeLaunch(makeLaunchLog()) })
  assert.equal(result.presetActive, true)
  assert.equal((await readLaunch({}, mockRpc())).checkedLaunch, undefined)
  await assert.rejects(readLaunch(options, mockRpc({ active: false })), /preset check failed/)
  await assert.rejects(readLaunch(options, mockRpc({ status: '0x0' })), /successful transaction/)
  await assert.rejects(readLaunch(options, mockRpc({ canonical: false })), /canonical block/)
  await assert.rejects(readLaunch(options, mockRpc({ exists: false })), /runtime state/)
  await assert.rejects(readLaunch({ block: '123456790' }, mockRpc()), /finalized/)
  await assert.rejects(readLaunch({}, async () => '0x38'), /Unexpected chain/)
})
