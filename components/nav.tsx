import Link from 'next/link'
import { ThemeToggle } from '@/components/theme-toggle'

const navItems = {
  '/home': {
    name: 'home',
  },
  '/projects': {
    name: 'projects',
  },
  '/live': {
    name: 'live',
  },
  '/resume': {
    name: 'resume',
  },
  '/hobbies': {
    name: 'hobbies',
  },
  '/notes': {
    name: 'notes',
  }
}

export function Navbar() {
  return (
    <aside className="-ml-[8px] mb-16 tracking-tight">
      <div className="lg:sticky lg:top-20">
        <nav
          className="flex flex-row items-start relative px-0 pb-0 md:overflow-auto scroll-pr-6 md:relative"
          id="nav"
        >
          <div className="flex flex-row flex-wrap space-x-0 md:pr-10">
            <Link
              href="/"
              className="font-semibold transition-all hover:text-neutral-800 dark:hover:text-neutral-200 flex align-middle relative px-2.5 py-2.5 my-0.5 sm:px-2 sm:py-1 sm:m-1"
            >
              Puneet Grewal
            </Link>
            {Object.entries(navItems).map(([path, { name }]) => {
              return (
                <Link
                  key={path}
                  href={path}
                  className="transition-all hover:text-neutral-800 dark:hover:text-neutral-200 flex align-middle relative px-2.5 py-2.5 my-0.5 sm:px-2 sm:py-1 sm:m-1"
                >
                  {name}
                </Link>
              )
            })}
            <ThemeToggle />
          </div>
        </nav>
      </div>
    </aside>
  )
}
