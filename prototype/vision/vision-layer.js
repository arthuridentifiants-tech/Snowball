/* snowball · vision v2 — même visuel que l'appli, autre organisation (proposition, décembre 2026).
   Partis pris :
   1. L'accueil ne montre pas des chiffres mais des DÉCISIONS, classées par euros en jeu, chacune avec son bouton.
   2. Le patrimoine est rangé par DISPONIBILITÉ (tout de suite, en quelques jours, bloqué, immobilier), pas par type de compte.
   3. Budget, plan et « à faire » ne font qu'un : le trajet de l'argent du mois, jusqu'à l'euro qui n'a pas de destination.
   Mêmes données, mêmes calculs, même questionnaire d'accueil (inchangé). */
(() => {
  const classicRender = render;
  const VR = ['', 'patrimoine', 'mois'];
  const R = 0.04, Y20 = 20;
  const fvGap = (m, r1, r2, y) => fvCalc(0, m, r1, y) - fvCalc(0, m, r2, y);
  const pill = (label, fn, cc) => h('button', { class: 'n-pill', style: `--cc: ${cc || 'var(--ch4)'}; --cl: ${cc ? 'color-mix(in srgb, ' + cc + ' 14%, transparent)' : 'var(--ch4-l)'};`, onclick: ev => { ev.stopPropagation(); fn(); } }, label);

  // ---------- Les décisions, classées par euros en jeu ----------
  function decisions() {
    const K = keyFigures(), Y = nowYear(), M = nowMonth(), T = getStrategy(Y), out = [];
    const nc = S.envs.filter(e => TYPES[e.type].nc), cash = nc.reduce((t, e) => t + agg(e.lines).v, 0);
    const liv = cash > 0 ? nc.reduce((t, e) => t + agg(e.lines).v * livretRate(e), 0) / cash / 100 : LIVRET_RATE / 100;
    const monthOut = K.spend + K.ann;
    const buysM = T.b.filter(b => b.m === M).reduce((t, b) => t + b.amt, 0);

    // Précaution d'abord : sans elle, rien d'autre ne compte
    if (monthOut > 0 && cash < 3 * monthOut) out.push({ rank: 1e12, ic: 'shield', col: 'var(--down)',
      t: 'Constituez d’abord votre épargne de précaution',
      s: `Vos livrets couvrent ${fr1(cash / monthOut)} mois de dépenses. Visez 6 mois, soit ${nE(6 * monthOut)}, avant d’investir davantage.`,
      gain: `${nE(Math.max(0, 6 * monthOut - cash))} à réunir`, acts: [['Programmer une mise de côté', () => openAddProvModal(Y)]] });

    // L'argent du mois qui n'a pas de destination
    const free = K.cap - buysM;
    if (K.B.rev > 0 && free > 50) { const g = fvGap(free, R, liv, Y20); out.push({ rank: g, ic: 'wallet', col: 'var(--ch4)',
      t: `${nE(free)} par mois n’ont pas de destination`,
      s: `C’est ce qui reste chaque mois une fois vos dépenses et vos achats programmés payés. Sur un livret il rapporte ${fr1(liv * 100)} % ; investi, plutôt 4 %.`,
      gain: `≈ ${sE(g)} dans 20 ans`, acts: [['Planifier un achat', () => openAddBuyModal(Y)], ['Mettre de côté', () => openAddProvModal(Y)]] }); }

    // L'argent qui dort au-delà de 6 mois de précaution
    const idle = monthOut > 0 ? cash - 6 * monthOut : 0;
    if (idle > 500) { const g = idle * (Math.pow(1 + R, Y20) - Math.pow(1 + liv, Y20)); out.push({ rank: g, ic: 'clock', col: 'var(--warn)',
      t: `${nE(idle)} dorment sur vos livrets`,
      s: `Au-delà de 6 mois de dépenses (${nE(6 * monthOut)}), cet argent perd du terrain face à l’inflation. Investissez-le petit à petit.`,
      gain: `≈ ${sE(g)} dans 20 ans`, acts: [['Planifier un achat', () => openAddBuyModal(Y)]] }); }

    // Les comptes trop chers
    S.envs.forEach(e => { const v = agg(e.lines).v, pc = v > 0 ? fees(e) / v : 0; if (v > 1000 && pc > 0.004) { const g = v * (Math.pow(1 + R - 0.002, Y20) - Math.pow(1 + R - pc, Y20)); out.push({ rank: g, ic: 'percent', col: 'var(--ch2)',
      t: `${e.name} vous coûte ${fr1(pc * 100)} % par an`,
      s: `Soit ${nE(fees(e))} cette année. Des supports à 0,2 % (ETF) feraient le même travail pour beaucoup moins.`,
      gain: `≈ ${sE(g)} dans 20 ans`, acts: [['Voir ce compte', () => go('#/e/' + e.id)]] }); } });

    // Le bon compte pour les achats : PEA plutôt que compte-titres
    const pea = S.envs.find(e => e.type === 'pea'), cto = S.envs.filter(e => e.type === 'cto');
    const ctoM = T.b.filter(b => cto.some(c => c.id === b.env)).reduce((t, b) => t + b.amt, 0) / 12;
    if (pea && ctoM > 20) { const gains = fvCalc(0, ctoM, R, Y20) - ctoM * 12 * Y20, g = gains * (0.314 - 0.186); out.push({ rank: g, ic: 'briefcase', col: 'var(--ch1)',
      t: 'Faites vos achats d’actions européennes dans le PEA',
      s: `${nE(ctoM)} par mois partent sur le compte-titres, imposé à 31,4 % ; dans le PEA, après 5 ans, ce serait 18,6 %.`,
      gain: `≈ ${sE(g)} d’impôts en moins`, acts: [['Voir mon plan', () => go('#/s/d')]] }); }

    // Les projets : tiennent-ils ?
    const X = goalCalc(), open = gl().filter(g => !isGoalDone(g, X[g.id] || { funded: 0 }));
    const need = open.reduce((t, g) => t + goalEffort(g, X[g.id] || { funded: 0 }).effort, 0);
    if (open.length && need > Math.max(0, K.cap) + 1) out.push({ rank: (need - K.cap) * 12 * 5, ic: 'target', col: 'var(--ch3)',
      t: `Il manque ${nE(need - Math.max(0, K.cap))} par mois pour tenir vos projets`,
      s: `Ils demandent ${nE(need)} par mois, il vous reste ${nE(Math.max(0, K.cap))}. Repoussez une date, réduisez un montant ou dépensez moins.`,
      gain: `${open.length} projet${open.length > 1 ? 's' : ''} concerné${open.length > 1 ? 's' : ''}`, acts: [['Voir mes projets', () => go('#/g')]] });

    // La répartition visée
    const Tg = S.target || {}, tot = agg(allLines()).v;
    if (tot > 0 && CLASSES.some(c => Tg[c] != null)) { const gaps = CLASSES.map(c => ({ c, gap: (Tg[c] || 0) / 100 * tot - agg(classEnvs(c).flatMap(e => e.lines)).v })).sort((a, b) => b.gap - a.gap);
      if (gaps[0].gap > 1000) out.push({ rank: gaps[0].gap * 0.05, ic: 'pie-chart', col: 'var(--ch1)',
        t: `Orientez vos prochains achats vers : ${gaps[0].c}`,
        s: `Il manque ${nE(gaps[0].gap)} pour atteindre la répartition que vous visez, sans rien vendre.`,
        gain: `écart de ${nE(gaps[0].gap)}`, acts: [['Voir ma répartition', () => go('#/a/t')]] }); }

    // La sauvegarde
    const bk = backupDue(); if (bk) out.push({ rank: 1, ic: 'download', col: 'var(--muted)', t: 'Sauvegardez vos données', s: bk + '. Si Safari efface ses données, la sauvegarde permet de tout retrouver.', gain: '1 minute', acts: [['Sauvegarder', () => { exportData(); setTimeout(render, 300); }]] });
    return out.sort((a, b) => b.rank - a.rank);
  }

  let D_ALL = false;
  const dCard = d => h('div', { class: 'n-card vd' },
    h('div', { class: 'vd-h' }, h('span', { class: 'vd-ic', style: `--cc: ${d.col};` }, getIcon(d.ic, 16)), h('b', null, d.t)),
    h('p', null, d.s),
    h('div', { class: 'vd-f' }, h('span', { class: 'vd-gain' }, d.gain), h('div', { class: 'vd-acts' }, ...d.acts.map(([l, fn]) => pill(l, fn, 'var(--ch1)')))));

  // ---------- Écran 1 : À décider ----------
  function vDecide() {
    const K = keyFigures(), box = h('div', { class: 'n-view' });
    if (!S.envs.length) { box.append(nCard(h('div', { class: 'n-h1' }, sbT('Votre snowball vous attend')), h('p', { class: 'n-sub' }, 'Quelques questions et snowball vous dit quoi faire de votre argent.'), h('button', { class: 'n-detail-btn', onclick: () => openWizard() }, 'Commencer'))); return box; }
    box.append(h('div', { class: 'n-card n-hero' }, nKick(sbT('Votre snowball'), 'var(--ch1)'), h('div', { class: 'n-big num' }, nE(K.net)),
      K.d365 != null ? h('div', { class: 'n-hero-d' }, h('div', null, nPos(K.d365), ' sur 12 mois'), K.d30 != null ? h('div', null, nPos(K.d30), ' sur 30 jours') : null) : null));
    // la chose à valider ce mois-ci, s'il y en a une
    const todo = monthPlan().filter(x => !x.done);
    if (todo.length) { const t = todo[0]; box.append(nWh('À valider', 'var(--ch4)', todo.length > 1 ? `${todo.length} ce mois-ci ›` : null, () => go('#/mois')),
      nTight(h('div', { class: 'n-todo' }, t.logo ? h('span', { class: 'n-todo-lg' }, lineLogo(t.logo, 36)) : h('span', { class: 'n-ck' }), h('div', { class: 'n-tt' }, h('b', null, t.t), h('span', null, t.s)), t.fn ? pill(t.btn || 'Valider', t.fn) : null))); }
    const ds = decisions();
    box.append(nWh('À décider', 'var(--ch1)', ds.length ? 'classé par euros en jeu' : null));
    if (!ds.length) box.append(nTight(nRow({ t: 'Rien d’important à décider', s: 'Votre argent est bien rangé. Revenez le mois prochain.', lead: h('span', { class: 'n-ck', style: '--cc: var(--up);' }, '✓') })));
    (D_ALL ? ds : ds.slice(0, 3)).forEach(d => box.append(dCard(d)));
    if (ds.length > 3) box.append(h('button', { class: 'n-more n-unfold', 'aria-expanded': String(D_ALL), onclick: () => { D_ALL = !D_ALL; render(); } }, D_ALL ? 'Réduire' : `Voir les ${ds.length - 3} autres décisions`, getIcon('chevron-right', 14)));
    return box;
  }

  // ---------- Écran 2 : Ce que j'ai (rangé par disponibilité) ----------
  function vHave() {
    const K = keyFigures(), box = h('div', { class: 'n-view', style: '--cc: var(--ch1); --cl: var(--ch1-l);' }, nHead('Rangé par disponibilité', 'Ce que j’ai'));
    box.append(nCard(nKick('Patrimoine net'), h('div', { class: 'n-big num' }, nE(K.net)),
      h('div', { class: 'n-kv' }, h('div', null, h('span', null, 'Ce que vous possédez'), h('b', { class: 'num' }, nE(K.a.v))),
        K.debt > 0 ? h('div', null, h('span', null, 'Ce que vous devez'), h('b', { class: 'num n-neg' }, '− ' + nE(K.debt))) : null,
        K.sm.t > 0 ? h('div', null, h('span', null, 'Impôts si vous vendiez'), h('b', { class: 'num n-neg' }, '− ' + nE(K.sm.t))) : null)));
    const groups = [
      ['Disponible tout de suite', 'Livrets : pour les imprévus et les projets proches.', e => TYPES[e.type].nc, 'var(--up)'],
      ['Disponible en quelques jours', 'Placements : un impôt est possible sur les gains si vous vendez.', e => ['pea', 'cto', 'av', 'crypto', 'au'].includes(e.type), 'var(--ch1)'],
      ['Bloqué', 'Épargne salariale : disponible à l’échéance ou dans certains cas.', e => e.type === 'es', 'var(--warn)'],
      ['Long à vendre', 'Immobilier et crowdfunding.', e => ['im', 'cf'].includes(e.type), 'var(--ch3)']];
    groups.forEach(([t, s, f, c]) => { const es = S.envs.filter(f); if (!es.length) return; const tot = es.reduce((x, e) => x + agg(e.lines).v, 0);
      box.append(nWh(t, c, nE(tot)), nSub(s), nTight(...es.sort((a, b) => agg(b.lines).v - agg(a.lines).v).map(e => { const a = agg(e.lines), g = a.c > 0 && !TYPES[e.type].nc ? a.v - a.c : null;
        return nRow({ lead: bankLogo(e, 36) || h('span', { class: 'n-acc-i' }, getIcon(TYPES[e.type].icon || 'wallet', 16)), t: e.name, s: [e.bank, `${e.lines.length} ligne${e.lines.length > 1 ? 's' : ''}`].filter(Boolean).join(' · '), v: nE(a.v), vs: g != null ? nPos(g) : null, onclick: () => go('#/e/' + e.id) }); }))); });
    const L = loansList().filter(x => x.amt > 0), PL = propertyLines().filter(x => x.l.loan && x.l.loan.amt > 0);
    if (L.length || PL.length) box.append(nWh('Ce que vous devez', 'var(--down)', '− ' + nE(K.debt)), nTight(
      ...PL.map(({ e, l }) => { const c = loanCalc(l.loan); return nRow({ t: `Crédit · ${l.name}`, s: l.loan.partial ? 'conditions à compléter' : `${nE(c.tot)} par mois · fin ${MONTHS_L[c.endM]} ${c.endY}`, v: '− ' + nE(l.loan.partial ? l.loan.amt : c.crd), vc: 'var(--down)', onclick: () => go('#/e/' + e.id) }); }),
      ...L.map(x => { const c = loanCalc(x); return nRow({ t: x.name, s: x.partial ? 'conditions à compléter' : `${nE(c.tot)} par mois · fin ${MONTHS_L[c.endM]} ${c.endY}`, v: '− ' + nE(x.partial ? x.amt : c.crd), vc: 'var(--down)', onclick: () => openDebtEditor(x) }); })));
    const X = goalCalc(), G = gl();
    if (G.length) box.append(nWh('À quoi il servira', 'var(--ch3)', `${G.filter(g => isGoalDone(g, X[g.id] || { funded: 0 })).length} / ${G.length} atteints`), nTight(...G.slice().sort((a, b) => a.date.localeCompare(b.date)).map(g => { const x = X[g.id] || { funded: 0 }, p = Math.min(1, x.funded / Math.max(1, g.target)), done = isGoalDone(g, x);
      return nRow({ t: g.name, s: done ? 'atteint' : `${fmtGoalDate(new Date(g.date))} · ${nE(goalEffort(g, x).effort)} par mois`, vs: h('span', { class: 'vd-bar' }, h('i', { style: `width:${(p * 100).toFixed(0)}%;background:${done ? 'var(--up)' : 'var(--ch3)'}` })), v: Math.round(p * 100) + ' %', onclick: () => go('#/g/' + g.id) }); })));
    box.append(nWh('Le détail', null), nDetail('Répartition visée', 'aujourd’hui → objectif, par classe', '#/a/t'), nDetail('Ma snowball dans le temps', 'projection à 10, 20, 30 ans', '#/b'));
    return box;
  }

  // ---------- Écran 3 : Chaque mois (budget + plan + à faire, d'un seul trajet) ----------
  function vMonth() {
    const K = keyFigures(), B = K.B, Y = nowYear(), M = nowMonth(), T = getStrategy(Y), box = h('div', { class: 'n-view', style: '--cc: var(--ch4); --cl: var(--ch4-l);' }, nHead('Le trajet de votre argent', 'Chaque mois'));
    const ln = (k, v, o = {}) => h(o.fn ? 'button' : 'div', { class: 'bud-r' + (o.strong ? ' strong' : ''), onclick: o.fn || null }, h('span', null, k, o.fn ? getIcon('edit', 13) : null), h('b', { class: 'num', style: o.col ? `color:${o.col}` : null }, v));
    const left = K.cap + K.prov;
    box.append(nWh('1 · Ce qui rentre, ce qui sort', 'var(--ch2)'), h('div', { class: 'n-card' }, h('div', { class: 'bud-sum', style: 'margin-top:0' },
      ln('Revenus nets', B.rev > 0 ? nE(B.rev) : 'À renseigner', { fn: () => openRevenueEditModal(B) }),
      ln('Dépenses du mois', '− ' + nE(K.spend), { fn: () => go('#/u') }),
      K.ann > 0 ? ln('Grosses dépenses, lissées', '− ' + nE(K.ann), { fn: () => go('#/u') }) : null,
      ln('Il reste à placer', nE(left), { strong: true, col: left >= 0 ? 'var(--up)' : 'var(--down)' }))));
    // 2 · Où va ce qui reste
    const buys = T.b.filter(b => b.m === M), bTot = buys.reduce((t, b) => t + b.amt, 0), free = left - bTot - K.prov;
    const rows = [
      ...buys.map(b => { const e = S.envs.find(x => x.id === b.env), l = e && e.lines.find(x => x.m && x.sym === b.sym);
        return nRow({ lead: h('span', { class: 'n-todo-lg' }, lineLogo({ m: 1, sym: b.sym, name: b.name, kind: b.kind, isin: l && l.isin }, 36)), t: b.name, s: `${e ? e.name : ''} · ${b.done ? 'acheté ✓' : 'à acheter'}`, v: nE(b.amt), vs: !b.done ? pill('Valider', () => openExecuteBuyModal(b)) : null }); }),
      ...T.p.map(p => { const e = S.envs.find(x => x.id === p.env), ok = (T.pd[M] || []).includes(p.id);
        return nRow({ lead: h('span', { class: 'n-todo-lg n-side' }, getIcon('wallet', 18)), t: `Mise de côté · ${p.name}`, s: `vers ${e ? e.name : ''} · ${ok ? 'faite ✓' : 'à faire'}`, v: nE(p.amt), vs: !ok ? pill('Valider', () => applyProv(p, M, Y)) : null }); })];
    if (free > 1) rows.push(nRow({ lead: h('span', { class: 'n-todo-lg vd-free' }, getIcon('alert-triangle', 16)), t: 'Sans destination', s: 'reste sur le compte courant, sans rien rapporter', v: nE(free), vc: 'var(--warn)', vs: pill('Placer', () => openAddBuyModal(Y), 'var(--warn)') }));
    box.append(nWh('2 · Où va ce qui reste', 'var(--ch4)', nE(left)));
    if (left > 0) box.append(h('div', { class: 'n-bar2', style: 'margin: 10px 2px 0;' }, ...[[bTot, 'var(--ch1)'], [K.prov, 'var(--ch4)'], [Math.max(0, free), 'var(--warn)']].filter(x => x[0] > 0).map(([v, c]) => h('i', { style: `flex:${v};background:${c}` }))),
      h('div', { class: 'n-lg', style: 'margin: 6px 2px 0;' }, h('span', null, h('i', { style: 'background:var(--ch1)' }), `Achats ${nE(bTot)}`), K.prov > 0 ? h('span', null, h('i', { style: 'background:var(--ch4)' }), `Mises de côté ${nE(K.prov)}`) : null, free > 1 ? h('span', null, h('i', { style: 'background:var(--warn)' }), `Sans destination ${nE(free)}`) : null));
    box.append(rows.length ? nTight(...rows) : nTight(nRow({ t: 'Rien de programmé', s: 'Choisissez où placer ce qui reste chaque mois.', vs: pill('Planifier', () => openAddBuyModal(Y)) })));
    box.append(h('div', { class: 'n-actions', style: 'margin-top:10px' }, pill('+ Achat chaque mois', () => openAddBuyModal(Y)), pill('+ Mise de côté', () => openAddProvModal(Y))));
    box.append(nWh('Le détail', null), nDetail('Budget du mois', 'catégories, grosses dépenses de l’année', '#/u'), nDetail('Plan mois par mois', 'toute l’année, années suivantes', '#/s/d'), nDetail('Frais, impôts et crédits', 'compte par compte', '#/n/d'));
    return box;
  }

  // ---------- Navigation : 3 onglets ----------
  updateNav = function (k) {
    const tab = VR.includes(k) ? k : (['a', 'e', 'l', 'c', 'g', 'b'].includes(k) ? 'patrimoine' : ['u', 's', 'n'].includes(k) ? 'mois' : '');
    const todo = monthPlan().filter(x => !x.done).length;
    const items = [['', 'À décider', 'compass', 'var(--ch1)', todo], ['patrimoine', 'Ce que j’ai', 'wallet', 'var(--ch1)'], ['mois', 'Chaque mois', 'calendar', 'var(--ch4)']];
    $('#nav-container').replaceChildren(...items.map(([key, l, ic, cc, badge]) => { const a = h('a', { href: '#/' + key, class: 'nav-link', 'aria-current': tab === key ? 'page' : null, style: `--cc: ${cc};` }, getIcon(ic, 20), h('span', null, l)); if (badge) a.append(h('span', { class: 'nav-badge' }, String(badge))); return a; }));
  };
  render = function () {
    if (WZ_OPEN) return;
    const k = (location.hash || '#/').slice(2).split('/')[0] || '';
    if (!VR.includes(k)) return classicRender();
    try { if (S.envs.length) recordHist(netWorthNow()); } catch (e) {}
    try { $('#app').replaceChildren(k === 'patrimoine' ? vHave() : k === 'mois' ? vMonth() : vDecide()); }
    catch (err) { console.error(err); $('#app').replaceChildren(nCard(h('b', null, 'Erreur d’affichage'), nSub(String(err && err.message || err)))); }
    updateNav(k); updateRelayStatusBadge();
  };
})();
