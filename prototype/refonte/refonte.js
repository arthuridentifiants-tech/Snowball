/* snowball · refonte (décembre 2026)
   Nouvelle interface sur les mêmes données et les mêmes calculs que l'appli ; le questionnaire d'accueil est inchangé.
   4 onglets : Accueil (mon patrimoine) · Ce mois (opérations, budget, abonnements) · Objectifs (projets, répartition cible, projection) · Frais (frais, impôts, crédits). */
(() => {
  const classicRender = render;
  const TABS = ['', 'mois', 'objectifs', 'frais'];
  const ICON = () => (document.querySelector('link[rel="apple-touch-icon"]') || {}).href || '';
  const Y = () => nowYear(), Mo = () => nowMonth(), ym = () => `${nowYear()}-${String(nowMonth() + 1).padStart(2, '0')}`;
  const pct = (v, d = 0) => (v * 100).toFixed(d).replace('.', ',') + ' %';
  const E = v => nE(v), sign = v => (v >= 0 ? '+ ' : '− ') + nE(Math.abs(v));

  // ---------- Les classes d'actifs, leur raison d'être et leur horizon ----------
  const RC = [
    { k: 'bourse', n: 'Bourse', types: ['pea', 'cto'], c: '#6366F1', ic: 'trending-up', why: 'Faire grossir votre argent sur le long terme.', hz: 'Long terme · 8 ans et +' },
    { k: 'av', n: 'Assurance vie', types: ['av'], c: '#0EA5E9', ic: 'shield', why: 'Vos projets à moyen terme, et la transmission.', hz: 'Moyen terme · 4 à 8 ans' },
    { k: 'crypto', n: 'Crypto', types: ['crypto'], c: '#F59E0B', ic: 'zap', why: 'Une petite part dynamique, très volatile.', hz: 'Long terme · part limitée' },
    { k: 'es', n: 'Épargne salariale', types: ['es'], c: '#EC4899', ic: 'briefcase', why: 'Épargne bloquée, souvent complétée par l’employeur.', hz: 'Bloquée · 5 ans ou retraite' },
    { k: 'secu', n: 'Épargne de sécurité', types: ['la', 'lj'], c: '#16A34A', ic: 'lock', why: 'Les imprévus : disponible tout de suite, sans risque.', hz: 'Court terme · immédiat' },
    { k: 'immo', n: 'Immobilier', types: ['im', 'cf'], c: '#8B5CF6', ic: 'home', why: 'Se loger ou louer.', hz: 'Long terme · peu liquide' },
    { k: 'autres', n: 'Autres', types: ['au'], c: '#94A3B8', ic: 'box', why: 'Or, objets de valeur, autres actifs.', hz: 'Variable' }];
  const clsOf = e => RC.find(c => c.types.includes(e.type)) || RC[6];
  const classes = () => RC.map(c => { const es = S.envs.filter(e => c.types.includes(e.type)), a = agg(es.flatMap(e => e.lines)); return { ...c, es, v: a.v, cost: a.c, gain: es.some(e => !TYPES[e.type].nc) ? a.v - a.c : 0 }; }).filter(c => c.es.length);
  const openDate = e => { const o = ((S.prof || {}).open || {})[e.id]; if (!o) return null; const [y, m] = o.split('-').map(Number); return new Date(y, m - 1, 1); };
  const addY = (d, n) => new Date(d.getFullYear() + n, d.getMonth(), 1);
  const fmtM = d => d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  // Prochaines disponibilités, compte par compte
  function availabilities() {
    const now = new Date(), out = [];
    S.envs.forEach(e => { const d = openDate(e), v = agg(e.lines).v; if (!v) return;
      if (TYPES[e.type].nc) out.push({ e, when: 0, t: 'Disponible maintenant', s: 'sans impôt' });
      else if (e.type === 'pea') { if (d && addY(d, 5) > now) out.push({ e, when: addY(d, 5), t: `Sans impôt sur le revenu en ${fmtM(addY(d, 5))}`, s: 'avant : retrait = clôture du PEA' }); else out.push({ e, when: 0, t: 'Disponible', s: d ? 'plus de 5 ans : 18,6 % sur les gains' : 'date d’ouverture inconnue' }); }
      else if (e.type === 'av') { if (d && addY(d, 8) > now) out.push({ e, when: addY(d, 8), t: `Fiscalité allégée en ${fmtM(addY(d, 8))}`, s: 'disponible avant, mais plus imposé' }); else out.push({ e, when: 0, t: 'Disponible', s: d ? 'plus de 8 ans : abattement annuel' : 'date d’ouverture inconnue' }); }
      else if (e.type === 'es') { if (e.plan === 'per') out.push({ e, when: new Date(2100, 0, 1), t: 'À la retraite', s: 'sauf achat de la résidence principale' }); else out.push({ e, when: d ? addY(d, 5) : new Date(2100, 0, 1), t: d ? `Débloqué en ${fmtM(addY(d, 5))}` : 'Bloqué 5 ans', s: d ? 'PEE : 5 ans après le versement' : 'date du premier versement inconnue' }); }
      else if (e.type === 'im' || e.type === 'cf') out.push({ e, when: new Date(2100, 0, 1), t: 'Long à vendre', s: 'plusieurs mois' });
      else out.push({ e, when: 0, t: 'Disponible', s: e.type === 'cto' || e.type === 'crypto' ? '31,4 % sur les gains' : '' }); });
    return out.sort((a, b) => (a.when || 0) - (b.when || 0));
  }

  // ---------- Petits outils d'affichage ----------
  const icon = (name, c, sz = 34) => h('span', { class: 'rf-ic', style: `--c:${c};width:${sz}px;height:${sz}px` }, getIcon(name, Math.round(sz * .5)));
  const row = o => h(o.fn ? 'button' : 'div', { class: 'rf-row' + (o.done ? ' done' : ''), onclick: o.fn || null }, o.lead || null,
    h('div', { class: 't' }, h('b', null, o.t), o.s ? h('span', null, o.s) : null), o.v != null || o.vs ? h('div', { class: 'v' }, o.v != null ? h('span', { style: o.vc ? `color:${o.vc}` : null }, o.v) : null, o.vs || null) : null, o.after || null);
  const head = (t, a, fn) => h('div', { class: 'rf-h' }, h('h2', null, t), a ? h('button', { onclick: fn }, a) : null);
  const ring = (p, c, sz = 46, txt) => svgEl(`<svg class="rf-ring" width="${sz}" height="${sz}" viewBox="0 0 46 46"><circle cx="23" cy="23" r="19" fill="none" stroke="#EDEFF4" stroke-width="6"/><circle cx="23" cy="23" r="19" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(119.4 * Math.max(0, Math.min(1, p))).toFixed(1)} 119.4" transform="rotate(-90 23 23)"/><text x="23" y="27" text-anchor="middle" font-size="${String(txt != null ? txt : Math.round(p * 100) + '%').length > 3 ? 10 : 12}" font-weight="800" fill="#111827">${txt != null ? txt : Math.round(p * 100) + '%'}</text></svg>`);
  const bar = (parts, cls = '') => h('div', { class: 'rf-bar ' + cls }, ...parts.filter(p => p[0] > 0).map(([v, c]) => h('i', { style: `flex:${v};background:${c}` })));
  function sheet(title, ...kids) {
    const root = $('#modal-root'), close = () => { root.innerHTML = ''; render(); };
    const ov = h('div', { class: 'rf-ov rf-v', onclick: ev => { if (ev.target === ov) close(); } },
      h('div', { class: 'rf-sheet' }, h('div', { class: 'rf-grab' }), h('div', { class: 'rf-sh-h' }, h('h3', null, title), h('button', { class: 'rf-ib', 'aria-label': 'Fermer', onclick: close }, getIcon('x', 16))), ...kids));
    root.replaceChildren(ov); return close;
  }

  // ---------- En-tête et onglets ----------
  function top() {
    const eye = h('button', { class: 'rf-ib', 'aria-label': 'Masquer les montants', onclick: () => { toggleDiscreet(); eye.innerHTML = eyeSvg(!!S.hide); } }); eye.innerHTML = eyeSvg(!!S.hide);
    return h('div', { class: 'rf-top' }, h('div', { class: 'rf-wm' }, h('img', { src: ICON(), alt: '' }), 'snowball'),
      h('div', { class: 'rf-acts' }, eye, h('button', { class: 'rf-ib', 'aria-label': 'Ajouter', onclick: () => openAddMenu() }, getIcon('plus', 18)),
        h('button', { class: 'rf-ib ai', 'aria-label': 'Demander à une IA', onclick: () => openAIModal() }, getIcon('star', 17)),
        h('button', { class: 'rf-ib', 'aria-label': 'Réglages', onclick: () => openSettingsModal() }, getIcon('edit', 16))));
  }
  function tabs(k) {
    const todo = monthOps().filter(o => !o.done).length;
    const a = (key, t, ic, badge) => h('a', { href: '#/' + key, class: k === key ? 'on' : '' }, getIcon(ic, 20), t, badge ? h('i', null, String(badge)) : null);
    return h('nav', { class: 'rf-tabs' }, a('', 'Accueil', 'home'), a('mois', 'Ce mois', 'calendar', todo), a('objectifs', 'Objectifs', 'target'), a('frais', 'Frais', 'percent'));
  }

  // =================== ACCUEIL : mon patrimoine ===================
  let PER = 365;
  function vHome() {
    const K = keyFigures(), cl = classes(), box = h('div', { class: 'rf-v' }, top());
    if (!S.envs.length) { box.append(h('div', { class: 'rf-card', style: 'text-align:center;padding:28px 18px' }, h('div', { class: 'rf-mid' }, 'Bienvenue sur snowball'), h('p', { class: 'rf-sub' }, 'Répondez à quelques questions : votre patrimoine prend forme en 10 minutes.'), h('button', { class: 'rf-btn', style: 'margin-top:14px', onclick: () => openWizard() }, 'Commencer'))); return box; }
    const now = new Date();
    box.append(h('div', { class: 'rf-hello' }, `Bonjour · ${MONTHS_L[now.getMonth()]} ${now.getFullYear()}`));
    // 1. Patrimoine global, courbe, plus-value latente
    const fin = cl.filter(c => c.k !== 'immo' && c.k !== 'secu'), gain = fin.reduce((t, c) => t + c.gain, 0), invested = fin.reduce((t, c) => t + c.cost, 0);
    const H = (S.hist || []).filter(x => new Date(x.d) >= Date.now() - PER * 864e5), spark = h('div');
    if (H.length > 1) { const W = 320, Hh = 64, mn = Math.min(...H.map(x => x.v)), sp = (Math.max(...H.map(x => x.v)) - mn) || 1, X = i => (i / (H.length - 1) * W).toFixed(1), Yv = v => (Hh - 4 - (v - mn) / sp * (Hh - 10)).toFixed(1), d = H.map((x, i) => `${i ? 'L' : 'M'}${X(i)} ${Yv(x.v)}`).join(''), up = H[H.length - 1].v >= H[0].v;
      spark.append(svgEl(`<svg class="rf-spark" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><defs><linearGradient id="rfsp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${up ? '#3B5BFF' : '#E5484D'}" stop-opacity=".18"/><stop offset="1" stop-color="${up ? '#3B5BFF' : '#E5484D'}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${W} ${Hh} L0 ${Hh}Z" fill="url(#rfsp)"/><path d="${d}" fill="none" stroke="${up ? '#3B5BFF' : '#E5484D'}" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`)); }
    else spark.append(h('div', { class: 'rf-sub', style: 'margin-top:10px' }, 'Votre courbe démarre demain.'));
    const delta = H.length > 1 ? K.net - H[0].v : null;
    const seg = h('div', { class: 'rf-seg' }, ...[[30, '1M'], [90, '3M'], [365, '1A'], [99999, 'Max']].map(([d, l]) => h('button', { class: PER === d ? 'on' : '', onclick: () => { PER = d; render(); } }, l)));
    box.append(h('div', { class: 'rf-card' }, h('div', { class: 'rf-k' }, 'Mon patrimoine net'), h('div', { class: 'rf-big num' }, E(K.net)),
      h('div', { class: 'rf-chips' }, delta != null ? h('span', { class: 'rf-chip ' + (delta >= 0 ? 'up' : 'dn') }, `${sign(delta)} ${PER === 99999 ? 'depuis le début' : 'sur ' + { 30: '1 mois', 90: '3 mois', 365: '1 an' }[PER]}`) : null,
        h('span', { class: 'rf-chip ' + (gain >= 0 ? 'up' : 'dn') }, `${sign(gain)} de plus-values sur vos placements${invested > 0 ? ' · ' + (gain >= 0 ? '+' : '−') + pct(Math.abs(gain) / invested, 1) : ''}`)),
      spark, h('div', { class: 'rf-hero-f' }, seg, h('span', { class: 'rf-k' }, `${E(K.a.v)} de biens · ${E(K.debt)} de crédits`))));
    // 2. Par classe d'actifs
    box.append(head('Par classe d’actifs', 'Répartition ›', () => go('#/objectifs')));
    box.append(h('div', { class: 'rf-grid' }, ...cl.map(c => h('button', { class: 'rf-tile', style: `--c:${c.c}`, onclick: () => classSheet(c) },
      icon(c.ic, c.c), h('b', null, c.n), h('span', { class: 'v num' }, E(c.v)),
      h('span', { class: 's' }, h('span', null, K.a.v ? pct(c.v / K.a.v) : ''), c.gain ? h('span', { class: c.gain >= 0 ? 'rf-up' : 'rf-dn' }, sign(c.gain)) : null),
      h('span', { class: 'hz' }, c.hz.split(' · ')[0])))));
    // 3. Prochaines disponibilités
    const av = availabilities().filter(a => a.when && a.when < new Date(2099, 0, 1)).slice(0, 3);
    const noDate = S.envs.filter(e => ['pea', 'av', 'es'].includes(e.type) && !openDate(e));
    if (av.length || noDate.length) box.append(head('Prochaines disponibilités'), h('div', { class: 'rf-list' }, ...av.map(a => row({ lead: icon(clsOf(a.e).ic, clsOf(a.e).c, 34), t: a.e.name, s: a.t, v: E(agg(a.e.lines).v) })),
      noDate.length ? row({ lead: icon('calendar', '#8B93A7', 34), t: 'Ajoutez les dates d’ouverture', s: `${noDate.map(e => e.name).join(', ')} : pour savoir quand l’argent sera disponible ou moins imposé`, fn: () => openProfileModal() }) : null));
    // 4. Santé financière
    const D = healthData();
    if (D) { const weak = D.cr.filter(c => c.p < 25).sort((x, y) => x.p - y.p), col = D.score >= 70 ? '#12A150' : D.score >= 40 ? '#F59E0B' : '#E5484D';
      box.append(head('Santé financière'), h('button', { class: 'rf-card tap', onclick: () => healthSheet(D) }, h('div', { class: 'rf-tip' }, ring(D.score / 100, col, 52, D.score),
        h('div', null, h('b', { style: 'font-size:15px' }, weak.length ? `${weak.length} point${weak.length > 1 ? 's' : ''} à améliorer` : 'Tout est au vert'), h('p', { class: 'rf-sub' }, weak.length ? `${weak[0].n} : ${weak[0].adv || weak[0].tip}` : 'Vos 6 repères sont bons. Continuez comme ça.'))))); }
    // 5. Le conseil à garder en tête
    const tips = TIPS_RF, ti = (S.rfTip || 0) % tips.length;
    box.append(head('À garder en tête'), h('div', { class: 'rf-card' }, h('div', { class: 'rf-tip' }, icon('star', '#F59E0B', 34), h('div', null, h('p', null, tips[ti]), h('button', { class: 'rf-link', onclick: () => { S.rfTip = ti + 1; save(); render(); } }, 'Conseil suivant ›')))));
    // 6. Notre stratégie et nos convictions
    const conv = S.rfConv || CONV_DEF;
    box.append(head('Notre stratégie', 'Modifier', convSheet), h('div', { class: 'rf-card' }, h('ul', { class: 'rf-conv', style: 'margin:0' }, ...conv.map(t => h('li', null, t))), !S.rfConv ? h('p', { class: 'rf-sub' }, 'Exemple : écrivez vos propres règles, celles que vous voulez respecter quoi qu’il arrive.') : null));
    box.append(h('p', { class: 'rf-note' }, 'Repères pédagogiques, pas un conseil en investissement personnalisé.'));
    return box;
  }
  const TIPS_RF = ['Le temps compte plus que le moment : investir chaque mois lisse les hauts et les bas.', 'Gardez 3 à 6 mois de dépenses sur un livret avant d’investir en Bourse.', 'Des frais de 1 % par an peuvent coûter près d’un quart de votre capital en 30 ans.', 'Ne vendez pas dans la panique : les marchés baissent souvent, et remontent le plus souvent.', 'Un PEA de plus de 5 ans évite l’impôt sur le revenu sur les gains.', 'Diversifiez : plusieurs pays, plusieurs secteurs, plusieurs types de placements.', 'Si vous ne pouvez pas expliquer un placement simplement, attendez de le comprendre.', 'Remboursez d’abord les crédits chers (plus de 5 %) avant d’investir.', 'L’assurance vie devient plus douce fiscalement après 8 ans : ouvrez-en une tôt.', 'Une bonne épargne, c’est d’abord une dépense évitée : revoyez vos abonnements chaque année.'];
  const CONV_DEF = ['On investit chaque mois, quoi qu’il arrive sur les marchés.', 'On garde 6 mois de dépenses de côté pour les imprévus.', 'On privilégie des placements simples et peu chers (ETF monde).', 'On ne vend pas dans la panique.'];
  function convSheet() {
    let list = (S.rfConv || CONV_DEF).slice();
    const body = h('div');
    const draw = () => body.replaceChildren(...list.map((t, i) => h('div', { style: 'display:flex;gap:8px;margin-top:10px' }, h('textarea', { class: 'rf-in', rows: 2, oninput: ev => { list[i] = ev.target.value; } }, t), h('button', { class: 'rf-ib', 'aria-label': 'Retirer', onclick: () => { list.splice(i, 1); draw(); } }, getIcon('x', 14)))),
      h('button', { class: 'rf-link', onclick: () => { list.push(''); draw(); } }, '+ Ajouter une conviction'));
    draw();
    sheet('Notre stratégie', h('p', { class: 'rf-sub' }, 'Vos règles d’investissement, gravées ici pour ne pas les oublier dans les moments de doute.'), body,
      h('button', { class: 'rf-btn', style: 'width:100%;margin-top:16px', onclick: () => { S.rfConv = list.map(t => t.trim()).filter(Boolean); save(); $('#modal-root').innerHTML = ''; render(); toast('Stratégie enregistrée'); } }, 'Enregistrer'));
  }
  function classSheet(c) {
    const av = availabilities();
    sheet(c.n, h('div', { class: 'rf-card' }, h('div', { class: 'rf-tip' }, icon(c.ic, c.c, 40), h('div', null, h('div', { class: 'rf-mid num' }, E(c.v)), h('p', { class: 'rf-sub' }, c.why), h('span', { class: 'rf-chip', style: `background:color-mix(in srgb, ${c.c} 12%, transparent);color:${c.c};margin-top:6px` }, c.hz)))),
      ...c.es.map(e => { const a = agg(e.lines), g = !TYPES[e.type].nc ? a.v - a.c : null, d = av.find(x => x.e === e);
        return h('div', { class: 'rf-list' }, row({ lead: bankLogo(e, 36) || icon(c.ic, c.c, 36), t: e.name, s: d ? `${d.t}${d.s ? ' · ' + d.s : ''}` : e.bank, v: E(a.v), vs: g != null ? h('small', { class: g >= 0 ? 'rf-up' : 'rf-dn' }, sign(g)) : null, fn: () => { $('#modal-root').innerHTML = ''; go('#/e/' + e.id); } }),
          ...e.lines.slice(0, 6).map(l => { const x = val(l); return row({ lead: l.m ? lineLogo(l, 30) : null, t: l.name, s: l.m ? `${N.format(l.qty)} × ${E2.format(l.cost)}` : null, v: x ? E(x.v) : '—', vs: x && x.c ? h('small', { class: x.v >= x.c ? 'rf-up' : 'rf-dn' }, sign(x.v - x.c)) : null }); })); }));
  }
  function healthSheet(D) {
    sheet(`Santé ${D.score}/100`, h('p', { class: 'rf-sub' }, 'Six repères simples, chacun noté sur 25. Le score est la moyenne.'),
      h('div', { class: 'rf-list' }, ...D.cr.map(c => row({ lead: ring(c.p / 25, c.p >= 25 ? '#12A150' : c.p >= 15 ? '#F59E0B' : '#E5484D', 40, c.p), t: c.n, s: c.p >= 25 ? (c.v || 'Bon') : (c.adv || c.tip) }))));
  }

  // =================== CE MOIS : opérations, budget, abonnements ===================
  // Les opérations du mois : achats du plan, mises de côté (livrets), provision des dépenses annuelles, virements libres (compte joint…)
  function monthOps() {
    const T = getStrategy(Y()), M = Mo(), out = [], done = (S.rfDone || {})[ym()] || {};
    T.b.filter(b => b.m === M || isDueBuy(b, Y())).forEach(b => { const e = S.envs.find(x => x.id === b.env), l = e && e.lines.find(x => x.m && x.sym === b.sym);
      out.push({ kind: 'Achat', done: !!b.done, logo: { m: 1, sym: b.sym, name: b.name, kind: b.kind, isin: l && l.isin }, t: `Acheter ${b.name}`, s: `${e ? e.name : ''}${b.m < M ? ` · prévu en ${MONTHS_L[b.m]}` : ''}`, amt: b.amt, act: () => openExecuteBuyModal(b) }); });
    T.p.forEach(p => { const e = S.envs.find(x => x.id === p.env), ok = (T.pd[M] || []).includes(p.id); out.push({ kind: 'Virement', done: ok, ic: 'wallet', c: '#16A34A', t: `Virer vers ${e ? e.name : p.name}`, s: p.name, amt: p.amt, act: () => { if (!ok) applyProv(p, M, Y()); } }); });
    const ann = annMonthly(getBudget());
    if (ann > 0) out.push({ kind: 'Provision', done: !!done.ann, ic: 'calendar', c: '#F59E0B', t: 'Provision des dépenses annuelles', s: (getBudget().annualBills || []).map(b => b.name).join(', '), amt: ann, act: () => toggleDone('ann') });
    (S.rfOps || []).forEach(o => out.push({ kind: 'Virement', done: !!done[o.id], ic: 'link', c: '#0EA5E9', t: o.name, s: o.to || 'virement mensuel', amt: o.amt, act: () => toggleDone(o.id), edit: () => opSheet(o) }));
    return out;
  }
  function toggleDone(id) { S.rfDone = S.rfDone || {}; const d = S.rfDone[ym()] = S.rfDone[ym()] || {}; d[id] = !d[id]; save(); render(); }
  function opSheet(o) {
    const nm = h('input', { class: 'rf-in', placeholder: 'ex. Virement compte joint', value: o ? o.name : '' }), am = h('input', { class: 'rf-in', inputmode: 'decimal', placeholder: 'Montant par mois (€)', value: o ? String(o.amt).replace('.', ',') : '' }), to = h('input', { class: 'rf-in', placeholder: 'Vers (ex. compte joint)', value: o ? o.to || '' : '' });
    sheet(o ? 'Modifier l’opération' : 'Nouvelle opération mensuelle', h('p', { class: 'rf-sub' }, 'Un virement à faire chaque mois : compte joint, épargne des enfants, don…'),
      h('div', { style: 'display:grid;gap:10px;margin-top:12px' }, nm, am, to),
      h('div', { style: 'display:flex;gap:8px;margin-top:16px' }, o ? h('button', { class: 'rf-btn ghost', onclick: () => { S.rfOps = S.rfOps.filter(x => x !== o); save(); $('#modal-root').innerHTML = ''; render(); } }, 'Supprimer') : null,
        h('button', { class: 'rf-btn', style: 'flex:1', onclick: () => { const a = pf(am.value); if (!nm.value.trim() || !(a > 0)) { toast('Indiquez un nom et un montant', 'warn'); return; } S.rfOps = S.rfOps || []; if (o) Object.assign(o, { name: nm.value.trim(), amt: a, to: to.value.trim() }); else S.rfOps.push({ id: uid(), name: nm.value.trim(), amt: a, to: to.value.trim() }); save(); $('#modal-root').innerHTML = ''; render(); } }, 'Enregistrer')));
  }
  // Sankey compact : revenus → postes → reste à investir
  function sankeyMini(B, K) {
    const subs = (B.groups.subs ? totalGroupSpend(B.groups.subs) : 0), other = K.spend - subs, rest = Math.max(0, K.cap);
    const flows = [['Dépenses courantes', other, '#F97316'], ['Abonnements', subs, '#EC4899'], ['Dépenses annuelles', K.ann, '#F59E0B'], ['Mises de côté', K.prov, '#16A34A'], ['Reste à investir', rest, '#3B5BFF']].filter(f => f[1] > 0.5);
    const tot = flows.reduce((t, f) => t + f[1], 0) || 1, W = 340, gap = 8, MIN = 26;
    const hs = flows.map(f => f[1] / tot * 150), extra = hs.reduce((t, x) => t + Math.max(0, MIN - x), 0), big = hs.reduce((t, x) => t + (x > MIN ? x : 0), 0) || 1;
    const hh = hs.map(x => x < MIN ? MIN : x - extra * x / big), Hh = hh.reduce((t, x) => t + x, 0) + gap * (flows.length - 1);
    let y = 0, sy = 0, o = `<rect x="0" y="0" width="12" height="${Hh}" rx="4" fill="#111827"/>`;
    flows.forEach(([n, v, c], k) => { const sh = v / tot * Hh, h1 = hh[k];
      o += `<path d="M12 ${sy.toFixed(1)} C110 ${sy.toFixed(1)} 110 ${y.toFixed(1)} 196 ${y.toFixed(1)} L196 ${(y + h1).toFixed(1)} C110 ${(y + h1).toFixed(1)} 110 ${(sy + sh).toFixed(1)} 12 ${(sy + sh).toFixed(1)}Z" fill="${c}" opacity=".2"/><rect x="196" y="${y.toFixed(1)}" width="10" height="${h1.toFixed(1)}" rx="3" fill="${c}"/><text x="214" y="${(y + h1 / 2 - 6).toFixed(1)}" font-size="11.5" font-weight="700" fill="#111827" dominant-baseline="middle">${escH(n)}</text><text x="214" y="${(y + h1 / 2 + 8).toFixed(1)}" font-size="11.5" fill="#8B93A7" dominant-baseline="middle">${escH(E(v))}</text>`;
      y += h1 + gap; sy += sh; });
    return svgEl(`<svg class="rf-sk" viewBox="0 0 ${W} ${Hh}" style="height:${Hh}px" preserveAspectRatio="xMinYMid meet">${o}</svg>`);
  }
  function vMonth() {
    const K = keyFigures(), B = K.B, box = h('div', { class: 'rf-v' }, top(), h('div', { class: 'rf-title' }, `${MONTHS_L[Mo()].replace(/^./, c => c.toUpperCase())} ${Y()}`));
    // 1. Les opérations du mois
    const ops = monthOps(), done = ops.filter(o => o.done).length, tot = ops.reduce((t, o) => t + o.amt, 0);
    box.append(h('div', { class: 'rf-card' }, h('div', { class: 'rf-tip' }, ring(ops.length ? done / ops.length : 1, '#12A150', 52, `${done}/${ops.length}`),
      h('div', null, h('b', { style: 'font-size:15px' }, ops.length ? (done === ops.length ? 'Tout est fait ce mois-ci' : `${ops.length - done} opération${ops.length - done > 1 ? 's' : ''} à faire`) : 'Aucune opération prévue'), h('p', { class: 'rf-sub' }, `${E(tot)} à investir, virer ou provisionner ce mois-ci.`)))));
    box.append(head('À faire ce mois-ci', '+ Ajouter', () => { const s = sheet('Ajouter', h('div', { class: 'rf-list' }, row({ lead: icon('trending-up', '#6366F1'), t: 'Un achat en Bourse chaque mois', s: 'action, ETF, crypto', fn: () => { $('#modal-root').innerHTML = ''; openAddBuyModal(Y()); } }), row({ lead: icon('wallet', '#16A34A'), t: 'Un virement vers un livret', s: 'Livret A, LDDS, assurance vie…', fn: () => { $('#modal-root').innerHTML = ''; openAddProvModal(Y()); } }), row({ lead: icon('link', '#0EA5E9'), t: 'Un autre virement mensuel', s: 'compte joint, épargne des enfants…', fn: () => { $('#modal-root').innerHTML = ''; opSheet(); } }))); }));
    box.append(ops.length ? h('div', { class: 'rf-list' }, ...ops.map(o => row({ done: o.done, lead: o.logo ? lineLogo(o.logo, 36) : icon(o.ic, o.c, 36), t: o.t, s: `${o.kind} · ${o.s}`, v: E(o.amt), fn: o.edit || null,
      after: h('button', { class: 'rf-check' + (o.done ? ' on' : ''), 'aria-label': o.done ? 'Fait' : 'Valider', onclick: ev => { ev.stopPropagation(); if (!o.done || o.kind !== 'Achat') o.act(); } }, o.done ? getIcon('check', 14) : null) }))) : h('div', { class: 'rf-card rf-sub' }, 'Programmez vos achats et virements : snowball vous les rappellera chaque mois.'));
    // 2. Le budget du mois
    box.append(head('Budget du mois', 'Modifier', budgetSheet));
    if (B.rev > 0) box.append(h('div', { class: 'rf-card' }, h('div', { class: 'rf-k' }, 'Reste disponible pour investir'), h('div', { class: 'rf-big num', style: `color:${K.cap >= 0 ? '#3B5BFF' : '#E5484D'}` }, E(Math.max(0, K.cap))),
      h('p', { class: 'rf-sub' }, `sur ${E(B.rev)} de revenus nets · ${pct(Math.max(0, K.cap) / B.rev)} de vos revenus`), sankeyMini(B, K)));
    else box.append(h('button', { class: 'rf-card tap', onclick: budgetSheet }, h('b', null, 'Définissez votre budget'), h('p', { class: 'rf-sub' }, 'Revenus et dépenses du mois, en 2 minutes : snowball calcule ce qui reste pour investir.')));
    // 3. Abonnements en cours
    const subs = (B.groups.subs ? B.groups.subs.items : []).filter(i => i.amt > 0);
    box.append(head('Abonnements', subs.length ? `${E(subs.reduce((t, i) => t + i.amt, 0))} / mois` : null));
    box.append(subs.length ? h('div', { class: 'rf-list' }, ...subs.map(i => row({ lead: icon('rotate-ccw', '#EC4899', 34), t: i.name, s: `${E(i.amt * 12)} par an`, v: E(i.amt) })), row({ t: 'Total sur un an', v: E(subs.reduce((t, i) => t + i.amt, 0) * 12), vc: '#EC4899' })) : h('div', { class: 'rf-card rf-sub' }, 'Aucun abonnement renseigné. Ajoutez-les dans le budget (téléphone, streaming, salle de sport…).'));
    return box;
  }
  function budgetSheet() {
    const B = getBudget(), rev = h('input', { class: 'rf-in', inputmode: 'decimal', value: B.rev || '', placeholder: 'Revenus nets par mois (€)' });
    const groups = Object.entries(B.groups).map(([gk, g]) => h('div', { class: 'rf-card' }, h('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, h('b', null, g.name), h('b', { class: 'num' }, E(totalGroupSpend(g)))),
      ...g.items.map(it => h('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:8px' }, h('span', { style: 'flex:1;font-size:14px;color:#4B5563' }, it.name), h('input', { class: 'rf-in', style: 'width:100px;text-align:right', inputmode: 'decimal', value: it.amt || '', placeholder: '0', onchange: ev => { it.amt = Math.max(0, pf(ev.target.value) || 0); save(); } }))),
      h('button', { class: 'rf-link', onclick: () => { $('#modal-root').innerHTML = ''; openAddBudgetItemModal(g); } }, '+ Ajouter une ligne')));
    sheet('Mon budget', h('div', { class: 'rf-k', style: 'margin-top:6px' }, 'Revenus nets par mois'), rev, ...groups,
      h('div', { class: 'rf-card' }, h('b', null, 'Grosses dépenses de l’année'), ...(B.annualBills || []).map(b => h('div', { style: 'display:flex;justify-content:space-between;margin-top:8px;font-size:14px' }, h('span', null, `${b.name} · ${MONTHS_L[b.dueMonth || 0]}`), h('b', null, E(b.amt)))), h('button', { class: 'rf-link', onclick: () => { $('#modal-root').innerHTML = ''; openAddAnnualBillModal(B); } }, '+ Ajouter')),
      h('button', { class: 'rf-btn', style: 'width:100%;margin-top:16px', onclick: () => { const r = pf(rev.value); if (r >= 0) B.rev = r; save(); $('#modal-root').innerHTML = ''; render(); toast('Budget enregistré'); } }, 'Enregistrer'));
  }

  // =================== OBJECTIFS : projets, répartition cible, projection ===================
  let SCN = 0.04, EXTRA = 0;
  function target() { // répartition cible par classe ; reprise de l'ancienne cible si elle existe
    if (S.rfTarget) return S.rfTarget;
    const T = S.target || {}, cl = classes(), t = {};
    if (Object.keys(T).length) { const ep = cl.filter(c => ['av', 'es', 'secu'].includes(c.k)), epTot = ep.reduce((s, c) => s + c.v, 0) || 1;
      cl.forEach(c => { t[c.k] = c.k === 'bourse' ? T['Bourse'] || 0 : c.k === 'crypto' ? T['Crypto'] || 0 : c.k === 'immo' ? T['Immobilier'] || 0 : c.k === 'autres' ? T['Autres'] || 0 : Math.round((T['Épargne'] || 0) * c.v / epTot / 5) * 5; }); return t; }
    return null;
  }
  function vGoals() {
    const K = keyFigures(), box = h('div', { class: 'rf-v' }, top(), h('div', { class: 'rf-title' }, 'Objectifs'));
    // 1. Projets de vie
    const X = goalCalc(), G = gl().slice().sort((a, b) => a.date.localeCompare(b.date)), open = G.filter(g => !isGoalDone(g, X[g.id] || { funded: 0 }));
    const need = open.reduce((t, g) => t + goalEffort(g, X[g.id] || { funded: 0 }).effort, 0), ok = need <= Math.max(0, K.cap) + 1;
    box.append(head('Mes projets de vie', '+ Projet', () => openGoalModal()));
    if (G.length) { box.append(h('div', { class: 'rf-card' }, h('div', { class: 'rf-k' }, 'À épargner chaque mois pour être à l’heure'), h('div', { class: 'rf-big num' }, E(need)),
      h('div', { class: 'rf-chips' }, h('span', { class: 'rf-chip ' + (ok ? 'up' : 'dn') }, ok ? `Vous le pouvez : il vous reste ${E(Math.max(0, K.cap))}` : `Il manque ${E(need - Math.max(0, K.cap))} par mois`))));
      box.append(h('div', { class: 'rf-list' }, ...G.map(g => { const x = X[g.id] || { funded: 0 }, e = goalEffort(g, x), p = Math.min(1, x.funded / Math.max(1, g.target)), done = isGoalDone(g, x);
        return row({ lead: ring(p, done ? '#12A150' : '#8B5CF6', 44), t: g.name, s: done ? `Atteint · ${E(g.target)}` : `${E(g.target)} · ${fmtGoalDate(e.gd)}`, v: done ? '✓' : E(e.effort), vs: done ? null : h('small', { style: 'color:#8B93A7' }, 'par mois'), fn: () => go('#/g/' + g.id) }); }))); }
    else box.append(h('button', { class: 'rf-card tap', onclick: () => openGoalModal() }, h('b', null, 'Ajoutez votre premier projet'), h('p', { class: 'rf-sub' }, 'Achat immobilier, voyage, études des enfants, retraite… snowball calcule combien mettre de côté chaque mois.')));
    // 2. Répartition cible : aujourd'hui / cible
    const cl = classes(), T = target(), tot = cl.reduce((t, c) => t + c.v, 0) || 1;
    box.append(head('Répartition cible', T ? 'Modifier' : 'Définir', targetSheet));
    const now = cl.map(c => [c.v / tot * 100, c.c]), tgt = T ? cl.map(c => [T[c.k] || 0, c.c]) : null;
    box.append(h('div', { class: 'rf-card' }, h('div', { class: 'rf-asis' }, h('span', null, 'Aujourd’hui'), bar(now), h('span', null, 'Cible'), tgt ? bar(tgt) : h('button', { class: 'rf-link', style: 'text-align:left', onclick: targetSheet }, 'Fixer ma cible ›')),
      h('div', { class: 'rf-leg' }, ...cl.map(c => h('span', null, h('i', { style: `background:${c.c}` }), c.n))),
      T ? h('div', { style: 'margin-top:12px' }, ...cl.map(c => { const cur = c.v / tot * 100, t = T[c.k] || 0, gap = (t - cur) / 100 * tot;
        return h('div', { class: 'rf-gap' }, h('b', null, h('i', { style: `background:${c.c}` }), c.n), h('span', null, `${Math.round(cur)} % → ${Math.round(t)} %`), Math.abs(t - cur) < 3 ? h('em', { class: 'ok' }, 'OK') : gap > 0 ? h('em', { class: 'add' }, `+ ${kE(gap)}`) : h('em', { class: 'over' }, `${Math.round(cur - t)} % de trop`)); }),
        h('p', { class: 'rf-sub' }, 'Pour vous rapprocher de la cible, orientez vos prochains achats vers les classes en bleu, sans rien vendre.')) : null));
    // 3. Projection
    const pv = Math.max(0, K.net), T0 = getStrategy(Y()), plan = T0.b.reduce((t, b) => t + b.amt, 0) / 12 + K.prov, m = plan + EXTRA;
    const ys = [5, 10, 20], vals = ys.map(y => fvCalc(pv, m, SCN, y));
    const W = 320, Hh = 110, pts = [...Array(21)].map((_, y) => fvCalc(pv, m, SCN, y)), base = [...Array(21)].map((_, y) => pv + m * 12 * y), mx = Math.max(...pts) || 1;
    const P = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${(i / 20 * W).toFixed(1)} ${(Hh - 6 - v / mx * (Hh - 16)).toFixed(1)}`).join('');
    box.append(head('Si je continue ainsi'), h('div', { class: 'rf-card' }, h('div', { class: 'rf-k' }, `En investissant ${E(m)} par mois${EXTRA ? ` (dont ${E(EXTRA)} de plus)` : ''}`),
      h('div', { class: 'rf-hz', style: 'grid-template-columns:repeat(3,1fr)' }, ...ys.map((y, i) => h('div', null, h('small', null, `dans ${y} ans`), h('b', { class: 'num' }, kE(vals[i]))))),
      svgEl(`<svg class="rf-mini" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><path d="${P(pts)} L${W} ${Hh} L0 ${Hh}Z" fill="#3B5BFF" opacity=".1"/><path d="${P(base)}" fill="none" stroke="#C3CAD9" stroke-width="2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/><path d="${P(pts)}" fill="none" stroke="#3B5BFF" stroke-width="2.4" vector-effect="non-scaling-stroke"/></svg>`),
      h('div', { class: 'rf-leg' }, h('span', null, h('i', { style: 'background:#3B5BFF' }), 'avec les intérêts'), h('span', null, h('i', { style: 'background:#C3CAD9' }), 'sans intérêts (ce que vous versez)')),
      h('div', { class: 'rf-hero-f', style: 'margin-top:12px' }, h('div', { class: 'rf-seg' }, ...[[0.02, 'Prudent'], [0.04, 'Central'], [0.06, 'Favorable']].map(([r, l]) => h('button', { class: SCN === r ? 'on' : '', onclick: () => { SCN = r; render(); } }, l))),
        h('div', { class: 'rf-seg' }, ...[[0, 'Tel quel'], [100, '+100 €'], [300, '+300 €']].map(([x, l]) => h('button', { class: EXTRA === x ? 'on' : '', onclick: () => { EXTRA = x; render(); } }, l)))),
      h('p', { class: 'rf-sub' }, `Hypothèse ${pct(SCN)} par an, avant impôts et inflation. Dans 20 ans, ${kE(vals[2] - pv - m * 240)} viendraient des intérêts : c’est l’effet boule de neige.`)));
    return box;
  }
  function targetSheet() {
    const cl = classes(), T = Object.assign({}, target() || Object.fromEntries(cl.map(c => [c.k, 0])));
    const total = h('b'), body = h('div', { class: 'rf-list' });
    const draw = () => { const s = cl.reduce((t, c) => t + (T[c.k] || 0), 0); total.textContent = `Total : ${s} %`; total.style.color = s === 100 ? '#12A150' : '#E5484D';
      body.replaceChildren(...cl.map(c => row({ lead: icon(c.ic, c.c, 34), t: c.n, s: c.hz, vs: h('span', { class: 'rf-step' }, h('button', { onclick: () => { T[c.k] = Math.max(0, (T[c.k] || 0) - 5); draw(); } }, '−'), h('b', null, `${T[c.k] || 0} %`), h('button', { onclick: () => { T[c.k] = Math.min(100, (T[c.k] || 0) + 5); draw(); } }, '+')) }))); };
    draw();
    sheet('Ma répartition cible', h('p', { class: 'rf-sub' }, 'La part que vous visez pour chaque classe. Visez 100 % au total.'), body, h('div', { style: 'text-align:center;margin-top:12px' }, total),
      h('button', { class: 'rf-btn', style: 'width:100%;margin-top:14px', onclick: () => { const s = cl.reduce((t, c) => t + (T[c.k] || 0), 0); if (s !== 100) { toast('Le total doit faire 100 %', 'warn'); return; } S.rfTarget = T; save(); $('#modal-root').innerHTML = ''; render(); toast('Répartition cible enregistrée'); } }, 'Enregistrer'));
  }

  // =================== FRAIS : frais, impôts, crédits ===================
  const loansAll = () => [...propertyLines().filter(x => x.l.loan && x.l.loan.amt > 0 && !x.l.loan.partial).map(x => ({ L: x.l.loan, name: x.l.name })), ...loansList().filter(L => L.amt > 0 && !L.partial).map(L => ({ L, name: L.name }))];
  function loanCostOver(L, months) { const c = loanCalc(L); let int = 0; for (let m = c.k; m < Math.min(c.n, c.k + months); m++) int += c.crdAt(m) * c.i; return { int, ins: (L.ins || 0) * Math.max(0, Math.min(months, c.n - c.k)) }; }
  function feeData() {
    const K = keyFigures(), cl = classes(), finV = cl.filter(c => c.k !== 'immo').reduce((t, c) => t + c.v, 0), mgmt = K.sm.f, rate = finV > 0 ? mgmt / finV : 0;
    const T0 = getStrategy(Y()), m = T0.b.reduce((t, b) => t + b.amt, 0) / 12;
    const bankItems = Object.values(getBudget().groups).flatMap(g => g.items).filter(i => /banque|bancaire|carte|tenue de compte/i.test(i.name));
    const bank = bankItems.reduce((t, i) => t + (i.amt || 0), 0) * 12;
    const ord = allLines().reduce((t, l) => t + (l.ordFee || 0), 0);
    const over = years => { let mg = 0; for (let y = 0; y < years; y++) mg += fvCalc(finV, m, 0.04, y) * rate;
      const lo = loansAll().reduce((t, { L }) => { const x = loanCostOver(L, years * 12); return { int: t.int + x.int, ins: t.ins + x.ins }; }, { int: 0, ins: 0 });
      return { mg, int: lo.int, ins: lo.ins, bank: bank * years, tot: mg + lo.int + lo.ins + bank * years }; };
    return { K, mgmt, rate, bank, ord, tax: K.sm.t, y1: over(1), y5: over(5), y10: over(10), y20: over(20) };
  }
  function vFees() {
    const F = feeData(), box = h('div', { class: 'rf-v' }, top(), h('div', { class: 'rf-title' }, 'Frais'));
    box.append(h('div', { class: 'rf-card' }, h('div', { class: 'rf-k' }, 'Votre patrimoine vous coûte'), h('div', { class: 'rf-big num', style: 'color:#E5484D' }, `${E(F.y1.tot / 12)}`), h('p', { class: 'rf-sub' }, 'par mois en moyenne cette année : frais, intérêts et assurance de crédit, frais bancaires.'),
      h('div', { class: 'rf-hz' }, ...[['1 an', F.y1], ['5 ans', F.y5], ['10 ans', F.y10], ['20 ans', F.y20]].map(([l, x]) => h('div', null, h('small', null, l), h('b', { class: 'num' }, kE(x.tot))))),
      h('p', { class: 'rf-sub' }, 'Cumulé dans le temps, avec votre plan d’investissement actuel.')));
    // Détail par type de frais
    const types = [['Frais de gestion des placements', F.y1.mg, '#6366F1', `${pct(F.rate, 2)} de vos placements par an`], ['Intérêts de crédit', F.y1.int, '#E5484D', 'la part de vos mensualités qui n’est pas du capital'], ['Assurance emprunteur', F.y1.ins, '#F97316', 'comprise dans vos mensualités'], ['Frais bancaires', F.bank, '#0EA5E9', F.bank ? 'repérés dans votre budget' : 'ajoutez « Frais bancaires » dans votre budget']].filter(t => t[1] > 0.5 || t[0] === 'Frais bancaires');
    const mx = Math.max(1, ...types.map(t => t[1]));
    box.append(head('Par type, sur un an'), h('div', { class: 'rf-list' }, ...types.map(([n, v, c, s]) => h('div', { class: 'rf-row' }, h('div', { class: 't' }, h('b', null, n), h('span', null, s), h('div', { class: 'rf-bar thin', style: 'margin-top:8px' }, h('i', { style: `width:${(v / mx * 100).toFixed(0)}%;flex:none;background:${c}` }))), h('div', { class: 'v' }, E(v)))),
      F.ord > 0 ? row({ t: 'Frais de courtage', s: 'payés sur vos achats jusqu’ici', v: E(F.ord) }) : null,
      row({ t: 'Impôts si vous vendiez tout', s: 'sur vos plus-values, à ce jour (non payés tant que vous ne vendez pas)', v: E(F.tax), vc: '#8B93A7' })));
    // Comprendre ses crédits
    const LS = loansAll();
    if (LS.length) { box.append(head('Mes crédits')); LS.forEach(({ L, name }) => { const c = loanCalc(L), intNow = c.crdAt(c.k) * c.i, capNow = c.pmt - intNow;
      const yrs = Math.ceil(c.n / 12), cols = [...Array(yrs)].map((_, y) => { let it = 0, ca = 0; for (let m = y * 12; m < Math.min(c.n, y * 12 + 12); m++) { const ii = c.crdAt(m) * c.i; it += ii; ca += c.pmt - ii; } return [it, ca]; });
      const W = 320, Hh = 80, bw = W / yrs, mxx = Math.max(...cols.map(x => x[0] + x[1])) || 1, ky = Math.floor(c.k / 12);
      const svg = cols.map(([it, ca], y) => { const hc = ca / mxx * (Hh - 14), hi = it / mxx * (Hh - 14); return `<rect x="${(y * bw + 1).toFixed(1)}" y="${(Hh - 12 - hc).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${hc.toFixed(1)}" fill="#12A150" opacity="${y < ky ? .35 : 1}"/><rect x="${(y * bw + 1).toFixed(1)}" y="${(Hh - 12 - hc - hi).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${hi.toFixed(1)}" fill="#E5484D" opacity="${y < ky ? .35 : 1}"/>`; }).join('') + `<line x1="${(ky * bw).toFixed(1)}" x2="${(ky * bw).toFixed(1)}" y1="0" y2="${Hh - 12}" stroke="#111827" stroke-dasharray="3 3"/><text x="${(ky * bw + 4).toFixed(1)}" y="10" font-size="10" font-weight="700" fill="#111827">aujourd’hui</text>`;
      box.append(h('div', { class: 'rf-card' }, h('div', { style: 'display:flex;justify-content:space-between;gap:10px' }, h('b', { style: 'font-size:15px' }, name), h('span', { class: 'rf-chip' }, `${fr1(L.rate)} % · fin ${MONTHS_L[c.endM]} ${c.endY}`)),
        h('p', { class: 'rf-sub' }, `Ce mois-ci, sur ${E(c.tot)} de mensualité : `, h('b', { style: 'color:#E5484D' }, `${E(intNow)} d’intérêts`), `, ${E(capNow)} de capital${c.ins ? ` et ${E(c.ins)} d’assurance` : ''}.`),
        svgEl(`<svg class="rf-mini" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" style="height:80px">${svg}</svg>`),
        h('div', { class: 'rf-leg' }, h('span', null, h('i', { style: 'background:#E5484D' }), 'intérêts'), h('span', null, h('i', { style: 'background:#12A150' }), 'capital remboursé'), h('span', { style: 'color:#8B93A7' }, 'une barre = une année')),
        h('div', { class: 'rf-hz', style: 'grid-template-columns:repeat(3,1fr)' }, h('div', null, h('small', null, 'Emprunté'), h('b', null, kE(c.amt))), h('div', null, h('small', null, 'Coût total'), h('b', { style: 'color:#E5484D' }, kE(c.cost))), h('div', null, h('small', null, 'Reste dû'), h('b', null, kE(c.crd)))),
        h('div', { class: 'rf-bar', style: 'margin-top:12px' }, h('i', { style: `flex:${c.repaid};background:#12A150` }), h('i', { style: `flex:${c.crd};background:#EDEFF4` })), h('p', { class: 'rf-sub' }, `${pct(c.pct)} du capital remboursé.`))); }); }
    box.append(h('p', { class: 'rf-note' }, 'Estimations : frais calculés sur la valeur de vos placements avec 4 % de rendement par an.'));
    return box;
  }

  // ---------- Rendu ----------
  render = function () {
    if (WZ_OPEN) return;
    const k = (location.hash || '#/').slice(2).split('/')[0] || '';
    const old = document.querySelector('.rf-tabs'); if (old) old.remove();
    if (!TABS.includes(k)) { document.body.classList.remove('rf'); classicRender(); $('#app').prepend(h('button', { class: 'n-back', style: 'margin-bottom:6px;color:var(--primary)', onclick: () => history.length > 1 ? history.back() : go('#/') }, getIcon('chevron-left', 15), 'Retour')); return; }
    document.body.classList.add('rf');
    try { if (S.envs.length) recordHist(netWorthNow()); } catch (e) {}
    try { $('#app').replaceChildren(k === 'mois' ? vMonth() : k === 'objectifs' ? vGoals() : k === 'frais' ? vFees() : vHome()); }
    catch (err) { console.error(err); $('#app').replaceChildren(h('div', { class: 'rf-card' }, h('b', null, 'Erreur d’affichage'), h('p', { class: 'rf-sub' }, String(err && err.message || err)))); }
    document.body.append(tabs(k));
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = '#F4F5F9';
  };
})();
