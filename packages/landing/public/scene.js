// The opening: 1,000 pictures of the template's screens fly loose while the page
// itself falls apart, then `npm run check` passes over both and puts them in place.
// Plain WebGL 2, no library. The page is complete without it: this file runs only
// when the head script found WebGL 2 and no wish for reduced motion, and any
// failure here brings the still picture back.

const COUNT = 1000
const LANES = 25
const ROWS = COUNT / LANES
const COLUMN = 1.82
const ROW = 1.2
const LENGTH = ROWS * ROW
const FLAT = 9 // the track runs level this far, then bends up in an arc
const RADIUS = 13
const DONE = 1.6 // `sweep` at which the last picture has reached its lane
const FLOATS = 14
const NIGHT = '.016,.067,.059'

const cardVertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec2 slot;   // place across the lanes, place along the track
layout(location=2) in vec4 loose;  // place while loose, own random number
layout(location=3) in vec4 spin;   // axis and angle while loose
layout(location=4) in vec4 cell;   // picture column and row, birth order, spare
uniform mat4 view, sight;
uniform float time, sweep, belt, count;
uniform vec2 pointer;
out vec2 at;
out float fog, placed, ends;
const float FLAT = ${FLAT}., RADIUS = ${RADIUS}., LENGTH = ${LENGTH}.;

mat3 turn(vec3 a, float g) {
  float s = sin(g), c = cos(g), o = 1. - c;
  return mat3(o*a.x*a.x + c, o*a.x*a.y + a.z*s, o*a.z*a.x - a.y*s,
              o*a.x*a.y - a.z*s, o*a.y*a.y + c, o*a.y*a.z + a.x*s,
              o*a.z*a.x + a.y*s, o*a.y*a.z - a.x*s, o*a.z*a.z + c);
}
void main() {
  // The bar reaches each picture where the eye sees it, top of the screen first.
  vec4 seen = sight * vec4(loose.xyz, 1);
  float meets = seen.w > .1 ? clamp(.5 - .5 * seen.y / seen.w, 0., 1.) : .5;
  float flight = clamp((sweep - meets) / .55, 0., 1.);
  float born = 1. - pow(1. - clamp((count - cell.z) / (1. + cell.z * .06), 0., 1.), 3.);
  float lift = sin(flight * 3.1416) * (1. - flight);
  placed = 1. - pow(1. - flight, 4.);

  float t = mod(slot.y + belt, LENGTH) - 6.;
  float bend = max(0., t - FLAT) / RADIUS;
  vec3 base = vec3(0, RADIUS * (1. - cos(bend)), -(min(t, FLAT) + RADIUS * sin(bend)));
  vec3 ahead = vec3(0, sin(bend), -cos(bend)), up = vec3(0, cos(bend), sin(bend));
  vec2 size = corner * vec2(1.6, 1) * born;
  vec3 onTrack = base + vec3(slot.x + size.x, 0, 0) + ahead * size.y + up * lift * 1.6;

  vec3 drift = vec3(sin(time*.21 + loose.w*6.), sin(time*.27 + loose.w*11.), cos(time*.19 + loose.w*8.)) * .7;
  drift.xy += pointer * (.25 + loose.w * 2.2);
  vec3 flying = loose.xyz + drift
    + turn(normalize(spin.xyz), spin.w + time * (.12 + loose.w * .3)) * vec3(size, 0) * 1.05;

  gl_Position = view * vec4(mix(flying, onTrack, placed), 1);
  at = (cell.xy + vec2(corner.x + .5, .5 - corner.y)) / vec2(7, 6);
  fog = clamp((gl_Position.w - 12.) / 34., 0., 1.);
  ends = mix(1., smoothstep(-6., -3., t) * (1. - smoothstep(LENGTH - 14., LENGTH - 7., t)), placed);
}`

const cardFragment = `#version 300 es
precision highp float;
in vec2 at;
in float fog, placed, ends;
uniform sampler2D screens;
out vec4 color;
void main() {
  vec2 inside = abs(fract(at * vec2(7, 6)) - .5) * vec2(1.6, 1) - vec2(.75, .45);
  if (length(max(inside, 0.)) > .05) discard;
  vec3 night = vec3(${NIGHT});
  vec3 front = texture(screens, at, -1.1).rgb;
  vec3 paper = mix(vec3(.2, .27, .29), front, max(gl_FrontFacing ? 1. : 0., placed));
  paper = mix(paper * vec3(.74, .77, .8), pow(paper, vec3(1.25)), placed);
  vec3 far = mix(night, vec3(.04, .33, .31), placed);
  float clear = 1. - fog * mix(.86, .62, placed);
  color = vec4(mix(night, mix(far, paper, clear), ends), 1);
}`

const railVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 point; // place, then lane number + distance / 100
uniform mat4 view;
out float near, along;
flat out float lane;
void main() {
  gl_Position = view * vec4(point.xyz, 1);
  near = 1. - clamp((gl_Position.w - 6.) / 46., 0., 1.);
  along = fract(point.w) * 100.;
  lane = floor(point.w);
}`

