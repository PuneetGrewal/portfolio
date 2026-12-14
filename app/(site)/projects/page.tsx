import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import Link from "next/link";
import { SiteCard } from "@/components/site-card";
import { sites } from "@/lib/sites";
import {
  GitHubLogoIcon,
  CalendarIcon,
} from "@radix-ui/react-icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Projects",
  description: "Sites I've built that are running in production, plus my other projects.",
};

export default function Projects() {
  const personalProjects = [
    {
      id: 2,
      title: "Math4Me Parent Portal",
      date: "2026",
      github: "https://github.com/PuneetGrewal/math4me-portal",
      description:
        "Internal tool for a tutoring centre: staff record attendance and write a report after each class, and the report is texted to every parent who has consented, with email as the fallback. Every write runs through an audited SQL function, staff sign in with enforced TOTP MFA, and the browser never touches the database directly. Over 600 automated tests gate every merge.",
      tags: ["Next.js", "TypeScript", "PostgreSQL", "Supabase", "RingCentral API", "Resend"],
    },
    {
      id: 0,
      title: "Math4Me",
      date: "2025",
      github: "https://github.com/PuneetGrewal/Math4Me",
      description: 
        "An educational web application designed to help students practice and improve their math skills. The platform provides interactive problem-solving exercises and immediate feedback to enhance learning experience.",
      tags: ["Next.js", "Supabase", "JavaScript", "TailwindCSS"],
    },
    {
      id: 1,
      title: "Size-Saver",
      date: "2023",
      github: "https://github.com/PuneetGrewal/Size-Saver",
      description:
        "A mobile application that helps users track and manage their clothing sizes across different brands and stores. The app simplifies the shopping experience by maintaining a personal size database and providing size recommendations.",
      tags: ["Python", "Pandas", "BeautifulSoup", "wget"],
    },
  ];

  const courseworkProjects = [
    {
      id: 1,
      title: "Database Systems",
      github: "https://github.com/PuneetGrewal/CSC_370",
      description:
        "Implementation of database management systems concepts including SQL queries, database design, and optimization techniques. Developed solutions for complex database problems and queries.",
      tags: ["SQL", "Database Design", "Python"],
    },
    {
      id: 2,
      title: "Train Scheduler",
      github: "https://github.com/PuneetGrewal/Train_Scheduler",
      description:
        "A scheduling system that optimizes train routes and timetables using constraint satisfaction algorithms. The project demonstrates efficient resource allocation and scheduling in transportation systems.",
      tags: ["C", "Algorithms", "Optimization", "Threads"],
    },
  ];

  return (
    <section>
      <h1 className="font-semibold text-2xl mb-8 tracking-tighter">Projects</h1>

      <h2 id="live" className="font-semibold text-xl mb-3 tracking-tighter">Live sites</h2>
      <p className="mb-12 text-neutral-600 dark:text-neutral-400">
        {`Sites I've built that are running in production, plus one about to launch.`}
      </p>

      {/* Pulled wider than the text column so the screenshots read at a
          useful size; the viewport-relative width keeps it centred. */}
      <div className="relative left-1/2 mb-20 flex w-[92vw] max-w-3xl -translate-x-1/2 flex-col gap-20">
        {sites.map((site, index) => (
          <SiteCard key={site.slug} site={site} index={index} />
        ))}
      </div>

      <h2 className="font-semibold text-xl mb-8 tracking-tighter">Personal</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {personalProjects.map((project) => (
          <Card key={project.id} className="flex flex-col shadow-md">
            <CardHeader>
              <CardTitle>{project.title}</CardTitle>
              <CardDescription className="flex flex-col gap-2">
                <div className="flex items-center text-neutral-600 dark:text-neutral-400">
                  <CalendarIcon className="h-4 w-4 mr-2" />
                  <span>{project.date}</span>
                </div>

                <div className="flex flex-wrap gap-2 w-full">
                  {project.tags.map((tag, index) => (
                    <Badge 
                      key={index} 
                      variant="secondary" 
                      className="bg-neutral-100 text-neutral-800 hover:bg-neutral-100 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-800"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p
                dangerouslySetInnerHTML={{ __html: project.description }}
                className="text-sm text-muted-foreground"
              />
            </CardContent>
            <CardFooter className="mt-auto flex flex-col gap-4">
              <div className="flex flex-wrap gap-2 w-full">
                {project.github && (
                  <Button variant="outline" size="sm" asChild className="h-11 min-w-11 sm:h-8 sm:min-w-0 hover:bg-neutral-900 hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors duration-200">
                    <Link
                      href={project.github}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <GitHubLogoIcon />
                      Source Code
                    </Link>
                  </Button>
                )}
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>

      <h2 className="font-semibold text-xl mb-8 tracking-tighter">
        Coursework
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {courseworkProjects.map((project) => (
          <Card key={project.id} className="flex flex-col h-full shadow-md">
            <CardHeader>
              <CardTitle>{project.title}</CardTitle>

              <CardDescription className="flex flex-wrap gap-2 w-full">
                {project.tags.map((tag, index) => (
                  <Badge 
                    key={index} 
                    variant="secondary" 
                    className="bg-neutral-100 text-neutral-800 hover:bg-neutral-100 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-800"
                  >
                    {tag}
                  </Badge>
                ))}
              </CardDescription>
            </CardHeader>
            <CardContent className="grow">
              <p
                dangerouslySetInnerHTML={{ __html: project.description }}
                className="text-sm text-muted-foreground"
              />
            </CardContent>
            <CardFooter className="mt-auto flex flex-col gap-4">
              <div className="flex flex-wrap gap-2 w-full">
                {project.github && (
                  <Button variant="outline" size="sm" asChild className="h-11 min-w-11 sm:h-8 sm:min-w-0 hover:bg-neutral-900 hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors duration-200">
                    <Link
                      href={project.github}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <GitHubLogoIcon />
                      Source Code
                    </Link>
                  </Button>
                )}
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>
    </section>
  );
}
