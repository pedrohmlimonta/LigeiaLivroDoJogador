/**
 * LIGEIA — SONS DAS ANIMAÇÕES (Livro do Jogador)
 * ===========================================================================
 * Cada animação automática (animacoes.mjs) leva um som do PSFX — Peri's Sound
 * Effects, a biblioteca de efeitos sonoros feita para as animações do JB2A —
 * que acompanha O QUE se vê e O QUE a ação faz:
 *
 *   - a animação manda primeiro: o Fire Bolt do JB2A toca o Fire Bolt do
 *     PSFX, a explosão da Fireball a explosão, o Cure Wounds o Cure Wounds,
 *     o círculo de conjuração o círculo de conjuração;
 *   - o efeito refina quando a mesma animação serve a coisas diferentes: o
 *     projétil verde do Fire Bolt é ácido (o respingo do Acid Splash), o pulso
 *     de uma emanação de Cinese é uma rajada de vento, o de Psíquico são
 *     sussurros dissonantes; a espada de uma arma flamejante zune em chamas;
 *   - o jeito como o efeito sai também conta: o projétil toca a versão do som
 *     feita para a DISTÂNCIA do alvo (05, 15, 30, 60 ou 90 pés — o mesmo corte
 *     que o Sequencer usa para escolher o vídeo), escolhida na hora de tocar;
 *     a condição que fica no token soa uma vez, um instante depois do golpe; a
 *     teleportação soa a névoa sumindo e voltando; a criatura invocada chega
 *     com a névoa da chegada.
 *
 * ONDE FICA: no próprio registro da animação automática — primary.sound do
 * Automated Animations (o "Sound" da janela dele), com metaData.som dizendo
 * qual é. Então ele sai junto com a animação (●/○ desliga, ✕ remove, "limpar
 * animações" tira), segue o volume da ação e o geral da ficha (sistema de
 * 14/12) e pode ser trocado à mão na janela do Automated Animations.
 *
 * O PSFX registra os sons na base do Sequencer ("psfx.…"). Sem ele instalado,
 * ou com a configuração "Sons do PSFX nas animações automáticas" desligada, o
 * som é desligado na hora de tocar — nada some do item.
 *
 * Os volumes abaixo igualam o PSFX: cada um põe o pico do som perto do mesmo
 * nível (medido nos arquivos da 0.20.0), para nenhum efeito estourar sobre os
 * outros. Os caminhos são conferidos pelos testes contra o catálogo em
 * scripts/psfx-caminhos.json.
 *
 * As funções de escolha não usam nada do Foundry (o gerador do compêndio, em
 * Node, usa as mesmas); só o gancho do fim do arquivo fala com o Foundry.
 */

export const MODULE_ID = "ligeia-livro-do-jogador";
/** A versão do PSFX conferida (a mais nova; os sons de antes da 0.16 são quase todos). */
export const PSFX_VERSAO = "0.20.0";

