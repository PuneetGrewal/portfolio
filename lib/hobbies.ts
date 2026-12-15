/**
 * Photos, peaks and tennis clips, shared by /hobbies, the landing page's
 * hobbies panel.
 */

export type Photo = {
  src: string
  width: number
  height: number
  caption: string
  location: string
}

export type Mountain = {
  name: string
  location: string
  /** Elevation in metres. */
  altitudeM: number
  image: string
  width: number
  height: number
}

export type Clip = {
  src: string
  title: string
  seconds: number
  /** A still from the clip, for places that show it without playing it. */
  poster?: string
}

export const photos: Photo[] = [
  { src: '/images/nature1.jpg', width: 3024, height: 4032, caption: 'Coastal Renaissance', location: 'Lions Bay, BC, Canada' },
  { src: '/images/nature2.jpg', width: 3024, height: 4032, caption: 'Solo Paddleboarder', location: 'Malahat Pass, BC, Canada' },
  { src: '/images/nature3.jpg', width: 3024, height: 4032, caption: 'Caves', location: "Dead Man's Flats, AB, Canada" },
  { src: '/images/nature4.jpg', width: 3024, height: 4032, caption: 'Ferry Emerging', location: 'Vancouver, BC, Canada' },
]

export const mountains: Mountain[] = [
  { name: 'Mt. Brunswick', location: 'North Shore, BC', altitudeM: 1788, image: '/Mountains/brunswick.jpg', width: 3024, height: 4032 },
  { name: 'Ha Ling Peak', location: 'Kananaskis Country, Alberta', altitudeM: 2407, image: '/Mountains/haling.JPG', width: 1536, height: 2304 },
  { name: 'Mt. Harvey', location: 'North Shore, BC', altitudeM: 1652, image: '/Mountains/harvey.JPG', width: 1536, height: 2048 },
  { name: 'Pump Peak', location: 'Vancouver, BC', altitudeM: 1449, image: '/Mountains/seymour.jpg', width: 3024, height: 4032 },
]

export const clips: Clip[] = [
  { src: '/videos/tennis1.mp4', title: 'Tennis Video 1', seconds: 19.5, poster: '/videos/tennis1-poster.jpg' },
  { src: '/videos/tennis2.mp4', title: 'Tennis Video 2', seconds: 5.7 },
]

/** "2,407 m" */
export const formatAltitude = (metres: number) =>
  `${metres.toLocaleString('en-CA')} m`

/** "0:19" */
export const formatClipLength = (seconds: number) =>
  `0:${String(Math.round(seconds)).padStart(2, '0')}`

/** Peaks from highest to lowest. */
export const peaksByHeight = () =>
  [...mountains].sort((a, b) => b.altitudeM - a.altitudeM)
