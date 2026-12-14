import { HomeTiles } from '@/components/tiles/home-tiles'
import { clips, peaksByHeight, photos } from '@/lib/hobbies'
import { getNotes } from '@/lib/notes'
import { profile } from '@/lib/profile'
import { sites } from '@/lib/sites'

export const metadata = {
  title: 'Home',
  description: 'Everything on one page: live sites, notes, resume and what I do off the clock.',
}

export default function HomePage() {
  return (
    <HomeTiles
      profile={profile}
      sites={sites}
      notes={getNotes().map(({ slug, title, file, thumb }) => ({ slug, title, file, thumb }))}
      photos={photos}
      peaks={peaksByHeight()}
      clip={clips[0]}
    />
  )
}
