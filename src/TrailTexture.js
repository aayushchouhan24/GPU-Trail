import * as THREE from 'three'

function smoothAverage(current, measurement, smoothing = 0.9) {
    return measurement * smoothing + current * (1.0 - smoothing)
}

const easeCircleOut = (x) => Math.sqrt(1 - Math.pow(x - 1, 2))

export class TrailTexture {
    constructor({
        size = 64,
        aspectRatio = 1,
        maxAge = 750,
        radius = 0.2,
        intensity = 0.2,
        interpolate = 0,
        smoothing = 0,
        minForce = 0.3,
        velocityEffect = false,
        blend = 'screen',
        ease = easeCircleOut,
    } = {}) {
        this.size = size
        this.aspectRatio = aspectRatio
        this.maxAge = maxAge
        this.radius = radius
        this.intensity = intensity
        this.ease = ease
        this.interpolate = interpolate
        this.smoothing = smoothing
        this.minForce = minForce
        this.blend = blend
        this.velocityEffect = velocityEffect

        this.trail = []
        this.force = 0
        this.lastUpdate = performance.now()
        this.frameId = null

        this.maxPoints = 500 // Reduced from 1000 for better performance
        this.pointDistanceThreshold = 0.015 // Slightly increased to reduce points

        this.initTexture()
    }

    initTexture() {
        this.canvas = document.createElement('canvas')
        // Set canvas dimensions based on aspect ratio
        if (this.aspectRatio >= 1) {
            this.canvas.width = this.size * this.aspectRatio
            this.canvas.height = this.size
        } else {
            this.canvas.width = this.size
            this.canvas.height = this.size / this.aspectRatio
        }
        
        this.ctx = this.canvas.getContext('2d')
        this.ctx.fillStyle = 'black'
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)

        this.texture = new THREE.Texture(this.canvas)
        this.canvas.id = 'touchTexture'
        this.canvas.style.width = `${this.canvas.width}px`
        this.canvas.style.height = `${this.canvas.height}px`
    }

    update(delta) {
        if (!this.frameId) {
            this.frameId = requestAnimationFrame(() => {
                const now = performance.now()
                const timeDiff = now - this.lastUpdate
                
                // Only update if enough time has passed (throttle updates)
                if (timeDiff > 16) { // ~60fps max
                    this.clear()
                    
                    let i = this.trail.length
                    while (i--) {
                        const point = this.trail[i]
                        point.age += timeDiff
                        if (point.age > this.maxAge) {
                            this.trail.splice(i, 1)
                        } else {
                            this.drawTouch(point)
                        }
                    }

                    if (this.texture) {
                        this.texture.needsUpdate = true
                    }

                    this.lastUpdate = now
                }
                this.frameId = null
            })
        }
    }

    clear() {
        if (this.ctx) {
            this.ctx.globalCompositeOperation = 'source-over'
            this.ctx.fillStyle = 'black'
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
        }
    }

    addTouch(point) {
        const last = this.trail[this.trail.length - 1]
        const now = performance.now()

        if (last) {
            const dx = last.x - point.x
            const dy = last.y - point.y
            const distance = Math.sqrt(dx * dx + dy * dy)
            
            if (distance < this.pointDistanceThreshold) {
                return
            }

            const force = Math.max(this.minForce, Math.min(distance * 100, 1))
            this.force = smoothAverage(force, this.force, this.smoothing)

            if (this.interpolate && distance > 0.03) { // Increased threshold for less interpolation
                const lines = Math.min(Math.ceil(distance / 0.03), 3) // Reduced max lines from 5 to 3
                if (lines > 1) {
                    for (let i = 1; i < lines; i++) {
                        if (this.trail.length >= this.maxPoints) {
                            this.trail.shift()
                        }
                        this.trail.push({
                            x: last.x - (dx / lines) * i,
                            y: last.y - (dy / lines) * i,
                            age: 0,
                            force,
                            timestamp: now
                        })
                    }
                }
            }
        }

        if (this.trail.length >= this.maxPoints) {
            this.trail.shift()
        }

        this.trail.push({ 
            x: point.x, 
            y: point.y, 
            age: 0, 
            force: this.force,
            timestamp: now
        })
    }

    drawTouch(point) {
        const pos = {
            x: point.x * this.canvas.width,
            y: (1 - point.y) * this.canvas.height,
        }

        let intensity = 1
        if (point.age < this.maxAge * 0.3) {
            intensity = this.ease(point.age / (this.maxAge * 0.3))
        } else {
            intensity = this.ease(1 - (point.age - this.maxAge * 0.3) / (this.maxAge * 0.7))
        }

        this.velocityEffect && (intensity *= point.force)

        if (this.ctx) {
            this.ctx.globalCompositeOperation = this.blend
            // Use the average of width and height for radius calculation to maintain circular shapes
            const avgSize = (this.canvas.width + this.canvas.height) / 2
            const radius = avgSize * this.radius * intensity
            const grd = this.ctx.createRadialGradient(pos.x, pos.y, Math.max(0, radius * 0.25), pos.x, pos.y, Math.max(0, radius))
            grd.addColorStop(0, `rgba(255, 255, 255, ${this.intensity})`)
            grd.addColorStop(1, `rgba(0, 0, 0, 0.0)`)
            this.ctx.fillStyle = grd
            this.ctx.beginPath()
            this.ctx.arc(pos.x, pos.y, Math.max(0, radius), 0, Math.PI * 2)
            this.ctx.fill()
        }
    }
}
