import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { useRef, type ReactNode } from 'react'

// A button or an arrow that follows the pointer a little, then springs back.
// The movement stays small so text stays easy to read and click.
export function Magnetic({ children, strength = 7, className }: { children: ReactNode; strength?: number; className?: string }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const springX = useSpring(x, { stiffness: 240, damping: 20, mass: 0.4 })
  const springY = useSpring(y, { stiffness: 240, damping: 20, mass: 0.4 })

  return (
    <motion.span
      ref={ref}
      className={className ?? 'ed-magnetic'}
      style={reduce ? undefined : { x: springX, y: springY }}
      onPointerMove={(event) => {
        if (reduce || !ref.current) return
        const box = ref.current.getBoundingClientRect()
        x.set(((event.clientX - box.left) / box.width - 0.5) * strength * 2)
        y.set(((event.clientY - box.top) / box.height - 0.5) * strength * 2)
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      {children}
    </motion.span>
  )
}
