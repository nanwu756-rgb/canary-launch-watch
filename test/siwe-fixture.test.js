// SPDX-License-Identifier: GPL-3.0-only AND MIT
import test from 'node:test'
import assert from 'node:assert/strict'
import { authenticate } from '../server/eligibility.js'

/*
 * SpruceID Sign-In with Ethereum, "example message", serialized per EIP-4361.
 * https://github.com/spruceid/siwe/blob/911f6f2c73ef24deac73fec2f6b84930721d2fb4/test/verification_positive.json
 * https://github.com/spruceid/siwe/blob/911f6f2c73ef24deac73fec2f6b84930721d2fb4/LICENSE-MIT
 *
 * MIT License
 *
 * Copyright (c) 2021 Spruce Systems, Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// Offline interoperability fixture only. No wallet, new signature, Canary
// challenge or BSC eligibility check participates in these tests.
const address = '0x9D85ca56217D2bb651b00f15e694EB7E713637D4'
const signature = '0xdc35c7f8ba2720df052e0092556456127f00f7707eaa8e3bbff7e56774e7f2e05a093cfc9e02964c33d86e8e066e221b7d153d27e5a2e97ccd5ca7d3f2ce06cb1b'
const expiration = '2100-01-07T14:31:43.952Z'
const ticket = {
  address, expires: Date.parse(expiration),
  message: [
    'login.xyz wants you to sign in with your Ethereum account:', address, '',
    'Sign-In With Ethereum Example Statement', '',
    'URI: https://login.xyz', 'Version: 1', 'Chain ID: 1', 'Nonce: bTyXgcQxn2htgkjJn',
    'Issued At: 2022-01-27T17:09:38.578Z', 'Expiration Time: ' + expiration
  ].join('\n')
}
// Place the test clock inside authenticate()'s five-minute window.
const now = ticket.expires - 60_000

test('SIWE fixture | authenticates SpruceID’s existing chain-1 example signature offline', () => {
  assert.doesNotThrow(() => authenticate(ticket, signature, now))
})

test('SIWE fixture | rejects the same valid signature when a different signer is expected', () => {
  const other = { ...ticket, address: '0x' + '11'.repeat(20) }
  assert.throws(() => authenticate(other, signature, now), /Wrong signer/)
})
