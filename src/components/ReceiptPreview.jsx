'use strict'
/**
 * ReceiptPreview — isolated thermal-style receipt component.
 * Uses only passed props; no store access. Renders entirely in the browser.
 */

// ─── Sample order data ────────────────────────────────────────────
const SAMPLE_ITEMS = [
  { name: 'Pizza Margarita', qty: 1, unit: 700 },
  { name: 'Burger Klasik',   qty: 2, unit: 800 },
  { name: 'Kafe Espresso',   qty: 3, unit: 150 },
  { name: 'Ujë Mineral',     qty: 2, unit: 100 },
]
const SAMPLE_CASH_GIVEN = 3500
const DISCOUNT_PCT = 10

// ─── Helpers ─────────────────────────────────────────────────────
function padRight(str, len) {
  return String(str).padEnd(len, ' ')
}
function padLeft(str, len) {
  return String(str).padStart(len, ' ')
}

// Dashed separator — char count derived from receipt width
function Separator({ char = '-', count = 36 }) {
  return (
    <p className="tracking-tight whitespace-pre leading-none text-gray-800 select-none">
      {char.repeat(count)}
    </p>
  )
}

// ─── Main component ───────────────────────────────────────────────
/**
 * @param {object}  props
 * @param {string}  props.businessName
 * @param {string}  props.businessPhone
 * @param {string}  props.businessAddress
 * @param {string}  props.taxId
 * @param {number|string} props.vatRate     percentage (0–100)
 * @param {string}  props.currency          symbol, e.g. "L"
 * @param {string}  props.receiptFooter
 * @param {string|null} props.logoUrl       data: URL
 * @param {number}  props.receiptWidth      width in px (default 300)
 * @param {number}  props.logoMaxHeight     logo max height in px (default 56)
 */
