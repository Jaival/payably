import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { env } from '@/env/client'
import { appearanceAttributes, userAppearance } from '@/lib/appearance'
import { getSession } from '@/lib/session'
import { cn } from 'cn'
import type { Metadata, Viewport } from 'next'
import {
  Geist_Mono,
  Instrument_Sans,
  Plus_Jakarta_Sans,
} from 'next/font/google'
import './globals.css'

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-instrument-sans',
})
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
})
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
})

const description =
  'Know who owes you, down to the cent. Draft invoices, email PDFs and live links, and track every payment.'

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL),
  title: {
    default: 'Payably',
    template: '%s · Payably',
  },
  description,
  applicationName: 'Payably',
  openGraph: {
    type: 'website',
    siteName: 'Payably',
    title: 'Payably',
    description,
  },
  twitter: {
    card: 'summary_large_image',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfaf7' },
    { media: '(prefers-color-scheme: dark)', color: '#111311' },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // The signed-in user's style is set here, on the server, so pages arrive
  // already styled. Signing in and out refreshes the router, which renders
  // this again.
  const appearance = userAppearance((await getSession())?.user)

  return (
    <html
      lang="en"
      className={cn(
        instrumentSans.variable,
        plusJakartaSans.variable,
        geistMono.variable,
      )}
      {...appearanceAttributes(appearance)}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
