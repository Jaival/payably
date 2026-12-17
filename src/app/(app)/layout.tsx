import { AppHeader } from '@/components/app/app-header'
import { AppSidebar } from '@/components/app/app-sidebar'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { getActiveOrganization } from '@/lib/organization'
import { requireOrganizationId, requireSession } from '@/lib/session'
import { cookies } from 'next/headers'

// The signed-in app: sidebar, header, and the page in between.
export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [{ user }, organizationId, cookieStore] = await Promise.all([
    requireSession(),
    requireOrganizationId(),
    cookies(),
  ])
  const activeOrganization = await getActiveOrganization(organizationId)
  // The sidebar stores its collapsed state in this cookie.
  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false'

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      {/* First in tab order: jumps past the sidebar to the page. */}
      <a
        href="#main-content"
        className="fixed top-2 left-2 z-50 -translate-y-16 border bg-background px-3 py-2 text-sm font-medium focus:translate-y-0"
      >
        Skip to content
      </a>
      <AppSidebar
        organizationName={activeOrganization?.name ?? 'My business'}
        user={{ name: user.name, email: user.email, image: user.image }}
      />
      <SidebarInset className="loud:bg-dots">
        <AppHeader />
        <div
          id="main-content"
          tabIndex={-1}
          className="flex flex-1 flex-col gap-6 p-4 outline-none md:p-6"
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
