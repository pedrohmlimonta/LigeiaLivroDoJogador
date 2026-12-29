// Testes das animações automáticas: node tests/animacoes.test.mjs (após python3 scripts/generate.py)
import fs from 'fs';

const mod = await import(new URL('../esmodules/animacoes.mjs', import.meta.url).href);
const cat = JSON.parse(fs.readFileSync(new URL('../scripts/aa-chaves.json', import.meta.url), 'utf8'));
const FREE = new Set(cat.free), PAT = new Set(cat.patreon);
const dir = new URL('../packs-source/magias/', import.meta.url).pathname;
const arquivos = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
const carregar = (prefixo) => {
  const f = arquivos.find((x) => x.startsWith(prefixo));
  return JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
};
const chave = (cfg) => cfg && ['dbSection', 'menuType', 'animation', 'variant', 'color'].map((k) => cfg.primary.video[k]).join('.');
const clone = (x) => JSON.parse(JSON.stringify(x));

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };

console.log('1) Tabelas conferidas contra o catálogo do Automated Animations');
const listas = mod.chavesDasTabelas();
const todas = new Set(listas.flat());
const inexistentes = [...todas].filter((k) => !FREE.has(k) && !PAT.has(k));
ok(inexistentes.length === 0, `todas as ${todas.size} chaves existem no JB2A (inexistentes: ${inexistentes.join(', ') || 'nenhuma'})`);
ok(mod.chavesDasTabelas({ comOpcionais: false }).every((l) => l.some((k) => FREE.has(k) && PAT.has(k))),
   'toda lista tem ao menos uma chave do JB2A gratuito E do Patreon (arremesso é opcional)');
const seguras = [...todas].filter((k) => FREE.has(k) && PAT.has(k)).sort();
ok(JSON.stringify(seguras) === JSON.stringify([...mod.SEGURAS].sort()),
   `SEGURAS = chaves das tabelas presentes nas duas versões (${mod.SEGURAS.size})`);
ok([...todas].every((k) => k.split('.').length === 5), 'chaves no formato seção.tipo.animação.variante.cor');

console.log('2) Compêndio: animações gravadas como animação puxada');
let a, e, d = carregar('esfera-ignea');
a = d.system.actions[0];
ok(a.aaConfig?.menu === 'range' && chave(a.aaConfig) === 'range.spell.firebolt.01.orange',
   `Esfera Ígnea: projétil ${chave(a.aaConfig)}`);
ok(a.aaEnabled === true && /automática/.test(a.aaName), `ação ligada (●) e nomeada: "${a.aaName}"`);
e = a.appliesEffects.find((x) => x.fxTarget === 'dano_continuo');
ok(chave(e.fxAaConfig) === 'static.shieldfx.fire.01.orange' && e.fxAaConfig.primary.options.persistent === true
   && e.fxAaPersist === true, `dano contínuo de fogo: chamas enquanto durar (${e.fxAaName})`);
ok(!d.flags?.autoanimations, 'nada em flags.autoanimations do item (não volta como reserva depois de removida)');
d = carregar('curar_');
ok(chave(d.system.actions[0].aaConfig) === 'static.spell.curewounds.01.blue'
   && d.system.actions[0].aaConfig.primary.options.playOn === 'default', 'Curar: curewounds no alvo (ou em você, sem alvo)');
d = carregar('teletransporte');
ok(chave(d.system.actions[0].aaConfig) === 'static.spell.mistystep.01.blue'
   && d.system.actions[0].aaConfig.primary.options.playOn === 'source', 'Teletransporte: mistystep no ponto de partida');
d = carregar('causar-medo');
a = d.system.actions[0];
ok(a.aaConfig.primary.options.playOn === 'source' && a.aaConfig.primary.options.size > 1, 'Causar Medo (emanação): no conjurador, maior');
ok(chave(a.appliesEffects[0].fxAaConfig) === 'static.conditions.fear.01.darkpurple', 'Abalado: marcador de medo enquanto durar');
d = carregar('chama-sagrada');
ok(chave(d.system.actions[0].aaConfig) === 'static.spell.sacredflame.target.yellow', 'Chama Sagrada: a chama desce sobre o alvo');
d = carregar('diminuir');
ok(d.system.actions[0].aaConfig.primary.options.playOn === 'default', 'Diminuir é benefício (toca no alvo ou em você)');
let total = 0, foraDasSeguras = [], comFlag = [], semAcao = 0;
for (const f of arquivos) {
  const doc = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
  if (doc.flags?.autoanimations) comFlag.push(doc.name);
  if (!doc.system.actions?.length) { semAcao++; continue; }
  for (const x of doc.system.actions) {
    for (const cfg of [x.aaConfig, ...(x.appliesEffects ?? []).map((y) => y.fxAaConfig)]) {
      if (!cfg) continue;
      total++;
      if (!mod.SEGURAS.has(chave(cfg))) foraDasSeguras.push(`${doc.name}: ${chave(cfg)}`);
    }
  }
}
ok(total > 70 && foraDasSeguras.length === 0, `${total} animações no compêndio, todas do JB2A gratuito e do Patreon`);
ok(comFlag.length === 0, 'nenhuma magia com flags.autoanimations');
ok(semAcao === 0, `toda magia tem ação (${semAcao} sem): a economia de ações pede o que cada uma gasta`);

