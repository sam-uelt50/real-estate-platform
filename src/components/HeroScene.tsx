import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Color,
  MathUtils,
  Raycaster,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Group,
  type Points,
} from 'three'
import { agencyConfig } from '../config/agency.config'

interface HeroSceneProps {
  smallScreen: boolean
  heroRef: RefObject<HTMLDivElement | null>
}

function Architecture({
  houseRef,
  windowsHovered,
  smallScreen,
}: {
  houseRef: RefObject<Group | null>
  windowsHovered: boolean
  smallScreen: boolean
}) {
  const colors = agencyConfig.colors

  return (
    <group
      ref={houseRef}
      position={[0, -0.22, 0]}
      rotation={[0, 0.055, 0]}
      scale={smallScreen ? 0.72 : 1}
    >
      <mesh position={[0, 1.12, 0]}>
        <boxGeometry args={[4.65, 2.24, 3.65]} />
        <meshStandardMaterial color={colors.heroWall} roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.3, -0.18]}>
        <boxGeometry args={[5.2, 0.16, 4.25]} />
        <meshStandardMaterial color={colors.heroRoof} roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.18, 2.13]}>
        <boxGeometry args={[3.25, 0.13, 1.05]} />
        <meshStandardMaterial color={colors.heroBase} roughness={0.72} />
      </mesh>
      <mesh position={[1.62, 0.64, -0.58]}>
        <boxGeometry args={[1.55, 1.28, 2.72]} />
        <meshStandardMaterial color={colors.heroWallLight} roughness={0.76} />
      </mesh>
      <mesh position={[1.62, 1.33, -0.58]}>
        <boxGeometry args={[1.76, 0.12, 2.94]} />
        <meshStandardMaterial color={colors.heroRoof} roughness={0.7} />
      </mesh>
      <mesh position={[-1.95, 1.15, 1.86]}>
        <boxGeometry args={[0.32, 2.3, 0.12]} />
        <meshStandardMaterial color={colors.heroWallLight} roughness={0.72} />
      </mesh>
      <mesh position={[1.95, 1.15, 1.86]}>
        <boxGeometry args={[0.32, 2.3, 0.12]} />
        <meshStandardMaterial color={colors.heroWallLight} roughness={0.72} />
      </mesh>
      {[-1.38, -0.46, 0.46, 1.38].map((x, index) => (
        <group key={`window-${x}`} position={[x, 1.18, 1.88]}>
          <mesh>
            <boxGeometry args={[0.78, 1.48, 0.035]} />
            <meshStandardMaterial
              color={colors.accentPale}
              emissive={colors.accent}
              emissiveIntensity={windowsHovered ? 2.8 : 1.7}
              roughness={0.34}
            />
          </mesh>
          <mesh position={[0, 0, 0.035]}>
            <boxGeometry args={[0.7, 1.39, 0.025]} />
            <meshPhysicalMaterial
              color={colors.heroGlass}
              metalness={0.14}
              roughness={0.18}
              transparent
              opacity={0.12}
            />
          </mesh>
          <mesh position={[0, 0, 0.065]}>
            <boxGeometry args={[0.035, 1.45, 0.06]} />
            <meshStandardMaterial color={colors.frame} metalness={0.42} roughness={0.3} />
          </mesh>
          {index % 2 === 0 && (
            <mesh position={[0, -0.35, 0.065]}>
              <boxGeometry args={[0.68, 0.035, 0.06]} />
              <meshStandardMaterial color={colors.frame} metalness={0.42} roughness={0.3} />
            </mesh>
          )}
        </group>
      ))}
      <mesh position={[0, 0.88, 1.91]}>
        <boxGeometry args={[0.62, 1.72, 0.11]} />
        <meshStandardMaterial color={colors.heroWood} roughness={0.64} />
      </mesh>
      <mesh position={[0, 0.18, 2.42]}>
        <boxGeometry args={[2.8, 0.045, 0.85]} />
        <meshStandardMaterial color={colors.heroMetal} metalness={0.48} roughness={0.24} />
      </mesh>
    </group>
  )
}

