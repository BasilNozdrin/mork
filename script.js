/* ═══════════════════════════════════════════════════════════
   MØRK · AW26 — motion & interaction
   ═══════════════════════════════════════════════════════════ */

gsap.registerPlugin(ScrollTrigger);

/* ───────────── LOADER ───────────── */
const loader = document.getElementById('loader');
const loaderPercent = loader.querySelector('.loader__percent');
let pct = 0;
const pctTick = setInterval(() => {
  pct = Math.min(100, pct + Math.random() * 14 + 4);
  loaderPercent.textContent = String(Math.floor(pct)).padStart(3, '0');
  if (pct >= 100) clearInterval(pctTick);
}, 90);

window.addEventListener('load', () => {
  setTimeout(() => {
    clearInterval(pctTick);
    loaderPercent.textContent = '100';
    setTimeout(() => {
      loader.classList.add('is-done');
      startHeroAnimation();
      ScrollTrigger.refresh();
    }, 280);
  }, 1500);
});

/* ───────────── LENIS SMOOTH SCROLL ───────────── */
const lenis = new Lenis({
  duration: 1.15,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
  touchMultiplier: 1.6,
});
function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
requestAnimationFrame(raf);
lenis.on('scroll', ScrollTrigger.update);

/* anchor links -> lenis */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length <= 1) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: -20, duration: 1.4 });
  });
});

/* ───────────── CUSTOM CURSOR ───────────── */
const cursor = document.getElementById('cursor');
const cursorDot = document.getElementById('cursorDot');
const cursorLabel = cursor.querySelector('.cursor__label');
let mx = window.innerWidth / 2, my = window.innerHeight / 2;
let cx = mx, cy = my, dx = mx, dy = my;

window.addEventListener('mousemove', (e) => {
  mx = e.clientX; my = e.clientY;
  cursor.classList.add('is-visible');
});
window.addEventListener('mouseleave', () => {
  cursor.classList.remove('is-visible', 'is-hover');
  cursorDot.classList.add('is-hidden');
});
window.addEventListener('mouseenter', () => cursorDot.classList.remove('is-hidden'));

function cursorLoop() {
  cx += (mx - cx) * 0.15;
  cy += (my - cy) * 0.15;
  dx += (mx - dx) * 0.5;
  dy += (my - dy) * 0.5;
  cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
  cursorDot.style.transform = `translate(${dx}px, ${dy}px) translate(-50%, -50%)`;
  requestAnimationFrame(cursorLoop);
}
cursorLoop();

/* hover targets */
const hoverEls = document.querySelectorAll('a, button, [data-cursor], .product, .pillar, input');
hoverEls.forEach(el => {
  el.addEventListener('mouseenter', () => {
    cursor.classList.add('is-hover');
    cursorDot.classList.add('is-hidden');
    const label = el.getAttribute('data-cursor');
    cursorLabel.textContent = label || '';
  });
  el.addEventListener('mouseleave', () => {
    cursor.classList.remove('is-hover');
    cursorDot.classList.remove('is-hidden');
    cursorLabel.textContent = '';
  });
});

