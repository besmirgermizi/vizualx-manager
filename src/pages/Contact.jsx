import { Globe, Mail, Phone, MessageCircle, ExternalLink } from 'lucide-react'

// ─── VizualX logo (inline SVG) ────────────────────────────────────
function VizualXLogo({ className = '' }) {
  return (
    <svg
      viewBox="0 0 420 90"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="VizualX"
    >
      <text
        x="20" y="62"
        fontFamily="Montserrat, Arial, Helvetica, sans-serif"
        fontSize="48"
        fontWeight="800"
        letterSpacing="-1"
        fill="#ffffff"
      >
        VIZUAL
      </text>
      <g transform="translate(240,18)">
        <text
          x="0" y="44"
          fontFamily="Montserrat, Arial, Helvetica, sans-serif"
          fontSize="48"
          fontWeight="800"
          fill="#C5A059"
        >
          X
        </text>
        <rect
          x="-8" y="20"
          width="70"
          height="4"
          fill="currentColor"
          transform="rotate(-45 27 22)"
          className="text-background"
        />
      </g>
    </svg>
  )
}

// ─── Contact link row ─────────────────────────────────────────────
function ContactRow({ icon: Icon, label, value, href, color }) {
  const content = (
    <div className={`
      flex items-center gap-4 px-5 py-4 rounded-xl
      border border-border/40 bg-card
      transition-all hover:border-border/80 hover:bg-card/80
      ${href ? 'cursor-pointer group' : ''}
    `}>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">
          {label}
        </p>
        <p className="text-sm font-semibold text-foreground truncate">
          {value}
        </p>
      </div>
      {href && (
        <ExternalLink
          size={14}
          className="text-muted-foreground/30 group-hover:text-muted-foreground transition-colors flex-shrink-0"
        />
      )}
    </div>
  )

  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="block no-underline">
        {content}
      </a>
    )
  }
  return content
}

// ─── Page ─────────────────────────────────────────────────────────
export default function Contact() {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 py-10 overflow-y-auto">
      <div className="w-full max-w-md space-y-8">

        {/* Logo card */}
        <div className="rounded-2xl border border-border/40 bg-[#101010] overflow-hidden flex items-center justify-center py-6 px-8">
          <VizualXLogo className="w-full max-w-[280px] h-auto" />
        </div>

        {/* Tagline */}
        <div className="text-center">
          <h1 className="text-lg font-bold text-foreground mb-1">Suport & Kontakt</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Jemi këtu për t'ju ndihmuar. Na kontaktoni nëpërmjet kanaleve më poshtë.
          </p>
        </div>

        {/* Contact rows */}
        <div className="space-y-2.5">
          <ContactRow
            icon={Globe}
            label="Website"
            value="vizualx.online"
            href="https://vizualx.online"
            color="bg-blue-500/15 text-blue-400"
          />
          <ContactRow
            icon={Mail}
            label="Email Suport"
            value="suport@vizualx.online"
            href="mailto:suport@vizualx.online"
            color="bg-purple-500/15 text-purple-400"
          />
          <ContactRow
            icon={Phone}
            label="Telefon"
            value="+355 69 69 69 348"
            href="tel:+355696969348"
            color="bg-green-500/15 text-green-400"
          />
          <ContactRow
            icon={MessageCircle}
            label="Mesazh i drejtpërdrejtë"
            value="WhatsApp / Viber"
            href="https://wa.me/355696969348"
            color="bg-emerald-500/15 text-emerald-400"
          />
        </div>

        {/* Footer note */}
        <div className="text-center pt-2 border-t border-border/30">
          <p className="text-[11px] text-muted-foreground/50 leading-relaxed">
            VizualX Manager &mdash; Softuer për menaxhim biznesi
            <br />
            Të gjitha të drejtat të rezervuara &copy; VizualX
          </p>
        </div>

      </div>
    </div>
  )
}