const railFragment = `#version 300 es
precision highp float;
in float near, along;
flat in float lane;
uniform float lit, time;
out vec4 color;
void main() {
  float own = fract(sin(lane * 12.99) * 43758.5);
  float signal = smoothstep(.86, 1., fract(along / 60. + time * (.05 + own * .06) + own)) * lit;
  vec3 steel = mix(vec3(.1, .55, .5), vec3(1, .8, .3), signal);
  color = vec4(mix(vec3(${NIGHT}), steel, clamp(near * lit * (.85 + signal), 0., 1.)), 1);
}`

/** The same storm on every visit: a small generator with a fixed seed. */
let seed = 7
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const between = (low, high) => low + random() * (high - low)

/** One row of numbers per picture, in the order the shader reads them. */
function pictures(tall) {
  const order = [...Array(COUNT).keys()]
  for (let i = COUNT - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return new Float32Array(
    order.flatMap((birth, index) => {
      const lane = index % LANES
      const row = Math.floor(index / LANES)
      const picture = (index * 17 + row * 5) % 42
      const slot = [(lane - (LANES - 1) / 2) * COLUMN, row * ROW]
      const cell = [picture % 7, Math.floor(picture / 7), birth, 0]
      // The first prompt's screen: close, still and easy to read.
      if (birth === 0) {
        const place = tall ? [-1.55, 4.7, 3.2, 0.02] : [-4.75, 4.95, 4.1, 0.02]
        return [...slot, ...place, 0, 1, 0, tall ? 0.05 : -0.42, 1, 0, 0, 0]
      }
      return [
        ...slot,
        ...[between(-15, 19), between(-2.5, 14.5), between(-23, 1), random()],
        ...[between(-1, 1), between(-1, 1), between(-1, 1), between(0, 6.28)],
        ...cell,
      ]
    }),
  )
}

function rails() {
  const place = (t) => {
    const bend = Math.max(0, t - FLAT) / RADIUS
    return [
      RADIUS * (1 - Math.cos(bend)),
      -(Math.min(t, FLAT) + RADIUS * Math.sin(bend)),
    ]
  }
  const points = []
  const half = 0.05
  const step = 0.6
  for (let lane = 0; lane <= LANES; lane++) {
    const x = (lane - LANES / 2) * COLUMN
    for (let t = -6; t < LENGTH - 6; t += step) {
      const [y0, z0] = place(t)
      const [y1, z1] = place(t + step)
      const from = lane + (t + 6) / 100
      const to = from + step / 100
      points.push(x - half, y0, z0, from, x + half, y0, z0, from)
      points.push(x - half, y1, z1, to, x + half, y0, z0, from)
      points.push(x + half, y1, z1, to, x - half, y1, z1, to)
    }
  }
  return new Float32Array(points)
}

const minus = (a, b) => a.map((value, i) => value - b[i])
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0)
const unit = (a) => a.map((value) => value / Math.hypot(...a))
const cross = ([a, b, c], [d, e, f]) => [
  b * f - c * e,
  c * d - a * f,
  a * e - b * d,
]

/** Perspective times look-at, column by column as WebGL reads it. */
function camera(eye, target, up, angle, aspect) {
  const front = unit(minus(target, eye))
  const right = unit(cross(front, up))
  const top = cross(right, front)
  const zoom = 1 / Math.tan(angle / 2)
  const [near, far] = [0.1, 90]
  const depth = (far + near) / (near - far)
  const rows = [
    [
      ...right.map((v) => (v * zoom) / aspect),
      (-dot(right, eye) * zoom) / aspect,
    ],
    [...top.map((v) => v * zoom), -dot(top, eye) * zoom],
    [
      ...front.map((v) => -v * depth),
      dot(front, eye) * depth + (2 * far * near) / (near - far),
    ],
    [...front, -dot(front, eye)],
  ]
  return new Float32Array(
    [0, 1, 2, 3].flatMap((column) => rows.map((row) => row[column])),
  )
}

const smooth = (t) => t * t * (3 - 2 * t)
const clamp = (t) => Math.min(1, Math.max(0, t))

