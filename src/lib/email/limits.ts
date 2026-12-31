// How many emails Payably sends per UTC day. Resend's Free plan allows 100,
// so invoices and reminders leave at least 30 for account emails.
export const emailLimits = {
  // Links to confirm an email or reset a password, to one address.
  accountPerAddress: 5,
  accountEveryMs: 60_000,
  // Invoices, to one address and from one business.
  invoicesPerAddress: 3,
  invoicesPerBusiness: 20,
  // Invoices and reminders, from every business together.
  toClients: 70,
}
