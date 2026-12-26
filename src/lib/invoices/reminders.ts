import { addDays, daysBetween } from '@/lib/dates'

// The days a business can pick for its payment reminders, counted from the
// due date: -3 is three days before, 0 the day itself, 7 a week after.
export const allowedReminderDays = [-7, -3, 0, 3, 7, 14, 30] as const

// How many days late a reminder may still go out, after a missed run. Short,
// so that turning reminders on doesn't email every client with an old
// overdue invoice.
export const CATCH_UP_DAYS = 2

// The rule (one of days) whose reminder goes out today, or undefined. It can
// be 0, so compare with undefined. When more than one fits, only the latest
// counts, even if its reminder has gone out: never fall back to an earlier
// one. Dates are YYYY-MM-DD in the business's calendar.
export function reminderDue({
  dueDate,
  sentOn,
  days,
  today,
}: {
  dueDate: string
  // The day the invoice was sent.
  sentOn: string
  days: readonly number[]
  today: string
}) {
  return days
    .filter((rule) => {
      const day = addDays(dueDate, rule)
      const late = daysBetween(day, today)
      // Never on the day the client got the invoice itself.
      return late >= 0 && late <= CATCH_UP_DAYS && day > sentOn
    })
    .toSorted((a, b) => a - b)
    .at(-1)
}
