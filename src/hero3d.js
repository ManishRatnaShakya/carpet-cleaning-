// 3D hero: a carpet that gets cleaned as the wand passes over it. Drag to turn it.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry,
  ShaderMaterial, MeshStandardMaterial, HemisphereLight, DirectionalLight, Color, Vector3, SRGBColorSpace
} from 'three';

const host = document.querySelector('[data-hero3d]');
if (host) start(host);

function start(host) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return; // no WebGL: the CSS fallback stays visible
  }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  host.appendChild(renderer.domElement);
  host.classList.add('is-live');

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 4.3, 6.1);
  camera.lookAt(0, 0, 0);
  scene.add(new HemisphereLight(0xffffff, 0x8a9a6a, 1.5));
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3, 6, 2);
  scene.add(sun);

  const rig = new Group();
  scene.add(rig);

  const W = 3.4, D = 2.3, T = 0.09;
  const carpetMat = new ShaderMaterial({
    uniforms: {
      uSweep: { value: -W / 2 }, uRedirt: { value: 0 }, uTime: { value: 0 },
      uClean: { value: new Color('#e4e6cf') }, uMotif: { value: new Color('#2f5d2a') }, uSoil: { value: new Color('#6f6450') },
      uLight: { value: new Vector3(-0.45, 0.85, 0.3).normalize() }, uHalf: { value: new Vector3(W / 2, T / 2, D / 2) }
    },
    vertexShader: `
      varying vec3 vP; varying vec3 vN;
      void main(){ vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vP; varying vec3 vN;
      uniform float uSweep, uRedirt, uTime; uniform vec3 uClean, uMotif, uSoil, uLight, uHalf;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=0.5, v=0.0; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
      void main(){
        vec2 uv = vP.xz;
        float top = step(0.5, abs(normalize(cross(dFdx(vP), dFdy(vP))).y));
        // pile: fine fibre grain plus soft brush marks
        float grain = noise(uv*95.0)*0.5 + noise(uv*210.0)*0.5;
        float brush = noise(vec2(uv.x*3.0, uv.y*14.0));
        // woven motif: border band and concentric rings, echoing the brand mark
        vec2 q = abs(uv) / uHalf.xz;
        float edge = max(q.x, q.y);
        float band = smoothstep(0.80,0.815,edge) - smoothstep(0.87,0.885,edge);
        float r = length(uv - vec2(0.55, 0.1));
        float rings = (smoothstep(0.02,0.0, abs(r-0.42)-0.035) + smoothstep(0.02,0.0, abs(r-0.66)-0.02) + smoothstep(0.02,0.0, abs(r-0.2)-0.05)) * step(edge, 0.78);
        float motif = clamp(band + rings, 0.0, 1.0);
        vec3 clean = mix(uClean, uMotif, motif*0.82);
        clean *= 0.9 + grain*0.16 + (brush-0.5)*0.05;
        // soil: blotches, a traffic lane and overall greying
        float blot = smoothstep(0.42, 0.75, fbm(uv*1.7 + 3.1));
        float lane = smoothstep(0.55, 0.0, abs(uv.y + 0.25 + 0.2*sin(uv.x*1.3)));
        float soil = clamp(0.46 + blot*0.5 + lane*0.3, 0.0, 0.94);
        vec3 dirty = mix(clean, uSoil*(0.75+grain*0.3), soil);
        float wob = (noise(vec2(uv.y*7.0, uTime*0.7))-0.5)*0.05;
        float ahead = smoothstep(uSweep-0.015, uSweep+0.015, uv.x + wob);
        float amount = mix(uRedirt, 1.0, ahead);
        vec3 col = mix(clean, dirty, amount);
        // foam line at the wand
        float foam = exp(-abs(uv.x + wob - uSweep)*42.0) * (0.55 + 0.45*noise(uv*40.0 + uTime));
        col = mix(col, vec3(1.0), clamp(foam, 0.0, 0.85) * (1.0-uRedirt));
        float light = 0.62 + 0.38*max(dot(normalize(vN), normalize(uLight)), 0.0);
        col = mix(uMotif*0.45, col, top) * light;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`
  });
  const carpet = new Mesh(new BoxGeometry(W, T, D, 1, 1, 1), carpetMat);
  rig.add(carpet);

  // cleaning wand
  const steel = new MeshStandardMaterial({ color: 0xd9ddd2, metalness: 0.75, roughness: 0.28 });
  const green = new MeshStandardMaterial({ color: 0x2f5d2a, roughness: 0.5 });
  const wand = new Group();
  const head = new Mesh(new BoxGeometry(0.16, 0.09, D * 0.52), green);
  head.position.y = T / 2 + 0.05;
  const lip = new Mesh(new BoxGeometry(0.05, 0.03, D * 0.52), steel);
  lip.position.set(0.06, T / 2 + 0.015, 0);
  const tube = new Mesh(new CylinderGeometry(0.035, 0.035, 2.3, 16), steel);
  tube.rotation.z = 0.95;
  tube.position.set(-0.95, 0.78, 0);
  const grip = new Mesh(new CylinderGeometry(0.05, 0.05, 0.42, 16), green);
  grip.rotation.z = 0.95;
  grip.position.set(-1.6, 1.25, 0);
  wand.add(head, lip, tube, grip);
  rig.add(wand);

  // foam bubbles lifting off the clean edge
  const bubbleMat = new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.1 });
  const bubbleGeo = new SphereGeometry(1, 12, 10);
  const bubbles = Array.from({ length: 16 }, (_, i) => {
    const m = new Mesh(bubbleGeo, bubbleMat);
    m.userData = { z: (Math.random() - 0.5) * D * 0.9, off: Math.random() * 3, speed: 0.25 + Math.random() * 0.35, size: 0.018 + Math.random() * 0.035, drift: (Math.random() - 0.5) * 0.3 };
    rig.add(m);
    return m;
  });

  // drag to turn
  let targetY = -0.42, targetX = 0, rotY = -0.42, rotX = 0, dragging = false, lastX = 0, lastY = 0, touched = false;
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', (e) => { dragging = true; touched = true; lastX = e.clientX; lastY = e.clientY; el.setPointerCapture(e.pointerId); host.classList.add('is-dragging'); });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    targetY = Math.max(-1.5, Math.min(1.5, targetY + (e.clientX - lastX) * 0.008));
    targetX = Math.max(-0.35, Math.min(0.45, targetX + (e.clientY - lastY) * 0.005));
    lastX = e.clientX; lastY = e.clientY;
    if (still) draw(performance.now());
  });
  const end = () => { dragging = false; host.classList.remove('is-dragging'); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') targetY -= 0.2; else if (e.key === 'ArrowRight') targetY += 0.2; else return;
    touched = true; e.preventDefault(); if (still) draw(performance.now());
  });
  el.tabIndex = 0;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', '3D carpet being cleaned. Drag, or use the left and right arrow keys, to turn it.');

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 4.3, w / h < 1 ? 7.4 : 6.1);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    if (still) draw(performance.now());
  }
  new ResizeObserver(resize).observe(host);

  const CLEAN = 5.5, HOLD = 1.8, BACK = 2.6, LOOP = CLEAN + HOLD + BACK;
  const ease = (t) => t * t * (3 - 2 * t);
  function draw(now) {
    const t = now / 1000;
    const p = still ? CLEAN * 0.58 : t % LOOP;
    let sweep, wandX, lift = 0, redirt = 0;
    if (p < CLEAN) { sweep = wandX = -W / 2 + ease(p / CLEAN) * W; }
    else if (p < CLEAN + HOLD) { sweep = wandX = W / 2; lift = ease((p - CLEAN) / HOLD) * 0.5; }
    else { const k = ease((p - CLEAN - HOLD) / BACK); sweep = W / 2; wandX = W / 2 - k * W; lift = 0.5 * (1 - k * k); redirt = k; }
    carpetMat.uniforms.uSweep.value = sweep;
    carpetMat.uniforms.uRedirt.value = redirt;
    carpetMat.uniforms.uTime.value = t;
    wand.position.set(wandX, lift, 0.1);
    bubbles.forEach((b) => {
      const u = b.userData, life = ((t * u.speed + u.off) % 1);
      const on = p < CLEAN ? 1 : 0;
      b.position.set(wandX - 0.05 - life * 0.25 + u.drift * life, T / 2 + 0.04 + life * 0.55, u.z);
      b.scale.setScalar(u.size * (1 - life * 0.6) * on);
    });
    if (!touched && !still) targetY = -0.42 + Math.sin(t * 0.25) * 0.16;
    rotY += (targetY - rotY) * 0.08;
    rotX += (targetX - rotX) * 0.08;
    rig.rotation.set(rotX, rotY, 0);
    renderer.render(scene, camera);
  }

  let visible = true, raf = 0;
  const loop = (now) => { if (visible) draw(now); raf = requestAnimationFrame(loop); };
  resize();
  if (still) { rotY = targetY; draw(0); }
  else {
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(host);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(loop); });
    raf = requestAnimationFrame(loop);
  }
}