/* ------------------------------------------------------------------ */
/*  Os sons                                                            */
/*   caminho    na base do Sequencer (registrada pelo PSFX)            */
/*   distancia  há uma versão por distância (.05ft … .90ft)            */
/*   volume     para todos soarem por igual (0 a 1)                    */
/*   desde      a versão do PSFX que trouxe o som, quando é das novas  */
/* ------------------------------------------------------------------ */
export const SONS = {
  rajadaDeFogo: { caminho: "psfx.cantrips.fire-bolt.v1", distancia: true, volume: 0.56 }, // Fire Bolt: o disparo, o voo e o impacto
  raioArdente: { caminho: "psfx.2nd-level-spells.scorching-ray.v1", distancia: true, volume: 0.49 }, // Scorching Ray
  respingoAcido: { caminho: "psfx.cantrips.acid-splash.v1", distancia: true, volume: 0.72 }, // Acid Splash: o glóbulo e o respingo
  misseisMagicos: { caminho: "psfx.1st-level-spells.magic-missile.v1", distancia: true, volume: 0.78 }, // Magic Missile
  flecha: { caminho: "psfx.ranged-weapons.longbow.v1", distancia: true, volume: 1.0 }, // Arco longo: corda, voo e impacto
  filamentos: { caminho: "psfx.ranged-magic.generic.energy-strands.001", distancia: true, volume: 1.0, desde: "0.16.0" }, // Filamentos de energia
  misselArcano: { caminho: "psfx.ranged-magic.generic.missile.complete.001", distancia: true, volume: 0.89 }, // Míssil mágico genérico, com o impacto
  projetilArcano: { caminho: "psfx.ranged-magic.generic.projectile.ranged.001", distancia: true, volume: 1.0 }, // Projétil mágico genérico
  rajadaMistica: { caminho: "psfx.cantrips.eldritch-blast.v1", volume: 0.77 }, // Eldritch Blast
  raioDeGelo: { caminho: "psfx.cantrips.ray-of-frost", volume: 0.72 }, // Ray of Frost (v1/v2)
  feixe: { caminho: "psfx.ranged-magic.generic.beam.001", volume: 0.75 }, // Feixe de energia
  relampago: { caminho: "psfx.3rd-level-spells.call-lightning.v1.secondary", volume: 1.0 }, // Descarga de raio
  tiro: { caminho: "psfx.ranged-weapons.guns.single-fire.revolver", volume: 1.0 }, // Disparo de arma de fogo
  impactoFogo: { caminho: "psfx.impacts.magicaleffects.fire", volume: 0.98 },
  impactoFrio: { caminho: "psfx.impacts.magicaleffects.cold", volume: 1.0 },
  impactoRaio: { caminho: "psfx.impacts.magicaleffects.lightning", volume: 1.0 },
  impactoNecrotico: { caminho: "psfx.impacts.magicaleffects.necrotic", volume: 1.0 },
  impactoPsiquico: { caminho: "psfx.impacts.magicaleffects.psychic", volume: 1.0 },
  impactoArcano: { caminho: "psfx.impacts.magicaleffects.generic.002.001", volume: 1.0 },
  pancada: { caminho: "psfx.impacts.bludgeoning.v1", volume: 0.8 }, // Impacto de concussão
  talho: { caminho: "psfx.impacts.slashing.v1", volume: 1.0 }, // Impacto de corte
  toqueChocante: { caminho: "psfx.cantrips.shocking-grasp.v1", volume: 1.0 }, // Shocking Grasp
  chamaSagrada: { caminho: "psfx.cantrips.sacred-flame.v1.001.target", volume: 1.0 }, // Sacred Flame (no alvo)
  punicaoAlvo: { caminho: "psfx.class-features.divine-smite.v1.001.target", volume: 0.76 }, // Divine Smite (no alvo)
  punicaoFonte: { caminho: "psfx.class-features.divine-smite.v1.001.caster", volume: 1.0 }, // Divine Smite (em quem conjura)
  dobreDosMortos: { caminho: "psfx.cantrips.toll-the-dead.v1", volume: 1.0 }, // Toll the Dead
  trovao: { caminho: "psfx.cantrips.thunderclap.v1", volume: 0.66 }, // Thunderclap
  nevoaToxica: { caminho: "psfx.cantrips.poison-spray.v1", volume: 1.0 }, // Poison Spray
  reparo: { caminho: "psfx.cantrips.mending.v1.001.with-cast", volume: 0.75, desde: "0.14.0" }, // Mending: as partes se juntando
  rajadaDeVento: { caminho: "psfx.cantrips.gust.v1", volume: 1.0 }, // Gust
  explosao: { caminho: "psfx.3rd-level-spells.fireball.v1.001.explosion", volume: 1.0 }, // Fireball: a explosão
  conoGelido: { caminho: "psfx.5th-level-spells.cone-of-cold.v1.001", volume: 0.52 }, // Cone of Cold
  tempestade: { caminho: "psfx.3rd-level-spells.call-lightning.v1.primary", volume: 0.47 }, // Call Lightning
  bracosDeHadar: { caminho: "psfx.1st-level-spells.arms-of-hadar.v1.001", volume: 0.85 }, // Arms of Hadar
  vinhas: { caminho: "psfx.1st-level-spells.entangle.vines.v1.001.intro", volume: 1.0 }, // Entangle: as vinhas brotam
  conjurarFogo: { caminho: "psfx.casting.fire.001", volume: 0.55 },
  labareda: { caminho: "psfx.casting.fire-side.001", volume: 0.58 },
  conjurarTerra: { caminho: "psfx.casting.earth.001", volume: 0.61 },
  conjurarAgua: { caminho: "psfx.casting.water.001", volume: 0.89 },
  conjurar: { caminho: "psfx.casting.generic.001", volume: 0.69 }, // Conjuração curta
  pulso: { caminho: "psfx.casting.generic-v2.001.01", volume: 1.0, desde: "0.12.0" }, // Pulso arcano
  noToken: { caminho: "psfx.casting.on-token.001", volume: 0.68, desde: "0.18.0" }, // Conjuração sobre o token
  curar: { caminho: "psfx.1st-level-spells.cure-wounds.v1.001", volume: 1.0 }, // Cure Wounds
  bencao: { caminho: "psfx.1st-level-spells.bless.v1", volume: 0.61 }, // Bless
  escudo: { caminho: "psfx.1st-level-spells.shield-spell.intro.v1.003", volume: 1.0 }, // Shield: o escudo se ergue
  escudoPartido: { caminho: "psfx.1st-level-spells.shield-spell.outro.v1.003", volume: 1.0 }, // Shield: o escudo se desfaz
  dadiva: { caminho: "psfx.conditions.boon", volume: 1.0 }, // Dádiva (seis variações)
  inspiracao: { caminho: "psfx.class-features.bardic-inspiration.v1.keyOfC.001", volume: 1.0 }, // Bardic Inspiration
  alaude: { caminho: "psfx.musical-instruments.lute.01.strummed.keyOfC", volume: 1.0 }, // Alaúde
  beber: { caminho: "psfx.consumables.potions-vials.drink-liquid.002", volume: 1.0 }, // Beber
  rolha: { caminho: "psfx.consumables.potions-vials.cork-bottle.002", volume: 1.0 }, // Destampar
  circuloAbjuracao: { caminho: "psfx.magic-signs.circle.v1.abjuration.intro", volume: 0.73 },
  circuloConjuracao: { caminho: "psfx.magic-signs.circle.v1.conjuration.intro", volume: 0.75 },
  circuloAdivinhacao: { caminho: "psfx.magic-signs.circle.v1.divination.intro", volume: 0.58 },
  runaAdivinhacao: { caminho: "psfx.magic-signs.rune.v1.divination.intro", volume: 0.51 },
  passoNebuloso: { caminho: "psfx.2nd-level-spells.misty-step.v1.complete.generic", volume: 0.73 }, // Misty Step: some e reaparece
  nevoaSome: { caminho: "psfx.2nd-level-spells.misty-step.v1.intro.generic", volume: 0.77 }, // Misty Step: some
  nevoaChega: { caminho: "psfx.2nd-level-spells.misty-step.v1.outro.generic", volume: 0.82 }, // Misty Step: chega
  luz: { caminho: "psfx.cantrips.light.v1", volume: 0.72 }, // Light
  luzesDancantes: { caminho: "psfx.cantrips.dancing-lights.v1", volume: 0.9 }, // Dancing Lights
  raioLunar: { caminho: "psfx.2nd-level-spells.moonbeam.intro_no_pulse.v1", volume: 0.68 }, // Moonbeam
  detectarMagia: { caminho: "psfx.1st-level-spells.detect-magic.v1.001", volume: 0.91, desde: "0.12.0" }, // Detect Magic
  agouro: { caminho: "psfx.cantrips.thaumaturgy.v1.ominous-whispers.deep.001", volume: 1.0, desde: "0.19.0" }, // Sussurros agourentos (graves)
  agouroLeve: { caminho: "psfx.cantrips.thaumaturgy.v1.ominous-whispers.light.001", volume: 1.0, desde: "0.19.0" }, // Sussurros agourentos
  sussurrosDissonantes: { caminho: "psfx.1st-level-spells.dissonant-whispers.v1.001", volume: 1.0, desde: "0.16.0" }, // Dissonant Whispers
  sussurros: { caminho: "psfx.incantations.whispers", volume: 1.0, desde: "0.16.0" }, // Sussurros
  sono: { caminho: "psfx.1st-level-spells.sleep.v1.001", volume: 1.0, desde: "0.12.0" }, // Sleep
  tranca: { caminho: "psfx.doors.clean.lock.wooden.01", volume: 1.0, desde: "0.14.0" }, // Trava
  camadaCondicao: { caminho: "psfx.conditions.generic-layer.002", volume: 1.0 }, // Condição (genérico)
  rugido: { caminho: "psfx.creature.dragons.roar.small", volume: 1.0 }, // Rugido
  soproDeFogo: { caminho: "psfx.creature.dragons.attacks.breath.small.fire", volume: 1.0 },
  soproDeGelo: { caminho: "psfx.creature.dragons.attacks.breath.small.cold", volume: 1.0 },
  asas: { caminho: "psfx.creature.movement.flight.wings.small", volume: 1.0 },
  golpeDeEspada: { caminho: "psfx.weapon-attacks.sword.v1", volume: 0.7 }, // Ataque de espada
  golpeDeLanca: { caminho: "psfx.weapon-attacks.spear.v1", volume: 0.8 }, // Ataque de lança
  zunidoLeve: { caminho: "psfx.weapon-swooshes.light.v1", volume: 0.98 }, // Golpe de arma leve
  zunidoPesado: { caminho: "psfx.weapon-swooshes.heavy.v1", volume: 1.0 }, // Golpe de arma pesada
  zunidoFogo: { caminho: "psfx.weapon-swooshes.fire.v1.group01", volume: 0.45 },
  zunidoFrio: { caminho: "psfx.weapon-swooshes.cold.v1.group01", volume: 1.0 },
  zunidoPsiquico: { caminho: "psfx.weapon-swooshes.psychic.v1.group01", volume: 1.0 },
};

