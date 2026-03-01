'use strict'

/**
 * VizualX Manager — PDF Generator
 * Uses pdf-lib + @pdf-lib/fontkit for fully offline, Unicode-safe A4 PDF generation.
 * Albanian characters (ë, ç, Ë, Ç) are supported via embedded Windows system fonts.
 */

const { PDFDocument, rgb, StandardFonts } = require('pdf-lib')
const fontkit = require('@pdf-lib/fontkit')
const fs      = require('fs')
const path    = require('path')

// ─── A4 geometry (all values in PDF points; 1 mm = 2.8346 pt) ────────────────
const A4_W = 595.28
const A4_H = 841.89
const MM   = 2.8346
const M_L  = 20 * MM          // left margin   ≈ 56.7 pt
const M_R  = 20 * MM          // right margin  ≈ 56.7 pt
const M_T  = 25 * MM          // top margin    ≈ 70.9 pt
const M_B  = 30 * MM          // bottom margin ≈ 85.0 pt
const CW   = A4_W - M_L - M_R // usable content width ≈ 481.9 pt

// ─── Font candidates (Windows system fonts, all support Albanian) ─────────────
const FONT_PATHS = {
  regular: [
    'C:\\Windows\\Fonts\\calibri.ttf',
    'C:\\Windows\\Fonts\\arial.ttf',
    'C:\\Windows\\Fonts\\verdana.ttf',
    'C:\\Windows\\Fonts\\times.ttf',
  ],
  bold: [
    'C:\\Windows\\Fonts\\calibrib.ttf',
    'C:\\Windows\\Fonts\\arialbd.ttf',
    'C:\\Windows\\Fonts\\verdanab.ttf',
    'C:\\Windows\\Fonts\\timesbd.ttf',
  ],
}

function readFirstFont(paths) {
  for (const p of paths) {
    try { fs.accessSync(p); return fs.readFileSync(p) } catch { /* try next */ }
  }
  return null
}

// ─── Word-wrap helper ─────────────────────────────────────────────────────────
function wrapText(text, font, size, maxWidth) {
  if (!text) return ['']
  try {
    if (font.widthOfTextAtSize(text, size) <= maxWidth) return [text]
  } catch { return [text] }

  const words  = text.split(' ')
  const lines  = []
  let   cur    = ''

  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word
    let fits = true
    try { fits = font.widthOfTextAtSize(candidate, size) <= maxWidth } catch { /* assume fits */ }

    if (!fits && cur) {
      lines.push(cur)
      cur = word
    } else {
      cur = candidate
    }
  }
  if (cur) lines.push(cur)
  return lines.length ? lines : ['']
}

// ─── Main export ──────────────────────────────────────────────────────────────
/**
 * Generate a professional A4 PDF document.
 *
 * @param {object} opts
 * @param {string}      opts.filledContent  Template text, all {{placeholders}} already replaced
 * @param {object}      opts.settings       Key-value settings from the DB
 * @param {string|null} opts.logoPath       Absolute path to the logo file (PNG / JPG only)
 * @param {string}      opts.outputPath     Full path where the PDF will be saved
 */
