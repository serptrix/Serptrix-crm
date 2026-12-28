import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { format } from "date-fns";

const NAVY = "#09105F";
const YELLOW = "#FBBC03";
const INK = "#101742";
const MUTED = "#5B6189";
const LINE = "#E3E6F0";
const BG = "#F4F6FB";

const s = StyleSheet.create({
  page: { paddingTop: 0, paddingBottom: 56, paddingHorizontal: 0, fontFamily: "Helvetica", fontSize: 9.5, color: INK },
  band: { backgroundColor: NAVY, paddingHorizontal: 40, paddingTop: 30, paddingBottom: 24, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  brand: { color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 20, letterSpacing: 1.5 },
  tagline: { color: "#B9BEE6", fontSize: 8.5, marginTop: 4 },
  docType: { color: YELLOW, fontFamily: "Helvetica-Bold", fontSize: 18, textAlign: "right", letterSpacing: 1 },
  docNo: { color: "#FFFFFF", fontSize: 10, textAlign: "right", marginTop: 4 },
  accent: { height: 4, backgroundColor: YELLOW },
  body: { paddingHorizontal: 40, paddingTop: 22 },
  row: { flexDirection: "row" },
  label: { fontSize: 7.5, color: MUTED, letterSpacing: 0.8, marginBottom: 3, fontFamily: "Helvetica-Bold" },
  strong: { fontFamily: "Helvetica-Bold", color: INK },
  muted: { color: MUTED },
  title: { fontFamily: "Helvetica-Bold", fontSize: 14, color: NAVY, marginTop: 18, marginBottom: 12 },
  th: { backgroundColor: NAVY, color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 8, paddingVertical: 6, paddingHorizontal: 8, letterSpacing: 0.5 },
  td: { paddingVertical: 7, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: LINE },
  totals: { marginTop: 12, marginLeft: "auto", width: 230 },
  tRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  grand: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, paddingHorizontal: 10, backgroundColor: YELLOW, marginTop: 4 },
  grandText: { fontFamily: "Helvetica-Bold", fontSize: 12, color: NAVY },
  box: { backgroundColor: BG, padding: 12, marginTop: 18, borderLeftWidth: 3, borderLeftColor: NAVY },
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: MUTED, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 8 },
  pill: { alignSelf: "flex-end", marginTop: 8, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, fontSize: 8, fontFamily: "Helvetica-Bold" },
});

export type PdfDoc = {
  kind: "PROPOSAL" | "INVOICE";
  number: string;
  title?: string | null;
  status: string;
  currency: string;
  issueDate: Date;
  secondDate?: { label: string; value: Date | null };
  company: { name: string; tagline: string; email?: string | null; phone?: string | null; website?: string | null; address?: string | null; taxNumber?: string | null; bankDetails?: string | null; paymentTerms?: string | null };
  client: { name?: string | null; contact?: string | null; email?: string | null; phone?: string | null; address?: string | null };
  items: { description: string; quantity: number; unitPrice: number; amount: number }[];
  subtotal: number;
  discountLabel: string;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountPaid?: number;
  payments?: { paidAt: Date; method: string; amount: number; reference?: string | null }[];
  notes?: string | null;
  terms?: string | null;
};

function fmt(n: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: currency === "PKR" ? 0 : 2 }).format(n);
}

