// Calm, app-wide motion. Everything respects "reduce motion" in the system settings.
// - Cards on every page fade up as they scroll into view, a few at a time (staggered).
// - A thin progress line under the top bar shows how far down the page you are.
// - The home pet drifts a little slower than the page (soft parallax); the top bar gains a shadow once you scroll.
import { useEffect } from 'react';

const CARDS = [
  '.set-group', '.fr-card', '.fr-guide-cta', '.gd-card', '.cr-hero', '.cr-card', '.cr-next', '.lc', '.card',
  '.st-upload', '.st-preview', '.st-panel', '.ro-card', '.tc', '.ui-stage', '.hs-head', '.mk-faces > *', '.cr-rows > li', '.fr-item',
].join(',');

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reveal cards on scroll. Re-runs when the screen changes and picks up cards added later (chat replies, lists). */
export function useScrollReveal(rootSel: string, screenKey: string) {
  useEffect(() => {
    const root = document.querySelector(rootSel);
    if (!root || reduced() || typeof IntersectionObserver === 'undefined') return;
    let batch = 0, batchTimer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.setProperty('--mv-d', `${Math.min(batch++, 6) * 70}ms`); // cards that appear together come in one after another
        el.classList.add('mv-in');
        io.unobserve(el);
      }
      clearTimeout(batchTimer);
      batchTimer = setTimeout(() => { batch = 0; }, 120);
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    const scan = () => root.querySelectorAll<HTMLElement>(CARDS).forEach(el => {
      if (el.classList.contains('mv') || el.closest('.rv:not(.in)')) return; // the home page has its own reveal
      el.classList.add('mv'); io.observe(el);
    });
    scan();
    const mo = new MutationObserver(() => scan());
    mo.observe(root, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); clearTimeout(batchTimer); };
  }, [rootSel, screenKey]);
}

/** Scroll progress line, top-bar shadow and the home parallax, driven by one rAF-throttled listener. */
export function useScrollEffects() {
  useEffect(() => {
    const doc = document.documentElement;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY, max = Math.max(1, doc.scrollHeight - innerHeight);
      doc.style.setProperty('--scroll-p', String(Math.min(1, y / max)));
      doc.style.setProperty('--scroll-y', reduced() ? '0' : String(Math.min(y, 900)));
      doc.classList.toggle('scrolled', y > 8);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, []);
}
