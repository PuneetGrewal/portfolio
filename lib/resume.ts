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
  highlights: [
    { value: 600, suffix: '+', label: 'automated tests gate every portal merge' },
    { value: 50, suffix: '+', label: 'families use the parent portal' },
    { value: 9000, suffix: '+', label: 'tickets parsed by a tool I built at Lantronix' },
  ],
}