function Ground({ smallScreen }: { smallScreen: boolean }) {
  const colors = agencyConfig.colors

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.25, 0]}>
        <planeGeometry args={[24, 24]} />
        <meshPhysicalMaterial
          color={colors.frame}
          metalness={0.2}
          roughness={smallScreen ? 0.48 : 0.34}
          clearcoat={smallScreen ? 0 : 0.42}
          clearcoatRoughness={0.38}
        />
      </mesh>
      {!smallScreen && (
        <ContactShadows
          position={[0, -0.24, 0]}
          opacity={0.28}
          scale={10}
          blur={3}
          far={5}
          resolution={512}
          frames={1}
          color={colors.ink}
        />
      )}
    </>
  )
}

function DriftingParticles({ smallScreen }: { smallScreen: boolean }) {
  const pointsRef = useRef<Points>(null)
  const { invalidate } = useThree()
  const count = smallScreen ? 5 : 14
  const positions = useMemo(() => {
    const values = new Float32Array(count * 3)
    for (let index = 0; index < count; index += 1) {
      const angle = index * 2.399963
      values[index * 3] = Math.cos(angle) * 5.2
      values[index * 3 + 1] = 0.15 + (index % 6) * 0.58
      values[index * 3 + 2] = Math.sin(angle) * 4.1
    }
    return values
  }, [count])
  const uniforms = useMemo(() => ({
    uColor: { value: new Color(agencyConfig.colors.accentLight) },
    uSize: { value: smallScreen ? 2.1 : 3.2 },
  }), [smallScreen])

  useFrame((_, delta) => {
    const attribute = pointsRef.current?.geometry.getAttribute('position')
    if (!attribute) return
    const values = attribute.array as Float32Array
    for (let index = 1; index < values.length; index += 3) {
      values[index] = (values[index] ?? 0) + delta * 0.035
      if ((values[index] ?? 0) > 4.3) values[index] = -0.35
    }
    attribute.needsUpdate = true
    invalidate()
  })

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        uniforms={uniforms}
        vertexShader="uniform float uSize; void main() { vec4 viewPosition = modelViewMatrix * vec4(position, 1.0); gl_PointSize = uSize; gl_Position = projectionMatrix * viewPosition; }"
        fragmentShader="uniform vec3 uColor; void main() { float radius = length(gl_PointCoord - vec2(0.5)); float alpha = (1.0 - smoothstep(0.12, 0.5, radius)) * 0.48; gl_FragColor = vec4(uColor, alpha); }"
        toneMapped={false}
      />
    </points>
  )
}

