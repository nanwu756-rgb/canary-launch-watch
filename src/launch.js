// OpenFour's public IOpenFourCore (MIT), developer-source deployment on BSC testnet.
// See docs/OPENFOUR.md for the exact upstream interfaces and provenance boundary.
import { Interface, ZeroAddress, ZeroHash, concat, dataSlice, getAddress, id, isHexString } from 'ethers'

export const OPENFOUR = Object.freeze({
  chainId: 97,
  registry: '0xE5014c0616e528B0ABF7CC120A58032c1FbE7060',
  core: '0xd6DAC7815A3B007822E0829bcDB3f193041285Db',
  tools: '0xdECbE01E91A3c0Abf841d3E32c1587a3b62E38c6',
  presetId: '1778027615722', // Bonding V1
})

const abi = new Interface([
  'event TokenCreated(uint256 requestId, uint256 indexed presetId, address indexed creator, address indexed token, string name, string symbol, uint256 maxSupply, uint256 saleAmount, uint256 raiseAmount, uint256 initialPrice, address quoteAsset, address vault, address curveModule, address tradeModule, address migrateModule, address customData, address tokenModule, string tokenMetaUri, uint256 flags, bytes encodedTags)',
])
const event = abi.getEvent('TokenCreated')
export const TOKEN_CREATED_TOPIC = event.topicHash

// This test vector never existed on-chain. No receipt, wallet, or RPC is needed.
export function makeLaunchLog() {
  const fixtureAddress = role => dataSlice(id('Moonfin fixture only / ' + role), 12)
  const tags = ['token.standard', 'module.token.standard', 'module.vault.standard',
    'module.curve.bonding', 'module.trade.simple', 'module.migrate.pcs_v2']
  const encodedTags = concat(['0x01', ...tags.map(tag => dataSlice(id(tag), 0, 8)), '0x0000000000000000'])
  const unit = 10n ** 18n
  const { topics, data } = abi.encodeEventLog(event, [
    1n, OPENFOUR.presetId, fixtureAddress('creator'), fixtureAddress('token'),
    'Moonfin', 'FIN', 1_000_000_000n * unit, 800_000_000n * unit, 10n * unit, 1_000_000_000n,
    '0xae13d989dac2f0debff460ac112a837c89baa7cd', fixtureAddress('vault'),
    fixtureAddress('curve'), fixtureAddress('trade'), fixtureAddress('migration'),
    ZeroAddress, fixtureAddress('module'), '', 0n, encodedTags,
  ])
  return {
    synthetic: true, chainId: OPENFOUR.chainId, address: OPENFOUR.core, topics, data,
    blockNumber: 123456789, blockHash: id('Moonfin synthetic launch block'),
  }
}

// ABI and envelope validation only. A local log can be fabricated, so never use
// its claimed origin alone to attest to chain inclusion or a user's eligibility.
export function decodeLaunch(log) {
  if (log?.chainId !== OPENFOUR.chainId || getAddress(log.address) !== OPENFOUR.core) {
    throw new Error('Expected OpenFour developer Core on BSC testnet (97)')
  }
  if ((log.removed !== undefined && log.removed !== false) ||
      !Number.isSafeInteger(log.blockNumber) || log.blockNumber < 1 ||
      !isHexString(log.blockHash, 32) || log.blockHash === ZeroHash) {
    throw new Error('Invalid or removed launch block')
  }
  const { data, topics } = log
  if (!Array.isArray(topics) || topics.length !== 4 || topics.some(t => !isHexString(t, 32)) ||
      topics[0].toLowerCase() !== TOKEN_CREATED_TOPIC || !isHexString(data, true) || data.length > 131074) {
    throw new Error('Invalid OpenFour TokenCreated log')
  }
  const args = abi.decodeEventLog(event, data, topics)
  // Enforce canonical offsets, padding, topic encoding and no trailing bytes.
  const canonical = abi.encodeEventLog(event, args)
  if (canonical.data !== data.toLowerCase() || canonical.topics.some((t, i) => topics[i].toLowerCase() !== t)) {
    throw new Error('Noncanonical TokenCreated encoding')
  }
  if (args.token === ZeroAddress || args.presetId === 0n || !isHexString(args.encodedTags, 57) ||
      !args.encodedTags.startsWith('0x01')) {
    throw new Error('Invalid token, preset or unsupported OpenFour tag schema')
  }
  return {
    chainId: OPENFOUR.chainId, core: OPENFOUR.core, token: args.token,
    presetId: args.presetId.toString(), blockHash: log.blockHash.toLowerCase(), blockNumber: log.blockNumber,
    name: args.name, symbol: args.symbol, vault: args.vault, quoteAsset: args.quoteAsset,
    tokenTagId: dataSlice(args.encodedTags, 1, 9),
  }
}