/* ───────────── HERO SHADER (Three.js) ───────────── */
(function heroShader() {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas || !window.THREE) return;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    u_time: { value: 0 },
    u_res: { value: new THREE.Vector2(1, 1) },
    u_mouse: { value: new THREE.Vector2(0.5, 0.5) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      void main() { gl_Position = vec4(position, 1.0); }
    `,
    fragmentShader: `
      precision mediump float;
      uniform float u_time;
      uniform vec2 u_res;
      uniform vec2 u_mouse;

      // classic noise
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash(i);
        float b = hash(i + vec2(1.,0.));
        float c = hash(i + vec2(0.,1.));
        float d = hash(i + vec2(1.,1.));
        vec2 u = f*f*(3.-2.*f);
        return mix(a,b,u.x) + (c-a)*u.y*(1.-u.x) + (d-b)*u.x*u.y;
      }
      float fbm(vec2 p){
        float v = 0.; float a = .5;
        for(int i=0;i<5;i++){ v += a*noise(p); p *= 2.02; a *= .5; }
        return v;
      }

      void main(){
        vec2 uv = gl_FragCoord.xy / u_res.xy;
        vec2 p = uv;
        p.x *= u_res.x / u_res.y;

        float t = u_time * 0.06;

        // two layered distorted fields
        vec2 q = vec2( fbm(p + t), fbm(p + vec2(5.2, 1.3) + t));
        vec2 r = vec2( fbm(p + 4.*q + vec2(1.7,9.2) + t*1.1), fbm(p + 4.*q + vec2(8.3,2.8) + t*.8));
        float f = fbm(p + 4.*r);

        // radial gradient pulled toward mouse
        vec2 m = vec2(u_mouse.x * u_res.x / u_res.y, u_mouse.y);
        float rad = distance(p, m);
        float vignette = smoothstep(1.2, 0.1, rad);

        // colors (warm → rust) inside dark
        vec3 col1 = vec3(0.055, 0.051, 0.043); // ink
        vec3 col2 = vec3(0.165, 0.129, 0.101); // warm dark
        vec3 col3 = vec3(0.725, 0.282, 0.122); // rust
        vec3 col = mix(col1, col2, f);
        col = mix(col, col3, pow(f, 4.0) * vignette * 0.7);

        // subtle grain
        float g = (hash(gl_FragCoord.xy + u_time) - .5) * 0.06;
        col += g;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geom = new THREE.PlaneGeometry(2, 2);
  scene.add(new THREE.Mesh(geom, material));

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    uniforms.u_res.value.set(w, h);
  }
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = 1 - (e.clientY - rect.top) / rect.height;
    gsap.to(uniforms.u_mouse.value, { x, y, duration: 1.6, ease: 'power2.out' });
  });

  const clock = new THREE.Clock();
  function animate() {
    uniforms.u_time.value = clock.getElapsedTime();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
})();

/* ───────────── HERO INTRO ANIMATION ───────────── */
function startHeroAnimation() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.to('.hero__title .line__inner', {
      y: 0,
      duration: 1.3,
      stagger: 0.12,
    })
    .to('.hero__kicker, .hero__sub, .hero__actions', {
      opacity: 1,
      y: 0,
      duration: 1,
      stagger: 0.08,
    }, '-=0.85')
    .fromTo('.hero__corner', { opacity: 0 }, {
      opacity: 0.65,
      duration: 0.8,
      stagger: 0.05,
    }, '-=0.7')
    .fromTo('.hero__marquee', { opacity: 0, y: 10 }, {
      opacity: 1, y: 0, duration: 0.8
    }, '-=0.5');
}

/* pre-set hero initial state */
gsap.set('.hero__kicker, .hero__sub, .hero__actions', { opacity: 0, y: 24 });

/* ───────────── NAV SCROLLED STATE ───────────── */
const nav = document.getElementById('nav');
ScrollTrigger.create({
  start: 'top -30',
  end: 99999,
  onUpdate: (self) => {
    nav.classList.toggle('is-scrolled', self.scroll() > 30);
  }
});

/* dark-bg sections: flip nav color */
const darkSections = document.querySelectorAll('.hero, .campaign, .press, .foot');
darkSections.forEach(sec => {
  ScrollTrigger.create({
    trigger: sec,
    start: 'top 40px',
    end: 'bottom 40px',
    onEnter:     () => nav.classList.add('is-dark'),
    onLeave:     () => nav.classList.remove('is-dark'),
    onEnterBack: () => nav.classList.add('is-dark'),
    onLeaveBack: () => nav.classList.remove('is-dark'),
  });
});

/* ───────────── GENERIC REVEAL ───────────── */
document.querySelectorAll('.reveal').forEach(el => {
  ScrollTrigger.create({
    trigger: el,
    start: 'top 90%',
    once: true,
    onEnter: () => el.classList.add('is-in'),
  });
});

/* section-label subtle fade */
gsap.utils.toArray('.section-label').forEach(el => {
  gsap.from(el, {
    opacity: 0,
    y: 10,
    duration: 1,
    ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 92%' }
  });
});

