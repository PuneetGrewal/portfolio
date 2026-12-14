import { Landing } from '@/components/landing/landing'
import { clips, peaksByHeight, photos } from '@/lib/hobbies'
import { profile } from '@/lib/profile'
import { sites } from '@/lib/sites'

export default function LandingPage() {
  return (
    <Landing
      profile={profile}
      sites={sites}
      clip={clips[0]}
      peak={peaksByHeight()[0]}
      photos={[photos[1], photos[0]]}
    />
  )
}
