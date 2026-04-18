import { Octokit } from 'octokit'

export interface RateLimitStatus {
  limit: number
  remaining: number
  reset: Date
  used: number
}

export async function getRateLimitStatus(octokit: Octokit): Promise<RateLimitStatus> {
  const { data } = await octokit.rest.rateLimit.get()
  return {
    limit: data.rate.limit,
    remaining: data.rate.remaining,
    reset: new Date(data.rate.reset * 1000),
    used: data.rate.used,
  }
}

export function isRateLimited(status: RateLimitStatus): boolean {
  return status.remaining < 10
}

export function secondsUntilReset(status: RateLimitStatus): number {
  return Math.max(0, Math.floor((status.reset.getTime() - Date.now()) / 1000))
}
