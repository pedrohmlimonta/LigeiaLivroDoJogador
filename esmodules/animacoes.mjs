/**
 * LIGEIA — ANIMAÇÕES AUTOMÁTICAS (Livro do Jogador)
 * ===========================================================================
 * Escolhe, para cada ação de uma magia, arma, habilidade ou traço, uma
 * animação do Automated Animations (efeitos do JB2A) que combine com o que a
 * ação faz — o golpe da arma, o elemento do dano, a forma (projétil, toque,
 * área, emanação, em você) e o que ela causa (cura, proteção, condição) — e,
 * para cada condição que ela aplica, um visual que fica no token enquanto a
 * condição durar.
 *
 * ONDE FICA: exatamente onde o sistema guarda uma animação PUXADA do item —
 *   ação ............ action.aaConfig (+ aaName, aaEnabled)
 *   efeito aplicado . appliesEffects[].fxAaConfig (+ fxAaName, fxAaPersist)
 * É a animação PADRÃO do lugar (pedido de 22/12): puxar a do item por cima
 * a guarda debaixo da puxada, e tirar a puxada a devolve; ●/○ e a caixa "Sem
 * animação" a calam (animacoes-puxadas.mjs).
 *
 * O item NÃO recebe flags.autoanimations, de propósito: o sistema toca a
 * animação do item como reserva quando a ação não tem a sua, e ela voltaria
 * a aparecer depois que você removesse a da ação.
 *
 * Cada animação automática leva metaData.origem = este módulo. É assim que a
 * Criação de Magias sabe que pode trocá-la ao montar uma magia nova; uma
 * animação que você puxou ou configurou à mão nunca é substituída.
 *
 * As chaves seguem a base de dados do Automated Animations
 * ("seção.tipo.animação.variante.cor"). Em cada lista vale a primeira que
 * existir no JB2A instalado; a última de cada lista existe tanto no JB2A
 * gratuito quanto no Patreon (os testes conferem contra o catálogo em
 * scripts/aa-chaves.json).
 *
 * Este arquivo não usa nada do Foundry: o gerador do compêndio (Node) usa as
 * mesmas regras para animar as magias do livro.
 */

import { somDaAnimacao, somAA, marcaDoSom } from "./sons.mjs";
import { desvincularEfeitos } from "./vinculos.mjs";
import { lerRef } from "./referencias.mjs";

/** Os efeitos que a ação aplica, com os vinculados no degrau 0 (vinculos.mjs) à parte: a animação decide igual, vinculado ou não. */
const efeitosDaAcao = (a) => desvincularEfeitos(a?.appliesEffects ?? []);

export const MODULE_ID = "ligeia-livro-do-jogador";
/** Versão do formato de animação do Automated Animations (v8). */
export const AA_SCHEMA_VERSION = 5;

/* ------------------------------------------------------------------ */
/*  Elementos: animação por forma de entrega                           */
/*   projetil  ação à distância que causa dano                         */
/*   toque     no alvo (toque, ou à distância sem dano)                 */
/*   area      em cada criatura atingida pela área                     */
/*   aura      no conjurador (emanação)                                */
/*   continuo  no token enquanto durar o dano contínuo                 */
/* ------------------------------------------------------------------ */
export const ELEMENTOS = {
  fogo: {
    nome: "Fogo", continuoNome: "Chamas",
    projetil: ["range.spell.firebolt.01.orange", "range.spell.scorchingray.01.orange"],
    toque: ["static.fire.eruption.01.orange", "static.generic.impact.01.orange"],
    area: ["static.spell.fireball.explode.orange", "static.generic.explosion.01.orange"],
    aura: ["static.fire.groundcrack.01.orange", "static.generic.explosion.01.orange"],
    continuo: ["static.shieldfx.fire.01.orange"],
  },
  frio: {
    nome: "Frio", continuoNome: "Gelo",
    projetil: ["range.spell.rayoffrost.01.blue", "range.generic.iceshard.01.blue"],
    toque: ["static.impact.frost.01.white", "static.ice.snowflake.01.whiteblue"],
    area: ["static.impact.frost.01.blue", "static.spell.fireball.explode.blue", "static.ice.icespikes.01.white"],
    aura: ["static.spell.sleetstorm.01.blue", "static.ice.snowflake.01.whiteblue"],
    continuo: ["static.conditions.snowflakes.02.blue"],
  },
  raio: {
    nome: "Raio", continuoNome: "Eletricidade",
    projetil: ["range.spell.chainlightning.primary.blue", "range.spell.witchbolt.01.blue"],
    toque: ["static.lightning.staticelectricity.01.blue"],
    area: ["static.spell.calllightning.01.blue", "static.lightning.ball.01.blue"],
    aura: ["static.lightning.ball.01.blue"],
    continuo: ["static.lightning.staticelectricity.02.blue"],
  },
  acido: {
    nome: "Ácido", continuoNome: "Corrosão",
    projetil: ["range.spell.firebolt.01.green", "range.spell.eldritchblast.01.lightgreen", "range.spell.disintegrate.01.green"],
    toque: ["static.liquid.splash.01.green", "static.generic.impact.01.green", "static.energy.strands.01.green"],
    area: ["static.liquid.splash.01.green", "static.spell.fireball.explode.darkgreen", "static.energy.strands.01.green"],
    aura: ["static.liquid.splash.01.brightgreen", "static.energy.strands.01.green"],
    continuo: ["static.conditions.drop.02.green", "static.energy.strands.02.green"],
  },
  veneno: {
    nome: "Veneno", continuoNome: "Veneno",
    projetil: ["range.generic.poison.01.greenyellow", "range.spell.firebolt.01.palegreen", "range.spell.disintegrate.01.green"],
    toque: ["static.impact.poison.01.green", "static.conditions.poison.03.darkgreen"],
    area: ["static.spell.fogcloud.02.green", "static.impact.poison.01.green", "static.conditions.poison.03.darkgreen"],
    aura: ["static.spell.fogcloud.02.green", "static.conditions.poison.03.darkgreen"],
    continuo: ["static.conditions.poison.02.darkgreen"],
  },
  energia: {
    nome: "Energia", continuoNome: "Energia",
    projetil: ["range.spell.eldritchblast.01.purple", "range.spell.magicmissile.01.purple"],
    toque: ["static.generic.impact.01.blue"],
    area: ["static.generic.explosion.01.blue"],
    aura: ["static.generic.outpulse.01.whiteblue"],
    continuo: ["static.energy.sparkles.01.blue"],
  },
  necrotico: {
    nome: "Necrótico", continuoNome: "Necrose",
    projetil: ["range.spell.eldritchblast.01.darkgreen", "range.spell.firebolt.01.darkgreen", "range.spell.disintegrate.01.green"],
    toque: ["static.spell.sneakattack.01.darkgreen"],
    area: ["static.spell.tollthedead.complete.green"],
    aura: ["static.spell.armsofhadar.01.darkgreen", "static.spell.armsofhadar.01.darkpurple"],
    continuo: ["static.conditions.skull.02.darkgreen", "static.conditions.skull.02.purple"],
  },
  radiante: {
    nome: "Radiante", continuoNome: "Luz radiante",
    projetil: ["range.spell.guidingbolt.01.yellow", "range.spell.guidingbolt.01.yellowblue"],
    toque: ["static.spell.divinesmite.target.yellowblue"],
    area: ["static.spell.sacredflame.target.yellow"],
    aura: ["static.spell.spiritguardians.01.yellowblue", "static.spell.divinesmite.source.yellowblue"],
    continuo: ["static.conditions.light.pulse.yellow", "static.conditions.light.pulse.blue"],
  },
  sonico: {
    nome: "Sônico", continuoNome: "Ressonância",
    projetil: ["static.spell.shatter.01.blue"],
    toque: ["static.spell.shatter.01.blue"],
    area: ["static.spell.thunderwave.mid.blue"],
    aura: ["static.spell.thunderwave.center.blue"],
    continuo: ["static.music.notes.01.blue"],
  },
  psiquico: {
    nome: "Psíquico", continuoNome: "Tormento",
    projetil: ["range.spell.eldritchblast.01.pink", "range.generic.energystrand.01.purple"],
    toque: ["static.generic.impact.01.pink", "static.conditions.horror.01.purple"],
    area: ["static.spell.shatter.01.purple", "static.conditions.horror.01.purple"],
    aura: ["static.generic.outpulse.01.purplepink", "static.conditions.horror.01.purple"],
    continuo: ["static.conditions.horror.02.purple"],
  },
  concussao: {
    nome: "Concussão", continuoNome: "Sangramento",
    projetil: ["range.spell.eldritchblast.01.lightblue", "range.generic.energybeam.01.blue"],
    toque: ["static.generic.impact.01.yellow"],
    area: ["static.spell.shatter.01.blue"],
    aura: ["static.generic.outpulse.01.whiteblue"],
    continuo: ["static.conditions.drop.02.red"],
  },
  corte: {
    nome: "Corte", continuoNome: "Sangramento",
    projetil: ["range.weapon.dagger.01.white"],
    toque: ["static.creature.claw.01.red"],
    area: ["static.spell.cloudofdaggers.01.blue"],
    aura: ["static.spell.cloudofdaggers.01.blue"],
    continuo: ["static.conditions.drop.02.red"],
  },
  perfuracao: {
    nome: "Perfuração", continuoNome: "Sangramento",
    projetil: ["range.weapon.arrow.physical.blue", "range.weapon.dagger.01.white"],
    toque: ["static.creature.bite.01.red"],
    area: ["static.spell.cloudofdaggers.01.blue"],
    aura: ["static.spell.cloudofdaggers.01.blue"],
    continuo: ["static.conditions.drop.02.red"],
  },
};

/** Palavras cujo efeito é, antes de tudo, um elemento. */
export const PALAVRA_ELEMENTO = {
  acida: "acido", energio: "energia", fulgur: "raio", glacios: "frio",
  ignis: "fogo", menso: "concussao", mortis: "necrotico", noxia: "veneno",
  sankta: "radiante", sonigu: "sonico", traumato: "psiquico",
};

/* ------------------------------------------------------------------ */
/*  Temas das palavras: para o que não é (só) dano                     */
/*   alvo   no alvo (toque ou à distância)                             */
/*   area   em cada criatura atingida                                  */
/*   aura   no conjurador (emanação)                                   */
/*   emSi   no conjurador                                              */
/*   projetil  quando a ação da palavra causa dano à distância         */
/*   natural   tipos de dano "da própria palavra": nelas o tema         */
/*             descreve melhor a magia do que o elemento               */
/* ------------------------------------------------------------------ */
export const TEMAS = {
  augurado: {
    nome: "Adivinhação",
    alvo: ["static.magicsign.divination.02.blue"],
    aura: ["static.spell.detectmagic.01.blue"],
  },
  carmo: {
    nome: "Encantamento",
    alvo: ["static.magicsign.enchantment.02.pink"],
    aura: ["static.generic.outpulse.01.purplepink", "static.magicsign.enchantment.02.pink"],
  },
  devena: {
    nome: "Natureza", natural: ["concussao"],
    alvo: ["static.spell.entangle.01.brown"],
    area: ["static.spell.entangle.01.green"],
    aura: ["static.plants.ring.complete.greenyellow"],
    emSi: ["static.plants.ring.complete.greenyellow"],
  },
  exitium: {
    nome: "Destruição", natural: ["energia"],
    projetil: ["range.spell.magicmissile.01.purple"],
    alvo: ["static.generic.explosion.01.orange"],
    area: ["static.generic.explosion.01.orange"],
    aura: ["static.generic.explosion.01.orange"],
  },
  forjuri: {
    nome: "Proteção",
    alvo: ["static.shieldspell.complete.01.blue"],
    aura: ["static.spell.antilifeshell.01.blue"],
  },
  iluzio: {
    nome: "Ilusão", natural: ["psiquico"],
    alvo: ["static.magicsign.illusion.02.purple"],
  },
  inanis: {
    nome: "Anulação", natural: ["energia"],
    alvo: ["static.magicsign.abjuration.02.blue"],
    aura: ["static.spell.antilifeshell.01.blue"],
  },
  kreo: {
    nome: "Criação",
    alvo: ["static.magicsign.conjuration.02.yellow"],
  },
  krucigon: {
    nome: "Travessia",
    alvo: ["static.spell.mistystep.01.blue"],
  },
  lumo: {
    nome: "Luz",
    alvo: ["static.spell.moonbeam.complete.rainbow", "static.fire.fireworks.01.orangeyellow"],
    aura: ["static.generic.outpulse.01.yellowwhite", "static.generic.outpulse.01.whiteblue"],
    emSi: ["static.conditions.light.pulse.yellow", "static.conditions.light.pulse.blue"],
  },
  majesto: {
    nome: "Grandeza",
    alvo: ["static.magicsign.transmutation.02.yellow"],
  },
  menso: {
    nome: "Cinese",
    alvo: ["static.generic.whirl.loop.purple", "static.generic.whirl.loop.blue"],
  },
  pluribus: {
    nome: "Multiplicação",
    alvo: ["static.magicsign.conjuration.02.yellow"],
  },
  saeculorum: {
    nome: "Tempo",
    alvo: ["static.generic.vortex.loop.blue"],
  },
  sangon: {
    nome: "Transmutação",
    alvo: ["static.magicsign.transmutation.02.yellow"],
  },
  sorcdiron: {
    nome: "Aprimoramento",
    alvo: ["static.energy.shimmer.01.blue"],
  },
  tenebrae: {
    nome: "Trevas",
    alvo: ["static.spell.darkness.01.black"],
  },
  vitae: {
    nome: "Vida",
    alvo: ["static.spell.curewounds.01.blue"],
  },
};

/** Quando nem o elemento nem a palavra dizem nada. */
export const GENERICO = {
  nome: "Magia",
  projetil: ["range.spell.magicmissile.01.purple"],
  alvo: ["static.energy.shimmer.01.blue"],
  area: ["static.generic.explosion.01.blue"],
  aura: ["static.generic.outpulse.01.whiteblue"],
};

/** Benefícios: o que a ação dá a quem recebe. */
export const BENEFICIOS = {
  cura: { nome: "Cura", chaves: ["static.spell.curewounds.01.blue", "static.spell.generichealing.01.green"] },
  sobrevida: { nome: "Sobrevida", chaves: ["static.marker.bubble.01.blue"] },
  pm: { nome: "Pontos de Magia", chaves: ["static.energy.sparkles.01.blue"] },
  protecao: { nome: "Proteção", chaves: ["static.shieldspell.complete.01.blue"] },
  bencao: { nome: "Bênção", chaves: ["static.spell.bless.intro.yellow"] },
  dado: { nome: "Aprimoramento", chaves: ["static.energy.shimmer.01.blue"] },
  energia: { nome: "Energia", chaves: ["static.energy.sparkles.01.blue"] },
  tamanho: { nome: "Tamanho", chaves: ["static.magicsign.transmutation.02.yellow"] },
  regeneracao: { nome: "Regeneração", chaves: ["static.particles.inwardstars.01.greenyellow"] },
  restauracao: { nome: "Restauração", chaves: ["static.spell.generichealing.01.yellow"] },
};

/** Condições com visual enquanto durarem (no token de quem as sofre). */
export const CONDICOES = {
  abalado: { nome: "Medo", chaves: ["static.conditions.fear.01.darkpurple"] },
  agarrado: { nome: "Agarrado", chaves: ["static.chains.standard.loop.red"] },
  atordoado: { nome: "Atordoado", chaves: ["static.conditions.stun.02.purple"] },
  cego: { nome: "Cegueira", chaves: ["static.generic.smoke.01.grey"] },
  dominado: { nome: "Dominado", chaves: ["static.conditions.heart.01.pink"] },
  enfeiticado: { nome: "Enfeitiçado", chaves: ["static.conditions.heart.02.pink"] },
  enfraquecido: { nome: "Enfraquecido", chaves: ["static.conditions.skull.02.purple"] },
  imobilizado: { nome: "Imobilizado", chaves: ["static.chains.standard.loop.red"] },
  inconsciente: { nome: "Inconsciente", chaves: ["static.spell.sleep.symbol.pink"] },
  indefeso: { nome: "Indefeso", chaves: ["static.conditions.crackedshield.02.purple"] },
  lento: { nome: "Lento", chaves: ["static.conditions.snowflakes.02.blue"] },
  paralisado: { nome: "Paralisado", chaves: ["static.chains.standard.loop.red"] },
  pasmo: { nome: "Pasmo", chaves: ["static.conditions.dizzystars.01.blueorange"] },
  telecinese: { nome: "Telecinese", chaves: ["static.marker.energystrand.02.purpleblue"] },
};
/** Dano contínuo sem tipo conhecido. */
const CONTINUO_GENERICO = { nome: "Dano contínuo", chaves: ["static.conditions.drop.02.red"] };
/** Visual da teleportação (no ponto de partida). */
const TELEPORTE = { nome: "Teleporte", chaves: ["static.spell.mistystep.01.blue"] };
/** Ação que invoca criaturas (sistema build 30): o círculo de conjuração em quem invoca. */
const INVOCACAO = { nome: "Invocação", chaves: ["static.magicsign.conjuration.02.yellow"] };

/** Condições que contam como ataque (a animação vai só em quem é atingido). */
const NEGATIVAS = new Set([...Object.keys(CONDICOES), "caido", "exausto", "surdo", "surpreso", "dano_continuo"]);

/**
 * O som de uma magia do livro quando o da animação não diz o que ela faz
 * (sons.mjs): a Telepatia é uma mensagem, não um redemoinho; o Silêncio cala,
 * não troveja; o Reparar junta as partes (o Mending do PSFX); o Causar Medo
 * agoura, o Controlar Criatura sussurra. Vale também para a magia criada na
 * forja a partir dela (a base da receita) — menos quando a forma a lança
 * como projétil: aí soa o voo, no compasso da distância. Uma entrada por
 * rótulo vale sempre (ela diz o que aquela ação faz). As ações que uma
 * metamagia ou outra palavra acrescenta soam as delas.
 */
const SOM_POR_MAGIA = {
  "telepatia": "sussurros",
  "imitar sons": "sussurros",
  "controlar criatura": "sussurros",
  "causar medo": "agouro",
  "visao aterradora": "agouro",
  "esvaziar a mente": "sussurrosDissonantes",
  "tempestade mental": "sussurrosDissonantes",
  "visao futura": "runaAdivinhacao",
  "silencio": "nevoaSome",
  "invisibilidade": "nevoaSome",
  "imagem ilusoria": "luzesDancantes",
  "reparar": "reparo",
  "moldar objeto": "reparo",
  "controlar a terra": "conjurarTerra",
  "controlar a agua": "conjurarAgua",
  "controlar o ar": "rajadaDeVento",
  "invocar os mortos": "dobreDosMortos",
  "invocar plantas": "vinhas",
  "criar": [{ rotulo: /arremess/i, som: "zunidoPesado" }],
};

