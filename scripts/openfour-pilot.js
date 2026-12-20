// Unsigned diagnostic for the public OpenFour *developer source*. No wallet,
// secrets, transactions, state overrides or external signing service.
import { Interface, AbiCoder, ZeroAddress, ZeroHash, getAddress, parseEther, toQuantity, keccak256 } from 'ethers'
import { OPENFOUR } from '../src/launch.js'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'

const endpoint = 'https://bsc-testnet.publicnode.com'
const { registry, core, tools, presetId } = OPENFOUR
const schema = 'tuple(string kind,uint8 version,tuple(string name,string abiType,uint8 decimals,bool optional,string title,string defaultValue,string hint,string minValue,string maxValue)[] params)'
const abi = new Interface([
  'function openFourCore() view returns(address)',
  'function openFourTool() view returns(address)',
  'function isPresetActive(uint256) view returns(bool)',
  'function isPresetCreateEnabled(uint256) view returns(bool)',
  'function registry() view returns(address)',
  'function signer() view returns(address)',
  'function wrappedNative() view returns(address)',
  'function feeRouter() view returns(address)',
  'function feeConfig() view returns(uint16 protocolFeeBps,uint16 developerFeePoolBps,uint16,uint16,uint8,uint256,uint256,uint256,uint256,uint256,uint256)',
  'function presetFeeConfig(uint256) view returns(uint16 protocolFeeBps,uint16 developerFeePoolBps,uint16,uint16,uint8,bool active,uint256)',
  'function getPresetEncodeSchemas(uint256) view returns(' + Array(6).fill(schema).join(',') + ')',
  'function createToken(bytes,bytes) payable returns(address)',
  'error CoreErrRequestExpired()', 'error CoreErrRequestAlreadyUsed()', 'error CoreErrPresetInactive()',
  'error CoreErrPresetCreateDisabled()', 'error ECDSAInvalidSignatureLength(uint256)', 'error ECDSAInvalidSignature()',
])
const allowed = ['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_estimateGas']
async function rpc(method, ...params) {
  assert(allowed.includes(method))
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(14000),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const res = await response.json()
  if (res.error) throw Object.assign(new Error(String(res.error.message)), { rpcError: res.error })
  assert(res.id === 1 && res.result != null)
  return res.result
}

async function dryRun(method, request, tag) {
  try {
    const result = await rpc(method, request, tag)
    return { outcome: 'unexpected success', result }
  } catch (error) {
    const detail = error.rpcError
    if (!detail) throw error
    const revert = typeof detail.data === 'string' ? detail.data : null
    const parsed = revert?.length >= 10 ? abi.parseError(revert) : null
    return {
      outcome: /revert/i.test(detail.message) || detail.code === 3 ? 'reverted' : 'unavailable',
      code: detail.code, message: detail.message.slice(0, 200),
      selector: revert?.slice(0, 10) ?? null, reason: parsed?.name === 'Error' ? parsed.args[0] : parsed?.name ?? null,
    }
  }
}

async function inspect() {
  const { values } = parseArgs({ options: { block: { type: 'string' } } })
  if (values.block != null) assert(/^[1-9][0-9]{0,14}$/.test(values.block))
  const chainId = Number(await rpc('eth_chainId'))
  assert.equal(chainId, 97)
  const block = await rpc('eth_getBlockByNumber', values.block ? toQuantity(Number(values.block)) : 'finalized', false)
  const tag = block.number
  if (values.block) assert.equal(Number(tag), Number(values.block))
  async function read(to, name, ...args) {
    const data = abi.encodeFunctionData(name, args)
    return abi.decodeFunctionResult(name, await rpc('eth_call', { to, data }, tag))
  }
  const single = async (...args) => (await read(...args))[0]
  assert.equal(await single(registry, 'openFourCore'), core)
  assert.equal(await single(registry, 'openFourTool'), tools)
  assert.equal(await single(core, 'registry'), registry)
  assert.notEqual(await rpc('eth_getCode', core, tag), '0x')
  const active = await single(registry, 'isPresetActive', presetId)
  const createEnabled = await single(registry, 'isPresetCreateEnabled', presetId)
  const hasSigner = await single(core, 'signer') !== ZeroAddress
  const quote = await single(core, 'wrappedNative')
  assert.equal(quote, getAddress('0xae13d989dac2f0debff460ac112a837c89baa7cd'))
  const router = await single(core, 'feeRouter')
  const override = await read(router, 'presetFeeConfig', presetId)
  const fees = override.active ? override : await read(router, 'feeConfig')
  const modules = await read(tools, 'getPresetEncodeSchemas', presetId)
  const fields = modules.map(m => m.params.map(p => p.name))
  assert(fields.every(v => v.length === 0), 'Preset schema changed: ' + JSON.stringify(fields))
  // Match the unsigned Bonding V1 shape in developer/fork-deploy/create-test-preset.js.
  const timestamp = BigInt(block.timestamp)
  const args = AbiCoder.defaultAbiCoder().encode([
    '(uint256,uint256,uint256,uint256,uint256,bool,address,(string,string,string,uint256,uint256,uint256,address,bytes32,bytes,bytes,bytes,bytes,bytes,bytes))',
  ], [[timestamp * 1000n, presetId, timestamp + 3600n, 0n, 0n, false, ZeroAddress,
    ['Canary Pilot', 'CNYTEST', '', parseEther('10000000000'), parseEther('8000000000'), parseEther('0.1'),
      quote, ZeroHash, ...fields.map(() => '0x')]]])
  const request = { to: core, from: ZeroAddress, value: '0x0', data: abi.encodeFunctionData('createToken', [args, '0x']) }
  const call = await dryRun('eth_call', request, tag)
  const estimate = await dryRun('eth_estimateGas', request, tag)
  return {
    endpoint, chainId, blockNumber: Number(tag), blockHash: block.hash,
    timestamp: new Date(Number(timestamp) * 1000).toISOString(),
    registry, core, tools, presetId, active, createEnabled, hasSigner, quote,
    feeSource: override.active ? 'preset' : 'global',
    protocolFeeBps: Number(fees.protocolFeeBps), developerFeePoolBps: Number(fees.developerFeePoolBps),
    moduleFieldCounts: fields.map(v => v.length),
    input: { signatureBytes: 0, createFeeWei: '0', presaleQuoteWei: '0', raiseAmount: '0.1 WBNB', argsHash: keccak256(args) },
    call, estimate,
  }
}

try {
  const report = await inspect()
  console.log(JSON.stringify(report, null, 2))
  for (const probe of [report.call, report.estimate]) {
    assert(probe.outcome === 'reverted' && /invalid\s*signature\s*length/i.test(probe.reason || probe.message),
      'Expected an empty-signature rejection, but the observed result differs')
  }
} catch (error) {
  console.error('Unsigned OpenFour pilot failed:', error.message)
  process.exitCode = 1
}
