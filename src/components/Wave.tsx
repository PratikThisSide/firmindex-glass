import { useEffect, useRef } from 'react'

// One vertex per point on a flowing sheet. Compute depth and perspective on the GPU.
const vertex = `
attribute vec2 uv;
uniform float phase, scroll, density;
uniform vec2 pointer;
varying vec4 tint;
void main(){
  float x=uv.x, z=uv.y;
  float edge=smoothstep(.24,1.06,abs(x));
  float a=x*6.1+phase+z*3.4;
  float fold=sin(a)*.095+sin(x*10.0-z*4.3-phase*.72)*.045;
  float height=.756+.16*z-edge*(.33+.13*sin(phase*.6+z*3.5+x*2.1));
  height+=fold*(.42+edge)+.065*sin(z*6.28+1.5*x+phase*.44);
  height-=scroll*(.09+.13*z);
  float depth=1.12-.23*z;
  vec2 p=vec2(x/depth,1.-height*2.);
  vec2 delta=p-pointer;
  p.y+=.055*exp(-dot(delta,delta)*9.)*sin(a);
  gl_Position=vec4(p,0.,1.);
  gl_PointSize=density*(1.25+z*1.25);
  float fade=smoothstep(.0,.19,z)*(1.-smoothstep(.78,1.,z));
  float highlight=pow(.5+.5*cos(z*32.+a*.55),4.);
  vec3 color=mix(vec3(.0,.46,.42),vec3(.09,.69,.78),z);
  tint=vec4(mix(color,vec3(.93,1.,1.),highlight*.84),fade*(.36+.44*edge));
}`
const fragment = `
precision mediump float;
varying vec4 tint;
void main(){
  gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.24,.5,length(gl_PointCoord-.5))));
}`

export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current!
    const context = el.getContext('webgl', { alpha: true, antialias: false })
    if (!context) return
    const gl = context
    const program = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      return
    }
    gl.useProgram(program)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    const uv = gl.getAttribLocation(program, 'uv')
    gl.enableVertexAttribArray(uv)
    gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(
      gl.SRC_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE,
      gl.ONE_MINUS_SRC_ALPHA,
    )
    const phase = gl.getUniformLocation(program, 'phase'),
      scroll = gl.getUniformLocation(program, 'scroll'),
      density = gl.getUniformLocation(program, 'density')
    const pointer = gl.getUniformLocation(program, 'pointer')
    let x = 3,
      y = 3,
      tx = 3,
      ty = 3
    const track = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || motion.matches) return
      const rect = el.getBoundingClientRect()
      tx = (2 * (event.clientX - rect.left)) / rect.width - 1
      ty = 1 - (2 * (event.clientY - rect.top)) / rect.height
    }
    window.addEventListener('pointermove', track, { passive: true })
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let count = 0,
      frame = 0,
      last = 0,
      time = 0
    function draw() {
      gl.clear(gl.COLOR_BUFFER_BIT)
      x += (tx - x) * 0.12
      y += (ty - y) * 0.12
      gl.uniform2f(pointer, motion.matches ? 3 : x, y)
      gl.uniform1f(phase, motion.matches ? 0 : time * 0.00029)
      gl.uniform1f(
        scroll,
        motion.matches ? 0 : Math.min(1, window.scrollY / el.clientHeight),
      )
      gl.drawArrays(gl.POINTS, 0, count)
    }
    function tick(now: number) {
      if (now - last >= 33) {
        time += Math.min(50, now - last)
        last = now
        draw()
      }
      frame = requestAnimationFrame(tick)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (document.hidden || window.scrollY > el.offsetHeight + 100) return
      draw()
      if (!motion.matches) frame = requestAnimationFrame(tick)
    }
    function resize() {
      const scale = Math.min(devicePixelRatio, 2)
      el.width = el.clientWidth * scale
      el.height = el.clientHeight * scale
      gl.viewport(0, 0, el.width, el.height)
      gl.uniform1f(density, scale)
      const cols = Math.min(500, Math.ceil(el.clientWidth / 3.55)),
        grid = []
      const dimensions = el.clientWidth < 650 ? 66 : 112
      for (let j = 0; j <= dimensions; j++)
        for (let i = 0; i <= cols; i++)
          grid.push((i / cols) * 2 - 1, j / dimensions)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW)
      count = grid.length / 2
      sync()
    }
    const lose = () => {
      el.classList.remove('ready')
      cancelAnimationFrame(frame)
    }
    el.addEventListener('webglcontextlost', lose)
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    el.classList.add('ready')
    window.addEventListener('scroll', sync, { passive: true })
    motion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('pointermove', track)
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', sync)
      document.removeEventListener('visibilitychange', sync)
      motion.removeEventListener('change', sync)
      el.removeEventListener('webglcontextlost', lose)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])
  return <canvas aria-hidden="true" className="wave" ref={ref} />
}
