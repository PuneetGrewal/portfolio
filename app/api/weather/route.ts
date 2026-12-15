import { profile } from '@/lib/profile'

// The weather where Puneet is, from Open-Meteo (free, no key, CC BY 4.0).
// Cached for 15 minutes, so visitors never call Open-Meteo themselves and the
// site makes under 100 calls a day.
export const revalidate = 900

export async function GET() {
  const { latitude, longitude } = profile.coords
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=weather_code`,
      { next: { revalidate } },
    )
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { current?: { weather_code?: number } }
    const code = data.current?.weather_code
    return Response.json({ code: typeof code === 'number' ? code : null })
  } catch {
    return Response.json({ code: null })
  }
}
