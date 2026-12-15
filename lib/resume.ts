/** The parts of the resume the landing page's resume panel shows. From the PDF in /public/resume. */
export const resume = {
  roles: [
    { title: 'Software Developer & Operations Lead', org: 'Math4Me Victoria', when: 'July 2025 – present' },
    { title: 'Software Engineer Co-op', org: 'Lantronix', when: 'Sep 2023 – Apr 2024' },
    { title: 'Embedded Software Engineer Co-op', org: 'Lantronix', when: 'Sep 2022 – Apr 2023' },
  ],
  education: {
    degree: 'BSc in Computer Science, minor in Business',
    school: 'University of Victoria',
    when: '2020 – 2024',
  },
  // From the resume: co-ops Sep 2022 – Apr 2023 and Sep 2023 – Apr 2024 (16
  // months) plus Math4Me since July 2025 come to about 2 years 9 months as of
  // Dec 2026. Views: Math4Me's 500+ a week plus The Racket Lab's 1,000+ a month.
  highlights: [
    { value: 2.5, suffix: '+', label: 'years of experience, co-ops included' },
    { value: 2024, suffix: '', label: 'graduated from UVic in Computer Science', grouping: false },
    { value: 15000, suffix: '+', label: 'page views across my live sites' },
  ] as { value: number; suffix: string; label: string; grouping?: boolean }[],
}
