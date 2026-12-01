/* snowball · vision — couche d'affichage alternative (proposition).
   Mêmes données, mêmes calculs, même questionnaire d'accueil que l'appli classique :
   seule la façon de montrer change. 3 écrans : Aujourd'hui · Demain · Moi. */
(() => {
  const classicRender = render;
  const VROUTES = ['', 'demain', 'moi'];
  const ICON = () => (document.querySelector('link[rel="apple-touch-icon"]') || {}).href || '';
  const r0 = v => Math.round(v);

  // --- Les chiffres de cette vision ---
  function vFigures() {
    const K = keyFigures(), B = K.B;
    const finEnvs = S.envs.filter(e => TYPES[e.type].c !== 'Immobilier');
    const fin = agg(finEnvs.flatMap(e => e.lines)).v;
    const cash = S.envs.filter(e => TYPES[e.type].nc).reduce((t, e) => t + agg(e.lines).v, 0);
    const liv = cash > 0 ? S.envs.filter(e => TYPES[e.type].nc).reduce((t, e) => t + agg(e.lines).v * livretRate(e), 0) / cash / 100 : 0.017;
    const inv = Math.max(0, fin - cash);
    const save_ = Math.max(0, K.cap) + K.prov;                        // ce que vous mettez de côté chaque mois
    const ret = (inv * 0.04 + cash * liv) / 12;                        // ce que l'argent rapporte (hypothèse 4 % sur les placements)
    const fees = K.sm.f / 12;                                          // frais
    const inflL = cash * Math.max(0, infl() / 100 - liv) / 12;         // ce que l'inflation grignote sur les livrets
    const loanL = [...propertyLines().map(x => x.l.loan).filter(L => L && L.amt > 0 && !L.partial), ...loansList().filter(L => L.amt > 0 && !L.partial)];
    const interest = loanL.reduce((t, L) => { const c = loanCalc(L); return t + (c.crd > 0 ? c.crd * (L.rate || 0) / 1200 : 0); }, 0);  // intérêts du mois en cours
    const grow = save_ + ret, melt = fees + inflL + interest;
    const monthsSpend = (K.spend + K.ann) > 0 ? fin / (K.spend + K.ann) : null;
    return { K, B, fin, cash, inv, save_, ret, fees, inflL, interest, grow, melt, vel: grow - melt, monthsSpend };
  }
  const yrsMonths = m => { const y = Math.floor(m / 12), mo = Math.round(m % 12); return [y ? `${y} an${y > 1 ? 's' : ''}` : '', mo ? `${mo} mois` : ''].filter(Boolean).join(' et ') || 'moins d’un mois'; };

  // --- La boule de neige : sa taille suit le patrimoine net ---
  function orb(net) {
    const r = Math.max(46, Math.min(92, 46 + 18 * Math.log10(Math.max(1, net) / 5000 + 1)));
    const flakes = [...Array(14)].map((_, i) => `<circle class="flake" cx="${(i * 37) % 340 + 10}" cy="0" r="${1 + (i % 3) * .6}" fill="#fff" opacity=".7" style="animation-delay:-${(i * .53).toFixed(2)}s"/>`).join('');
    return svgEl(`<svg class="vz-orb" viewBox="0 0 360 250" aria-hidden="true"><defs>
      <radialGradient id="vzg" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#3B6BFF" stop-opacity=".45"/><stop offset="1" stop-color="#3B6BFF" stop-opacity="0"/></radialGradient>
      <radialGradient id="vzb" cx=".34" cy=".3" r=".85"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#EEF3FF"/><stop offset=".8" stop-color="#C3D3FF"/><stop offset="1" stop-color="#8FA9F0"/></radialGradient>
      <filter id="vzs"><feGaussianBlur stdDeviation="6"/></filter></defs>
      <circle cx="180" cy="128" r="${r * 1.7}" fill="url(#vzg)"/>${flakes}
      <ellipse cx="184" cy="${128 + r * 1.02}" rx="${r * .8}" ry="${r * .13}" fill="#000" opacity=".55" filter="url(#vzs)"/>
      <circle cx="180" cy="128" r="${r}" fill="url(#vzb)"/>
      <ellipse cx="${180 - r * .34}" cy="${128 - r * .4}" rx="${r * .28}" ry="${r * .16}" transform="rotate(-32 ${180 - r * .34} ${128 - r * .4})" fill="#fff" opacity=".9" filter="url(#vzs)"/></svg>`);
  }

  // --- Écran 1 : Aujourd'hui ---
  function vNow() {
    const F = vFigures(), K = F.K, box = h('div', { class: 'vz' });
    box.append(top());
    if (!S.envs.length) { box.append(h('div', { class: 'vz-card', style: 'text-align:center' }, h('div', { class: 'vz-free' }, 'Votre snowball vous attend'), h('p', { class: 'vz-sub' }, 'Quelques questions et elle prend forme.'), h('button', { class: 'vz-btn', onclick: () => openWizard() }, 'Commencer'))); return box; }
    box.append(h('div', { class: 'vz-hero' }, orb(K.net),
      h('div', { class: 'vz-k' }, 'Votre snowball'), h('div', { class: 'vz-big num' }, nE(K.net)),
      h('div', { class: 'vz-vel' + (F.vel < 0 ? ' neg' : '') }, (F.vel >= 0 ? '▲ elle grossit de ' : '▼ elle fond de ') + nE(Math.abs(F.vel)) + ' par mois'),
      K.d365 != null ? h('div', { class: 'vz-sub' }, `${sE(K.d365)} en un an`) : null));

    // Une seule chose à faire
    const todo = monthPlan().filter(x => !x.done);
    const t = todo[0];
    box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'À faire maintenant', todo.length > 1 ? h('b', null, `puis ${todo.length - 1} autre${todo.length > 2 ? 's' : ''}`) : null),
      t ? h('div', { class: 'vz-do' }, t.logo ? lineLogo(t.logo, 44) : h('span', { class: 'vz-ico' }, getIcon('wallet', 18)), h('div', { class: 'vz-do-t' }, h('b', null, t.t), h('span', null, t.s)), t.fn ? h('button', { class: 'vz-btn', onclick: t.fn }, t.btn || 'Valider') : null)
        : h('div', { class: 'vz-ok' }, getIcon('check', 18), 'Tout est fait ce mois-ci')));

    // Liberté : combien de temps sans revenus
    if (F.monthsSpend != null) box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'Votre liberté'),
      h('div', { class: 'vz-free' }, 'Vous pourriez vivre ', h('em', null, yrsMonths(F.monthsSpend)), ' sans revenus',
        h('small', null, `Avec vos ${nE(F.fin)} de placements, au rythme de vos dépenses (${nE(K.spend + K.ann)} par mois). L’immobilier n’est pas compté.`))));

    // Grossir / fondre
    const li = (k, v) => h('li', null, h('span', null, k), h('span', null, nE(v)));
    box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'Chaque mois', h('b', null, 'grossir ou fondre')),
      h('div', { class: 'vz-bal' },
        h('div', { class: 'g' }, h('b', null, '+ ' + nE(F.grow)), h('span', null, 'la font grossir'), h('ul', null, li('Votre épargne', F.save_), li('Ce que l’argent rapporte', F.ret))),
        h('div', { class: 'f' }, h('b', null, '− ' + nE(F.melt)), h('span', null, 'la font fondre'), h('ul', null, li('Frais', F.fees), F.inflL > 0.5 ? li('Inflation sur les livrets', F.inflL) : null, F.interest > 0.5 ? li('Intérêts de crédit', F.interest) : null))),
      h('div', { class: 'vz-net' }, 'Pour 1 € qui fait fondre votre snowball, ', h('b', null, F.melt > 0 ? (F.grow / F.melt).toFixed(1).replace('.', ',') + ' €' : 'plusieurs euros'), ' la font grossir.')));

    // Projets : des jalons
    const G = gl(), X = goalCalc();
    if (G.length) box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'Vos jalons', h('b', null, `${G.filter(g => isGoalDone(g, X[g.id] || { funded: 0 })).length} / ${G.length} atteints`)),
      h('div', { class: 'vz-ms' }, ...G.slice().sort((a, b) => a.date.localeCompare(b.date)).map(g => {
        const x = X[g.id] || { funded: 0 }, p = Math.min(1, x.funded / Math.max(1, g.target)), done = isGoalDone(g, x);
        const ring = svgEl(`<svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="5"/><circle cx="22" cy="22" r="18" fill="none" stroke="${done ? '#4ADE9B' : '#9CC2FF'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(113.1 * p).toFixed(1)} 113.1" transform="rotate(-90 22 22)"/><text x="22" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${Math.round(p * 100)}%</text></svg>`);
        return h('button', { class: 'vz-m', onclick: () => go('#/g/' + g.id) }, ring, h('b', null, g.name), h('span', null, done ? 'atteint' : fmtGoalDate(new Date(g.date))));
      }))));
    return box;
  }

  // --- Écran 2 : Demain ---
  let YRS = 10, PMT = null;
  function vTomorrow() {
    const F = vFigures(), K = F.K, box = h('div', { class: 'vz' });
    if (PMT == null) PMT = Math.round(F.save_ / 50) * 50;
    box.append(top());
    const big = h('div', { class: 'vz-big num' }), sub = h('div', { class: 'vz-sub' }), chart = h('div'), split = h('div', { class: 'vz-split' }), leg = h('div', { class: 'vz-leg' }), goals = h('div');
    const yL = h('b'), mL = h('b');
    const ys = h('input', { type: 'range', min: 1, max: 30, value: YRS }), ms = h('input', { type: 'range', min: 0, max: Math.max(2000, Math.ceil(F.save_ / 500) * 500 + 500), step: 50, value: PMT });
    const draw = () => {
      YRS = +ys.value; PMT = +ms.value;
      const pv = Math.max(0, K.net), fv = fvCalc(pv, PMT, 0.04, YRS), paid = PMT * 12 * YRS, gains = Math.max(0, fv - pv - paid);
      yL.textContent = `${YRS} an${YRS > 1 ? 's' : ''} · en ${nowYear() + YRS}`; mL.textContent = `${nE(PMT)} par mois`;
      big.textContent = nE(fv);
      sub.textContent = `dans ${YRS} an${YRS > 1 ? 's' : ''}, si vous mettez ${nE(PMT)} de côté chaque mois (hypothèse 4 % par an, avant impôts et inflation)`;
      const tot = pv + paid + gains || 1;
      split.replaceChildren(...[[pv, '#5B8CFF'], [paid, '#9CC2FF'], [gains, '#4ADE9B']].map(([v, c]) => h('i', { style: `width:${(v / tot * 100).toFixed(1)}%;background:${c}` })));
      leg.replaceChildren(...[['Aujourd’hui', pv, '#5B8CFF'], ['Vos versements', paid, '#9CC2FF'], ['L’effet boule de neige', gains, '#4ADE9B']].map(([k, v, c]) => h('span', null, h('i', { style: `background:${c}` }), `${k} ${nE(v)}`)));
      // courbe et jalons des projets
      const W = 340, H = 200, pts = [...Array(YRS * 12 + 1)].map((_, m) => fvCalc(pv, PMT, 0.04, m / 12)), mx = Math.max(...pts, 1);
      const X = m => (m / (YRS * 12) * (W - 20) + 10).toFixed(1), Y = v => (H - 20 - v / mx * (H - 40)).toFixed(1);
      const line = pts.map((v, m) => `${m ? 'L' : 'M'}${X(m)} ${Y(v)}`).join('');
      const XG = goalCalc(), flags = gl().filter(g => { const n = monthsLeft(new Date(g.date)); return n > 0 && n <= YRS * 12 && !isGoalDone(g, XG[g.id] || { funded: 0 }); }).map(g => { const n = monthsLeft(new Date(g.date)); return `<line x1="${X(n)}" x2="${X(n)}" y1="${Y(pts[n])}" y2="${H - 20}" stroke="rgba(255,255,255,.25)" stroke-dasharray="3 4"/><circle cx="${X(n)}" cy="${Y(pts[n])}" r="5" fill="#FFC27A"/><text x="${X(n)}" y="${+Y(pts[n]) - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#FFC27A">${escH(g.name.slice(0, 14))}</text>`; }).join('');
      chart.replaceChildren(svgEl(`<svg class="vz-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="vzc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B8CFF" stop-opacity=".45"/><stop offset="1" stop-color="#5B8CFF" stop-opacity="0"/></linearGradient></defs><path d="${line} L${X(YRS * 12)} ${H - 20} L10 ${H - 20}Z" fill="url(#vzc)"/><path d="${line}" fill="none" stroke="#9CC2FF" stroke-width="2.5"/>${flags}<text x="10" y="${H - 4}" font-size="11" fill="#8A95AD">aujourd’hui</text><text x="${W - 10}" y="${H - 4}" text-anchor="end" font-size="11" fill="#8A95AD">${nowYear() + YRS}</text></svg>`));
      // projets : en bonne voie ?
      const X2 = goalCalc(), open = gl().filter(g => !isGoalDone(g, X2[g.id] || { funded: 0 }));
      const need = open.reduce((t, g) => t + goalEffort(g, X2[g.id] || { funded: 0 }).effort, 0);
      goals.replaceChildren(...open.map(g => { const e = goalEffort(g, X2[g.id] || { funded: 0 }); const ok = PMT >= need; return h('div', { class: 'vz-goal' }, h('b', null, g.name), h('span', null, `${nE(e.effort)} / mois`), h('span', { class: 'vz-pill ' + (ok ? 'ok' : 'ko') }, ok ? 'en bonne voie' : 'à renforcer')); }));
    };
    ys.oninput = draw; ms.oninput = draw;
    box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'Demain', h('b', null, 'votre snowball dans le temps')), big, sub, chart,
      h('div', { class: 'vz-sl' }, h('label', null, 'Horizon', yL), ys), h('div', { class: 'vz-sl' }, h('label', null, 'Chaque mois', mL), ms), split, leg));
    if (gl().length) box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'Vos projets à ce rythme'), goals));
    draw();
    return box;
  }

  // --- Écran 3 : Moi (le détail, pour qui veut) ---
  function vMe() {
    const K = keyFigures(), box = h('div', { class: 'vz' });
    box.append(top());
    box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'Mes comptes', h('b', null, nE(K.a.v))),
      ...S.envs.slice().sort((a, b) => agg(b.lines).v - agg(a.lines).v).map(e => { const a = agg(e.lines), g = a.c > 0 && !TYPES[e.type].nc ? (a.v - a.c) / a.c : null;
        return h('button', { class: 'vz-row', onclick: () => go('#/e/' + e.id) }, bankLogo(e, 36) || h('span', { class: 'vz-ico' }, getIcon('wallet', 16)),
          h('div', { class: 'vz-row-t' }, h('b', null, e.name), h('span', null, [e.bank, TYPES[e.type].n].filter(Boolean).join(' · '))),
          h('div', { class: 'vz-row-v num' }, nE(a.v), g != null ? h('small', { class: g >= 0 ? 'vz-up' : 'vz-dn' }, (g >= 0 ? '+' : '−') + Math.abs(g * 100).toFixed(1).replace('.', ',') + ' %') : null)); })));
    const link = (ic, t, s, fn) => h('button', { class: 'vz-row', onclick: fn }, h('span', { class: 'vz-ico' }, getIcon(ic, 16)), h('div', { class: 'vz-row-t' }, h('b', null, t), h('span', null, s)), getIcon('chevron-right', 16));
    box.append(h('div', { class: 'vz-card' }, h('div', { class: 'vz-h' }, 'Le détail'),
      link('calculator', 'Budget du mois', `il vous reste ${nE(K.cap)} par mois`, () => go('#/u')),
      link('percent', 'Frais, impôts et crédits', `${nE(K.sm.f)} de frais par an`, () => go('#/n/d')),
      link('target', 'Mes projets', `${gl().length} projet${gl().length > 1 ? 's' : ''}`, () => go('#/g')),
      link('calendar', 'Mon plan, mois par mois', 'achats et mises de côté', () => go('#/s/d')),
      link('plus', 'Ajouter', 'un compte, un titre, un crédit, un projet…', () => openAddMenu()),
      link('edit', 'Réglages', 'apparence, sauvegarde, code', () => openSettingsModal())));
    box.append(h('div', { class: 'vz-sub', style: 'text-align:center;margin-top:18px' }, 'Proposition « vision » · ', h('a', { href: 'index.html', style: 'color:#9CC2FF' }, 'revenir à l’appli classique')));
    return box;
  }

  function top() {
    return h('div', { class: 'vz-top' }, h('div', { class: 'vz-wm' }, h('img', { src: ICON(), alt: '' }), 'snowball'),
      h('div', { class: 'vz-acts' }, (() => { const b = h('button', { class: 'vz-ic', 'aria-label': 'Masquer les montants', onclick: () => { toggleDiscreet(); b.innerHTML = eyeSvg(!!S.hide); } }); b.innerHTML = eyeSvg(!!S.hide); return b; })(), h('button', { class: 'vz-ic', 'aria-label': 'Ajouter', onclick: () => openAddMenu() }, getIcon('plus', 18))));
  }
  function dock(k) {
    const a = (href, t, key) => h('a', { href, class: k === key ? 'on' : '' }, t);
    return h('div', { class: 'vz-dock' },
      h('button', { class: 'vz-ask', onclick: () => openAIModal() }, getIcon('star', 16), 'Demander à une IA…'),
      h('div', { class: 'vz-nav' }, a('#/', 'Aujourd’hui', ''), a('#/demain', 'Demain', 'demain'), a('#/moi', 'Moi', 'moi')));
  }

  render = function () {
    if (WZ_OPEN) return;
    const k = (location.hash || '#/').slice(2).split('/')[0] || '';
    if (!VROUTES.includes(k)) {
      document.body.classList.remove('vision'); const d = document.querySelector('.vz-dock'); if (d) d.remove();
      classicRender();
      // écrans de détail de l'appli classique : un bouton pour revenir à la vision
      $('#app').prepend(h('button', { class: 'n-back', style: 'margin-bottom:6px;color:var(--primary)', onclick: () => go('#/moi') }, getIcon('chevron-left', 15), 'Revenir à la vision'));
      return;
    }
    document.body.classList.add('vision');
    try { if (S.envs.length) recordHist(netWorthNow()); } catch (e) {}
    $('#app').replaceChildren(k === 'demain' ? vTomorrow() : k === 'moi' ? vMe() : vNow());
    const old = document.querySelector('.vz-dock'); if (old) old.remove();
    document.body.append(dock(k));
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = '#060A14';
  };
})();