console.log('3) O que você configurou fica');
d = clone(carregar('raio-arcano'));
const minha = { menu: 'ontoken', primary: { video: { dbSection: 'static', menuType: 'spell', animation: 'curewounds', variant: '01', color: 'blue' } } };
d.system.actions[0].aaConfig = clone(minha);
mod.animarMagia(d, { existe: () => true });
ok(JSON.stringify(mod.semNota(d.system.actions[0].aaConfig)) === JSON.stringify(minha) && mod.padraoGuardado(d.system.actions[0].aaConfig)?.config?.metaData?.origem === 'ligeia-livro-do-jogador',
   'animação puxada por você não é trocada — a padrão fica guardada debaixo dela, para voltar quando você a tirar');
d = clone(carregar('raio-arcano'));
d.system.actions[0].aaConfig = null; d.system.actions[0].animFile = 'jb2a.magic_missile';
mod.animarMagia(d, { existe: () => true });
ok(d.system.actions[0].aaConfig === null, 'caminho digitado no "Avançado" também é respeitado');

console.log('4) Sem a animação no JB2A instalado');
d = clone(carregar('esfera-ignea'));
const r = mod.animarMagia(d, { existe: () => false });
ok(r.acoes === 0 && d.system.actions[0].aaConfig === null && d.system.actions[0].appliesEffects[0].fxAaConfig === null,
   'nada existe → nenhuma animação, e as automáticas antigas saem');

console.log('5) Com o JB2A Patreon, a primeira opção de cada lista');
d = clone(carregar('raio-necrotico'));
mod.animarMagia(d, { existe: (k) => PAT.has(k) });
ok(chave(d.system.actions[0].aaConfig) === 'range.spell.eldritchblast.01.darkgreen', `Raio Necrótico: ${chave(d.system.actions[0].aaConfig)}`);
d = clone(carregar('nuvem-toxica'));
mod.animarMagia(d, { existe: (k) => PAT.has(k) });
ok(chave(d.system.actions[0].aaConfig) === 'static.spell.fogcloud.02.green', `Nuvem Tóxica: ${chave(d.system.actions[0].aaConfig)}`);
d = clone(carregar('nuvem-toxica'));
mod.animarMagia(d, { existe: (k) => FREE.has(k) });
ok(FREE.has(chave(d.system.actions[0].aaConfig)), `JB2A gratuito: ${chave(d.system.actions[0].aaConfig)}`);

console.log('6) Consulta à base do Sequencer');
globalThis.Sequencer = { Database: { getEntry(caminho) {
  const reg = ['autoanimations.static.generic.impact.01.blue', 'autoanimations.range.spell.firebolt.01.orange.30ft'];
  const achados = reg.filter((x) => x === caminho || x.startsWith(`${caminho}.`)).map((x) => ({ dbPath: x }));
  return achados.length ? achados : false;
} } };
let existe = mod.criarVerificador();
ok(existe('range.spell.firebolt.01.orange') && !existe('range.spell.scorchingray.01.orange'), 'usa o que o Automated Animations registrou');
ok(!existe('static.generic.impact.01.blu'), 'prefixo parcial não conta como chave');
globalThis.Sequencer = { Database: { getEntry: () => false } };
existe = mod.criarVerificador();
ok(existe('range.spell.firebolt.01.orange') && !existe('range.spell.firebolt.01.green'),
   'base do AA não registrada → só as chaves seguras');
delete globalThis.Sequencer;
existe = mod.criarVerificador();
ok(existe('static.spell.curewounds.01.blue'), 'fora do Foundry → chaves seguras');

console.log('7) Remoção');
d = clone(carregar('toque-chocante'));
d.system.actions.push({ ...clone(d.system.actions[0]), aaConfig: clone(minha), appliesEffects: [] });
const n = mod.limparAnimacoesAutomaticas(d);
ok(n === 2 && d.system.actions[0].aaConfig === null && d.system.actions[0].appliesEffects[0].fxAaConfig === null,
   `limparAnimacoesAutomaticas tirou ${n} (ação + condição)`);
