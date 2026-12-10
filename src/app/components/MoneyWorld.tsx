import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/** A small, real-time Three.js scene for the landing hero. */
export default function MoneyWorld() {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.domElement.setAttribute('aria-hidden', 'true')
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
    camera.position.set(0, 0, 10)

    scene.add(new THREE.AmbientLight(0xffe8ba, 2.1))
    const key = new THREE.DirectionalLight(0xffd780, 6)
    key.position.set(-4, 5, 8)
    scene.add(key)
    const rim = new THREE.PointLight(0x8af0c0, 18, 18)
    rim.position.set(4, -1, 3)
    scene.add(rim)

    const world = new THREE.Group()
    scene.add(world)

    const gold = new THREE.MeshPhysicalMaterial({ color: 0xeabf68, metalness: 0.84, roughness: 0.22, clearcoat: 0.75, clearcoatRoughness: 0.18 })
    const paleGold = new THREE.MeshPhysicalMaterial({ color: 0xffe2a0, metalness: 0.75, roughness: 0.2, clearcoat: 1 })
    const greenGlass = new THREE.MeshPhysicalMaterial({ color: 0x49c993, metalness: 0.26, roughness: 0.13, transmission: 0.48, thickness: 0.8, transparent: true, opacity: 0.84 })
    const coinGeometry = new THREE.CylinderGeometry(0.72, 0.72, 0.12, 64, 1, false)
    const edgeGeometry = new THREE.TorusGeometry(0.62, 0.035, 10, 64)

    const makeCoin = (x: number, y: number, z: number, scale: number, phase: number) => {
      const group = new THREE.Group()
      group.position.set(x, y, z)
      group.userData.baseY = y
      group.scale.setScalar(scale)
      const body = new THREE.Mesh(coinGeometry, gold)
      body.rotation.x = Math.PI / 2
      group.add(body)
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(edgeGeometry, paleGold)
        ring.position.z = side * 0.071
        group.add(ring)
      }
      const mark = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 40), paleGold)
      mark.position.z = 0.078
      group.add(mark)
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), paleGold)
      center.position.z = 0.08
      group.add(center)
      group.userData.phase = phase
      world.add(group)
      return group
    }

    const coins = [
      makeCoin(-2.15, 0.8, -0.6, 0.8, 0.2),
      makeCoin(2.1, 1.15, -1.5, 0.55, 1.8),
      makeCoin(2.5, -1.1, -0.4, 0.9, 3.1),
      makeCoin(-2.4, -1.25, -1.4, 0.52, 4.2),
      makeCoin(0.25, 1.9, -2, 0.4, 5.2),
    ]

    const orbit = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.012, 8, 128), new THREE.MeshBasicMaterial({ color: 0xffd98e, transparent: true, opacity: 0.43 }))
    orbit.rotation.set(1.1, 0.28, -0.18)
    world.add(orbit)
    const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.008, 8, 128), new THREE.MeshBasicMaterial({ color: 0x8af0c0, transparent: true, opacity: 0.32 }))
    orbit2.rotation.set(0.7, -0.6, 0.5)
    world.add(orbit2)

    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.84, 3), greenGlass)
    orb.position.set(0.1, -0.05, -0.45)
    world.add(orb)
    const orbWire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.88, 2), new THREE.MeshBasicMaterial({ color: 0x8cf0c0, wireframe: true, transparent: true, opacity: 0.16 }))
    orbWire.position.copy(orb.position)
    world.add(orbWire)

    const resize = () => {
      const width = mount.clientWidth || 1
      const height = mount.clientHeight || 1
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.position.z = width < 640 ? 12.5 : 9.5
      camera.updateProjectionMatrix()
    }
    resize()

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = true
    let running = false
    let raf = 0
    let pointerX = 0
    let pointerY = 0
    const start = performance.now()
    const render = (now: number) => {
      const time = (now - start) / 1000
      coins.forEach((coin) => {
        const phase = coin.userData.phase as number
        coin.position.y += (Math.sin(time * 0.72 + phase) * 0.12 + coin.userData.baseY - coin.position.y) * 0.025
        coin.rotation.y += (0.42 + Math.sin(time * 0.34 + phase) * 0.12) * 0.012
        coin.rotation.z = Math.sin(time * 0.38 + phase) * 0.16
      })
      world.rotation.y += (pointerX * 0.2 - world.rotation.y) * 0.025
      world.rotation.x += (-pointerY * 0.13 - world.rotation.x) * 0.025
      world.position.y = Math.sin(time * 0.42) * 0.08
      orb.rotation.set(time * 0.11, time * 0.18, time * 0.08)
      orbWire.rotation.copy(orb.rotation)
      orbit.rotation.z = time * 0.09
      orbit2.rotation.y = time * 0.08
      renderer.render(scene, camera)
    }
    const loop = (now: number) => {
      render(now)
      raf = requestAnimationFrame(loop)
    }
    const sync = () => {
      const shouldRun = visible && !document.hidden && !reduce.matches
      if (shouldRun && !running) {
        running = true
        raf = requestAnimationFrame(loop)
      } else if (!shouldRun && running) {
        running = false
        cancelAnimationFrame(raf)
        render(performance.now())
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      sync()
    })
    observer.observe(mount)
    const onPointer = (event: PointerEvent) => {
      pointerX = (event.clientX / window.innerWidth - 0.5) * 2
      pointerY = (event.clientY / window.innerHeight - 0.5) * 2
    }
    const onVisibility = () => sync()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    reduce.addEventListener('change', sync)
    if (reduce.matches) render(performance.now())
    else sync()

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      reduce.removeEventListener('change', sync)
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return <div ref={mountRef} aria-hidden className="money-world absolute inset-0 pointer-events-none" />
}
