import type { PartyDetails } from '@/db/schema'
import {
  defaultAppearance,
  type Appearance,
  type Palette,
} from '@/lib/appearance'
import { formatDate } from '@/lib/dates'
import type { getInvoice } from '@/lib/invoices/queries'
import { partyLines } from '@/lib/invoices/party'
import { loadLogo } from '@/lib/logo'
import {
  formatMoney,
  formatQuantity,
  formatRate,
  invoiceTotals,
  lineAmounts,
} from '@/lib/money'
import {
  Document,
  Font,
  Image,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer'
import path from 'node:path'

type InvoicePdfProps = {
  invoice: NonNullable<Awaited<ReturnType<typeof getInvoice>>>
  // The business's public style; Clean unless it matches the owner's.
  appearance?: Appearance
  // The business name is printed without one.
  logo?: Awaited<ReturnType<typeof loadLogo>>
}

// Always embedded. A PDF's built-in Helvetica has no ₹ or Polish letters, and
// each viewer replaces it with a font of its own. Arimo has its widths.
// next.config.ts ships the folder with the routes that render PDFs.
const fonts = path.join(process.cwd(), 'src/components/invoices/fonts')
Font.register({
  family: 'Arimo',
  fonts: [
    { src: path.join(fonts, 'Arimo-Regular.ttf') },
    { src: path.join(fonts, 'Arimo-Bold.ttf'), fontWeight: 'bold' },
  ],
})
Font.register({
  family: 'Plus Jakarta Sans',
  src: path.join(fonts, 'PlusJakartaSans-Bold.ttf'),
})
Font.register({
  family: 'Geist Mono',
  fonts: [
    { src: path.join(fonts, 'GeistMono-Regular.ttf') },
    { src: path.join(fonts, 'GeistMono-Bold.ttf'), fontWeight: 'bold' },
  ],
})

// Ledger's teal and warm greys; PDFs can't read the CSS theme.
const colors = { accent: '#0b6b6b', muted: '#66635b', border: '#e2dfd6' }

// The Clean and Split palettes' action colors (as in globals.css, light).
const cleanAccent: Record<Palette, string> = {
  teal: '#0b6b6b',
  petrol: '#0f5c6e',
  ink: '#1f3f7a',
}

const styles = StyleSheet.create({
  page: {
    padding: 48,
    fontFamily: 'Arimo',
    fontSize: 10,
    lineHeight: 1.4,
    color: '#171717',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 32,
  },
  logo: { maxWidth: 120, maxHeight: 48, objectFit: 'contain' },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.accent,
    // Its own: the page's is passed down in points, for the page's font size.
    lineHeight: 1.2,
  },
  number: { fontSize: 12, marginTop: 4, alignSelf: 'flex-end' },
  parties: { flexDirection: 'row', gap: 24, marginBottom: 32 },
  column: { flex: 1 },
  label: { color: colors.muted, marginBottom: 2 },
  bold: { fontWeight: 'bold' },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between' },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 6,
  },
  headRow: { borderBottomColor: '#171717', color: colors.muted },
  description: { flex: 1, paddingRight: 8 },
  cell: { width: 64, textAlign: 'right' },
  wideCell: { width: 84, textAlign: 'right' },
  totals: { marginLeft: 'auto', width: 220, marginTop: 16 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  grandTotal: {
    borderTopWidth: 1,
    borderTopColor: '#171717',
    marginTop: 6,
    paddingTop: 6,
    fontSize: 12,
    fontWeight: 'bold',
  },
  notes: { flexDirection: 'row', gap: 24, marginTop: 32 },
})

// The Brutal style on paper: black ink and borders, Carbon's colors
// (as in globals.css), Plus Jakarta Sans headings and Geist Mono figures.
// No shadows. Added on top of the styles above.
const ink = '#0a0a0a'
// Brutal's one palette, Carbon (as in globals.css).
const carbon = { action: '#ffd400', highlight: '#c9beff', tint: '#e6e0d0' }

