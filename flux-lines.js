/* Flux Lines background — ported from React Bits (https://reactbits.dev), MIT + Commons Clause, Copyright (c) 2026 David Haz. */
(() => {
  const hero = document.querySelector(".hero");
  if (!hero) return;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "flux-lines-canvas";
  hero.prepend(canvas);

  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false
  });
  if (!gl) {
    canvas.remove();
    return;
  }

  const V = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

  const F = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uFlow;
uniform float uSpeed;
uniform float uScale;
uniform float uTurbulence;
uniform float uFluidity;
uniform float uRimWidth;
uniform float uSharpness;
uniform float uShimmer;
uniform float uGlow;
uniform float uLine;
uniform float uMaxHalf;
uniform vec3 uColors[8];
uniform int uColorCount;
uniform vec4 uMagnet;
uniform vec4 uSwirl;
uniform float uReveal;
uniform float uLight;
uniform float uOpaque;
uniform vec3 uBackground;
uniform float uOpacity;
out vec4 outColor;

float hash(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float smin(float a, float b, float k) {
  float r = exp2(-a / k) + exp2(-b / k);
  return -k * log2(r);
}

float sinlerp(float a, float b, float w) {
  return mix(a, b, (sin(w * 3.14159265 - 3.14159265 / 2.0) + 1.0) / 2.0);
}

float vn(vec2 p, float s, float seed) {
  vec2 cellp = floor(p / s);
  vec2 relp = mod(p, s);
  float g1 = hash(vec3(cellp, seed));
  float g2 = hash(vec3(cellp.x + 1.0, cellp.y, seed));
  float g3 = hash(vec3(cellp.x + 1.0, cellp.y + 1.0, seed));
  float g4 = hash(vec3(cellp.x, cellp.y + 1.0, seed));
  float bx = sinlerp(g1, g2, relp.x / s);
  float tx = sinlerp(g4, g3, relp.x / s);
  return sinlerp(bx, tx, relp.y / s);
}

float dbn(vec2 p, float s, float seed) {
  float o = s / 2.0;
  float n0 = vn(p, s, seed);
  float n1 = vn(p + vec2(o, o), s, seed + 0.1);
  float n2 = vn(p + vec2(-o, o), s, seed + 0.2);
  float n3 = vn(p + vec2(o, -o), s, seed + 0.3);
  float n4 = vn(p + vec2(-o, -o), s, seed + 0.4);
  return (2.0 * n0 + 1.5 * n1 + 1.25 * n2 + 1.125 * n3 + n4) / 7.0;
}

vec3 palette(float h) {
  float x = clamp(h, 0.0, 1.0) * float(uColorCount - 1);
  int i = int(floor(x));
  int j = min(i + 1, uColorCount - 1);
  return mix(uColors[i], uColors[j], smoothstep(0.0, 1.0, x - float(i)));
}

void main() {
  float ref = 700.0 / max(uScale, 0.05);
  vec2 frag = gl_FragCoord.xy;
  vec2 toMagnet = (frag - uMagnet.xy) / uResolution.y;
  float pull = uMagnet.z * exp(-dot(toMagnet, toMagnet) / (uMagnet.w * uMagnet.w));
  if (pull > 0.001) {
    float angle = pull * 0.55;
    float c = cos(angle);
    float s = sin(angle);
    frag = uMagnet.xy + mat2(c, s, -s, c) * (frag - uMagnet.xy);
  }
  if (uSwirl.w > 0.0) {
    vec2 d = frag - uSwirl.xy;
    float reach = uSwirl.z;
    float angle = uSwirl.w * exp(-dot(d, d) / (reach * reach));
    float c = cos(angle);
    float s = sin(angle);
    frag = uSwirl.xy + mat2(c, s, -s, c) * d;
  }
  vec2 p = frag / uResolution.y * ref;

  float spd = 200.0 * uSpeed;
  float t = uTime;
  vec2 dir = uFlow;
  vec2 perp = vec2(-dir.y, dir.x);
  float distort1 = vn(p + perp * (t * spd), 60.0, 10.0) * 50.0 * uTurbulence;
  float distort2 = vn(p - perp * (t * spd), 120.0, 15.0) * 100.0 * uTurbulence;
  float peaks = dbn(p + distort1 + dir * (t * spd * 0.5), 40.0, 1.0);
  float peaks2 = dbn(p + distort2 - dir * (t * spd * 0.5), 40.0, 0.0);
  float field = smin(peaks, peaks2, max(uFluidity, 0.001));

  float slope = length(vec2(dFdx(field), dFdy(field)));
  float gap = abs(field - 0.4);
  float pixels = gap / max(slope, 1e-6);
  float halfBand = max(uRimWidth, 0.001) * 0.5;
  float across = max(gap / halfBand, pixels / uMaxHalf);
  float band = 5.0 * uRimWidth * (1.0 - across);
  float reveal = smoothstep(0.2, 0.85, pull);
  float shimmer = vn(p + dir * (t * spd * 0.5), 60.0, 12.0) * uShimmer * (1.0 - reveal * 0.75);
  float lit = clamp(band - shimmer, 0.0, 1.0);
  float glow = pow(lit, uSharpness) * uGlow * (1.0 + reveal * 0.7);
  float core = uLine > 0.0 ? smoothstep(uLine + 0.75, uLine - 0.75, pixels) * max(smoothstep(0.08, 0.6, glow), reveal) : 0.0;
  float shine = clamp(glow, 0.0, 1.0);
  float energy = max(shine * shine, core * 0.85) * uReveal * (1.0 + reveal * 0.4);

  float h = clamp(0.5 + (peaks - peaks2) * 0.8, 0.0, 1.0);
  vec3 tint = palette(h);

  if (uLight > 0.5) {
    float chroma = max(tint.r, max(tint.g, tint.b)) - min(tint.r, min(tint.g, tint.b));
    vec3 ink = mix(vec3(0.07, 0.07, 0.08), tint * 0.55, clamp(chroma * 1.6, 0.0, 1.0));
    float cover = energy * uOpacity;
    outColor = uOpaque > 0.5 ? vec4(mix(uBackground, ink, cover), 1.0) : vec4(ink * cover, cover);
    return;
  }

  vec3 light = tint * energy * uOpacity;
  outColor = uOpaque > 0.5 ? vec4(uBackground + light, 1.0) : vec4(light, max(light.r, max(light.g, light.b)));
}`;

  const mk = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = mk(gl.VERTEX_SHADER, V);
  const fs = mk(gl.FRAGMENT_SHADER, F);
  if (!vs || !fs) {
    canvas.remove();
    return;
  }

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, "aPosition");
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    canvas.remove();
    return;
  }

  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const u = (name) => gl.getUniformLocation(program, name);
  const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  // Site palette: dark olive → olive → acid lime
  const colors = ["1d2a10", "6f9a2a", "c9ff4a"];
  const pal = new Float32Array(24);
  colors.forEach((h, i) => pal.set(hex(h), i * 3));

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // any-* so hybrid/Windows laptops with touch still enable mouse; phones stay off.
  const canHover = matchMedia("(any-hover: hover) and (any-pointer: fine)").matches;
  const interactive = !reduce && canHover;
  const opacity = 0.35;
  const speed = 0.3;
  const dpr = 0.5;
  const mouseStrength = 2;
  const mouseRadius = 0.42;
  const mouseDampening = 0.15;
  const swirlTwist = 3;

  const pointer = { x: 0, y: 0, inside: false };
  const magnet = { x: 0, y: 0, active: 0 };
  const swirl = { x: 0, y: 0, age: 10 };

  let time = 0;
  let raf = 0;
  let last = 0;
  let visible = true;

  const isMouseEvent = (event) => event.pointerType === "mouse";

  const render = () => {
    const ratio = canvas.width / Math.max(1, hero.clientWidth);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u("uResolution"), canvas.width, canvas.height);
    gl.uniform1f(u("uTime"), time);
    gl.uniform2f(u("uFlow"), 0, -1);
    gl.uniform1f(u("uSpeed"), speed);
    gl.uniform1f(u("uScale"), 1.6);
    gl.uniform1f(u("uTurbulence"), 1);
    gl.uniform1f(u("uFluidity"), 0.1);
    gl.uniform1f(u("uRimWidth"), 0.2);
    gl.uniform1f(u("uSharpness"), 2.5);
    gl.uniform1f(u("uShimmer"), 1.5);
    gl.uniform1f(u("uGlow"), 2);
    gl.uniform1f(u("uLine"), 0.5 * ratio);
    gl.uniform1f(u("uMaxHalf"), 28 * ratio);
    gl.uniform3fv(u("uColors[0]"), pal);
    gl.uniform1i(u("uColorCount"), colors.length);
    if (interactive) {
      gl.uniform4f(u("uMagnet"), magnet.x, magnet.y, magnet.active * mouseStrength, mouseRadius);
      const age = swirl.age;
      const twist = swirlTwist * Math.min(1, age / 0.23) * Math.exp(-Math.max(0, age - 0.23) * 1.1);
      gl.uniform4f(u("uSwirl"), swirl.x, swirl.y, canvas.height * 0.22 * (1 + age * 0.5), age < 6 ? twist : 0);
    } else {
      gl.uniform4f(u("uMagnet"), 0, 0, 0, mouseRadius);
      gl.uniform4f(u("uSwirl"), 0, 0, 1, 0);
    }
    gl.uniform1f(u("uReveal"), 1);
    gl.uniform1f(u("uLight"), 0);
    gl.uniform1f(u("uOpaque"), 0);
    gl.uniform3fv(u("uBackground"), [0, 0, 0]);
    gl.uniform1f(u("uOpacity"), opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const frame = (now) => {
    raf = 0;
    if (!visible || document.hidden || reduce) return;
    const dt = last ? Math.min(Math.max((now - last) / 1000, 0.0005), 0.05) : 1 / 60;
    last = now;
    time += dt;

    if (interactive) {
      swirl.age += dt;
      const engaged = pointer.inside;
      const follow = mouseDampening > 0 ? 1 - Math.exp(-dt / mouseDampening) : 1;
      if (engaged) {
        magnet.x += (pointer.x - magnet.x) * follow;
        magnet.y += (pointer.y - magnet.y) * follow;
      }
      const target = engaged ? 1 : 0;
      magnet.active += (target - magnet.active) * (1 - Math.exp(-dt / 0.3));
      if (Math.abs(target - magnet.active) < 0.001) magnet.active = target;
    }

    render();
    raf = requestAnimationFrame(frame);
  };

  const wake = () => {
    if (reduce || raf || !visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    canvas.width = Math.max(1, Math.round(hero.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(hero.clientHeight * dpr));
    render();
    wake();
  };

  // Map client coords into half-res canvas space (gl_FragCoord origin is bottom-left).
  // Listen on window/hero — canvas has pointer-events:none so links stay clickable.
  const locate = (event) => {
    const rect = hero.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const ratio = canvas.width / Math.max(1, rect.width);
    pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    pointer.x = x * ratio;
    pointer.y = (rect.height - y) * ratio;
  };

  const onPointerMove = (event) => {
    if (!isMouseEvent(event)) return;
    const wasInside = pointer.inside;
    locate(event);
    if (pointer.inside && !wasInside && magnet.active < 0.05) {
      magnet.x = pointer.x;
      magnet.y = pointer.y;
    }
    wake();
  };

  const onPointerDown = (event) => {
    if (!isMouseEvent(event)) return;
    onPointerMove(event);
    if (!pointer.inside) return;
    swirl.x = pointer.x;
    swirl.y = pointer.y;
    swirl.age = 0;
    wake();
  };

  const onPointerLeave = () => {
    pointer.inside = false;
  };

  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    last = 0;
    wake();
  }).observe(hero);
  document.addEventListener("visibilitychange", () => {
    last = 0;
    wake();
  });

  if (interactive) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    hero.addEventListener("pointerleave", onPointerLeave);
  }

  resize();
})();
