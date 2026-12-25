import {
  WebGLRenderer, Scene, OrthographicCamera, Texture, RepeatWrapping,
  ShaderMaterial, SphereGeometry, Mesh,
} from 'three'

const rad = Math.PI / 180

export function meshRenderer(canvas, map, elevation, context) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 10)
  camera.position.z = 4
  const texture = new Texture(map)
  texture.wrapS = RepeatWrapping
  texture.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy())
  texture.needsUpdate = true
  const heights = new Texture(elevation)
  heights.needsUpdate = true
  // 地图色值叠加分段明暗、阴影网点和柔和的大气边缘光。
  const material = new ShaderMaterial({
    uniforms: { atlas: { value: texture }, relief: { value: heights } },
    vertexShader: `
    uniform sampler2D relief;
    varying vec2 coords;
    varying vec3 viewNormal;
    void main() {
      coords = uv;
      viewNormal = normalMatrix * normal;
      float h = texture2D(relief, uv).r;
      vec3 raised = position * (1.0 + 0.043 * h * h);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(raised, 1.0);
    }`,
    fragmentShader: `
    uniform sampler2D atlas;
    varying vec2 coords;
    varying vec3 viewNormal;
    void main() {
      vec3 n = normalize(viewNormal);
      vec3 c = texture2D(atlas, coords).rgb;
      float light = dot(n, normalize(vec3(-.58,.64,.61)));
      float dots = length(fract(gl_FragCoord.xy / 5.5) - .5);
      vec3 highlight = vec3(1.0,.99,.76);
      vec3 shade = vec3(.025,.16,.36);
      if(light > .77) c = mix(c,highlight,.10);
      if(light < .16) c = mix(c,shade,.16);
      if(light < -.17) c = mix(c,shade,.24);
      if(light < -.41) c = mix(c,shade,.24);
      if(light < .23 && dots < .15 - .11*light) c *= .86;
      if(n.z < .25 && light > -.35) c = mix(c,vec3(.5,.92,1.),.47);
      if(n.z < .125) c = mix(c,vec3(.91,1.,1.),.75);
      float rim = pow(1.0 - max(n.z, 0.0), 2.4);
      c = mix(c, vec3(.52,.78,.87), rim * .22);
      gl_FragColor = vec4(c,1.);
    }`,
  })
  const sphere = new Mesh(new SphereGeometry(1, 192, 128), material)
  scene.add(sphere)
  return {
    resize(size, qualityZoom) {
      const pixels = Math.min(3000,Math.ceil(size * qualityZoom * Math.min(2,devicePixelRatio||1)))
      if(canvas.width !== pixels || canvas.height !== pixels) renderer.setSize(pixels,pixels,false)
    },
    draw({lat,lon}) {
      sphere.rotation.set(rad * lat, -rad * (lon + 90), 0, 'XYZ')
      renderer.render(scene,camera)
    },
  }
}
