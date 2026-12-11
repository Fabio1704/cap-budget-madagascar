import './CapLogo.css'

type CapLogoProps = {
  className?: string
}

export function CapLogo({ className }: CapLogoProps) {
  return <img src="/cap-logo.webp" alt="Cap" width={384} height={207} className={className} />
}