/** O som próprio da magia (pela base) para uma ação dela: { som, sempre } ou null. */
function somDaMagia(base, a) {
  if (a?._palavra) return null;
  const r = SOM_POR_MAGIA[semAcento(base)];
  if (!r) return null;
  if (typeof r === "string") return { som: r, sempre: false };
  const x = r.find((y) => !y.rotulo || y.rotulo.test(a?.label ?? ""));
  return x ? { som: x.som, sempre: true } : null;
}

/**
 * O VISUAL de uma magia do livro que a palavra não descreve: a Controlar a
 * Água é água (não as plantas de devena), a Controlar o Ar é vento — as formas
 * no mapa, quem está nelas, caminhar na água e voar. Vale para as ações da
 * própria magia (e da magia criada a partir dela) enquanto o elemento for o da
 * palavra; o que uma metamagia acrescenta, ou um elemento de outra palavra,
 * segue a regra geral.
 */
const AGUA = { nome: "Água", chaves: ["static.generic.water.01.blue", "static.liquid.splash.01.blue"] };
const VENTO = { nome: "Vento", chaves: ["static.spell.whirlwind.01.bluegrey", "static.generic.whirl.loop.blue"] };
const VISUAL_POR_MAGIA = {
  "controlar a agua": AGUA,
  "controlar o ar": VENTO,
  // As propriedades de devena (Encantamento) que conjuram essas magias ou
  // moldam o elemento: a mesma água, o mesmo vento; a Pedra, a terra.
  "senhor dos ventos": VENTO,
  "senhor dos mares": AGUA,
  "oceanos": AGUA,
  "pedra": { nome: "Terra", chaves: ["static.shieldfx.earth.01.orange", "static.spell.entangle.01.brown"] },
};

/* ------------------------------------------------------------------ */
/*  Visual de ÁREA (pedido de 20/12): a área inteira, não só os alvos  */
/* ------------------------------------------------------------------ */

/**
 * O que o módulo desenha NA ÁREA de uma magia de área (visuais-de-area.mjs),
 * no lugar da animação em cada alvo — e mesmo quando a área não pega
 * ninguém: a bola de fogo voa até o centro da área e explode lá, do tamanho
 * dela; o gelo nasce do chão e cobre a área. Por forma:
 *   projetil  do conjurador até o centro da área posta longe
 *   impacto   no centro, do tamanho da área (círculo)
 *   aura      no conjurador, do tamanho da emanação
 *   chao      no chão, sob os tokens, do tamanho da área
 *   cone      o cone inteiro (só animações de cone)
 *   linha     da origem até a ponta (só animações que se esticam)
 * Em cada lista vale a primeira chave que existir no JB2A da mesa. Sem área
 * achada na hora, toca a animação de sempre (em cada alvo).
 */
const AREA_POR_ELEMENTO = {
  fogo: {
    projetil: ["range.spell.fireballbeam.01.orange", "range.spell.firebolt.01.orange"],
    impacto: ["static.spell.fireball.explode.orange", "static.generic.explosion.01.orange"],
    aura: ["static.fire.groundcrack.01.orange", "static.spell.fireball.explode.orange"],
    cone: ["templatefx.cone.burninghands.01.orange", "templatefx.cone.breathweapon.fire01.orange"],
    linha: ["templatefx.ray.breathweapon.fire.orange", "range.spell.scorchingray.01.orange"],
  },
  frio: {
    projetil: ["range.spell.rayoffrost.01.blue", "range.generic.iceshard.01.blue"],
    // O gelo nasce no ponto e se espalha pelo chão: as pontas de gelo em
    // explosão radial, do tamanho da área, sobre o chão congelado — o chão
    // rachado de gelo do JB2A Patreon; no gratuito, o círculo de neve.
    impacto: ["static.ice.icespikes.01.white", "static.ice.snowflake.01.whiteblue"],
    chao: ["static.impact.groundcrack.frost.blue", "templatefx.circle.snowflakes.01.blue", "templatefx.circle.snowflakes.01.darkblue"],
    aura: ["static.ice.icespikes.01.white", "static.spell.sleetstorm.01.blue"],
    cone: ["templatefx.cone.coneofcold.01.blue", "templatefx.cone.breathweapon.cold.blue"],
    linha: ["range.spell.rayoffrost.01.blue"],
  },
  raio: {
    projetil: ["range.spell.chainlightning.primary.blue", "range.spell.witchbolt.01.blue"],
    impacto: ["static.spell.calllightning.01.blue", "static.lightning.ball.01.blue"],
    aura: ["static.lightning.ball.01.blue"],
    linha: ["templatefx.ray.lightningbolt.01.blue", "templatefx.ray.breathweapon.lightning.blue"],
  },
  acido: {
    projetil: ELEMENTOS.acido.projetil,
    impacto: ELEMENTOS.acido.area,
    aura: ELEMENTOS.acido.aura,
    linha: ["templatefx.ray.breathweapon.acid.green"],
  },
  veneno: {
    projetil: ELEMENTOS.veneno.projetil,
    impacto: ["templatefx.circle.poison.01.darkgreen", ...ELEMENTOS.veneno.area],
    aura: ["templatefx.circle.poison.01.darkgreen", ...ELEMENTOS.veneno.aura],
    cone: ["templatefx.cone.breathweapon.poison.green"],
  },
  energia: {
    projetil: ELEMENTOS.energia.projetil,
    impacto: ["templatefx.circle.explosion.01.blue", "static.generic.explosion.01.blue"],
    aura: ["static.generic.outpulse.01.whiteblue"],
  },
  necrotico: {
    projetil: ELEMENTOS.necrotico.projetil,
    impacto: ["static.spell.tollthedead.shockwave.green", ...ELEMENTOS.necrotico.area],
    aura: ELEMENTOS.necrotico.aura,
  },
  radiante: {
    projetil: ELEMENTOS.radiante.projetil,
    impacto: ELEMENTOS.radiante.area,
    aura: ELEMENTOS.radiante.aura,
  },
  sonico: {
    impacto: ["templatefx.circle.shatter.01.blue", "static.spell.shatter.01.blue"],
    aura: ["static.spell.thunderwave.center.blue", "static.spell.shatter.01.blue"],
  },
  psiquico: {
    projetil: ELEMENTOS.psiquico.projetil,
    impacto: ELEMENTOS.psiquico.area,
    aura: ELEMENTOS.psiquico.aura,
  },
  concussao: {
    projetil: ELEMENTOS.concussao.projetil,
    impacto: ["static.spell.shatter.01.blue"],
    // A força que se expande até a borda (o Empurrão Cinético).
    aura: ["static.generic.outpulse.02.whiteblue", "static.generic.outpulse.01.whiteblue"],
    cone: ["templatefx.ray.gustofwind.fast.white"],
    linha: ["templatefx.ray.gustofwind.fast.white"],
  },
  corte: { impacto: ELEMENTOS.corte.area, aura: ELEMENTOS.corte.aura },
  perfuracao: { impacto: ELEMENTOS.perfuracao.area, aura: ELEMENTOS.perfuracao.aura },
};

/** Ajustes por magia do livro (nome sem acento): o que a regra geral não descreve bem. */
const AREA_POR_MAGIA = {
  // "Seus olhos miram em uma direção, baixando a temperatura do lugar alvo,
  // congelando o chão até que o gelo cresça": nada voa até lá.
  "area congelada": { projetil: [] },
  // A Rajada Cromática é a LINHA do livro (28/12): o raio multicolor corre a linha (o arco-íris no
  // JB2A do Patreon; no gratuito, o raio laranja), e os fogos de artifício estouram em cada atingido.
  "rajada cromatica": { linha: ["range.spell.scorchingray.01.rainbow01", "range.spell.eldritchblast.01.rainbow", "range.spell.scorchingray.01.orange"] },
};

/** O que o visual de área de uma forma aceita (uma explosão não se estica numa linha). */
const SERVE_NA_FORMA = {
  cone: (k) => /^templatefx\.(cone|ray)\./.test(k),
  linha: (k) => /^(range|templatefx\.ray)\./.test(k),
};

/**
 * O visual de ÁREA de uma ação de magia (o que vai em metaData.area), ou
 * null: só nas ações ofensivas de área (círculo posto longe, emanação, cone,
 * linha); os benefícios seguem em cada alvo.
 */
export function visualDeArea(a, { palavra = "", base = "", existe = chaveSegura } = {}) {
  const tm = a?.targetMode;
  const forma = tm === "area" ? "circulo" : tm === "aura" ? "aura" : tm === "cone" ? "cone"
    : (tm === "line" || tm === "lineCustom") ? "linha" : null;
  if (!forma || (a.movement?.enabled && a.movement.kind === "teleport")) return null;
  const nat = naturezaDe(a, formaDe(a));
  if (nat.tipo !== "ofensiva") return null;
  const elemDaAcao = elementoDe(a);
  const proprio = !a?._palavra && VISUAL_POR_MAGIA[semAcento(base)];
  const tema = TEMAS[palavra];
  let V = null;
  if (proprio && (!elemDaAcao || elemDaAcao === PALAVRA_ELEMENTO[palavra] || tema?.natural?.includes(elemDaAcao))) {
    V = { impacto: proprio.chaves, aura: proprio.chaves };
  } else {
    let elem = elemDaAcao;
    if (elem && tema?.natural?.includes(elem)) elem = null;
    if (!elem && !tema) elem = PALAVRA_ELEMENTO[palavra] ?? null;
    V = (elem && AREA_POR_ELEMENTO[elem])
      || (tema && { projetil: tema.projetil, impacto: tema.area ?? tema.alvo, aura: tema.aura ?? tema.emSi ?? tema.alvo })
      || { projetil: GENERICO.projetil, impacto: GENERICO.area, aura: GENERICO.aura };
  }
  const ajuste = AREA_POR_MAGIA[semAcento(base)] ?? {};
  const de = (campo) => (campo in ajuste ? ajuste[campo] : V[campo]) ?? [];
  const pick = (lista, serve = () => true) => lista.find((k) => serve(k) && existe(k)) ?? null;
  const out = { forma };
  if (forma === "circulo") {
    out.projetil = pick(de("projetil"), (k) => k.startsWith("range."));
    out.impacto = pick(de("impacto"));
    out.chao = pick(de("chao"));
  } else if (forma === "aura") {
    out.impacto = pick(de("aura").length ? de("aura") : de("impacto"));
    out.chao = pick(de("chao"));
  } else if (forma === "cone") {
    out.cone = pick(de("cone"), SERVE_NA_FORMA.cone);
  } else {
    out.linha = pick([...de("linha"), ...de("projetil")], SERVE_NA_FORMA.linha);
  }
  for (const k of Object.keys(out)) if (out[k] === null) delete out[k];
  if (!(out.impacto || out.chao || out.cone || out.linha)) return null;
  // A magia contínua: o visual vai na emanação DELA (o rótulo da ação a identifica).
  if (a.persistArea) { out.persistente = true; out.rotulo = String(a.label ?? ""); }
  return out;
}

/** Ajustes por magia do livro, quando a regra geral não é a melhor. */
const POR_MAGIA = {
  // Chama Sagrada: a chama desce sobre o alvo (não é um projétil).
  "chama sagrada": { radiante: { distancia: ["static.spell.sacredflame.target.yellow"] } },
};

/**
 * Chaves das tabelas acima que existem no JB2A gratuito E no Patreon — as
 * únicas usadas no compêndio, e o plano B quando a base do Automated
 * Animations não pode ser consultada. Conferido pelos testes contra
 * scripts/aa-chaves.json (catálogo do Automated Animations v8).
 */
export const SEGURAS = new Set([
  "melee.creature.bite.01.red", "melee.creature.claw.01.red", "melee.generic.slashing.01.orange",
  "melee.weapon.club.01.white", "melee.weapon.dagger.01.white", "melee.weapon.flurryofblows.physical.blue",
  "melee.weapon.glaive.01.white", "melee.weapon.greataxe.01.white", "melee.weapon.greatclub.01.white",
  "melee.weapon.greatsword.01.white", "melee.weapon.halberd.01.white", "melee.weapon.hammer.01.white",
  "melee.weapon.handaxe.01.white", "melee.weapon.mace.01.white", "melee.weapon.mace.02.white",
  "melee.weapon.maul.01.white", "melee.weapon.rapier.01.white", "melee.weapon.scimitar.01.white",
  "melee.weapon.shortsword.01.white", "melee.weapon.spear.01.white", "melee.weapon.sword.01.white",
  "melee.weapon.unarmedstrike.physical.blue", "melee.weapon.warhammer.01.white",
  "range.generic.energybeam.01.blue", "range.generic.energystrand.01.purple", "range.generic.iceshard.01.blue",
  "range.spell.chainlightning.primary.blue", "range.spell.disintegrate.01.green",
  "range.spell.eldritchblast.01.purple", "range.spell.fireballbeam.01.orange",
  "range.spell.firebolt.01.orange", "range.spell.guidingbolt.01.yellowblue",
  "range.spell.magicmissile.01.purple", "range.spell.rayoffrost.01.blue", "range.spell.scorchingray.01.orange",
  "range.spell.witchbolt.01.blue", "range.weapon.arrow.physical.blue", "range.weapon.arrow.regular.regular",
  "range.weapon.bolt.physical.orange", "range.weapon.bullet.1.orange", "range.weapon.bullet.2.orange",
  "range.weapon.dagger.01.white", "range.weapon.flask.01.orange", "static.chains.standard.loop.red",
  "static.conditions.crackedshield.02.purple", "static.conditions.dizzystars.01.blueorange",
  "static.conditions.drop.02.red", "static.conditions.fear.01.darkpurple", "static.conditions.heart.01.pink",
  "static.conditions.heart.02.pink", "static.conditions.horror.01.purple",
  "static.conditions.horror.02.purple", "static.conditions.light.pulse.blue",
  "static.conditions.poison.02.darkgreen", "static.conditions.poison.03.darkgreen",
  "static.conditions.skull.02.purple", "static.conditions.snowflakes.02.blue",
  "static.conditions.stun.02.purple", "static.creature.bite.01.red", "static.creature.claw.01.red",
  "static.energy.circle.complete.orange", "static.energy.shimmer.01.blue", "static.energy.sparkles.01.blue",
  "static.energy.strands.01.green", "static.energy.strands.02.green", "static.fire.eruption.01.orange",
  "static.fire.fireworks.01.orangeyellow", "static.fire.groundcrack.01.orange",
  "static.generic.explosion.01.blue", "static.generic.explosion.01.orange", "static.generic.impact.01.blue",
  "static.generic.impact.01.orange", "static.generic.impact.01.yellow", "static.generic.outpulse.01.whiteblue",
  "static.generic.outpulse.02.whiteblue", "static.generic.smoke.01.grey", "static.generic.smoke.02.grey",
  "static.generic.smoke.03.grey", "static.generic.ui.crackedshield.purple", "static.generic.ui.drop.red",
  "static.generic.ui.fear.darkpurple", "static.generic.ui.heart.pink", "static.generic.ui.poison.darkgreen",
  "static.generic.ui.skull.purple", "static.generic.ui.snowflake.blue", "static.generic.ui.stun.purple",
  "static.generic.vortex.loop.blue", "static.generic.water.01.blue", "static.generic.whirl.loop.blue",
  "static.ice.icespikes.01.white", "static.ice.snowflake.01.whiteblue", "static.leaves.outburst.01.pink",
  "static.lightning.ball.01.blue", "static.lightning.staticelectricity.01.blue",
  "static.lightning.staticelectricity.02.blue", "static.liquid.splash.01.blue",
  "static.magicsign.abjuration.02.blue", "static.magicsign.abjuration.runecomplete.blue",
  "static.magicsign.conjuration.02.yellow", "static.magicsign.divination.02.blue",
  "static.magicsign.enchantment.02.pink", "static.magicsign.evocation.runecomplete.red",
  "static.magicsign.illusion.02.purple", "static.magicsign.necromancy.runecomplete.green",
  "static.magicsign.transmutation.02.yellow", "static.marker.bubble.01.blue",
  "static.marker.circleofstars.01.blue", "static.marker.energystrand.02.purpleblue",
  "static.marker.music.01.greenorange", "static.marker.roundshield.complete.orange",
  "static.marker.smokering.loop.purpleblue", "static.music.notes.01.blue",
  "static.nature.feathers.outburst.textured", "static.particles.inwardstars.01.greenyellow",
  "static.plants.ring.complete.greenyellow", "static.shieldfx.earth.01.orange",
  "static.shieldfx.fire.01.orange", "static.shieldspell.complete.01.blue", "static.shieldspell.loop.01.blue",
  "static.shrapnel.flask.01.white", "static.spell.antilifeshell.01.blue",
  "static.spell.armsofhadar.01.darkpurple", "static.spell.bardicinspiration.inspire.greenorange",
  "static.spell.bless.intro.yellow", "static.spell.calllightning.01.blue",
  "static.spell.cloudofdaggers.01.blue", "static.spell.curewounds.01.blue", "static.spell.darkness.01.black",
  "static.spell.detectmagic.01.blue", "static.spell.divinesmite.source.yellowblue",
  "static.spell.divinesmite.target.yellowblue", "static.spell.entangle.01.brown",
  "static.spell.entangle.01.green", "static.spell.fireball.explode.orange", "static.spell.fogcloud.01.white",
  "static.spell.generichealing.01.green", "static.spell.generichealing.01.yellow",
  "static.spell.generichealing.02.greenorange", "static.spell.huntersmark.eye.green",
  "static.spell.mistystep.01.blue", "static.spell.mistystep.02.blue", "static.spell.sacredflame.target.yellow",
  "static.spell.shatter.01.blue", "static.spell.sleep.01.pink", "static.spell.sleep.symbol.pink",
  "static.spell.sleetstorm.01.blue", "static.spell.sneakattack.01.darkgreen",
  "static.spell.spiritguardians.01.yellowblue", "static.spell.thunderwave.center.blue",
  "static.spell.thunderwave.mid.blue", "static.spell.tollthedead.complete.green",
  "static.spell.tollthedead.shockwave.green", "static.spell.web.01.white",
  "static.spell.whirlwind.01.bluegrey", "static.trap.fire.double.orange", "static.trap.fire.single.orange",
  "templatefx.circle.explosion.01.blue", "templatefx.circle.poison.01.darkgreen",
  "templatefx.circle.runes.01.orange", "templatefx.circle.shatter.01.blue",
  "templatefx.circle.snowflakes.01.blue", "templatefx.cone.breathweapon.cold.blue",
  "templatefx.cone.breathweapon.fire01.orange", "templatefx.cone.breathweapon.poison.green",
  "templatefx.cone.burninghands.01.orange", "templatefx.cone.coneofcold.01.blue",
  "templatefx.ray.breathweapon.acid.green", "templatefx.ray.breathweapon.fire.orange",
  "templatefx.ray.breathweapon.lightning.blue", "templatefx.ray.gustofwind.fast.white",
  "templatefx.ray.lightningbolt.01.blue",
  // A ação disparada com a sua animação (sistema de 28/12, 17:22: COMPLEMENTOS).
  "static.conditions.shields.02.green", "static.generic.smoke.ring02.white", "static.marker.bubble.complete.blue",
  "static.particles.inwarddots.01.greenyellow", "static.particles.swirl.01.greenyellow",
  "static.shieldfx.energyfield.01.blue",
]);

