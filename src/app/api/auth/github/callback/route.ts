import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@/lib/supabase/server'
import { encryptToken } from '@/lib/encryption'
import { auditLog } from '@/lib/audit'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const storedState = cookies().get('github_oauth_state')?.value

  if (!code || !state || state !== storedState) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard?error=oauth_state_mismatch`)
  }

  cookies().delete('github_oauth_state')

  // Exchange code for token
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/github/callback`,
    }),
  })

  const tokenData = await tokenRes.json()

  if (tokenData.error || !tokenData.access_token) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard?error=token_exchange_failed`)
  }

  // Fetch GitHub user identity
  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
    },
  })
  const ghUser = await userRes.json()

  // Get current app user
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/login`)
  }

  // Encrypt and store token
  const { encrypted, iv } = encryptToken(tokenData.access_token)

  await supabase.from('github_accounts').upsert(
    {
      user_id: user.id,
      github_user_id: ghUser.id,
      github_login: ghUser.login,
      token_encrypted: encrypted,
      token_iv: iv,
      token_type: 'oauth',
      scopes: tokenData.scope?.split(',') ?? [],
    },
    { onConflict: 'user_id,github_user_id' }
  )

  await auditLog({
    userId: user.id,
    action: 'account.connect',
    resource: ghUser.login,
    metadata: { github_user_id: ghUser.id },
  })

  return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard?connected=${ghUser.login}`)
}
