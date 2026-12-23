// Testes dos EFEITOS VINCULADOS (pedido de 23/12, 13:38 — o degrau 0 do sistema): node tests/vinculos.test.mjs
// (depois de python3 scripts/generate.py)
//   - as regras: a chave (a mesma rolagem para sair, a mesma duração, sustentação e classe), o principal (a
//     condição, o que só o principal leva, o primeiro), o que cabe num degrau e o que fica à parte (a 2ª
//     condição, a barreira, o contínuo, o visual, a fórmula de quem atinge outros...), o formato do degrau;
//   - desvincular e vincular de novo dá o mesmo, em todo o compêndio;
//   - o compêndio vinculado aplica o MESMO que o desvinculado: o acerto do sistema simulado (os efeitos e o
//     degrau 0 entrando) dá os mesmos modificadores, com a mesma duração, e marca as mesmas condições;
//   - a classe (o tamanho acompanha os dados vinculados), a proteção dos degraus na ficha do item.
import fs from 'fs';

const raiz = new URL('..', import.meta.url).pathname;
const L = await import('../esmodules/vinculos.mjs');
const cls = await import('../esmodules/classes.mjs');
const LM = await import('../esmodules/vinculos-mesa.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));

/** Um efeito aplicável como o construtor do módulo o faz (os campos que importam aqui). */
const ap = (label, fxType, fxTarget, fxValue = '1', extra = {}) => ({
  label, fxType, fxTarget, fxValue: String(fxValue), fxAll: false, durationMode: 'scene', durationRounds: '1',
  resist: false, resistAttr: 'vigor', resistVsCast: true, resistDc: '0', resistReroll: false, fxSustain: 'none',
  tickAmount: '0', tickType: '', tickHealAmount: '0', grantTempHp: '0', fxFile: '', fxAaConfig: null, fxAaName: '',
  fxPolarity: 'positive', fxNature: 'magical', escalation: [], grants: [], fxTargetAction: '', ...extra,
});

console.log('1) As regras');
{
  const armadura = [ap('Armadura Arcana: RD 1 corte', 'rd', 'corte'), ap('Armadura Arcana: RD 1 perfuração', 'rd', 'perfuracao'), ap('Armadura Arcana: RD 1 concussão', 'rd', 'concussao')];
  const v = L.vincularEfeitos(armadura);
  ok(v.length === 1 && v[0].label === 'Armadura Arcana: RD 1 corte' && v[0].escalation.length === 2
     && JSON.stringify(v[0].escalation.map((d) => [d.type, d.target, d.damageType, d.value, d.failure, d.fromEscalation, d.label]))
     === JSON.stringify([['rd', 'perfuracao', 'perfuracao', '1', '0', 'vinculo', 'Armadura Arcana: RD 1 perfuração'], ['rd', 'concussao', 'concussao', '1', '0', 'vinculo', 'Armadura Arcana: RD 1 concussão']]),
     'a Armadura Arcana: um efeito (a Proteção de corte), com a de perfuração e a de concussão no degrau 0 — o tipo no alvo e no damageType, como o sistema aplica');
  ok(armadura.length === 3 && !armadura[0].escalation.length, '…sem mexer na lista de entrada');
  const d = v[0].escalation[0];
  ok(d.enabled === true && d.level === 'all' && d.polarity === 'positive' && d.nature === 'magical' && d.enchant === false && d.targetAction === '',
     'o degrau no formato dos efeitos comuns (ligado, nível "all", a classe do efeito)');
  const resist = { resist: true, resistAttr: 'vigor', resistVsCast: true };
  const dim = L.vincularEfeitos([ap('Diminuído: -1 categoria (Vigor anula)', 'size', 'shift', '-1', { ...resist, fxPolarity: 'negative' }),
    ap('Diminuído: 1D Agilidade (Vigor anula)', 'dice', 'agilidade', '1', { ...resist, fxPolarity: 'negative' })]);
  ok(dim.length === 1 && dim[0].fxType === 'size' && dim[0].escalation[0].type === 'dice' && dim[0].resist,
     'o Diminuir no alvo involuntário: o tamanho e o 1D de Agilidade saem numa rolagem de Vigor só');
  // A chave: o que muda a saída separa.
  const k = (extra) => L.chaveDoVinculo(ap('x', 'bonus', 'all', '1', extra));
  ok(k({}) === k({ fxValue: '3', label: 'outro' }) && k({ resist: true }) !== k({})
     && k({ resist: true, resistAttr: 'mente' }) !== k({ resist: true }) && k({ resist: true, resistVsCast: false, resistDc: '12' }) !== k({ resist: true, resistVsCast: false, resistDc: '13' })
     && k({ durationMode: 'rounds', durationRounds: '2' }) !== k({ durationMode: 'rounds', durationRounds: '3' })
     && k({ durationMode: 'scene', durationRounds: '5' }) === k({ durationMode: 'scene', durationRounds: '1' })
     && k({ fxSustain: 'simple' }) !== k({}) && k({ fxPolarity: 'negative' }) !== k({}) && k({ fxNature: 'natural' }) !== k({})
     && k({ resist: false, resistAttr: 'mente' }) === k({}),
     'a chave: a rolagem para sair (atributo, CD), a duração (a cena não conta o número), a sustentação e a classe — o valor e o nome não');
  // O principal: a condição; uma segunda condição fica à parte.
  const lent = L.vincularEfeitos([ap('Sem reações (Agilidade anula)', 'action', 'acao:reaction', '-1', { resist: true, resistAttr: 'agilidade', fxPolarity: 'negative' }),
    ap('Lento (Agilidade anula)', 'condition', 'lento', '0', { resist: true, resistAttr: 'agilidade', fxPolarity: 'negative' }),
    ap('Pasmo (Agilidade anula)', 'condition', 'pasmo', '0', { resist: true, resistAttr: 'agilidade', fxPolarity: 'negative' })]);
  ok(lent.length === 2 && lent[0].fxTarget === 'lento' && lent[0].escalation.map((x) => x.fxType ?? x.type).join() === 'action'
     && lent[1].fxTarget === 'pasmo' && !lent[1].escalation.length && !lent.some((a) => a.escalation.some((x) => x.type === 'condition')),
     'a condição é a principal; a segunda condição fica no seu próprio efeito (o sistema marca uma por efeito) — nenhuma condição vira degrau');
  // O que só o principal leva.
  const especiais = [
    ['dano contínuo', { tickAmount: '1', tickType: 'fogo' }], ['regeneração', { tickHealAmount: '1' }], ['itens concedidos', { grants: [{ itemUuid: 'x' }] }],
    ['visual', { fxAaConfig: { metaData: { chave: 'x' } } }], ['arquivo de visual', { fxFile: 'jb2a.x' }], ['ação de item', { fxTargetAction: 'Golpe' }],
    ['degraus próprios', { escalation: [{ type: 'bonus', failure: '1' }] }],
  ];
  for (const [nome, extra] of especiais) {
    const r = L.vincularEfeitos([ap('A', 'bonus', 'all', '1'), ap('B', 'bonus', 'esquiva', '1', extra)]);
    ok(r.length === 1 && r[0].label === 'B' && r[0].escalation.some((x) => x.label === 'A'), `com ${nome}, o efeito é o principal (o outro entra nele)`);
  }
  const fora = [['a barreira (a sobrevida acaba e levaria o resto)', 'bonus', { grantTempHp: '3' }], ['o encantar', 'bonus', { fxEnchant: true }],
    ['a luz', 'light', {}], ['a emanação', 'emanation', {}], ['o recuperar', 'restore', {}], ['o empurrar', 'pushOut', {}], ['a visão', 'vision', {}]];
  for (const [nome, tipo, extra] of fora) {
    const r = L.vincularEfeitos([ap('A', 'bonus', 'all', '1'), ap('B', tipo, 'all', '1', extra)]);
    ok(r.length === 2 && r.every((x) => !x.escalation.length), `${nome} fica à parte`);
  }
  // A fórmula: só "em si mesmo".
  const formula = [ap('Fúria: 1D Força', 'dice', 'forca', '1'), ap('Fúria: RD corte (metade do Nível)', 'rd', 'corte', 'ceil(@nivel/2)')];
  const outros = L.vincularEfeitos(formula);
  const emSi = L.vincularEfeitos(formula, { emSi: true });
  ok(outros.length === 1 && outros[0].label === 'Fúria: RD corte (metade do Nível)' && outros[0].escalation[0].type === 'dice'
     && emSi.length === 1 && emSi[0].label === 'Fúria: 1D Força' && emSi[0].escalation[0].value === 'ceil(@nivel/2)',
     'a fórmula com @ fica no principal quando a ação atinge outros (o degrau usaria as @variáveis de quem o carrega); "em si mesmo", entra no degrau');
  ok(L.soEmSiMesmo({ targetMode: 'self' }) && !L.soEmSiMesmo({ targetMode: 'area', includeSelf: true }), '…"em si mesmo" é o alvo "self" (a área que inclui você atinge outros também)');
  // A marca de texto e o valor 0.
  const marca = L.vincularEfeitos([ap('Forma Divina (Água): 1D em Vigor', 'dice', 'vigor', '1'), ap('Forma Divina (Água): respira na água', 'bonus', 'all', '0')]);
  ok(marca.length === 1 && marca[0].escalation[0].type === 'info' && marca[0].escalation[0].value === '0' && marca[0].escalation[0].target === 'all'
     && marca[0].escalation[0].label === 'Forma Divina (Água): respira na água',
     'a marca de texto (o bônus 0 que só diz o que acontece) entra como texto ("info")');
  const zero = L.vincularEfeitos([ap('A', 'bonus', 'all', '1'), ap('Definir 0', 'set', 'bloqueio', '0')]);
  ok(!zero.some((x) => x.escalation.some((d) => d.type === 'set')),
     'o valor 0 de outro tipo não vira degrau (no acerto, o sistema não o aplica; no degrau, aplicaria)');
  const tipos = L.vincularEfeitos([ap('A', 'bonus', 'all', '1'), ap('V', 'vuln', 'fogo', '50', { fxAll: true, fxPolarity: 'positive' }),
    ap('R', 'reroll1', 'attack', '0', { fxAll: true }), ap('J', 'adjAlliesSelf', 'defense', '1', { fxPer: '2' }),
    ap('C', 'crit', 'attack', '1', { conditional: { enabled: true, kind: 'resource', target: 'hp', op: 'lte', value: '@nivel', percent: false, who: 'self' } })]);
  const [dv, dr, dj, dc] = tipos[0].escalation;
  ok(tipos.length === 1 && dv.damageType === 'fogo' && dv.target === 'fogo' && dv.vulnPercent === true && dr.rerollAll === true && dr.value === '0'
     && dj.per === '2' && dc.conditional?.enabled && dc.conditional.value === '@nivel',
     'vulnerabilidade (percentual), rerrolar todos, adjacência (a cada quantos) e o condicional viajam no degrau');
  // A ação de escolher na hora e a de um efeito só.
  const acoes = L.vincularAcoes([{ applyAllEffects: false, appliesEffects: armadura }, { appliesEffects: [armadura[0]] }, { appliesEffects: armadura }]);
  ok(acoes[0].appliesEffects.length === 3 && acoes[1].appliesEffects.length === 1 && acoes[2].appliesEffects.length === 1,
     'a ação de "escolher na hora" fica como está (cada efeito é uma opção); a de um efeito só também');
  ok(JSON.stringify(L.vincularAcoes(copia(acoes))) === JSON.stringify(acoes), 'vincular de novo não muda nada');
}

console.log('2) Desvincular');
{
  const v = L.vincularEfeitos([ap('X: RD 2 fogo', 'rd', 'fogo', '2', { durationMode: 'rounds', durationRounds: '3', resist: true, resistAttr: 'mente', fxSustain: 'simple' }),
    ap('X: 1D Mente', 'dice', 'mente', '1', { durationMode: 'rounds', durationRounds: '3', resist: true, resistAttr: 'mente', fxSustain: 'simple' }),
    ap('X: texto', 'bonus', 'all', '0', { durationMode: 'rounds', durationRounds: '3', resist: true, resistAttr: 'mente', fxSustain: 'simple' })]);
  const u = L.desvincularEfeitos(v);
  ok(u.length === 3 && !u[0].escalation.length && u[1].fxType === 'dice' && u[1].fxTarget === 'mente' && u[1].durationMode === 'rounds' && u[1].durationRounds === '3'
     && u[1].resist && u[1].resistAttr === 'mente' && u[1].fxSustain === 'simple' && u[2].fxType === 'bonus' && u[2].fxValue === '0' && u[2].label === 'X: texto',
     'cada degrau vinculado volta a ser um efeito, logo depois do principal, com a rolagem, a duração e a sustentação dele (o texto volta a ser o bônus 0)');
  const veneno = { label: '☠ Veneno de X', fxType: 'condition', fxTarget: 'dano_continuo', escalation: [{ type: 'condition', target: 'dano_continuo', failure: '0', fromEscalation: '' }, { type: 'info', failure: '0', fromEscalation: '' }, { type: 'bonus', target: 'all', value: '1', failure: '0', fromEscalation: '' }] };
  ok(L.desvincularEfeitos([veneno])[0].escalation.length === 3 && L.desvincularEfeitos([veneno]).length === 1,
     'os degraus que o vínculo não criou (os do veneno, os postos à mão, mesmo no 0) ficam onde estão');
  ok(JSON.stringify(L.vincularEfeitos(u)) === JSON.stringify(v), 'desvincular e vincular de novo dá o mesmo');
  const item = { system: { actions: [{ appliesEffects: copia(v) }] } };
  ok(L.quantosVinculou(item) === 2 && L.quantosVinculou(L.desvincularItem(item)) === 0 && L.quantosVinculou(L.vincularItem(item)) === 2,
     'no item inteiro (os dados do toObject), de ida e de volta');
}

console.log('3) O compêndio inteiro');
const docs = [];
for (const pack of fs.readdirSync(`${raiz}/packs-source`)) {
  for (const f of fs.readdirSync(`${raiz}/packs-source/${pack}`)) docs.push({ pack, doc: JSON.parse(fs.readFileSync(`${raiz}/packs-source/${pack}/${f}`, 'utf8')) });
}
const instantaneos = (d) => [d, ...(d.system?.grantedTraits ?? []), ...(d.system?.keySkills ?? []), ...(d.flags?.['ligeia-livro-do-jogador']?.encantamentos ?? []).map((e) => e.antes).filter(Boolean)];
{
  let acoes = 0, vinculadas = 0, degraus = 0, idas = 0;
  const porPack = {};
  for (const { pack, doc } of docs) {
    for (const it of instantaneos(doc)) {
      for (const a of it.system?.actions ?? []) {
        acoes++;
        const n = (a.appliesEffects ?? []).reduce((t, x) => t + (x.escalation ?? []).filter(L.ehVinculado).length, 0);
        if (!n) continue;
        vinculadas++; degraus += n; porPack[pack] = (porPack[pack] ?? 0) + 1;
        const volta = L.vincularAcoes(L.desvincularAcoes([a]))[0];
        if (JSON.stringify(volta) === JSON.stringify(a)) idas++;
      }
    }
  }
  ok(vinculadas > 150 && degraus > 300 && porPack.magias && porPack.habilidades && porPack['itens-magicos'],
     `${vinculadas} ações vinculadas, ${degraus} efeitos no degrau 0 (${Object.entries(porPack).map(([p, n]) => `${p} ${n}`).join(', ')})`);
  ok(idas === vinculadas, `desvincular e vincular de novo dá o mesmo em todas (${idas}/${vinculadas})`);
  const umaVez = docs.every(({ doc }) => JSON.stringify(L.vincularItem(copia(doc))) === JSON.stringify(doc));
  ok(umaVez, 'o compêndio já está vinculado: vincular de novo não muda nenhum documento');
}

/**
 * O acerto do sistema (dice.mjs, 23/12 13:38), simulado: cada efeito aplicável vira um efeito na ficha — o
 * modificador (nada na condição; nada com valor 0 sem "todos"), a condição, a duração — e o degrau 0 entra
 * junto. Devolve os modificadores (com a duração e a rolagem de cada efeito na ficha) e as condições marcadas
 * (a primeira da lista de cada efeito, ou a dele).
 */
function aplicar(aps) {
  const mods = [];
  const conds = [];
  for (const a of aps ?? []) {
    if (['restore', 'pushOut'].includes(a.fxType) || (a.fxType === 'light' && a.fxLightArea) || a.fxEnchant) continue;
    const cond = a.fxType === 'condition' ? a.fxTarget : '';
    const v = String(a.fxValue ?? '0').trim();
    const zero = /^[+-]?\d+(\.\d+)?$/.test(v) && Number(v) === 0;
    const effects = [];
    if (a.fxType === 'granted') effects.push({ type: 'granted', target: 'all', value: 0 });
    else if (!cond && (!zero || a.fxAll)) {
      const e = { type: a.fxType, target: a.fxTarget || 'all', value: v };
      if (['damage', 'rd', 'vuln'].includes(a.fxType)) e.damageType = a.fxTarget || '';
      if (a.fxType === 'vuln') e.vulnPercent = !!a.fxAll;
      if (['reroll1', 'reroll6'].includes(a.fxType)) e.rerollAll = !!a.fxAll;
      if (['adjAlliesFoe', 'adjAlliesSelf', 'adjEnemiesSelf'].includes(a.fxType)) e.per = String(a.fxPer ?? '1');
      if (a.conditional?.enabled) e.conditional = a.conditional;
      effects.push(e);
    }
    for (const d of (a.escalation ?? []).filter((x) => x.enabled !== false && (parseInt(x.failure, 10) || 0) === 0)) effects.push({ ...d });
    const saida = JSON.stringify([L.chaveDoVinculo(a)]);
    for (const e of effects) {
      if (e.type === 'info' || e.type === 'condition') continue;
      const val = /^[+-]?\d+(\.\d+)?$/.test(String(e.value)) ? Number(e.value) : String(e.value);
      mods.push(JSON.stringify([e.type, e.target, val, e.damageType ?? '', !!e.vulnPercent, !!e.rerollAll, e.per ?? '', e.conditional?.enabled ? e.conditional : null, saida]));
    }
    const primeira = effects.find((e) => e.type === 'condition' && e.target);
    const marcada = primeira ? primeira.target : cond;
    if (marcada) conds.push(marcada);
  }
  return { mods: mods.sort().join('\n'), conds: [...new Set(conds)].sort().join() };
}
{
  let iguais = 0, total = 0;
  const dif = [];
  for (const { pack, doc } of docs) {
    for (const it of instantaneos(doc)) {
      for (const a of it.system?.actions ?? []) {
        if (!(a.appliesEffects ?? []).some((x) => (x.escalation ?? []).some(L.ehVinculado))) continue;
        total++;
        const com = aplicar(a.appliesEffects);
        const sem = aplicar(L.desvincularEfeitos(a.appliesEffects));
        if (com.mods === sem.mods && com.conds === sem.conds) iguais++;
        else if (dif.length < 3) dif.push(`${pack}/${doc.name}`);
      }
    }
  }
  ok(total > 150 && iguais === total,
     `o acerto do sistema, simulado: vinculado ou não, os mesmos modificadores (com a mesma rolagem para sair e a mesma duração) e as mesmas condições — ${iguais}/${total}${dif.length ? ` (${dif.join('; ')})` : ''}`);
  const pegar = (pack, nome) => docs.find((x) => x.pack === pack && x.doc.name === nome)?.doc;
  const furia = pegar('habilidades', 'Fúria').system.actions[0];
  const rdF = furia.appliesEffects.find((x) => x.fxType === 'rd');
  ok(furia.targetMode === 'self' && furia.appliesEffects.length === 3 && rdF.fxTarget === 'corte'
     && rdF.escalation.map((d) => `${d.damageType}=${d.value}`).join() === 'perfuracao=ceil(@nivel/2),concussao=ceil(@nivel/2)'
     && furia.appliesEffects.some((x) => x.fxType === 'dice' && x.grantTempHp !== '0' && !(x.escalation ?? []).length),
     'a Fúria (em si mesma): as três Proteções de metade do Nível num efeito (a fórmula no degrau: quem aplica é quem carrega); o 1D de Força, com a sobrevida, à parte (a barreira acaba antes); o −1D de Mente, à parte (negativo)');
  const csa = pegar('habilidades', 'Combater sem Armadura').system.actions.at(-1).appliesEffects;
  const rds = L.desvincularEfeitos(csa).filter((x) => x.fxType === 'rd').map((x) => x.fxTarget).sort().join();
  ok(csa.length === 1 && rds === 'concussao,corte,perfuracao',
     'o Combater sem Armadura (A): um efeito, e a Proteção de corte, a de perfuração e a de concussão (antes, as três eram contra todo dano)');
  const incensorio = pegar('itens-magicos', 'Incensório de Névoa Sufocante (Intermediário)').system.actions[0].appliesEffects;
  ok(incensorio.filter((x) => x.fxType === 'condition').length === 2, 'o Incensório de Névoa Sufocante: as duas condições ficam em dois efeitos (uma condição por efeito)');
  const escolha = docs.flatMap(({ doc }) => (doc.system?.actions ?? []).filter((a) => a.applyAllEffects === false));
  ok(escolha.length > 10 && escolha.every((a) => !(a.appliesEffects ?? []).some((x) => (x.escalation ?? []).some(L.ehVinculado))),
     `as ${escolha.length} ações de "escolher na hora" (Melhoria Arcana, Alma Entrópica, Forma Animal...) ficam como estavam`);
  const aspecto = pegar('habilidades', 'Primeiro Aspecto [Água]').system.actions;
  const forma = aspecto.find((a) => (a.appliesEffects ?? []).some((x) => /^Forma Divina \(Água\): 1D em Vigor/.test(x.label)));
  ok(forma.appliesEffects.length === 1 && forma.appliesEffects[0].escalation.some((d) => d.type === 'immune') && forma.appliesEffects[0].escalation.some((d) => d.type === 'info'),
     'a Forma Divina (Água): um efeito, com a imunidade a fogo e o "respira na água" (texto) dentro');
}

console.log('4) A classe e a proteção dos degraus');
{
  const sys = { actions: [{ targetMode: 'target', canRoll: true, appliesEffects: L.vincularEfeitos([
    ap('Diminuído: -1 categoria', 'size', 'shift', '-1', { fxPolarity: '' }), ap('Diminuído: 1D Agilidade', 'dice', 'agilidade', '1', { fxPolarity: 'positive' })]) }] };
  sys.actions[0].appliesEffects[0].fxPolarity = '';
  cls.classificarItem(sys, 'magical');
  ok(sys.actions[0].appliesEffects[0].fxPolarity === 'positive',
     'classificarItem: o tamanho acompanha o 1D de Agilidade vinculado a ele (positivo, como sem o vínculo)');
  const atuais = [{ appliesEffects: [{ label: 'A', escalation: [{ type: 'rd', failure: '0' }] }, { label: 'B', escalation: [] }] }];
  const doForm = [{ appliesEffects: [{ label: 'A (renomeado)' }, { label: 'B' }] }];
  ok(L.guardarDegraus(atuais, doForm) === 1 && doForm[0].appliesEffects[0].escalation[0].type === 'rd' && doForm[0].appliesEffects[1].escalation === undefined,
     'a gravação do formulário (o efeito sem a lista de degraus): a lista volta do item como estava');
  const daCaneta = [{ appliesEffects: [{ label: 'A', escalation: [] }, { label: 'B', escalation: [] }] }];
  ok(L.guardarDegraus(atuais, daCaneta) === 0 && !daCaneta[0].appliesEffects[0].escalation.length,
     '…a do ✕ e da canetinha (a lista inteira, mesmo vazia) passa direto');
  ok(L.guardarDegraus(atuais, [{ appliesEffects: [{ label: 'B' }] }]) === 0, '…e com outro número de efeitos na ação, não adivinha');
  const changes = { system: { actions: copia(doForm).map((a) => ({ appliesEffects: a.appliesEffects.map((x) => ({ label: x.label })) })) } };
  const n = LM.aoPreAtualizarItem({ name: 'Armadura Arcana', _source: { system: { actions: atuais } } }, changes);
  ok(n === 1 && changes.system.actions[0].appliesEffects[0].escalation.length === 1, 'o gancho preUpdateItem faz isso antes de gravar');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
