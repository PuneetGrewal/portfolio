import { Navbar } from '@/components/nav'
import Footer from '@/components/footer'

/** A wider shell for the tiles, which need about 1150px. */
export default function WideLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
      <main className="flex min-w-0 flex-auto flex-col">
        <Navbar />
        {children}
        <Footer />
      </main>
    </div>
  )
}
