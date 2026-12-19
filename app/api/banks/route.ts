import { NextRequest, NextResponse } from 'next/server'
import { getAccountName, getBanks } from './monnify'

export const dynamic = 'force-dynamic'

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function GET() {
  try {
    const banks = await getBanks()
    return NextResponse.json({ banks }, { headers: { 'Cache-Control': 'public, max-age=3600' } })
  } catch {
    return error('Could not load banks. Please refresh the page and try again.', 502)
  }
}

// Bound public name lookups per server instance, even on hosts without a trusted client IP.
const attempts = new Map<string, number>()
let resetAt = 0

function canLookup(ip?: string) {
  const now = Date.now()
  if (now >= resetAt) {
    attempts.clear()
    resetAt = now + 60000
  }
  const key = ip ?? 'shared'
  const count = attempts.get(key) ?? 0
  if (count >= (ip ? 10 : 60)) return false
  attempts.set(key, count + 1)
  return true
}

// Keep account numbers out of browser URLs and the site's access logs.
export async function POST(request: NextRequest) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return error('Cross-site requests are not allowed.', 403)
  }
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return error('Expected JSON.', 415)
  }
  const { bankCode, accountNumber } = (await request.json().catch(() => null)) ?? {}
  if (typeof bankCode !== 'string' || !/^\d{3,6}$/.test(bankCode) ||
      typeof accountNumber !== 'string' || !/^\d{10}$/.test(accountNumber)) {
    return error('Select a bank and enter a 10-digit account number.', 400)
  }
  if (!canLookup(request.ip)) {
    return error('Too many verification attempts. Please try again in a minute.', 429)
  }

  try {
    const accountName = await getAccountName(bankCode, accountNumber)
    if (!accountName) return error('Could not verify this account. Check the bank and account number.', 422)
    return NextResponse.json({ accountName }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return error('Bank verification is unavailable. Please try again shortly.', 502)
  }
}
