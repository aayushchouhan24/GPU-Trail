# GPUTrailTexture

A high-performance GPU-based trail texture library for Three.js that creates smooth, lag-free mouse trails using WebGL framebuffers.

## Features

- ✅ **Ultra-fast GPU rendering** - No CPU canvas operations
- ✅ **Smooth trails** - No gaps or lumps
- ✅ **Perfect circles** - Aspect ratio corrected
- ✅ **Customizable parameters** - Strength, radius, decay
- ✅ **Memory efficient** - Uses WebGL framebuffers
- ✅ **Easy integration** - Simple API

## Installation

```javascript
import { GPUTrailTexture } from './GPUTrailTexture.js'
```

## Basic Usage

```javascript
import * as THREE from 'three'
import { GPUTrailTexture } from './GPUTrailTexture.js'

// Create renderer
const renderer = new THREE.WebGLRenderer()

// Initialize trail texture
const trailTexture = new GPUTrailTexture({
  size: 512,        // Texture resolution
  strength: 0.3,    // Trail intensity
  radius: 0.06,     // Trail radius
  decay: 0.992,     // Trail fade rate (0-1)
  aspect: 1.77      // Screen aspect ratio
})

// In your mouse event handler
window.addEventListener('pointermove', (event) => {
  const x = event.clientX / window.innerWidth
  const y = 1.0 - (event.clientY / window.innerHeight)
  
  trailTexture.updateMouse(x, y)
})

// In your render loop
function animate() {
  // Update trail texture
  trailTexture.update(renderer)
  
  // Use the trail texture in your material
  yourMaterial.uniforms.trailTexture.value = trailTexture.texture
  
  // Render your scene
  renderer.setRenderTarget(null)
  renderer.render(scene, camera)
  
  requestAnimationFrame(animate)
}
```

## Constructor Options

```javascript
const trailTexture = new GPUTrailTexture({
  size: 512,        // Texture resolution (default: 512)
  strength: 0.3,    // Trail strength 0-1 (default: 0.3)
  radius: 0.06,     // Trail radius 0-1 (default: 0.06)
  decay: 0.992,     // Trail decay 0-1 (default: 0.992)
  aspect: 1.77      // Aspect ratio (default: 1.0)
})
```

## API Methods

### `updateMouse(x, y)`
Update mouse position with normalized coordinates (0-1).

```javascript
trailTexture.updateMouse(0.5, 0.5) // Center of screen
```

### `update(renderer)`
Update the trail texture using the Three.js renderer.

```javascript
trailTexture.update(renderer)
```

### `setAspect(aspect)`
Update aspect ratio for window resize.

```javascript
window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight
  trailTexture.setAspect(aspect)
})
```

### `setParams({ strength, radius, decay })`
Update trail parameters dynamically.

```javascript
trailTexture.setParams({
  strength: 0.5,
  radius: 0.1,
  decay: 0.99
})
```

### `clear(renderer)`
Clear all trails.

```javascript
trailTexture.clear(renderer)
```

### `dispose()`
Clean up resources.

```javascript
trailTexture.dispose()
```

## Properties

### `texture`
Get the current trail texture for use in materials.

```javascript
const currentTexture = trailTexture.texture
```

## Complete Example

```javascript
import './styles.css'
import * as THREE from 'three'
import { GPUTrailTexture } from './GPUTrailTexture.js'

class TrailDemo {
  constructor() {
    this.setupThree()
    this.setupTrails()
    this.setupScene()
    this.setupEvents()
    this.render()
  }

  setupThree() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    document.body.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    
    const aspect = window.innerWidth / window.innerHeight
    this.camera = new THREE.OrthographicCamera(-aspect, aspect, 1, -1, 0.1, 1000)
    this.camera.position.z = 1
  }

  setupTrails() {
    this.trailTexture = new GPUTrailTexture({
      size: 512,
      strength: 0.4,
      radius: 0.08,
      decay: 0.99,
      aspect: window.innerWidth / window.innerHeight
    })
  }

  setupScene() {
    const geometry = new THREE.PlaneGeometry(2, 2)
    const material = new THREE.ShaderMaterial({
      uniforms: {
        trailTexture: { value: this.trailTexture.texture }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D trailTexture;
        varying vec2 vUv;
        void main() {
          vec4 trail = texture2D(trailTexture, vUv);
          gl_FragColor = vec4(trail.rgb, 1.0);
        }
      `
    })

    this.mesh = new THREE.Mesh(geometry, material)
    this.scene.add(this.mesh)
  }

  setupEvents() {
    window.addEventListener('pointermove', (event) => {
      const x = event.clientX / window.innerWidth
      const y = 1.0 - (event.clientY / window.innerHeight)
      this.trailTexture.updateMouse(x, y)
    })

    window.addEventListener('resize', () => {
      const aspect = window.innerWidth / window.innerHeight
      this.camera.left = -aspect
      this.camera.right = aspect
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(window.innerWidth, window.innerHeight)
      this.trailTexture.setAspect(aspect)
    })
  }

  render() {
    const animate = () => {
      requestAnimationFrame(animate)

      this.trailTexture.update(this.renderer)
      this.mesh.material.uniforms.trailTexture.value = this.trailTexture.texture

      this.renderer.setRenderTarget(null)
      this.renderer.render(this.scene, this.camera)
    }
    animate()
  }
}

new TrailDemo()
```

## Performance Tips

- Use power-of-2 texture sizes (256, 512, 1024)
- Keep decay close to 1.0 for longer trails (0.99+)
- Lower radius values = better performance
- Consider reducing size on mobile devices

## Browser Support

Requires WebGL support with:
- Floating point textures
- Multiple render targets
- Fragment shaders

Supported in all modern browsers (Chrome, Firefox, Safari, Edge).
