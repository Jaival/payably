import { legalUpdated, operator } from '@/lib/legal'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What data Payably holds, why, where, and for how long.',
}

// Every statement here describes what the code and the services it uses do
// today. Change the page in the same PR as the behavior.
export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="text-muted-foreground">Last updated {legalUpdated}</p>
      <p>
        Payably is an invoicing app for freelancers. This page says what
        personal data it holds, why, where it is kept, and what you can do about
        it. Payably is free, has no ads, and does not sell personal data.
      </p>

      <h2>Who is responsible</h2>
      <p>
        Payably is run by {operator.name}, {operator.address},{' '}
        {operator.country} (“we”). Write to{' '}
        <a href={`mailto:${operator.email}`}>{operator.email}</a> about anything
        on this page.
      </p>
      <p>We have two different roles:</p>
      <ul>
        <li>
          <strong>Your account.</strong> If you sign up for Payably or visit the
          site, we decide how your data is used, and we are responsible for it
          (the “controller”).
        </li>
        <li>
          <strong>Your clients’ data.</strong> If you enter a client or send an
          invoice, you decide what to store about that client and why. You are
          responsible for that data, and we hold it on your behalf (as your
          “processor”).
        </li>
      </ul>
      <p>
        If you received an invoice made with Payably, the business that sent it
        is responsible for your data. Contact that business first. We help it
        answer you.
      </p>

      <h2>What we hold</h2>
      <h3>About you, the account holder</h3>
      <ul>
        <li>
          Your name and email address, and your choice of style and colors.
        </li>
        <li>If you use a password: a hash of it, never the password itself.</li>
        <li>
          If you sign in with Google: your Google account ID, name, email
          address, profile photo address, and the sign-in tokens Google gives
          us. We ask Google for your basic profile and email address, nothing
          else.
        </li>
        <li>
          For each sign-in: the time, your IP address, and your browser and
          device type (the “user agent”).
        </li>
      </ul>
      <h3>About your business</h3>
      <ul>
        <li>
          Business name, email address, tax ID, postal address, logo, currency,
          time zone and invoice settings.
        </li>
        <li>
          Logos are stored at a public web address that is hard to guess. Anyone
          who has the address can open the image. If you replace a logo, we keep
          the old one, because invoices you already sent still use it.
        </li>
      </ul>
      <h3>About your clients, on your behalf</h3>
      <ul>
        <li>
          Name, email address, tax ID, postal address and your private notes.
        </li>
        <li>
          Invoices: line items, amounts, dates, notes and terms, a log of what
          happened to each invoice with the addresses it was emailed to, and the
          payments you record by hand with their date, method and reference.
        </li>
        <li>
          Each sent invoice has a private link. Anyone who has the link can see
          and download that invoice without signing in.
        </li>
      </ul>
      <h3>About every visitor</h3>
      <ul>
        <li>
          To stop password guessing and abuse, we count requests to our sign-in
          system by IP address. Old counts are cleared as new requests come in.
        </li>
        <li>
          To stop abuse, we count the emails sent each day to an address and
          from a business, and each day’s PDF downloads, data exports and logo
          uploads. Email addresses are stored only as a hash. Counts of past
          days are cleared as new ones come in.
        </li>
        <li>
          Our hosting and error monitoring services process technical data, such
          as your IP address. See the next section.
        </li>
      </ul>
      <p>
        Payably does not take online payments and does not hold card or bank
        login details.
      </p>

      <h2>Email</h2>
      <p>
        We email you a link when you confirm your address or forget your
        password. We also email your clients the invoices you send them, and
        payment reminders if you turn those on.
      </p>
      <p>
        We send these emails with Resend. It receives the address the email goes
        to, and everything in the email. For an invoice, that is your business
        name, the invoice number, amount, due date and private link, and the
        invoice itself as a PDF. If you give a business email address, your
        clients’ replies go there, not to us.
      </p>

      <h2>Error monitoring</h2>
      <p>
        We use Sentry to find and fix errors and slow pages. It receives errors,
        and timing data for about 1 in 10 page loads and requests. These include
        the page address, your browser and device type, and technical details of
        the error.
      </p>
      <p>
        We set it up not to record IP addresses, cookies or what you type, and
        we remove invoice links, searches and saved data before anything is
        sent. It does not run in the browser on invoice links.
      </p>
      <p>
        If saving to the database fails, our server logs can include the data
        that was being saved, such as a client’s name or a note.
      </p>

      <h2>Why we use it</h2>
      <p>These are our legal grounds under the GDPR:</p>
      <ul>
        <li>
          <strong>To provide Payably to you</strong> (contract, Art. 6(1)(b)):
          account, business, client and invoice data, sign-in records, and the
          emails above.
        </li>
        <li>
          <strong>To keep Payably safe and working</strong> (legitimate
          interest, Art. 6(1)(f)): sign-in records, request counts, server logs
          and error monitoring.
        </li>
      </ul>
      <p>
        You need to give a name and an email address to have an account. The
        rest is your choice. We do not use your data for advertising or to make
        automated decisions about you.
      </p>

      <h2>Who else processes it</h2>
      <p>We use these services to run Payably:</p>
      <ul>
        <li>
          <strong>Vercel</strong>: hosting, server logs and logo files. Our
          server code and logo storage are in Frankfurt, Germany. Vercel’s
          network passes your request through a location near you.
        </li>
        <li>
          <strong>Neon</strong>: the database, in Frankfurt, Germany.
        </li>
        <li>
          <strong>Resend</strong>: sends our email. It keeps each email, with
          its PDF, for 30 days in the United States.
        </li>
        <li>
          <strong>Sentry</strong>: error monitoring, stored in its EU region.
        </li>
        <li>
          <strong>Google</strong>: only if you choose to sign in with Google.
          Your profile photo is then loaded from Google’s servers, so Google
          sees your IP address.
        </li>
      </ul>
      <p>
        These companies, or their parent companies, are based in the United
        States. Data stored in the EU may still be accessed from there. They
        offer standard contractual clauses approved by the EU, or take part in
        the EU–US Data Privacy Framework, to protect it.
      </p>
      <p>
        We share data with nobody else, unless the law requires us to. The
        people you send an invoice link to see that invoice.
      </p>

      <h2>Cookies and browser storage</h2>
      <p>
        We set no advertising or tracking cookies. Payably stores only what it
        needs to work the way you use it:
      </p>
      <ul>
        <li>
          <code>better-auth.session_token</code> (cookie): keeps you signed in.
          Lasts 7 days, and is renewed while you use Payably.
        </li>
        <li>
          <code>better-auth.state</code> (cookie): protects sign-in with Google.
          Lasts 5 minutes.
        </li>
        <li>
          <code>sidebar_state</code> (cookie): remembers if you closed the
          sidebar. Lasts 7 days.
        </li>
        <li>
          <code>theme</code> (local storage): remembers light or dark mode, once
          you choose one. Stays until you clear it.
        </li>
      </ul>
      <p>
        On the live site, the names of the sign-in cookies start with{' '}
        <code>__Secure-</code>.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>
          Account, business, client and invoice data: until you delete it or
          your account.
        </li>
        <li>
          Sign-in records: until you sign out or delete your account. A record
          of a sign-in that expired can stay until you delete your account.
        </li>
        <li>
          When you delete your account, we delete it at once, with your
          business, clients, invoices, payments and logos. Invoice links stop
          working. This cannot be undone.
        </li>
        <li>
          After that, copies remain for a short time: about 6 hours in the
          database’s restore history, about 1 day in our server logs, and 30
          days in error monitoring and for emails already sent.
        </li>
      </ul>

      <h2>Your rights</h2>
      <p>You can do these yourself, in Settings → Profile:</p>
      <ul>
        <li>
          <strong>Download your data</strong>: your name and email, business,
          clients, invoices and payments, in one JSON file. Sign-in records,
          your photo and logo files are not in it. Ask us if you want them.
        </li>
        <li>
          <strong>Delete your account</strong> and everything in it.
        </li>
      </ul>
      <p>
        You can also ask us for a copy of your data, to correct or delete it, to
        limit how we use it, or to move it elsewhere. You can object to use
        based on our legitimate interest. Write to{' '}
        <a href={`mailto:${operator.email}`}>{operator.email}</a>.
      </p>
      <p>
        You can complain to a data protection authority, for example where you
        live. Ours is the{' '}
        <a href="https://www.datenschutz.rlp.de">
          data protection commissioner of Rhineland-Palatinate
        </a>{' '}
        in Mainz, Germany.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this page, we change the date at the top. The{' '}
        <Link href="/terms">terms</Link> cover the rest of how Payably works.
      </p>
    </>
  )
}