/** As faixas de distância do PSFX, com o corte do Sequencer (em quadrados). */
export const FAIXAS = [["05ft", 0], ["15ft", 2], ["30ft", 5], ["60ft", 9], ["90ft", 15]];
/** A faixa quando a distância não é conhecida (o gerador do compêndio, o efeito no token). */
export const FAIXA_PADRAO = "30ft";

/** A faixa do PSFX para uma distância em quadrados. */
export function faixaDaDistancia(quadrados) {
  const q = Number(quadrados);
  if (!Number.isFinite(q)) return FAIXA_PADRAO;
  let faixa = FAIXAS[0][0];
  for (const [f, min] of FAIXAS) if (q >= min) faixa = f;
  return faixa;
}

/* ------------------------------------------------------------------ */
/*  Qual som para qual animação                                        */
/*   chave: a família da animação ("seção.tipo.animação")              */
/*   valor: o id do som, ou { som, atraso, faixa, porElemento,          */
/*          porTema, porCor, magia }                                    */
/*     atraso     ms até o som (o golpe da arma chega no meio do vídeo) */
/*     faixa      distância fixa, para o som de projétil usado parado  */
/*     porElemento / porTema  quando o efeito pede outro som            */
/*     divino     quando a fonte é divina (sankta, Aspectos, juramentos)*/
/*     porCor     pela variante.cor da animação ("01.green")           */
/*     magia      quando é uma magia (o punhal arremessado por magia)  */
/* ------------------------------------------------------------------ */
const ESTATICO_ACIDO = { som: "respingoAcido", faixa: "05ft" };
const PANCADA_DO_GOLPE = { som: "pancada", atraso: 500 };

