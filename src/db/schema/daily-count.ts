import { date, integer, pgTable, primaryKey, text } from 'drizzle-orm/pg-core'

import { timestamps } from './columns'

// How often something with a daily limit happened on a UTC day: emails, which
// Resend counts per UTC day too, and what costs storage or computing time.
// Belongs to no organization: some limits hold across all of them, and
// deleting an account must not start its counts again.
// Named after the emails, the first it counted. A rename would break the
// running version while a new one is deployed.
export const dailyCount = pgTable(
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