function brutalStyles() {
  const { action, highlight, tint } = carbon
  return StyleSheet.create({
    page: { color: ink },
    title: {
      fontFamily: 'Plus Jakarta Sans',
      color: ink,
      backgroundColor: action,
      borderWidth: 2,
      borderColor: ink,
      lineHeight: 1,
      paddingHorizontal: 8,
      paddingTop: 6,
      paddingBottom: 4,
    },
    number: {
      fontFamily: 'Geist Mono',
      marginTop: 8,
    },
    // Loud tilts the title on paper too; the dots stay on screens.
    loudTitle: { transform: 'rotate(-3deg)' },
    heading: { fontFamily: 'Plus Jakarta Sans' },
    figures: { fontFamily: 'Geist Mono', fontSize: 9 },
    row: { borderBottomColor: ink, paddingHorizontal: 4 },
    headRow: {
      fontFamily: 'Plus Jakarta Sans',
      color: ink,
      backgroundColor: tint,
      borderTopWidth: 2,
      borderBottomWidth: 2,
    },
    grandTotal: {
      backgroundColor: highlight,
      borderWidth: 2,
      borderColor: ink,
      paddingHorizontal: 6,
      paddingBottom: 6,
    },
    grandTotalAmount: { fontFamily: 'Geist Mono', fontWeight: 'bold' },
  })
}

const brutal = brutalStyles()

type BrutalStyles = ReturnType<typeof brutalStyles>