export const SOM_POR_ANIMACAO = {
  // Corpo a corpo: o vídeo do JB2A ergue a arma e golpeia lá pela metade;
  // os zunidos e ataques do PSFX já vêm nesse tempo, os impactos esperam.
  "melee.creature.bite": { som: "talho", atraso: 450 },
  "melee.creature.claw": "zunidoLeve",
  "melee.generic.slashing": "zunidoLeve",
  "melee.weapon.club": PANCADA_DO_GOLPE,
  "melee.weapon.dagger": "zunidoLeve",
  "melee.weapon.flurryofblows": { som: "pancada", atraso: 450 },
  "melee.weapon.glaive": "zunidoPesado",
  "melee.weapon.greataxe": "zunidoPesado",
  "melee.weapon.greatclub": PANCADA_DO_GOLPE,
  "melee.weapon.greatsword": "zunidoPesado",
  "melee.weapon.halberd": "zunidoPesado",
  "melee.weapon.hammer": PANCADA_DO_GOLPE,
  "melee.weapon.handaxe": "zunidoLeve",
  "melee.weapon.mace": PANCADA_DO_GOLPE,
  "melee.weapon.maul": PANCADA_DO_GOLPE,
  "melee.weapon.quarterstaff": PANCADA_DO_GOLPE,
  "melee.weapon.rapier": "zunidoLeve",
  "melee.weapon.scimitar": "zunidoLeve",
  "melee.weapon.shortsword": "zunidoLeve",
  "melee.weapon.spear": "golpeDeLanca",
  "melee.weapon.sword": "golpeDeEspada",
  "melee.weapon.unarmedstrike": { som: "pancada", atraso: 450 },
  "melee.weapon.warhammer": PANCADA_DO_GOLPE,
  // À distância: armas (a flecha azul é a da magia de perfuração).
  "range.weapon.arrow": { som: "flecha", porCor: { "physical.blue": "projetilArcano" } },
  "range.weapon.bolt": "flecha",
  "range.weapon.bullet": "tiro",
  "range.weapon.dagger": { som: "zunidoLeve", magia: "projetilArcano" },
  "range.weapon.dart": "zunidoLeve",
  "range.weapon.hammer": "zunidoPesado",
  "range.weapon.handaxe": "zunidoPesado",
  "range.weapon.javelin": "zunidoPesado",
  "range.weapon.sling": "zunidoLeve",
  "range.weapon.spear": "zunidoPesado",
  // À distância: magias.
  "range.generic.energybeam": "feixe",
  "range.generic.energystrand": "filamentos",
  "range.generic.iceshard": "raioDeGelo",
  "range.generic.poison": "respingoAcido",
  // O frasco de veneno (pedido de 23/12): o glóbulo que voa e o respingo.
  "range.weapon.flask": "respingoAcido",
  "range.spell.chainlightning": "relampago",
  "range.spell.disintegrate": { som: "feixe", porElemento: { acido: "respingoAcido", veneno: "respingoAcido", necrotico: "rajadaMistica" } },
  "range.spell.eldritchblast": "rajadaMistica",
  "range.spell.fireballbeam": "soproDeFogo",
  "range.spell.firebolt": { som: "rajadaDeFogo", porElemento: { acido: "respingoAcido", veneno: "respingoAcido", necrotico: "rajadaMistica" } },
  "range.spell.guidingbolt": "misselArcano",
  "range.spell.magicmissile": "misseisMagicos",
  "range.spell.rayoffrost": "raioDeGelo",
  "range.spell.scorchingray": "raioArdente",
  "range.spell.witchbolt": "relampago",
  // Condições (o visual que fica no token): ver também SOM_DA_CONDICAO.
  "static.chains.standard": "tranca",
  "static.conditions.crackedshield": "escudoPartido",
  "static.conditions.dizzystars": "impactoPsiquico",
  "static.conditions.drop": { som: "talho", porCor: { "02.green": ESTATICO_ACIDO } },
  "static.conditions.fear": "agouro",
  "static.conditions.heart": "sussurros",
  "static.conditions.horror": "agouroLeve",
  "static.conditions.light": "luzesDancantes",
  "static.conditions.poison": "nevoaToxica",
  // A proteção a mais (a ação disparada com a sua animação).
  "static.conditions.shields": "escudo",
  "static.conditions.skull": "agouroLeve",
  "static.conditions.snowflakes": "zunidoFrio",
  "static.conditions.stun": "impactoPsiquico",
  // No alvo, na área, em você.
  "static.creature.bite": { som: "talho", atraso: 150 },
  "static.creature.claw": { som: "talho", atraso: 100 },
  "static.energy.circle": "noToken",
  "static.energy.shimmer": "dadiva",
  "static.energy.sparkles": "dadiva",
  "static.energy.strands": { som: "noToken", porElemento: { acido: ESTATICO_ACIDO } },
  "static.fire.eruption": "impactoFogo",
  "static.fire.fireworks": "luzesDancantes",
  "static.fire.groundcrack": "conjurarFogo",
  "static.generic.boulderimpact": "pancada",
  "static.generic.explosion": { som: "explosao", porCor: { "01.blue": "impactoArcano" } },
  "static.generic.fire": "labareda",
  "static.generic.impact": { som: "impactoArcano",
    porCor: { "01.orange": "impactoFogo", "01.green": ESTATICO_ACIDO, "01.pink": "impactoPsiquico", "01.yellow": "pancada" } },
  "static.generic.outpulse": { som: "pulso", porElemento: { concussao: "rajadaDeVento", psiquico: "sussurrosDissonantes" },
    porTema: { lumo: "luzesDancantes", carmo: "sussurros" }, divino: "punicaoFonte" },
  "static.generic.smoke": "nevoaSome",
  "static.generic.ui": { som: "camadaCondicao", porCor: {
    "fear.darkpurple": "agouro", "stun.purple": "impactoPsiquico", "crackedshield.purple": "escudoPartido",
    "skull.purple": "agouroLeve", "snowflake.blue": "zunidoFrio", "heart.pink": "sussurros", "drop.red": "talho",
    "poison.darkgreen": "nevoaToxica" } },
  "static.generic.vortex": "pulso",
  "static.generic.whirl": "rajadaDeVento",
  // A água e o vento da Controlar a Água e da Controlar o Ar (devena).
  "static.generic.water": "conjurarAgua",
  "static.spell.whirlwind": "rajadaDeVento",
  "static.ice.icespikes": "conoGelido",
  "static.ice.snowflake": "impactoFrio",
  "static.impact.frost": { som: "impactoFrio", porCor: { "01.blue": "conoGelido" } },
  "static.impact.poison": "nevoaToxica",
  "static.leaves.outburst": "luzesDancantes",
  "static.lightning.ball": "impactoRaio",
  "static.lightning.staticelectricity": "toqueChocante",
  "static.lightning.strike": "impactoRaio",
  "static.liquid.splash": { som: ESTATICO_ACIDO, porCor: { "01.blue": "conjurarAgua" } },
  "static.liquid.blob": ESTATICO_ACIDO,
  "static.shrapnel.flask": ESTATICO_ACIDO,
  "static.magicsign.abjuration": "circuloAbjuracao",
  "static.magicsign.conjuration": "circuloConjuracao",
  "static.magicsign.divination": "circuloAdivinhacao",
  "static.magicsign.enchantment": "circuloAdivinhacao",
  "static.magicsign.evocation": "circuloConjuracao",
  "static.magicsign.necromancy": "agouro",
  "static.magicsign.illusion": "circuloAdivinhacao",
  "static.magicsign.transmutation": "circuloConjuracao",
  "static.marker.bubble": "escudo",
  "static.marker.circleofstars": "circuloAbjuracao",
  "static.marker.energystrand": "rajadaDeVento",
  // A ação disparada com a sua animação (sistema de 28/12, 17:22): os PM a mais.
  "static.marker.energystrands": "dadiva",
  "static.marker.music": "alaude",
  "static.marker.roundshield": "escudo",
  "static.marker.smokering": "agouro",
  "static.marker.towershield": "escudo",
  "static.music.notes": "alaude",
  "static.nature.feathers": "asas",
  "static.particles.inwarddots": { som: "dadiva", porCor: { "01.red": "conjurarTerra" } },
  "static.particles.inwardstars": "curar",
  // A regeneração a mais (a ação disparada com a sua animação).
  "static.particles.swirl": "curar",
  "static.plants.ring": "vinhas",
  "static.shieldfx.earth": "conjurarTerra",
  "static.shieldfx.fire": "labareda",
  // A sobrevida a mais (a ação disparada com a sua animação).
  "static.shieldfx.energyfield": "escudo",
  "static.shieldspell.complete": "escudo",
  "static.spell.antilifeshell": "circuloAbjuracao",
  "static.spell.armsofhadar": "bracosDeHadar",
  "static.spell.bardicinspiration": "inspiracao",
  // A bênção dourada serve a todo bônus: o coro da Bless só quando a fonte é
  // divina; a luz soa a Light; o resto, a dádiva (o brilho de quem recebe).
  "static.spell.bless": { som: "dadiva", porTema: { lumo: "luz", sankta: "bencao" }, divino: "bencao" },
  "static.spell.calllightning": "tempestade",
  "static.spell.cloudofdaggers": "zunidoLeve",
  "static.spell.curewounds": "curar",
  "static.spell.darkness": "agouro",
  "static.spell.detectmagic": "detectarMagia",
  "static.spell.divinesmite": { som: "punicaoAlvo", porCor: { "source.yellowblue": "punicaoFonte" } },
  "static.spell.entangle": "vinhas",
  // A armadilha (pedido de 23/12): a rede que prende, o fogo que sobe do chão.
  "static.spell.web": "vinhas",
  "static.trap.fire": "labareda",
  "static.spell.fireball": { som: "explosao", porCor: { "explode.blue": "conoGelido", "explode.darkgreen": ESTATICO_ACIDO } },
  "static.spell.fogcloud": "nevoaToxica",
  "static.spell.generichealing": "curar",
  "static.spell.huntersmark": { som: "rugido", porCor: { "eye.green": "runaAdivinhacao" } },
  "static.spell.mistystep": { som: "passoNebuloso", porCor: { "02.blue": "nevoaChega" } },
  "static.spell.moonbeam": "raioLunar",
  "static.spell.sacredflame": "chamaSagrada",
  "static.spell.shatter": { som: "trovao", porElemento: { psiquico: "sussurrosDissonantes" } },
  "static.spell.sleep": "sono",
  "static.spell.sleetstorm": "conoGelido",
  "static.spell.sneakattack": { som: "talho", porElemento: { necrotico: "impactoNecrotico" } },
  "static.spell.spiritguardians": { som: "punicaoFonte", porCor: { "01.lightgreen": "noToken" } },
  "static.spell.thunderwave": "trovao",
  "static.spell.tollthedead": "dobreDosMortos",
  "static.shieldspell.loop": "escudo",
  // O visual de área (pedido de 20/12): a área inteira — o cone, a linha, o
  // círculo do tamanho dela.
  "templatefx.cone.burninghands": "labareda",
  "templatefx.cone.breathweapon": { som: "soproDeFogo", porCor: { "cold.blue": "conoGelido", "poison.green": "nevoaToxica" } },
  "templatefx.cone.coneofcold": "conoGelido",
  "templatefx.ray.breathweapon": { som: "soproDeFogo", porCor: { "lightning.blue": "relampago", "acid.green": ESTATICO_ACIDO } },
  "templatefx.ray.lightningbolt": "relampago",
  "templatefx.ray.gustofwind": "rajadaDeVento",
  "templatefx.circle.snowflakes": "zunidoFrio",
  // O chão rachado de gelo (Patreon), o chão da área de frio.
  // O chão que racha: o gelo soa gelo; a terra que cede (o fosso), terra.
  "static.impact.groundcrack": { som: "conoGelido", porCor: { "01.white": "conjurarTerra", "01.orange": "conjurarTerra" } },
  "templatefx.circle.poison": "nevoaToxica",
  "templatefx.circle.fogcloud": "nevoaToxica",
  "templatefx.circle.runes": "runaAdivinhacao",
  "templatefx.circle.explosion": { som: "explosao", porCor: { "01.blue": "impactoArcano" } },
  "templatefx.circle.shatter": "trovao",
};

