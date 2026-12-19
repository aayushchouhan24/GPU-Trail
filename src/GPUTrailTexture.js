import * as THREE from 'three'

export class GPUTrailTexture {
  constructor({
    size = 512,
    strength = 0.3,
    radius = 0.06,
    decay = 0.992,
    aspect = 1.0
  } = {}) {
    this.size = size
    this.strength = strength
    this.radius = radius
    this.decay = decay
    this.aspect = aspect

    this.mouse = new THREE.Vector2()
    this.prevMouse = new THREE.Vector2()
    this.mouseVelocity = new THREE.Vector2()
    this.firstMouseMove = true

    this.setupFBOs()
    this.setupMaterial()
    this.setupScene()
  }

  setupFBOs() {
    const options = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.FloatType,
      depthBuffer: false,
      stencilBuffer: false
    }
    // Create square render targets to avoid stretching
    this.trailFBO1 = new THREE.WebGLRenderTarget(this.size, this.size, options)
    this.trailFBO2 = new THREE.WebGLRenderTarget(this.size, this.size, options)
  }

  setupMaterial() {
    this.trailMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uMouse: { value: new THREE.Vector2() },
        uPrevMouse: { value: new THREE.Vector2() },
        uMouseSpeed: { value: 0 },
        uIntensity: { value: 0 },
        uActive: { value: 0 },
        uStrength: { value: this.strength },
        uRadius: { value: this.radius },
        uDecay: { value: this.decay },
        uAspect: { value: this.aspect }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uMouse;
        uniform vec2 uPrevMouse;
        uniform float uMouseSpeed;
        uniform float uIntensity;
        uniform float uActive;
        uniform float uStrength;
        uniform float uRadius;
        uniform float uDecay;
        uniform float uAspect;
        varying vec2 vUv;

        void main() {
          vec4 color = texture2D(tDiffuse, vUv);
          
          // Decay existing trails
          color.rgb *= uDecay;
          
          // Only add trail when active (pointer is inside) and there's movement
          if (uActive > 0.5 && uMouseSpeed > 0.001) {
            // Create smooth continuous line
            vec2 pixelPos = vUv;
            
            // Adjust for aspect ratio
            pixelPos.x *= uAspect;
            vec2 adjustedMouse = vec2(uMouse.x * uAspect, uMouse.y);
            vec2 adjustedPrevMouse = vec2(uPrevMouse.x * uAspect, uPrevMouse.y);
            
            // Distance from point to line segment
            vec2 lineDir = adjustedMouse - adjustedPrevMouse;
            vec2 toPixel = pixelPos - adjustedPrevMouse;
            
            float lineLength = length(lineDir);
            if (lineLength > 0.0) {
              lineDir /= lineLength;
              float proj = clamp(dot(toPixel, lineDir), 0.0, lineLength);
              vec2 closestPoint = adjustedPrevMouse + lineDir * proj;
              float dist = length(pixelPos - closestPoint);
              
              // Smooth falloff
              float influence = exp(-dist * dist / (uRadius * uRadius * 2.0));
              color.rgb += influence * uIntensity;
            }
          }
          
          gl_FragColor = color;
        }
      `
    })
  }

  setupScene() {
    this.trailQuad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      this.trailMaterial
    )

    this.trailScene = new THREE.Scene()
    this.trailScene.add(this.trailQuad)
    this.trailCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  }

  /**
   * Update mouse position
   * @param {number} x - normalized x position (0-1)
   * @param {number} y - normalized y position (0-1)
   */
  updateMouse(x, y) {
    this.prevMouse.copy(this.mouse)
    this.mouse.set(x, y)

    // Skip trail drawing on first mouse movement to avoid line from (0,0)
    if (this.firstMouseMove) {
      this.prevMouse.copy(this.mouse)
      this.firstMouseMove = false
    }

    this.mouseVelocity.subVectors(this.mouse, this.prevMouse)
    const mouseSpeed = this.mouseVelocity.length()
    const intensity = this.strength * (mouseSpeed * 5.0 + 0.1)

    this.trailMaterial.uniforms.uMouse.value.copy(this.mouse)
    this.trailMaterial.uniforms.uPrevMouse.value.copy(this.prevMouse)
    this.trailMaterial.uniforms.uMouseSpeed.value = mouseSpeed
    this.trailMaterial.uniforms.uIntensity.value = intensity
    // mark active when we receive a mouse update
    this.trailMaterial.uniforms.uActive.value = 1
  }

  /**
   * Enable/disable adding new trail strokes (used when pointer leaves canvas or window blurs)
   * @param {boolean} active
   */
  setActive(active) {
    this.trailMaterial.uniforms.uActive.value = active ? 1 : 0
    if (!active) {
      // also reset first mouse move so re-entry doesn't create a long line
      this.firstMouseMove = true
    }
  }

  /**
   * Update trail texture using ping-pong rendering
   * @param {THREE.WebGLRenderer} renderer - Three.js renderer
   */
  update(renderer) {
    // Ping-pong between FBOs for trail updating
    this.trailMaterial.uniforms.tDiffuse.value = this.trailFBO2.texture
    renderer.setRenderTarget(this.trailFBO1)
    renderer.render(this.trailScene, this.trailCamera)

    // Swap FBOs
    const temp = this.trailFBO1
    this.trailFBO1 = this.trailFBO2
    this.trailFBO2 = temp
  }

  /**
   * Get the current trail texture
   * @returns {THREE.Texture} Current trail texture
   */
  get texture() {
    return this.trailFBO1.texture
  }

  /**
   * Update aspect ratio
   * @param {number} aspect - New aspect ratio
   */
  setAspect(aspect) {
    this.aspect = aspect
    this.trailMaterial.uniforms.uAspect.value = aspect
  }

  /**
   * Update trail parameters
   * @param {Object} params - Trail parameters
   * @param {number} params.strength - Trail strength
   * @param {number} params.radius - Trail radius
   * @param {number} params.decay - Trail decay rate
   */
  setParams({ strength, radius, decay } = {}) {
    if (strength !== undefined) {
      this.strength = strength
      this.trailMaterial.uniforms.uStrength.value = strength
    }
    if (radius !== undefined) {
      this.radius = radius
      this.trailMaterial.uniforms.uRadius.value = radius
    }
    if (decay !== undefined) {
      this.decay = decay
      this.trailMaterial.uniforms.uDecay.value = decay
    }
  }

  /**
   * Clear all trails
   * @param {THREE.WebGLRenderer} renderer - Three.js renderer
   */
  clear(renderer) {
    renderer.setRenderTarget(this.trailFBO1)
    renderer.clear()
    renderer.setRenderTarget(this.trailFBO2)
    renderer.clear()
    // Reset first mouse movement flag
    this.firstMouseMove = true
  }

  /**
   * Dispose of resources
   */
  dispose() {
    this.trailFBO1.dispose()
    this.trailFBO2.dispose()
    this.trailMaterial.dispose()
    this.trailQuad.geometry.dispose()
  }
}
