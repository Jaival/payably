import { addDays } from '@/lib/dates'
import { describe, expect, it } from 'vitest'

import { allowedReminderDays, reminderDue } from './reminders'

const due = (invoice: Partial<Parameters<typeof reminderDue>[0]>) =>
  reminderDue({
    dueDate: '2026-10-31',
    sentOn: '2026-10-01',
    days: allowedReminderDays,
    today: '2026-10-31',
    ...invoice,
  })

describe('reminderDue', () => {
  it.each([
    [-7, '2026-10-24'],
    [-3, '2026-10-28'],
    [0, '2026-10-31'],
    [3, '2026-11-03'],
    [7, '2026-11-07'],
    [14, '2026-11-14'],
    [30, '2026-11-30'],
  ])('sends the reminder for day %i on %s', (rule, day) => {
    const on = (today: string) => due({ days: [rule], today })
    expect(on(addDays(day, -1))).toBeUndefined()
    expect(on(day)).toBe(rule)
    // Catches up for two days after a missed run, then lets it go.
    expect(on(addDays(day, 2))).toBe(rule)
    expect(on(addDays(day, 3))).toBeUndefined()
  })

  it('sends nothing when reminders are off', () => {
    expect(due({ days: [] })).toBeUndefined()
  })

  it('sends nothing on the day the invoice was sent, or for days before it', () => {
    expect(due({ days: [0], sentOn: '2026-10-31' })).toBeUndefined()
    // Sent a day after the rule's day, which is still in the catch-up time.
    expect(due({ days: [0], sentOn: '2026-11-01', today: '2026-11-01' })).toBe(
      undefined,
    )
    expect(due({ days: [0], sentOn: '2026-10-30' })).toBe(0)
  })

  it('takes the latest when two rules fit, in any order', () => {
    // Day 1 was yesterday, day 2 is today.
    expect(due({ days: [1, 2], today: '2026-11-02' })).toBe(2)
    expect(due({ days: [2, 1], today: '2026-11-02' })).toBe(2)
    // Negative rules compare as numbers too, not as text.
    expect(due({ days: [-1, -2], today: '2026-10-30' })).toBe(-1)
  })

  it('counts across month ends, year ends and leap days', () => {
    expect(due({ dueDate: '2026-12-31', days: [3], today: '2027-01-03' })).toBe(
      3,
    )
    expect(
      due({ dueDate: '2027-03-01', days: [-3], today: '2027-02-26' }),
    ).toBe(-3)
    // 2028 has a Feb 29, so three days before Mar 1 is a day later.
    expect(
      due({ dueDate: '2028-03-01', days: [-3], today: '2028-02-27' }),
    ).toBe(-3)
    expect(
      due({ dueDate: '2028-03-01', days: [-3], today: '2028-02-26' }),
    ).toBeUndefined()
    expect(due({ dueDate: '2028-02-26', days: [3], today: '2028-02-29' })).toBe(
      3,
    )
  })
})
