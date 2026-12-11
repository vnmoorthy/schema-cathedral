import { useMemo, useRef, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Stars, Grid, Html, Line } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { City, Visitor, District, Table } from './data'

export type Beam = { id: string; t: number }

type Props = {
  city: City
  visitors: Visitor[]
  districts: District[]
  selected: string | null
  onSelect: (n: string) => void
  beams: Beam[]
}

const CYAN = new THREE.Color('#ffb35c')
const RED = new THREE.Color('#ff2222')

export function towerHeight(t: Table, visitorCount: number) {
  const rows = t.name === 'visitors' ? Math.max(t.rows, visitorCount) : t.rows
  return 2 + Math.log2(rows + 1) * 1.2
}

const CORE = ['invoices', 'visitors', 'payments', 'projects', 'profiles', 'teams', 'team_members', 'comments', 'districts']
function layout(tables: Table[]) {
  const m = new Map<string, THREE.Vector3>()
  const rank = (n: string) => (CORE.indexOf(n) < 0 ? 99 : CORE.indexOf(n))
  const ordered = [...tables].sort((x, y) => rank(x.name) - rank(y.name) || x.name.localeCompare(y.name))
  let i = 0
  let ring = 0
  while (i < ordered.length) {
    const r = 9 + ring * 7
    const cap = Math.max(6, Math.floor((2 * Math.PI * r) / 6.2))
    const n = Math.min(cap, ordered.length - i)
    for (let k = 0; k < n; k++, i++) {
      const ang = (k / n) * Math.PI * 2 + ring * 0.4
      m.set(ordered[i].name, new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r))
    }
    ring++
  }
  return m
}

let windowTex: THREE.CanvasTexture | null = null
function getWindowTex() {
  if (windowTex) return windowTex
  const cv = document.createElement('canvas')
  cv.width = 64
  cv.height = 128
  const g = cv.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 64, 128)
  for (let y = 4; y < 128; y += 8) {
    for (let x = 4; x < 64; x += 8) {
      const v = Math.random()
      g.fillStyle = v > 0.55 ? '#ffffff' : v > 0.35 ? '#666' : '#111'
      g.fillRect(x, y, 4, 4)
    }
  }
  windowTex = new THREE.CanvasTexture(cv)
  windowTex.wrapS = windowTex.wrapT = THREE.RepeatWrapping
  windowTex.magFilter = THREE.NearestFilter
  return windowTex
}