async function painter(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!gl) throw new Error('WebGL 2 is not available')
  const compile = (vertex, fragment) => {
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error('The scene did not compile')
    const known = {}
    return {
      program,
      uniform: (name) => (known[name] ??= gl.getUniformLocation(program, name)),
    }
  }
  const fill = (data) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  }
  const read = (location, size, stride = 0, offset = 0, each = 0) => {
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(
      location,
      size,
      gl.FLOAT,
      false,
      stride * 4,
      offset * 4,
    )
    gl.vertexAttribDivisor(location, each)
  }

  const image = new Image()
  image.src = 'img/screens.webp'
  await image.decode()

  const cards = compile(cardVertex, cardFragment)
  const track = compile(railVertex, railFragment)
  const cardShape = gl.createVertexArray()
  gl.bindVertexArray(cardShape)
  fill(new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]))
  read(0, 2)
  fill(pictures(innerWidth < innerHeight * 0.8))
  read(1, 2, FLOATS, 0, 1)
  read(2, 4, FLOATS, 2, 1)
  read(3, 4, FLOATS, 6, 1)
  read(4, 4, FLOATS, 10, 1)
  const trackShape = gl.createVertexArray()
  const trackPoints = rails()
  gl.bindVertexArray(trackShape)
  fill(trackPoints)
  read(0, 4)

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  )
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic')
  if (sharper)
    gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(...NIGHT.split(',').map(Number), 1)

  return ({ time, sweep, belt, count, pointer, dive }) => {
    const density = Math.min(2, devicePixelRatio)
    const width = Math.round(canvas.clientWidth * density)
    const height = Math.round(canvas.clientHeight * density)
    if (canvas.width !== width || canvas.height !== height)
      Object.assign(canvas, { width, height })
    gl.viewport(0, 0, width, height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    const aspect = width / height
    const tall = aspect < 0.8
    const [x, y] = pointer
    const look = (k) =>
      camera(
        [
          (-7.5 - 3.5 * k + x * 0.9) * (tall ? 0.3 : 1),
          4.2 - 1.1 * k + y * 0.4 + dive * 1.5,
          7.5 - 1.5 * k - dive * 7,
        ],
        tall ? [1, 2.5, -14] : [-1.5 + 3.2 * k, 6.2 + 0.9 * k, -14],
        unit([0.16 * k, 1, 0]),
        tall ? 1.15 : 0.98,
        aspect,
      )
    const order = smooth(clamp(sweep / DONE))
    const view = look(order)

    gl.useProgram(track.program)
    gl.uniformMatrix4fv(track.uniform('view'), false, view)
    gl.uniform1f(track.uniform('lit'), 0.12 + 0.88 * order)
    gl.uniform1f(track.uniform('time'), time)
    gl.bindVertexArray(trackShape)
    gl.drawArrays(gl.TRIANGLES, 0, trackPoints.length / 4)

    gl.useProgram(cards.program)
    gl.uniformMatrix4fv(cards.uniform('view'), false, view)
    gl.uniformMatrix4fv(cards.uniform('sight'), false, look(0))
    gl.uniform1f(cards.uniform('time'), time)
    gl.uniform1f(cards.uniform('sweep'), sweep)
    gl.uniform1f(cards.uniform('belt'), belt)
    gl.uniform1f(cards.uniform('count'), count + (count - 1) * 0.08)
    gl.uniform2f(cards.uniform('pointer'), x, y)
    gl.bindVertexArray(cardShape)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT)
  }
}

