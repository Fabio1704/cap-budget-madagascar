import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, type RefObject } from 'react'
import * as THREE from 'three'

gsap.registerPlugin(ScrollTrigger)

// A WebGL scene that lives behind the landing page. The scroll position drives
// the camera through GSAP ScrollTrigger, so the volume moves with the page and
// the three showcase chapters fade in one after another in the same timeline.
//
// The scene is built only when the showcase section comes close to the screen:
// the first paint stays light, and the browser never compiles shaders for a
// canvas nobody is looking at.

type Props = {
  scrollerRef: RefObject<HTMLDivElement | null>
}

export function ScrollWorld({ scrollerRef }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    const scroller = scrollerRef.current
    if (!mount || !scroller) return

    const stage = scroller.querySelector<HTMLElement>('.ed-stage')
    let cleanupWorld: (() => void) | undefined
    let started = false
    let observer: IntersectionObserver | undefined

    const start = () => {
      if (started) return
      started = true
      observer?.disconnect()
      cleanupWorld = buildWorld(mount, scroller, stage)
      if (!cleanupWorld) stage?.classList.add('is-static')
    }

    if (!stage) {
      start()
    } else {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) start()
        },
        { root: scroller, rootMargin: '800px 0px' },
      )
      observer.observe(stage)
    }

    return () => {
      observer?.disconnect()
      cleanupWorld?.()
    }
  }, [scrollerRef])

  return <div ref={mountRef} className="ed-world-mount" aria-hidden="true" />
}

