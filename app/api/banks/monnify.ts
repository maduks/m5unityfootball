import 'server-only'
import monnify from '@/.monnify.local.json'

const api = 'https://api.monnify.com/api'

let token: { value: string; expiresAt: number } | undefined
let pendingLogin: Promise<string> | undefined

async function login() {
  const { apiKey, secretKey } = monnify
  if (!apiKey || !secretKey) throw new Error('Monnify credentials are not configured')

  const credentials = Buffer.from(`${apiKey}:${secretKey}`).toString('base64')
  const response = await fetch(`${api}/v1/auth/login`, {
    method: 'POST',
    headers: { Authorization: `Basic ${credentials}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error('Monnify login failed')
  const data = await response.json()
  const { accessToken, expiresIn } = data?.responseBody ?? {}
  if (data?.requestSuccessful !== true || String(data.responseCode) !== '0' ||
      typeof accessToken !== 'string' || !accessToken || !(Number(expiresIn) > 0)) {
    throw new Error('Invalid Monnify login response')
  }
  token = { value: accessToken, expiresAt: Date.now() + (Number(expiresIn) - 60) * 1000 }
  return token.value
}

function getToken() {
  if (token && Date.now() < token.expiresAt) return token.value
  // Share a single login between concurrent requests on this server.
  pendingLogin ??= login().finally(() => { pendingLogin = undefined })
  return pendingLogin
}

async function get(path: string, retry = true): Promise<unknown> {
  const bearer = await getToken()
  const response = await fetch(`${api}${path}`, {
    headers: { Authorization: `Bearer ${bearer}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  })
  if (response.status === 401 && retry) {
    if (token?.value === bearer) token = undefined
    return get(path, false)
  }
  if (response.status === 400 || response.status === 422) return null
  if (!response.ok) throw new Error('Monnify request failed')
  const data = await response.json()
  if (data?.requestSuccessful !== true || String(data.responseCode) !== '0') return null
  return data.responseBody
}

export async function getBanks() {
  const body = await get('/v1/banks')
  if (!Array.isArray(body)) throw new Error('Invalid bank list')
  const banks = new Map<string, string>()
  for (const bank of body) {
    const code = bank?.code ?? bank?.bankCode
    const name = bank?.name ?? bank?.bankName
    if (typeof code === 'string' && /^\d{3,6}$/.test(code) && typeof name === 'string' && name.trim()) {
      banks.set(code, name.trim())
    }
  }
  if (!banks.size) throw new Error('No banks returned')
  return Array.from(banks, ([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function getAccountName(bankCode: string, accountNumber: string) {
  const query = new URLSearchParams({ accountNumber, bankCode })
  const body = await get(`/v2/disbursements/account/validate?${query}`)
  if (!body || typeof body !== 'object' || !('accountName' in body) ||
      typeof body.accountName !== 'string') return null
  if (('accountNumber' in body && body.accountNumber !== accountNumber) ||
      ('bankCode' in body && body.bankCode !== bankCode)) return null
  return body.accountName.trim() || null
}