// A sent invoice as a printable A4 document, from the details captured
// when it was sent.
export function InvoicePdf({
  invoice,
  appearance = defaultAppearance,
  logo,
}: InvoicePdfProps) {
  const money = (minor: number) => formatMoney(minor, invoice.currency)
  const percent = (rate: number) => (rate ? `${formatRate(rate)}%` : '—')
  const totals = invoiceTotals(invoice.lines)
  const business = invoice.businessDetails
  const dates: [string, string][] = [
    ['Issued', formatDate(invoice.issueDate)],
    ['Due', formatDate(invoice.dueDate)],
  ]
  if (invoice.paidOn) dates.push(['Paid', formatDate(invoice.paidOn)])
  const b = appearance.style === 'brutal' ? brutal : undefined
  const loud = appearance.strength === 'loud'
  const cell = [styles.cell, b?.figures]
  const wideCell = [styles.wideCell, b?.figures]

  return (
    <Document
      title={`Invoice ${invoice.number}`}
      author={business?.name}
      creator="Payably"
      producer="Payably"
    >
      <Page size="A4" style={[styles.page, b?.page]}>
        <View style={styles.header}>
          {logo ? (
            // eslint-disable-next-line jsx-a11y/alt-text -- PDF images have no alt text
            <Image src={logo} style={styles.logo} />
          ) : (
            <Text style={[styles.bold, b?.heading]}>{business?.name}</Text>
          )}
          <View>
            <Text
              style={[
                styles.title,
                b ? b.title : { color: cleanAccent[appearance.palette] },
                loud ? b?.loudTitle : undefined,
              ]}
            >
              {invoice.status === 'void' ? 'VOID INVOICE' : 'INVOICE'}
            </Text>
            <Text style={[styles.number, b?.number]}>{invoice.number}</Text>
          </View>
        </View>

        <View style={styles.parties}>
          {business && <Party heading="From" details={business} b={b} />}
          {invoice.clientDetails && (
            <Party heading="Bill to" details={invoice.clientDetails} b={b} />
          )}
          <View style={styles.column}>
            {dates.map(([label, value]) => (
              <View key={label} style={styles.dateRow}>
                <Text style={{ color: colors.muted }}>{label}</Text>
                <Text style={b?.figures}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.row, styles.headRow, b?.row, b?.headRow]} fixed>
          <Text style={styles.description}>Description</Text>
          <Text style={styles.cell}>Quantity</Text>
          <Text style={styles.wideCell}>Unit price</Text>
          <Text style={styles.cell}>Tax</Text>
          <Text style={styles.cell}>Discount</Text>
          <Text style={styles.wideCell}>Amount</Text>
        </View>
        {invoice.lines.map((line) => (
          <View key={line.id} style={[styles.row, b?.row]} wrap={false}>
            <Text style={styles.description}>{line.description}</Text>
            <Text style={cell}>{formatQuantity(line.quantity)}</Text>
            <Text style={wideCell}>{money(line.unitPrice)}</Text>
            <Text style={cell}>{percent(line.taxRate)}</Text>
            <Text style={cell}>{percent(line.discountRate)}</Text>
            <Text style={wideCell}>{money(lineAmounts(line).net)}</Text>
          </View>
        ))}

        {totals && (
          <View style={styles.totals} wrap={false}>
            <TotalRow label="Subtotal" value={money(totals.subtotal)} b={b} />
            {totals.discount > 0 && (
              <TotalRow
                label="Discount"
                value={money(-totals.discount)}
                b={b}
              />
            )}
            {totals.taxes
              .filter((group) => group.rate)
              .map((group) => (
                <TotalRow
                  key={group.rate}
                  label={`Tax ${formatRate(group.rate)}%`}
                  value={money(group.tax)}
                  b={b}
                />
              ))}
            <View style={[styles.totalRow, styles.grandTotal, b?.grandTotal]}>
              <Text style={b?.heading}>Total</Text>
              <Text style={b?.grandTotalAmount}>{money(totals.total)}</Text>
            </View>
            {invoice.amountPaid > 0 && (
              <>
                <TotalRow
                  label="Paid"
                  value={money(-invoice.amountPaid)}
                  b={b}
                />
                <View style={styles.totalRow}>
                  <Text style={[styles.bold, b?.heading]}>Balance due</Text>
                  <Text style={[styles.bold, b?.figures]}>
                    {money(Math.max(totals.total - invoice.amountPaid, 0))}
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        {(invoice.notes || invoice.terms) && (
          <View style={styles.notes} wrap={false}>
            {invoice.notes && (
              <Note heading="Notes" text={invoice.notes} b={b} />
            )}
            {invoice.terms && (
              <Note heading="Terms" text={invoice.terms} b={b} />
            )}
          </View>
        )}
      </Page>
    </Document>
  )
}

export async function renderInvoicePdf(
  invoice: InvoicePdfProps['invoice'],
  appearance?: Appearance,
) {
  const logoUrl = invoice.businessDetails?.logoUrl
  const logo = logoUrl ? await loadLogo(logoUrl) : undefined
  // Called directly: renderToBuffer wants the <Document> element itself.
  return renderToBuffer(InvoicePdf({ invoice, appearance, logo }))
}

// The invoice's PDF as a download named after its number. Only sent
// invoices have a number and the captured details the PDF prints.
export async function invoicePdfResponse(
  invoice: InvoicePdfProps['invoice'],
  appearance?: Appearance,
) {
  const pdf = await renderInvoicePdf(invoice, appearance)
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${invoice.number}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  })
}

function Party({
  heading,
  details,
  b,
}: {
  heading: string
  details: PartyDetails
  b?: BrutalStyles
}) {
  return (
    <View style={styles.column}>
      <Text style={[styles.label, b?.heading]}>{heading}</Text>
      <Text style={styles.bold}>{details.name}</Text>
      {partyLines(details).map((line) => (
        <Text key={line}>{line}</Text>
      ))}
    </View>
  )
}

function TotalRow({
  label,
  value,
  b,
}: {
  label: string
  value: string
  b?: BrutalStyles
}) {
  return (
    <View style={styles.totalRow}>
      <Text style={{ color: colors.muted }}>{label}</Text>
      <Text style={b?.figures}>{value}</Text>
    </View>
  )
}

function Note({
  heading,
  text,
  b,
}: {
  heading: string
  text: string
  b?: BrutalStyles
}) {
  return (
    <View style={styles.column}>
      <Text style={[styles.label, b?.heading]}>{heading}</Text>
      <Text>{text}</Text>
    </View>
  )
}
