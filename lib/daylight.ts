/**
 * Sunrise and sunset in Victoria and Vancouver, BC (within minutes of each other), on the local clock, for the middle of
 * each month (January first). Close enough, to within about 20 minutes, to
 * pick the sky and the light or dark theme without a network call.
 */
export const SUN: [sunrise: number, sunset: number][] = [
  [7.98, 16.72],
  [7.33, 17.52],
  [7.33, 19.25],
  [6.33, 20.05],
  [5.53, 20.78],
  [5.17, 21.32],
  [5.52, 21.18],
  [6.23, 20.43],
  [6.98, 19.4],
  [7.72, 18.33],
  [7.48, 16.58],
  [8.05, 16.28],
]

/** How long before sunrise the theme turns light. */
export const LIGHT_BEFORE_SUNRISE = 0.75

export type Clock = { month: number; day: number; hour: number }

/** Month (0-11), day and fractional hour right now in a time zone. */
export function clockIn(timeZone: string, now = new Date()): Clock {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return { month: get('month') - 1, day: get('day'), hour: get('hour') + get('minute') / 60 }
}

/** Sunrise and sunset for a date, blended between the two nearest months. */
export function sunTimes({ month, day }: Clock) {
  const f = month + (day - 15) / 30
  const i = Math.floor(f)
  const w = f - i
  const a = SUN[(i + 12) % 12]
  const b = SUN[(i + 13) % 12]
  return { sunrise: a[0] + (b[0] - a[0]) * w, sunset: a[1] + (b[1] - a[1]) * w }
}

export function isLightHours(clock: Clock) {
  const { sunrise, sunset } = sunTimes(clock)
  return clock.hour >= sunrise - LIGHT_BEFORE_SUNRISE && clock.hour < sunset
}

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** How much of each part of the day it is, each from 0 to 1. They blend into one another. */
export function daylight(clock: Clock) {
  const { sunrise, sunset } = sunTimes(clock)
  const t = clock.hour
  const dawn = smooth(sunrise - 1, sunrise, t) * (1 - smooth(sunrise + 0.25, sunrise + 1.5, t))
  const dusk = smooth(sunset - 1.5, sunset - 0.25, t) * (1 - smooth(sunset + 0.25, sunset + 1.25, t))
  const day = smooth(sunrise, sunrise + 1.5, t) * (1 - smooth(sunset - 1, sunset + 0.25, t))
  const sum = dawn + dusk + day
  const scale = sum > 1 ? 1 / sum : 1
  return { dawn: dawn * scale, day: day * scale, dusk: dusk * scale, night: Math.max(0, 1 - sum * scale) }
}

/**
 * Runs in <head> before the page paints. Unless the visitor picked a theme
 * with the toggle during this visit, it sets light from just before sunrise
 * until sunset in Vancouver, and dark otherwise. next-themes reads it next.
 */
export function themeScript(timeZone: string) {
  return `(function(){try{if(sessionStorage.getItem('theme-picked'))return;var T=${JSON.stringify(SUN)};var p=new Intl.DateTimeFormat('en-CA',{timeZone:${JSON.stringify(timeZone)},month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date());var g=function(k){for(var j=0;j<p.length;j++){if(p[j].type===k)return +p[j].value}return 0};var t=g('hour')+g('minute')/60,f=g('month')-1+(g('day')-15)/30,i=Math.floor(f),w=f-i,a=T[(i+12)%12],b=T[(i+13)%12],r=a[0]+(b[0]-a[0])*w,s=a[1]+(b[1]-a[1])*w;localStorage.setItem('theme',t>=r-${LIGHT_BEFORE_SUNRISE}&&t<s?'light':'dark')}catch(e){}})()`
}
