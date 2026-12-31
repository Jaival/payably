import { date, integer, pgTable, primaryKey, text } from 'drizzle-orm/pg-core'

import { timestamps } from './columns'

// How many emails counted towards a limit on a UTC day, which is how Resend
// counts too. Belongs to no organization: the limits hold across all of them,
// and deleting an account must not start its counts again.
export const emailCount = pgTable(
  'email_count',
  {
    // The limit and who it is for. Email addresses are hashed.
    key: text().notNull(),
    day: date().notNull(),
    count: integer().notNull(),
    updatedAt: timestamps.updatedAt,
  },
  (table) => [primaryKey({ columns: [table.key, table.day] })],
)
