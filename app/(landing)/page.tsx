import { Landing } from '@/components/landing/landing'
import { clips, peaksByHeight, photos } from '@/lib/hobbies'
import { getNotes } from '@/lib/notes'
import { profile } from '@/lib/profile'
import { sites } from '@/lib/sites'

export default function LandingPage() {
  const notes = getNotes()

  return (
    <Landing
      profile={profile}
      sites={sites}
      notes={notes.slice(0, 6).map(({ slug, title, file, thumb }) => ({ slug, title, file, thumb }))}
      noteCount={notes.length}
      clip={clips[0]}
      peak={peaksByHeight()[0]}
      photos={[photos[1], photos[0]]}
    />
  )
}