ok(JSON.stringify(d.system.actions[1].aaConfig) === JSON.stringify(minha), 'e deixou a sua');
ok(mod.contarAnimacoesAutomaticas(d) === 0, 'contagem zerada');

const raiz = new URL('../packs-source/', import.meta.url).pathname;
const doPack = (pack, nome) => {
  const pasta = `${raiz}/${pack}`;
  for (const f of fs.readdirSync(pasta)) {
    const x = JSON.parse(fs.readFileSync(`${pasta}/${f}`, 'utf8'));
    if (x.name === nome) return x;
  }
  throw new Error(`${pack}/${nome} não encontrado`);
};
const acao = (doc, re) => doc.system.actions.find((x) => re.test(x.label));

console.log('8) Armas');
d = doPack('equipamentos', 'Espada Longa');
a = d.system.actions[0];
ok(a.aaConfig?.menu === 'melee' && chave(a.aaConfig) === 'melee.weapon.sword.01.white', `Espada Longa: golpe ${chave(a.aaConfig)}`);
ok(a.aaConfig.meleeSwitch?.options?.switchType === 'off',
   'troca por projétil explícita e desligada (o padrão "on" do AA procuraria um arremesso inexistente)');
d = doPack('equipamentos', 'Adaga');
a = d.system.actions[0];
ok(a.aaConfig.meleeSwitch.options.switchType === 'custom' && a.aaConfig.meleeSwitch.video.animation === 'dagger',
   'Adaga: golpe de perto, adaga arremessada de longe');
ok(chave(doPack('equipamentos', 'Arco Longo').system.actions[0].aaConfig) === 'range.weapon.arrow.regular.regular', 'Arco Longo: flecha');
ok(chave(doPack('equipamentos', 'Besta Pesada').system.actions[0].aaConfig) === 'range.weapon.bolt.physical.orange', 'Besta Pesada: virote');
for (const nome of ['Bacamarte', 'Pistola', 'Rifle', 'Rifle de Cano Duplo']) {
  const acoes = doPack('equipamentos', nome).system.actions.filter((x) => x.isWeapon);
  ok(acoes.length > 0 && acoes.every((x) => x.aaConfig?.menu === 'range' && chave(x.aaConfig) === 'range.weapon.bullet.1.orange'),
     `${nome}: tiro de bala em ${acoes.length === 1 ? 'seu ataque' : `todos os ${acoes.length} ataques`}`);
}
d = clone(doPack('equipamentos', 'Pistola'));
d.name = 'Mosquete do Capitão';
d.system.tags = ['Armas de Fogo', 'Duas Mãos'];
for (const x of d.system.actions) x.aaConfig = null;
mod.animarItem(d, { existe: mod.chaveSegura });
ok(chave(d.system.actions[0].aaConfig) === 'range.weapon.bullet.1.orange',
   'arma de fogo fora da tabela: pela tipagem digitada "Armas de Fogo" (o id que o sistema compara, armas_de_fogo)');
ok(chave(doPack('equipamentos', 'Mordida').system.actions[0].aaConfig) === 'melee.creature.bite.01.red', 'Mordida: mordida');
d = doPack('equipamentos', 'Soco');
ok(chave(acao(d, /^Ataque/).aaConfig) === 'melee.weapon.unarmedstrike.physical.blue'
   && chave(acao(d, /Artes Marciais A/).aaConfig) === 'melee.weapon.flurryofblows.physical.blue',
   'Soco comum e Soco de Artes Marciais (rajada de golpes)');
d = clone(doPack('equipamentos', 'Machado de Mão'));
mod.animarItem(d, { existe: (k) => PAT.has(k) });
ok(d.system.actions[0].aaConfig.meleeSwitch.options.switchType === 'custom'
   && d.system.actions[0].aaConfig.metaData.arremesso === 'range.weapon.handaxe.01.white',
   'com o JB2A Patreon, o Machado de Mão arremessado vira machado voando');
let semArma = [];
for (const f of fs.readdirSync(`${raiz}/equipamentos`)) {
  const x = JSON.parse(fs.readFileSync(`${raiz}/equipamentos/${f}`, 'utf8'));
  for (const y of x.system.actions ?? []) if (y.isWeapon && !y.aaConfig) semArma.push(`${x.name}: ${y.label}`);
}
ok(semArma.length === 0, `toda ação de arma tem animação (${semArma.join('; ') || 'ok'})`);

