import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentPropsWithoutRef } from 'react'

import { Input } from './ui'

export function PasswordInput(props: ComponentPropsWithoutRef<'input'>) {
  const [visible, setVisible] = useState(false)
  const label = visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'

  return (
    <span className="password-input-wrap">
      <Input {...props} type={visible ? 'text' : 'password'} className={`password-input ${props.className ?? ''}`} />
      <button
        type="button"
        className="password-input-toggle"
        aria-label={label}
        aria-pressed={visible}
        title={label}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </button>
    </span>
  )
}