/** A condição que fica no token: o som de quando ela começa. */
export const SOM_DA_CONDICAO = {
  abalado: "agouro", agarrado: "tranca", atordoado: "impactoPsiquico", cego: "nevoaSome",
  dominado: "sussurros", enfeiticado: "sussurros", enfraquecido: "agouroLeve", imobilizado: "tranca",
  inconsciente: "sono", indefeso: "escudoPartido", lento: "zunidoFrio", paralisado: "tranca",
  pasmo: "impactoPsiquico", telecinese: "rajadaDeVento",
};

/** O dano contínuo que fica no token, pelo tipo do dano. */
export const SOM_DO_CONTINUO = {
  fogo: "labareda", frio: "zunidoFrio", raio: "impactoRaio", acido: ESTATICO_ACIDO, veneno: "nevoaToxica",
  energia: "impactoArcano", necrotico: "agouroLeve", radiante: "luzesDancantes", sonico: "alaude",
  psiquico: "agouroLeve", corte: "talho", perfuracao: "talho", concussao: "talho",
};

/** A arma com dano de elemento (a espada flamejante) zune no elemento. */
export const ZUNIDO_DO_ELEMENTO = { fogo: "zunidoFogo", frio: "zunidoFrio", psiquico: "zunidoPsiquico", raio: "toqueChocante" };

