/**
 * The live sites, shared by /projects and the landing page's work panel.
 */
export type Stat = {
  value: number;
  /** Shown after the number, like "+". */
  suffix?: string;
  label: string;
};

export type Site = {
  slug: string;
  name: string;
  category: string;
  url: string;
  /** Shown in the browser frame's address bar. */
  host: string;
  status: "live" | "preview";
  /** Numbers from Puneet's resume. Shown with a count-up. */
  stats?: Stat[];
  description: string;
  tags: string[];
  icon: string;
  /** Full-page capture at 1440 wide; the card pans down it on hover. */
  screenshot: { src: string; height: number };
};

export const sites: Site[] = [
  {
    slug: "racketlab",
    name: "The Racket Lab",
    category: "Racket stringing service",
    url: "https://theracketlab.ca",
    host: "theracketlab.ca",
    status: "live",
    stats: [
      { value: 1000, suffix: "+", label: "visitors a month" },
      { value: 75, suffix: "+", label: "orders" },
    ],
    description:
      "Marketing and ordering site for a racket-stringing service in Victoria, BC. Customers choose a string from live stock, book a doorstep pickup, and have the racket back within 24 hours. Includes a string-recommendation wizard, service-area lookup, and an admin dashboard behind Supabase auth.",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "Supabase", "Zod", "Vercel"],
    icon: "/live/racketlab/icon.png",
    screenshot: { src: "/live/racketlab/screenshot.webp", height: 4134 },
  },
  {
    slug: "math4me",
    name: "Math4Me Victoria",
    category: "Tutoring centre",
    url: "https://math4mevic.com",
    host: "math4mevic.com",
    status: "live",
    stats: [
      { value: 500, suffix: "+", label: "page views a week" },
      { value: 50, suffix: "+", label: "active customers" },
    ],
    description:
      "Website for a tutoring centre in Victoria, BC, teaching math, English, science and social studies from grade 1 to 12. Drawn as a chalkboard that flips to a whiteboard, with a price board that shows each grade's prices and subjects, and a free-assessment booking form that emails the centre through a server action. Prices, mentors and hours live in typed content files that are checked at build time, with no database.",
    tags: ["Next.js", "TypeScript", "CSS Modules", "Resend", "Vitest", "Vercel"],
    icon: "/live/math4me/icon.png",
    screenshot: { src: "/live/math4me/screenshot.webp", height: 4395 },
  },
  {
    // Not on budwalconstruction.com until the client sends their material, so
    // this links the demo-content preview. At launch: point url at the real
    // domain, set host to it, flip status to "live", and recapture.
    slug: "budwal",
    name: "Budwal Construction",
    category: "Construction company",
    url: "https://budwal-git-demo-content-puneetgrewals-projects-7a555ee1.vercel.app/",
    host: "preview build",
    status: "preview",
    description:
      "Website for a builder doing new homes and renovations in Victoria, BC. Fully static, with no CMS or database: content is JSON, and project photographs run through a Sharp pipeline that commits AVIF and WebP derivatives. Renovations compare before and after shots with a slider, a toggle, or side-by-side frames, chosen per pair by how well the two line up. Scores 98 for mobile performance on PageSpeed Insights.",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "Zod", "Sharp", "Resend", "Vercel"],
    icon: "/live/budwal/icon.svg",
    screenshot: { src: "/live/budwal/screenshot.webp", height: 3560 },
  },
];