/* ------------------------------------------------------------------ */
/*  Disponibilidade das chaves                                         */
/* ------------------------------------------------------------------ */

/** A chave existe no JB2A gratuito e no Patreon? */
export function chaveSegura(chave) {
  return SEGURAS.has(chave);
}

/**
 * Verificador que consulta a base do Sequencer (onde o Automated Animations
 * registra o JB2A instalado). Sem a base — módulos desligados, ou fora do
 * Foundry — usa a lista de chaves seguras.
 * @returns {(chave: string) => boolean}
 */
/**
 * O caminho existe na base do Sequencer? Um prefixo parcial não conta
 * ("…impact.01.blu" não é "…impact.01.blue").
 */
export function existeNoSequencer(caminho, db = globalThis.Sequencer?.Database) {
  if (!db?.getEntry) return false;
  const r = db.getEntry(caminho, { softFail: true });
  if (Array.isArray(r)) {
    return r.some((e) => {
      const p = e?.dbPath;
      return !p || p === caminho || String(p).startsWith(`${caminho}.`);
    });
  }
  return !!r;
}

export function criarVerificador() {
  const db = globalThis.Sequencer?.Database;
  let base = null; // null = ainda não sei; false = sem base do AA
  const cache = new Map();
  const consulta = (caminho) => existeNoSequencer(caminho, db);
  return (chave) => {
    if (cache.has(chave)) return cache.get(chave);
    let ok;
    try {
      if (base === null) base = !!db?.getEntry && consulta("autoanimations.static.generic");
      ok = base ? consulta(`autoanimations.${chave}`) : chaveSegura(chave);
    } catch (e) {
      ok = chaveSegura(chave);
    }
    cache.set(chave, ok);
    return ok;
  };
}

/** A animação foi posta por este módulo (e pode ser trocada)? */
export function animacaoAutomatica(cfg) {
  return !!(cfg && typeof cfg === "object" && cfg.metaData?.origem === MODULE_ID);
}

const temConfig = (c) => !!(c && typeof c === "object" && Object.keys(c).length > 0);

/* ------------------------------------------------------------------ */
/*  A PADRÃO e a PUXADA (pedido de 22/12)                               */
/*                                                                      */
/*  Cada lugar de animação — a de cada ação (action.aaConfig) e a de    */
/*  cada efeito que ela aplica (appliesEffects[].fxAaConfig) — decide   */
/*  sozinho: a animação PUXADA do item manda; sem ela, toca a PADRÃO    */
/*  (a que este módulo cria, com o som do PSFX, o visual de área, a     */
/*  cúpula da barreira e a aparição da invocação). A padrão nunca se    */
/*  perde: debaixo de uma puxada ela fica guardada na NOTA do módulo,   */
/*  dentro da própria configuração, e volta quando a puxada sai. A      */
/*  caixa "Sem animação" (também na nota) cala o lugar inteiro — nem a  */
/*  puxada nem a padrão. Num lugar vazio, ela vira o SILÊNCIO: uma      */
/*  configuração que o Automated Animations não toca (desligada), para  */
/*  o sistema não cair na animação do menu do item.                     */
/* ------------------------------------------------------------------ */

/** Chave da nota do módulo dentro de uma configuração de animação. */
export const NOTA = MODULE_ID;
/** Nome do lugar calado sem animação nenhuma (o silêncio). */
export const NOME_DO_SILENCIO = "Sem animação";

/** A nota do módulo numa configuração: { padrao?: {config, nome}, semAnimacao?, silencio? } — ou null. */
export function notaDe(cfg) {
  const n = cfg && typeof cfg === "object" ? cfg[NOTA] : null;
  return n && typeof n === "object" && !Array.isArray(n) ? n : null;
}
/** A caixa "Sem animação" está marcada neste lugar? */
export const semAnimacao = (cfg) => !!notaDe(cfg)?.semAnimacao;
/** O lugar é só o silêncio (sem animação nenhuma por baixo)? */
export const ehSilencio = (cfg) => temConfig(cfg) && !!notaDe(cfg)?.silencio;
/** A animação PADRÃO deste módulo está no lugar? */
export const ehPadrao = (cfg) => temConfig(cfg) && !ehSilencio(cfg) && animacaoAutomatica(cfg);
/** Uma animação PUXADA do item (ou configurada à mão) está no lugar? */
export const ehPuxada = (cfg) => temConfig(cfg) && !ehSilencio(cfg) && !animacaoAutomatica(cfg);
/** A padrão guardada debaixo de uma puxada: { config, nome } — ou null. */
export function padraoGuardado(cfg) {
  const p = notaDe(cfg)?.padrao;
  return p && typeof p === "object" && temConfig(p.config) ? p : null;
}
/** A configuração sem a nota do módulo (cópia rasa). */
export function semNota(cfg) {
  if (!cfg || typeof cfg !== "object") return cfg ?? null;
  const { [NOTA]: _nota, ...resto } = cfg;
  return resto;
}
/** A configuração com esta nota (só os campos com valor; nota vazia sai). */
export function comNota(cfg, nota) {
  if (!temConfig(cfg)) return cfg ?? null;
  const n = Object.fromEntries(Object.entries(nota ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== false));
  const limpa = semNota(cfg);
  return Object.keys(n).length ? { ...limpa, [NOTA]: n } : limpa;
}
/** O silêncio: o lugar sem animação nenhuma — o Automated Animations não toca uma configuração desligada. */
export function silencio() {
  return { version: AA_SCHEMA_VERSION, isEnabled: false, isCustomized: false, [NOTA]: { silencio: true, semAnimacao: true } };
}

/**
 * Marca ou desmarca "Sem animação" num lugar. Com animação no lugar (a
 * padrão ou a puxada), a marca vai na nota dela — ela continua guardada;
 * num lugar vazio, vira o silêncio. Desmarcar o silêncio esvazia o lugar.
 * @returns {{cfg: object|null, nome: string}}
 */
export function marcarSemAnimacao(cfg, nome, ligado) {
  if (ehSilencio(cfg)) return ligado ? { cfg, nome: nome || NOME_DO_SILENCIO } : { cfg: null, nome: "" };
  if (!temConfig(cfg)) return ligado ? { cfg: silencio(), nome: NOME_DO_SILENCIO } : { cfg: cfg ?? null, nome: nome ?? "" };
  return { cfg: comNota(cfg, { ...notaDe(cfg), semAnimacao: !!ligado }), nome: nome ?? "" };
}

/**
 * A animação PADRÃO da ação está valendo — no lugar, ligada (●) e sem a
 * caixa "Sem animação"? É o que decide os visuais que o módulo toca por
 * conta própria junto com ela: a cúpula da barreira e a aparição da
 * criatura invocada. Com uma animação puxada (ou um caminho digitado), eles
 * não tocam.
 */
export function padraoAtivo(a) {
  return !!a && typeof a === "object" && a.aaEnabled !== false && ehPadrao(a.aaConfig) && !semAnimacao(a.aaConfig);
}

/**
 * O que gravar num lugar quando uma atualização troca a configuração
 * `antes` (com o nome `nomeAntes`) por `depois`:
 *  - puxar por cima da padrão: a padrão vai para debaixo da puxada;
 *  - puxar de novo (↻): a nota da puxada anterior segue na nova;
 *  - tirar a puxada (✕, "limpar todas"): a padrão guardada volta — ou a que
 *    `calcular()` der, num item do módulo puxado antes desta versão;
 *  - tirar a padrão ou o silêncio: ficam (a padrão existe sempre que não
 *    houver puxada; para calar, a caixa "Sem animação");
 *  - a caixa "Sem animação" acompanha o lugar em todas as trocas.
 * @param {object|null} antes
 * @param {object|null} depois
 * @param {object} [o]
 * @param {string} [o.nomeAntes]
 * @param {() => ({config: object, nome: string}|null)} [o.calcular] a padrão deste lugar
 * @returns {{cfg: object|null, nome: string}|null} null = deixar como veio
 */
export function trocaNoLugar(antes, depois, { nomeAntes = "", calcular = null } = {}) {
  if (!temConfig(antes)) return null;
  if (JSON.stringify(antes) === JSON.stringify(depois ?? null)) return null;
  const notaAntes = notaDe(antes) ?? {};
  const calar = notaAntes.semAnimacao ? { semAnimacao: true } : {};
  const padraoDe = () => {
    if (ehPadrao(antes)) return { config: semNota(antes), nome: nomeAntes };
    return padraoGuardado(antes) ?? (ehPuxada(antes) && typeof calcular === "function" ? calcular() : null);
  };
  // Tirou: a padrão volta (ou fica); o silêncio fica.
  if (!temConfig(depois)) {
    if (ehSilencio(antes) || ehPadrao(antes)) return { cfg: antes, nome: nomeAntes };
    const p = padraoDe();
    if (p) return { cfg: comNota(p.config, calar), nome: p.nome };
    return notaAntes.semAnimacao ? { cfg: silencio(), nome: NOME_DO_SILENCIO } : null;
  }
  // Quem escreveu a nota sabe o que faz (este módulo).
  if (notaDe(depois)) return null;
  if (ehPuxada(depois)) {
    if (ehSilencio(antes)) return { cfg: comNota(depois, calar), nome: null };
    const p = padraoDe();
    return { cfg: comNota(depois, { ...calar, padrao: p ? { config: semNota(p.config), nome: p.nome } : undefined }), nome: null };
  }
  // Uma padrão nova no lugar (o módulo refazendo): só a caixa acompanha.
  if (ehPadrao(depois) && notaAntes.semAnimacao) return { cfg: comNota(depois, calar), nome: null };
  return null;
}

/* ------------------------------------------------------------------ */
/*  Montagem da configuração do Automated Animations                   */
/* ------------------------------------------------------------------ */

const SOM = () => ({ enable: false, file: "", delay: 0, startTime: 0, volume: 0.75, repeat: 1, repeatDelay: 250 });

function opcoesComuns() {
  return {
    contrast: 0, hue: 0, saturate: 0, tint: false, tintColor: "#FFFFFF",
    delay: 0, elevation: 1000, isWait: false, opacity: 1, playbackRate: 1,
    repeat: 1, repeatDelay: 1, zIndex: 1,
  };
}

function opcoesNoToken({ playOn, size, persistent }) {
  return {
    ...opcoesComuns(),
    addTokenWidth: false, anchor: "0.5", delay: 1, fadeIn: 250, fadeOut: 500,
    isMasked: false, isRadius: false, persistent: !!persistent, playOn,
    size, unbindAlpha: false, unbindVisibility: false,
  };
}

function opcoesProjetil() {
  return {
    ...opcoesComuns(),
    animationSource: false, isReturning: false, onlyX: false, randomOffset: false, reverse: false,
  };
}

function opcoesGolpe() {
  return { ...opcoesComuns(), size: 1 };
}

/**
 * Troca do golpe pelo projétil quando o alvo está longe (armas de arremesso).
 * Sem projétil, a troca fica desligada: o golpe vai até o alvo. Precisa ser
 * explícito — o padrão do Automated Animations ("on") procuraria um
 * arremesso que pode não existir no JB2A gratuito.
 */
function trocaPorDistancia(chave, som = null) {
  const [, menuType, animation, variant, color] = (chave || "range.weapon.arrow.regular.regular").split(".");
  return {
    video: { dbSection: "range", menuType, animation, variant, color, enableCustom: false, customPath: "" },
    sound: som ? somAA(som) : SOM(),
    options: { detect: "automatic", range: 2, isReturning: false, switchType: chave ? "custom" : "off" },
  };
}

/** Identificador estável (16 caracteres) a partir de um texto. */
function idDe(texto) {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  let out = "";
  for (let i = 0; i < 16; i++) {
    const h = i % 2 ? h2 : h1;
    out += abc[(h >>> ((i * 5) % 27)) % abc.length];
    if (i % 2) h2 = Math.imul(h2 ^ i, 2654435761) >>> 0; else h1 = Math.imul(h1 ^ i, 1597334677) >>> 0;
  }
  return out;
}

/**
 * Uma entrada do Automated Animations ("menu" melee, range ou ontoken), no
 * mesmo formato que o menu dele grava num item (versão 5).
 * @param {string|null} [arremesso] projétil do golpe quando o alvo está longe
 * @param {object|null} [som] o som do PSFX (sons.mjs → somDaAnimacao)
 * @param {object|null} [somArremesso] o som do projétil do arremesso
 */
export function entradaAA({ chave, playOn = "default", size = 1, persistent = false, label = "", nome = "",
                            semente = "", arremesso = null, som = null, somArremesso = null }) {
  const [dbSection, menuType, animation, variant, color] = chave.split(".");
  const menu = dbSection === "range" ? "range" : dbSection === "melee" ? "melee" : "ontoken";
  const opcoes = menu === "range" ? opcoesProjetil()
    : menu === "melee" ? opcoesGolpe()
    : opcoesNoToken({ playOn, size, persistent });
  const entrada = {
    id: idDe(`${semente}|${chave}`),
    label,
    menu,
    macro: { enable: false, name: "", args: "", playWhen: "0" },
    soundOnly: { sound: SOM() },
    metaData: { origem: MODULE_ID, automatica: true, chave, nome, ...(arremesso ? { arremesso } : {}),
                ...(som ? { som: marcaDoSom(som) } : {}) },
    isEnabled: true,
    isCustomized: true,
    fromAmmo: false,
    version: AA_SCHEMA_VERSION,
    primary: {
      video: { dbSection, menuType, animation, variant, color, enableCustom: false, customPath: "" },
      sound: som ? somAA(som) : SOM(),
      options: opcoes,
    },
    source: { enable: false },
    secondary: { enable: false },
    target: { enable: false },
  };
  if (menu === "melee") entrada.meleeSwitch = trocaPorDistancia(arremesso, arremesso ? somArremesso : null);
  return entrada;
}

/* ------------------------------------------------------------------ */
/*  Leitura de uma ação                                                */
/* ------------------------------------------------------------------ */

const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const preenchido = (v) => String(v ?? "").trim() !== "";
const naoZero = (v) => preenchido(v) && String(v).trim() !== "0";
const negativo = (v) => /^\s*-/.test(String(v ?? ""));

/** Forma de entrega da ação. */
function formaDe(a) {
  if (a.movement?.enabled && a.movement.kind === "teleport") return "teleporte";
  const tm = a.targetMode || "target";
  if (tm === "self" || tm === "none") return "emSi";
  if (tm === "aura") return "aura";
  if (tm === "area" || tm === "cone") return "area";
  if (tm === "line" || tm === "lineCustom") return "linha";
  return a.isMelee ? "toque" : "distancia";
}

/**
 * O que o CUSTO ESCOLHIDO na ativação soma à ação (sistema build 30): a
 * Punição não tem dano base — o dano é o que se gasta (@gasto) —, o Sangue
 * Aagn cura o que se gasta. Desligado, nada.
 */
const gastoSoma = (a, campo) => !!a?.variableCost?.enabled && naoZero(a.variableCost[campo]);
/** Dano da ação, contando o que o custo escolhido soma. */
const danoDe = (a) => (naoZero(a.damage) || gastoSoma(a, "damageBonus"));
/** A ação cura (base ou pelo custo escolhido)? */
const curaDe = (a) => preenchido(a.heal) || gastoSoma(a, "healBonus");
/** A ação invoca criaturas (com a ficha já posta, ou o marcador de qual cabe ali)? */
const invoca = (a) => (a?.summons ?? []).some((x) => x && x.enabled !== false);

function causaDano(a) {
  if (a.damageResource !== "mp" && (danoDe(a) || a.scalingDamage)) return true;
  return (a.extraDamage ?? []).some((x) => x?.resource !== "mp" && naoZero(x?.formula));
}

function drenaPM(a) {
  if (a.damageResource === "mp" && danoDe(a)) return true;
  return (a.extraDamage ?? []).some((x) => x?.resource === "mp" && naoZero(x?.formula));
}

function temTick(a) {
  return (a.appliesEffects ?? []).some((e) => naoZero(e?.tickAmount));
}

/** Elemento do dano da ação (direto, extra ou contínuo). */
function elementoDe(a) {
  if (ELEMENTOS[a.damageType] && (preenchido(a.damage) || gastoSoma(a, "damageBonus"))) return a.damageType;
  for (const x of a.extraDamage ?? []) if (ELEMENTOS[x?.type] && naoZero(x.formula)) return x.type;
  for (const e of a.appliesEffects ?? []) if (ELEMENTOS[e?.tickType] && naoZero(e.tickAmount)) return e.tickType;
  return null;
}

function efeitoNegativo(e) {
  if (!e) return false;
  if (e.fxType === "condition") return NEGATIVAS.has(e.fxTarget);
  // Empurrar para fora da área (sistema de 20/12): é contra quem é empurrado.
  if (e.fxType === "vuln" || e.fxType === "pushOut") return true;
  // Mudar de tamanho (Diminuir) não é ataque: é o que a magia faz.
  if (e.fxType === "size") return false;
  return negativo(e.fxValue) || naoZero(e.tickAmount);
}

