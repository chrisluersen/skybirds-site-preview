/* Skybirds — hero shader.
   One full-screen pass over the hero video, used as a texture: pointer
   parallax, a little scroll drift, film grain, a vignette, and a chromatic
   split that only appears while the pointer is moving.

   No library, no CDN, no post-processing chain, no extra network request.
   Fail-safe by construction: if the context, a shader or the link fails, or
   the context is lost, the plain <video> underneath is what the visitor sees.
   The video is only hidden after the first canvas frame has actually landed. */
(() => {
  const hero = document.querySelector(".hero--media");
  const video = document.querySelector(".hero__video");
  if (!hero || !video) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(min-width: 900px)").matches) return;

  const attrs = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" };
  const canvas = document.createElement("canvas");
  canvas.className = "hero__gl";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs);
  if (!gl) return;

  const VERT = "attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}";
  const FRAG = [
    "precision mediump float;",
    "varying vec2 vUv;",
    "uniform sampler2D uTex;",
    "uniform vec2 uRes;",
    "uniform vec2 uPointer;",
    "uniform float uTime;",
    "uniform float uScroll;",
    "uniform float uAberr;",
    "float hash(vec2 p){return fract(sin(dot(p,vec2(41.0,289.0)))*45758.5453);}",
    "void main(){",
    "  vec2 uv=vUv+vec2(uPointer.x*0.014,uPointer.y*0.010+uScroll*0.06);",
    "  float ab=uAberr*0.0022;",
    "  vec3 col;",
    "  col.r=texture2D(uTex,uv+vec2(ab,0.0)).r;",
    "  col.g=texture2D(uTex,uv).g;",
    "  col.b=texture2D(uTex,uv-vec2(ab,0.0)).b;",
    "  vec2 c=(gl_FragCoord.xy/uRes)-0.5;",
    "  c.x*=uRes.x/max(uRes.y,1.0);",
    "  float vig=smoothstep(1.05,0.30,length(c));",
    "  col*=mix(0.68,1.0,vig);",
    "  float g=hash(gl_FragCoord.xy+vec2(uTime*61.0,uTime*37.0));",
    "  col+=(g-0.5)*0.032;",
    "  gl_FragColor=vec4(col,1.0);",
    "}",
  ].join("\n");

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  // One dark pixel until the video has a frame: never a white flash.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([18, 22, 26, 255]));
  gl.uniform1i(gl.getUniformLocation(program, "uTex"), 0);

  const uRes = gl.getUniformLocation(program, "uRes");
  const uPointer = gl.getUniformLocation(program, "uPointer");
  const uTime = gl.getUniformLocation(program, "uTime");
  const uScroll = gl.getUniformLocation(program, "uScroll");
  const uAberr = gl.getUniformLocation(program, "uAberr");

  const scrim = hero.querySelector(".hero__scrim");
  hero.insertBefore(canvas, scrim || null);

  let width = 0;
  let height = 0;
  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = Math.max(1, Math.round(hero.clientWidth * dpr));
    height = Math.max(1, Math.round(hero.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  };

  let targetX = 0;
  let targetY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let aberration = 0;
  let running = true;
  let started = false;
  let frame = 0;
  const origin = performance.now();

  const draw = (now) => {
    frame = 0;
    if (!running) return;
    if (video.readyState >= 2) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    }
    pointerX += (targetX - pointerX) * 0.05;
    pointerY += (targetY - pointerY) * 0.05;
    aberration *= 0.92;
    gl.uniform2f(uRes, width, height);
    gl.uniform2f(uPointer, pointerX, pointerY);
    gl.uniform1f(uTime, (now - origin) / 1000);
    gl.uniform1f(uScroll, Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1));
    gl.uniform1f(uAberr, aberration);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!started) {
      started = true;
      hero.classList.add("gl-ready");
    }
    frame = requestAnimationFrame(draw);
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      targetX = (event.clientX / window.innerWidth - 0.5) * 2;
      targetY = (event.clientY / window.innerHeight - 0.5) * 2;
      aberration = Math.min(1, aberration + Math.abs(targetX - pointerX) + Math.abs(targetY - pointerY));
    },
    { passive: true },
  );

  const wake = () => {
    if (running && !frame) frame = requestAnimationFrame(draw);
  };

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        running = entries.some((entry) => entry.isIntersecting) && !document.hidden;
        wake();
      },
      { threshold: 0.02 },
    ).observe(hero);
  }

  document.addEventListener("visibilitychange", () => {
    running = !document.hidden && hero.getBoundingClientRect().bottom > 0;
    wake();
  });

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    running = false;
    canvas.remove();
    hero.classList.remove("gl-ready");
  });

  window.addEventListener("resize", size, { passive: true });
  size();
  wake();
})();