async function generateStaffDocument({ filledContent, settings, logoPath, outputPath }) {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.registerFontkit(fontkit)

  // ── Fonts ─────────────────────────────────────────────────────────────────
  const regBytes  = readFirstFont(FONT_PATHS.regular)
  const boldBytes = readFirstFont(FONT_PATHS.bold)

  const fReg  = regBytes
    ? await pdfDoc.embedFont(regBytes,  { subset: true })
    : await pdfDoc.embedFont(StandardFonts.Helvetica)

  const fBold = boldBytes
    ? await pdfDoc.embedFont(boldBytes, { subset: true })
    : fReg

  // ── Logo (PNG / JPG only; SVG not supported by pdf-lib) ───────────────────
  let logoImg = null
  if (logoPath) {
    try {
      fs.accessSync(logoPath)
      const bytes = fs.readFileSync(logoPath)
      const ext   = path.extname(logoPath).slice(1).toLowerCase()
      if (ext === 'png')                       logoImg = await pdfDoc.embedPng(bytes)
      else if (ext === 'jpg' || ext === 'jpeg') logoImg = await pdfDoc.embedJpg(bytes)
      // SVG silently skipped — header will render text only
    } catch { /* logo file unavailable — continue without it */ }
  }

  // ── Colors ────────────────────────────────────────────────────────────────
  const cBrand = rgb(0.10, 0.21, 0.36)   // deep navy  — headings, rule
  const cBody  = rgb(0.09, 0.09, 0.09)   // near-black — body text
  const cMeta  = rgb(0.40, 0.40, 0.40)   // dark gray  — business meta
  const cRule  = rgb(0.82, 0.82, 0.82)   // light gray — footer rule
  const cFoot  = rgb(0.55, 0.55, 0.55)   // medium gray— footer text

  // ── Business info ─────────────────────────────────────────────────────────
  const bizName   = settings.business_name    || ''
  const metaParts = [
    settings.business_address || '',
    settings.business_phone   || '',
    settings.tax_id ? `NIPT: ${settings.tax_id}` : '',
  ].filter(Boolean).join('   ·   ')

  // ── Pagination state ──────────────────────────────────────────────────────
  let pageNum = 0
  let page    = null
  let curY    = 0

  function newPage() {
    pageNum++
    page = pdfDoc.addPage([A4_W, A4_H])
    curY = A4_H - M_T
  }

  function drawFooter() {
    if (!page) return

    // Thin separator line
    page.drawLine({
      start: { x: M_L, y: M_B - 2 },
      end:   { x: A4_W - M_R, y: M_B - 2 },
      thickness: 0.5,
      color: cRule,
    })

    // Left: business name
    if (bizName) {
      page.drawText(bizName, {
        x: M_L, y: M_B - 11,
        font: fReg, size: 7.5, color: cFoot,
      })
    }

    // Right: page number
    const label = `Fq. ${pageNum}`
    let labelW  = 28
    try { labelW = fReg.widthOfTextAtSize(label, 7.5) } catch { /* use estimate */ }
    page.drawText(label, {
      x: A4_W - M_R - labelW, y: M_B - 11,
      font: fReg, size: 7.5, color: cFoot,
    })
  }

  function ensureSpace(needed) {
    if (!page || curY - needed < M_B) {
      drawFooter()
      newPage()
    }
  }

  // ── First page + header ───────────────────────────────────────────────────
  newPage()

  const MAX_LOGO_W = 90
  const MAX_LOGO_H = 50
  let   textStartX = M_L

  // Draw logo
  if (logoImg) {
    const dims = logoImg.scaleToFit(MAX_LOGO_W, MAX_LOGO_H)
    page.drawImage(logoImg, {
      x: M_L, y: curY - dims.height,
      width: dims.width, height: dims.height,
    })
    textStartX = M_L + dims.width + 14
  }

  // Business name (bold, 14 pt)
  if (bizName) {
    page.drawText(bizName, {
      x: textStartX, y: curY - 16,
      font: fBold, size: 14, color: cBrand,
    })
  }

  // Meta line (address · phone · NIPT)
  if (metaParts) {
    page.drawText(metaParts, {
      x: textStartX, y: curY - 30,
      font: fReg, size: 8.5, color: cMeta,
    })
  }

  // Blue horizontal rule below header
  const logoH    = logoImg ? logoImg.scaleToFit(MAX_LOGO_W, MAX_LOGO_H).height : 0
  const textH    = metaParts ? 36 : 22
  const headerH  = Math.max(logoH, textH)
  const ruleY    = curY - headerH - 10

  page.drawLine({
    start: { x: M_L, y: ruleY }, end: { x: A4_W - M_R, y: ruleY },
    thickness: 2.5, color: cBrand,
  })

  curY = ruleY - 16

  // ── Body text ─────────────────────────────────────────────────────────────
  const FS = 9.5   // body font size (pt)
  const LH = 14    // line height (pt)

  for (const rawLine of filledContent.split('\n')) {
    const segments = wrapText(rawLine, fReg, FS, CW)
    for (const seg of segments) {
      ensureSpace(LH)
      if (seg) {
        page.drawText(seg, { x: M_L, y: curY, font: fReg, size: FS, color: cBody })
      }
      curY -= LH
    }
  }

  // Footer on the last page
  drawFooter()

  // ── PDF metadata ──────────────────────────────────────────────────────────
  pdfDoc.setTitle(bizName || 'Dokument')
  pdfDoc.setAuthor(bizName || 'VizualX Manager')
  pdfDoc.setCreator('VizualX Manager')
  pdfDoc.setCreationDate(new Date())

  // ── Write output ──────────────────────────────────────────────────────────
  const pdfBytes = await pdfDoc.save()
  fs.writeFileSync(outputPath, pdfBytes)
}

module.exports = { generateStaffDocument }