/** Que benefício um efeito aplicado dá. */
function beneficioDoEfeito(e) {
  switch (e.fxType) {
    case "rd": return "protecao";
    case "dice": return "dado";
    case "stat": return "energia";
    case "size": return "tamanho";
    case "restore": return "restauracao";
    case "regen": return "regeneracao";
    case "bonus":
      if (naoZero(e.tickHealAmount)) return "regeneracao";
      if (e.fxEnchant) return "energia";
      if (["bloqueio", "esquiva"].includes(e.fxTarget)) return "protecao";
      if (["conjuracao", "iniciativa", "deslocamento"].includes(e.fxTarget)) return "energia";
      return "bencao";
    default: return "bencao";
  }
}

/**
 * O que a ação é: teleporte, benefício (cura, proteção...) ou ataque/efeito.
 * @returns {{tipo: "teleporte"|"beneficio"|"ofensiva"|"neutra", beneficio?: string}}
 */
function naturezaDe(a, forma) {
  if (forma === "teleporte") return { tipo: "teleporte" };
  if (causaDano(a) || drenaPM(a)) return { tipo: "ofensiva" };
  if (curaDe(a)) {
    const r = a.healResource;
    return { tipo: "beneficio", beneficio: r === "hpTemp" ? "sobrevida" : r === "mp" ? "pm" : "cura" };
  }
  const aps = efeitosDaAcao(a);
  if (aps.some(efeitoNegativo)) return { tipo: "ofensiva" };
  // Devolver uma ação gasta (a Replicar: a criatura repete a ação) não é cura
  // nem restauração: quem descreve é a palavra (o tempo, o espaço).
  const devolveAcao = (e) => e?.fxType === "restore" && ["standard", "movement", "simple", "reaction"].includes(e.fxTarget);
  const bom = aps.find((e) => e && e.fxType !== "condition" && !devolveAcao(e));
  if (bom) return { tipo: "beneficio", beneficio: beneficioDoEfeito(bom) };
  if (a.canRoll && !a.vsDifficulty && forma !== "emSi") return { tipo: "ofensiva" };
  return { tipo: "neutra" };
}

/** Lista do tema da palavra para a forma. */
function deTema(T, forma, dano) {
  switch (forma) {
    case "distancia": return (dano && T.projetil) || T.alvo;
    case "toque": return T.alvo;
    case "area": case "linha": return T.area || T.alvo;
    case "aura": return T.aura || T.emSi || T.alvo;
    default: return T.emSi || T.alvo;
  }
}

/** Lista do elemento para a forma. */
function deElemento(E, forma, dano) {
  switch (forma) {
    case "distancia": return dano ? E.projetil : E.toque;
    case "linha": return dano ? E.projetil : E.area;
    case "area": return E.area;
    case "aura": return E.aura;
    default: return E.toque;
  }
}

/**
 * A animação de UMA ação.
 * @returns {{lista: string[], nome: string, playOn: string, size: number} | null}
 */
export function visualDaAcao(a, { palavra = "", base = "", visual = null } = {}) {
  const forma = formaDe(a);
  const nat = naturezaDe(a, forma);
  const noConjurador = forma === "emSi" || forma === "aura" || forma === "teleporte";
  const size = forma === "aura" ? 2.5 : (forma === "area" || forma === "linha") ? 1.25 : 1;

  // O som segue o mesmo caminho da escolha (sons.mjs): a animação, e o que a
  // ação faz quando a mesma animação serve a mais de uma coisa.
  const proprio = somDaMagia(base, a);
  const ctx = {
    origem: "magia", forma, tema: palavra || null, divino: palavra === "sankta",
    som: proprio?.sempre ? proprio.som : null, somDaMagia: proprio && !proprio.sempre ? proprio.som : null,
  };
  if (nat.tipo === "teleporte") {
    return { lista: TELEPORTE.chaves, nome: TELEPORTE.nome, playOn: "source", size: 1, ctx };
  }
  // A água e o vento das magias de devena que moldam os elementos.
  const visualProprio = (visual && VISUAL_POR_MAGIA[visual]) || (!a?._palavra && VISUAL_POR_MAGIA[semAcento(base)]);
  const elemDaAcao = elementoDe(a);
  if (visualProprio && (!elemDaAcao || elemDaAcao === PALAVRA_ELEMENTO[palavra] || TEMAS[palavra]?.natural?.includes(elemDaAcao))) {
    const naOrigem = noConjurador || nat.tipo === "beneficio" && ["emSi", "aura"].includes(forma);
    return { lista: visualProprio.chaves, nome: visualProprio.nome,
             playOn: naOrigem ? "source" : nat.tipo === "ofensiva" ? "target" : "default", size, ctx };
  }
  // Só invoca (sem dano nem efeito nos alvos): o círculo de conjuração.
  if (nat.tipo === "neutra" && invoca(a)) {
    return { lista: INVOCACAO.chaves, nome: INVOCACAO.nome, playOn: "source", size: 1.5, ctx };
  }
  if (nat.tipo === "beneficio") {
    const B = BENEFICIOS[nat.beneficio] ?? BENEFICIOS.bencao;
    return { lista: B.chaves, nome: B.nome, playOn: noConjurador ? "source" : "default", size, ctx };
  }

  // Ataque ou efeito: o elemento do dano, ou o tema da palavra.
  const dano = causaDano(a) || drenaPM(a);
  const tema = TEMAS[palavra];
  let elem = elementoDe(a);
  if (elem && tema?.natural?.includes(elem)) elem = null; // o tema descreve melhor
  if (!elem && !tema) elem = PALAVRA_ELEMENTO[palavra] ?? null;
  const playOn = noConjurador ? "source" : nat.tipo === "ofensiva" ? "target" : "default";

  // Sem dano (nem contínuo), a palavra diz mais que o tipo de um dano 0.
  if (tema && (!elem || (!dano && !temTick(a)))) {
    return { lista: deTema(tema, forma, dano), nome: tema.nome, playOn, size, ctx };
  }
  if (elem) {
    const ajuste = POR_MAGIA[semAcento(base)]?.[elem]?.[forma];
    // Um elemento que não é o da palavra decidiu a animação (o Silêncio que virou ácido, numa
    // metamagia): soa o elemento, não a magia-base. O da própria palavra mantém o som dela.
    const proprioVale = elem === (PALAVRA_ELEMENTO[palavra] ?? null);
    return { lista: ajuste ?? deElemento(ELEMENTOS[elem], forma, dano), nome: ELEMENTOS[elem].nome, playOn, size,
             ctx: { ...ctx, elem, somDaMagia: proprioVale ? ctx.somDaMagia : null } };
  }
  return { lista: deTema(GENERICO, forma, dano), nome: GENERICO.nome, playOn, size, ctx };
}

/** O visual de um efeito aplicado enquanto ele durar (só condições). */
export function visualDoEfeito(e) {
  // O que encanta um item não chega no alvo — a não ser o que também VIAJA no
  // encantamento (sistema de 23/12, 21:37): esse os ataques do item aplicam
  // em quem acertarem (o veneno na arma).
  if (!e || e.fxType !== "condition" || (e.fxEnchant && !e.fxViaEnchant)) return null;
  if (e.fxTarget === "dano_continuo") {
    const E = ELEMENTOS[e.tickType];
    const ctx = { continuo: E ? e.tickType : "generico", persistente: true };
    return E ? { lista: E.continuo, nome: E.continuoNome, ctx } : { lista: CONTINUO_GENERICO.chaves, nome: CONTINUO_GENERICO.nome, ctx };
  }
  const C = CONDICOES[e.fxTarget];
  return C ? { lista: C.chaves, nome: C.nome, ctx: { condicao: e.fxTarget, persistente: true } } : null;
}

const escolher = (lista, existe) => (lista ?? []).find((k) => existe(k)) ?? null;

/* ------------------------------------------------------------------ */
/*  Equipamentos, habilidades e traços                                 */
/* ------------------------------------------------------------------ */

const FLECHA = ["range.weapon.arrow.physical.white", "range.weapon.arrow.regular.regular"];
const VIROTE = ["range.weapon.bolt.physical.white", "range.weapon.bolt.physical.orange"];
const BALA = ["range.weapon.bullet.1.orange", "range.weapon.bullet.2.orange"];
const SOCO = ["melee.weapon.unarmedstrike.physical.blue"];
const MARCIAL = ["melee.weapon.flurryofblows.physical.blue"];
const CAJADO = ["melee.weapon.quarterstaff.01.white", "melee.weapon.club.01.white"];
const LANCA = ["melee.weapon.spear.01.white"];
const LANCA_ARREMESSO = ["range.weapon.spear.01.white", "range.weapon.javelin.01.white"];

/**
 * Armas do livro, pelo nome do equipamento (sem acento):
 *   golpe      corpo a corpo (do atacante até o alvo)
 *   tiro       à distância (projétil)
 *   arremesso  projétil quando o alvo está longe — o Automated Animations
 *              troca o golpe por ele sozinho, pela distância
 *   marcial    golpe das ações de Artes Marciais (Soco, Chute)
 */
export const ARMAS = {
  "adaga": { golpe: ["melee.weapon.dagger.01.white"], arremesso: ["range.weapon.dagger.01.white"] },
  "alabarda": { golpe: ["melee.weapon.halberd.01.white"] },
  "arco curto": { tiro: FLECHA },
  "arco longo": { tiro: FLECHA },
  "ataque desarmado": { golpe: SOCO },
  "azagaia": { tiro: ["range.weapon.javelin.01.white", "range.weapon.arrow.regular.regular"] },
  "bacamarte": { tiro: BALA },
  "besta de mao": { tiro: VIROTE },
  "besta leve": { tiro: VIROTE },
  "besta pesada": { tiro: VIROTE },
  "bordao": { golpe: CAJADO },
  "cajado": { golpe: CAJADO },
  "cauda": { golpe: ["melee.weapon.greatclub.01.white"] },
  "chicote longo": { golpe: ["melee.generic.slashing.01.orange"] },
  "chute": { golpe: SOCO, marcial: MARCIAL },
  "cimitarra": { golpe: ["melee.weapon.scimitar.01.white"] },
  "clava": { golpe: ["melee.weapon.club.01.white"] },
  "clava grande": { golpe: ["melee.weapon.greatclub.01.white"] },
  "dardo": { tiro: ["range.weapon.dart.01.white", "range.weapon.dagger.01.white"] },
  "espada curta": { golpe: ["melee.weapon.shortsword.01.white"] },
  "espada grande": { golpe: ["melee.weapon.greatsword.01.white"] },
  "espada longa": { golpe: ["melee.weapon.sword.01.white"] },
  "florete": { golpe: ["melee.weapon.rapier.01.white"] },
  "foice curta": { golpe: ["melee.weapon.scimitar.01.white"] },
  "foice longa": { golpe: ["melee.weapon.glaive.01.white"] },
  "funda": { tiro: ["range.weapon.sling.01.white", "range.weapon.bullet.1.orange"] },
  "garras": { golpe: ["melee.creature.claw.01.red"] },
  "glaive": { golpe: ["melee.weapon.glaive.01.white"] },
  "lanca curta": { golpe: LANCA, arremesso: LANCA_ARREMESSO },
  "lanca longa": { golpe: LANCA },
  "maca": { golpe: ["melee.weapon.mace.01.white"] },
  "maca estrela": { golpe: ["melee.weapon.mace.02.white"] },
  "machado de batalha": { golpe: ["melee.weapon.greataxe.01.white"] },
  "machado de mao": { golpe: ["melee.weapon.handaxe.01.white"], arremesso: ["range.weapon.handaxe.01.white"] },
  "machado grande": { golpe: ["melee.weapon.greataxe.01.white"] },
  "malho": { golpe: ["melee.weapon.maul.01.white"] },
  "mangual": { golpe: ["melee.weapon.mace.01.white"] },
  "martelo de arremesso": { golpe: ["melee.weapon.hammer.01.white"], arremesso: ["range.weapon.hammer.01.white"] },
  "martelo de guerra": { golpe: ["melee.weapon.warhammer.01.white"] },
  "mordida": { golpe: ["melee.creature.bite.01.red"] },
  "picareta": { golpe: ["melee.weapon.warhammer.01.white"] },
  "pique": { golpe: LANCA },
  "pistola": { tiro: BALA },
  "presas": { golpe: ["melee.creature.bite.01.red"] },
  "rifle": { tiro: BALA },
  "rifle de cano duplo": { tiro: BALA },
  "soco": { golpe: SOCO, marcial: MARCIAL },
  "tridente": { golpe: LANCA, arremesso: LANCA_ARREMESSO },
};

/**
 * Arma fora da tabela: pela tipagem (a primeira que bater), no id que o
 * sistema compara — uma tipagem digitada ("Armas de Fogo") vale como
 * armas_de_fogo.
 */
const POR_TIPAGEM = [
  ["arcos", { tiro: FLECHA }],
  ["bestas", { tiro: VIROTE }],
  ["fundas", { tiro: ["range.weapon.sling.01.white", "range.weapon.bullet.1.orange"] }],
  ["dardos", { tiro: ["range.weapon.dart.01.white", "range.weapon.dagger.01.white"] }],
  ["armas_de_fogo", { tiro: BALA }],
  ["laminas_pequenas", { golpe: ["melee.weapon.shortsword.01.white"] }],
  ["laminas_grandes", { golpe: ["melee.weapon.sword.01.white"] }],
  ["machados", { golpe: ["melee.weapon.handaxe.01.white"] }],
  ["macas", { golpe: ["melee.weapon.mace.01.white"] }],
  ["manguais", { golpe: ["melee.weapon.mace.01.white"] }],
  ["martelos", { golpe: ["melee.weapon.warhammer.01.white"] }],
  ["picaretas", { golpe: ["melee.weapon.warhammer.01.white"] }],
  ["lancas", { golpe: LANCA }],
  ["chicotes", { golpe: ["melee.generic.slashing.01.orange"] }],
  ["cajados", { golpe: CAJADO }],
  ["naturais", { golpe: SOCO }],
  ["desarmado", { golpe: SOCO }],
];
/** Arma sem tipagem conhecida: pelo tipo de dano. */
const POR_DANO = {
  corte: { golpe: ["melee.weapon.sword.01.white"] },
  perfuracao: { golpe: ["melee.weapon.rapier.01.white"] },
  concussao: { golpe: ["melee.weapon.mace.01.white"] },
};

/** Ícone da condição imposta por um golpe (o visual que dura vem depois). */
const ICONES_CONDICAO = {
  abalado: ["static.generic.ui.fear.darkpurple"],
  atordoado: ["static.generic.ui.stun.purple"],
  pasmo: ["static.generic.ui.stun.purple"],
  indefeso: ["static.generic.ui.crackedshield.purple"],
  enfraquecido: ["static.generic.ui.skull.purple"],
  lento: ["static.generic.ui.snowflake.blue"],
  dominado: ["static.generic.ui.heart.pink"],
  enfeiticado: ["static.generic.ui.heart.pink"],
  cego: ["static.generic.smoke.02.grey"],
};
/** Sangramento e afins (dano contínuo físico). */
const ICONE_SANGRAMENTO = ["static.generic.ui.drop.red"];
/** O golpe em si, quando não há nada mais específico. */
const IMPACTO = { nome: "Impacto", chaves: ["static.generic.impact.01.yellow"] };
/** Cura sem magia (Medicina, Recuperar o Fôlego...). */
const CURA_FISICA = { nome: "Cura", chaves: ["static.spell.generichealing.01.green"] };
const FISICOS = new Set(["corte", "perfuracao", "concussao"]);

/** Sopro de Dragão: um jato do dragão até cada criatura atingida. */
const SOPRO = {
  fogo: ["range.spell.fireballbeam.01.orange", "range.spell.firebolt.01.orange"],
  frio: ["range.spell.rayoffrost.01.blue"],
  raio: ["range.spell.witchbolt.01.blue"],
  acido: ["range.spell.firebolt.01.green", "range.spell.disintegrate.01.green"],
  veneno: ["range.generic.poison.01.greenyellow", "range.spell.disintegrate.01.green"],
};

/** O som do Sopro de Dragão, pelo elemento (o rugido do jato). */
const SOPRO_SOM = { fogo: "soproDeFogo", frio: "soproDeGelo", raio: "relampago", acido: "respingoAcido", veneno: "nevoaToxica" };

const FURIA = [{ nome: "Fúria", chaves: ["static.energy.strands.01.red", "static.energy.circle.complete.orange"], som: "rugido" }];
const FERA = ["static.spell.huntersmark.paw.green", "static.spell.spiritguardians.01.lightgreen", "static.plants.ring.complete.greenyellow"];
const DIVINO = ["static.spell.divinesmite.target.yellowblue"];
const ESCUDO = ["static.marker.towershield.complete.blue", "static.marker.roundshield.complete.orange"];

/**
 * Habilidades e traços com animação escolhida à mão (nome sem acento; vale o
 * nome exato e, depois, o começo do nome — "pacto" cobre todos os pactos).
 * Cada regra vale para as ações cujo rótulo bate com `rotulo` (ou todas):
 *   chaves     a animação (a primeira que existir)
 *   som / porElementoSom  o som do PSFX, quando não é o da animação (sons.mjs)
 *   pular      a ação fica sem animação
 *   triviais   anima também ações que só rolam/registram (rituais, reações)
 *   porElemento  lista por tipo de dano da ação
 *   playOn, size  quando o padrão da forma da ação não serve
 * Fora daqui, um efeito que você aplica EM VOCÊ só ganha animação se curar;
 * rolagens de perícia e ativações sem efeito ficam sem.
 */