/** Quando nada acima diz: pelo jeito da ação. */
const PELA_FORMA = {
  distancia: "projetilArcano", toque: "impactoArcano", area: "impactoArcano", linha: "projetilArcano",
  aura: "pulso", emSi: "conjurar", teleporte: "passoNebuloso",
};

/** Os sons de condição tocam um instante depois do golpe, e um pouco mais baixos. */
export const CONDICAO_ATRASO = 350;
export const CONDICAO_VOLUME = 0.8;

const familia = (chave) => String(chave ?? "").split(".").slice(0, 3).join(".");
const corDe = (chave) => String(chave ?? "").split(".").slice(3).join(".");

/** Resolve um valor da tabela ("id" ou { som, ... }) com o contexto da ação. */
function resolver(valor, chave, ctx) {
  if (!valor) return null;
  if (typeof valor === "string") return { som: valor };
  if (valor.porElemento?.[ctx.elem]) return resolver(valor.porElemento[ctx.elem], chave, ctx);
  if (valor.porTema?.[ctx.tema]) return resolver(valor.porTema[ctx.tema], chave, ctx);
  if (ctx.divino && valor.divino) return resolver(valor.divino, chave, ctx);
  if (ctx.origem === "magia" && valor.magia) return resolver(valor.magia, chave, ctx);
  if (valor.porCor?.[corDe(chave)]) return resolver(valor.porCor[corDe(chave)], chave, ctx);
  if (typeof valor.som === "object") return { ...resolver(valor.som, chave, ctx), ...(valor.atraso != null ? { atraso: valor.atraso } : {}) };
  return { som: valor.som, ...(valor.atraso != null ? { atraso: valor.atraso } : {}), ...(valor.faixa ? { faixa: valor.faixa } : {}) };
}

