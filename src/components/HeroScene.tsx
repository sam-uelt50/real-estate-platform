import { Canvas } from '@react-three/fiber'
import { Environment } from '@react-three/drei'
import { agencyConfig } from '../config/agency.config'

function Architecture() {
  return (
    <group rotation={[0.04, -0.42, 0]} position={[0, -0.35, 0]}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 0.12, 3.1]} />
        <meshStandardMaterial color={agencyConfig.colors.heroStone} roughness={0.72} />
      </mesh>
      {[-0.75, 0.75].map((x) =>
        [-0.9, 0, 0.9].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 1.1, z]} castShadow>
            <boxGeometry args={[1.35, 1.9, 0.08]} />
            <meshStandardMaterial color={z === 0 ? agencyConfig.colors.heroWall : agencyConfig.colors.heroWallLight} roughness={0.65} />
          </mesh>
        )),
      )}
      {[-1.45, -0.72, 0, 0.72, 1.45].map((x) => (
        <mesh key={x} position={[x, 1.05, -1.58]} castShadow>
          <boxGeometry args={[0.065, 2.1, 0.065]} />
          <meshStandardMaterial color={agencyConfig.colors.frame} metalness={0.45} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 2.15, 0]} castShadow>
        <boxGeometry args={[4.1, 0.12, 2.8]} />
        <meshStandardMaterial color={agencyConfig.colors.heroRoof} roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.12, 1.57]} castShadow>
        <boxGeometry args={[3.2, 0.06, 0.06]} />
        <meshStandardMaterial color={agencyConfig.colors.frame} metalness={0.5} roughness={0.35} />
      </mesh>
    </group>
  )
}

export default function HeroScene() {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [5.2, 3.5, 6.2], fov: 34 }}
      shadows
      gl={{ alpha: true, antialias: true }}
    >
      <fog attach="fog" args={[agencyConfig.colors.ink, 8, 13]} />
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 7, 5]} intensity={2.4} castShadow />
      <Architecture />
      <Environment preset="city" />
    </Canvas>
  )
}
