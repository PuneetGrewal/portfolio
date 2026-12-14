import { Suspense } from 'react'

import { Reel, ReelView, type ReelItem } from '@/components/reel/reel'
import { clips, mountains, photos } from '@/lib/hobbies'

export const metadata = {
  title: 'Hobbies',
  description: 'Tennis, hikes and photos: what I do in my free time.',
}

const photo = (caption: string): ReelItem => {
  const found = photos.find((p) => p.caption === caption)
  if (!found) throw new Error(`No photo called ${caption}`)
  return { kind: 'photo', id: found.src, photo: found }
}

const peak = (name: string): ReelItem => {
  const found = mountains.find((m) => m.name === name)
  if (!found) throw new Error(`No peak called ${name}`)
  return { kind: 'peak', id: found.image, peak: found }
}

const clip = (number: number): ReelItem => ({
  kind: 'clip',
  id: clips[number - 1].src,
  clip: clips[number - 1],
  number,
})

/** The All order: clips, peaks and photos mixed so no two of a kind sit together. */
const items: ReelItem[] = [
  clip(1),
  peak('Ha Ling Peak'),
  photo('Solo Paddleboarder'),
  peak('Mt. Brunswick'),
  photo('Coastal Renaissance'),
  peak('Mt. Harvey'),
  photo('Caves'),
  clip(2),
  peak('Pump Peak'),
  photo('Ferry Emerging'),
]

export default function Hobbies() {
  return (
    <Suspense fallback={<ReelView items={items} type={null} />}>
      <Reel items={items} />
    </Suspense>
  )
}
