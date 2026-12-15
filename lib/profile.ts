/** Who the site is about, in one place for the landing page and the tiles. */
export const profile = {
  name: 'Puneet Grewal',
  role: 'Software Developer',
  employer: 'Math4Me',
  location: 'Vancouver, BC',
  timeZone: 'America/Vancouver',
  // For the live weather on the landing page, to match location.
  coords: { latitude: 49.2827, longitude: -123.1207 },
  links: {
    github: 'https://github.com/PuneetGrewal',
    resume: '/resume/Puneet_Grewal_Resume.pdf',
    linkedin: 'https://www.linkedin.com/in/puneetgrewal' as string | null,
    email: 'Puneet@Math4MeVic.com' as string | null,
  },
}
