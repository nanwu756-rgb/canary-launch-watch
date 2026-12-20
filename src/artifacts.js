export const files = {
  wasm: '74ee373fc66bf81ca89de52602b555f16ef0e54c0e36e5b69c6e109d146acfb5',
  zkey: 'a1431c24dc49e98d07d48e7bdacc002875bcb02a799d9156c6aa6bcbe0838926'
}

export async function loadArtifacts(read) {
  const pairs = await Promise.all(Object.entries(files).map(async ([type, expected]) => {
    const bytes = await read('semaphore-5.' + type)
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    if (Array.from(hash, n => n.toString(16).padStart(2, '0')).join('') !== expected)
      throw new Error('Proof file integrity check failed')
    return [type, bytes]
  }))
  return Object.fromEntries(pairs)
}