/**
 * O som de uma animação automática.
 * @param {string} chave a animação escolhida ("range.spell.firebolt.01.orange")
 * @param {object} [ctx] o que a ação faz
 * @param {"magia"|"item"} [ctx.origem]
 * @param {string} [ctx.elem]       elemento do dano que decidiu a animação
 * @param {string} [ctx.tema]       palavra arcana que decidiu a animação
 * @param {string} [ctx.forma]      distancia | toque | area | linha | aura | emSi | teleporte
 * @param {string} [ctx.som]        som escolhido à mão (habilidades, poções)
 * @param {string} [ctx.somDaMagia] som próprio da magia-base (vale menos para projéteis, que soam o voo)
 * @param {boolean} [ctx.divino]    a fonte é divina (sankta, Aspectos, juramentos)
 * @param {string} [ctx.condicao]   condição que fica no token (visual persistente)
 * @param {string} [ctx.continuo]   dano contínuo que fica no token (tipo, ou "generico")
 * @param {string} [ctx.elemArma]   elemento do dano de uma arma (a flamejante)
 * @param {boolean} [ctx.persistente] o visual fica no token (toca uma vez, depois)
 * @returns {{id:string, caminho:string, arquivo:string, distancia:string|null,
 *            atraso:number, volume:number, umaVez:boolean} | null}
 */
export function somDaAnimacao(chave, ctx = {}) {
  let r = null;
  if (ctx.som) r = resolver(ctx.som, chave, ctx);
  else if (ctx.somDaMagia && !/^range\./.test(String(chave))) r = resolver(ctx.somDaMagia, chave, ctx);
  else if (ctx.condicao) r = resolver(SOM_DA_CONDICAO[ctx.condicao] ?? "camadaCondicao", chave, ctx);
  else if (ctx.continuo) r = resolver(SOM_DO_CONTINUO[ctx.continuo] ?? "camadaCondicao", chave, ctx);
  else if (ctx.elemArma && ZUNIDO_DO_ELEMENTO[ctx.elemArma] && /^melee\./.test(String(chave))) {
    r = resolver(ZUNIDO_DO_ELEMENTO[ctx.elemArma], chave, ctx);
  } else r = resolver(SOM_POR_ANIMACAO[familia(chave)], chave, ctx);
  if (!r && ctx.forma) r = resolver(PELA_FORMA[ctx.forma], chave, ctx);
  const S = r && SONS[r.som];
  if (!S) return null;
  const persistente = !!ctx.persistente;
  const distancia = S.distancia && !r.faixa && !persistente ? S.caminho : null;
  const faixa = S.distancia ? (r.faixa ?? FAIXA_PADRAO) : null;
  return {
    id: r.som,
    caminho: S.caminho,
    arquivo: faixa ? `${S.caminho}.${faixa}` : S.caminho,
    distancia,
    atraso: (r.atraso ?? 0) + (persistente ? CONDICAO_ATRASO : 0),
    volume: Math.round(S.volume * (persistente ? CONDICAO_VOLUME : 1) * 100) / 100,
    umaVez: persistente,
  };
}

/** O "Sound" do Automated Animations para um som escolhido (ou desligado). */
export function somAA(som) {
  if (!som) return { enable: false, file: "", delay: 0, startTime: 0, volume: 0.75, repeat: 1, repeatDelay: 250 };
  return { enable: true, file: som.arquivo, delay: som.atraso, startTime: 0, volume: som.volume, repeat: 1, repeatDelay: 250 };
}

/** O que fica gravado em metaData.som (o gancho lê na hora de tocar). */
export function marcaDoSom(som) {
  if (!som) return null;
  return { id: som.id, ...(som.distancia ? { distancia: som.distancia } : {}), ...(som.umaVez ? { umaVez: true } : {}) };
}