export default function ReceiptPreview({
  businessName    = '',
  businessPhone   = '',
  businessAddress = '',
  taxId           = '',
  vatRate         = 0,
  currency        = 'L',
  receiptFooter   = '',
  logoUrl         = null,
  receiptWidth    = 300,
  logoMaxHeight   = 56,
}) {
  // ── Derived layout ───────────────────────────────────────────
  // At 300 px ≈ 36 chars; scale linearly
  const W = Math.max(24, Math.round(receiptWidth / 8.33))

  // ── Computed values ──────────────────────────────────────────
  const now       = new Date()
  const dateStr   = now.toLocaleDateString('sq-AL', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const timeStr   = now.toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' })
  const invoiceNo = `INV-${now.toISOString().slice(0,10).replace(/-/g,'')}-0001`

  const subtotal    = SAMPLE_ITEMS.reduce((s, i) => s + i.qty * i.unit, 0)
  const discountAmt = Math.round(subtotal * DISCOUNT_PCT / 100)
  const afterDisc   = subtotal - discountAmt
  const vat         = vatRate > 0 ? Math.round(afterDisc * Number(vatRate) / 100) : 0
  const total       = afterDisc
  const change      = Math.max(0, SAMPLE_CASH_GIVEN - total)

  const fmt = (n) => `${Number(n).toLocaleString('sq-AL')} ${currency}`

  // ── Render ───────────────────────────────────────────────────
  return (
    <div
      className="font-mono text-[11.5px] leading-[1.55] text-black bg-white select-none"
      style={{ width: `${receiptWidth}px`, fontFamily: '"Courier New", Courier, monospace' }}
    >
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex flex-col items-center pt-4 pb-2 px-3 gap-0.5">

        {/* Logo */}
        {logoUrl && (
          <img
            src={logoUrl}
            alt="logo"
            className="object-contain mb-1.5"
            style={{
              maxHeight: `${logoMaxHeight}px`,
              maxWidth:  `${Math.round(logoMaxHeight * 2.2)}px`,
              display:   'block',
            }}
            onError={e => { e.currentTarget.style.display = 'none' }}
          />
        )}

        {/* Business name */}
        <p className="font-bold text-[14px] text-center leading-tight">
          {businessName || 'EMRI I BIZNESIT'}
        </p>

        {businessAddress && (
          <p className="text-[10px] text-center text-gray-700 leading-tight">{businessAddress}</p>
        )}
        {businessPhone && (
          <p className="text-[10px] text-gray-700">Tel: {businessPhone}</p>
        )}
        {taxId && (
          <p className="text-[10px] text-gray-700">NIPT: {taxId}</p>
        )}
      </div>

      <div className="px-3">
        <Separator char="=" count={W} />
      </div>

      {/* ── Receipt meta ─────────────────────────────────────── */}
      <div className="flex flex-col items-center py-1.5 px-3 gap-0.5">
        <p className="font-bold tracking-wide">FATURË / KUPON</p>
        <p className="text-[10px] text-gray-600">{dateStr} &nbsp; {timeStr}</p>
        <p className="text-[10px] text-gray-600">{invoiceNo}</p>
        <p className="text-[10px] text-gray-600">Kasierer: Admin</p>
      </div>

      <div className="px-3">
        <Separator char="-" count={W} />
      </div>

      {/* ── Column header ────────────────────────────────────── */}
      <div className="px-3 py-0.5 flex justify-between text-[10px] font-bold text-gray-500">
        <span>Produkt / Sasi</span>
        <span>Çmimi</span>
      </div>

      <div className="px-3">
        <Separator char="-" count={W} />
      </div>

      {/* ── Items ────────────────────────────────────────────── */}
      <div className="px-3 py-1 space-y-1">
        {SAMPLE_ITEMS.map((item) => {
          const lineTotal = item.qty * item.unit
          return (
            <div key={item.name}>
              {/* Product name */}
              <p className="leading-tight truncate">{item.name}</p>
              {/* Qty × unit = total */}
              <div className="flex justify-between text-gray-700">
                <span className="text-[10.5px]">
                  {item.qty} x {Number(item.unit).toLocaleString('sq-AL')} {currency}
                </span>
                <span className="font-semibold text-black">
                  {Number(lineTotal).toLocaleString('sq-AL')} {currency}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="px-3">
        <Separator char="-" count={W} />
      </div>

      {/* ── Subtotals ────────────────────────────────────────── */}
      <div className="px-3 py-1 space-y-0.5">
        <div className="flex justify-between">
          <span>Nëntotal:</span>
          <span>{fmt(subtotal)}</span>
        </div>
        <div className="flex justify-between text-gray-700">
          <span>Zbritje ({DISCOUNT_PCT}%):</span>
          <span>-{fmt(discountAmt)}</span>
        </div>
      </div>

      <div className="px-3">
        <Separator char="=" count={W} />
      </div>

      {/* ── Total ────────────────────────────────────────────── */}
      <div className="px-3 py-1">
        <div className="flex justify-between text-[13.5px] font-bold">
          <span>TOTAL:</span>
          <span>{fmt(total)}</span>
        </div>
      </div>

      {/* ── VAT ──────────────────────────────────────────────── */}
      {vatRate > 0 && (
        <>
          <div className="px-3">
            <Separator char="-" count={W} />
          </div>
          <div className="px-3 py-0.5 text-[10.5px]">
            <div className="flex justify-between text-gray-700">
              <span>TVSH ({vatRate}%) i përfshirë:</span>
              <span>{fmt(vat)}</span>
            </div>
          </div>
        </>
      )}

      <div className="px-3">
        <Separator char="-" count={W} />
      </div>

      {/* ── Payment ──────────────────────────────────────────── */}
      <div className="px-3 py-1 space-y-0.5">
        <div className="flex justify-between">
          <span>Mënyra:</span>
          <span>Cash</span>
        </div>
        <div className="flex justify-between">
          <span>Paguar:</span>
          <span>{fmt(SAMPLE_CASH_GIVEN)}</span>
        </div>
        <div className="flex justify-between font-semibold">
          <span>Kusur:</span>
          <span>{fmt(change)}</span>
        </div>
      </div>

      <div className="px-3">
        <Separator char="=" count={W} />
      </div>

      {/* ── Footer ───────────────────────────────────────────── */}
      {receiptFooter && (
        <div className="px-3 py-2 text-center text-[11px] text-gray-700 leading-snug">
          {receiptFooter}
        </div>
      )}

      {/* ── Bottom rule ──────────────────────────────────────── */}
      <div className="px-3">
        <Separator char="=" count={W} />
      </div>
      <p className="text-center text-[9px] text-gray-400 py-2 pb-3 tracking-wide">
        VizualX Manager
      </p>
    </div>
  )
}
