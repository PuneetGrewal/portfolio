/** Who the site is about, in one place for the landing page and the tiles. */
export const profile = {
  name: 'Puneet Grewal',
  role: 'Software Developer & Operations Lead',
  employer: 'Math4Me',
  location: 'Victoria, BC',
  timeZone: 'America/Vancouver',
  // For the live weather on the landing page. Victoria, to match location.
  coords: { latitude: 48.4284, longitude: -123.3656 },
  links: {
    github: 'https://github.com/PuneetGrewal',
    resume: '/resume/Puneet_Grewal_Resume.pdf',
    // TODO(Puneet): add LinkedIn to show it in the contact panel.
    linkedin: null as string | null,
    email: 'Puneet@Math4MeVic.com' as string | null,
  },
}