const POR_ITEM = {
  "artes marciais": [{ nome: "Golpes marciais", chaves: MARCIAL }],
  "autoridade divina": [{ nome: "Autoridade divina", chaves: ["static.spell.bless.intro.yellow"] }],
  "baluarte": [{ nome: "Baluarte", chaves: ESCUDO }],
  "cancao do viajante": [{ nome: "Canção", chaves: ["static.marker.music.01.greenorange"] }],
  "cauda": [{ nome: "Cauda", chaves: ["melee.weapon.greatclub.01.white"] }],
  "combater sem armadura": [{ nome: "Defesa sem armadura", chaves: ["static.energy.shimmer.01.blue"] }],
  "defletir projeteis": [{ rotulo: /arremessar/i, nome: "Projétil devolvido", chaves: ["range.weapon.arrow.regular.regular"], triviais: true,
                           som: "zunidoLeve" },
                         { pular: true }],
  "desaparecer": [{ nome: "Desaparecer", chaves: ["static.generic.smoke.02.grey"] }],
  "espirito guardiao": [{ nome: "Espírito Guardião", size: 1.5,
    chaves: ["static.spell.spiritguardians.01.lightgreen", "static.plants.ring.complete.greenyellow"] }],
  "espirito guardiao [carpa]": [{ nome: "Espírito da Carpa", chaves: ["static.liquid.splash.01.blue"] }],
  "espirito guardiao [falcao]": [{ nome: "Espírito do Falcão", chaves: ["static.nature.feathers.outburst.textured"] }],
  "espirito guardiao [leao]": [{ nome: "Espírito do Leão", chaves: FERA, size: 1.5, som: "rugido" }],
  "espirito guardiao [lobo]": [{ nome: "Espírito do Lobo", chaves: FERA, size: 1.5, som: "rugido" }],
  "espirito guardiao [urso]": [{ nome: "Espírito do Urso", chaves: FERA, size: 1.5, som: "rugido" }],
  "espirito guardiao [tartaruga]": [{ nome: "Espírito da Tartaruga", chaves: ["static.shieldfx.earth.01.orange"] }],
  "fluxo arcano": [{ nome: "Fluxo Arcano", chaves: ["static.energy.sparkles.01.blue"] }],
  "forca repentina": [{ nome: "Força Repentina", chaves: ["static.particles.inwarddots.01.red", "static.generic.outpulse.02.whiteblue"],
                         som: "conjurarTerra" }],
  "forma animal": [{ rotulo: /^forma animal/i, nome: "Transformação", chaves: ["static.generic.smoke.03.grey"] }, { pular: true }],
  "furia": FURIA,
  "garras": [{ rotulo: /^ataque/i, nome: "Garras", chaves: ["melee.creature.claw.01.red"] },
             { nome: "Garras", chaves: ["static.creature.claw.01.red"] }],
  "golpe critico brutal": [{ nome: "Golpe brutal", chaves: ["static.generic.boulderimpact.01.white", "static.generic.impact.01.orange"],
                             som: "pancada" }],
  "golpe letal": [{ nome: "Golpe letal", chaves: ["static.spell.sneakattack.01.darkgreen"] }],
  "golpear com escudo": [{ nome: "Golpe de escudo", chaves: IMPACTO.chaves }],
  "grito de guerra": [{ nome: "Grito de guerra", chaves: ["static.generic.outpulse.02.whiteblue"], som: "rugido" }],
  "guerra santa": [{ nome: "Guerra santa", chaves: DIVINO }],
  "guia divino": [{ nome: "Guia divino", chaves: ["static.spell.bless.intro.yellow"] }],
  "impulso de combate": [{ nome: "Impulso de combate", triviais: true, som: "dadiva",
    chaves: ["static.particles.inwarddots.01.orange", "static.generic.outpulse.02.whiteblue"] }],
  "inspirar": [{ nome: "Inspiração", chaves: ["static.spell.bardicinspiration.inspire.greenorange"] }],
  "juramento": [{ nome: "Aura do juramento", chaves: ["static.spell.spiritguardians.01.yellowblue"] }],
  "letalidade": [{ nome: "Letalidade", chaves: ["static.spell.sneakattack.01.darkgreen"] }],
  "manifestacao divina": [{ rotulo: /inimig/i, nome: "Manifestação divina", chaves: DIVINO },
                          { nome: "Manifestação divina", chaves: ["static.spell.generichealing.01.yellow"] }],
  "pacto": [{ nome: "Ritual do pacto", chaves: ["static.marker.smokering.loop.purpleblue"], triviais: true }],
  "pacto [abissal]": [{ nome: "Pacto abissal", chaves: ["static.spell.armsofhadar.01.darkpurple"], triviais: true }],
  "pacto [celestial]": [{ nome: "Pacto celestial", chaves: ["static.spell.divinesmite.source.yellowblue"], triviais: true }],
  "pacto [elemental]": [{ nome: "Pacto elemental", chaves: ["static.energy.circle.complete.orange"], triviais: true, som: "conjurarFogo" }],
  "pacto [faerian]": [{ nome: "Pacto faérian", chaves: ["static.leaves.outburst.01.pink"], triviais: true }],
  "pacto [infernal]": [{ nome: "Pacto infernal", chaves: ["static.generic.fire.ring.red", "static.fire.groundcrack.01.orange"], triviais: true }],
  "pacto [sombrio]": [{ nome: "Pacto sombrio", chaves: ["static.marker.smokering.loop.purpleblue"], triviais: true }],
  "pele de escamas": [{ nome: "Escamas", chaves: ["static.shieldfx.earth.01.orange"] }],
  "prece de repouso": [{ nome: "Prece", chaves: ["static.spell.generichealing.01.yellow"] }],
  "presa de caca": [{ nome: "Presa de caça", chaves: ["static.spell.huntersmark.eye.green"], som: "talho" }],
  "presas": [{ rotulo: /^ataque/i, nome: "Presas", chaves: ["melee.creature.bite.01.red"] },
             { nome: "Presas", chaves: ["static.creature.bite.01.red"] }],
  "presenca aterradora": [{ nome: "Presença aterradora", chaves: ["static.generic.outpulse.01.purplepink", "static.spell.armsofhadar.01.darkpurple"],
                             som: "rugido" }],
  "protecao dos espiritos": [{ nome: "Proteção dos espíritos", chaves: ["static.marker.circleofstars.01.greenorange", "static.marker.circleofstars.01.blue"] }],
  "proteger": [{ nome: "Proteger", chaves: ESCUDO }],
  "provocar": [{ nome: "Provocação", chaves: ["static.generic.outpulse.02.whiteblue"], som: "rugido" }],
  "punicao": [{ nome: "Punição", chaves: DIVINO }],
  "reacao furiosa": FURIA,
  "sopro de dragao": [{ nome: "Sopro de Dragão", porElemento: SOPRO, porElementoSom: SOPRO_SOM }],
  // Traços
  "filhos de auralia": [{ nome: "Teleporte faérian", chaves: ["static.leaves.outburst.01.pink", "static.spell.mistystep.01.blue"],
                          som: "passoNebuloso" }],
  "moldar energia": [{ nome: "Moldar energia", chaves: ["static.energy.shimmer.01.purple", "static.energy.shimmer.01.blue"], triviais: true }],
  "sangue aagn": [{ nome: "Sangue Aagn", chaves: ["static.particles.inwardstars.01.red", "static.spell.generichealing.02.greenorange"] }],
};

/**
 * Só o som (a animação fica a da regra geral), pelo nome do item: a tocha
 * acesa no chão é fogo, não uma bênção.
 */
const SOM_DO_ITEM = { "tocha": "labareda", "lanterna": "labareda", "estrepes": "zunidoLeve", "remedio": "beber" };

/** A fonte é divina (Aspectos, Fé, juramentos, preces)? Pede o coro e a luz sagrada. */
const DIVINO_RE = /divin|aspecto|sagrad|\bsant[oa]|celestial|ben[çc][ãa]o|\bprece|ora[çc][ãa]o|juramento|\bf[ée]\b|paladin|cl[ée]rig/i;

/** Regras de um item: nome exato, ou o começo de nome mais longo. */
function regrasDoItem(nome) {
  const n = semAcento(nome);
  if (POR_ITEM[n]) return POR_ITEM[n];
  let melhor = null;
  for (const k of Object.keys(POR_ITEM)) {
    if ((n.startsWith(`${k} `) || n.startsWith(`${k}[`)) && (!melhor || k.length > melhor.length)) melhor = k;
  }
  return melhor ? POR_ITEM[melhor] : null;
}

/** Um ataque que rola contra um alvo (mesmo com dano base 0, como os de arma). */
function ataqueDeArma(a) {
  return !!a.canRoll && (a.targetMode || "target") === "target" && preenchido(a.damage) && !!a.damageType;
}

/** A ação só rola ou registra algo (perícia, ativação sem efeito). */
function acaoTrivial(a) {
  if (causaDano(a) || drenaPM(a) || curaDe(a) || ataqueDeArma(a) || invoca(a)) return false;
  if ((a.appliesEffects ?? []).length || a.movement?.enabled) return false;
  return true;
}

const playOnPadrao = (forma, ofensiva) =>
  ["emSi", "aura", "teleporte"].includes(forma) ? "source" : ofensiva ? "target" : "default";
const tamanhoPadrao = (forma) => (forma === "aura" ? 2.5 : forma === "area" || forma === "linha" ? 1.25 : 1);

/** Arma do equipamento: golpe, tiro ou arremesso. */
function visualDeArma(a, data) {
  if (!(a.isWeapon || /^ataque\b/i.test(a.label ?? ""))) return null;
  if (!ataqueDeArma(a) && !causaDano(a)) return null;
  const nome = semAcento(data.name);
  const tags = (data.system?.tags ?? []).map((t) => semAcento(t).replace(/\s+/g, "_"));
  const A = ARMAS[nome] ?? POR_TIPAGEM.find(([t]) => tags.includes(t))?.[1] ?? POR_DANO[a.damageType] ?? null;
  if (!A) return null;
  const marcial = A.marcial && /artes marciais/i.test(a.label ?? "");
  const lista = marcial ? A.marcial : (A.golpe && (a.isMelee || !A.tiro)) ? A.golpe : A.tiro ?? A.golpe;
  // A arma com dano de elemento (encantada, flamejante) zune no elemento.
  const elemArma = [a.damageType, ...(a.extraDamage ?? []).filter((x) => naoZero(x?.formula)).map((x) => x.type)]
    .find((t) => ELEMENTOS[t] && !FISICOS.has(t)) ?? null;
  return { lista, nome: data.name, playOn: "target", size: 1, arremesso: lista === A.golpe ? A.arremesso : null,
           ctx: { origem: "item", arma: true, elemArma } };
}

/** Ícone da primeira condição negativa que a ação impõe. */
function iconeDaCondicao(a) {
  for (const e of a.appliesEffects ?? []) {
    if (e?.fxType !== "condition" || !NEGATIVAS.has(e.fxTarget)) continue;
    if (e.fxTarget === "dano_continuo") {
      if (FISICOS.has(e.tickType) || !e.tickType) return { lista: ICONE_SANGRAMENTO, nome: "Sangramento" };
      if (e.tickType === "veneno") return { lista: ["static.generic.ui.poison.darkgreen"], nome: "Veneno" };
      continue;
    }
    const lista = ICONES_CONDICAO[e.fxTarget];
    if (lista) return { lista, nome: CONDICOES[e.fxTarget]?.nome ?? e.fxTarget };
  }
  return null;
}

/**
 * A animação de UMA ação de equipamento, habilidade ou traço.
 * @returns {{lista: string[], nome: string, playOn: string, size: number, arremesso?: string[]} | null}
 */
export function visualDeItem(a, data) {
  const forma = formaDe(a);
  const nat = naturezaDe(a, forma);
  // Empurrar, puxar ou mover o alvo também é coisa que se faz CONTRA alguém.
  const moveOutro = !!a.movement?.enabled && a.movement.who !== "self" && forma !== "emSi";
  const ofensiva = nat.tipo === "ofensiva" || moveOutro;
  const trivial = acaoTrivial(a);

  const regra = regrasDoItem(data?.name ?? "")?.find((r) => !r.rotulo || r.rotulo.test(a.label ?? ""));
  const divino = DIVINO_RE.test(`${data?.name ?? ""} ${a.label ?? ""}`);
  const ctx = { origem: "item", forma, divino, som: SOM_DO_ITEM[semAcento(data?.name ?? "")] ?? null };
  if (regra) {
    if (regra.pular || (trivial && !regra.triviais)) return null;
    const elemDaAcao = elementoDe(a);
    const lista = regra.porElemento ? regra.porElemento[elemDaAcao] : regra.chaves;
    if (lista) {
      return { lista, nome: regra.nome ?? data.name, playOn: regra.playOn ?? playOnPadrao(forma, ofensiva || trivial),
               size: regra.size ?? tamanhoPadrao(forma),
               ctx: { ...ctx, elem: elemDaAcao, som: regra.som ?? regra.porElementoSom?.[elemDaAcao] ?? ctx.som } };
    }
  }
  if (trivial) return null;
  // Os ataques da Criação de Criatura viraram equipamentos (28/12), mas animam como quando eram
  // traços — como criatura, pelo nome e pelo dano (a garra, a mordida, o impacto), não como arma comum.
  if (data?.type === "equipamento" && !data?.flags?.[MODULE_ID]?.criatura) {
    const arma = visualDeArma(a, data);
    if (arma) return arma;
  }

  const size = tamanhoPadrao(forma);
  if (nat.tipo === "teleporte") return { lista: TELEPORTE.chaves, nome: TELEPORTE.nome, playOn: "source", size: 1, ctx };
  if (nat.tipo === "beneficio") {
    // Em você, só a cura (e a sobrevida, os PM) pede animação; os ajustes de
    // número que você liga em si mesmo ficam quietos.
    if (forma === "emSi" && !["cura", "sobrevida", "pm"].includes(nat.beneficio)) return null;
    const B = nat.beneficio === "cura" ? CURA_FISICA : (BENEFICIOS[nat.beneficio] ?? BENEFICIOS.bencao);
    // A cura sem magia (Medicina, Recuperar o Fôlego) soa suave, não como o
    // Cure Wounds — a não ser que venha da fé (a Aura Divina de um Aspecto).
    return { lista: B.chaves, nome: B.nome, playOn: playOnPadrao(forma, false), size,
             ctx: B === CURA_FISICA && !divino && !ctx.som ? { ...ctx, som: "dadiva" } : ctx };
  }
  if (forma === "emSi") return null;

  const playOn = playOnPadrao(forma, ofensiva);
  const elem = elementoDe(a);
  // Complemento de um golpe que já acertou (não rola nada: nem defesa, nem CD).
  const depoisDoAcerto = !a.canRoll && !a.vsDifficulty;
  if (elem && !FISICOS.has(elem)) {
    const dano = (causaDano(a) || drenaPM(a)) && !depoisDoAcerto;
    return { lista: deElemento(ELEMENTOS[elem], forma, dano), nome: ELEMENTOS[elem].nome, playOn, size, ctx: { ...ctx, elem } };
  }
  if (forma === "aura") return { lista: GENERICO.aura, nome: "Presença", playOn, size, ctx };
  const icone = iconeDaCondicao(a);
  if (icone) return { lista: icone.lista, nome: icone.nome, playOn, size, ctx };
  if (elem && !depoisDoAcerto) return { lista: ELEMENTOS[elem].toque, nome: ELEMENTOS[elem].nome, playOn, size, ctx: { ...ctx, elem } };
  return { lista: IMPACTO.chaves, nome: IMPACTO.nome, playOn, size, ctx };
}

/* ------------------------------------------------------------------ */
/*  API                                                                */
/* ------------------------------------------------------------------ */

/**
 * O som de usar um consumível: beber a poção, destampar o óleo para aplicar —
 * no lugar do som do efeito (que a animação mostra).
 */
export function somDoConsumivel(a) {
  const r = String(a?.label ?? "").replace(/^[\s✦↳]+/, "");
  if (/^beber\b/i.test(r)) return "beber";
  if (/^aplicar\b/i.test(r)) return "rolha";
  return null;
}

/** O contexto do som de uma ação: o da escolha da animação, e o do consumível. */
function contextoDoSom(a, v) {
  const ctx = { ...(v?.ctx ?? {}) };
  const uso = somDoConsumivel(a);
  if (uso) ctx.som = uso;
  return ctx;
}

/**
 * A animação PADRÃO de uma ação (a entrada do Automated Animations), sem
 * gravar: null quando as regras não dão nenhuma; undefined quando o lugar
 * não é do módulo (a casca da barreira, o caminho digitado no "Avançado", o
 * silêncio).
 */
function padraoDaAcao(a, i, { data, visualDe, existe, base, areaDe = null }) {
  if (!a || typeof a !== "object" || ehCascaDeBarreira(a)) return undefined;
  if (preenchido(a.animFile) || ehSilencio(a.aaConfig)) return undefined;
  if (ehBarreiraQueRola(a)) {
    // A BARREIRA (sistema de 20/12): a animação dela é só a cúpula do
    // tamanho da área, enquanto ela durar (barreiras.mjs). A entrada fica
    // na ação para ●/○ e "Sem animação" desligarem a cúpula; ao conjurar,
    // o Automated Animations não toca nada (visuais-de-area.mjs o interrompe).
    const chave = escolher(CUPULA_DA_BARREIRA.chaves, existe);
    if (!chave) return null;
    const padrao = entradaAA({ chave, playOn: "source", size: 2.5, label: data.name ?? "", nome: CUPULA_DA_BARREIRA.nome,
                               semente: `${base}|${i}|${a.label ?? ""}`, som: somDaAnimacao(chave, { origem: "magia" }) });
    padrao.metaData.cupula = true;
    return padrao;
  }
  const v = visualDe(a);
  const chave = v && escolher(v.lista, existe);
  if (!chave) return null;
  // O som vem pelo mesmo caminho da animação (sons.mjs).
  const arremesso = v.arremesso ? escolher(v.arremesso, existe) : null;
  const ctx = contextoDoSom(a, v);
  const padrao = entradaAA({ chave, playOn: v.playOn, size: v.size, label: data.name ?? "",
                             nome: v.nome, semente: `${base}|${i}|${a.label ?? ""}`, arremesso,
                             som: somDaAnimacao(chave, ctx),
                             somArremesso: arremesso ? somDaAnimacao(arremesso, { ...ctx, elemArma: null }) : null });
  // O que mais o visual quer anotar (o mecanismo da armadilha).
  if (v.meta) Object.assign(padrao.metaData, v.meta);
  // A área inteira (o visual de área, visuais-de-area.mjs): a animação
  // acima fica de reserva, para quando a área não for achada.
  const area = areaDe?.(a);
  if (area) padrao.metaData.area = area;
  return padrao;
}

/* ------------------------------------------------------------------ */
/*  CADA AÇÃO DA CADEIA COM A SUA ANIMAÇÃO (sistema de 28/12, 17:22)    */
/*                                                                      */
/*  O sistema passou a entregar a animação de cada ação ao Automated     */
/*  Animations com uma origem só dela. Antes, as ações do mesmo item     */
/*  dividiam a origem do item, e o Automated Animations pula o alvo que  */
/*  já tem um efeito da mesma origem: numa cadeia, a segunda animação    */
/*  não tocava enquanto a primeira ainda estava no alvo. Agora as duas   */
/*  tocam — e a ação disparada que tinha a MESMA animação de quem a      */
/*  dispara (o Curar com a cura a mais da Magia Curativa, a Armadura     */
/*  Arcana com o +1 de Bloqueio da Defensora, o Criar com o objeto que   */
/*  surge) tocaria a mesma coisa duas vezes, com o som dobrado. Ela      */
/*  passa a tocar a SUA, pelo que ela faz: a cura a mais, a proteção a   */
/*  mais, o golpe a mais, a condição, a travessia, a transformação.      */
/*                                                                      */
/*  As CÓPIAS continuam com a animação da original: a Múltipla (cada     */
/*  alvo vê a mesma), a Replicante (o efeito de novo — dois Mísseis      */
/*  Mágicos), os mísseis a mais das peculiaridades.                      */
/* ------------------------------------------------------------------ */

