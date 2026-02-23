import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  OrbitControls,
  useAnimations,
  useFBX,
  useProgress,
} from '@react-three/drei'
import './App.css'

const assetPath = (file) => `${import.meta.env.BASE_URL}${file}`

const MODEL_OPTIONS = [
  { key: 'robot', label: 'Robot' },
  { key: 'original', label: 'Original Bot' },
]

const ANIMATIONS_BY_MODEL = {
  robot: [
    { key: 'idle', label: 'Idle' },
    { key: 'dance', label: 'Dance' },
    { key: 'dance2', label: 'Dance 2' },
    { key: 'wave', label: 'Wave' },
    { key: 'fight', label: 'Fight' },
    { key: 'die', label: 'Die' },
  ],
  original: [
    { key: 'idle', label: 'Idle' },
    { key: 'happy', label: 'Happy' },
    { key: 'walking', label: 'Walking' },
  ],
}

const ROBOT_ONE_SHOT = new Set(['die'])
const NO_ONE_SHOT = new Set()
const HIDDEN_ORIGINAL_OBJECTS = new Set(['Icosphere'])

function cloneNamedClip(clip, clipName) {
  if (!clip) return null
  const cloned = clip.clone()
  cloned.name = clipName
  return cloned
}

function Preloader() {
  const { active, progress, loaded, total, item } = useProgress()
  const displayProgress = Math.min(100, Math.round(progress))
  const filename = item ? item.split('/').pop() : ''

  return (
    <div
      className={`preloader ${active ? 'visible' : ''}`}
      aria-busy={active}
      aria-live="polite"
      role="status"
    >
      <div className="preloader-card">
        <p className="preloader-title">Loading 3D Assets</p>
        <p className="preloader-value">{displayProgress}%</p>
        <div className="preloader-track">
          <span
            className="preloader-fill"
            style={{ transform: `scaleX(${displayProgress / 100})` }}
          />
        </div>
        <p className="preloader-meta">
          {loaded}/{total || '?'} {filename ? `• ${filename}` : ''}
        </p>
      </div>
    </div>
  )
}

function AnimatedCharacter({
  model,
  clips,
  activeAnimation,
  oneShotKeys,
  hiddenObjectNames = NO_ONE_SHOT,
  position,
  scale,
}) {
  const groupRef = useRef(null)
  const { actions } = useAnimations(clips, groupRef)

  useEffect(() => {
    if (!actions) return

    const selectedAnimation = activeAnimation ?? 'idle'
    const current =
      actions[selectedAnimation] ?? actions.idle ?? Object.values(actions)[0]
    if (!current) return

    for (const action of Object.values(actions)) {
      if (action !== current) {
        action.fadeOut(0.25)
      }
    }

    current.reset()

    if (oneShotKeys.has(selectedAnimation)) {
      current.setLoop(THREE.LoopOnce, 1)
    } else {
      current.setLoop(THREE.LoopRepeat, Infinity)
    }

    current.fadeIn(0.25).play()
  }, [actions, activeAnimation, oneShotKeys])

  useEffect(() => {
    model.traverse((child) => {
      if (hiddenObjectNames.has(child.name)) {
        child.visible = false
      }

      if (child.isMesh) {
        child.castShadow = true
        child.receiveShadow = true
        child.frustumCulled = false
      }
    })
  }, [model, hiddenObjectNames])

  return (
    <group ref={groupRef} position={position} scale={scale}>
      <primitive object={model} />
    </group>
  )
}

function RobotCharacter({ activeAnimation }) {
  const robot = useFBX(assetPath('Robot.fbx'))
  const dance = useFBX(assetPath('Dance.fbx'))
  const dance2 = useFBX(assetPath('Dance2.fbx'))
  const wave = useFBX(assetPath('Wave.fbx'))
  const fight = useFBX(assetPath('Fight.fbx'))
  const die = useFBX(assetPath('Die.fbx'))

  const clips = useMemo(
    () =>
      [
        cloneNamedClip(robot?.animations?.[0], 'idle'),
        cloneNamedClip(dance?.animations?.[0], 'dance'),
        cloneNamedClip(dance2?.animations?.[0], 'dance2'),
        cloneNamedClip(wave?.animations?.[0], 'wave'),
        cloneNamedClip(fight?.animations?.[0], 'fight'),
        cloneNamedClip(die?.animations?.[0], 'die'),
      ].filter(Boolean),
    [robot, dance, dance2, wave, fight, die],
  )

  return (
    <AnimatedCharacter
      model={robot}
      clips={clips}
      activeAnimation={activeAnimation}
      oneShotKeys={ROBOT_ONE_SHOT}
      hiddenObjectNames={NO_ONE_SHOT}
      position={[0, -1.02, 0]}
      scale={0.0115}
    />
  )
}

