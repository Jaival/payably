'use client'

import {
  isActivePath,
  mainNav,
  secondaryNav,
  type NavItem,
} from '@/components/app/nav'
import { NavUser, type NavUserProps } from '@/components/app/nav-user'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

type AppSidebarProps = {
  organizationName: string
  user: NavUserProps['user']
}

export function AppSidebar({ organizationName, user }: AppSidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                {/* Wrapped so the menu button's icon sizing doesn't shrink it. */}
                <div className="flex size-8 shrink-0 items-center justify-center">
                  <Logo className="size-7" />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-heading text-base font-bold tracking-tight">
                    Payably
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {organizationName}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="px-2 group-data-[collapsible=icon]:px-0">
          <Button
            asChild
            size="sm"
            className="w-full justify-center group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0"
          >
            <Link
              href="/invoices/new"
              aria-label="New invoice"
              onClick={() => isMobile && setOpenMobile(false)}
            >
              <Plus data-icon="inline-start" className="size-4 shrink-0" />
              <span className="group-data-[collapsible=icon]:sr-only">
                New invoice
              </span>
            </Link>
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {/* A full-height column, so Settings still sits at the bottom. */}
        <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-2">
          <NavGroup items={mainNav} />
          <NavGroup items={secondaryNav} className="mt-auto" />
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function NavGroup({
  items,
  className,
}: {
  items: NavItem[]
  className?: string
}) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <SidebarGroup className={className}>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={isActivePath(pathname, item.href)}
                tooltip={item.title}
                className="border-l-2 border-transparent data-[active=true]:border-primary brutal:border-l-0"
              >
                <Link
                  href={item.href}
                  // On mobile the sidebar is a sheet; close it after navigating.
                  onClick={() => isMobile && setOpenMobile(false)}
                >
                  <item.icon />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
