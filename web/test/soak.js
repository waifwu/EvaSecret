// Plays the whole game by itself at full speed with random choices. Paste into the browser console after pressing Start;
// watch the `soak` object. It stops at the first error. Set soak.moves = false to let it run out of moves and lose.
window.soak = { cards: 0, choices: 0, movies: 0, runs: 0, questions: 0, chapters: {}, errors: [], moves: true, on: true };
{
  const zz = ms => new Promise(r => setTimeout(r, ms)), any = a => a[Math.floor(Math.random() * a.length)], warn = console.warn;
  console.warn = (...a) => { soak.errors.push(a.join(' ')); warn(...a); }; addEventListener('unhandledrejection', e => soak.errors.push(`rejection ${e.reason}`));
  game.toTitle();
  (async () => {
    while (soak.on) {
      await zz(15); if (!document.getElementById('problem').hidden) { soak.errors.push(document.getElementById('problem-text').textContent); break; }
      if (!document.getElementById('movie').hidden) { soak.movies++; game.next(); continue; }
      const s = document.querySelector('.screen'); if (!s || s.inert || s.querySelector('[inert]')) { if (!game.fast) game.setFast(true); if (!s && soak.moves && game.vars.get('$te') < 5) game.vars.set('$te', 5); continue; }
      const named = n => [...s.querySelectorAll('button')].find(b => b.ariaLabel === n), plates = [...s.querySelectorAll('.plate')], options = [...s.querySelectorAll('.choice')];
      if (plates.length) {
        soak.cards++; const c = game.vars.get('$chapter'); soak.chapters[c] = (soak.chapters[c] ?? 0) + 1; const p = any(plates); if (p.getAttribute('aria-current') !== 'true') p.click(); p.click();
      } else if (options.length) { soak.choices++; any(options).click(); } else if (named('New game')) { soak.runs++; named('New game').click(); } else if (named('No')) { soak.questions++; any([named('Yes'), named('No')]).click(); } else (named('Main game') ?? named('Continue'))?.click();
    }
  })();
}