/* ───────────── MANIFESTO — split words reveal ───────────── */
(function splitManifesto() {
  const el = document.querySelector('[data-split]');
  if (!el) return;
  // walk text nodes and wrap each word in span.word, but preserve <em>
  const walk = (node) => {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        const parts = child.textContent.split(/(\s+)/);
        parts.forEach(p => {
          if (/\s+/.test(p)) {
            frag.appendChild(document.createTextNode(p));
          } else if (p.length) {
            const s = document.createElement('span');
            s.className = 'word';
            s.textContent = p;
            frag.appendChild(s);
          }
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
        // wrap <em> inner too if it's text
      }
    });
  };
  walk(el);
  // also mark <em>s as words if they ended up without class
  el.querySelectorAll('em').forEach(em => {
    if (em.children.length === 0) {
      em.classList.add('word');
    }
  });

  const words = el.querySelectorAll('.word');
  ScrollTrigger.create({
    trigger: el,
    start: 'top 75%',
    end: 'bottom 30%',
    scrub: 0.8,
    onUpdate: (self) => {
      const p = self.progress;
      const reveal = Math.floor(p * words.length * 1.15);
      words.forEach((w, i) => w.classList.toggle('is-in', i <= reveal));
    },
    onEnter: () => {
      // small starter fade
      gsap.to(words, { opacity: (i, t) => t.classList.contains('is-in') ? 1 : 0.1, duration: 0.01 });
    }
  });
})();

/* signature line draw */
gsap.from('.sig-line', {
  scaleX: 0,
  duration: 1.4,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.manifesto__signature', start: 'top 80%' }
});

/* ───────────── HORIZONTAL COLLECTION ───────────── */
const isMobile = window.matchMedia('(max-width: 768px)').matches;

if (!isMobile) {
  const hscroll = document.getElementById('hscroll');
  const track = document.getElementById('hscrollTrack');
  if (hscroll && track) {
    const getAmount = () => track.scrollWidth - hscroll.clientWidth + 40;

    const hTween = gsap.to(track, {
      x: () => -getAmount(),
      ease: 'none',
      scrollTrigger: {
        trigger: hscroll,
        start: 'top top+=72',
        end: () => '+=' + getAmount(),
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      }
    });

    // reveal products as they enter the viewport along the horizontal axis
    gsap.utils.toArray('.product').forEach((p) => {
      gsap.from(p, {
        opacity: 0,
        y: 50,
        duration: 1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: p,
          containerAnimation: hTween,
          start: 'left 92%',
          toggleActions: 'play none none reverse',
        }
      });
    });
  }
}

/* ───────────── LOOKBOOK PARALLAX ───────────── */
if (!isMobile) {
  gsap.utils.toArray('.lb').forEach(el => {
    const depth = parseFloat(el.dataset.parallax) || 0.08;
    gsap.fromTo(el,
      { y: 80 * depth * 10 },
      {
        y: -80 * depth * 10,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1,
        }
      }
    );
    gsap.from(el, {
      opacity: 0,
      scale: 1.05,
      duration: 1.2,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true }
    });
  });
}

/* ───────────── PROCESS — text reveal + media clip ───────────── */
gsap.from('.process__media img', {
  scale: 1.15,
  duration: 1.6,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.process__media', start: 'top 80%' }
});
gsap.from('.process__text > *', {
  opacity: 0,
  y: 30,
  duration: 1,
  stagger: 0.1,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.process__text', start: 'top 80%' }
});

/* stats counter */
document.querySelectorAll('[data-count]').forEach(el => {
  const target = parseInt(el.dataset.count, 10);
  ScrollTrigger.create({
    trigger: el,
    start: 'top 85%',
    once: true,
    onEnter: () => {
      const obj = { v: 0 };
      gsap.to(obj, {
        v: target,
        duration: 2.2,
        ease: 'expo.out',
        onUpdate: () => {
          const n = Math.floor(obj.v);
          const width = String(target).length;
          el.textContent = String(n).padStart(width, '0');
        }
      });
    }
  });
});