function OriginalCharacter({ activeAnimation }) {
  const robot = useFBX(assetPath('originalBot/OriginalRobotTPose.fbx'))
  const idle = useFBX(assetPath('originalBot/Idle.fbx'))
  const happy = useFBX(assetPath('originalBot/Happy.fbx'))
  const walking = useFBX(assetPath('originalBot/Walking.fbx'))

  const clips = useMemo(
    () =>
      [
        cloneNamedClip(idle?.animations?.[0], 'idle'),
        cloneNamedClip(happy?.animations?.[0], 'happy'),
        cloneNamedClip(walking?.animations?.[0], 'walking'),
      ].filter(Boolean),
    [idle, happy, walking],
  )

  return (
    <AnimatedCharacter
      model={robot}
      clips={clips}
      activeAnimation={activeAnimation}
      oneShotKeys={NO_ONE_SHOT}
      hiddenObjectNames={HIDDEN_ORIGINAL_OBJECTS}
      position={[0, -1.02, 0]}
      scale={0.0025}
    />
  )
}

function Scene({ activeModel, activeAnimation }) {
  const isOriginal = activeModel === 'original'

  return (
    <Canvas camera={{ position: [0, 1.2, 3.5], fov: 40 }} shadows>
      <color attach="background" args={['#d2e0f3']} />
      <fog attach="fog" args={['#d2e0f3', 7.5, 15]} />
      <hemisphereLight intensity={0.65} groundColor="#b6c1d9" />
      <directionalLight
        castShadow
        intensity={1.25}
        position={[4.5, 8, 3]}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <Suspense fallback={null}>
        <Environment preset="city" />
        {isOriginal ? (
          <OriginalCharacter activeAnimation={activeAnimation} />
        ) : (
          <RobotCharacter activeAnimation={activeAnimation} />
        )}
        <ContactShadows
          position={[0, isOriginal ? -1 : -1.01, 0]}
          opacity={0.34}
          scale={6.5}
          blur={2.4}
          far={5}
        />
      </Suspense>
      <OrbitControls
        enablePan={false}
        target={[0, isOriginal ? -0.1 : -0.15, 0]}
        minDistance={2.25}
        maxDistance={5.5}
      />
    </Canvas>
  )
}

function App() {
  const [activeModel, setActiveModel] = useState('robot')
  const [selectedAnimations, setSelectedAnimations] = useState({
    robot: null,
    original: null,
  })

  const activeAnimation = selectedAnimations[activeModel]
  const animationOptions = ANIMATIONS_BY_MODEL[activeModel]

  const toggleAnimation = (animationKey) => {
    setSelectedAnimations((current) => ({
      ...current,
      [activeModel]:
        current[activeModel] === animationKey ? null : animationKey,
    }))
  }

  return (
    <main className="app">
      <div className="scene">
        <Scene activeModel={activeModel} activeAnimation={activeAnimation} />
      </div>
      <Preloader />
      <div className="glass-panel models">
        {MODEL_OPTIONS.map((modelOption) => (
          <button
            key={modelOption.key}
            className={`glass-button ${
              activeModel === modelOption.key ? 'active' : ''
            }`}
            onClick={() => setActiveModel(modelOption.key)}
            type="button"
          >
            {modelOption.label}
          </button>
        ))}
      </div>
      <div className="glass-panel animations">
        {animationOptions.map((animation) => (
          <button
            key={animation.key}
            className={`glass-button ${
              activeAnimation === animation.key ? 'active' : ''
            }`}
            onClick={() => toggleAnimation(animation.key)}
            type="button"
          >
            {animation.label}
          </button>
        ))}
      </div>
    </main>
  )
}

useFBX.preload(assetPath('Robot.fbx'))
useFBX.preload(assetPath('Dance.fbx'))
useFBX.preload(assetPath('Dance2.fbx'))
useFBX.preload(assetPath('Wave.fbx'))
useFBX.preload(assetPath('Fight.fbx'))
useFBX.preload(assetPath('Die.fbx'))
useFBX.preload(assetPath('originalBot/OriginalRobotTPose.fbx'))
useFBX.preload(assetPath('originalBot/Idle.fbx'))
useFBX.preload(assetPath('originalBot/Happy.fbx'))
useFBX.preload(assetPath('originalBot/Walking.fbx'))

export default App
