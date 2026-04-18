import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const AUTH_TAG_LENGTH = 16

function getMasterKey(): Buffer {
  const key = process.env.ENCRYPTION_MASTER_KEY
  if (!key || key.length !== 64) {
    throw new Error('ENCRYPTION_MASTER_KEY must be a 64-char hex string (32 bytes)')
  }
  return Buffer.from(key, 'hex')
}

export function encryptToken(plaintext: string): { encrypted: string; iv: string } {
  const key = getMasterKey()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  return {
    encrypted: Buffer.concat([encrypted, authTag]).toString('base64'),
    iv: iv.toString('base64'),
  }
}

export function decryptToken(encryptedBase64: string, ivBase64: string): string {
  const key = getMasterKey()
  const iv = Buffer.from(ivBase64, 'base64')
  const data = Buffer.from(encryptedBase64, 'base64')

  const authTag = data.slice(-AUTH_TAG_LENGTH)
  const encrypted = data.slice(0, -AUTH_TAG_LENGTH)

  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(authTag)

  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8')
}

export function verifyHmacSignature(payload: string, signature: string, secret: string): boolean {
  const { createHmac } = require('crypto')
  const expected = 'sha256=' + createHmac('sha256', secret).update(payload).digest('hex')
  const sigBuffer = Buffer.from(signature)
  const expBuffer = Buffer.from(expected)
  if (sigBuffer.length !== expBuffer.length) return false
  return timingSafeEqual(sigBuffer, expBuffer)
}
