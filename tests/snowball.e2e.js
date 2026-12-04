// Tests de bout en bout de snowball (recréés en version 53 ; la série v50 de 170 vérifications n'était plus disponible).
// Prérequis : python3 tools/build-demo.py   ·   Lancer : node tests/snowball.e2e.js   →   « 0 FAIL / N »
const path = require('path'), { chromium } = require('playwright');
const APP = 'file://' + path.resolve(__dirname, '../index.html');
const DEMO = 'file://' + path.resolve(__dirname, '../tools/out/demo.html');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}  ${extra}`); };
(async () => {
  const b = await chromium.launch();
  const mk = async (w = 390) => {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.route(/^https?:/, r => r.abort());
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); return { ctx, p };
  };
  // 1. Nouvel utilisateur : le questionnaire s'ouvre
  { const { ctx, p } = await mk(); await p.goto(APP); await p.waitForTimeout(600);
    ok(await p.locator('[class*="wz-"]').first().isVisible().catch(() => false), 'nouvel utilisateur : questionnaire ouvert');
    ok(await p.evaluate(() => document.documentElement.dataset.theme) === 'light', 'thème clair par défaut');
    ok(p.errs.length === 0, 'aucune erreur JS (nouvel utilisateur)', p.errs.join(' | ')); await ctx.close(); }
  // 2. Démo : tous les écrans s'affichent sans erreur
  const { ctx, p } = await mk();
  await p.goto(DEMO + '?reset'); await p.waitForTimeout(600);
  ok(!(await p.locator('[class*="wz-"]').first().isVisible().catch(() => false)), 'démo : pas de questionnaire');
  const ids = await p.evaluate(() => ({ e: S.envs[0].id, g: S.goals[0].id, im: S.envs.find(e => e.type === 'im').id }));
  const routes = ['#/', '#/a', '#/a/d', '#/a/t', '#/b', '#/h', '#/c/0', `#/e/${ids.e}`, `#/l/${ids.e}/0`, `#/e/${ids.im}`, '#/n', '#/n/d', '#/u', '#/g', `#/g/${ids.g}`, '#/s', '#/s/d', '#/r'];
  for (const r of routes) {
    const n0 = p.errs.length; await p.evaluate(x => { location.hash = x; }, r); await p.waitForTimeout(250);
    const txt = (await p.locator('#app, main, body').first().innerText()).trim();
    ok(p.errs.length === n0 && txt.length > 50, `écran ${r}`, p.errs.slice(n0).join(' | '));
  }
  // 2 bis. « snowball » à la place de « boule », dans la typographie du logo (v61)
  { let bad = [];
    for (const r of ['#/', '#/b', '#/n', '#/s']) { await p.evaluate(x => { location.hash = x; }, r); await p.waitForTimeout(200); if (/boule/i.test(await p.locator('#app, main, body').first().innerText())) bad.push(r); }
    ok(!bad.length, 'plus de « boule » à l’écran', bad.join(' '));
    await p.evaluate(() => { location.hash = '#/'; }); await p.waitForTimeout(200);
    ok(await p.evaluate(() => { const e = document.querySelector('.n-kick .sb'); return !!e && e.textContent === 'snowball' && /Montserrat Alternates/.test(getComputedStyle(e).fontFamily) && getComputedStyle(document.querySelector('.brand')).fontFamily.includes('Montserrat Alternates'); }), 'le nom « snowball » (barre du haut et textes) en Montserrat Alternates, comme le logo'); }
  // 3. Chiffres de la démo
  await p.evaluate(() => { location.hash = '#/a'; }); await p.waitForTimeout(300);
  ok(/7/.test(await p.locator('body').innerText()) && await p.evaluate(() => S.envs.length) === 7, 'démo : 7 comptes');
  ok(await p.evaluate(() => Math.round(keyFigures().net)) > 100000, 'patrimoine net calculé');
  // 4. Demander à une IA, en 2 temps
  const clip = () => p.evaluate(() => navigator.clipboard.readText());
  await p.evaluate(() => openAIModal()); await p.waitForTimeout(200);
  ok(await p.locator('.ai-apps .ai-app').count() === 6, 'IA : 6 tuiles');
  await p.evaluate(() => navigator.clipboard.writeText('ANCIEN'));
  const [pop] = await Promise.all([p.context().waitForEvent('page', { timeout: 3000 }).catch(() => null), p.click('.ai-apps .ai-app[data-n="Claude"]')]);
  if (pop) await pop.close();
  const c1 = await clip();
  ok(pop !== null, 'IA étape 1 : un seul toucher copie et ouvre l’IA');
  ok(c1 !== 'ANCIEN' && c1.length > 1000, 'IA étape 1 : données copiées', `${c1.length} car.`);
  ok(!c1.includes('## Ma question'), 'IA étape 1 : sans question');
  ok(/Ma question arrive dans le message suivant/.test(c1), 'IA étape 1 : annonce la question suivante');
  ok(/^## Consigne : ne réponds pas encore/.test(c1) && /ne me pose aucune question/.test(c1) && /Fin du contexte/.test(c1), 'IA étape 1 : consigne « Bien reçu » au début et à la fin');
  ok(!/Quelle est votre question/.test(c1), 'IA étape 1 : l\'IA ne doit pas demander la question');
  ok(/Banque A/.test(c1) && !/BoursoBank/.test(c1), 'IA : noms masqués par défaut');
  await p.waitForTimeout(600);
  ok(/Posez votre question dans Claude/.test(await p.locator('.ai-body').innerText()) && await p.locator('.ai-apps').count() === 0, 'IA : après le choix de l’IA, la fenêtre des questions s’ouvre');
  await p.click('.ai-chips button:nth-child(2)');
  ok(await clip() === await p.evaluate(() => AI_QUESTIONS[1]), 'IA étape 2 : question toute prête copiée');
  await p.fill('.ai-body textarea', 'Combien pour ma retraite ?'); await p.click('.ai-open');
  ok(await clip() === 'Combien pour ma retraite ?', 'IA étape 2 : question libre copiée');
  await p.click('.ai-back'); await p.waitForTimeout(100);
  ok((await p.locator('.ai-apps .ai-app[data-n="ChatGPT"]').getAttribute('href')) === 'https://chatgpt.com/?q=%E2%80%8B', 'IA : retour au choix de l’IA · lien ChatGPT sans phrase');
  await p.evaluate(() => navigator.clipboard.writeText('ANCIEN'));
  await p.click('.ai-ctx'); await p.waitForTimeout(200);
  ok(/^## Consigne/.test(await clip()) && await p.locator('.ai-apps').count() === 1, 'IA : bouton « Copier mon contexte personnel financier »');
  ok(await p.locator('text=La copie ne marche pas').count() === 0, 'IA : plus de lien « La copie ne marche pas »');
  await p.evaluate(() => openAIModal());
  ok(await p.locator('.ai-app.on').getAttribute('data-n') === 'Claude', 'IA : IA choisie retenue');
  // Copie impossible : le texte s'affiche pour la copie à la main
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }); document.execCommand = () => false; openAIModal(); });
  await p.waitForTimeout(150); await p.click('.ai-apps .ai-app[data-n="Gemini"]'); await p.waitForTimeout(200);
  const man = await p.evaluate(() => { const t = document.querySelector('.ai-manual-t'); return t ? t.value : ''; });
  ok(/^## Consigne/.test(man), 'IA : copie impossible → texte affiché pour la copie à la main');
  ok(await p.locator('.ai-manual a', { hasText: 'Ouvrir Gemini' }).count() === 1, 'IA : copie à la main → bouton « Ouvrir Gemini »');
  await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { $('#modal-root').innerHTML = ''; });
  // 4 bis. Contexte précis pour l'IA (v58) et « Mon profil »
  { const t = await p.evaluate(() => buildAIPromptFull(null, true));
    ok(['## En bref', '## Mon profil', '## Disponibilité de l’argent', '## Projection', '## Ce que l’appli ne sait pas', '## Repères fiscaux'].every(x => t.includes(x)), 'IA contexte : nouvelles rubriques présentes');
    ok(!/NaN|undefined|null|Crédit Crédit|\[object/.test(t), 'IA contexte : aucune valeur cassée ni doublon « Crédit Crédit »');
    ok(/cours actuel 545/.test(t) && /prix de revient moyen 420,00/.test(t) && /valeur 6.540.€/.test(t), 'IA contexte : cours actuel et prix de revient distincts');
    ok(/plafond 22.950.€, encore 10.450.€ de place/.test(t), 'IA contexte : place restante sur le Livret A');
    ok(/Inflation : non disponible/.test(t), 'IA contexte : inflation inconnue signalée (pas 0 %)');
    await p.evaluate(() => openSettingsModal()); await p.waitForTimeout(150);
    await p.locator('.set-row', { hasText: 'Mon profil' }).click(); await p.waitForTimeout(150);
    ok(await p.locator('.modal-title', { hasText: 'Mon profil' }).count() === 1, 'Mon profil : s’ouvre depuis les Réglages');
    const pea = await p.evaluate(() => S.envs.find(e => e.type === 'pea').id);
    await p.locator('select[aria-label="Année de naissance"]').selectOption('1985');
    await p.locator('.prof-g', { hasText: 'Tranche d’imposition' }).locator('select').selectOption('30');
    await p.locator('.prof-g', { hasText: 'Situation familiale' }).locator('select').selectOption('marie');
    await p.locator('.prof-g', { hasText: 'Logement' }).locator('select').selectOption('proprio');
    await p.evaluate(() => { $('#modal-root').innerHTML = ''; openWizard('p-env:' + S.envs.find(e => e.type === 'pea').id); }); await p.waitForTimeout(200);
    ok(await p.locator('#wz-root .wz-open', { hasText: 'Date d’ouverture' }).count() === 1, 'Questionnaire : date d’ouverture demandée avec le PEA');
    await p.evaluate(() => { const i = document.querySelector('#wz-root input[type="month"]'); i.value = '2018-03'; i.dispatchEvent(new Event('change')); closeWizard(false); });
    await p.waitForTimeout(150);
    const t2 = await p.evaluate(() => buildAIPromptFull(null, true));
    ok(/Âge : 4\d ans \(né·e en 1985\)/.test(t2) && /Tranche marginale d’imposition : 30 %/.test(t2), 'Mon profil : âge et tranche d’imposition dans le contexte');
    ok(/Ouvert en mars 2018, il y a 8 ans .* plus de 5 ans/.test(t2) && !/ouverture du compte « PEA 1 »/.test(t2), 'Mon profil : date d’ouverture du PEA prise en compte');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pf.v1')).prof.tmi) === 30, 'Mon profil : enregistré');
    await p.evaluate(() => { openAIModal(); }); await p.waitForTimeout(150);
    ok(await p.locator('.ai-body button', { hasText: 'Mon profil' }).count() === 0, 'IA : le profil n’est plus demandé dans la fenêtre IA');
    // Questionnaire : écrans du profil, facultatifs
    await p.evaluate(() => { $('#modal-root').innerHTML = ''; delete S.prof; openWizard('u-intro'); }); await p.waitForTimeout(200);
    const wi = await p.locator('#wz-root').innerText();
    ok(/Facultatif/i.test(wi) && /restent sur votre téléphone/.test(wi) && /Passer cette partie/.test(wi), 'Questionnaire : profil facultatif, données en local');
    const n0 = p.errs.length;
    for (const id of ['u-birth', 'u-fam', 'u-kids', 'u-pro', 'u-tmi', 'u-log', 'u-risk']) { await p.evaluate(x => wzGo(x), id); await p.waitForTimeout(80); }
    ok(p.errs.length === n0, 'Questionnaire : 7 écrans du profil sans erreur', p.errs.slice(n0).join(' | '));
    await p.evaluate(() => wzGo('u-tmi')); await p.waitForTimeout(80);
    await p.locator('.wz-choice', { hasText: '30 %' }).click(); await p.waitForTimeout(500);
    ok(await p.evaluate(() => S.prof.tmi === 30 && wzState().at === 'u-log'), 'Questionnaire : un choix enregistre et passe à la question suivante');
    await p.evaluate(() => wzGo('u-intro')); await p.waitForTimeout(80); await p.click('.wz-skip'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => wzState().at) === 'end', 'Questionnaire : « Passer cette partie » mène à la fin');
    await p.evaluate(() => closeWizard(false)); await p.waitForTimeout(150);
    await p.evaluate(() => { delete S.prof; save(); $('#modal-root').innerHTML = ''; }); }
  // 4 ter. Version 63 : identité, chiffres, confiance, confort
  { await p.evaluate(() => { $('#modal-root').innerHTML = ''; location.hash = '#/'; }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!document.querySelector('.brand-icon svg circle') && !document.getElementById('splash')), 'mini-logo dans la barre du haut, écran de lancement retiré');
    ok(await p.evaluate(() => getComputedStyle(document.body).fontVariantNumeric.includes('tabular-nums')), 'chiffres de même largeur');
    ok(!/k€/.test(await p.locator('#app .n-latent').innerText()) && /Plus-values latentes/.test(await p.locator('#app .n-hero').innerText()), 'Accueil : plus-values latentes en montant complet (pas de k€)');
    // v73 : une seule chose à faire à la fois, logo de l'action, bouton pour tout voir
    ok(await p.locator('#app .n-todo').count() === 1, 'Ce mois-ci : une seule ligne à la fois');
    ok(await p.locator('#app .n-todo .n-todo-lg .lg').count() === 1, 'Ce mois-ci : logo de l’action à acheter');
    ok(await p.evaluate(() => { const tg = document.querySelector('#app .n-todo .lg-tag'), ref = document.createElement('i'); ref.className = 'lg-tag'; document.body.append(ref); const same = !tg || (tg.textContent === 'ETF' && getComputedStyle(tg).borderRadius === getComputedStyle(ref).borderRadius && getComputedStyle(tg).fontSize === getComputedStyle(ref).fontSize); ref.remove(); return same; }), 'badge « ETF » écrit en entier, identique partout');
    const firstT = await p.locator('#app .n-todo b').first().innerText();
    await p.click('#app .n-unfold'); await p.waitForTimeout(250);
    ok(await p.locator('#app .n-todo').count() > 1 && /Réduire/.test(await p.locator('#app .n-unfold').innerText()), 'Ce mois-ci : le bouton déroule l’ensemble');
    ok(await p.locator('.n-todo', { hasText: 'Sauvegarder mes données' }).count() === 1, 'rappel de sauvegarde sur l’Accueil');
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 3000 }).catch(() => null), p.locator('.n-todo', { hasText: 'Sauvegarder mes données' }).locator('button').click()]);
    await p.waitForTimeout(500);
    ok(dl && await p.locator('.n-todo', { hasText: 'Sauvegarder mes données' }).count() === 0, 'sauvegarde faite : le rappel disparaît');
    await p.evaluate(() => { HOME_ALL = false; render(); }); await p.waitForTimeout(200);
    const n0 = await p.evaluate(() => monthPlan().filter(x => !x.done).length), s0 = await p.locator('#app .n-todo').first().innerText();
    await p.locator('#app .n-todo button').first().click(); await p.waitForTimeout(150);
    await p.fill('.modal-overlay input[placeholder="Prix payé"]', '100'); await p.locator('.modal-overlay input[placeholder="Prix payé"]').dispatchEvent('input');
    await p.click('.modal-overlay .btn-primary'); await p.waitForTimeout(300);
    ok(await p.evaluate(n => monthPlan().filter(x => !x.done).length === n - 1, n0) && await p.locator('#app .n-todo').count() === 1 && (await p.locator('#app .n-todo').first().innerText()) !== s0, 'Ce mois-ci : une fois validée, la suivante arrive');
    await p.click('#btn-eye'); await p.waitForTimeout(300);
    const hidden = await p.locator('#app').innerText();
    ok(!/\d\s?€/.test(hidden) && /•••/.test(hidden), 'mode discret : montants masqués');
    await p.click('#btn-eye'); await p.waitForTimeout(300);
    ok(/\d\s?€/.test(await p.locator('#app').innerText()), 'mode discret : montants de nouveau visibles');
    await p.evaluate(() => { location.hash = '#/a'; }); await p.waitForTimeout(250);
    ok(await p.locator('.n-fresh').count() === 1, 'Mon argent : date de mise à jour des cours et des soldes');
    await p.evaluate(() => openAboutModal()); await p.waitForTimeout(150);
    ok(/Version 77/.test(await p.locator('#modal-root').innerText()) && /restent chez vous/.test(await p.locator('#modal-root').innerText()), 'écran Confidentialité et à propos');
    const tap = async c => { for (const k of c) await p.click(`#lock .lk-k[aria-label="${k}"]`); await p.waitForTimeout(250); };
    await p.evaluate(() => { $('#modal-root').innerHTML = ''; openPinModal(); }); await p.waitForTimeout(150);
    ok(/Choisissez un code/.test(await p.locator('#lock').innerText()), 'code : création avec le pavé numérique');
    await p.evaluate(() => { for (const k of '12') document.querySelector(`#lock .lk-k[aria-label="${k}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); });
    ok(await p.locator('#lock .lk-dots i.on').count() === 2, 'code : touches rapides toutes prises en compte (dès que le doigt se pose)');
    await p.evaluate(() => { for (let i = 0; i < 2; i++) document.querySelector('#lock .lk-k[aria-label="Effacer"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); });
    await tap('1234'); ok(/Confirmez votre code/.test(await p.locator('#lock').innerText()), 'code : demande de confirmation');
    await tap('9999'); await p.waitForTimeout(500);
    ok(/différents/.test(await p.locator('#lock').innerText()) && await p.evaluate(() => !S.pinH), 'code : confirmation différente refusée');
    await tap('1234'); await tap('1234'); await p.waitForTimeout(300);
    ok(/Nom de jeune fille de votre mère/.test(await p.locator('.pin-ov').innerText()) && await p.evaluate(() => !S.pinH), 'code : question de secours demandée avant d’activer');
    await p.fill('.pin-ov input', 'Dupré-Lefèvre'); await p.click('.pin-ov .btn-primary'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !!S.pinH && !!S.pinQ) && await p.locator('#lock').count() === 0, 'code : créé après confirmation et question de secours');
    await p.goto(DEMO); await p.waitForTimeout(600);
    ok(await p.locator('#lock').count() === 1, 'code : écran verrouillé à l’ouverture');
    for (const k of '1111') await p.click(`.lk-k[aria-label="${k}"]`);
    await p.waitForTimeout(150);
    ok(/incorrect/.test(await p.locator('#lock').innerText()), 'code : mauvais code refusé');
    await p.waitForTimeout(500);
    for (const k of '1234') await p.click(`.lk-k[aria-label="${k}"]`);
    await p.waitForTimeout(400);
    ok(await p.locator('#lock').count() === 0, 'code : bon code, appli ouverte');
    // Code oublié : la question de secours permet de choisir un nouveau code
    await p.evaluate(() => showLock()); await p.waitForTimeout(150);
    await p.click('#lock .lk-forgot'); await p.waitForTimeout(150);
    ok(/Nom de jeune fille de votre mère/.test(await p.locator('.pin-ov').innerText()), 'code oublié : la question de secours est posée');
    await p.fill('.pin-ov input', 'Martin'); await p.click('.pin-ov .btn-primary'); await p.waitForTimeout(150);
    ok(/incorrecte/.test(await p.locator('.pin-ov').innerText()), 'code oublié : mauvaise réponse refusée');
    await p.fill('.pin-ov input', ' dupre lefevre '); await p.click('.pin-ov .btn-primary'); await p.waitForTimeout(200);
    ok(/nouveau code/.test(await p.locator('#lock').innerText()), 'code oublié : bonne réponse (sans majuscules ni accents) → nouveau code');
    await tap('5678'); await tap('5678'); await p.waitForTimeout(300);
    ok(await p.locator('#lock').count() === 0 && await p.evaluate(() => S.pinH === pinHash('5678', S.pinS) && !!S.pinQ), 'code oublié : nouveau code enregistré, appli ouverte');
    await p.evaluate(() => openPinModal()); await p.waitForTimeout(150);
    ok(/code actuel/.test(await p.locator('#lock').innerText()), 'code : le retirer demande le code actuel');
    await tap('0000'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !!S.pinH), 'code : mauvais code, le verrouillage reste');
    await tap('5678'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !S.pinH && !S.pinQ) && await p.locator('#lock').count() === 0, 'code : bon code, verrouillage retiré');
    await p.evaluate(() => { const g = S.goals; S.goals = []; location.hash = '#/x'; location.hash = '#/g'; window._g = g; }); await p.waitForTimeout(250);
    ok(await p.locator('#app button', { hasText: 'Ajouter un projet' }).count() === 1, 'Mes projets vide : vrai bouton « Ajouter un projet »');
    await p.evaluate(() => { S.goals = window._g; save(); render(); }); }
  // 4 quater. Version 68 : défauts corrigés
  { await p.evaluate(() => { $('#modal-root').innerHTML = ''; location.hash = '#/e/inconnu'; }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => location.hash) === '#/' && /Notre stratégie/.test(await p.locator('#app').innerText()) && !/Configurer/.test(await p.locator('#app').innerText()), 'compte introuvable : retour à l’Accueil (plus l’ancien tableau de bord)');
    await p.evaluate(() => { location.hash = '#/nimporte'; }); await p.waitForTimeout(300);
    ok(/Notre stratégie/.test(await p.locator('#app').innerText()), 'adresse inconnue : Accueil');
    ok(await p.evaluate(() => S.envs.every(e => e.id && e.lines.every(l => l.id))), 'chaque compte et chaque ligne a un identifiant');
    await p.evaluate(() => { location.hash = '#/l/' + S.envs[0].id + '/' + S.envs[0].lines[0].id; }); await p.waitForTimeout(300);
    ok(/CW8\.PA/.test(await p.locator('#app').innerText()) && !/Notre stratégie/.test(await p.locator('#app').innerText()), 'page d’un titre ouverte');
    await p.evaluate(() => { location.hash = '#/g/' + S.goals[2].id; }); await p.waitForTimeout(300);
    ok(!/de l’objectif financé/.test(await p.locator('#app').innerText()), 'page d’un projet : plus de maison');
    await p.evaluate(() => { const g = allLines().map(l => l.divs); allLines().forEach(l => { l.divs = (l.divs || []).length ? [{ d: (nowYear() - 3) + '-05-20', amt: 40 }] : []; }); location.hash = '#/x'; location.hash = '#/s'; window._dv = g; }); await p.waitForTimeout(300);
    ok(/Opérations de/.test(await p.locator('#app').innerText()) && !/dividende/i.test(await p.locator('#app').innerText()), 'Mon plan : opérations du mois en tête, plus de calendrier des dividendes');
    await p.evaluate(() => { allLines().forEach((l, i) => { l.divs = window._dv[i]; }); save(); location.hash = '#/n'; }); await p.waitForTimeout(300);
    ok(!/k€/.test(await p.locator('.n-tight').filter({ hasText: 'Frais de gestion des placements' }).innerText()), 'Mes coûts : frais par type en montants complets'); }
  // 4 quinquies. Version 69 : écrans « Tout le détail » harmonisés
  { const txt = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(300); return p.locator('#app').innerText(); };
    const all = [await txt('#/u'), await txt('#/n/d'), await txt('#/s/d'), await txt('#/e/' + await p.evaluate(() => S.envs[0].id)), await txt('#/a'), await txt('#/c/0'), await txt('#/g/' + await p.evaluate(() => S.goals[2].id))].join('\n');
    ok(!/[Ee]nveloppe|[Pp]osition\(s\)|Positions en portefeuille|Stratégi|Flux Financier|Calculateur de Paiements|PRV|DCA/.test(all), 'vocabulaire harmonisé (compte, ligne, Mon plan)');
    ok(/Mois par mois/.test(await txt('#/s/d')), 'Plan complet : mois par mois, année en cours comprise');
    await txt('#/s');
    ok(await p.locator('#app .n-row .n-todo-lg .lg').count() >= 2 && await p.locator('#app .n-tag').count() === 0, 'Mon plan : logos des actions et ETF (plus de pastilles ACT / ETF / CÔTÉ)');
    ok(/Supprimer ce compte/.test(await txt('#/e/' + await p.evaluate(() => S.envs[0].id))), 'page d’un compte : « Supprimer ce compte »');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('.section-title')).textTransform) === 'none', 'titres de section au style des onglets'); }
  // 4 sexies. Version 77 : appli recentrée sur la liste de fonctionnalités
  { const txt = async x => { await p.evaluate(y => { $('#modal-root').innerHTML = ''; location.hash = '#/x'; location.hash = y; }, x); await p.waitForTimeout(300); return p.locator('#app').innerText(); };
    const home = await txt('#/');
    ok(!/L’essentiel|Pourquoi ça a bougé|À venir/.test(home) && /Notre stratégie/.test(home) && /Ma santé financière/.test(home), 'Accueil : courbe, plus-values, santé, stratégie (sans L’essentiel, À venir, Pourquoi)');
    await p.evaluate(() => openConvModal()); await p.waitForTimeout(150);
    await p.locator('#modal-root textarea').first().fill('On achète un ETF monde chaque mois.'); await p.click('#modal-root .btn-primary'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => S.conv && S.conv[0] === 'On achète un ETF monde chaque mois.') && /On achète un ETF monde/.test(await p.locator('#app').innerText()), 'Notre stratégie : convictions modifiables et enregistrées');
    const money = await txt('#/a');
    ok(/Bourse/.test(money) && /Épargne de sécurité/.test(money) && /Assurance vie/.test(money) && /Long terme/.test(money) && await p.locator('#app .n-pie').count() === 0, 'Mon argent : classes avec raison d’être et horizon, plus de camembert');
    ok(/Prochaines disponibilités/.test(money) && /Disponible tout de suite/.test(money), 'Mon argent : prochaines disponibilités');
    ok(/Aujourd’hui/.test(money) && /Ma cible/.test(money), 'Mon argent : aujourd’hui / ma cible');
    await p.evaluate(() => openRcTargetModal()); await p.waitForTimeout(150);
    await p.evaluate(() => { [...document.querySelectorAll('#modal-root .n-step button')].filter(b => /^Moins/.test(b.getAttribute('aria-label'))).forEach(b => { for (let i = 0; i < 21; i++) b.click(); }); const pl = document.querySelector('#modal-root .n-step button[aria-label^="Plus"]'); for (let i = 0; i < 20; i++) pl.click(); });
    await p.click('#modal-root .btn-primary'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => Object.values(S.tgt).reduce((t, v) => t + v, 0) === 100 && Object.values(S.target).reduce((t, v) => t + v, 0) === 100), 'répartition cible : pas de 5 %, enregistrée (ancienne cible tenue à jour pour l’IA)');
    await p.evaluate(() => { sheetClass(rcClasses()[0]); }); await p.waitForTimeout(150);
    ok(/Faire grossir|projets|dynamique|bloquée|imprévus/i.test(await p.locator('#modal-root').innerText()), 'fiche d’une classe : raison d’être et comptes');
    const costs = await txt('#/n');
    ok(/Abonnements/.test(costs) && /Ce que vous coûtent vos frais/.test(costs) && /5 ans/.test(costs) && /20 ans/.test(costs) && /Intérêts de crédit|Frais de gestion/.test(costs) && !/Ce qui fait fondre/.test(costs), 'Mes coûts : budget, abonnements, frais sur 1, 5, 10, 20 ans par type');
    ok(await p.evaluate(() => loansAll().length === 0 || document.querySelectorAll('#app .n-loan-svg').length === loansAll().length), 'Mes coûts : chaque crédit expliqué (intérêts et capital, année par année)');
    ok(await p.evaluate(() => [...document.querySelectorAll('#app svg')].every(s => s.getBoundingClientRect().height <= 170)), 'pas de gros graphique (flux du budget compact compris)');
    const proj = await txt('#/g');
    ok(/Si je continue ainsi/.test(proj) && /dans 20 ans/.test(proj), 'Mes projets : projection « si je continue ainsi »');
    await p.locator('#app .n-segs button', { hasText: '+ 300 €' }).click(); await p.waitForTimeout(200);
    ok(/dont 300/.test(await p.locator('#app').innerText()), 'projection : + 300 € par mois pris en compte');
    await txt('#/s');
    await p.evaluate(() => openOpModal()); await p.waitForTimeout(150);
    const inp = p.locator('#modal-root input'); await inp.nth(0).fill('Virement compte joint'); await inp.nth(1).fill('400'); await inp.nth(2).fill('Compte joint'); await p.click('#modal-root .btn-primary'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => (S.mOps || []).length === 1) && /Virement compte joint · 400/.test(await p.locator('#app').innerText()), 'Mon plan : virement libre ajouté aux opérations du mois');
    await p.locator('#app .n-todo', { hasText: 'Virement compte joint' }).locator('.n-pill').click(); await p.waitForTimeout(200);
    ok(await p.evaluate(() => S.mDone[ymKey()][S.mOps[0].id] === true), 'Mon plan : virement coché pour ce mois');
    await p.locator('#app .n-todo', { hasText: 'Virement compte joint' }).locator('.n-pill', { hasText: 'Annuler' }).click(); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !S.mDone[ymKey()][S.mOps[0].id]), 'Mon plan : coche annulable');
    ok(!/rapporte|dividende/i.test(await p.locator('#app').innerText()), 'Mon plan : plus de revenus passifs ni calendrier des dividendes');
    await p.evaluate(() => { delete S.mOps; delete S.mDone; delete S.conv; save(); render(); }); }
  // 5. Thème sombre et persistance
  await p.evaluate(() => { S.theme = 'dark'; save(); applyTheme(); });
  ok(await p.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'thème sombre');
  await p.goto(DEMO); await p.waitForTimeout(500); // sans ?reset : on garde les données
  ok(await p.evaluate(() => S.theme === 'dark' && S.envs.length === 7), 'données conservées après rechargement');
  ok(p.errs.length === 0, 'aucune erreur JS (démo)', p.errs.join(' | '));
  await ctx.close();
  // 5 bis. Calculs et saisies (v70) : impôts, frais, achat sur PEA en actions entières, achat fractionné, suppressions, budget
  { const { ctx, p } = await mk(); await p.goto(DEMO + '?reset'); await p.waitForTimeout(600);
    const pea = await p.evaluate(() => S.envs.find(e => e.type === 'pea').id), cto = await p.evaluate(() => S.envs.find(e => e.type === 'cto').id);
    ok(await p.evaluate(id => { const e = S.envs.find(x => x.id === id), a = agg(e.lines); return Math.abs(taxe(e) - (a.v - a.c) * 0.186) < 0.01 && Math.round(taxe(e)) === 296; }, pea), 'impôt latent du PEA = plus-value × 18,6 %');
    ok(await p.evaluate(id => Math.round(taxe(S.envs.find(x => x.id === id))) === 374, cto), 'impôt latent du compte-titres = plus-value × 31,4 %');
    ok(await p.evaluate(id => { const e = S.envs.find(x => x.id === id); return taxe(e) === 0 || agg(e.lines).v <= agg(e.lines).c; }, await p.evaluate(() => S.envs.find(e => e.type === 'la').id)), 'pas d’impôt sur le Livret A');
    ok(await p.evaluate(id => Math.round(fees(S.envs.find(x => x.id === id))) === 25, pea), 'frais du PEA = frais de l’ETF (0,38 % de 6 540 €)');
    // Achat sur PEA : actions entières uniquement, seul le montant investi compte
    const r = await p.evaluate(id => { const b = { m: nowMonth(), sym: 'CW8.PA', name: 'Amundi MSCI World UCITS ETF', env: id, amt: 1000, kind: 'ETF' }; (S.st[nowYear()].b).push(b); window._b = b; const l = S.envs.find(x => x.id === id).lines.find(x => x.sym === 'CW8.PA'); window._q0 = l.qty; openExecuteBuyModal(b); return true; }, pea);
    await p.waitForTimeout(150);
    await p.fill('.modal-overlay input[placeholder="Prix payé"]', '190,48'); await p.locator('.modal-overlay input[placeholder="Prix payé"]').dispatchEvent('input');
    ok(await p.inputValue('.modal-overlay .n-stepper input') === '5', 'PEA : nombre de parts entier, arrondi vers le bas (1 000 € ÷ 190,48 € → 5)');
    ok(/5 parts × 190,48\s?€ = 952,40\s?€ investis/.test(await p.locator('.n-exec-recap').innerText()), 'PEA : récapitulatif « 5 parts × 190,48 € = 952,40 € investis »');
    await p.click('.modal-overlay .btn-primary'); await p.waitForTimeout(200);
    ok(await p.evaluate(id => { const l = S.envs.find(x => x.id === id).lines.find(x => x.sym === 'CW8.PA'); return l.qty === window._q0 + 5 && Math.abs(window._b.done.e - 952.4) < 0.001; }, pea), 'PEA : 5 parts ajoutées, seuls 952,40 € comptés comme investis');
    // Achat fractionné possible ailleurs (compte-titres)
    await p.evaluate(id => { const b = { m: nowMonth(), sym: 'AAPL', name: 'Apple', env: id, amt: 500, kind: 'Action' }; S.st[nowYear()].b.push(b); window._b2 = b; openExecuteBuyModal(b); }, cto); await p.waitForTimeout(150);
    await p.fill('.modal-overlay input[placeholder="Prix payé"]', '200'); await p.locator('.modal-overlay input[placeholder="Prix payé"]').dispatchEvent('input');
    ok(+(await p.inputValue('.modal-overlay input[placeholder="Calcul…"]')).replace(',', '.') === 2.5, 'compte-titres : fractions possibles (500 € ÷ 200 € → 2,5)');
    await p.evaluate(() => { $('#modal-root').innerHTML = ''; });
    // Grosse dépense annuelle : mise de côté mensuelle recalculée
    const before = await p.evaluate(() => (getBudget().annualBills || []).reduce((t, b) => t + b.amt, 0));
    await p.evaluate(() => openAddAnnualBillModal(getBudget())); await p.waitForTimeout(100);
    await p.fill('.modal-overlay input[placeholder^="ex. Taxe"]', 'Assurance auto'); await p.fill('.modal-overlay input[placeholder="ex. 1200"]', '600');
    await p.click('.modal-overlay .btn-primary'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => (getBudget().annualBills || []).some(b => b.name === 'Assurance auto' && b.amt === 600)), 'budget : grosse dépense annuelle ajoutée');
    await p.evaluate(() => { location.hash = '#/u'; }); await p.waitForTimeout(300);
    ok(new RegExp(Math.round((before + 600) / 12) + '\\s?€ à mettre de côté chaque mois').test(await p.locator('#app').innerText()), 'budget : mise de côté mensuelle = total annuel ÷ 12');
    const sp0 = await p.evaluate(() => allBudgetSpend(getBudget()));
    await p.evaluate(() => { const g = getBudget().groups.daily; g.items[0].amt += 100; save(); });
    ok(await p.evaluate(sp => allBudgetSpend(getBudget()) === sp + 100 && Math.abs(keyFigures().cap - (getBudget().rev - allBudgetSpend(getBudget()) - provMonthly() - (getBudget().annualBills || []).reduce((x, b) => x + b.amt, 0) / 12)) < 0.01, sp0), 'budget : il reste = revenus − dépenses − mises de côté − grosses dépenses lissées');
    // Écran Budget v71 : résumé, catégories repliées, grosses dépenses modifiables d'un toucher
    await p.evaluate(() => { location.hash = '#/x'; location.hash = '#/u'; }); await p.waitForTimeout(300);
    const bt = await p.locator('#app').innerText();
    ok(/Il vous reste/.test(bt) && /Grosses dépenses, lissées/.test(bt) && !/Questionnaire guidé|Modifier mes revenus|Calculateur/.test(bt), 'Budget : un seul résumé, plus de gros boutons');
    ok(await p.locator('#app .bud-i input').count() === 0, 'Budget : catégories repliées par défaut');
    await p.locator('#app .bud-gh').first().click(); await p.waitForTimeout(250);
    ok(await p.locator('#app .bud-i input').count() > 0, 'Budget : une catégorie s’ouvre d’un toucher');
    await p.locator('#app .n-row', { hasText: 'Assurance auto' }).click(); await p.waitForTimeout(150);
    ok(/Modifier la dépense/.test(await p.locator('.modal-overlay').innerText()) && await p.inputValue('.modal-overlay input[placeholder="ex. 1200"]') === '600', 'Budget : toucher une grosse dépense ouvre sa fiche');
    await p.fill('.modal-overlay input[placeholder="ex. 1200"]', '900'); await p.click('.modal-overlay .btn-primary'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => getBudget().annualBills.find(b => b.name === 'Assurance auto').amt === 900), 'Budget : grosse dépense modifiée');
    await p.locator('#app .n-row', { hasText: 'Assurance auto' }).click(); await p.waitForTimeout(150); await p.click('.modal-overlay .n-del'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !getBudget().annualBills.some(b => b.name === 'Assurance auto')), 'Budget : grosse dépense supprimée depuis sa fiche');
    // Supprimer un crédit, une ligne, un compte
    await p.evaluate(() => { S.loans.push({ id: 'x1', kind: 'Crédit inconnu', name: 'Test', amt: 1000, rate: 2, yrs: 2, start: '2025-01' }); openDebtEditor(S.loans[1]); }); await p.waitForTimeout(150);
    ok(await p.locator('.modal-overlay').count() === 1, 'crédit d’un type inconnu : la fenêtre s’ouvre quand même');
    await p.evaluate(() => { $('#modal-root').innerHTML = ''; S.loans.pop(); });
    await p.evaluate(() => openDebtEditor(S.loans[0])); await p.waitForTimeout(150);
    await p.locator('.modal-overlay .btn-danger').click(); await p.waitForTimeout(200);
    if (await p.locator('.modal-overlay .btn-danger').count()) { await p.locator('.modal-overlay .btn-danger').click(); await p.waitForTimeout(200); }
    ok(await p.evaluate(() => loansList().length === 0), 'crédit supprimé');
    await p.evaluate(id => { const e = S.envs.find(x => x.id === id); location.hash = '#/l/' + id + '/' + e.lines.find(l => l.sym === 'MC.PA').id; }, pea); await p.waitForTimeout(300);
    await p.click('#app .n-del'); await p.waitForTimeout(150); await p.click('.modal-overlay .btn-danger'); await p.waitForTimeout(300);
    ok(await p.evaluate(id => !S.envs.find(x => x.id === id).lines.some(l => l.sym === 'MC.PA') && location.hash === '#/e/' + id, pea), 'ligne supprimée, retour au compte');
    await p.evaluate(id => { location.hash = '#/e/' + id; }, cto); await p.waitForTimeout(300);
    await p.click('#app .n-del'); await p.waitForTimeout(150); await p.click('.modal-overlay .btn-danger'); await p.waitForTimeout(300);
    ok(await p.evaluate(id => !S.envs.some(x => x.id === id) && location.hash === '#/a', cto), 'compte supprimé, retour à Mon argent');
    ok(p.errs.length === 0, 'aucune erreur JS (calculs et saisies)', p.errs.join(' | '));
    await ctx.close(); }
  // 6. Petit écran (320 px) : pas de défilement horizontal
  { const { ctx, p } = await mk(320); await p.goto(DEMO + '?reset'); await p.waitForTimeout(500);
    for (const r of ['#/', '#/a', '#/n', '#/g', '#/s']) {
      await p.evaluate(x => { location.hash = x; }, r); await p.waitForTimeout(250);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      ok(w <= 320, `320 px sans débordement ${r}`, `largeur ${w}`);
    }
    await ctx.close(); }
  // 7. Web app iPhone : icône d'écran d'accueil, nom, barre d'état
  { const { ctx, p } = await mk(); await p.goto(APP); await p.waitForTimeout(300);
    const w = await p.evaluate(async () => {
      const q = s => document.querySelector(s), ic = q('link[rel="apple-touch-icon"]');
      const img = new Image(); img.src = ic ? ic.href : ''; await img.decode().catch(() => {});
      return { t: q('meta[name="apple-mobile-web-app-title"]')?.content, sb: q('meta[name="apple-mobile-web-app-status-bar-style"]')?.content, iw: img.naturalWidth, ih: img.naturalHeight };
    });
    ok(w.t === 'snowball', 'web app : nom « snowball » sous l\'icône');
    ok(w.iw === 180 && w.ih === 180, 'web app : icône 180 × 180', `${w.iw}×${w.ih}`);
    ok(w.sb === 'default', 'web app : barre d\'état');
    await p.evaluate(() => { S.theme = 'dark'; applyTheme(); });
    ok(await p.evaluate(() => document.querySelector('meta[name="theme-color"]').content) === '#121826', 'web app : barre du haut sombre en thème sombre');
    await ctx.close(); }
  await b.close();
  console.log(`${fail} FAIL / ${pass + fail}`);
  process.exit(fail ? 1 : 0);
})();