/** Todos os caminhos que as tabelas podem tocar (para os testes). */
export function caminhosDosSons() {
  const out = new Set();
  for (const S of Object.values(SONS)) {
    if (S.distancia) for (const [f] of FAIXAS) out.add(`${S.caminho}.${f}`);
    else out.add(S.caminho);
  }
  return [...out].sort();
}

/** Os ids de som que as tabelas citam (para os testes). */
export function idsCitados() {
  const ids = new Set();
  const junta = (v) => {
    if (!v) return;
    if (typeof v === "string") { ids.add(v); return; }
    junta(v.som); junta(v.magia); junta(v.divino);
    for (const grupo of [v.porElemento, v.porTema, v.porCor]) for (const x of Object.values(grupo ?? {})) junta(x);
  };
  for (const tabela of [SOM_POR_ANIMACAO, SOM_DA_CONDICAO, SOM_DO_CONTINUO, ZUNIDO_DO_ELEMENTO, PELA_FORMA]) {
    for (const v of Object.values(tabela)) junta(v);
  }
  return ids;
}

/* ------------------------------------------------------------------ */
/*  Na hora de tocar (Foundry): o gancho do Automated Animations       */
/* ------------------------------------------------------------------ */

/** As condições já soaram por efeito (o sistema reacende os visuais quando outro sai). */
const jaSoaram = new Set();

/** A configuração "Sons do PSFX nas animações automáticas" está ligada? */
export function sonsLigados(g = globalThis) {
  try { return g.game?.settings?.get?.(MODULE_ID, "sonsDasAnimacoes") !== false; }
  catch (e) { return true; } // ainda não registrada
}

/** O PSFX está ativo (pelo módulo, ou pela base dele no Sequencer)? */
export function psfxPresente(g = globalThis) {
  const mods = g.game?.modules;
  if (mods?.get) {
    if (["psfx", "psfx-patreon"].some((id) => mods.get(id)?.active)) return true;
  }
  try { return !!g.Sequencer?.Database?.entryExists?.("psfx"); } catch (e) { return false; }
}

/** Centro de um token (o objeto do canvas ou o documento). */
function centroDe(t, gs) {
  if (!t) return null;
  if (t.center && Number.isFinite(t.center.x)) return t.center;
  const d = t.document ?? t;
  if (!Number.isFinite(Number(d?.x))) return null;
  return { x: Number(d.x) + (Number(d.width) || 1) * gs / 2, y: Number(d.y) + (Number(d.height) || 1) * gs / 2 };
}

/**
 * Antes do Automated Animations montar a animação (o gancho aa.preDataSanitize
 * entrega a cópia dos dados que ele vai usar): desliga o som se a
 * configuração ou o PSFX faltarem, deixa a condição soar só na primeira vez e
 * troca o som do projétil pelo da distância do alvo.
 * @returns {"fora"|"calado"|"repetido"|"ok"} o que fez (para os testes)
 */
export function ajustarSomAntesDeTocar(handler, data, g = globalThis) {
  const meta = data?.metaData;
  if (!meta || meta.origem !== MODULE_ID || !meta.som) return "fora";
  const ramos = [data.primary?.sound, data.meleeSwitch?.sound].filter((s) => s && typeof s === "object");
  const calar = () => { for (const s of ramos) { s.enable = false; s.file = ""; } };
  if (!sonsLigados(g) || !psfxPresente(g)) { calar(); return "calado"; }
  if (meta.som.umaVez) {
    const id = handler?.item?.uuid ?? handler?.item?.id;
    if (id) {
      if (jaSoaram.has(id)) { calar(); return "repetido"; }
      jaSoaram.add(id);
    }
  }
  const som = data.primary?.sound;
  if (meta.som.distancia && som?.enable) {
    const gs = Number(g.canvas?.grid?.size) || 100;
    const a = centroDe(handler?.sourceToken, gs);
    const b = centroDe(handler?.allTargets?.[0], gs);
    if (a && b) som.file = `${meta.som.distancia}.${faixaDaDistancia(Math.hypot(b.x - a.x, b.y - a.y) / gs)}`;
  }
  return "ok";
}

globalThis.Hooks?.on?.("aa.preDataSanitize", (handler, data) => {
  try { ajustarSomAntesDeTocar(handler, data); }
  catch (e) { console.warn("Ligeia — Livro do Jogador | som da animação:", e); }
});

globalThis.Hooks?.once?.("init", () => {
  globalThis.game.settings.register(MODULE_ID, "sonsDasAnimacoes", {
    name: "Sons do PSFX nas animações automáticas",
    hint: "As animações automáticas do módulo (magias, armas, habilidades, traços, magias criadas e itens "
      + "encantados) tocam o som do PSFX que combina com elas — o disparo do projétil na distância do alvo, a "
      + "explosão, a cura, o golpe da arma. Precisa do módulo PSFX. Desligado, as animações tocam sem som (nada "
      + "é apagado dos itens). O volume segue o da ação e o geral da ficha.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });
});
