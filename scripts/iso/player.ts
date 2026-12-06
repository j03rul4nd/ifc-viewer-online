// Playback of the animated explainers: CSS does the motion (transform and
// opacity only, see MOTION_CSS in figure.ts); this binds each figure to the
// viewport and to its replay / pause buttons. Same code inline on the static
// pages (PLAYER_JS) and imported by the blog component (bindIsx).
//
// Without this script, or with prefers-reduced-motion, the figure is simply
// its final state: the animation only runs while `.isx-on` is set.

export function bindIsx(root: ParentNode): void {
  const figs = root.querySelectorAll<HTMLElement>('.isx-fig[data-isx]:not([data-isx-bound])')
  figs.forEach((fig) => {
    fig.setAttribute('data-isx-bound', '')
    let userPaused = false
    const toggle = fig.querySelector<HTMLButtonElement>('[data-isx-act="toggle"]')
    const replay = fig.querySelector<HTMLButtonElement>('[data-isx-act="replay"]')
    const setPaused = (p: boolean) => {
      fig.classList.toggle('isx-paused', p)
      if (toggle) {
        toggle.setAttribute('aria-pressed', String(p))
        toggle.setAttribute('aria-label', (p ? toggle.dataset.play : toggle.dataset.pause) || '')
      }
    }
    const start = () => {
      fig.classList.remove('isx-on')
      void fig.offsetWidth // restart the CSS animations
      fig.classList.add('isx-on')
    }
    toggle?.addEventListener('click', () => { userPaused = !fig.classList.contains('isx-paused'); setPaused(userPaused) })
    replay?.addEventListener('click', () => { userPaused = false; setPaused(false); start() })
    if (typeof IntersectionObserver === 'undefined') { start(); return }
    new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.isIntersecting) { if (!fig.classList.contains('isx-on')) start(); if (!userPaused) setPaused(false) }
        else if (fig.classList.contains('isx-on')) setPaused(true)
      }
    }, { threshold: 0.35 }).observe(fig)
  })
}

/** Inline script for a static page: the same logic as bindIsx, plain ES5, bound once. */
export const PLAYER_JS = "(function(){if(window.__isx)return;window.__isx=1;function bind(){document.querySelectorAll('.isx-fig[data-isx]:not([data-isx-bound])').forEach(function(fig){fig.setAttribute('data-isx-bound','');var up=false,t=fig.querySelector('[data-isx-act=toggle]'),r=fig.querySelector('[data-isx-act=replay]');function sp(p){fig.classList.toggle('isx-paused',p);if(t){t.setAttribute('aria-pressed',String(p));t.setAttribute('aria-label',(p?t.dataset.play:t.dataset.pause)||'')}}function st(){fig.classList.remove('isx-on');void fig.offsetWidth;fig.classList.add('isx-on')}t&&t.addEventListener('click',function(){up=!fig.classList.contains('isx-paused');sp(up)});r&&r.addEventListener('click',function(){up=false;sp(false);st()});if(!('IntersectionObserver' in window)){st();return}new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){if(!fig.classList.contains('isx-on'))st();if(!up)sp(false)}else if(fig.classList.contains('isx-on'))sp(true)})},{threshold:.35}).observe(fig)})}document.readyState==='loading'?document.addEventListener('DOMContentLoaded',bind):bind()})()"