function opening(hero, paint) {
  const title = hero.querySelector('h1')
  const counter = hero.querySelector('.count')
  const bar = hero.querySelector('.bar')
  const button = hero.querySelector('.try button')
  const status = hero.querySelector('.try p')
  // `data-at` is the prompt at which this part of the page breaks.
  const parts = [...hero.querySelectorAll('[data-check]')].map((element) => ({
    element,
    at: Number(element.dataset.at),
  }))
  const kind = new Intl.PluralRules('en', { type: 'ordinal' })
  const ending = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
  const ordinal = (n) => n.toLocaleString('en') + ending[kind.select(n)]

  const state = {
    time: 0,
    sweep: 0,
    belt: 0,
    count: 1,
    pointer: [0, 0],
    dive: 0,
  }
  const aim = [0, 0]
  let act = 'rewind'
  let since = 0
  let pace = 1 // 1 while something happens, eases to 0 when nobody touches the page
  let awake = 0
  let last = 0
  let running = false
  let visible = true

  title.setAttribute(
    'aria-label',
    title.textContent.replace(/\s+/g, ' ').trim(),
  )

  const say = (text, action) => {
    status.textContent = text
    button.textContent = action
  }
  const breakPart = ({ element }) => element.classList.add('rot')
  const mend = ({ element }) => {
    if (!element.classList.contains('rot')) return
    element.classList.replace('rot', 'snap')
    const tag = document.createElement('span')
    tag.className = 'tag'
    tag.ariaHidden = 'true'
    tag.dataset.text = element.dataset.check
    element.append(tag)
    setTimeout(() => {
      element.classList.remove('snap')
      tag.remove()
    }, 1800)
  }
  const number = () => {
    const broken = parts.some(
      ({ element }) => element.contains(counter) && element.matches('.rot'),
    )
    const text = broken ? 'undefinedth' : ordinal(Math.round(state.count))
    if (act === 'order') delete counter.dataset.text
    else if (counter.dataset.text !== text) counter.dataset.text = text
  }
  const begin = (next, now) => {
    act = next
    since = now
    if (next === 'first') say('Prompt 1. Easy.', 'npm run check')
    if (next === 'mess') say('1,000 prompts, no checks.', 'npm run check')
    if (next === 'check') say('Checking 1,000 prompts.', 'npm run check')
    if (next === 'order') say('1,000 prompts, all on rails.', 'Skip the checks')
    if (next === 'slip') say('Checks skipped.', 'npm run check')
  }
  let shown = false // the visitor has seen the check work once

  const acts = {
    // The heading in the HTML says 1,000th; count back so the change reads as one.
    rewind(for_, now) {
      state.count = 1 + (COUNT - 1) * (1 - clamp(for_ / 0.6)) ** 2
      if (for_ > 0.6) begin('first', now)
      return { count: 1 }
    },
    first(for_, now) {
      state.count = 1
      if (for_ > 0.9) begin('grow', now)
    },
    grow(for_, now) {
      state.count = 1 + (COUNT - 1) * clamp(for_ / 2.7) ** 3
      status.textContent = `Prompt ${Math.round(state.count).toLocaleString('en')}`
      for (const part of parts) if (state.count >= part.at) breakPart(part)
      if (for_ > 2.7) begin('mess', now)
    },
    mess(for_, now) {
      if (!shown && for_ > 1.2) begin('check', now)
    },
    check(for_, now) {
      state.count = COUNT
      state.sweep = Math.min(DONE, for_ / 1.8)
      const y = state.sweep * hero.clientHeight
      const from = hero.getBoundingClientRect().top
      for (const part of parts) {
        const box = part.element.getBoundingClientRect()
        if (y > box.top - from + box.height / 2) mend(part)
      }
      bar.style.transform = `translateY(${state.sweep < 1.05 ? y : -90}px)`
      if (state.sweep < DONE) return
      shown = true
      begin('order', now)
    },
    order() {},
    slip(for_, now) {
      state.sweep = DONE * (1 - clamp(for_ / 1.3))
      for (const part of parts) if (for_ * 900 > part.at) breakPart(part)
      if (for_ > 1.3) begin('mess', now)
    },
  }
  const resting = () => act === 'order' || (act === 'mess' && shown)

  function frame(ms) {
    const now = ms / 1000
    const step = Math.min(0.05, now - last || 0.016)
    last = now
    if (!since) since = now
    const override = acts[act](now - since, now)
    pace += ((!resting() || now < awake ? 1 : 0) - pace) * 0.04
    state.time += step * pace
    state.belt += step * pace * 0.55 * Math.min(1, state.sweep)
    state.pointer = state.pointer.map((v, i) => v + (aim[i] - v) * 0.05)
    state.dive = clamp(scrollY / innerHeight)
    number()
    paint({ ...state, ...override })
    // Nothing moves any more: stop, so an open tab costs no battery.
    running = visible && (pace > 0.01 || !resting())
    if (running) requestAnimationFrame(frame)
  }
  const wake = () => {
    awake = performance.now() / 1000 + 4
    if (running || !visible) return
    running = true
    last = 0
    requestAnimationFrame(frame)
  }

  button.addEventListener('click', () => {
    if (act === 'check') return
    shown = true
    begin(act === 'order' ? 'slip' : 'check', performance.now() / 1000)
    wake()
  })
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return
    aim[0] = (event.clientX / innerWidth) * 2 - 1
    aim[1] = 1 - (event.clientY / innerHeight) * 2
    wake()
  })
  addEventListener('scroll', wake, { passive: true })
  addEventListener('resize', wake)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) wake()
  }).observe(hero)
  wake()
  hero.classList.add('playing')
}

const root = document.documentElement
if (root.classList.contains('live')) {
  const hero = document.getElementById('hero')
  try {
    opening(hero, await painter(hero.querySelector('canvas')))
  } catch {
    root.classList.remove('live')
  }
}