function CameraRig({
  heroRef,
  houseRef,
  setWindowsHovered,
  smallScreen,
}: {
  heroRef: RefObject<HTMLDivElement | null>
  houseRef: RefObject<Group | null>
  setWindowsHovered: (hovered: boolean) => void
  smallScreen: boolean
}) {
  const { camera, invalidate } = useThree()
  const cameraTarget = useRef(new Vector3(
    smallScreen ? 3.8 : 6.8,
    smallScreen ? 3.7 : 4.25,
    smallScreen ? 13.4 : 8.3,
  ))
  const pointer = useMemo(() => new Vector2(), [])
  const raycaster = useMemo(() => new Raycaster(), [])
  const pointerOffset = useRef({ x: 0, y: 0 })
  const scrollProgress = useRef(0)

  useEffect(() => {
    const heroElement = heroRef.current?.closest('#home-hero')
    if (!(heroElement instanceof HTMLElement)) return
    const hero = heroElement as HTMLElement
    let currentlyHovered = false

    function updateTarget() {
      cameraTarget.current.set(
        (smallScreen ? 3.8 : 6.8) + pointerOffset.current.x * (smallScreen ? 0.16 : 0.3),
        (smallScreen ? 3.7 : 4.25)
          - pointerOffset.current.y * (smallScreen ? 0.08 : 0.16)
          - scrollProgress.current * 0.24,
        (smallScreen ? 13.4 : 8.3) - scrollProgress.current * (smallScreen ? 0.38 : 0.72),
      )
      invalidate()
    }

    function handlePointerMove(event: PointerEvent) {
      const bounds = hero.getBoundingClientRect()
      const insideHero =
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom
      if (!insideHero) {
        pointerOffset.current = { x: 0, y: 0 }
        if (currentlyHovered) {
          currentlyHovered = false
          setWindowsHovered(false)
        }
        updateTarget()
        return
      }

      pointerOffset.current = {
        x: ((event.clientX - bounds.left) / bounds.width - 0.5) * 2,
        y: ((event.clientY - bounds.top) / bounds.height - 0.5) * 2,
      }
      pointer.set(pointerOffset.current.x, -pointerOffset.current.y)
      raycaster.setFromCamera(pointer, camera)
      const hovered = Boolean(
        houseRef.current && raycaster.intersectObject(houseRef.current, true).length,
      )
      if (hovered !== currentlyHovered) {
        currentlyHovered = hovered
        setWindowsHovered(hovered)
      }
      updateTarget()
    }

    function handleScroll() {
      const bounds = hero.getBoundingClientRect()
      scrollProgress.current = MathUtils.clamp(-bounds.top / Math.max(1, bounds.height), 0, 1)
      updateTarget()
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll, { passive: true })
    handleScroll()

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
    }
  }, [camera, heroRef, houseRef, invalidate, pointer, raycaster, setWindowsHovered, smallScreen])

  useFrame((_, delta) => {
    camera.position.lerp(cameraTarget.current, 1 - Math.exp(-delta * 2.6))
    camera.lookAt(0, 0.92, 0)
    if (camera.position.distanceToSquared(cameraTarget.current) > 0.0001) invalidate()
  })

  return null
}

function Scene({ smallScreen, heroRef }: HeroSceneProps) {
  const houseRef = useRef<Group>(null)
  const [windowsHovered, setWindowsHovered] = useState(false)
  const colors = agencyConfig.colors

  return (
    <>
      <fog attach="fog" args={[colors.ink, 8, 17]} />
      <hemisphereLight args={[colors.heroWallLight, colors.ink, 1.45]} />
      <directionalLight position={[4.5, 8, 6]} intensity={2.25} color={colors.heroStone} />
      <directionalLight position={[-4, 3.5, -3]} intensity={0.82} color={colors.accentLight} />
      <pointLight position={[1.5, 2.4, 3.4]} intensity={1.5} distance={9} decay={2} color={colors.accentLight} />
      <Ground smallScreen={smallScreen} />
      <Architecture
        houseRef={houseRef}
        windowsHovered={windowsHovered}
        smallScreen={smallScreen}
      />
      <DriftingParticles smallScreen={smallScreen} />
      <CameraRig
        heroRef={heroRef}
        houseRef={houseRef}
        setWindowsHovered={setWindowsHovered}
        smallScreen={smallScreen}
      />
    </>
  )
}

export default function HeroScene({ smallScreen, heroRef }: HeroSceneProps) {
  const dpr = smallScreen ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)

  return (
    <Canvas
      aria-hidden="true"
      tabIndex={-1}
      frameloop="demand"
      dpr={dpr}
      camera={{
        position: smallScreen ? [3.8, 3.7, 13.4] : [6.8, 4.25, 8.3],
        fov: 36,
      }}
      gl={(defaultProps) => {
        const renderer = new WebGLRenderer(defaultProps)
        renderer.toneMapping = ACESFilmicToneMapping
        renderer.outputColorSpace = SRGBColorSpace
        return renderer
      }}
    >
      <Scene smallScreen={smallScreen} heroRef={heroRef} />
    </Canvas>
  )
}