/**
 * A animação da ação disparada, pelo que ela faz — quando a que ela teria
 * é a mesma de quem a dispara. Em cada lista vale a primeira que existir no
 * JB2A instalado e não for a de quem dispara; as duas últimas de cada lista
 * existem no gratuito.
 */
export const COMPLEMENTOS = {
  cura: { nome: "Cura a mais", chaves: ["static.spell.generichealing.01.green", "static.particles.inwardstars.01.greenyellow"] },
  sobrevida: { nome: "Sobrevida a mais", chaves: ["static.shieldfx.energyfield.01.blue", "static.marker.bubble.complete.blue"] },
  pm: { nome: "Mana a mais", chaves: ["static.marker.energystrands.01.blue", "static.energy.shimmer.01.blue"] },
  protecao: { nome: "Proteção a mais", chaves: ["static.marker.towershield.complete.blue", "static.marker.roundshield.complete.orange", "static.conditions.shields.02.green"] },
  bencao: { nome: "Bônus a mais", chaves: ["static.particles.inwarddots.01.orange", "static.energy.circle.complete.orange", "static.generic.outpulse.02.whiteblue"] },
  dado: { nome: "Dado a mais", chaves: ["static.particles.inwarddots.01.greenyellow", "static.generic.outpulse.02.whiteblue"] },
  energia: { nome: "Energia a mais", chaves: ["static.marker.energystrands.01.blue", "static.generic.outpulse.02.whiteblue"] },
  tamanho: { nome: "Tamanho", chaves: ["static.generic.smoke.03.grey", "static.generic.outpulse.02.whiteblue"] },
  regeneracao: { nome: "Regeneração", chaves: ["static.particles.swirl.01.greenyellow", "static.spell.generichealing.02.greenorange"] },
  restauracao: { nome: "Restauração", chaves: ["static.spell.generichealing.02.greenorange", "static.spell.generichealing.01.green"] },
  teleporte: { nome: "Travessia", chaves: ["static.spell.mistystep.02.blue", "static.generic.smoke.02.grey"] },
  transformacao: { nome: "Transformação", chaves: ["static.generic.smoke.03.grey", "static.generic.smoke.02.grey"] },
  dano: { nome: "Golpe a mais", chaves: ["static.generic.impact.01.blue", "static.generic.impact.01.orange", "static.generic.impact.01.yellow"] },
  condicao: { nome: "Efeito a mais", chaves: ["static.generic.outpulse.02.whiteblue", "static.generic.impact.01.blue"] },
  neutra: { nome: "Efeito a mais", chaves: ["static.energy.sparkles.01.blue", "static.generic.outpulse.02.whiteblue"] },
};
/** Se nem a lista do que a ação faz servir (todas iguais à de quem dispara): uma destas. */
const COMPLEMENTO_GERAL = ["static.energy.sparkles.01.blue", "static.generic.outpulse.02.whiteblue",
  "static.generic.impact.01.blue", "static.generic.smoke.ring02.white"];

const transforma = (a) => (a?.transforms ?? []).length > 0 || /arraste as fichas para esta acao/.test(semAcento(a?.label));
const tiraEfeitos = (a) => (a?.removesEffects ?? []).some((r) => r && r.enabled !== false);

/**
 * A animação que a ação disparada toca no lugar da de quem a dispara: pelo
 * que ela faz, longe das chaves de `evitar`. `v` é o visual que ela teria
 * (o lugar onde toca e o tamanho vêm dele).
 * @returns {{chave: string, nome: string, playOn: string, size: number, ctx: object}|null}
 */
export function complementoDaAcao(a, { existe = chaveSegura, evitar = new Set(), v = null } = {}) {
  if (!a || typeof a !== "object") return null;
  const forma = formaDe(a);
  const nat = naturezaDe(a, forma);
  const elem = elementoDe(a);
  let C;
  if (transforma(a)) C = COMPLEMENTOS.transformacao;
  else if (nat.tipo === "teleporte") C = COMPLEMENTOS.teleporte;
  else if (nat.tipo === "beneficio") C = COMPLEMENTOS[nat.beneficio] ?? COMPLEMENTOS.bencao;
  else if (nat.tipo === "ofensiva") {
    const dano = causaDano(a) || drenaPM(a);
    C = !dano ? COMPLEMENTOS.condicao
      : elem ? { nome: ELEMENTOS[elem].nome, chaves: [...ELEMENTOS[elem].toque, ...COMPLEMENTOS.dano.chaves] }
      : COMPLEMENTOS.dano;
  } else if (tiraEfeitos(a)) C = COMPLEMENTOS.restauracao;
  else C = COMPLEMENTOS.neutra;
  const chave = [...C.chaves, ...COMPLEMENTO_GERAL].find((k) => !evitar.has(k) && existe(k));
  if (!chave) return null;
  const noConjurador = forma === "emSi" || forma === "aura" || forma === "teleporte";
  // O som segue a animação nova (a família dela), não o som próprio da magia.
  const { som: _som, somDaMagia: _daMagia, ...ctx } = v?.ctx ?? { origem: "magia", forma };
  return { chave, nome: C.nome, size: v?.size ?? tamanhoPadrao(forma),
           playOn: v?.playOn ?? (noConjurador ? "source" : nat.tipo === "ofensiva" ? "target" : "default"),
           ctx: { ...ctx, forma, ...(elem ? { elem } : {}) } };
}

/** Os campos que a CÓPIA de uma ação muda (spellforge.mjs, copiarAcao) — e a animação, o rótulo, os elos. */
const DA_COPIA = new Set(["label", "costMp", "variableCost", "summons", "itemSummons", "actionCost", "persistSustain",
  "chainActions", "preActivations", "aaConfig", "aaName", "aaEnabled", "animFile", "animPlacement", "animScale",
  "animEnabled", "animAttach"]);
const DO_EFEITO_DA_COPIA = new Set(["fxSustain", "fxAaConfig", "fxAaName", "fxAaPersist", "fxFile", "fxScale"]);
const ordenado = (x) => (Array.isArray(x) ? x.map(ordenado)
  : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, ordenado(x[k])])) : x);
/** O que a ação faz, sem o que a cópia muda (para reconhecer a cópia). */
function assinaturaDaAcao(a) {
  const r = {};
  for (const [k, v] of Object.entries(a ?? {})) {
    if (DA_COPIA.has(k) || k.startsWith("_")) continue;
    r[k] = k === "appliesEffects" && Array.isArray(v)
      ? v.map((e) => Object.fromEntries(Object.entries(e ?? {}).filter(([c]) => !DO_EFEITO_DA_COPIA.has(c))))
      : v;
  }
  return JSON.stringify(ordenado(r));
}
/** `b` é uma cópia de `a` (a Múltipla, a Replicante, o míssil a mais)? */
export const ehCopiaDa = (b, a) => !!a && !!b && assinaturaDaAcao(a) === assinaturaDaAcao(b);

/**
 * Quem dispara cada ação do item (em cadeia ou como ativação prévia): as
 * referências que apontam para o PRÓPRIO item (pelo id, pelo nome, ou sem
 * nenhum dos dois). Map<índice disparado, Set<índice de quem dispara>>.
 */
export function gatilhosDoItem(data) {
  const acoes = data?.system?.actions ?? [];
  const id = String(data?._id ?? "");
  const nome = String(data?.name ?? "").replace(/\|/g, "/");
  const out = new Map();
  acoes.forEach((a, i) => {
    for (const elo of [...(a?.chainActions ?? []), ...(a?.preActivations ?? [])]) {
      if (!elo || elo.enabled === false) continue;
      const r = lerRef(elo.ref);
      if (r.tipo !== "action" || !(r.id ? r.id === id || r.nome === nome : !r.nome || r.nome === nome)) continue;
      if (r.indice === i || !acoes[r.indice]) continue;
      if (!out.has(r.indice)) out.set(r.indice, new Set());
      out.get(r.indice).add(i);
    }
  });
  return out;
}

/**
 * A ação disparada que repetiria a animação de quem a dispara ganha a sua
 * (mutação em `padroes`, as padrões das ações). As cópias ficam com a da
 * original. Também serve às padrões já gravadas (a migração).
 * @returns {number} quantas mudaram
 */
export function distinguirDisparadas(data, padroes, { visualDe = null, existe = chaveSegura, base = "" } = {}) {
  const acoes = data?.system?.actions ?? [];
  const gatilhos = gatilhosDoItem(data);
  const chaveDe = (p) => (p && typeof p === "object" ? p.metaData?.chave ?? null : null);
  let n = 0;
  // Uma cadeia de cadeias (A → B → C): o que B ganhou pode ser o que C tinha.
  for (let passada = 0; passada <= acoes.length; passada++) {
    let mudou = false;
    for (const [ib, de] of gatilhos) {
      const pb = padroes[ib];
      const kb = chaveDe(pb);
      if (!kb || pb.metaData?.cupula) continue;
      const b = acoes[ib];
      // A CÓPIA toca a animação de quem ela copia — também quando aquela
      // ganhou uma própria (uma cadeia de ações iguais: a 1ª, disparada pelo
      // golpe, ganha a sua; a 2ª, cópia da 1ª, toca a mesma, e assim por diante).
      const original = [...de].find((ia) => ehCopiaDa(b, acoes[ia]) && chaveDe(padroes[ia]));
      if (original !== undefined) {
        if (chaveDe(padroes[original]) !== kb) {
          padroes[ib] = JSON.parse(JSON.stringify(padroes[original]));
          mudou = true;
          n++;
        }
        continue;
      }
      const evitar = new Set([...de].map((ia) => chaveDe(padroes[ia])).filter(Boolean));
      if (!evitar.has(kb)) continue;
      let v = null;
      try { v = visualDe?.(b) ?? null; } catch (e) { v = null; }
      const alt = complementoDaAcao(b, { existe, evitar, v });
      if (!alt) continue;
      const nova = entradaAA({ chave: alt.chave, playOn: alt.playOn, size: alt.size, label: data?.name ?? "", nome: alt.nome,
                               semente: `${base}|${ib}|${b?.label ?? ""}`, som: somDaAnimacao(alt.chave, alt.ctx) });
      // O que a padrão anotava além da animação (o visual de área, o mecanismo da armadilha) segue.
      const { origem: _o, automatica: _a, chave: _c, nome: _n, som: _s, arremesso: _r, ...resto } = pb.metaData ?? {};
      Object.assign(nova.metaData, resto);
      padroes[ib] = nova;
      mudou = true;
      n++;
    }
    if (!mudou) break;
  }
  return n;
}

/**
 * Grava as animações PADRÃO nas ações e nos efeitos aplicáveis de um item.
 * Num lugar livre (vazio, ou com a padrão de antes) a padrão vai para o
 * lugar; debaixo de uma animação PUXADA do item ela fica guardada (na nota
 * do módulo), para voltar quando a puxada sair. A caixa "Sem animação", a
 * escolha ●/○ e o "manter enquanto durar" de uma padrão que já estava lá
 * ficam como estavam. O caminho digitado no "Avançado" e o silêncio ficam
 * como estão.
 */
function animarAcoes(data, visualDe, { existe, base, areaDe = null }) {
  const sys = data?.system;
  const out = { acoes: 0, efeitos: 0 };
  if (!sys || !Array.isArray(sys.actions)) return out;
  const nomeDaAcao = `${data.name ?? "Item"} (automática)`;
  // 1) A padrão de cada ação (undefined: o lugar não é do módulo — a casca,
  //    o caminho digitado no "Avançado", o silêncio).
  const padroes = sys.actions.map((a, i) => padraoDaAcao(a, i, { data, visualDe, existe, base, areaDe }));
  // 2) A ação que outra do item dispara (em cadeia, ou antes) não repete a
  //    animação de quem a dispara (sistema de 28/12, 17:22: cada uma toca).
  distinguirDisparadas(data, padroes, { visualDe, existe, base });
  // 3) Grava.
  sys.actions.forEach((a, i) => {
    if (!a || typeof a !== "object") return;
    // A CASCA de uma barreira da 0.28.0 (duas ações) não anima sozinha.
    if (ehCascaDeBarreira(a)) {
      if (ehPadrao(a.aaConfig)) { a.aaConfig = null; a.aaName = ""; }
      return;
    }
    const antes = a.aaConfig;
    if (padroes[i] !== undefined) {
      const padrao = padroes[i];
      if (ehPuxada(antes)) {
        // A puxada manda; a padrão fica guardada debaixo dela.
        a.aaConfig = comNota(antes, { ...notaDe(antes), padrao: padrao ? { config: padrao, nome: nomeDaAcao } : undefined });
      } else if (padrao) {
        a.aaConfig = comNota(padrao, { semAnimacao: semAnimacao(antes) });
        a.aaName = nomeDaAcao;
        if (!ehPadrao(antes)) a.aaEnabled = true;
        out.acoes++;
      } else if (ehPadrao(antes)) {
        a.aaConfig = semAnimacao(antes) ? silencio() : null;
        a.aaName = semAnimacao(antes) ? NOME_DO_SILENCIO : "";
      }
    }
    (a.appliesEffects ?? []).forEach((e, j) => {
      if (!e || typeof e !== "object") return;
      const antesE = e.fxAaConfig;
      if (preenchido(e.fxFile) || ehSilencio(antesE)) return;
      const v = visualDoEfeito(e);
      const chave = v && escolher(v.lista, existe);
      const padrao = chave ? entradaAA({ chave, playOn: "default", size: 1, persistent: true,
                                         // A semente vem do que o efeito é, não do nome dele: o nome é o do
                                         // item (nomes.mjs) e muda com ele — a padrão refeita na mesa tem de
                                         // ser a mesma do compêndio.
                                         label: data.name ?? "", nome: v.nome, semente: `${base}|${i}|${j}|${e.fxType ?? ""}|${e.fxTarget ?? ""}`,
                                         som: somDaAnimacao(chave, { ...(v.ctx ?? {}), persistente: true }) }) : null;
      const nome = v ? `${v.nome} (automática)` : "";
      if (ehPuxada(antesE)) {
        e.fxAaConfig = comNota(antesE, { ...notaDe(antesE), padrao: padrao ? { config: padrao, nome } : undefined });
      } else if (padrao) {
        e.fxAaConfig = comNota(padrao, { semAnimacao: semAnimacao(antesE) });
        e.fxAaName = nome;
        if (!ehPadrao(antesE)) e.fxAaPersist = true;
        out.efeitos++;
      } else if (ehPadrao(antesE)) {
        e.fxAaConfig = semAnimacao(antesE) ? silencio() : null;
        e.fxAaName = semAnimacao(antesE) ? NOME_DO_SILENCIO : "";
      }
    });
  });
  return out;
}

/**
 * Põe animações automáticas numa magia (dados do item, mutação in-place).
 * Ações e efeitos com animação que NÃO é deste módulo (puxada do item, ou
 * caminho digitado no "Avançado") ficam como estão.
 *
 * @param {object} data dados do item (toObject / JSON do compêndio)
 * @param {object} [opcoes]
 * @param {(chave:string)=>boolean} [opcoes.existe] a chave existe no JB2A instalado?
 * @returns {{acoes: number, efeitos: number}} quantas animações ficaram
 */
export function animarMagia(data, { existe = chaveSegura } = {}) {
  const sys = data?.system ?? {};
  const base = data?.flags?.[MODULE_ID]?.receita?.base ?? data?.name ?? "";
  const palavraDe = (a) => String(a._palavra || sys.wordId || "").toLowerCase();
  return animarAcoes(data, (a) => visualDaAcao(a, { palavra: palavraDe(a), base }), {
    existe, base, areaDe: (a) => visualDeArea(a, { palavra: palavraDe(a), base, existe }),
  });
}

/**
 * Acrescenta o visual de ÁREA (pedido de 20/12) às animações automáticas das
 * magias de área que ainda não têm — as do mundo, feitas antes —, sem trocar
 * a animação escolhida. As que você puxou ficam como estão.
 * @returns {number} quantas ações ganharam o visual
 */
