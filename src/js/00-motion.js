// Motion layer, built on Motion (motion.dev, the vanilla-JS sibling of Framer Motion).
// Every effect is skipped when Motion fails to load or the user prefers reduced motion.
const FX = (() => {
  const M = window.Motion;
  const reduced = () => !M || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spring = { type: 'spring', stiffness: 380, damping: 30 };
  const run = (fn) => { if (reduced()) return null; try { return fn(); } catch (error) { console.warn('Animation skipped', error); return null; } };

  // Content entering the screen: fade and rise, children staggered.
  function enter(el, { y = 14, delay = 0 } = {}) {
    if (!el) return;
    run(() => M.animate(el, { opacity: [0, 1], y: [y, 0] }, { ...spring, delay }));
  }
  function stagger(nodes, { y = 16, scale = 1, max = 40, gap = 0.035, delay = 0 } = {}) {
    const list = [...nodes].slice(0, max);
    if (!list.length) return;
    run(() => M.animate(list, { opacity: [0, 1], y: [y, 0], scale: [scale, 1] }, { ...spring, delay: M.stagger(gap, { startDelay: delay }) }));
  }
  function page(el) {
    if (!el) return;
    enter(el.querySelector('.ph'), { y: -10 });
    stagger(el.querySelectorAll('.card, .prize, .post, .ev, .season, .grid .stamp, .mem'), { delay: 0.05, max: 60, gap: 0.02 });
  }
  function pop(el, amount = 1.18) {
    if (!el) return;
    run(() => M.animate(el, { scale: [1, amount, 1] }, { duration: 0.45, ease: 'easeOut' }));
  }
  // A stamp landing on the Passport.
  function stamp(el) {
    if (!el) return;
    el.scrollIntoView?.({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    run(() => M.animate(el, { scale: [2.4, 0.9, 1], rotate: [-18, 4, 0], opacity: [0, 1, 1] }, { duration: 0.7, ease: [0.2, 0.9, 0.25, 1], delay: 0.25 }));
  }
  // Points total counting up or down.
  function count(el, from, to, format = (n) => n) {
    if (!el) return;
    if (reduced() || from === to || !Number.isFinite(from)) { el.textContent = format(to); return; }
    run(() => M.animate(from, to, { duration: Math.min(1.2, 0.4 + Math.abs(to - from) / 800), ease: 'easeOut', onUpdate: (v) => { el.textContent = format(Math.round(v)); } }));
    pop(el.closest('.pill') || el, 1.1);
  }
  // Confetti in Coke red, gold and white from a point on screen.
  function burst(x = innerWidth / 2, y = innerHeight / 2, count = 26) {
    run(() => {
      const host = document.getElementById('scr') || document.body;
      const box = host.getBoundingClientRect();
      const colours = ['#E3001B', '#F5B21B', '#FFFFFF', '#B00009'];
      for (let i = 0; i < count; i++) {
        const bit = document.createElement('i');
        const size = 6 + Math.random() * 6;
        bit.className = 'fx-bit';
        Object.assign(bit.style, { left: x - box.left + 'px', top: y - box.top + 'px', width: size + 'px', height: size * (Math.random() < 0.5 ? 1 : 0.45) + 'px', background: colours[i % colours.length] });
        host.appendChild(bit);
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const distance = 70 + Math.random() * 110;
        M.animate(bit, {
          x: [0, Math.cos(angle) * distance], y: [0, Math.sin(angle) * distance + 90],
          rotate: [0, (Math.random() - 0.5) * 540], opacity: [1, 1, 0]
        }, { duration: 1 + Math.random() * 0.5, ease: [0.1, 0.8, 0.3, 1] }).then(() => bit.remove());
      }
    });
  }
  function burstFrom(el, count) {
    if (!el) return burst(undefined, undefined, count);
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, count);
  }
  // Springy press feedback on every button.
  document.addEventListener('pointerdown', (event) => {
    const button = event.target.closest?.('.btn, .round, nav button, .stamp, .mem, .ev, .home-opening, .week');
    if (!button || button.disabled) return;
    run(() => {
      M.animate(button, { scale: 0.95 }, { type: 'spring', stiffness: 600, damping: 30 });
      const release = () => { M.animate(button, { scale: 1 }, { type: 'spring', stiffness: 500, damping: 15 }); removeEventListener('pointerup', release); removeEventListener('pointercancel', release); };
      addEventListener('pointerup', release); addEventListener('pointercancel', release);
    });
  }, { passive: true });

  // Signature move: points landing in the house pot make the red house card fizz.
  function fizz(el, count = 16) {
    if (!el) return;
    run(() => {
      for (let i = 0; i < count; i++) {
        const bubble = document.createElement('i');
        const size = 4 + Math.random() * 9;
        bubble.className = 'fizz';
        Object.assign(bubble.style, { left: (6 + Math.random() * 88) + '%', width: size + 'px', height: size + 'px' });
        el.appendChild(bubble);
        const rise = el.clientHeight + 30;
        M.animate(bubble, { y: [0, -rise], x: [0, (Math.random() - 0.5) * 18], opacity: [0, 0.9, 0] },
          { duration: 1.1 + Math.random() * 0.8, delay: Math.random() * 0.5, ease: [0.25, 0.6, 0.35, 1] }).then(() => bubble.remove());
      }
    });
  }

  return { enter, stagger, page, pop, stamp, count, burst, burstFrom, fizz, reduced };
})();
