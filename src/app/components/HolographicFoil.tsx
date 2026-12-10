import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * Holographic foil background (open-design-homepage + webgl-holographic-foil
 * skills): a real WebGL surface whose thin-film colours shift with the
 * cursor angle and the scroll speed. It is decoration only:
 * - loaded lazily, so it never blocks the first paint
 * - paused when off-screen or the tab is hidden
 * - static when the user prefers reduced motion
 * - fully disposed on unmount
 */
export default function HolographicFoil() {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    renderer.domElement.setAttribute('aria-hidden', 'true')
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const uniforms = {
      uTime: { value: 0 },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uBreath: { value: 1 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    }

    const material = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uBreath;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 p = position;
          float w = sin(p.x * 5.0 + uTime * 0.55) * cos(p.y * 4.0 - uTime * 0.4);
          p.z += w * 0.09 * uBreath;
          vWave = w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec2 uTilt;
        uniform vec2 uResolution;
        varying vec2 vUv;
        varying float vWave;
        vec3 palette(float t) {
          return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
        }
        void main() {
          vec2 centered = vUv - 0.5;
          float angle = dot(centered, uTilt) * 2.2 + vWave * 0.35;
          float radial = length(centered * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0));
          vec3 col = palette(angle * 0.55 + radial * 0.45 + vUv.x * 0.22);
          float fade = smoothstep(0.95, 0.25, radial);
          gl_FragColor = vec4(col, fade * 0.5);
        }
      `,
    })

    const geometry = new THREE.PlaneGeometry(2, 2, 96, 96)
    const mesh = new THREE.Mesh(geometry, material)
    scene.add(mesh)

    const resize = () => {
      const width = mount.clientWidth || 1
      const height = mount.clientHeight || 1
      renderer.setSize(width, height, false)
      uniforms.uResolution.value.set(width, height)
    }
    resize()

    let raf = 0
    let running = false
    let inView = true
    let start = performance.now()
    const targetTilt = new THREE.Vector2(0, 0)
    let velocity = 0
    let lastScroll = 0

    const renderFrame = (now: number) => {
      uniforms.uTime.value = (now - start) / 1000
      uniforms.uTilt.value.lerp(targetTilt, 0.06)
      uniforms.uBreath.value += (1 + Math.min(Math.abs(velocity) * 0.012, 1.6) - uniforms.uBreath.value) * 0.08
      velocity *= 0.92
      renderer.render(scene, camera)
    }

    const loop = (now: number) => {
      renderFrame(now)
      raf = window.requestAnimationFrame(loop)
    }

    const setRunning = () => {
      const should = inView && !document.hidden
      if (should && !running) {
        running = true
        start = performance.now() - uniforms.uTime.value * 1000
        raf = window.requestAnimationFrame(loop)
      } else if (!should && running) {
        running = false
        window.cancelAnimationFrame(raf)
      }
    }

    if (reduceMotion) {
      renderFrame(performance.now())
    } else {
      setRunning()
    }

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true
        if (!reduceMotion) setRunning()
      },
      { threshold: 0.02 },
    )
    observer.observe(mount)

    const onPointer = (event: PointerEvent) => {
      targetTilt.set(event.clientX / window.innerWidth - 0.5, 0.5 - event.clientY / window.innerHeight)
    }
    const onVisibility = () => {
      if (!reduceMotion) setRunning()
    }
    const scrollRoot = mount.closest<HTMLElement>('[data-landing-scroll]') ?? document
    const onScroll = () => {
      const y = scrollRoot === document ? window.scrollY : (scrollRoot as HTMLElement).scrollTop
      velocity = y - lastScroll
      lastScroll = y
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(mount)
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    scrollRoot.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.cancelAnimationFrame(raf)
      observer.disconnect()
      resizeObserver.disconnect()
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      scrollRoot.removeEventListener('scroll', onScroll)
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return <div ref={mountRef} aria-hidden className="foil-canvas absolute inset-0 overflow-hidden" />
}
