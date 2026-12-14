import Link from 'next/link'
import { BouncingPs } from '@/components/bouncing-ps'
import { Navbar } from '@/components/nav'
import Footer from '@/components/footer'

export default function NotFound() {
  // Kept at the root so every unmatched URL uses it, so it brings its own
  // shell instead of borrowing the (site) layout.
  return (
    <div className="max-w-xl mx-4 mt-8 lg:mx-auto">
    <main className="flex-auto min-w-0 mt-6 flex flex-col px-2 md:px-0">
    <Navbar />
    <section className="relative">
      <BouncingPs />

      <p className="mb-2 text-8xl font-bold tracking-tighter">404</p>

      <h1 className="mb-8 text-2xl font-semibold tracking-tighter">
        Nothing here.
      </h1>



      <Link
        href="/"
        className="inline-flex items-center gap-1 underline decoration-neutral-400 underline-offset-4 transition-colors hover:decoration-neutral-800 dark:decoration-neutral-600 dark:hover:decoration-neutral-200"
      >
        Take me home →
      </Link>
    </section>
    <Footer />
    </main>
    </div>
  )
}