function buildWorld(mount: HTMLDivElement, scroller: HTMLDivElement, stage: HTMLElement | null) {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  } catch {
    // No WebGL: the chapters become a plain column and the page keeps working.
    return undefined
  }

  const canvas = renderer.domElement
  canvas.className = 'ed-world'
  canvas.setAttribute('aria-hidden', 'true')
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  mount.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  // Scroll moves this goal, not the camera: a narrow screen pulls the camera
  // back, so the coins never swallow the headline.
  const cameraGoal = new THREE.Vector3(0, 0, 9.2)
  let zoom = 1
  camera.position.copy(cameraGoal)

  // Lit by lights alone: no environment map, no transmission. Both cost more
  // than this small scene is worth on a phone.
  scene.add(new THREE.AmbientLight(0xffffff, 0.85))
  const keyLight = new THREE.DirectionalLight(0xffffff, 3.2)
  keyLight.position.set(-5, 7, 6)
  scene.add(keyLight)
  const rimLight = new THREE.DirectionalLight(0xffffff, 2.2)
  rimLight.position.set(6, -4, -6)
  scene.add(rimLight)

  const world = new THREE.Group()
  // A little smaller than the frame: the coins stay around the headline
  // instead of covering it. `resize` sets the final scale from the shape of
  // the screen.
  scene.add(world)

  const inkMaterial = new THREE.MeshStandardMaterial({ color: 0x141418, metalness: 0.55, roughness: 0.26 })
  const trimMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d8de, metalness: 0.6, roughness: 0.2 })
  const glassMaterial = new THREE.MeshStandardMaterial({ color: 0xf2f2f5, metalness: 0.25, roughness: 0.1, transparent: true, opacity: 0.42 })
  const wireMaterial = new THREE.LineBasicMaterial({ color: 0x2a2a2e, transparent: true, opacity: 0.22 })
  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x8d8d96, transparent: true, opacity: 0.32 })
  const dustMaterial = new THREE.PointsMaterial({ color: 0xb0b0ba, size: 0.035, transparent: true, opacity: 0.55, sizeAttenuation: true })

  const coinBody = new THREE.CylinderGeometry(0.62, 0.62, 0.06, 72)
  const coinRim = new THREE.TorusGeometry(0.58, 0.035, 10, 72)
  const coinGroove = new THREE.TorusGeometry(0.34, 0.016, 8, 64)
  const coreGeometry = new THREE.IcosahedronGeometry(0.82, 3)
  const shellGeometry = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.85, 1))

  const coins: THREE.Group[] = []
  const coinCount = 10
  for (let index = 0; index < coinCount; index += 1) {
    const group = new THREE.Group()
    const angle = (index / coinCount) * Math.PI * 2
    const radius = 2.35 + Math.sin(index * 1.7) * 0.5
    group.position.set(Math.cos(angle) * radius, Math.sin(index * 0.9) * 1.05, Math.sin(angle) * radius * 0.55)
    group.scale.setScalar(0.78 + (index % 3) * 0.12)
    group.userData.baseY = group.position.y
    group.userData.phase = index * 0.7

    const body = new THREE.Mesh(coinBody, inkMaterial)
    body.rotation.x = Math.PI / 2
    group.add(body)
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(coinRim, trimMaterial)
      rim.position.z = side * 0.032
      group.add(rim)
      const groove = new THREE.Mesh(coinGroove, trimMaterial)
      groove.position.z = side * 0.033
      group.add(groove)
    }
    world.add(group)
    coins.push(group)
  }

  const core = new THREE.Mesh(coreGeometry, glassMaterial)
  world.add(core)
    const shell = new THREE.LineSegments(shellGeometry, wireMaterial)
  world.add(shell)

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.006, 6, 220), ringMaterial)
  ringA.rotation.set(1.16, 0.2, -0.12)
  world.add(ringA)
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.004, 6, 220), ringMaterial)
  ringB.rotation.set(0.72, -0.55, 0.42)
  world.add(ringB)

  const dustCount = 360
  const dustPositions = new Float32Array(dustCount * 3)
  for (let index = 0; index < dustCount; index += 1) {
    const radius = 4 + Math.random() * 5
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    dustPositions[index * 3] = radius * Math.sin(phi) * Math.cos(theta)
    dustPositions[index * 3 + 1] = radius * Math.cos(phi) * 0.7
    dustPositions[index * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
  }
  const dustGeometry = new THREE.BufferGeometry()
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
  const dust = new THREE.Points(dustGeometry, dustMaterial)
  scene.add(dust)

  const applyTheme = () => {
    const dark = document.documentElement.classList.contains('dark')
    inkMaterial.color.set(dark ? 0xe9e9ee : 0x141418)
    inkMaterial.roughness = dark ? 0.3 : 0.26
    trimMaterial.color.set(dark ? 0xffffff : 0xd8d8de)
    glassMaterial.color.set(dark ? 0xffffff : 0xf2f2f5)
    glassMaterial.opacity = dark ? 0.34 : 0.42
    wireMaterial.color.set(dark ? 0xdfdfe6 : 0x2a2a2e)
    wireMaterial.opacity = dark ? 0.2 : 0.22
    ringMaterial.color.set(dark ? 0x8f8f9c : 0x8d8d96)
    ringMaterial.opacity = dark ? 0.4 : 0.32
    dustMaterial.color.set(dark ? 0x6f6f7e : 0xb0b0ba)
  }
  applyTheme()
  const themeObserver = new MutationObserver(applyTheme)
  themeObserver.observe(document.documentElement, { attributeFilter: ['class'] })

  const resize = () => {
    const width = mount.clientWidth || window.innerWidth
    const height = mount.clientHeight || window.innerHeight
    renderer.setSize(width, height, false)
          const aspect = width / Math.max(height, 1)
      camera.aspect = aspect
      zoom = aspect < 0.85 ? 1.75 : aspect < 1.2 ? 1.4 : 1
      world.scale.setScalar(aspect < 0.85 ? 0.52 : aspect < 1.2 ? 0.62 : 0.72)
      camera.updateProjectionMatrix()
  }
  resize()

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reduce = reduceQuery.matches

  const pointer = { x: 0, y: 0 }
  const clock = new THREE.Clock()
  let elapsed = 0
  let running = false
  // The canvas is fixed, so it is always in the viewport. What matters is
  // whether the showcase section is on screen: outside it the scene is
  // transparent, and there is no reason to draw.
  let stageVisible = false
  let raf = 0

  const draw = () => {
    const delta = Math.min(clock.getDelta(), 0.05)
    if (!reduce) elapsed += delta
    const time = elapsed

    coins.forEach((coin) => {
      const phase = coin.userData.phase as number
      coin.position.y = (coin.userData.baseY as number) + Math.sin(time * 0.6 + phase) * 0.14
      coin.rotation.y = time * 0.22 + phase
      coin.rotation.z = Math.sin(time * 0.3 + phase) * 0.22
    })
    core.rotation.set(time * 0.16, time * 0.22, time * 0.1)
    shell.rotation.set(-time * 0.06, time * 0.1, time * 0.04)
    ringA.rotation.z = time * 0.05
    ringB.rotation.z = -time * 0.04
    dust.rotation.y = time * 0.012

    // A small lean towards the pointer, on top of the scroll rotation.
    world.rotation.z += (pointer.x * 0.05 - world.rotation.z) * 0.04
    world.position.x += (pointer.x * 0.2 - world.position.x) * 0.04
    world.position.y += (-pointer.y * 0.14 - world.position.y) * 0.04

    camera.position.copy(cameraGoal).multiplyScalar(zoom)
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
  }

  const loop = () => {
    draw()
    raf = requestAnimationFrame(loop)
  }

  const sync = () => {
    const shouldRun = stageVisible && !document.hidden && !reduce
    if (shouldRun && !running) {
      running = true
      clock.getDelta()
      raf = requestAnimationFrame(loop)
    } else if (!shouldRun && running) {
      running = false
      cancelAnimationFrame(raf)
      draw()
    }
  }

  const applyStage = (self: ScrollTrigger) => {
    const progress = self.progress
    const fade = Math.max(0, Math.min(1, progress / 0.14, (1 - progress) / 0.14))
    mount.style.opacity = String(fade)
    stageVisible = fade > 0.02
    sync()
  }

  const onPointer = (event: PointerEvent) => {
    pointer.x = (event.clientX / window.innerWidth - 0.5) * 2
    pointer.y = (event.clientY / window.innerHeight - 0.5) * 2
  }
  const onVisibility = () => sync()
  const onReduceChange = () => {
    reduce = reduceQuery.matches
    sync()
  }

  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  reduceQuery.addEventListener('change', onReduceChange)

  const ctx = gsap.context(() => {
    if (!reduce) {
      const cameraTimeline = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { scroller, trigger: scroller, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
      })
      cameraTimeline.to(cameraGoal, { x: 1.9, y: 0.9, z: 5.4, duration: 1 }, 0)
      cameraTimeline.to(world.rotation, { y: 1.05, x: 0.16, duration: 1 }, 0)
      cameraTimeline.to(cameraGoal, { x: -2.1, y: -0.6, z: 7.1, duration: 1 }, 1)
      cameraTimeline.to(world.rotation, { y: 2.1, x: -0.1, duration: 1 }, 1)
      cameraTimeline.to(cameraGoal, { x: 0, y: 0.2, z: 11.4, duration: 1 }, 2)
      cameraTimeline.to(world.rotation, { y: 3.2, x: 0.04, duration: 1 }, 2)
    }

    if (!stage) return

    if (reduce) {
      stage.classList.add('is-static')
      return
    }

    ScrollTrigger.create({
      trigger: stage,
      scroller,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: applyStage,
      onRefresh: applyStage,
    })

    const chapters = Array.from(stage.querySelectorAll<HTMLElement>('.ed-stage-chapter'))
    if (chapters.length === 0) return

    const chapterTimeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { scroller, trigger: stage, start: 'top top', end: 'bottom bottom', scrub: 0.4 },
    })
    chapters.forEach((chapter, index) => {
      chapterTimeline.fromTo(chapter, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.45 }, index * 1.7)
      if (index < chapters.length - 1) {
        chapterTimeline.to(chapter, { autoAlpha: 0, yPercent: -10, duration: 0.45 }, index * 1.7 + 1.25)
      }
    })
    // The last chapter holds until the end of the section.
    chapterTimeline.to({}, { duration: 0.1 }, chapters.length * 1.7 - 0.1)
  }, scroller)

  sync()

  return () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', onPointer)
    document.removeEventListener('visibilitychange', onVisibility)
    reduceQuery.removeEventListener('change', onReduceChange)
    themeObserver.disconnect()
    ctx.revert()
    stage?.classList.remove('is-static')
    mount.style.opacity = '0'

    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Points) {
        geometries.add(object.geometry)
        const list = Array.isArray(object.material) ? object.material : [object.material]
        list.forEach((material) => materials.add(material))
      }
    })
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
    renderer.dispose()
    canvas.remove()
  }
}
