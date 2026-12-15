import './global.css'
import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { ThemeProvider } from '@/components/theme-provider'
import { baseUrl } from './sitemap'
import { profile } from '@/lib/profile'
import { themeScript } from '@/lib/daylight'

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'Puneet Grewal',
    template: '%s | Puneet Grewal',
  },
  description: 'Website for Puneet Grewal',
  openGraph: {
    title: 'Puneet Portfolio',
    description: 'Website for Puneet Grewal',
    url: baseUrl,
    siteName: 'Puneet Portfolio',
    locale: 'en_US',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

const cx = (...classes) => classes.filter(Boolean).join(' ')

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // suppressHydrationWarning: next-themes sets the theme class and
  // color-scheme on <html> before React hydrates, so they differ from the
  // server HTML on purpose.
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cx(
        'bg-background text-foreground', // Using the colors defined in your global.css
        GeistSans.variable,
        GeistMono.variable
      )}
    >
      <head>
        {/* Must run before next-themes' own script, which is in <body>. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript(profile.timeZone) }} />
      </head>
      <body className="antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Analytics />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  )
}