function Tower({ t, pos, h, selected, onSelect }: { t: Table; pos: THREE.Vector3; h: number; selected: boolean; onSelect: (n: string) => void }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const shield = useRef<THREE.Group>(null)
  const wire = useRef<THREE.Mesh>(null)
  const shock = useRef<THREE.Mesh>(null)
  const flash = useRef<THREE.PointLight>(null)
  const prevRls = useRef(t.rls)
  const fixAt = useRef(-100)
  const curH = useRef(h)
  const body = useRef<THREE.Mesh>(null)
  const tex = useMemo(() => {
    const x = getWindowTex().clone()
    x.needsUpdate = true
    x.repeat.set(1, Math.max(1, h / 3))
    return x
  }, [h])

  useEffect(() => {
    if (!prevRls.current && t.rls) fixAt.current = performance.now() / 1000
    prevRls.current = t.rls
  }, [t.rls])

  useFrame(({ clock }, dt) => {
    const now = performance.now() / 1000
    const time = clock.elapsedTime
    curH.current += (h - curH.current) * Math.min(1, dt * 3)
    if (body.current) {
      body.current.scale.y = curH.current
      body.current.position.y = curH.current / 2
    }
    if (mat.current) {
      if (!t.rls) {
        mat.current.emissive.copy(RED)
        mat.current.emissiveIntensity = 1.2 + Math.sin(time * 5) * 0.8
        mat.current.color.set('#300')
      } else {
        mat.current.emissive.lerp(CYAN, 0.1)
        mat.current.emissiveIntensity = selected ? 1.6 : 1.0
        mat.current.color.set('#1a110c')
      }
    }
    if (ring.current) {
      ring.current.rotation.z += dt * 2
      ring.current.position.y = 0.3 + ((time * 1.5) % curH.current)
    }
    const since = now - fixAt.current
    if (shield.current) {
      const s = since < 1.2 ? THREE.MathUtils.smoothstep(since, 0, 1.2) * (1 + Math.sin(since * 8) * 0.08 * (1.2 - since)) : 1
      shield.current.scale.setScalar(Math.max(0.0001, s))
    }
    if (wire.current) wire.current.rotation.y += dt * 0.2
    if (shock.current) {
      const m = shock.current.material as THREE.MeshBasicMaterial
      if (since < 1.5) {
        shock.current.visible = true
        shock.current.scale.setScalar(1 + since * 12)
        m.opacity = 1 - since / 1.5
      } else shock.current.visible = false
    }
    if (flash.current) flash.current.intensity = since < 1 ? (1 - since) * 200 : 0
  })

  const r = 1.2
  const shieldR = 1
  const shieldScale: [number, number, number] = [2.3, h + 1.4, 2.3]
  return (
    <group position={pos}>
      <mesh
        ref={body}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(t.name)
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <boxGeometry args={[r * 1.4, 1, r * 1.4]} />
        <meshStandardMaterial ref={mat} color="#1a110c" emissive={t.rls ? CYAN : RED} emissiveMap={tex} metalness={0.4} roughness={0.5} />
      </mesh>
      {selected && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.05}>
          <ringGeometry args={[1.5, 1.8, 48]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
        </mesh>
      )}
      {!t.rls && (
        <mesh ref={ring} rotation-x={-Math.PI / 2}>
          <torusGeometry args={[1.6, 0.06, 8, 48]} />
          <meshBasicMaterial color="#ff2222" toneMapped={false} />
        </mesh>
      )}
      {t.rls && (
        <group ref={shield}>
          <mesh scale={shieldScale}>
            <sphereGeometry args={[shieldR, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial color="#ffe2bd" transparent opacity={0.07} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={wire} scale={shieldScale}>
            <sphereGeometry args={[shieldR * 1.01, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial color="#ffe2bd" wireframe transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      )}
      <mesh ref={shock} rotation-x={-Math.PI / 2} position-y={0.2} visible={false}>
        <ringGeometry args={[0.9, 1, 64]} />
        <meshBasicMaterial color="#ffe2bd" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight ref={flash} position-y={h / 2} color="#ffe2bd" intensity={0} distance={20} />
      <Html position={[0, h + 0.9, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className={'tlabel' + (t.rls ? '' : ' off') + (selected ? ' sel' : '')}>
          {t.name}
          {!t.rls && <b> RLS OFF</b>}
        </div>
      </Html>
    </group>
  )
}

function Bridge({ a, b, ha, hb }: { a: THREE.Vector3; b: THREE.Vector3; ha: number; hb: number }) {
  const curve = useMemo(() => {
    const s = a.clone().setY(Math.min(ha, 3))
    const e = b.clone().setY(Math.min(hb, 3))
    const mid = s.clone().add(e).multiplyScalar(0.5).setY(Math.max(s.y, e.y) + 3)
    return new THREE.QuadraticBezierCurve3(s, mid, e)
  }, [a, b, ha, hb])
  const pts = useMemo(() => curve.getPoints(32), [curve])
  const dot = useRef<THREE.Mesh>(null)
  const off = useMemo(() => Math.random(), [])
  useFrame(({ clock }) => {
    if (dot.current) dot.current.position.copy(curve.getPoint((clock.elapsedTime * 0.35 + off) % 1))
  })
  return (
    <group>
      <Line points={pts} color="#ff7a2f" lineWidth={2} transparent opacity={0.7} toneMapped={false} />
      <mesh ref={dot}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  )
}

function Visitors({ visitors, pos, h }: { visitors: Visitor[]; pos: THREE.Vector3; h: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 0.4
  })
  return (
    <group position={pos} ref={g}>
      {visitors.slice(-40).map((v, i, arr) => {
        const a = (i / Math.max(1, arr.length)) * Math.PI * 2
        const r = 2.4 + (i % 3) * 0.5
        const y = 1 + ((i * 1.7) % Math.max(1, h))
        return (
          <group key={v.id} position={[Math.cos(a) * r, y, Math.sin(a) * r]}>
            <mesh>
              <sphereGeometry args={[0.18, 10, 10]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
            <Html center position={[0, 0.45, 0]} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
              <div className="vlabel">
                {v.emoji} {v.name}
              </div>
            </Html>
          </group>
        )
      })}
    </group>
  )
}

function SkyBeam({ beam, pos }: { beam: Beam; pos: THREE.Vector3 }) {
  const m = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (!m.current) return
    const k = (Date.now() - beam.t) / 2500
    const mat = m.current.material as THREE.MeshBasicMaterial
    m.current.visible = k < 1
    mat.opacity = Math.max(0, 1 - k)
    m.current.scale.x = m.current.scale.z = 1 + k * 2
  })
  return (
    <mesh ref={m} position={[pos.x, 30, pos.z]}>
      <cylinderGeometry args={[0.25, 0.6, 60, 12, 1, true]} />
      <meshBasicMaterial color="#fff2b0" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

function DistrictTower({ d, i }: { d: District; i: number }) {
  const ref = useRef<THREE.Group>(null)
  const h = 4 + Math.min(10, d.amount_cents / 200)
  const a = i * 0.7 + 0.3
  const r = 24 + (i % 3) * 2
  useFrame((_, dt) => {
    if (ref.current) ref.current.scale.y = Math.min(1, ref.current.scale.y + dt * 0.6)
  })
  return (
    <group position={[Math.cos(a) * r, 0, Math.sin(a) * r]}>
      <group ref={ref} scale={[1, 0.001, 1]}>
        <mesh position-y={h / 2}>
          <boxGeometry args={[1.6, h, 1.6]} />
          <meshStandardMaterial color="#3a2a00" emissive="#ffb800" emissiveIntensity={0.9} emissiveMap={getWindowTex()} />
        </mesh>
      </group>
      <Html position={[0, h + 0.8, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="tlabel gold">★ {d.sponsor_name}</div>
      </Html>
    </group>
  )
}

function CameraRig({ target }: { target: THREE.Vector3 | null }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.Camera; controls: { target: THREE.Vector3; update: () => void } | null }
  const since = useRef(0)
  useEffect(() => {
    since.current = 0
  }, [target])
  useFrame((_, dt) => {
    if (!target || !controls) return
    since.current += dt
    if (since.current > 1.8) return
    const k = Math.min(1, dt * 3)
    controls.target.lerp(target.clone().multiplyScalar(0.45).setY(4), k)
    const dir = camera.position.clone().sub(controls.target).setY(0).normalize()
    const goal = target.clone().add(dir.multiplyScalar(30)).setY(17)
    camera.position.lerp(goal, k * 0.7)
    controls.update()
  })
  return null
}

// Scenery only: a dim, unlabeled skyline in the distance. Every labeled tower is a real table.
function Skyline() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 170
  useEffect(() => {
    if (!ref.current) return
    const d = new THREE.Object3D()
    for (let i = 0; i < N; i++) {
      const ang = i * 2.39996
      const r = 34 + ((i * 37) % 40)
      const h = 1.5 + ((i * 53) % 95) / 10
      const w = 1.2 + ((i * 17) % 20) / 10
      d.position.set(Math.cos(ang) * r, h / 2, Math.sin(ang) * r)
      d.scale.set(w, h, w)
      d.updateMatrix()
      ref.current.setMatrixAt(i, d.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} raycast={() => null}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#1a110c" emissive="#ff9a4a" emissiveIntensity={0.4} emissiveMap={getWindowTex()} roughness={0.6} metalness={0.3} />
    </instancedMesh>
  )
}

function HorizonGlow() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    gr.addColorStop(0, 'rgba(255,205,150,1)')
    gr.addColorStop(0.22, 'rgba(255,140,70,0.6)')
    gr.addColorStop(0.6, 'rgba(150,65,28,0.2)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(c)
  }, [])
  return (
    <sprite position={[75, 5, -35]} scale={[170, 70, 1]}>
      <spriteMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} toneMapped={false} />
    </sprite>
  )
}

export default function CityScene({ city, visitors, districts, selected, onSelect, beams }: Props) {
  const pos = useMemo(() => layout(city.tables), [city.tables.map((t) => t.name).join(',')])
  const heights = new Map(city.tables.map((t) => [t.name, towerHeight(t, visitors.length)]))
  const bloom = typeof window !== 'undefined' && window.innerWidth >= 900
  const selPos = selected ? pos.get(selected) ?? null : null
  const vPos = pos.get('visitors') ?? new THREE.Vector3()
  return (
    <Canvas camera={{ position: [0, 22, 46], fov: 50 }} dpr={[1, bloom ? 2 : 1.5]} onPointerMissed={() => {}}>
      <color attach="background" args={['#140d0a']} />
      <fog attach="fog" args={['#1c110b', 40, 125]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[10, 20, 5]} intensity={0.4} color="#ffc9a0" />
      <Stars radius={90} depth={40} count={bloom ? 4000 : 1500} factor={4} fade speed={0.5} />
      <HorizonGlow />
      <Skyline />
      <Grid args={[120, 120]} cellSize={1} cellColor="#2b1b13" sectionSize={6} sectionColor="#8a5230" fadeDistance={70} infiniteGrid position-y={0} />
      {city.fks.map((f, i) => {
        const a = pos.get(f.from)
        const b = pos.get(f.to)
        if (!a || !b) return null
        return <Bridge key={i} a={a} b={b} ha={heights.get(f.from) ?? 3} hb={heights.get(f.to) ?? 3} />
      })}
      {city.tables.map((t) => (
        <Tower key={t.name} t={t} pos={pos.get(t.name)!} h={heights.get(t.name)!} selected={selected === t.name} onSelect={onSelect} />
      ))}
      <Visitors visitors={visitors} pos={vPos} h={heights.get('visitors') ?? 4} />
      {beams.map((b) => (
        <SkyBeam key={b.id} beam={b} pos={vPos} />
      ))}
      {districts.map((d, i) => (
        <DistrictTower key={d.id} d={d} i={i} />
      ))}
      <OrbitControls makeDefault autoRotate autoRotateSpeed={0.4} enableDamping maxPolarAngle={Math.PI / 2.1} minDistance={6} maxDistance={95} />
      <CameraRig target={selPos} />
      {bloom && (
        <EffectComposer>
          <Bloom intensity={1.1} luminanceThreshold={0.2} luminanceSmoothing={0.3} mipmapBlur />
        </EffectComposer>
      )}
    </Canvas>
  )
}
