import './styles.css'
import * as THREE from 'three'


import vertexShader from './shaders/vertex.glsl'
import fragmentShader from './shaders/fragment.glsl'
import { GPUTrailTexture } from './GPUTrailTexture'



class ThreeScene {
  constructor() {
    this.scene = new THREE.Scene()

    this.width = window.innerWidth
    this.height = window.innerHeight

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    this.renderer.setSize(this.width, this.height)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    document.body.appendChild(this.renderer.domElement)

    // Use orthographic camera for full screen coverage
    this.aspect = this.width / this.height
    this.camera = new THREE.OrthographicCamera(-this.aspect, this.aspect, 1, -1, 0.1, 1000)
    this.camera.position.z = 1

    this.textureLoader = new THREE.TextureLoader()

    // Initialize GPU Trail Texture
    this.trailTexture = new GPUTrailTexture({
      size: 512,
      strength: 0.3,
      radius: 0.06,
      decay: .8,
      aspect: this.aspect
    })

    this.addObjects()
    this.resize()
    this.render()
    this.handleResize()
    this.handleEvents()
  }


  addObjects() {
    this.uniforms = {
      touchTexture: { value: this.trailTexture.texture }
    }

    // Simple plane geometry - no need for high subdivision
    this.geometry = new THREE.PlaneGeometry(this.aspect * 2, 2)

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader
    })

    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.scene.add(this.mesh)
  }

  resize() {
    this.width = window.innerWidth
    this.height = window.innerHeight
    this.renderer.setSize(this.width, this.height)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    // Update aspect ratio
    const newAspect = this.width / this.height
    this.aspect = newAspect

    // Update orthographic camera frustum
    this.camera.left = -newAspect
    this.camera.right = newAspect
    this.camera.top = 1
    this.camera.bottom = -1
    this.camera.updateProjectionMatrix()

    // Update main mesh geometry
    if (this.mesh) {
      this.scene.remove(this.mesh)
      this.geometry.dispose()
      this.geometry = new THREE.PlaneGeometry(newAspect * 2, 2)
      this.mesh = new THREE.Mesh(this.geometry, this.material)
      this.scene.add(this.mesh)
    }

    // Update trail texture aspect so GPU shader positions match the viewport
    if (this.trailTexture && typeof this.trailTexture.setAspect === 'function') {
      this.trailTexture.setAspect(this.aspect)
    }
  }

  handleEvents() {
    // Convert pointer coordinates to normalized UV space (0..1)
    const onPointerMove = (e) => {
      const rect = this.renderer.domElement.getBoundingClientRect()
      const x = (e.clientX - rect.left) / rect.width
      const y = 1 - ((e.clientY - rect.top) / rect.height)

      // Clamp to [0,1]
      const nx = Math.max(0, Math.min(1, x))
      const ny = Math.max(0, Math.min(1, y))

      if (this.trailTexture && typeof this.trailTexture.updateMouse === 'function') {
        this.trailTexture.updateMouse(nx, ny)
      }
    }

    // Listen on the canvas so coordinates map to the renderer size
    const canvas = this.renderer.domElement
    canvas.addEventListener('pointermove', onPointerMove, { passive: true })
    // Also update on pointerdown to avoid missing the first movement
    canvas.addEventListener('pointerdown', onPointerMove, { passive: true })

    // Pointer leave/enter: disable trail while pointer is outside canvas
    const onPointerEnter = () => {
      if (this.trailTexture && typeof this.trailTexture.setActive === 'function') {
        this.trailTexture.setActive(true)
      }
    }
    const onPointerLeave = () => {
      if (this.trailTexture && typeof this.trailTexture.setActive === 'function') {
        this.trailTexture.setActive(false)
      }
    }
    canvas.addEventListener('pointerenter', onPointerEnter)
    canvas.addEventListener('pointerleave', onPointerLeave)

    // Window blur/focus: also disable trail when window is unfocused
    window.addEventListener('blur', () => {
      if (this.trailTexture && typeof this.trailTexture.setActive === 'function') {
        this.trailTexture.setActive(false)
      }
    })
    window.addEventListener('focus', () => {
      if (this.trailTexture && typeof this.trailTexture.setActive === 'function') {
        this.trailTexture.setActive(true)
      }
    })
  }

  handleResize() {
    window.addEventListener('resize', () => {
      this.resize()
    }, false)
  }

  render() {
    const render = () => {
      requestAnimationFrame(render)

      // Update trail texture
      this.trailTexture.update(this.renderer)

      // Update main material with current trail texture
      this.uniforms.touchTexture.value = this.trailTexture.texture

      // Render main scene
      this.renderer.setRenderTarget(null)
      this.renderer.render(this.scene, this.camera)
    }
    render()
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new ThreeScene()
})