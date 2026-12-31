import { legalUpdated, operator } from '@/lib/legal'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Terms',
  description: 'The rules for using Payably.',
}

// Describes the app as it is today. Change it in the same PR as the behavior.
export default function TermsPage() {
  return (
    <>
      <h1>Terms</h1>
      <p className="text-muted-foreground">Last updated {legalUpdated}</p>
      <p>
        These terms are an agreement between you and {operator.name},{' '}
        {operator.address}, {operator.country} (“we”), who runs Payably. You
        accept them when you create an account.
      </p>

      <h2>What Payably is</h2>
      <p>
        Payably lets you keep a list of clients, write invoices, share them by
        email, link or PDF, and record the payments you receive. You record
        payments by hand. Payably does not move money.
      </p>
      <p>
        Payably is free. It began as a learning project and is still being
        built, so it can have errors, and features can change or go away. If we
        add a paid plan, you are not charged unless you choose it.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>
          You must be old enough to make a binding contract where you live.
        </li>
        <li>
          Give a correct email address. We send a link there to confirm your
          account, and to reset your password if you forget it.
        </li>
        <li>
          Keep your password safe. You are responsible for what happens in your
          account, unless we caused it.
        </li>
      </ul>

      <h2>Your invoices</h2>
      <ul>
        <li>
          You are responsible for what you put on an invoice: that it is
          correct, that the tax is right, and that it meets the rules of your
          country. Payably does not check this, and does not give tax or legal
          advice.
        </li>
        <li>
          Anyone who has an invoice link can open it. Share links with care.
        </li>
        <li>
          You may have to keep invoices for years by law. Keep your own copies.
          You can download each invoice as a PDF, and all your data as a file in
          Settings → Profile.
        </li>
        <li>
          The contract for your work is between you and your client. We are not
          part of it.
        </li>
      </ul>

      <h2>What you may not do</h2>
      <ul>
        <li>Send false or misleading invoices, or pretend to be another.</li>
        <li>Break the law, or store content you have no right to use.</li>
        <li>
          Try to see other people’s data, get around limits, or harm or overload
          Payably.
        </li>
      </ul>

      <h2>Your content</h2>
      <p>
        What you enter stays yours. You let us store, copy and show it only as
        needed to run Payably for you, for example to show an invoice to someone
        who opens its link.
      </p>

      <h2>Your clients’ personal data</h2>
      <p>
        When you enter personal data about your clients, you are responsible for
        it and we process it for you. This section is our agreement about that
        data.
      </p>
      <ul>
        <li>
          You have a valid reason to store the data, and you tell your clients
          about it where the law requires that.
        </li>
        <li>
          We use the data only to provide Payably to you, as you instruct us by
          using it, and to keep Payably safe and working, unless the law
          requires something else.
        </li>
        <li>
          We keep it confidential and protect it. Connections are encrypted, and
          each business sees only its own data.
        </li>
        <li>
          You agree that we use the services named in the{' '}
          <Link href="/privacy">privacy policy</Link>. If we add or replace one,
          we update that page first. If you object, you can delete your account.
        </li>
        <li>
          We help you answer requests from your clients and meet your own data
          protection duties, and give you the information you need to check that
          we meet ours.
        </li>
        <li>
          If we learn of a breach that affects your clients’ data, we tell you
          without undue delay.
        </li>
        <li>
          The data is deleted when you delete it or your account. The privacy
          policy says how long copies can remain.
        </li>
      </ul>

      <h2>Ending it</h2>
      <p>
        You can stop at any time by deleting your account in Settings → Profile.
        That deletes your data at once and cannot be undone, so download it
        first. We can block or close an account that breaks these terms. If we
        shut Payably down, we will give you reasonable time to download your
        data where we can.
      </p>

      <h2>No guarantee, and our liability</h2>
      <p>
        We offer Payably free and as it is. We do not promise that it is always
        available, free of errors, or right for your purpose. As far as the law
        allows, we are not liable for indirect loss, lost income, or lost data.
      </p>
      <p>
        Nothing here limits liability that the law does not let us limit, or
        rights you have as a consumer.
      </p>

      <h2>Changes</h2>
      <p>
        We can change these terms. We then change the date at the top of this
        page. If you do not agree with a change, you can delete your account.
      </p>

      <h2>Law and contact</h2>
      <p>
        German law applies to these terms. If you are a consumer, you also keep
        the protection of the mandatory law of the country you live in. Write to{' '}
        <a href={`mailto:${operator.email}`}>{operator.email}</a> with
        questions.
      </p>
    </>
  )
}