console.log('9) Habilidades e traços');
d = doPack('habilidades', 'Fúria');
ok(chave(acao(d, /Entrar em Fúria \(B/).aaConfig) === 'static.energy.circle.complete.orange'
   && acao(d, /Entrar em Fúria \(B/).aaConfig.primary.options.playOn === 'source', 'Fúria: energia ao redor do bárbaro');
d = clone(doPack('habilidades', 'Fúria'));
mod.animarItem(d, { existe: (k) => PAT.has(k) });
ok(chave(d.system.actions[0].aaConfig) === 'static.energy.strands.01.red', 'Fúria com Patreon: energia vermelha');
ok(chave(acao(doPack('habilidades', 'Inspirar'), /^Inspirar:/).aaConfig) === 'static.spell.bardicinspiration.inspire.greenorange',
   'Inspirar: inspiração do bardo');
d = doPack('habilidades', 'Sopro de Dragão [Fogo]');
a = d.system.actions[0];
ok(a.aaConfig.menu === 'range' && chave(a.aaConfig) === 'range.spell.fireballbeam.01.orange', 'Sopro de Dragão [Fogo]: jato até cada atingido');
d = doPack('habilidades', 'Presa de Caça [Feras]');
a = acao(d, /sangramento/);
ok(chave(a.aaConfig) === 'static.spell.huntersmark.eye.green' && chave(a.appliesEffects[0].fxAaConfig) === 'static.conditions.drop.02.red',
   'Presa de Caça: marca do caçador e sangramento enquanto durar');
d = doPack('habilidades', 'Usar Armas [Fundas]');
ok(!acao(d, /^Manobra/).aaConfig && chave(acao(d, /Tiro Atordoante —/).aaConfig) === 'static.generic.ui.stun.purple',
   'manobra: a preparação em você fica quieta; o efeito no alvo mostra o ícone da condição');
ok(chave(acao(doPack('habilidades', 'Recuperar o Fôlego'), /\(B/).aaConfig) === 'static.spell.generichealing.01.green',
   'Recuperar o Fôlego: cura em você');
ok(!doPack('habilidades', 'Acrobacia').system.actions.some((x) => x.aaConfig), 'rolagens de perícia ficam sem animação');
ok(!doPack('habilidades', 'Atirador').system.actions.some((x) => x.aaConfig), 'ajuste de número em você fica sem animação');
ok(doPack('habilidades', 'Pacto [Faérian]').system.actions.every((x) => chave(x.aaConfig) === 'static.leaves.outburst.01.pink'),
   'Pacto [Faérian]: o ritual ganha folhas faérian');
ok(chave(doPack('tracos', 'Filhos de Auralia').system.actions[0].aaConfig) === 'static.leaves.outburst.01.pink',
   'Filhos de Auralia: teleporte faérian');

console.log('10) Instantâneos e complicações');
const porUuid = new Map();
for (const pack of fs.readdirSync(raiz)) {
  for (const f of fs.readdirSync(`${raiz}/${pack}`)) {
    const x = JSON.parse(fs.readFileSync(`${raiz}/${pack}/${f}`, 'utf8'));
    porUuid.set(`Compendium.ligeia-livro-do-jogador.${pack}.Item.${x._id}`, x);
  }
}
let copias = 0, diferentes = [];
for (const x of porUuid.values()) {
  for (const sn of [...(x.system.grantedTraits ?? []), ...(x.system.keySkills ?? [])]) {
    const origem = sn.sourceUuid && porUuid.get(sn.sourceUuid);
    if (!origem) continue;
    copias++;
    if (JSON.stringify(origem.system) !== JSON.stringify(sn.system)) diferentes.push(`${x.name} › ${sn.name}`);
  }
}
ok(copias > 50 && diferentes.length === 0, `${copias} cópias embutidas idênticas ao item (com as animações)`);
const barb = doPack('vocacoes', 'Bárbaro').system.keySkills.find((k) => k.name === 'Fúria');
ok(chave(barb.system.actions[0].aaConfig) === 'static.energy.circle.complete.orange', 'a Fúria do Bárbaro já vem animada');
const bruxo = doPack('vocacoes', 'Bruxo').system.keySkills.find((k) => /^Pacto/.test(k.name));
ok(bruxo.system.actions.every((x) => x.aaConfig), 'chave genérica (Pacto [Único]) também animada');
let complSem = [];
for (const f of fs.readdirSync(`${raiz}/complicacoes`)) {
  const x = JSON.parse(fs.readFileSync(`${raiz}/complicacoes/${f}`, 'utf8'));
  if (!(x.system.actions ?? []).length) complSem.push(x.name);
}
ok(complSem.length === 0, `toda complicação tem ação (rolagem, efeito colateral, aviso no chat)${complSem.length ? `: faltam ${complSem.join(', ')}` : ''}`);
d = doPack('complicacoes', 'Efeito Colateral [ignis]');
ok(d.system.actions[0].damageType === 'final' && d.system.actions[0].targetMode === 'self',
   'Efeito Colateral [ignis]: 1 de dano final em você');

console.log('11) Cada ação da cadeia com a sua animação (sistema de 28/12, 17:22)');
{
  const meta = (cfg) => cfg?.metaData ?? {};
  // O compêndio: a ação disparada não repete a animação de quem a dispara.
  const criar = doPack('magias', 'Criar');
  const [c0, c1, c2] = criar.system.actions;
  ok(chave(c0.aaConfig) === 'static.magicsign.conjuration.02.yellow' && chave(c1.aaConfig) === 'static.energy.sparkles.01.blue'
     && meta(c1.aaConfig).nome === 'Efeito a mais' && chave(c2.aaConfig) === 'range.generic.energybeam.01.blue',
     'Criar: o círculo de conjuração ao conjurar e, em cadeia, o objeto que surge com o brilho dele (não o mesmo círculo de novo)');
  const g = mod.gatilhosDoItem(criar);
  ok(g.size === 1 && [...g.get(1)].sort().join(',') === '0,2', 'quem dispara o objeto: o Criar e o Criar e arremessar (as referências do próprio item)');
  const consagrar = doPack('magias', 'Consagrar');
  ok(chave(consagrar.system.actions[0].aaConfig) === 'static.spell.spiritguardians.01.yellowblue'
     && chave(consagrar.system.actions[1].aaConfig) === 'static.spell.generichealing.02.greenorange'
     && meta(consagrar.system.actions[1].aaConfig).nome === 'Restauração',
     'Consagrar: os guardiões ferem os inimigos e, em cadeia, a restauração em você e nos aliados (cancelam o Controlado...)');
  const revelar = doPack('magias', 'Revelar Passado');
  ok(chave(revelar.system.actions[0].aaConfig) === 'static.magicsign.divination.02.blue'
     && chave(revelar.system.actions[1].aaConfig) === 'static.generic.outpulse.02.whiteblue',
     'Revelar Passado: o sinal de adivinhação no alvo e, em cadeia, o pulso do transe em você');
  // Nenhum item do compêndio repete a animação de quem dispara (a não ser a cópia).
  const repetidas = [];
  for (const pack of fs.readdirSync(raiz)) {
    for (const f of fs.readdirSync(`${raiz}/${pack}`)) {
      const x = JSON.parse(fs.readFileSync(`${raiz}/${pack}/${f}`, 'utf8'));
      for (const [ib, de] of mod.gatilhosDoItem(x)) {
        const b = x.system.actions[ib];
        for (const ia of de) {
          const a = x.system.actions[ia];
          if (chave(b.aaConfig) && chave(b.aaConfig) === chave(a.aaConfig) && !mod.ehCopiaDa(b, a)) repetidas.push(`${x.name} #${ia}→#${ib}`);
        }
      }
    }
  }
  ok(repetidas.length === 0, `nenhuma ação disparada do compêndio repete a animação de quem a dispara${repetidas.length ? `: ${repetidas.join(', ')}` : ''}`);

  // A animação de cada coisa a mais.
  const evitar = (...k) => new Set(k);
  const seguro = mod.chaveSegura;
  const cura = { targetMode: 'target', heal: '2', healResource: 'hp', appliesEffects: [] };
  ok(mod.complementoDaAcao(cura, { evitar: evitar('static.spell.curewounds.01.blue') })?.chave === 'static.spell.generichealing.01.green'
     && mod.complementoDaAcao(cura, { evitar: evitar('static.spell.generichealing.01.green') })?.chave === 'static.particles.inwardstars.01.greenyellow',
     'a cura a mais: o brilho verde de cura (e, se quem dispara já usa ele, as estrelas)');
  const bloqueio = { targetMode: 'target', appliesEffects: [{ fxType: 'bonus', fxTarget: 'bloqueio', fxValue: '1' }] };
  ok(mod.complementoDaAcao(bloqueio, { evitar: evitar('static.shieldspell.complete.01.blue'), existe: (k) => PAT.has(k) })?.chave === 'static.marker.towershield.complete.blue'
     && mod.complementoDaAcao(bloqueio, { evitar: evitar('static.shieldspell.complete.01.blue'), existe: seguro })?.chave === 'static.marker.roundshield.complete.orange',
     'a proteção a mais: o escudo de torre (Patreon) ou o escudo redondo (gratuito)');
  ok(mod.complementoDaAcao({ targetMode: 'target', movement: { enabled: true, kind: 'teleport' } }, { evitar: evitar('static.spell.mistystep.01.blue') })?.chave === 'static.spell.mistystep.02.blue',
     'a travessia a mais: a névoa da chegada');
  ok(mod.complementoDaAcao({ targetMode: 'target', label: '↳ X — arraste as fichas para esta ação', transforms: [] }, { evitar: evitar('static.magicsign.transmutation.02.yellow') })?.chave === 'static.generic.smoke.03.grey',
     'a transformação: a fumaça');
  const fogo = { targetMode: 'target', canRoll: true, damage: '2', damageType: 'fogo', appliesEffects: [] };
  ok(mod.complementoDaAcao(fogo, { evitar: evitar('static.generic.explosion.01.orange') })?.chave === 'static.fire.eruption.01.orange'
     && mod.complementoDaAcao(fogo, { evitar: evitar('static.fire.eruption.01.orange') })?.chave === 'static.generic.impact.01.orange',
     'o dano a mais: o toque do elemento (fogo), ou o impacto da cor dele');
  const cego = { targetMode: 'target', canRoll: true, appliesEffects: [{ fxType: 'condition', fxTarget: 'cego' }] };
  ok(mod.complementoDaAcao(cego, { evitar: evitar('static.spell.darkness.01.black') })?.chave === 'static.generic.outpulse.02.whiteblue',
     'a condição a mais: o pulso (o visual da condição fica no token enquanto ela durar)');
  ok(mod.complementoDaAcao({ targetMode: 'aura', removesEffects: [{ enabled: true }], appliesEffects: [] }, { evitar: evitar('x') })?.chave === 'static.spell.generichealing.02.greenorange'
     && mod.complementoDaAcao({ targetMode: 'self', appliesEffects: [] }, { evitar: evitar('x') })?.chave === 'static.energy.sparkles.01.blue',
     'tirar efeitos: a restauração; o resto, o brilho');
  ok(mod.complementoDaAcao(cura, { existe: () => false }) === null, 'sem nada no JB2A instalado: nada (fica a de antes)');

  // A cópia (a Múltipla, a Replicante, o míssil a mais) é reconhecida.
  const original = { label: 'Míssil', targetMode: 'target', damage: '1', damageType: 'energia', costMp: '2', actionCost: 'standard',
    chainActions: [{ ref: 'action|x|1|M', when: 'always', targets: 'same', enabled: true }], aaConfig: { a: 1 },
    appliesEffects: [{ fxType: 'condition', fxTarget: 'cego', fxSustain: 'simple' }] };
  const copia = { ...clone(original), label: '↳ Magia Replicante: Míssil — 2º efeito', costMp: '0', actionCost: 'none', chainActions: [], aaConfig: { b: 2 },
    appliesEffects: [{ fxType: 'condition', fxTarget: 'cego', fxSustain: 'none' }] };
  ok(mod.ehCopiaDa(copia, original) && !mod.ehCopiaDa({ ...copia, damage: '2' }, original),
     'a cópia: igual à original fora do rótulo, do custo, dos elos e da animação; outro dano já não é cópia');

  // Na magia: a disparada ganha a sua, a cópia fica com a da original, e a cadeia da cadeia também.
  const sem = (k) => (x) => mod.chaveSegura(x) && x !== k;
  const ref = (i) => [{ ref: `action|m1|${i}|Teste`, when: 'hit', targets: 'hitOnly', enabled: true }];
  const magia = { _id: 'm1', name: 'Teste', type: 'magia', system: { wordId: 'vitae', actions: [
    { label: 'Curar', targetMode: 'target', heal: '2', healResource: 'hp', appliesEffects: [], chainActions: [...ref(1), ...ref(3)] },
    { label: '↳ cura a mais', targetMode: 'target', heal: '1', healResource: 'hp', appliesEffects: [], chainActions: ref(2) },
    { label: '↳ regenera', targetMode: 'target', appliesEffects: [{ fxType: 'bonus', fxTarget: 'pv', fxValue: '0', tickHealAmount: '1' }] },
    { label: '↳ cópia', targetMode: 'target', heal: '2', healResource: 'hp', appliesEffects: [] },
  ] }, flags: {} };
  mod.animarMagia(magia, { existe: sem('static.spell.curewounds.01.blue') });
  const k = magia.system.actions.map((x) => chave(x.aaConfig));
  ok(k[0] === 'static.spell.generichealing.01.green' && k[1] === 'static.particles.inwardstars.01.greenyellow'
     && k[2] === 'static.particles.swirl.01.greenyellow' && k[3] === k[0],
     `a cura (sem o Cure Wounds no JB2A: o brilho verde), a cura a mais (as estrelas), a regeneração que ela dispara — que seria as estrelas também — com a sua (o redemoinho), e a cópia com a da original (${k.join(' | ')})`);

  // As padrões já gravadas (a migração da 0.55.0).
  const velho = clone(criar);
  velho.system.actions[1].aaConfig = { ...clone(c0.aaConfig), 'ligeia-livro-do-jogador': { semAnimacao: true } };
  ok(mod.distinguirCadeiasGravadas(velho) === 1 && chave(velho.system.actions[1].aaConfig) === 'static.energy.sparkles.01.blue'
     && mod.semAnimacao(velho.system.actions[1].aaConfig) && mod.distinguirCadeiasGravadas(velho) === 0,
     'a ficha de antes: o objeto que surge troca o círculo repetido pelo brilho — a caixa "Sem animação" fica marcada — e, de novo, nada muda');
  const puxadaB = clone(criar);
  const cfgPuxada = { primary: { video: { dbSection: 'static', menuType: 'generic', animation: 'smoke', variant: '01', color: 'grey' } } };
  puxadaB.system.actions[1].aaConfig = { ...cfgPuxada, 'ligeia-livro-do-jogador': { padrao: { config: clone(c0.aaConfig), nome: 'Criar (automática)' } } };
  ok(mod.distinguirCadeiasGravadas(puxadaB) === 1 && chave(puxadaB.system.actions[1].aaConfig) === 'static.generic.smoke.01.grey'
     && mod.padraoGuardado(puxadaB.system.actions[1].aaConfig)?.config?.metaData?.chave === 'static.energy.sparkles.01.blue',
     'a animação que você puxou fica; a padrão guardada debaixo dela é que muda (volta certa quando a puxada sair)');
  ok(mod.distinguirCadeiasGravadas(clone(doPack('magias', 'Curar'))) === 0, 'sem cadeia: nada');

  const mig = await import('../esmodules/migracoes.mjs');
  const velho2 = clone(criar);
  velho2.system.actions[1].aaConfig = clone(c0.aaConfig);
  const up = mig.acertarCadeias(velho2, { existe: mod.chaveSegura });
  ok(chave(up?.['system.actions']?.[1]?.aaConfig) === 'static.energy.sparkles.01.blue' && up['flags.ligeia-livro-do-jogador.cadeias'] === '0.55.0'
     && mig.acertarCadeias({ ...velho2, flags: { 'ligeia-livro-do-jogador': { cadeias: '0.55.0' } } }) === null
     && mig.acertarCadeias(clone(criar), { existe: mod.chaveSegura }) === null,
     'a migração das fichas: a ação repetida ganha a sua e a marca da 0.55.0; com a marca, ou já certa, nada');
  ok(JSON.stringify(mig.limparAnimacaoNoItem({ flags: { autoanimations: clone(c0.aaConfig) } })) === '{"flags.-=autoanimations":null}'
     && mig.limparAnimacaoNoItem({ flags: { autoanimations: cfgPuxada } }) === null && mig.limparAnimacaoNoItem({ flags: {} }) === null,
     'a animação automática que o Automated Animations gravou no item sai; a que você configurou no menu dele fica');
  // Na passada do mundo (o Mestre, ao abrir).
  const aplicar = (raw, u) => {
    for (const [k2, v] of Object.entries(u)) {
      const ps = k2.split('.');
      let o = raw;
      for (const q of ps.slice(0, -1)) o = o[q] ??= {};
      const ult = ps.at(-1);
      if (ult.startsWith('-=')) delete o[ult.slice(2)]; else o[ult] = v;
    }
  };
  const docDe = (raw, ator) => ({ raw, parent: ator, get id() { return raw._id; }, get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; }, toObject() { return clone(raw); },
    async update(u) { aplicar(raw, u); } });
  const ficha = { name: 'Lume', items: [] };
  const criarDaFicha = docDe({ ...clone(velho2), _stats: { compendiumSource: `Compendium.ligeia-livro-do-jogador.magias.Item.${criar._id}` }, flags: {} }, ficha);
  const curarDaFicha = docDe({ ...clone(doPack('magias', 'Curar')), _id: 'curar00000000001', flags: { autoanimations: clone(c0.aaConfig) },
    _stats: { compendiumSource: 'Compendium.ligeia-livro-do-jogador.magias.Item.x' } }, ficha);
  ficha.items.push(criarDaFicha, curarDaFicha);
  const pacote = { metadata: { packageName: 'ligeia-livro-do-jogador' }, documentName: 'Item', collection: 'ligeia-livro-do-jogador.magias',
    getIndex: async () => [], async getDocument() { return null; } };
  const avisos = [];
  globalThis.ui = { notifications: { info: (m) => avisos.push(m), warn() {} } };
  const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [ficha], packs: [pacote] };
  const n = await mig.migrarMundo(mundo);
  ok(n >= 2 && chave(criarDaFicha.raw.system.actions[1].aaConfig) !== 'static.magicsign.conjuration.02.yellow'
     && criarDaFicha.raw.flags['ligeia-livro-do-jogador']?.cadeias === '0.55.0' && !('autoanimations' in curarDaFicha.raw.flags)
     && avisos.some((m) => /1 item\(ns\) das fichas passaram a tocar, em cada ação da cadeia/.test(m))
     && avisos.some((m) => /1 item\(ns\) tinham no menu do Automated Animations/.test(m)),
     'ao abrir o mundo: o Criar da ficha ganha a animação do objeto e o Curar perde a animação que o Automated Animations gravou nele — com os avisos');
  avisos.length = 0;
  ok(await mig.migrarMundo(mundo) === 0 && !avisos.length, '…e na vez seguinte não muda nada');
}

console.log('12) Cada ação da cadeia no seu alvo (pedido de 29/12): o Sentido Divino da Proteção');
{
  const mig = await import('../esmodules/migracoes.mjs');
  const elos = (a) => (a?.chainActions ?? []).map((e) => { const [, id, i] = e.ref.split('|'); return { id, i: Number(i), when: e.when, targets: e.targets }; });
  for (const nome of ['Primeiro Aspecto [Proteção]', 'Segundo Aspecto [Proteção]', 'Terceiro Aspecto [Proteção]']) {
    const h = doPack('habilidades', nome);
    const acs = h.system.actions;
    const ultimo = acs.length - 1;
    const s0 = acs[0];
    ok(s0.label === `${mig.SENTIDO_PROTECAO} (${mig.SENTIDO_PROTECAO_COMO})` && s0.targetMode === 'self'
       && elos(s0).length === 1 && elos(s0)[0].i === ultimo && elos(s0)[0].id === h._id && elos(s0)[0].targets === 'pick' && elos(s0)[0].when === 'always'
       && s0.chainActions[0].ref.endsWith(`|${nome}`)
       && acs[ultimo].label === mig.SENTIDO_PROTECAO_ALIADO && acs[ultimo].targetMode === 'target' && !acs[ultimo].includeSelf
       && acs[ultimo].appliesEffects[0]?.fxType === 'rd' && acs[ultimo].appliesEffects[0]?.fxValue === s0.appliesEffects[0]?.fxValue,
       `${nome}: o +1 em você ao usar e, em cadeia, no aliado que você clicar (o nome do item na referência, para a ficha achar)`);
  }
  // A migração das fichas: o Sentido de antes vira o do compêndio.
  const novo = doPack('habilidades', 'Primeiro Aspecto [Proteção]');
  const velho = clone(novo);
  velho._id = 'FICHA00000000002';
  velho.system.actions.pop();
  Object.assign(velho.system.actions[0], { label: mig.SENTIDO_PROTECAO, targetMode: 'target', includeSelf: true, chainActions: [] });
  const up = mig.acertarSentidoDaProtecao(velho);
  const acs = up?.['system.actions'] ?? [];
  ok(acs.length === novo.system.actions.length && acs.every((a, i) => a.label === novo.system.actions[i].label && a.targetMode === novo.system.actions[i].targetMode
       && chave(a.aaConfig) === chave(novo.system.actions[i].aaConfig))
     && elos(acs[0])[0]?.id === 'FICHA00000000002' && elos(acs[0])[0]?.i === acs.length - 1 && up['flags.ligeia-livro-do-jogador.alvosDaCadeia'] === '0.56.0',
     'migração: o Sentido Divino (Proteção) das fichas fica como o do compêndio — você ao usar, o aliado num clique (no id da ficha), o escudo no aliado');
  ok(mig.acertarSentidoDaProtecao({ ...velho, system: { ...velho.system, actions: acs } }) === null && mig.acertarSentidoDaProtecao(clone(novo)) === null
     && mig.acertarSentidoDaProtecao({ ...velho, flags: { 'ligeia-livro-do-jogador': { alvosDaCadeia: '0.56.0' } } }) === null,
     '…uma vez só; a do compêndio novo não muda');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
