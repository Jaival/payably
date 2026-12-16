import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { env } from '@/env/client'
import { appearanceAttributes, userAppearance } from '@/lib/appearance'
import { getSession } from '@/lib/session'
import { cn } from 'cn'
import type { Metadata, Viewport } from 'next'
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
})
const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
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
        inter.variable,
        spaceGrotesk.variable,
        jetBrainsMono.variable,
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
