varying vec2 vUv;
uniform float time;

uniform sampler2D touchTexture;

void main() {

  vec4 touchColor = texture2D(touchTexture, vUv);
  gl_FragColor = touchColor;

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}