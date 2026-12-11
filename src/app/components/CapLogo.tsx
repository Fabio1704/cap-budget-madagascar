import './CapLogo.css'

type CapLogoProps = {
  className?: string
}

export function CapLogo({ className }: CapLogoProps) {
  return (
    <span className={className} role="img" aria-label="Cap">
      <img src="/cap-logo.webp" width={384} height={207} alt="" aria-hidden="true" className="cap-logo-original" />
      <span aria-hidden="true" className="cap-logo-monochrome" />
    </span>
  )
}
