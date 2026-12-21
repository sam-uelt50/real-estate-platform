import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { gsap } from 'gsap'
import { agencyConfig } from '../config/agency.config'

function Architecture() {
  return (
    <group rotation={[0.025, -0.42, 0]} position={[0, -0.48, 0]}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[5.4, 0.2, 4.4]} />
        <meshStandardMaterial color={agencyConfig.colors.heroBase} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.22, 1.95]}>
        <boxGeometry args={[2.8, 0.045, 0.8]} />
        <meshStandardMaterial color={agencyConfig.colors.heroMetal} metalness={0.52} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.28, -1.72]} castShadow receiveShadow>
        <boxGeometry args={[4.35, 2.35, 0.12]} />
        <meshStandardMaterial color={agencyConfig.colors.heroWall} roughness={0.76} />
      </mesh>
      {[-2.08, 2.08].map((x) => (
        <mesh key={x} position={[x, 1.23, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.13, 2.25, 3.45]} />
          <meshStandardMaterial color={agencyConfig.colors.heroWallLight} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 2.42, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[4.7, 0.16, 3.9]} />
        <meshStandardMaterial color={agencyConfig.colors.heroRoof} roughness={0.72} />
      </mesh>
      <mesh position={[0, 2.15, -1.05]} castShadow receiveShadow>
        <boxGeometry args={[2.45, 1.25, 1.15]} />
        <meshStandardMaterial color={agencyConfig.colors.heroWall} roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.79, -1.05]} castShadow>
        <boxGeometry args={[2.75, 0.1, 1.45]} />
        <meshStandardMaterial color={agencyConfig.colors.heroRoof} roughness={0.72} />
      </mesh>
      {[-1.5, -0.5, 0.5, 1.5].map((x) => (
        <mesh key={`glass-${x}`} position={[x, 1.25, 1.73]}>
          <boxGeometry args={[0.94, 2.02, 0.035]} />
          <meshPhysicalMaterial
            color={agencyConfig.colors.heroGlass}
            metalness={0.16}
            roughness={0.12}
            transparent
            opacity={0.44}
            transmission={0.22}
          />
        </mesh>
      ))}
      {[-2, -1, 0, 1, 2].map((x) => (
        <mesh key={`mullion-${x}`} position={[x, 1.28, 1.77]} castShadow>
          <boxGeometry args={[0.055, 2.16, 0.065]} />
          <meshStandardMaterial color={agencyConfig.colors.frame} metalness={0.62} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.26, 2.36]}>
        <boxGeometry args={[2.8, 0.035, 0.78]} />
        <meshStandardMaterial color={agencyConfig.colors.heroGlassHighlight} metalness={0.55} roughness={0.16} />
      </mesh>
      {[-1.9, 1.9].map((x) => (
        <group key={`tree-${x}`} position={[x, 0.2, 1.3]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.08, 1.1, 7]} />
            <meshStandardMaterial color={agencyConfig.colors.heroWood} roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.35, 0]} castShadow>
            <coneGeometry args={[0.5, 1.2, 7]} />
            <meshStandardMaterial color={agencyConfig.colors.heroLandscape} roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function CameraDrift() {
  const { camera, gl, invalidate } = useThree()

  useEffect(() => {
    const home = { x: 5.2, y: 3.5, z: 6.2 }
    const lookAt = { x: 0, y: 0.75, z: 0 }
    let tween: gsap.core.Tween | undefined

    camera.lookAt(lookAt.x, lookAt.y, lookAt.z)

    function moveCamera(event: PointerEvent) {
      if (document.visibilityState !== 'visible') return
      const bounds = gl.domElement.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return

      const pointerX = (event.clientX - bounds.left) / bounds.width - 0.5
      const pointerY = (event.clientY - bounds.top) / bounds.height - 0.5
      tween?.kill()
      tween = gsap.to(camera.position, {
        x: home.x + pointerX * 0.34,
        y: home.y - pointerY * 0.2,
        z: home.z,
        duration: 1.1,
        ease: 'power3.out',
        onUpdate: () => {
          camera.lookAt(lookAt.x, lookAt.y, lookAt.z)
          invalidate()
        },
      })
    }

    function resetCamera() {
      if (document.visibilityState !== 'visible') return
      tween?.kill()
      tween = gsap.to(camera.position, {
        ...home,
        duration: 1.2,
        ease: 'power3.out',
        onUpdate: () => {
          camera.lookAt(lookAt.x, lookAt.y, lookAt.z)
          invalidate()
        },
      })
    }

    gl.domElement.addEventListener('pointermove', moveCamera, { passive: true })
    gl.domElement.addEventListener('pointerleave', resetCamera)
    function stopWhenHidden() {
      if (document.visibilityState !== 'visible') {
        tween?.kill()
        tween = undefined
      }
    }
    document.addEventListener('visibilitychange', stopWhenHidden)
    return () => {
      tween?.kill()
      gl.domElement.removeEventListener('pointermove', moveCamera)
      gl.domElement.removeEventListener('pointerleave', resetCamera)
      document.removeEventListener('visibilitychange', stopWhenHidden)
    }
  }, [camera, gl, invalidate])

  return null
}

export default function HeroScene() {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.2]}
      camera={{ position: [5.2, 3.5, 6.2], fov: 34 }}
      shadows="basic"
      gl={{ alpha: true, antialias: true }}
    >
      <fog attach="fog" args={[agencyConfig.colors.ink, 8, 13]} />
      <ambientLight intensity={1.3} />
      <directionalLight position={[4, 7, 5]} intensity={2.2} castShadow />
      <directionalLight position={[-4, 3, -3]} intensity={0.75} color={agencyConfig.colors.accentLight} />
      <Architecture />
      <ContactShadows position={[0, -0.4, 0]} opacity={0.28} scale={8} blur={2.5} far={4} />
      <CameraDrift />
    </Canvas>
  )
}