export function somarVisuaisDeArea(data, { existe = chaveSegura } = {}) {
  const sys = data?.system;
  if (!sys || !Array.isArray(sys.actions)) return 0;
  const base = data?.flags?.[MODULE_ID]?.receita?.base ?? data?.name ?? "";
  let n = 0;
  for (const a of sys.actions) {
    if (!a || !animacaoAutomatica(a.aaConfig) || a.aaConfig.metaData?.area || a.aaConfig.metaData?.cupula) continue;
    const area = visualDeArea(a, { palavra: String(a._palavra || sys.wordId || "").toLowerCase(), base, existe });
    if (!area) continue;
    a.aaConfig.metaData.area = area;
    n++;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  ARMADILHAS: o que ela faz (pedidos de 22/12 e de 23/12)             */
/*                                                                      */
/*  A animação de uma armadilha mostra o que ELA FAZ — as mandíbulas    */
/*  da boca de lobo, as lanças que saem do chão, os dardos que voam da  */
/*  parede, o pêndulo, o fosso, o gás, a runa —, não só o tipo do dano. */
/*  A janela da Criação de Armadilhas sugere pelo nome, pela descrição  */
/*  e pelo gatilho (e, sem pista, pelo tipo e pelo dano), e deixa       */
/*  escolher. O ELEMENTO do dano dá a cor: a runa de fogo explode em    */
/*  fogo, o virote de raio é elétrico.                                  */
/*                                                                      */
/*  onde: "alvo"     no atingido (as mandíbulas, a rede)                */
/*        "chao"     sai do chão debaixo do atingido (lanças, chamas)   */
/*        "projetil" vem de longe até o atingido (dardos, virote, raio) */
/*        "area"     enche a área da armadilha (gás, esporos, onda)     */
/*        "runa"     o símbolo acende onde ela está; o golpe no         */
/*                   atingido                                           */
/*  No ataque usado pela ficha, o golpe toca no alvo (o projétil sai de */
/*  quem tem a armadilha, se ele tiver token: a besta, o pilar); no     */
/*  mapa, quem toca é armadilhas-mapa.mjs, no lugar certo.              */
/* ------------------------------------------------------------------ */

/** O item é uma armadilha (o equipamento de categoria "Armadilha", ou o da Criação de Armadilhas)? */
export const ehArmadilha = (data) => data?.type === "equipamento"
  && (!!data?.flags?.[MODULE_ID]?.armadilha || /^armadilha\b/i.test(String(data?.system?.category ?? "").trim()));

/**
 * O QUE A ARMADILHA FAZ. `alvo`: o golpe no atingido (no mapa, `mapa` vem
 * antes, quando há); `projetil`: o que voa até ele; `area`: o que enche a
 * área (e `chao`, o chão dela); `runa`: o símbolo onde ela está; `extra`:
 * uma camada a mais no atingido (a poeira). `porElemento` troca a cor pelo
 * dano; `usaElemento`: o golpe é o do elemento (a runa, a explosão, o raio).
 * `som`: o som do PSFX quando o da família da animação não combina (as
 * lanças soam como lança, não como gelo). `palavras`: as pistas no nome, na
 * descrição e no gatilho (sem acento, em minúsculas), na ordem da lista.
 */
export const MECANISMOS_DE_ARMADILHA = {
  mandibulas: {
    nome: "Mandíbulas (boca de lobo)", onde: "alvo",
    palavras: /boca de lobo|mandibula|arcos? de metal|dentad|armadilha de urso|presa de aco/,
    alvo: ["static.creature.bite.01.red"],
  },
  virote: {
    nome: "Virote de besta", onde: "projetil",
    palavras: /\bbesta\b|virote/,
    projetil: ["range.weapon.bolt.physical.orange"],
    alvo: ["static.generic.impact.01.yellow"],
    porElemento: {
      fogo: { projetil: ["range.weapon.bolt.fire.orange"] }, frio: { projetil: ["range.weapon.bolt.cold.blue"] },
      raio: { projetil: ["range.weapon.bolt.lightning.blue"] }, veneno: { projetil: ["range.weapon.bolt.poison.green"] },
    },
  },
  dardos: {
    nome: "Dardos ou flechas disparados", onde: "projetil",
    palavras: /dardo|flecha|\bseta|zarabatana|agulhas? disparad/,
    projetil: ["range.weapon.dart.01.white", "range.weapon.arrow.regular.regular"],
    alvo: ["static.generic.impact.01.yellow"],
    porElemento: {
      fogo: { projetil: ["range.weapon.arrow.fire.orange"] }, frio: { projetil: ["range.weapon.arrow.cold.blue"] },
      raio: { projetil: ["range.weapon.arrow.lightning.blue"] }, veneno: { projetil: ["range.weapon.arrow.poison.green"] },
    },
  },
  raio: {
    nome: "Raio disparado (feixe, laser)", onde: "projetil", usaElemento: true,
    palavras: /laser|feixe|raios? (de )?(energia|arcanos?|magicos?|luz)|disparo de energia/,
    projetil: ["range.generic.energybeam.01.blue"],
    alvo: ["static.generic.impact.01.blue"],
    porElemento: {
      fogo: { projetil: ["range.spell.scorchingray.01.orange"] }, frio: { projetil: ["range.spell.rayoffrost.01.blue"] },
      raio: { projetil: ["range.spell.witchbolt.01.blue"] }, acido: { projetil: ["range.spell.disintegrate.01.green"] },
      veneno: { projetil: ["range.spell.disintegrate.01.green"] }, radiante: { projetil: ["range.spell.guidingbolt.01.yellowblue"] },
      energia: { projetil: ["range.generic.energybeam.01.blue"] },
    },
  },
  eletrico: {
    nome: "Descarga elétrica", onde: "alvo",
    palavras: /eletric|relampag|faisca|descarga|trovao/,
    alvo: ["static.lightning.strike.01.blue", "static.lightning.staticelectricity.01.blue"],
    area: ["static.spell.calllightning.01.blue"],
  },
  lancas: {
    nome: "Lanças ou estacas que saem do chão", onde: "chao", som: "golpeDeLanca",
    // "lança" verbo ("lança uma rede", "lança dardos") não é a lança.
    palavras: /\blancas\b|\blanca\b(?![- ](um|uma|uns|umas|o|a|os|as|dardos?|flechas?|chamas?|fogo|jatos?|redes?|nuvens?|gas|gases|veneno|acido|raios?|feixes?|agulhas?|pedras?)\b)|estaca|espeto|espinho|pontas? afiad|cravos?\b/,
    alvo: ["static.ice.icespikes.01.white", "static.creature.bite.01.red"],
    area: ["static.ice.icespikes.01.white"],
  },
  fosso: {
    nome: "Fosso ou piso falso (a queda)", onde: "chao", abaixo: true, som: "conjurarTerra",
    palavras: /fosso|\bpoco\b|buraco|piso falso|alcapao|\bqueda|despenc/,
    alvo: ["static.impact.groundcrack.01.white", "static.generic.smoke.02.grey"],
    extra: ["static.generic.smoke.02.grey"],
  },
  laminas: {
    nome: "Lâminas ou pêndulos", onde: "alvo", som: "zunidoPesado",
    palavras: /lamina|pendulo|machad|\bserras?\b|foice|\bgume|navalha/,
    alvo: ["static.creature.claw.01.red"],
    mapa: ["melee.generic.slashing.01.orange", "static.creature.claw.01.red"],
  },
  rede: {
    nome: "Rede ou teia", onde: "alvo",
    palavras: /\brede\b|\bteia|\blaco\b/,
    alvo: ["static.spell.web.01.white"],
  },
  esporos: {
    nome: "Esporos ou pólen", onde: "area", som: "nevoaToxica",
    palavras: /esporo|polen|polem|fungo|musgo|cogumel|\bflor(es)?\b/,
    area: ["static.spell.sleep.01.yellow", "static.spell.sleep.01.pink", "static.leaves.outburst.01.pink"],
    alvo: ["static.impact.poison.01.green", "static.conditions.poison.03.darkgreen"],
  },
  gas: {
    nome: "Gás ou nuvem", onde: "area",
    palavras: /\bgas\b|gases|nevoa|fumaca|vapor|nuvem|miasma/,
    area: ["templatefx.circle.poison.01.darkgreen", "static.spell.fogcloud.02.green"],
    alvo: ["static.impact.poison.01.green", "static.conditions.poison.03.darkgreen"],
    porElemento: {
      fogo: { area: ["static.fire.groundcrack.01.orange"], alvo: ELEMENTOS.fogo.toque },
      frio: { area: ["static.spell.sleetstorm.01.blue"], alvo: ELEMENTOS.frio.toque },
      acido: { alvo: ELEMENTOS.acido.toque },
      necrotico: { area: ["static.spell.fogcloud.01.white"], alvo: ELEMENTOS.necrotico.toque },
      psiquico: { area: ["static.spell.fogcloud.01.white"], alvo: ELEMENTOS.psiquico.toque },
    },
  },
  runa: {
    nome: "Runa, símbolo ou marca mágica", onde: "runa", usaElemento: true,
    palavras: /runa|simbolo|glifo|\bmarca\b|inscric|\bselo\b|circulo magico|gravura/,
    runa: ["static.magicsign.evocation.runecomplete.red", "templatefx.circle.runes.01.orange"],
    alvo: ["static.generic.impact.01.blue"],
    porElemento: {
      necrotico: { runa: ["static.magicsign.necromancy.runecomplete.green"] },
      psiquico: { runa: ["static.magicsign.enchantment.02.pink"] },
      radiante: { runa: ["static.magicsign.abjuration.runecomplete.blue"] },
      frio: { runa: ["static.magicsign.abjuration.runecomplete.blue"] },
    },
  },
  chamas: {
    nome: "Chamas ou jato de fogo", onde: "chao",
    palavras: /\bchamas?\b|fogo|labareda|\boleo\b|brasa|\blava\b|incendi|queima/,
    alvo: ["static.trap.fire.single.orange"],
    area: ["static.fire.groundcrack.01.orange", "static.trap.fire.double.orange"],
  },
  gelo: {
    nome: "Gelo", onde: "chao",
    palavras: /\bgelo|geada|congel|\bneve\b|gelad/,
    alvo: ["static.impact.frost.01.white", "static.ice.icespikes.01.white"],
    area: ["static.ice.icespikes.01.white"],
    chao: ["static.impact.groundcrack.frost.blue", "templatefx.circle.snowflakes.01.blue"],
  },
  acido: {
    nome: "Ácido", onde: "alvo",
    palavras: /acido|corros/,
    alvo: ["static.liquid.splash.01.green", "static.energy.strands.01.green"],
    area: ["static.spell.fireball.explode.darkgreen", "static.energy.strands.01.green"],
  },
  onda: {
    nome: "Onda de força", onde: "area",
    palavras: /\bonda|cinetic|empurr|impulso/,
    area: ["static.generic.outpulse.02.whiteblue", "static.spell.thunderwave.center.blue"],
    alvo: ["static.spell.thunderwave.mid.blue"],
    porElemento: {
      sonico: { area: ["templatefx.circle.shatter.01.blue"], alvo: ["static.spell.shatter.01.blue"] },
      psiquico: { area: ["static.generic.outpulse.01.purplepink"], alvo: ELEMENTOS.psiquico.toque },
    },
  },
  vinhas: {
    nome: "Raízes ou vinhas", onde: "chao",
    palavras: /\braiz|raizes|vinha|\bcipos?\b|\bplanta|galho|espinheiro/,
    alvo: ["static.spell.entangle.01.green"],
    area: ["static.spell.entangle.01.green"],
  },
  explosao: {
    nome: "Explosão", onde: "area", usaElemento: true,
    palavras: /explo[sd]|barril|polvora|detona/,
    area: ["static.spell.fireball.explode.orange", "static.generic.explosion.01.orange"],
    alvo: ["static.generic.explosion.01.orange"],
  },
  pedras: {
    nome: "Pedras ou teto que desaba", onde: "alvo",
    palavras: /pedra|rocha|pedregulho|\bteto|desab|desmoron|avalanche|tronco|arvore|barranco|bola de ferro/,
    alvo: ["static.generic.boulderimpact.01.white", "static.generic.impact.01.orange"],
    extra: ["static.generic.smoke.02.grey"],
    area: ["static.generic.boulderimpact.01.white", "static.spell.shatter.01.blue"],
  },
  gatilho: {
    nome: "Só o gatilho (sem golpe)", onde: "alvo",
    palavras: /alarme|\bsinos?\b|apito/,
    alvo: ["static.generic.impact.01.blue"],
  },
};

/** Os mecanismos na ordem da janela (e das pistas). */
export const ORDEM_DOS_MECANISMOS = Object.keys(MECANISMOS_DE_ARMADILHA);

const textoDaReceita = (r) => semAcento([r?.nome, r?.descricao, r?.gatilho].filter(Boolean).join(" · "));

/**
 * O mecanismo que o texto da armadilha sugere (o nome, a descrição, o
 * gatilho) — ou, sem pista, pelo tipo e pelo dano.
 * @returns {{id: string, pista: string}} pista: "texto" ou "tipo"
 */
export function sugestaoDeMecanismo(receita) {
  const t = textoDaReceita(receita);
  if (t) for (const id of ORDEM_DOS_MECANISMOS) if (MECANISMOS_DE_ARMADILHA[id].palavras?.test(t)) return { id, pista: "texto" };
  const dt = String(receita?.dano ?? "");
  // Sem o tipo (o equipamento "Armadilha" feito à mão): o dano físico é de mecanismo.
  const tipo = receita?.tipo ?? (["perfuracao", "corte", "concussao"].includes(dt) ? "mecanica" : "magica");
  let id;
  if (!dt) id = "gatilho";
  else if (tipo === "mecanica") id = { perfuracao: "lancas", corte: "laminas", concussao: "pedras" }[dt] ?? "lancas";
  else if (tipo === "natural") {
    id = { veneno: "esporos", acido: "acido", fogo: "chamas", frio: "gelo", raio: "eletrico", sonico: "onda", concussao: "pedras",
           corte: "vinhas", perfuracao: "vinhas" }[dt] ?? "pedras";
  } else id = { veneno: "gas", sonico: "onda", concussao: "onda", raio: "eletrico", frio: "gelo" }[dt] ?? "runa";
  return { id, pista: "tipo" };
}

/** O mecanismo da armadilha: o escolhido na janela, ou o sugerido. */
export function mecanismoDaArmadilha(receita) {
  const escolhido = String(receita?.animacao ?? "");
  return MECANISMOS_DE_ARMADILHA[escolhido] ? escolhido : sugestaoDeMecanismo(receita).id;
}

/**
 * As chaves de uma parte do mecanismo ("alvo", "projetil", "area", "chao",
 * "runa", "extra", "mapa"), com o elemento do dano: primeiro a cor do
 * elemento, depois o golpe do elemento (quando o mecanismo usa), depois o do
 * próprio mecanismo.
 */
export function chavesDoMecanismo(id, dano, parte) {
  const m = MECANISMOS_DE_ARMADILHA[id] ?? MECANISMOS_DE_ARMADILHA.gatilho;
  const dt = String(dano ?? "");
  const out = [...(m.porElemento?.[dt]?.[parte] ?? [])];
  if (m.usaElemento && dt) {
    const doElemento = { alvo: ELEMENTOS[dt]?.toque, projetil: ELEMENTOS[dt]?.projetil, area: AREA_POR_ELEMENTO[dt]?.impacto }[parte];
    out.push(...(doElemento ?? []));
  }
  if (parte === "mapa") out.push(...(m.mapa ?? []), ...(m.alvo ?? []));
  else out.push(...(m[parte] ?? []));
  return [...new Set(out)];
}

/**
 * O visual do ataque de uma armadilha, como o Automated Animations o toca
 * pela ficha: no alvo atingido — ou, no que voa, o projétil (de quem tem a
 * armadilha, se ele tiver token na cena). Null nas rolagens contra a
 * dificuldade (preparar, desarmar, colocar no mapa).
 */
/** A receita para escolher o mecanismo, com o dano da ação quando ela não diz. */
const comDano = (receita, dt) => (receita ? { ...receita, dano: receita.dano ?? dt } : { dano: dt });

export function visualDaArmadilha(a, receita = null) {
  if (!a?.canRoll) return null;
  const dt = String(a.damageType ?? "");
  const id = mecanismoDaArmadilha(comDano(receita, dt));
  const m = MECANISMOS_DE_ARMADILHA[id];
  const lista = m.onde === "projetil" ? chavesDoMecanismo(id, dt, "projetil") : chavesDoMecanismo(id, dt, "alvo");
  return { nome: m.nome, lista, playOn: "default", size: 1, meta: { mecanismo: id },
           ctx: { elem: dt || undefined, ...(m.som ? { som: m.som } : {}) } };
}

/** O visual de área do ataque de uma armadilha em círculo: o mecanismo do tamanho dela (e o chão), sem projétil. */
export function visualDeAreaDaArmadilha(a, receita = null, { existe = chaveSegura } = {}) {
  if (!a?.canRoll || a.targetMode !== "area") return null;
  const dt = String(a.damageType ?? "");
  const id = mecanismoDaArmadilha(comDano(receita, dt));
  const lista = chavesDoMecanismo(id, dt, "area");
  const impacto = escolher(lista.length ? lista : chavesDoMecanismo(id, dt, "alvo"), existe);
  if (!impacto) return null;
  const out = { forma: "circulo", impacto };
  const chaoDoMecanismo = chavesDoMecanismo(id, dt, "chao");
  const chao = chaoDoMecanismo.length ? escolher(chaoDoMecanismo, existe)
    : (AREA_POR_ELEMENTO[dt]?.chao ? escolher(AREA_POR_ELEMENTO[dt].chao, existe) : null);
  if (chao) out.chao = chao;
  if (a.persistArea) { out.persistente = true; out.rotulo = String(a.label ?? ""); }
  return out;
}

/* ------------------------------------------------------------------ */
/*  VENENOS (Criação de Venenos, pedido de 23/12)                       */
/*                                                                      */
/*  As ações do equipamento de veneno: o frasco arremessado (o de       */
/*  contato voa até o alvo; o de inalação voa até onde quebra e vira    */
/*  uma nuvem do tamanho da área). O visual enquanto ele age é o do     */
/*  próprio efeito (o dano contínuo de veneno, persistente). A aplicação */
/*  na arma e o veneno pegando, quem toca é venenos-mesa.mjs.           */
/* ------------------------------------------------------------------ */

/** O item é um veneno (o equipamento de categoria "Veneno", ou o da Criação de Venenos)? */
export const ehVeneno = (data) => data?.type === "equipamento"
  && (!!data?.flags?.[MODULE_ID]?.veneno || /^veneno\b/i.test(String(data?.system?.category ?? "").trim()));

/**
 * As animações do veneno, em cada momento:
 *   frasco     o frasco que voa (do arremessador ao alvo, ou ao centro da nuvem)
 *   respingo   o frasco quebrando em quem ele acertou
 *   nuvem      a nuvem da inalação, do tamanho da área
 *   aplicar    o veneno escorrendo na arma, em quem o aplica
 *   pegou      o veneno pegando em quem falhou no Vigor
 *   envenenado o visual no token enquanto o veneno age
 */
export const VISUAIS_DO_VENENO = {
  frasco: ["range.weapon.flask.03.green", "range.generic.poison.01.greenyellow", "range.weapon.flask.01.orange"],
  respingo: ["static.liquid.splash.01.green", "static.shrapnel.flask.01.white"],
  nuvem: ["templatefx.circle.fogcloud.02.green", "templatefx.circle.poison.01.darkgreen"],
  aplicar: ["static.conditions.drop.02.green", "static.liquid.blob.01.green", "static.generic.ui.poison.darkgreen"],
  pegou: ["static.impact.poison.01.green", "static.conditions.poison.03.darkgreen"],
  envenenado: ["static.conditions.poison.01.darkgreen", "static.conditions.poison.02.darkgreen"],
};

/** O visual de uma ação do veneno: o frasco do arremesso (o resto não tem animação própria). */
export function visualDoVeneno(a) {
  const r = String(a?.label ?? "");
  // Aplicar na arma (o encantamento do sistema, em você mesmo): o veneno escorrendo.
  if (/^Aplicar na arma/.test(r)) return { nome: "Veneno na arma", lista: VISUAIS_DO_VENENO.aplicar, playOn: "default", size: 1, ctx: { som: "rolha" } };
  if (!/^Arremessar o frasco/.test(r)) return null;
  if (a.targetMode === "area") return { nome: "Nuvem de veneno", lista: VISUAIS_DO_VENENO.nuvem, playOn: "default", size: 1, ctx: { som: "nevoaToxica" } };
  return { nome: "Frasco de veneno", lista: VISUAIS_DO_VENENO.frasco, playOn: "default", size: 1, ctx: { som: "respingoAcido" } };
}

/** O visual de área da nuvem: o frasco voa até o centro e a nuvem enche a área. */
export function visualDeAreaDoVeneno(a, { existe = chaveSegura } = {}) {
  if (a?.targetMode !== "area" || !/^Arremessar o frasco/.test(String(a.label ?? ""))) return null;
  const impacto = escolher(VISUAIS_DO_VENENO.nuvem, existe);
  if (!impacto) return null;
  const out = { forma: "circulo", impacto };
  const projetil = escolher(VISUAIS_DO_VENENO.frasco, existe);
  if (projetil) out.projetil = projetil;
  return out;
}

/**
 * O visual PERSISTENTE de um efeito que o módulo grava direto numa ficha
 * (a condição que o veneno causa, o dano contínuo): o mesmo que a ação
 * daria a ele. `e` como um efeito aplicável ({fxType: "condition", fxTarget,
 * tickType}). Null = sem visual.
 * @returns {{fxAaConfig: object, fxAaName: string}|null}
 */
export function visualPersistente(e, { existe = chaveSegura, label = "", semente = "" } = {}) {
  const v = visualDoEfeito(e);
  const chave = v && escolher(v.lista, existe);
  if (!chave) return null;
  return {
    fxAaConfig: entradaAA({ chave, playOn: "default", size: 1, persistent: true, label, nome: v.nome, semente: `${semente}|${chave}`,
                            som: somDaAnimacao(chave, { ...(v.ctx ?? {}), persistente: true }) }),
    fxAaName: `${v.nome} (automática)`,
  };
}

/** O visual do envenenado: o veneno agindo no token, enquanto não for anulado. */
export function visualDoEnvenenado({ existe = chaveSegura, label = "", semente = "" } = {}) {
  const chave = escolher(VISUAIS_DO_VENENO.envenenado, existe);
  if (!chave) return null;
  return {
    fxAaConfig: entradaAA({ chave, playOn: "default", size: 1, persistent: true, label, nome: "Envenenado", semente: `${semente}|${chave}`,
                            som: somDaAnimacao(chave, { persistente: true }) }),
    fxAaName: "Envenenado (automática)",
  };
}

/**
 * Põe animações automáticas em qualquer item do Ligeia: magia, arma,
 * habilidade, traço, complicação, armadilha, veneno... (dados do item,
 * mutação in-place).
 * @returns {{acoes: number, efeitos: number}}
 */
export function animarItem(data, { existe = chaveSegura } = {}) {
  if (data?.type === "magia") return animarMagia(data, { existe });
  if (ehVeneno(data)) {
    return animarAcoes(data, (a) => visualDoVeneno(a), { existe, base: data?.name ?? "", areaDe: (a) => visualDeAreaDoVeneno(a, { existe }) });
  }
  if (ehArmadilha(data)) {
    // A da Criação de Armadilhas traz a receita; a feita à mão, o nome e a descrição.
    const receita = data?.flags?.[MODULE_ID]?.armadilha
      ?? { nome: data?.name ?? "", descricao: String(data?.system?.description ?? "").replace(/<[^>]+>/g, " ") };
    return animarAcoes(data, (a) => visualDaArmadilha(a, receita), { existe, base: data?.name ?? "",
                                                                    areaDe: (a) => visualDeAreaDaArmadilha(a, receita, { existe }) });
  }
  return animarAcoes(data, (a) => visualDeItem(a, data), { existe, base: data?.name ?? "" });
}

/**
 * Animações de um item ENCANTADO (Encantamento de Itens): as ações que as
 * propriedades criaram vêm marcadas com a palavra arcana (`_palavra`) e
 * animam como as magias daquela palavra — o brilho de proteção ao ativar,
 * a bomba de ácido, a aura de chamas. Os ataques da arma (inclusive as
 * versões ✦ com a propriedade) e o resto do item animam como item.
 * @returns {{acoes: number, efeitos: number}}
 */
export function animarItemEncantado(data, { existe = chaveSegura } = {}) {
  const base = data?.name ?? "";
  // A propriedade pelo rótulo da ação ("✦ Senhor dos Ventos — …", "✦ Ativar
  // Pedra (…)"): a que tem visual próprio (água, vento, terra) usa o dele.
  const daPropriedade = (a) => {
    const nome = semAcento(String(a.label ?? "").match(/^✦ (?:Ativar )?([^—(]+?)\s*(?:—|\(|$)/)?.[1] ?? "");
    return VISUAL_POR_MAGIA[nome] ? nome : null;
  };
  return animarAcoes(data, (a) => (a._palavra && !a.isWeapon)
    ? visualDaAcao(a, { palavra: String(a._palavra).toLowerCase(), base, visual: daPropriedade(a) })
    : visualDeItem(a, data), { existe, base });
}

/** O visual das ações de um item já gravado, pelas mesmas regras de animarItem (e a base da semente). */
function visualDoItemGravado(data) {
  if (data?.type === "magia") {
    const base = data?.flags?.[MODULE_ID]?.receita?.base ?? data?.name ?? "";
    const palavra = String(data?.system?.wordId || "").toLowerCase();
    return { base, visualDe: (a) => visualDaAcao(a, { palavra, base }) };
  }
  const base = data?.name ?? "";
  if (ehVeneno(data)) return { base, visualDe: (a) => visualDoVeneno(a) };
  if (ehArmadilha(data)) {
    const receita = data?.flags?.[MODULE_ID]?.armadilha
      ?? { nome: data?.name ?? "", descricao: String(data?.system?.description ?? "").replace(/<[^>]+>/g, " ") };
    return { base, visualDe: (a) => visualDaArmadilha(a, receita) };
  }
  return { base, visualDe: (a) => visualDeItem(a, data) };
}

/**
 * As padrões JÁ GRAVADAS de um item (a migração da 0.55.0): a ação disparada
 * que repete a animação de quem a dispara ganha a sua (distinguirDisparadas)
 * — a padrão no lugar e a guardada debaixo de uma animação puxada. A caixa
 * "Sem animação", o ●/○ e as puxadas ficam como estão. Mutação in-place.
 * @returns {number} quantas mudaram
 */
export function distinguirCadeiasGravadas(data, { existe = chaveSegura } = {}) {
  const acoes = data?.system?.actions;
  if (!Array.isArray(acoes) || !gatilhosDoItem(data).size) return 0;
  const padroes = acoes.map((a) => (ehPadrao(a?.aaConfig) ? semNota(a.aaConfig) : padraoGuardado(a?.aaConfig)?.config ?? null));
  const antes = padroes.slice();
  const { base, visualDe } = visualDoItemGravado(data);
  const n = distinguirDisparadas(data, padroes, { visualDe, existe, base });
  if (!n) return 0;
  acoes.forEach((a, i) => {
    if (padroes[i] === antes[i] || !padroes[i]) return;
    const nota = notaDe(a.aaConfig);
    if (ehPadrao(a.aaConfig)) a.aaConfig = comNota(padroes[i], nota);
    else a.aaConfig = comNota(a.aaConfig, { ...nota, padrao: { ...(nota?.padrao ?? {}), config: padroes[i] } });
  });
  return n;
}

/**
 * Põe o som nas animações automáticas que vieram de uma versão sem som: a
 * animação fica a mesma — só o som entra, escolhido pelo mesmo caminho (a
 * animação gravada e o que a ação faz). As puxadas à mão não mudam, e a que
 * já tem som também não. Mutação in-place nos dados do item.
 * @returns {number} quantas animações ganharam som
 */
export function somarSonsAutomaticos(data) {
  const sys = data?.system;
  if (!sys || !Array.isArray(sys.actions)) return 0;
  const base = data?.flags?.[MODULE_ID]?.receita?.base ?? data?.name ?? "";
  const visualDe = data?.type === "magia"
    ? (a) => visualDaAcao(a, { palavra: String(a._palavra || sys.wordId || "").toLowerCase(), base })
    : (a) => visualDeItem(a, data);
  const semSom = (cfg) => animacaoAutomatica(cfg) && !cfg.metaData?.som && !!cfg.metaData?.chave;
  let n = 0;
  for (const a of sys.actions) {
    if (!a || typeof a !== "object") continue;
    const cfg = a.aaConfig;
    if (semSom(cfg)) {
      let v = null;
      try { v = visualDe(a); } catch (e) { v = null; }
      const som = somDaAnimacao(cfg.metaData.chave, contextoDoSom(a, v));
      if (som) {
        cfg.primary = { ...(cfg.primary ?? {}), sound: somAA(som) };
        cfg.metaData = { ...cfg.metaData, som: marcaDoSom(som) };
        if (cfg.meleeSwitch && cfg.metaData.arremesso) {
          cfg.meleeSwitch = { ...cfg.meleeSwitch, sound: somAA(somDaAnimacao(cfg.metaData.arremesso, { origem: "item" })) };
        }
        n++;
      }
    }
    for (const e of a.appliesEffects ?? []) {
      const fx = e?.fxAaConfig;
      if (!semSom(fx)) continue;
      const v = visualDoEfeito(e);
      const som = somDaAnimacao(fx.metaData.chave, { ...(v?.ctx ?? {}), persistente: true });
      if (!som) continue;
      fx.primary = { ...(fx.primary ?? {}), sound: somAA(som) };
      fx.metaData = { ...fx.metaData, som: marcaDoSom(som) };
      n++;
    }
  }
  return n;
}

/**
 * Tira as animações automáticas (deste módulo) de um item — mutação
 * in-place nos dados do item. As que você puxou ficam.
 * @returns {number} quantas foram removidas
 */
export function limparAnimacoesAutomaticas(data) {
  let n = 0;
  for (const a of data?.system?.actions ?? []) {
    if (animacaoAutomatica(a?.aaConfig)) { a.aaConfig = null; a.aaName = ""; n++; }
    for (const e of a?.appliesEffects ?? []) {
      if (animacaoAutomatica(e?.fxAaConfig)) { e.fxAaConfig = null; e.fxAaName = ""; n++; }
    }
  }
  return n;
}

/** Quantas animações automáticas (deste módulo) a magia tem. */
export function contarAnimacoesAutomaticas(data) {
  let n = 0;
  for (const a of data?.system?.actions ?? []) {
    if (animacaoAutomatica(a?.aaConfig)) n++;
    for (const e of a?.appliesEffects ?? []) if (animacaoAutomatica(e?.fxAaConfig)) n++;
  }
  return n;
}

/** Os sons que as regras deste arquivo pedem pelo nome (para os testes). */
export function sonsDasRegras() {
  const ids = new Set(["dadiva", "beber", "rolha", ...Object.values(SOM_DO_ITEM), ...Object.values(SOPRO_SOM)]);
  for (const regras of Object.values(POR_ITEM)) for (const r of regras) {
    if (r.som) ids.add(r.som);
    for (const v of Object.values(r.porElementoSom ?? {})) ids.add(v);
  }
  for (const v of Object.values(SOM_POR_MAGIA)) {
    if (typeof v === "string") ids.add(v); else for (const x of v) ids.add(x.som);
  }
  return ids;
}

/**
 * Todas as listas de chaves das tabelas (para os testes). Sem `comOpcionais`,
 * deixa de fora as de arremesso: sem uma delas, o golpe simplesmente vai até
 * o alvo, então elas não precisam de plano B no JB2A gratuito.
 */
export function chavesDasTabelas({ comOpcionais = true } = {}) {
  const listas = [];
  for (const E of Object.values(ELEMENTOS)) listas.push(E.projetil, E.toque, E.area, E.aura, E.continuo);
  for (const T of Object.values(TEMAS)) listas.push(T.projetil, T.alvo, T.area, T.aura, T.emSi);
  listas.push(GENERICO.projetil, GENERICO.alvo, GENERICO.area, GENERICO.aura);
  for (const B of Object.values(BENEFICIOS)) listas.push(B.chaves);
  for (const C of Object.values(CONDICOES)) listas.push(C.chaves);
  listas.push(CONTINUO_GENERICO.chaves, TELEPORTE.chaves, INVOCACAO.chaves);
  for (const A of Object.values(APARICAO_POR_PALAVRA)) listas.push(A.chaves);
  for (const porElem of Object.values(POR_MAGIA)) {
    for (const porForma of Object.values(porElem)) listas.push(...Object.values(porForma));
  }
  for (const V of Object.values(VISUAL_POR_MAGIA)) listas.push(V.chaves);
  // O visual de área (pedido de 20/12) e a cúpula da barreira.
  for (const V of Object.values(AREA_POR_ELEMENTO)) listas.push(V.projetil, V.impacto, V.chao, V.aura, V.cone, V.linha);
  listas.push(CUPULA_DA_BARREIRA.chaves);
  // Os venenos (pedido de 23/12).
  listas.push(...Object.values(VISUAIS_DO_VENENO));
  // As armadilhas: o que cada uma faz (pedidos de 22/12 e de 23/12).
  for (const M of Object.values(MECANISMOS_DE_ARMADILHA)) {
    for (const parte of ["alvo", "projetil", "area", "chao", "runa", "extra", "mapa"]) if (M[parte]) listas.push(M[parte]);
    // A cor do elemento é opcional: sem ela no JB2A da mesa, vale a lista do próprio mecanismo.
    if (comOpcionais) for (const porParte of Object.values(M.porElemento ?? {})) listas.push(...Object.values(porParte));
  }
  for (const A of [...Object.values(ARMAS), ...POR_TIPAGEM.map(([, x]) => x), ...Object.values(POR_DANO)]) {
    listas.push(A.golpe, A.tiro, A.marcial);
    if (comOpcionais) listas.push(A.arremesso);
  }
  for (const regras of Object.values(POR_ITEM)) {
    for (const r of regras) {
      listas.push(r.chaves);
      if (r.porElemento) listas.push(...Object.values(r.porElemento));
    }
  }
  listas.push(...Object.values(ICONES_CONDICAO), ICONE_SANGRAMENTO, ["static.generic.ui.poison.darkgreen"],
              IMPACTO.chaves, CURA_FISICA.chaves);
  // A ação disparada com a sua animação (sistema de 28/12, 17:22).
  for (const C of Object.values(COMPLEMENTOS)) listas.push(C.chaves);
  listas.push(COMPLEMENTO_GERAL);
  return listas.filter(Array.isArray);
}

/* ------------------------------------------------------------------ */
/*  Aparição: o visual na criatura invocada, assim que ela entra       */
/* ------------------------------------------------------------------ */
/*
 * A criatura que a Invocar (krucigon) traz chega como num Passo Nebuloso: a
 * névoa do Misty Step (JB2A) cobre o token assim que ele aparece no mapa. A
 * chave é a da CHEGADA (02 — a 01 é a da partida, a do Teletransporte), com a
 * 01 de reserva; as duas estão no JB2A gratuito. Vale pela palavra principal
 * da magia: a Invocar do compêndio, a do mundo e as magias criadas dela.
 *
 * Não fica guardada no item: quem toca é o gancho de criação do token
 * (invocacao.mjs), e só com a animação PADRÃO da ação valendo — ●/○ e
 * "Sem animação", na ficha do item, a desligam junto, e com uma animação
 * puxada do item na ação ela não toca.
 */
export const APARICAO_POR_PALAVRA = {
  krucigon: {
    nome: "Passo Nebuloso",
    chaves: ["static.spell.mistystep.02.blue", "static.spell.mistystep.01.blue"],
    // Os mesmos arquivos pelo caminho do próprio JB2A (sem o Automated Animations).
    jb2a: ["jb2a.misty_step.02.blue", "jb2a.misty_step.01.blue"],
    // Do tamanho do token: a névoa passa um pouco das bordas.
    escala: 1.75,
    // O som da névoa chegando (sons.mjs).
    som: "nevoaChega",
  },
};

/** A casca de uma barreira: a área-barreira que não rola (a rolagem é a de quem a ergue). */
/**
 * A ação de BARREIRA de verdade (sistema de 20/12): área que fica, com a
 * rolagem que vira a barreira. A animação dela é a cúpula (barreiras.mjs).
 */
export function ehBarreiraQueRola(a) {
  return !!a?.isBarrier && !!a.persistArea && !!a.canRoll && ["area", "aura", "cone", "line", "lineCustom"].includes(a.targetMode);
}

/** A cúpula da barreira, na ação (a mesma Antilife Shell que barreiras.mjs desenha do tamanho da área). */
export const CUPULA_DA_BARREIRA = { nome: "Cúpula da barreira", chaves: ["static.spell.antilifeshell.01.blue", "static.shieldspell.loop.01.blue"] };

/** A CASCA de uma barreira da 0.28.0 (a ação-barreira sem rolagem, que a migração tira). */
export function ehCascaDeBarreira(a) {
  return !!a?.isBarrier && !!a.persistArea && !a.canRoll && !a.vsDifficulty;
}

/** A ação tem animação ligada — a puxada (ou automática) ou a do Sequencer? */
export function acaoAnimada(a) {
  if (!a || typeof a !== "object") return false;
  return (a.aaEnabled !== false && temConfig(a.aaConfig)) || (a.animEnabled !== false && preenchido(a.animFile));
}

/**
 * O visual que cobre a criatura invocada quando ela aparece — ou null. Só
 * numa ação que invoca criaturas, com a animação PADRÃO dela valendo (com
 * uma puxada, ou a caixa "Sem animação", ele não toca), pela palavra
 * principal da magia.
 */
export function aparicaoDaInvocacao(item, acao) {
  if (!acao || !(acao.summons ?? []).some((x) => x && x.enabled !== false)) return null;
  if (!padraoAtivo(acao)) return null;
  return APARICAO_POR_PALAVRA[String(item?.system?.wordId ?? "").trim().toLowerCase()] ?? null;
}

/** Os caminhos do Sequencer a tentar, em ordem: os do Automated Animations, depois os do JB2A. */
export function caminhosDaAparicao(ap) {
  return [...(ap?.chaves ?? []).map((c) => `autoanimations.${c}`), ...(ap?.jb2a ?? [])];
}