/* ───────────── CAMPAIGN SWIPER ───────────── */
const campaignSwiper = new Swiper('.campaignSwiper', {
  slidesPerView: 'auto',
  spaceBetween: 32,
  speed: 800,
  grabCursor: true,
  mousewheel: false,
  pagination: {
    el: '.campaignSwiper .swiper-pagination',
    clickable: true,
  },
  navigation: {
    nextEl: '.campaignSwiper .swiper-button-next',
    prevEl: '.campaignSwiper .swiper-button-prev',
  },
  keyboard: { enabled: true },
});

/* reveal campaign head */
gsap.from('.campaign__h', {
  opacity: 0,
  y: 40,
  duration: 1.2,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.campaign__h', start: 'top 80%' }
});
gsap.from('.campaignSwiper .swiper-slide', {
  opacity: 0,
  y: 60,
  duration: 1.1,
  stagger: 0.08,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.campaignSwiper', start: 'top 80%' }
});

/* ───────────── PILLARS ───────────── */
gsap.utils.toArray('.pillar').forEach((el, i) => {
  gsap.from(el, {
    opacity: 0,
    y: 40,
    duration: 1,
    delay: i * 0.08,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.pillars__grid', start: 'top 80%' }
  });
});

/* ───────────── TELEGRAM SECTION ───────────── */
gsap.from('.tg__h, .tg__lead, .btn--tg, .tg__form', {
  opacity: 0,
  y: 30,
  duration: 1,
  stagger: 0.08,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.tg__inner', start: 'top 75%' }
});
gsap.from('.tg__card', {
  opacity: 0,
  y: 40,
  rotation: 2,
  duration: 1.2,
  ease: 'power3.out',
  scrollTrigger: { trigger: '.tg__card', start: 'top 85%' }
});

/* form */
const tgForm = document.getElementById('tgForm');
const tgMsg = document.getElementById('tgFormMsg');
tgForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('tgEmail');
  const val = input.value.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  if (!valid) {
    tgMsg.textContent = '— проверьте e-mail';
    tgMsg.style.color = 'var(--rust)';
    tgMsg.classList.add('is-show');
    return;
  }
  tgMsg.textContent = '— спасибо. напишем одно письмо в сезон.';
  tgMsg.style.color = 'var(--ink)';
  tgMsg.classList.add('is-show');
  input.value = '';
});

/* ───────────── FOOTER MARK — letters rise ───────────── */
gsap.from('.foot__mark span', {
  y: '100%',
  opacity: 0,
  duration: 1.2,
  stagger: 0.08,
  ease: 'expo.out',
  scrollTrigger: { trigger: '.foot__mark', start: 'top 88%' }
});

/* ───────────── MAGNETIC BUTTONS ───────────── */
document.querySelectorAll('.btn, .nav__cta').forEach(btn => {
  btn.addEventListener('mousemove', (e) => {
    const r = btn.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2;
    const y = e.clientY - r.top - r.height / 2;
    gsap.to(btn, { x: x * 0.18, y: y * 0.28, duration: 0.5, ease: 'power3.out' });
  });
  btn.addEventListener('mouseleave', () => {
    gsap.to(btn, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, .5)' });
  });
});

/* ───────────── LAZY REFRESH on images load ───────────── */
window.addEventListener('load', () => {
  const imgs = document.querySelectorAll('img');
  let loaded = 0;
  imgs.forEach(img => {
    if (img.complete) { loaded++; return; }
    img.addEventListener('load', () => {
      loaded++;
      if (loaded === imgs.length) ScrollTrigger.refresh();
    });
    img.addEventListener('error', () => {
      loaded++;
      img.style.opacity = '0';
      const parent = img.parentElement;
      if (parent) parent.style.background = 'linear-gradient(135deg, var(--bone-3), var(--bone-2))';
    });
  });
  setTimeout(() => ScrollTrigger.refresh(), 600);
});

/* resize ScrollTrigger */
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => ScrollTrigger.refresh(), 180);
});
