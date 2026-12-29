import { PageTitle } from '@/components/app/page-title'

export function NotFoundHeading({
  title,
  lead,
}: {
  title: string
  lead: string
}) {
  return (
    <>
      <PageTitle className="text-[2rem] leading-[1.1] font-bold text-balance md:text-[2.75rem]">
        {title}
      </PageTitle>
      <p className="max-w-[46ch] text-[17px] text-pretty text-muted-foreground">
        {lead}
      </p>
    </>
  )
}