function Pdf({ d }: { d: PdfDoc }) {
  const m = (n: number) => fmt(n, d.currency);
  const balance = d.kind === "INVOICE" ? d.total - (d.amountPaid ?? 0) : null;
  const statusColors: Record<string, [string, string]> = {
    PAID: ["#DCFAE6", "#067647"], ACCEPTED: ["#DCFAE6", "#067647"], OVERDUE: ["#FEE4E2", "#B42318"], REJECTED: ["#FEE4E2", "#B42318"],
    PARTIAL: ["#FEF2CD", "#7A5A00"], SENT: ["#E0EAFF", "#1849A9"], DRAFT: ["#EEF0F6", "#40466F"], CANCELLED: ["#EEF0F6", "#40466F"],
  };
  const [pillBg, pillFg] = statusColors[d.status] ?? statusColors.DRAFT;
  return (
    <Document title={`${d.kind === "PROPOSAL" ? "Proposal" : "Invoice"} ${d.number}`} author={d.company.name}>
      <Page size="A4" style={s.page}>
        <View style={s.band}>
          <View>
            <Text style={s.brand}>{d.company.name.toUpperCase()}</Text>
            <Text style={s.tagline}>{d.company.tagline}</Text>
          </View>
          <View>
            <Text style={s.docType}>{d.kind === "PROPOSAL" ? "PROPOSAL" : "INVOICE"}</Text>
            <Text style={s.docNo}>{d.number}</Text>
          </View>
        </View>
        <View style={s.accent} />

        <View style={s.body}>
          <View style={s.row}>
            <View style={{ flex: 1, paddingRight: 16 }}>
              <Text style={s.label}>FROM</Text>
              <Text style={s.strong}>{d.company.name}</Text>
              {d.company.address ? <Text style={s.muted}>{d.company.address}</Text> : null}
              {d.company.email ? <Text style={s.muted}>{d.company.email}</Text> : null}
              {d.company.phone ? <Text style={s.muted}>{d.company.phone}</Text> : null}
              {d.company.website ? <Text style={s.muted}>{d.company.website}</Text> : null}
              {d.company.taxNumber ? <Text style={s.muted}>Tax no. {d.company.taxNumber}</Text> : null}
            </View>
            <View style={{ flex: 1, paddingRight: 16 }}>
              <Text style={s.label}>{d.kind === "PROPOSAL" ? "PREPARED FOR" : "BILL TO"}</Text>
              <Text style={s.strong}>{d.client.name ?? "—"}</Text>
              {d.client.contact ? <Text style={s.muted}>Attn: {d.client.contact}</Text> : null}
              {d.client.address ? <Text style={s.muted}>{d.client.address}</Text> : null}
              {d.client.email ? <Text style={s.muted}>{d.client.email}</Text> : null}
              {d.client.phone ? <Text style={s.muted}>{d.client.phone}</Text> : null}
            </View>
            <View style={{ width: 150 }}>
              <Text style={[s.label, { textAlign: "right" }]}>ISSUE DATE</Text>
              <Text style={{ textAlign: "right" }}>{format(d.issueDate, "d MMM yyyy")}</Text>
              {d.secondDate?.value ? (
                <>
                  <Text style={[s.label, { textAlign: "right", marginTop: 8 }]}>{d.secondDate.label.toUpperCase()}</Text>
                  <Text style={{ textAlign: "right" }}>{format(d.secondDate.value, "d MMM yyyy")}</Text>
                </>
              ) : null}
              <Text style={[s.pill, { backgroundColor: pillBg, color: pillFg }]}>{d.status}</Text>
            </View>
          </View>

          {d.title ? <Text style={s.title}>{d.title}</Text> : <View style={{ height: 18 }} />}

          <View style={s.row}>
            <Text style={[s.th, { flex: 1 }]}>DESCRIPTION</Text>
            <Text style={[s.th, { width: 50, textAlign: "right" }]}>QTY</Text>
            <Text style={[s.th, { width: 90, textAlign: "right" }]}>UNIT PRICE</Text>
            <Text style={[s.th, { width: 95, textAlign: "right" }]}>AMOUNT</Text>
          </View>
          {d.items.map((i, idx) => (
            <View key={idx} style={[s.row, { backgroundColor: idx % 2 ? BG : "#FFFFFF" }]} wrap={false}>
              <Text style={[s.td, { flex: 1 }]}>{i.description}</Text>
              <Text style={[s.td, { width: 50, textAlign: "right" }]}>{i.quantity}</Text>
              <Text style={[s.td, { width: 90, textAlign: "right" }]}>{m(i.unitPrice)}</Text>
              <Text style={[s.td, { width: 95, textAlign: "right", fontFamily: "Helvetica-Bold" }]}>{m(i.amount)}</Text>
            </View>
          ))}

          <View style={s.totals} wrap={false}>
            <View style={s.tRow}><Text style={s.muted}>Subtotal</Text><Text>{m(d.subtotal)}</Text></View>
            {d.discountAmount > 0 ? <View style={s.tRow}><Text style={s.muted}>Discount ({d.discountLabel})</Text><Text>-{m(d.discountAmount)}</Text></View> : null}
            {d.taxRate > 0 ? <View style={s.tRow}><Text style={s.muted}>Tax ({d.taxRate}%)</Text><Text>{m(d.taxAmount)}</Text></View> : null}
            <View style={s.grand}><Text style={s.grandText}>Total</Text><Text style={s.grandText}>{m(d.total)}</Text></View>
            {balance !== null && (d.amountPaid ?? 0) > 0 ? (
              <>
                <View style={[s.tRow, { marginTop: 4 }]}><Text style={s.muted}>Paid</Text><Text>-{m(d.amountPaid ?? 0)}</Text></View>
                <View style={[s.tRow, { borderTopWidth: 1, borderTopColor: NAVY }]}><Text style={s.strong}>Balance due</Text><Text style={s.strong}>{m(Math.max(0, balance))}</Text></View>
              </>
            ) : null}
          </View>

          {d.payments && d.payments.length > 0 ? (
            <View style={{ marginTop: 18 }} wrap={false}>
              <Text style={s.label}>PAYMENTS RECEIVED</Text>
              {d.payments.map((p, i) => (
                <View key={i} style={[s.row, { justifyContent: "space-between", paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: LINE }]}>
                  <Text>{format(p.paidAt, "d MMM yyyy")} · {p.method}{p.reference ? ` · ${p.reference}` : ""}</Text>
                  <Text style={s.strong}>{m(p.amount)}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {d.notes ? (
            <View style={s.box} wrap={false}>
              <Text style={s.label}>NOTES</Text>
              <Text>{d.notes}</Text>
            </View>
          ) : null}
          {d.terms ? (
            <View style={s.box}>
              <Text style={s.label}>{d.kind === "PROPOSAL" ? "TERMS & CONDITIONS" : "PAYMENT TERMS"}</Text>
              <Text>{d.terms}</Text>
            </View>
          ) : null}
          {d.kind === "INVOICE" && d.company.bankDetails ? (
            <View style={s.box} wrap={false}>
              <Text style={s.label}>BANK DETAILS</Text>
              <Text>{d.company.bankDetails}</Text>
            </View>
          ) : null}
        </View>

        <View style={s.footer} fixed>
          <Text>{d.company.name} · {[d.company.website, d.company.email].filter(Boolean).join(" · ")}</Text>
          <Text render={({ pageNumber, totalPages }) => `${d.number} · Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function renderDocPdf(d: PdfDoc) {
  return renderToBuffer(<Pdf d={d} />);
}

export function pdfResponse(buf: Buffer, filename: string, inline: boolean) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
