/**
 * LIGEIA — ARMADILHAS NO MAPA (pedido de 23/12)
 * ===========================================================================
 * "Que armadilhas em área eu consiga colocar no mapa, com duração permanente
 * ou até desarmarem, e desencadear os efeitos: rolagem de Percepção na hora
 * que entra — se perceber, ele não pisa na armadilha; se não perceber, recebe
 * o efeito da armadilha, seja dano, condição etc."
 *
 * COLOCAR NO MAPA — a ação do equipamento (armadilhas-dados.mjs). A de área
 * vai com a área dela (círculo ou linha, posta como as áreas do sistema); a
 * de alvo ocupa um espaço. Fica até alguém desarmá-la ou o Mestre tirá-la.
 * Posta pelo Mestre, fica ESCONDIDA dos jogadores; posta por um jogador,
 * fica à vista (é dele e do grupo).
 *
 * PLANTAR (pedidos de 24/12, 01:03 a 02:29) — escolhido o lugar, quem a põe
 * rola o atributo de preparar da armadilha (com +1D por habilidade de
 * preparar do guia) contra a dificuldade de PLANTAR: a de Perceber do
 * Desafio, +1 a cada 3m de raio (no círculo) ou a cada 6 m² (no
 * retângulo), + cada condição e efeito pelo quão forte é, − o dano a menos
 * que o da tabela, −1 com duas defesas. Todos rolam — o Mestre também, com a
 * ficha que tem a armadilha; a ameaça natural vai sem rolar (ninguém a
 * planta).
 *   – deu certo: como acima (do Mestre, escondida; do jogador, à vista dele);
 *   – falhou: ela vai para o mapa À VISTA DE TODOS — revelada para os
 *     jogadores, e quem entra (de qualquer lado) para antes, sem rolar.
 *     Esconder pelo cartão do Mestre tira isso.
 * A Percepção de quem entra é contra a dificuldade de PERCEBER da armadilha:
 * a do Desafio, −1 a cada 3m de raio ou 6 m² (no mínimo 1). DESARMAR é
 * contra a mesma de plantar (02:43; na ameaça natural, a da tabela).
 *
 * QUEM ENTRA — o gatilho do guia: "entrar no espaço ocupado pela armadilha".
 *   · quem armou e os aliados dele (o lado de quem armou: os monstros do
 *     covil, o grupo do personagem que a montou) passam sem disparar — eles
 *     sabem onde pisar. A ameaça natural não tem dono: vale para todos. Na
 *     mágica "Apenas Inimigos", esse lado nunca é afetado.
 *   · os outros rolam PERCEPÇÃO contra a dificuldade de Perceber (o
 *     Desafio), com +1D por habilidade do guia que tiverem (Alerta (A),
 *     Lidar com Armadilhas, Explorador...).
 *       – percebeu: o token PARA ANTES da armadilha (não pisa); ela se
 *         revela para os jogadores, e o chat traz o botão Desarmar;
 *       – não percebeu: o token dá o passo para cima dela e sofre o ataque
 *         da armadilha — o dano, as condições, tudo o que o equipamento tem.
 *   · quem já sabe dela (percebeu ou foi pego — e, com ela revelada, todo
 *     personagem de jogador: ela está no mapa) para antes, sem rolar e sem
 *     precisar do Mestre: para passar, desarma — ou o Mestre a desliga um
 *     instante;
 *   · empurrado, puxado ou teleportado para dentro: o ataque, sem rolar
 *     Percepção (não dá para evitar);
 *   · na AÇÃO CONTÍNUA, quem foi pego e continua dentro é atacado de novo no
 *     começo de cada turno ("a cada rodada em que permanecerem no espaço").
 *
 * COMO O TOKEN PARA — o Foundry não deixa mudar o caminho de um movimento:
 * só recusá-lo inteiro (preMoveToken). Então, quando o caminho entra numa
 * armadilha, este cliente recusa o movimento e faz outro, igual, só até a
 * casa ANTES da armadilha; o resto — a rolagem, o passo para cima dela, o
 * ataque — o Mestre faz (pelo socket do módulo). Sem Mestre na mesa, as
 * armadilhas não agem. Empurrões e teleportes o Mestre vê depois, no
 * moveToken, e dispara.
 *
 * DESARMAR — os botões do chat rolam o atributo de desarmar de quem clicou
 * (o token selecionado, perto da armadilha) com +1D por habilidade do guia;
 * deu certo, a armadilha sai do mapa. Em combate, com a economia de ações
 * ligada, desarmar gasta a ação padrão. (O XP do guia ficou de fora: a mesa
 * o distribui de outro jeito — pedido de 23/12.)
 *
 * A ANIMAÇÃO (pedido de 23/12) — quando ela dispara, o que ela FAZ aparece
 * no lugar certo (animacoes.mjs, MECANISMOS_DE_ARMADILHA): as mandíbulas no
 * atingido, as lanças e as chamas saindo do chão debaixo dele, os dardos e o
 * virote voando da própria armadilha (da origem da linha, ou de um lado fixo
 * dela), o gás e a onda enchendo a área, a runa acendendo onde ela está.
 * Quem toca é o módulo — o sistema só animaria a partir do token de quem tem
 * a armadilha, que pode estar longe dali —; com o atingido escondido, só o
 * Mestre vê. A animação puxada do item e o "Sem animação" valem aqui também.
 *
 * O cartão do Mestre (quando ele põe a armadilha no mapa) revela ou esconde,
 * liga ou desliga e tira do mapa.
 */

import { PERICIAS, ROTULO_DO_ATRIBUTO, acaoDeColocar, acertarEstado, acoesComDesarmarDeAgora, atributosDeDesarmar, dificuldadeDeDesarmar, dificuldadeDePerceber,
  dificuldadeDePlantar, ehAcaoDeColocar, ehAtaqueDaArmadilha, fichaComAsRegrasDePlantar, linhaDoDesafio, rotuloDaDificuldade,
  rotulosAntigosDoColocar } from "./armadilhas-dados.mjs";
import { doSistema } from "./barreiras.mjs";
import { existeNoSequencer, semAnimacao, ehSilencio, animacaoAutomatica, animarItem, criarVerificador, silencio,
  NOME_DO_SILENCIO, MECANISMOS_DE_ARMADILHA, chavesDoMecanismo, mecanismoDaArmadilha } from "./animacoes.mjs";
import { somDaAnimacao, sonsLigados, psfxPresente, faixaDaDistancia } from "./sons.mjs";
import { registrarMigracaoDeItem } from "./migracoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** O canal do socket do módulo (module.json: "socket": true). */
export const CANAL = `module.${MODULE_ID}`;
/** A marca dos movimentos que o próprio módulo faz: eles não disparam armadilha. */
export const MARCA = "ligeiaArmadilha";
/** As fichas que pisam em armadilha (um objeto largado no chão não pisa). */
export const FICHAS_QUE_PISAM = ["personagem", "npc"];
/** A cor da armadilha no mapa, ligada e desligada. */
export const COR = "#9b1c1c";
export const COR_DESLIGADA = "#6b6b6b";
/** Movimentos que não são andar: desfazer, a janela do token, colar. */
const METODOS_IGNORADOS = new Set(["undo", "config", "paste"]);
/** As ações de movimento do sistema que são empurrão (o arrastar de uma ação). */
const FORCADAS = new Set(["ligeiaForced", "ligeiaForcedNoWalls"]);
/** As de salto instantâneo. */
const TELEPORTES = new Set(["blink", "displace"]);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const num = (v) => Number(String(v ?? "").replace(",", ".")) || 0;
const finito = (p) => Number.isFinite(Number(p?.x)) && Number.isFinite(Number(p?.y));
const mesmoPonto = (a, b) => !!a && !!b && Math.abs(Number(a.x) - Number(b.x)) < 0.5 && Math.abs(Number(a.y) - Number(b.y)) < 0.5;
const aviso = (m, g = globalThis) => g.ui?.notifications?.warn?.(m);

/* ------------------------------------------------------------------ */
/*  As funções do sistema                                              */
/* ------------------------------------------------------------------ */

/** As funções do sistema que a armadilha usa (carregadas no "ready": o preMoveToken não pode esperar). */
let SIS = { areas: null, dice: null, effects: null, previa: null, acoes: null };

/** Troca as funções do sistema (os testes). */
export function usarSistema(sis) { SIS = { ...SIS, ...(sis ?? {}) }; return SIS; }

export async function carregarSistema() {
  const [areas, dice, effects, previa, acoes] = await Promise.all([
    doSistema("helpers/areas.mjs"), doSistema("helpers/dice.mjs"), doSistema("helpers/effects.mjs"),
    doSistema("helpers/area-preview.mjs"), doSistema("helpers/actions.mjs"),
  ]);
  return usarSistema({ areas, dice, effects, previa, acoes });
}

/* ------------------------------------------------------------------ */
/*  As regras (funções puras: os testes as usam direto)                */
/* ------------------------------------------------------------------ */

/** A armadilha gravada numa área do mapa (ou null). */
export function armadilhaDe(area) {
  const f = area?.flags?.[MODULE_ID]?.armadilha;
  return f && typeof f === "object" ? f : null;
}

/**
 * O que a área guarda da armadilha: o necessário para perceber, desarmar e
 * disparar sem abrir o item — e quem já sabe dela. `perceber` é a da
 * armadilha (o Desafio, menos a área); `plantar`, a dificuldade com que foi
 * plantada (null: a ameaça natural); `aVistaDeTodos`, plantada mal (24/12):
 * quem entra, de qualquer lado, já sabe dela.
 */
export function dadosDaArmadilhaNoMapa(receita, { itemUuid = null, donoUuid = null, autor = null, escondida = true, doMestre = true,
  aVistaDeTodos = false } = {}) {
  const s = acertarEstado(receita);
  const l = linhaDoDesafio(s.desafio);
  return {
    versao: 1,
    nome: String(s.nome ?? "").trim() || "Armadilha",
    tipo: s.tipo, frequencia: s.frequencia, alcance: s.alcance, forma: s.forma,
    desafio: s.desafio, dano: s.dano, mecanismo: mecanismoDaArmadilha(s),
    perceber: dificuldadeDePerceber(s), plantar: dificuldadeDePlantar(s), desarmar: dificuldadeDeDesarmar(s), atributos: atributosDeDesarmar(s),
    extras: (s.perceberExtras ?? []).filter((x) => String(x.texto ?? "").trim()).map((x) => ({ cd: x.cd, texto: String(x.texto).trim() })),
    soInimigos: !!s.soInimigos,
    itemUuid, donoUuid, autor, doMestre: !!doMestre,
    escondida: !!escondida && !aVistaDeTodos, desligada: false, aVistaDeTodos: !!aVistaDeTodos,
    // Quem já sabe dela: percebeu (rolou e achou) ou foi pego por ela.
    percebeu: [], pegos: [],
  };
}

/**
 * A forma da armadilha no mapa, na linguagem das áreas do sistema (metros):
 * a área dela, ou UM ESPAÇO na de alvo (um círculo de meia casa, que só
 * pega quem está naquela casa). O retângulo é a linha do sistema ("ray":
 * o comprimento na distância, a largura na largura).
 */
export function formaDaArmadilha(receita, gridDistancia = 1.5) {
  const s = acertarEstado(receita);
  if (s.alcance !== "area") return { t: "circle", distance: (num(gridDistancia) || 1.5) / 2, umEspaco: true };
  if (s.forma === "retangulo") return { t: "ray", distance: num(s.tamanho), width: num(s.largura) || 1.5, retangulo: true };
  return { t: "circle", distance: num(s.tamanho) };
}

/**
 * A direção do retângulo enquanto gira: de 90 em 90° (deitado ou em pé,
 * encaixado na grade) ou, com o Shift, de 15 em 15°. Em graus, de 0 a 359.
 */
export function direcaoEncaixada(graus, livre = false) {
  const passo = livre ? 15 : 90;
  const d = Math.round((Number(graus) || 0) / passo) * passo;
  return ((d % 360) + 360) % 360;
}

/**
 * O RETÂNGULO no mapa, encaixado na grade: o centro dele segue o ponto e,
 * deitado ou em pé (0°, 90°, 180°, 270°), os cantos caem nos vértices das
 * casas — o de 1,5m × 9m cobre 6 casas inteiras, e não 5 e duas metades
 * (como a linha do sistema, que parte do centro de uma casa). Girado em
 * outro ângulo, o centro fica no centro da casa. Devolve o centro e a
 * ORIGEM da linha do sistema (o meio do lado de onde ela parte), que é com
 * o que a area é feita.
 *   comprimento, largura   em metros
 *   gs, gd                 a casa em pixels e em metros
 *   grade                  "quadrada" (os cantos nos vértices), "centro" (a hexagonal:
 *                          o centro no centro da casa) ou "livre" (sem grade)
 *   vertice, centroDaCasa  o encaixe da grade do Foundry (sem eles, a conta à mão)
 */
export function retanguloNaGrade(ponto, { comprimento, largura, direcao = 0, gs = 100, gd = 1.5, grade = "quadrada",
                                           vertice = null, centroDaCasa = null } = {}) {
  const casa = Number(gs) || 100;
  const metro = Number(gd) || 1.5;
  const L = (num(comprimento) / metro) * casa;
  const W = ((num(largura) || metro) / metro) * casa;
  const dir = ((Number(direcao) % 360) + 360) % 360;
  const deitado = Math.abs(dir / 90 - Math.round(dir / 90)) < 1e-9;
  const q = Math.round(dir / 90) % 4;
  const cos = deitado ? [1, 0, -1, 0][q] : Math.cos((dir * Math.PI) / 180);
  const sin = deitado ? [0, 1, 0, -1][q] : Math.sin((dir * Math.PI) / 180);
  const p = { x: Number(ponto?.x) || 0, y: Number(ponto?.y) || 0 };
  let centro;
  if (grade === "livre") {
    centro = p;
  } else if (deitado && grade === "quadrada") {
    const ex = Math.abs(cos) * L + Math.abs(sin) * W;
    const ey = Math.abs(sin) * L + Math.abs(cos) * W;
    const canto = { x: p.x - ex / 2, y: p.y - ey / 2 };
    const v = (typeof vertice === "function" && vertice(canto)) || { x: Math.round(canto.x / casa) * casa, y: Math.round(canto.y / casa) * casa };
    centro = { x: v.x + ex / 2, y: v.y + ey / 2 };
  } else {
    centro = (typeof centroDaCasa === "function" && centroDaCasa(p))
      || { x: (Math.floor(p.x / casa) + 0.5) * casa, y: (Math.floor(p.y / casa) + 0.5) * casa };
  }
  return { centro, x: centro.x - (cos * L) / 2, y: centro.y - (sin * L) / 2, direcao: dir };
}

/**
 * Onde a animação de área toca num retângulo: quadrados do lado menor dele,
 * em fila pelo lado maior, de uma ponta à outra (até `max`) — a nuvem de um
 * corredor de 1,5m × 9m são seis nuvens de uma casa, e não uma esticada.
 * `geo` é a linha do sistema (origem, direção, distância e largura em metros).
 */
export function ladrilhosDoRetangulo(geo, { gridPx = 100, gridM = 1.5, max = 8 } = {}) {
  const casa = Number(gridPx) || 100;
  const metro = Number(gridM) || 1.5;
  const L = (num(geo?.distance) / metro) * casa;
  const W = ((num(geo?.width) || metro) / metro) * casa;
  if (!(L > 0)) return null;
  const r = ((Number(geo?.direction) || 0) * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const centro = { x: Number(geo.x) + (cos * L) / 2, y: Number(geo.y) + (sin * L) / 2 };
  const lado = Math.min(L, W);
  const longo = Math.max(L, W);
  const eixo = L >= W ? { x: cos, y: sin } : { x: -sin, y: cos };
  const n = Math.max(1, Math.min(Number(max) || 8, Math.ceil(longo / lado - 1e-6)));
  const passo = n > 1 ? (longo - lado) / (n - 1) : 0;
  const pontos = Array.from({ length: n }, (_, i) => ({
    x: centro.x + eixo.x * (i - (n - 1) / 2) * passo,
    y: centro.y + eixo.y * (i - (n - 1) / 2) * passo,
  }));
  return { centro, pontos, casas: lado / casa, menor: lado / casa, maior: longo / casa };
}

/** As casas que um token ocupa, pelo centro dele (o centro de cada casa). */
export function celulasDoToken(c, w = 1, h = 1, gs = 100) {
  const nx = Math.max(1, Math.round(Number(w) || 1));
  const ny = Math.max(1, Math.round(Number(h) || 1));
  const out = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) out.push({ x: c.x + (i - (nx - 1) / 2) * gs, y: c.y + (j - (ny - 1) / 2) * gs });
  }
  return out;
}

/**
 * O caminho em pedaços pequenos: o token anda em linha reta de um ponto ao
 * outro, e é nessa linha que ele cruza as armadilhas. `seg` diz a qual
 * trecho a amostra pertence (o trecho j vai do ponto j−1 ao ponto j).
 */
export function amostrarCaminho(pontos, passo = 25) {
  const out = [];
  if (!pontos?.length) return out;
  out.push({ x: pontos[0].x, y: pontos[0].y, seg: 0 });
  const p = Math.max(1, Number(passo) || 25);
  for (let j = 1; j < pontos.length; j++) {
    const a = pontos[j - 1];
    const b = pontos[j];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / p));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, seg: j });
  }
  return out;
}

/**
 * A primeira armadilha em que o caminho ENTRA (estava fora, passou a estar
 * dentro). Quem já começa dentro de uma só entra nela se sair e voltar.
 * @returns {{area, k}|null} k = a amostra em que entrou
 */
export function acharEntrada(amostras, areas, dentro) {
  if (!amostras?.length) return null;
  let melhor = null;
  for (const area of areas ?? []) {
    let fora = !dentro(area, amostras[0]);
    const limite = melhor ? melhor.k : amostras.length;
    for (let k = 1; k < limite; k++) {
      const d = dentro(area, amostras[k]);
      if (d && fora) { melhor = { area, k }; break; }
      fora = !d;
    }
  }
  return melhor;
}

/**
 * Onde o token para: ANTES (a última casa fora da armadilha) e EM CIMA (a
 * primeira casa dentro). `encaixar` põe o ponto numa casa do grid; encaixar
 * pode levar para dentro (ou para fora), e por isso a busca anda para trás
 * (e para a frente) até achar a casa certa. Sem casa fora, fica onde estava.
 */
export function paradasDaEntrada(amostras, k, area, dentro, encaixar = (p) => p) {
  let antes = null;
  for (let i = k - 1; i >= 1; i--) {
    const p = encaixar(amostras[i]);
    if (!dentro(area, p)) { antes = { x: p.x, y: p.y, seg: amostras[i].seg }; break; }
  }
  if (!antes || mesmoPonto(antes, amostras[0])) antes = { x: amostras[0].x, y: amostras[0].y, seg: 0 };
  let entrada = null;
  for (let i = k; i < amostras.length; i++) {
    const p = encaixar(amostras[i]);
    if (dentro(area, p)) { entrada = { x: p.x, y: p.y, seg: amostras[i].seg }; break; }
  }
  if (!entrada) {
    const p = encaixar(amostras[k]);
    entrada = { x: p.x, y: p.y, seg: amostras[k].seg };
  }
  return { antes, entrada };
}

/** Os campos de um ponto do caminho que o TokenDocument#move aceita. */
const CAMPOS_DO_WAYPOINT = ["x", "y", "elevation", "width", "height", "shape", "action", "snapped", "explicit", "checkpoint"];
export function limparWaypoint(w) {
  const out = {};
  for (const k of CAMPOS_DO_WAYPOINT) if (w?.[k] !== undefined && w?.[k] !== null) out[k] = w[k];
  return out;
}

/**
 * O movimento cortado: os pontos do caminho até a casa antes da armadilha
 * (`antes`, canto do token, com o trecho em que está). Vazio = não sai do
 * lugar (a armadilha estava na primeira casa).
 */
export function waypointsAte(waypoints, antes, origem = null) {
  if (!antes?.seg) return [];
  const lista = (waypoints ?? []).slice(0, antes.seg - 1).map(limparWaypoint);
  const ultimo = lista.at(-1) ?? origem;
  if (!mesmoPonto(ultimo, antes)) {
    lista.push(limparWaypoint({ ...(waypoints?.[antes.seg - 1] ?? {}), x: antes.x, y: antes.y, explicit: true, checkpoint: false }));
  }
  return lista.length === 1 && mesmoPonto(lista[0], origem) ? [] : lista;
}

/**
 * O PAPEL de quem entra:
 *  "lado"     — quem armou e os aliados dele: passam sem disparar (sabem
 *               onde pisar). Na armadilha do Mestre, personagem de jogador
 *               nunca é do lado dela, mesmo com a ficha do dono sem a
 *               marca de Inimigo. A ameaça natural não tem lado;
 *  "imune"    — o lado de quem armou numa mágica "Apenas Inimigos": nem
 *               empurrado ele dispara;
 *  "conhece"  — já percebeu ou já foi pego — ou é personagem de jogador e a
 *               armadilha está à vista dos jogadores (revelada) — ou ela foi
 *               plantada mal e está à vista de todos (24/12): para antes,
 *               sem rolar;
 *  "estranho" — rola Percepção.
 */
export function papelNaArmadilha(arm, uuid, { ehDono = false, ehAliado = false, deJogador = false, visivel = false } = {}) {
  const mesmoLado = !!ehDono || (!!ehAliado && !(arm?.doMestre && deJogador));
  if (mesmoLado && arm?.soInimigos) return "imune";
  if (mesmoLado && arm?.tipo !== "natural") return "lado";
  if (uuid && ((arm?.percebeu ?? []).includes(uuid) || (arm?.pegos ?? []).includes(uuid))) return "conhece";
  if (deJogador && visivel) return "conhece";
  if (arm?.aVistaDeTodos) return "conhece";
  return "estranho";
}

/** As listas de quem sabe da armadilha, com mais um (`estado`: "percebeu" ou "pego"). */
export function comCriatura(arm, uuid, estado) {
  const percebeu = [...(arm?.percebeu ?? [])];
  const pegos = [...(arm?.pegos ?? [])];
  const lista = estado === "pego" ? pegos : percebeu;
  if (uuid && !lista.includes(uuid)) lista.push(uuid);
  return { percebeu, pegos };
}

/**
 * As habilidades da ficha que valem nesta rolagem (PERICIAS do tipo): cada
 * uma dá +1D — a menos que a pessoa já tenha ligado na ficha o efeito de
 * dados dela que vale para esta rolagem (aí ele já está na conta).
 * @returns {{nome: string, jaConta: boolean}[]}
 */
export function periciasQueValem(itens, especs, chave, { ativo = () => false, nivelAlcanca = () => true } = {}) {
  const habilidades = Array.from(itens ?? []).filter((it) => it?.type === "habilidade");
  const out = [];
  for (const e of especs ?? []) {
    const nome = e.nome ? semAcento(e.nome) : null;
    const prefixo = e.prefixo ? semAcento(e.prefixo) : null;
    const it = habilidades.find((x) => {
      const n = semAcento(x.name);
      return nome ? n === nome : !!prefixo && n.startsWith(prefixo);
    });
    if (!it) continue;
    if (e.nivel && !nivelAlcanca(it.system?.level, e.nivel)) continue;
    const jaConta = (it.system?.effects ?? []).some((fx) => fx?.type === "rollDice" && [chave, "all"].includes(fx.target) && ativo(it, fx));
    out.push({ nome: e.nivel ? `${it.name} (${e.nivel})` : it.name, jaConta });
  }
  return out;
}

/**
 * O ataque da armadilha como o gatilho o rola: uma cópia sem custo nem
 * ação, só em quem pisou (alvo), sem caixa de rolagem — como os disparos
 * das áreas do sistema. `calar`: o sistema não toca animação nenhuma (a do
 * módulo toca no lugar certo, tocarArmadilha) — o silêncio, e não a ação
 * desligada, porque desligada o sistema cai na animação geral do item.
 */
export function acaoDoGatilho(acao, { calar = false } = {}) {
  const a = JSON.parse(JSON.stringify(acao ?? {}));
  a.costMp = "0"; a.costHp = "0"; a.costHeroic = "0";
  a.actionCost = "none";
  a.variableCost = { ...(a.variableCost ?? {}), enabled: false };
  a.macroUuid = ""; a.macroEnabled = false;
  a.targetMode = "target";
  a.persistArea = false;
  a.range = "0";
  a.areaFilter = "all";
  a.includeSelf = false;
  a.skipRollDialog = true;
  a.autoTrigger = true;
  if (calar) {
    a.aaEnabled = true;
    a.aaConfig = silencio();
    a.aaName = NOME_DO_SILENCIO;
    a.animEnabled = false;
  }
  if (a.movement?.enabled && ["teleport", "place"].includes(a.movement.kind)) a.movement = { ...a.movement, enabled: false };
  return a;
}

/** O que mais se percebe com este total (as linhas "Resultado 12 — ..." da armadilha). */
export const extrasAlcancados = (arm, total) => (arm?.extras ?? []).filter((x) => Number(total) >= Number(x.cd));

/* ------------------------------------------------------------------ */
/*  Os cartões do chat                                                 */
/* ------------------------------------------------------------------ */

/** Um botão do cartão (o módulo o escuta em renderChatMessageHTML). */
export function botao(acao, rotulo, dados = {}) {
  const attrs = Object.entries(dados).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");
  return `<button type="button" data-ligeia-armadilha="${esc(acao)}"${attrs} style="flex:1 1 auto; line-height:1.7; margin:0;">${esc(rotulo)}</button>`;
}

/** O cartão: o título, as linhas e os botões. */
export function cartao({ titulo = "", linhas = [], botoes = [] } = {}) {
  return `<div class="ligeia-armadilha" style="border-left:3px solid ${COR}; padding:2px 0 2px 6px;">`
    + (titulo ? `<p style="margin:0 0 3px;"><strong>☠ ${esc(titulo)}</strong></p>` : "")
    + linhas.filter(Boolean).map((l) => `<p style="margin:2px 0;">${l}</p>`).join("")
    + (botoes.length ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">${botoes.join("")}</div>` : "")
    + "</div>";
}

/** Os botões de desarmar, um por atributo ("Desarmar (Agilidade, 8)"). */
export function botoesDeDesarmar(arm, cena, area) {
  return (arm?.atributos ?? []).map((attr) => botao("desarmar", `Desarmar (${ROTULO_DO_ATRIBUTO[attr] ?? attr}, ${arm.desarmar})`,
    { cena, area, attr }));
}

/** A dificuldade em palavras ("Fácil - 8"). */
const dificuldade = (cd) => `${rotuloDaDificuldade(cd)} - ${cd}`;

/** O resumo da armadilha para o Mestre. */
export function resumoParaOMestre(arm) {
  const desarmar = (arm.atributos ?? []).map((a) => ROTULO_DO_ATRIBUTO[a] ?? a).join(" ou ");
  return `Perceber ${dificuldade(arm.perceber)} · Desarmar ${dificuldade(arm.desarmar)} (${desarmar}) · `
    + `${arm.frequencia === "continua" ? "ação contínua" : "ação única"} · Desafio ${arm.desafio}`;
}

const habilidadesEmTexto = (teste) => {
  const somam = (teste?.pericias ?? []).filter((p) => !p.jaConta).map((p) => p.nome);
  return somam.length ? ` <em>(+${somam.length}D: ${esc(somam.join(", "))})</em>` : "";
};

/* ------------------------------------------------------------------ */
/*  O mapa: medidas do token, dentro e fora                            */
/* ------------------------------------------------------------------ */

/** As áreas de armadilha de uma cena (só as ligadas, se pedido). */
export function armadilhasDaCena(scene, { ligadas = true } = {}) {
  let lista = [];
  try { lista = typeof SIS.areas?.areasDaCena === "function" ? SIS.areas.areasDaCena(scene) : []; } catch (e) { lista = []; }
  return lista.filter((a) => {
    const arm = armadilhaDe(a);
    return !!arm && (!ligadas || !arm.desligada);
  });
}

/** O tamanho da casa, o tamanho do token e a distância do canto ao centro dele. */
export function medidasDoToken(tokenDoc, g = globalThis) {
  const scene = tokenDoc?.parent;
  const gs = Number(scene?.grid?.size) || Number(g.canvas?.grid?.size) || 100;
  const w = Number(tokenDoc?.width) || 1;
  const h = Number(tokenDoc?.height) || 1;
  let off = { x: (w * gs) / 2, y: (h * gs) / 2 };
  try {
    const c = tokenDoc?.getCenterPoint?.({ x: 0, y: 0, width: w, height: h });
    if (Number.isFinite(c?.x) && Number.isFinite(c?.y) && (c.x || c.y)) off = { x: c.x, y: c.y };
  } catch (e) { /* conta à mão */ }
  return { gs, w, h, off };
}

/**
 * A geometria da armadilha, na linguagem do sistema. No V14 a linha é uma
 * region-polígono, e o sistema lê a origem dela no PRIMEIRO vértice — que,
 * na linha, fica meia largura para o lado (pontosDaLinha começa em x + nx):
 * a área "andava" meia casa e pegava duas fileiras. Aqui a origem sai do
 * meio do primeiro e do último vértice, que é onde ela está.
 */
export function geometriaDaArmadilha(area) {
  const A = SIS.areas;
  const g = typeof A?.geometriaDe === "function" ? A.geometriaDe(area) : null;
  if (!g) return null;
  if ((g.t === "ray" || g.t === "line") && area?.documentName === "Region") {
    let forma = null;
    try { forma = Array.isArray(area.shapes) ? area.shapes[0] : Array.from(area.shapes ?? [])[0]; } catch (e) { forma = null; }
    const pts = forma?.points;
    if (pts && pts.length >= 8) {
      return { ...g, x: (Number(pts[0]) + Number(pts[6])) / 2, y: (Number(pts[1]) + Number(pts[7])) / 2 };
    }
  }
  return g;
}

/** Um ponto está na armadilha? (A conta do sistema, com a origem da linha acertada.) */
export function pontoNaArmadilha(area, p) {
  const A = SIS.areas;
  try {
    if (typeof A?.pontoNaGeometria === "function") {
      const g = geometriaDaArmadilha(area);
      if (g && ["circle", "ray", "line", "cone"].includes(g.t)) return !!A.pontoNaGeometria(g, p);
    }
    return !!A?.pontoNaArea?.(area, p);
  } catch (e) {
    return false;
  }
}

/** "Este centro de token está na armadilha?" — alguma casa dele dentro da área. */
export function dentroPara(m) {
  return (area, c) => celulasDoToken(c, m.w, m.h, m.gs).some((p) => pontoNaArmadilha(area, p));
}

/** Põe um centro de token numa casa do grid (a conta do próprio Foundry, quando há). */
export function encaixadorDe(tokenDoc, m, g = globalThis) {
  return (c) => {
    const canto = { x: c.x - m.off.x, y: c.y - m.off.y };
    try {
      const p = tokenDoc?.getSnappedPosition?.(canto);
      if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return { x: p.x + m.off.x, y: p.y + m.off.y };
    } catch (e) { /* tenta pelo grid */ }
    try {
      const grid = tokenDoc?.parent?.grid ?? g.canvas?.grid;
      const M = g.CONST?.GRID_SNAPPING_MODES;
      if (grid && !grid.isGridless && typeof grid.getSnappedPoint === "function" && M) {
        const par = Math.round(Math.max(m.w, m.h)) % 2 === 0;
        const p = grid.getSnappedPoint({ x: c.x, y: c.y }, { mode: par ? M.VERTEX : M.CENTER });
        if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return { x: p.x, y: p.y };
      }
    } catch (e) { /* sem encaixe */ }
    return { x: c.x, y: c.y };
  };
}

/** O centro do token parado agora. */
export function centroAtual(tokenDoc, m) {
  return { x: (Number(tokenDoc?.x) || 0) + m.off.x, y: (Number(tokenDoc?.y) || 0) + m.off.y };
}

/**
 * A primeira armadilha em que este caminho entra, com as duas paradas em
 * canto de token: `antes` (a casa antes dela, e o trecho) e `entrada` (a
 * primeira casa nela).
 */
export function entradaNoCaminho(tokenDoc, origem, waypoints, areas, g = globalThis) {
  if (!areas?.length || !finito(origem)) return null;
  const m = medidasDoToken(tokenDoc, g);
  const centro = (p) => ({ x: Number(p.x) + m.off.x, y: Number(p.y) + m.off.y });
  const pontos = [origem, ...(waypoints ?? []).filter(finito)].map(centro);
  if (pontos.length < 2) return null;
  const amostras = amostrarCaminho(pontos, m.gs / 4);
  const dentro = dentroPara(m);
  const achado = acharEntrada(amostras, areas, dentro);
  if (!achado) return null;
  const { antes, entrada } = paradasDaEntrada(amostras, achado.k, achado.area, dentro, encaixadorDe(tokenDoc, m, g));
  const canto = (c) => ({ x: Math.round(c.x - m.off.x), y: Math.round(c.y - m.off.y) });
  return {
    area: achado.area,
    antes: antes.seg ? { ...canto(antes), seg: antes.seg } : { x: Number(origem.x), y: Number(origem.y), seg: 0 },
    entrada: { ...canto(entrada), seg: entrada.seg },
  };
}

/** O salto instantâneo que cai dentro de uma armadilha (de fora dela). */
export function entradaNoDestino(tokenDoc, origem, destino, areas, g = globalThis) {
  if (!finito(origem) || !finito(destino)) return null;
  const m = medidasDoToken(tokenDoc, g);
  const dentro = dentroPara(m);
  const c0 = { x: Number(origem.x) + m.off.x, y: Number(origem.y) + m.off.y };
  const c1 = { x: Number(destino.x) + m.off.x, y: Number(destino.y) + m.off.y };
  const area = (areas ?? []).find((a) => dentro(a, c1) && !dentro(a, c0));
  return area ? { area, antes: { x: Number(origem.x), y: Number(origem.y), seg: 0 }, entrada: { x: Number(destino.x), y: Number(destino.y), seg: 1 } } : null;
}

/** O token está perto da armadilha (dentro, ou numa casa vizinha)? Para desarmar. */
export function pertoDaArea(area, tokenDoc, g = globalThis) {
  const m = medidasDoToken(tokenDoc, g);
  const dentro = dentroPara(m);
  const c = centroAtual(tokenDoc, m);
  if (dentro(area, c)) return true;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (dentro(area, { x: c.x + dx * m.gs, y: c.y + dy * m.gs })) return true;
  }
  return false;
}

/** Os pontos do movimento (os que passam agora e os que ficaram para depois). */
function waypointsDoMovimento(movement) {
  const lista = [...(movement?.passed?.waypoints ?? []), ...(movement?.pending?.waypoints ?? [])];
  if (!lista.length && movement?.destination) lista.push(movement.destination);
  return lista;
}

/** O movimento é um empurrão (o arrastar de uma ação do sistema)? */
export function movimentoForcado(movement, operation) {
  if (operation?.ligeiaForced || movement?.updateOptions?.ligeiaForced) return true;
  return waypointsDoMovimento(movement).some((w) => FORCADAS.has(w?.action));
}

/** O movimento é um salto instantâneo? */
export function movimentoTeleporte(movement, g = globalThis) {
  return waypointsDoMovimento(movement).some((w) => {
    if (TELEPORTES.has(w?.action)) return true;
    return !!g.CONFIG?.Token?.movement?.actions?.[w?.action]?.teleport;
  });
}

/* ------------------------------------------------------------------ */
/*  Quem age, a fila e os movimentos do próprio módulo                 */
/* ------------------------------------------------------------------ */

/** Este cliente é o do Mestre que resolve as armadilhas? (Sem Mestre na mesa, ninguém.) */
export function souOMestre(g = globalThis) {
  const gm = g.game?.users?.activeGM;
  return !!gm && gm.id === g.game?.user?.id;
}

/** Uma coisa de cada vez: duas rolagens ao mesmo tempo não podem gravar por cima uma da outra. */
let FILA = Promise.resolve();
export function enfileirar(fn) {
  const p = FILA.then(() => fn()).catch((e) => console.warn(`${MODULE_ID} | armadilha:`, e));
  FILA = p;
  return p;
}

/** Os movimentos que este cliente vai fazer (o corte, o passo): os ganchos os deixam passar. */
const ESPERADOS = new Map();
function esperar(id) { if (id) ESPERADOS.set(id, Date.now() + 8000); }
function soltar(id) { ESPERADOS.delete(id); }
function esperado(id, consumir = false) {
  const ate = ESPERADOS.get(id);
  if (!ate) return false;
  if (ate < Date.now()) { ESPERADOS.delete(id); return false; }
  if (consumir) ESPERADOS.delete(id);
  return true;
}
const doModulo = (movement, operation) => !!(operation?.[MARCA] || movement?.updateOptions?.[MARCA] || movement?.[MARCA]);

/** Quem pediu pode mexer neste token (é dono dele ou é o Mestre)? */
function podeMexer(userId, tokenDoc, g = globalThis) {
  const u = g.game?.users?.get?.(userId);
  if (!u) return false;
  if (u.isGM) return true;
  try { return !!(tokenDoc?.actor?.testUserPermission?.(u, "OWNER") || tokenDoc?.testUserPermission?.(u, "OWNER")); }
  catch (e) { return false; }
}

/** O dono da armadilha (a ficha que tem o equipamento). */
function donoSync(arm, g = globalThis) {
  try { return arm?.donoUuid ? (g.fromUuidSync?.(arm.donoUuid) ?? null) : null; } catch (e) { return null; }
}
async function donoAsync(arm, g = globalThis) {
  try { return arm?.donoUuid ? ((await g.fromUuid?.(arm.donoUuid)) ?? null) : null; } catch (e) { return null; }
}

/** O papel desta ficha nesta armadilha (ver papelNaArmadilha). `area`: para saber se ela está à vista. */
export function papelDe(arm, actor, dono, area = null, g = globalThis) {
  const ehDono = !!dono && !!actor && (dono === actor || (!!dono.uuid && dono.uuid === actor.uuid));
  let ehAliado = false;
  if (dono && actor && !ehDono && typeof SIS.dice?.passesAreaFilter === "function") {
    try { ehAliado = !!SIS.dice.passesAreaFilter(dono, actor, "allies"); } catch (e) { ehAliado = false; }
  }
  return papelNaArmadilha(arm, actor?.uuid, { ehDono, ehAliado, deJogador: !!actor?.hasPlayerOwner,
    visivel: !!area && !estaEscondida(area, g) });
}

/* ------------------------------------------------------------------ */
/*  O movimento: o corte (quem move) e o que o Mestre vê depois        */
/* ------------------------------------------------------------------ */

/**
 * preMoveToken (no cliente de quem move): o caminho entra numa armadilha que
 * esta criatura não sabe evitar? Recusa o movimento, refaz só até a casa
 * antes dela e pede ao Mestre o resto (a Percepção, o passo, o ataque).
 * Empurrões e teleportes passam: o Mestre os resolve depois (moveToken).
 */
export function aoPlanejarMovimento(tokenDoc, movement, operation, g = globalThis) {
  try {
    if (doModulo(movement, operation) || esperado(tokenDoc?.id)) return undefined;
    if (!SIS.areas || !g.game?.users?.activeGM) return undefined;
    if (METODOS_IGNORADOS.has(movement?.method)) return undefined;
    if (movimentoForcado(movement, operation) || movimentoTeleporte(movement, g)) return undefined;
    const actor = tokenDoc?.actor;
    if (!actor || !FICHAS_QUE_PISAM.includes(actor.type)) return undefined;
    const scene = tokenDoc.parent;
    const papeis = new Map();
    const areas = armadilhasDaCena(scene).filter((a) => {
      const arm = armadilhaDe(a);
      const papel = papelDe(arm, actor, donoSync(arm, g), a, g);
      papeis.set(a, papel);
      return papel === "conhece" || papel === "estranho";
    });
    if (!areas.length) return undefined;
    const waypoints = waypointsDoMovimento(movement);
    const origem = finito(movement?.origin) ? movement.origin : { x: tokenDoc.x, y: tokenDoc.y };
    const achado = entradaNoCaminho(tokenDoc, origem, waypoints, areas, g);
    if (!achado) return undefined;
    const cortados = waypointsAte(waypoints, achado.antes, origem);
    // Quem já sabe dela só para antes — o Mestre não precisa fazer nada.
    const pedido = papeis.get(achado.area) === "conhece" ? null : {
      tipo: "entrou", cena: scene?.id, token: tokenDoc.id, area: achado.area.id, modo: "andou",
      antes: { x: achado.antes.x, y: achado.antes.y }, entrada: { x: achado.entrada.x, y: achado.entrada.y },
    };
    if (!pedido) {
      g.ui?.notifications?.info?.(`${tokenDoc.name}: para antes de ${armadilhaDe(achado.area).nome} — já sabe que ela está ali (desarme-a para passar).`);
    }
    setTimeout(() => { pararAntes(tokenDoc, cortados, movement, pedido, g).catch((e) => console.warn(`${MODULE_ID} | armadilha:`, e)); }, 0);
    return false;
  } catch (e) {
    console.warn(`${MODULE_ID} | armadilha (movimento):`, e);
    return undefined;
  }
}

/** Faz o movimento cortado (até antes da armadilha) e pede ao Mestre o resto. */
export async function pararAntes(tokenDoc, cortados, movement, pedido, g = globalThis) {
  if (cortados.length && typeof tokenDoc?.move === "function") {
    esperar(tokenDoc.id);
    const opcoes = { [MARCA]: "parada" };
    if (typeof movement?.method === "string") opcoes.method = movement.method;
    if (typeof movement?.autoRotate === "boolean") opcoes.autoRotate = movement.autoRotate;
    try { await tokenDoc.move(cortados, opcoes); }
    catch (e) {
      // Sem o jeito do movimento original (o arrastar), como movimento comum.
      try { await tokenDoc.move(cortados, { [MARCA]: "parada" }); }
      catch (e2) { console.warn(`${MODULE_ID} | não consegui parar o token antes da armadilha:`, e2); }
    } finally { soltar(tokenDoc.id); }
  }
  return pedido ? pedirAoMestre(pedido, g) : true;
}

/**
 * moveToken (no cliente do Mestre, depois de o token andar): empurrado ou
 * teleportado para dentro de uma armadilha, ela dispara; andando — o que o
 * corte de quem moveu não pegou —, a mesma conta de sempre, acertando a
 * posição depois.
 */
export function aoMoverToken(tokenDoc, movement, operation, user, g = globalThis) {
  try {
    if (!souOMestre(g)) return;
    if (esperado(tokenDoc?.id, true) || doModulo(movement, operation)) return;
    if (!SIS.areas || METODOS_IGNORADOS.has(movement?.method)) return;
    const actor = tokenDoc?.actor;
    if (!actor || !FICHAS_QUE_PISAM.includes(actor.type)) return;
    const scene = tokenDoc.parent;
    const teleporte = movimentoTeleporte(movement, g);
    const forcado = teleporte || movimentoForcado(movement, operation);
    // Andando, só as que ele não sabe evitar (como no corte); empurrado, todas menos a que o poupa.
    const areas = armadilhasDaCena(scene).filter((a) => {
      const arm = armadilhaDe(a);
      const papel = papelDe(arm, actor, donoSync(arm, g), a, g);
      return forcado ? papel !== "imune" : ["conhece", "estranho"].includes(papel);
    });
    if (!areas.length) return;
    const origem = movement?.origin;
    const passou = movement?.passed?.waypoints?.length ? movement.passed.waypoints : [movement?.destination].filter(Boolean);
    const achado = teleporte
      ? entradaNoDestino(tokenDoc, origem, movement?.destination ?? passou.at(-1), areas, g)
      : entradaNoCaminho(tokenDoc, origem, passou, areas, g);
    if (!achado) return;
    const pedido = {
      tipo: "entrou", cena: scene?.id, token: tokenDoc.id, area: achado.area.id,
      modo: forcado ? "forcado" : "andou", corrigir: !forcado,
      antes: { x: achado.antes.x, y: achado.antes.y }, entrada: { x: achado.entrada.x, y: achado.entrada.y },
    };
    enfileirar(() => resolverEntrada(pedido, g));
  } catch (e) {
    console.warn(`${MODULE_ID} | armadilha (moveToken):`, e);
  }
}

/** Move o token (o Mestre: o passo para cima da armadilha, ou a correção). */
async function moverPara(tokenDoc, pos, { teleporte = false } = {}, g = globalThis) {
  if (!tokenDoc || !finito(pos)) return false;
  if (mesmoPonto(tokenDoc, pos)) return true;
  const acoes = g.CONFIG?.Token?.movement?.actions ?? {};
  const acao = teleporte ? (acoes.displace ? "displace" : acoes.blink ? "blink" : null)
    : (acoes.ligeiaForced ? "ligeiaForced" : acoes.walk ? "walk" : null);
  const opcoes = { [MARCA]: "passo", ligeiaForced: true };
  esperar(tokenDoc.id);
  try {
    if (typeof tokenDoc.move === "function" && acao) {
      await tokenDoc.move({ x: Number(pos.x), y: Number(pos.y), action: acao }, opcoes);
      return true;
    }
    await tokenDoc.update({ x: Number(pos.x), y: Number(pos.y) }, { ...opcoes, animate: !teleporte });
    return true;
  } catch (e) {
    console.warn(`${MODULE_ID} | não consegui mover o token na armadilha:`, e);
    return false;
  } finally {
    soltar(tokenDoc.id);
  }
}

/* ------------------------------------------------------------------ */
/*  O Mestre resolve: Percepção, o passo, o ataque                     */
/* ------------------------------------------------------------------ */

/**
 * Alguém entrou numa armadilha (pedido de quem moveu, ou o que o Mestre viu).
 * @returns {Promise<string|null>} o que aconteceu: "percebeu", "pisou",
 *          "conhece", "pego" (empurrado), "lado", "imune" — ou null
 */
export async function resolverEntrada(pedido, g = globalThis) {
  const scene = g.game?.scenes?.get?.(pedido?.cena);
  const area = scene ? SIS.areas?.areaPorId?.(scene, pedido.area) : null;
  const arm = armadilhaDe(area);
  if (!arm || arm.desligada) return null;
  const tokenDoc = scene.tokens?.get?.(pedido.token);
  const actor = tokenDoc?.actor;
  if (!actor || !FICHAS_QUE_PISAM.includes(actor.type)) return null;
  if (pedido.de && !podeMexer(pedido.de, tokenDoc, g)) return null;
  const papel = papelDe(arm, actor, await donoAsync(arm, g), area, g);
  const deJogador = !!actor.hasPlayerOwner;
  const ids = { cena: scene.id, area: area.id };

  if (pedido.modo === "forcado") {
    if (papel === "imune") return "imune";
    await postar(cartao({ titulo: arm.nome, linhas: [`<strong>${esc(actor.name)}</strong> foi parar em cima da armadilha!`],
      botoes: deJogador ? botoesDeDesarmar(arm, ids.cena, ids.area) : [] }), { alias: arm.nome, para: deJogador ? null : mestres(g) }, g);
    await pegar(area, tokenDoc, g);
    return "pego";
  }
  if (papel === "imune" || papel === "lado") return papel;
  if (papel === "conhece") {
    if (pedido.corrigir) await moverPara(tokenDoc, pedido.antes, { teleporte: true }, g);
    await postar(cartao({ titulo: arm.nome, linhas: [`<strong>${esc(actor.name)}</strong> para antes da armadilha — já sabe que ela está ali. `
      + "Para passar: desarmá-la (ou o Mestre a desliga um instante)."], botoes: botoesDeDesarmar(arm, ids.cena, ids.area) }),
    { alias: arm.nome, para: [...mestres(g), ...donosDe(actor, g)] }, g);
    return "conhece";
  }

  const teste = await rolarTeste(actor, "percepcao", arm.perceber, PERICIAS[arm.tipo]?.perceber ?? [], g);
  if (!teste) return null;
  const oculta = !deJogador || !!actor.system?.rollHidden;
  if (teste.sucesso) {
    if (pedido.corrigir) await moverPara(tokenDoc, pedido.antes, { teleporte: true }, g);
    await marcar(area, actor.uuid, "percebeu");
    if (deJogador && estaEscondida(area, g)) await revelarArea(area, true, g);
    const extras = extrasAlcancados(arm, teste.result.total).map((x) => `Com ${x.cd}: ${esc(x.texto)}`);
    await postarRolagem(actor, teste, `Percepção — ${arm.nome}`, cartao({
      linhas: [`<strong>${esc(actor.name)}</strong> percebeu a armadilha e <strong>não pisou nela</strong>.${habilidadesEmTexto(teste)}`, ...extras],
      botoes: botoesDeDesarmar(arm, ids.cena, ids.area),
    }), { oculta }, g);
    return "percebeu";
  }
  await moverPara(tokenDoc, pedido.entrada, { teleporte: !!pedido.corrigir }, g);
  await postarRolagem(actor, teste, `Percepção — ${arm.nome}`, cartao({
    linhas: [`<strong>${esc(actor.name)}</strong> não percebeu a armadilha e <strong>pisou nela</strong>!${habilidadesEmTexto(teste)}`],
    botoes: deJogador ? botoesDeDesarmar(arm, ids.cena, ids.area) : [],
  }), { oculta }, g);
  await pegar(area, tokenDoc, g);
  return "pisou";
}

/** Pego: anota, revela (se foi um personagem de jogador) e dispara o ataque. */
async function pegar(area, tokenDoc, g = globalThis) {
  const actor = tokenDoc.actor;
  await marcar(area, actor.uuid, "pego");
  if (actor.hasPlayerOwner && estaEscondida(area, g)) await revelarArea(area, true, g);
  return dispararArmadilha(area, tokenDoc, g);
}

/** Anota quem já sabe da armadilha (percebeu ou foi pego). */
async function marcar(area, uuid, estado) {
  const { percebeu, pegos } = comCriatura(armadilhaDe(area), uuid, estado);
  try {
    await area.update({ [`flags.${MODULE_ID}.armadilha.percebeu`]: percebeu, [`flags.${MODULE_ID}.armadilha.pegos`]: pegos });
  } catch (e) { console.warn(`${MODULE_ID} | não consegui anotar quem sabe da armadilha:`, e); }
}

/**
 * O ATAQUE DA ARMADILHA em quem pisou: a ação do equipamento, rolada pelo
 * sistema como os disparos das áreas dele — o dano, as condições. A
 * animação padrão (o que ela faz) o módulo toca no lugar certo, e o sistema
 * fica calado. A puxada do item (ou o arquivo próprio da ação) o sistema
 * toca como em qualquer rolagem, do token de quem tem a armadilha; sem esse
 * token na cena, o módulo a toca no atingido.
 */
export async function dispararArmadilha(area, tokenDoc, g = globalThis) {
  const arm = armadilhaDe(area);
  const actor = tokenDoc?.actor;
  if (!arm || !actor) return false;
  let item = null;
  try { item = arm.itemUuid ? await g.fromUuid?.(arm.itemUuid) : null; } catch (e) { item = null; }
  if (!item) {
    await postar(cartao({ titulo: arm.nome, linhas: ["O equipamento desta armadilha não existe mais (a ficha de quem a tinha mudou): o ataque não rola."] }),
      { alias: arm.nome, para: mestres(g) }, g);
    return false;
  }
  const dono = item.actor ?? item.parent;
  const acoes = item.system?.actions ?? [];
  const acao = acoes.find(ehAtaqueDaArmadilha) ?? acoes.find((a) => a?.canRoll) ?? null;
  if (!acao || typeof SIS.dice?.rollItemAction !== "function") return false;
  const qual = animacaoDaAcao(acao);
  // A padrão (o que ela faz) e o "Sem animação": o sistema fica calado. A
  // puxada e o arquivo próprio: o sistema os toca do token de quem tem a
  // armadilha; sem esse token na cena, o módulo os toca no atingido.
  const calar = qual.tipo === "mecanismo" || qual.tipo === "nenhuma";
  const moduloToca = qual.tipo === "mecanismo" || (["arquivo", "puxada"].includes(qual.tipo) && !tokenDoDono(dono));
  const copia = acaoDoGatilho(acao, { calar });
  // O golpe aparece primeiro (os dardos voam, a nuvem se espalha); a rolagem vem junto.
  if (moduloToca) {
    try { tocarArmadilha({ area, arm, item, acao, tokenDoc, g }); }
    catch (e) { console.warn(`${MODULE_ID} | a animação da armadilha falhou:`, e); }
  }
  await SIS.dice.rollItemAction({
    actor: dono, item, action: copia, overrideTargets: [actor],
    // Quem caiu nela precisa ver o que houve: a rolagem do dono só fica
    // escondida quando quem pisou não é de jogador.
    hidden: actor.hasPlayerOwner ? false : !!dono?.system?.rollHidden,
  });
  return true;
}

/* ------------------------------------------------------------------ */
/*  A animação: o que ela faz, no lugar certo                          */
/* ------------------------------------------------------------------ */

/**
 * O que tocar pela ação do ataque: NADA ("Sem animação"), o que o SISTEMA
 * decidir (a ação sem animação nenhuma, ou com ●/○ desligado: a animação
 * geral do item, do token de quem a tem), a animação própria da ação (o
 * ARQUIVO), a PUXADA do item (a do Automated Animations que alguém escolheu
 * — o projétil voa, o resto toca no atingido) ou o MECANISMO da armadilha
 * (a padrão do módulo: o que ela faz).
 */
export function animacaoDaAcao(acao) {
  if (!acao) return { tipo: "nenhuma" };
  const proprio = String(acao.animFile ?? "").trim();
  if (proprio && acao.animEnabled !== false) return { tipo: "arquivo", arquivo: proprio };
  if (acao.aaEnabled === false) return { tipo: "sistema" };
  const cfg = acao.aaConfig;
  if (!cfg || typeof cfg !== "object" || !Object.keys(cfg).length) return { tipo: "sistema" };
  if (semAnimacao(cfg) || ehSilencio(cfg)) return { tipo: "nenhuma" };
  if (!animacaoAutomatica(cfg)) {
    const v = cfg.primary?.video ?? {};
    const arquivo = v.enableCustom && String(v.customPath ?? "").trim() ? String(v.customPath).trim()
      : (v.dbSection && v.menuType && v.animation ? ["autoanimations", v.dbSection, v.menuType, v.animation, v.variant, v.color].filter(Boolean).join(".") : null);
    return arquivo ? { tipo: "puxada", arquivo, projetil: v.dbSection === "range" } : { tipo: "nenhuma" };
  }
  return { tipo: "mecanismo" };
}

/**
 * De onde vem o que voa (sem token de quem tem a armadilha): da origem da
 * linha, do centro do círculo (o pilar do raio) — ou, com o atingido em
 * cima dela, de um LADO FIXO da armadilha (o mesmo a cada disparo: a parede
 * de onde os dardos saem), quatro casas longe.
 */
export function origemDoDisparo(geo, vitima, semente = "", gridPx = 100) {
  const longe = (p) => Math.hypot(Number(p.x) - vitima.x, Number(p.y) - vitima.y) > gridPx * 0.75;
  if (geo && Number.isFinite(Number(geo.x)) && ["ray", "line", "circle"].includes(geo.t ?? "circle") && longe(geo)) {
    return { x: Number(geo.x), y: Number(geo.y) };
  }
  let h = 7;
  for (const c of String(semente)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const ang = ((h % 8) * Math.PI) / 4;
  return { x: vitima.x + Math.cos(ang) * 4 * gridPx, y: vitima.y + Math.sin(ang) * 4 * gridPx };
}

/**
 * O PLANO da animação de um mecanismo: os passos, em ordem — cada um com o
 * arquivo do Sequencer, onde (ou de onde até onde), o tamanho em casas, se
 * fica debaixo dos tokens e quanto antes do fim o próximo começa.
 * `existe`: a chave existe no JB2A da mesa? `som`: chave → o som do PSFX.
 */
export function planoDaAnimacao({ mecanismo, dano = "", vitima, geo = null, origem = null, semente = "", gridPx = 100,
                                  gridM = 1.5, escalaToken = 1, existe = () => true, som = null } = {}) {
  const id = MECANISMOS_DE_ARMADILHA[mecanismo] ? mecanismo : "gatilho";
  const m = MECANISMOS_DE_ARMADILHA[id];
  const pegar = (parte) => chavesDoMecanismo(id, dano, parte).find((k) => existe(k)) ?? null;
  const passos = [];
  const add = (k, resto) => { if (k) passos.push({ chave: k, arquivo: `autoanimations.${k}`, ...resto }); };
  const noAtingido = (k, escala, resto = {}) => add(k, { em: { x: vitima.x, y: vitima.y }, casas: escala * escalaToken, ...resto });
  const circulo = !!geo && (geo.t ?? "circle") === "circle" && Number(geo.distance) > 0 && Number.isFinite(Number(geo.x));
  const ret = !circulo && !!geo && (geo.t === "ray" || geo.t === "line") && Number.isFinite(Number(geo.x))
    ? ladrilhosDoRetangulo(geo, { gridPx, gridM }) : null;
  const centro = circulo ? { x: Number(geo.x), y: Number(geo.y) } : ret?.centro ?? null;
  const casas = circulo ? Math.max(1, (2 * Number(geo.distance)) / (Number(gridM) || 1.5)) : 2;
  switch (m.onde) {
    case "projetil":
      add(pegar("projetil"), { de: origem ?? origemDoDisparo(geo, vitima, semente, gridPx), ate: { x: vitima.x, y: vitima.y }, espera: -400 });
      noAtingido(pegar("alvo"), 1);
      break;
    case "area":
      if (circulo) {
        add(pegar("chao"), { em: centro, casas, abaixo: true });
        add(pegar("area") ?? pegar("alvo"), { em: centro, casas, espera: -700 });
      } else if (ret) {
        // O retângulo inteiro: a mesma animação em cada quadrado da fila, juntas.
        const chao = pegar("chao");
        const nuvem = pegar("area") ?? pegar("alvo");
        for (const pt of ret.pontos) add(chao, { em: pt, casas: ret.casas, abaixo: true });
        ret.pontos.forEach((pt, i) => add(nuvem, { em: pt, casas: ret.casas, ...(i === ret.pontos.length - 1 ? { espera: -700 } : {}) }));
      } else {
        noAtingido(pegar("area") ?? pegar("alvo"), 2, { espera: -700 });
      }
      noAtingido(pegar("alvo"), 1.2);
      break;
    case "runa": {
      // O símbolo no centro do círculo (do tamanho dele, até 3 casas) ou do
      // retângulo (do lado menor, até 3); sem a área, debaixo do atingido.
      add(pegar("runa"), { em: centro ?? { x: vitima.x, y: vitima.y },
                           casas: circulo ? Math.min(casas, 3) : ret ? Math.min(Math.max(ret.menor, 1), 3) : 1.5 * escalaToken,
                           abaixo: true, espera: -900 });
      noAtingido(pegar("alvo"), 1.4);
      break;
    }
    case "chao":
      noAtingido(pegar("alvo"), 1.4, m.abaixo ? { abaixo: true } : {});
      noAtingido(pegar("extra"), 1.2);
      break;
    default:
      noAtingido(pegar("mapa"), 1.5);
      noAtingido(pegar("extra"), 1.2);
  }
  // O som vai com o primeiro passo (o disparo, a nuvem, o golpe); o do que
  // voa, na faixa da distância (como o do Automated Animations).
  const p0 = passos[0];
  if (p0 && typeof som === "function") {
    const s = som(p0.chave);
    let arquivo = s?.arquivo ?? null;
    if (s?.distancia && p0.de && p0.ate) {
      arquivo = `${s.distancia}.${faixaDaDistancia(Math.hypot(p0.ate.x - p0.de.x, p0.ate.y - p0.de.y) / (gridPx || 100))}`;
    }
    if (arquivo) p0.som = { arquivo, volume: s.volume, atraso: s.atraso };
  }
  return passos;
}

/** Toca os passos pelo Sequencer (para todos; com o atingido escondido, só para o Mestre). */
export function tocarPlano(passos, { soMestres = false } = {}, g = globalThis) {
  if (typeof g.Sequence !== "function" || !passos?.length) return null;
  const para = soMestres ? mestres(g) : null;
  const seq = new g.Sequence();
  for (const p of passos) {
    if (p.som?.arquivo) {
      const s = seq.sound().file(p.som.arquivo).volume(p.som.volume ?? 0.75);
      if (p.som.atraso) s.delay(p.som.atraso);
      if (para) s.forUsers(para);
    }
    const e = seq.effect().file(p.arquivo);
    if (p.de && p.ate) e.atLocation(p.de).stretchTo(p.ate);
    else e.atLocation(p.em);
    if (p.casas && !(p.de && p.ate)) e.size(p.casas, { gridUnits: true });
    if (p.abaixo) e.belowTokens();
    if (para) e.forUsers(para);
    if (p.espera) e.waitUntilFinished(p.espera);
  }
  try {
    seq.play()?.catch?.((e) => console.warn(`${MODULE_ID} | a animação da armadilha falhou:`, e));
  } catch (e) {
    console.warn(`${MODULE_ID} | não foi possível tocar a animação da armadilha:`, e);
    return null;
  }
  return passos.map((p) => p.arquivo);
}

/**
 * O token de quem tem a armadilha — achado como o sistema acha o de onde
 * anima (activeTokenOf: o ligado, ou qualquer um na cena aberta), para o
 * módulo saber se o sistema vai tocar a animação ou não.
 */
export function tokenDoDono(dono) {
  try { return dono?.getActiveTokens?.(true)?.[0] || dono?.getActiveTokens?.()?.[0] || null; }
  catch (e) { return null; }
}

/**
 * A ARMADILHA DISPARA: o que ela faz, no lugar certo — pelo mecanismo da
 * receita do item (o escolhido na janela, ou o sugerido). O que voa sai da
 * PRÓPRIA armadilha (a origem da linha, o centro do círculo, ou um lado
 * fixo dela), não de quem a tem: quem a tem pode estar longe dali. Com a
 * puxada do item (ou o arquivo próprio da ação) e sem token de quem a tem,
 * ela toca no atingido (o que voa, do mesmo lado fixo).
 * @returns {string[]|null} os arquivos tocados (para os testes)
 */
export function tocarArmadilha({ area, arm, item = null, acao, tokenDoc, g = globalThis } = {}) {
  if (typeof g.Sequence !== "function" || !tokenDoc) return null;
  const qual = animacaoDaAcao(acao);
  if (qual.tipo === "nenhuma" || qual.tipo === "sistema") return null;
  const m = medidasDoToken(tokenDoc, g);
  const vitima = centroAtual(tokenDoc, m);
  const escalaToken = Math.max(m.w, m.h, 1);
  const geo = geometriaDaArmadilha(area);
  const soMestres = !!tokenDoc.hidden;
  const db = g.Sequencer?.Database;
  if (qual.tipo !== "mecanismo") {
    if (qual.tipo === "puxada" && /^autoanimations\./.test(qual.arquivo) && !existeNoSequencer(qual.arquivo, db)) return null;
    const passos = qual.projetil
      ? [{ arquivo: qual.arquivo, de: origemDoDisparo(geo, vitima, area?.id, m.gs), ate: vitima }]
      : [{ arquivo: qual.arquivo, em: vitima, casas: 1.5 * escalaToken }];
    return tocarPlano(passos, { soMestres }, g);
  }
  const receita = item?.flags?.[MODULE_ID]?.armadilha ?? null;
  const dano = String(acao?.damageType ?? arm?.dano ?? "");
  const mecanismo = receita ? mecanismoDaArmadilha(receita)
    : (MECANISMOS_DE_ARMADILHA[arm?.mecanismo] ? arm.mecanismo : mecanismoDaArmadilha({ dano }));
  const mec = MECANISMOS_DE_ARMADILHA[mecanismo];
  const comSom = sonsLigados(g) && psfxPresente(g);
  const passos = planoDaAnimacao({
    mecanismo, dano, vitima, geo, semente: area?.id ?? "", gridPx: m.gs,
    gridM: Number(tokenDoc.parent?.grid?.distance) || Number(g.canvas?.grid?.distance) || 1.5, escalaToken,
    existe: (k) => existeNoSequencer(`autoanimations.${k}`, db),
    som: comSom ? (k) => somDaAnimacao(k, { elem: dano || undefined, ...(mec?.som ? { som: mec.som } : {}) }) : null,
  });
  return tocarPlano(passos, { soMestres }, g);
}

/**
 * Uma rolagem contra a armadilha: o atributo da ficha (como a rolagem do
 * atributo na própria ficha) contra a dificuldade, com +1D por habilidade do
 * guia que a ficha tiver.
 * @returns {Promise<{result, pericias, extra, sucesso}|null>}
 */
export async function rolarTeste(actor, chave, cd, especs, g = globalThis) {
  const dice = SIS.dice;
  const effects = SIS.effects;
  if (typeof dice?.rollLigeia !== "function" || typeof dice?.resolveAttr !== "function") return null;
  const attr = dice.resolveAttr(actor, chave);
  const rm = actor?.system?.rollMods ?? {};
  const pericias = periciasQueValem(actor?.items ?? [], especs, chave, {
    ativo: (it, fx) => { try { return !!effects?.effectIsActive?.(it, fx); } catch (e) { return false; } },
    nivelAlcanca: (a, r) => (typeof effects?.levelMeets === "function" ? effects.levelMeets(a, r) : true),
  });
  const extra = pericias.filter((p) => !p.jaConta).length;
  const rr = dice.rerollFor?.(actor, chave) ?? {};
  const cr = dice.critFor?.(actor, chave) ?? {};
  let forceCrit = false;
  try { forceCrit = !!dice.hasAutoCrit?.(actor, chave); } catch (e) { forceCrit = false; }
  const result = await dice.rollLigeia({
    attribute: attr?.value ?? 0,
    improvement: (attr?.dice || 0) + (attr?.rollDice || 0) + (rm.all?.dice || 0) + extra,
    bonus: (rm.all?.bonus || 0) + (attr?.rollBonus || 0),
    difficulty: Number(cd) || 0,
    reroll1: rr.reroll1 ?? 0, reroll6: rr.reroll6 ?? 0,
    critBonus: cr.critBonus ?? 0, failBonus: cr.failBonus ?? 0,
    forceCrit,
  });
  return { result, pericias, extra, sucesso: result?.outcome === "success" };
}

/* ------------------------------------------------------------------ */
/*  Desarmar, revelar, ligar, tirar                                    */
/* ------------------------------------------------------------------ */

/** A armadilha está escondida dos jogadores agora? (Pelo documento: o Mestre pode ter mexido na region à mão.) */
export function estaEscondida(area, g = globalThis) {
  if (!area) return false;
  if (area.documentName === "Region") return area.visibility !== (g.CONST?.REGION_VISIBILITY?.ALWAYS ?? 2);
  if ("hidden" in area) return !!area.hidden;
  return !!armadilhaDe(area)?.escondida;
}

/** Revela (ou esconde) a armadilha dos jogadores. Esconder tira também o "à vista de todos" da plantada mal. */
export async function revelarArea(area, sim = true, g = globalThis) {
  if (!area?.update) return false;
  const upd = { [`flags.${MODULE_ID}.armadilha.escondida`]: !sim };
  if (!sim && armadilhaDe(area)?.aVistaDeTodos) upd[`flags.${MODULE_ID}.armadilha.aVistaDeTodos`] = false;
  const V = g.CONST?.REGION_VISIBILITY ?? {};
  if (area.documentName === "Region") upd.visibility = sim ? (V.ALWAYS ?? 2) : (V.GAMEMASTER ?? 1);
  else upd.hidden = !sim;
  try { await area.update(upd); return true; } catch (e) { console.warn(`${MODULE_ID} | revelar a armadilha:`, e); return false; }
}

/** Liga (ou desliga) a armadilha: desligada, ninguém a dispara (e ela fica cinza). */
export async function ligarArea(area, sim = true) {
  if (!area?.update) return false;
  const cor = sim ? COR : COR_DESLIGADA;
  const upd = { [`flags.${MODULE_ID}.armadilha.desligada`]: !sim };
  if (area.documentName === "Region") upd.color = cor;
  else { upd.fillColor = cor; upd.borderColor = cor; }
  try { await area.update(upd); return true; } catch (e) { console.warn(`${MODULE_ID} | ligar a armadilha:`, e); return false; }
}

/** Desarmar (o Mestre, a pedido de quem clicou): a rolagem e, dando certo, a armadilha sai do mapa. */
export async function desarmar(pedido, g = globalThis) {
  const scene = g.game?.scenes?.get?.(pedido?.cena);
  const area = scene ? SIS.areas?.areaPorId?.(scene, pedido.area) : null;
  const arm = armadilhaDe(area);
  const tokenDoc = scene?.tokens?.get?.(pedido?.token);
  const actor = tokenDoc?.actor;
  if (!arm || !actor) return null;
  if (pedido.de && !podeMexer(pedido.de, tokenDoc, g)) return null;
  const attr = (arm.atributos ?? []).includes(pedido.attr) ? pedido.attr : (arm.atributos?.[0] ?? "agilidade");
  const deJogador = !!actor.hasPlayerOwner;
  // EM COMBATE, com a economia de ações ligada: desarmar é uma ação padrão.
  const combate = g.game?.combat;
  const emCombate = !!combate?.started && !!combate.combatants?.some?.((c) => c?.actor === actor || c?.actor?.uuid === actor.uuid);
  if (emCombate && SIS.acoes?.actionEconomyOn?.() && typeof SIS.acoes.spendActions === "function") {
    const r = await SIS.acoes.spendActions(actor, "standard", { motivo: `desarmar ${arm.nome}`, quiet: true });
    if (r && r.ok === false) {
      await postar(cartao({ titulo: arm.nome, linhas: [`<strong>${esc(actor.name)}</strong> não tem a ação padrão nesta rodada para desarmar a armadilha.`] }),
        { alias: arm.nome, para: [...mestres(g), ...donosDe(actor, g)] }, g);
      return "sem-acao";
    }
  }
  const teste = await rolarTeste(actor, attr, arm.desarmar, PERICIAS[arm.tipo]?.desarmar ?? [], g);
  if (!teste) return null;
  const rotulo = `Desarmar (${ROTULO_DO_ATRIBUTO[attr] ?? attr}) — ${arm.nome}`;
  const oculta = !deJogador || !!actor.system?.rollHidden;
  if (!teste.sucesso) {
    await postarRolagem(actor, teste, rotulo, cartao({
      linhas: [`<strong>${esc(actor.name)}</strong> não conseguiu desarmar a armadilha.${habilidadesEmTexto(teste)}`],
      botoes: botoesDeDesarmar(arm, scene.id, area.id),
    }), { oculta }, g);
    return "falhou";
  }
  await postarRolagem(actor, teste, rotulo, cartao({
    linhas: [`<strong>${esc(actor.name)}</strong> desarmou a armadilha — ela saiu do mapa.${habilidadesEmTexto(teste)}`],
  }), { oculta }, g);
  await SIS.areas?.apagarAreas?.(scene, [area.id]);
  return "desarmou";
}

/** Tirar do mapa (o Mestre, ou quem armou, a pedido dele). */
export async function tirarDoMapa(pedido, g = globalThis) {
  const scene = g.game?.scenes?.get?.(pedido?.cena);
  const area = scene ? SIS.areas?.areaPorId?.(scene, pedido.area) : null;
  const arm = armadilhaDe(area);
  if (!arm) return null;
  const u = g.game?.users?.get?.(pedido.de ?? g.game?.user?.id);
  const dono = await donoAsync(arm, g);
  const pode = !!u && (u.isGM || (() => { try { return !!dono?.testUserPermission?.(u, "OWNER"); } catch (e) { return false; } })());
  if (!pode) return null;
  await SIS.areas?.apagarAreas?.(scene, [area.id]);
  if (!u.isGM) await postar(cartao({ titulo: arm.nome, linhas: [`${esc(u.name)} tirou a armadilha do mapa.`] }), { alias: arm.nome }, g);
  return "tirou";
}

/* ------------------------------------------------------------------ */
/*  O socket                                                           */
/* ------------------------------------------------------------------ */

/** Pede ao Mestre (ou faz aqui, se este cliente é o dele). */
export async function pedirAoMestre(pedido, g = globalThis) {
  const gm = g.game?.users?.activeGM;
  if (!gm) {
    aviso("As armadilhas precisam do Mestre na mesa.", g);
    return false;
  }
  const msg = { ...pedido, para: gm.id, de: g.game.user.id };
  if (gm.id === g.game.user.id) {
    await enfileirar(() => atender(msg, g));
    return true;
  }
  g.game.socket?.emit?.(CANAL, msg);
  return true;
}

/** O que chega pelo socket: só o Mestre a quem foi mandado atende. */
export function receber(msg, g = globalThis) {
  if (!msg || msg.para !== g.game?.user?.id) return null;
  return enfileirar(() => atender(msg, g));
}

export async function atender(msg, g = globalThis) {
  if (msg?.tipo === "entrou") return resolverEntrada(msg, g);
  if (msg?.tipo === "desarmar") return desarmar(msg, g);
  if (msg?.tipo === "tirar") return tirarDoMapa(msg, g);
  return null;
}

/* ------------------------------------------------------------------ */
/*  O chat                                                             */
/* ------------------------------------------------------------------ */

const classeDoChat = (g) => g.ChatMessage ?? g.CONFIG?.ChatMessage?.documentClass ?? null;
export const mestres = (g = globalThis) => (g.game?.users?.filter?.((u) => u.isGM)?.map?.((u) => u.id) ?? []);
export function donosDe(actor, g = globalThis) {
  return g.game?.users?.filter?.((u) => !u.isGM && (() => { try { return actor?.testUserPermission?.(u, "OWNER"); } catch (e) { return false; } })())
    ?.map?.((u) => u.id) ?? [];
}

/** Um cartão sem rolagem. `para` = sussurrado a esses usuários. */
async function postar(html, { alias = null, para = null } = {}, g = globalThis) {
  const CM = classeDoChat(g);
  if (!CM?.create) return null;
  const data = { content: html, speaker: alias ? { alias: `☠ ${alias}` } : (CM.getSpeaker?.() ?? {}) };
  if (para?.length) data.whisper = [...new Set(para)];
  try { return await CM.create(data); } catch (e) { console.warn(`${MODULE_ID} | cartão da armadilha:`, e); return null; }
}

/** Um cartão com a rolagem (o rótulo e o resultado como nas rolagens do sistema). */
async function postarRolagem(actor, teste, rotulo, corpo, { oculta = false } = {}, g = globalThis) {
  const CM = classeDoChat(g);
  if (!CM?.create) return null;
  let cabeca = `<strong>${esc(rotulo)}</strong>`;
  try { if (typeof SIS.dice?.buildRollFlavor === "function") cabeca = SIS.dice.buildRollFlavor({ label: rotulo, result: teste.result }); }
  catch (e) { /* o rótulo simples */ }
  const data = {
    speaker: CM.getSpeaker?.({ actor }) ?? {}, flavor: cabeca + corpo,
    rolls: teste.result?.roll ? [teste.result.roll] : [], sound: g.CONFIG?.sounds?.dice,
  };
  if (oculta) { data.whisper = mestres(g); data.blind = true; }
  try { return await CM.create(data); } catch (e) { console.warn(`${MODULE_ID} | rolagem da armadilha:`, e); return null; }
}

/** O token de quem clicou (o selecionado dele nesta cena; ou o do personagem dele). */
function tokenDoUsuario(scene, g = globalThis) {
  if (!scene) return null;
  if (g.canvas?.scene?.id === scene.id) {
    const sel = (g.canvas?.tokens?.controlled ?? []).map((t) => t.document ?? t).find((d) => d?.actor?.isOwner);
    if (sel) return sel;
  }
  const meu = g.game?.user?.character;
  if (!meu) return null;
  return Array.from(scene.tokens ?? []).find((d) => d?.actorId === meu.id || d?.actor?.id === meu.id) ?? null;
}

/** Desarmar: confere o token e a distância aqui; o Mestre rola. */
export async function pedirDesarme(cenaId, areaId, attr, g = globalThis) {
  const scene = g.game?.scenes?.get?.(cenaId);
  const area = scene ? SIS.areas?.areaPorId?.(scene, areaId) : null;
  if (!armadilhaDe(area)) return aviso("Essa armadilha não está mais no mapa.", g);
  const tokenDoc = tokenDoUsuario(scene, g);
  if (!tokenDoc) return aviso("Selecione o seu token, perto da armadilha, para desarmá-la.", g);
  if (!pertoDaArea(area, tokenDoc, g)) return aviso(`${tokenDoc.name} precisa estar perto da armadilha (numa casa vizinha) para desarmá-la.`, g);
  return pedirAoMestre({ tipo: "desarmar", cena: cenaId, area: areaId, token: tokenDoc.id, attr }, g);
}

/** Os botões dos cartões. */
export async function aoClicarNoBotao(btn, g = globalThis) {
  const d = btn?.dataset ?? {};
  const acao = d.ligeiaArmadilha;
  if (acao === "desarmar") return pedirDesarme(d.cena, d.area, d.attr, g);
  if (acao === "tirar") return pedirAoMestre({ tipo: "tirar", cena: d.cena, area: d.area }, g);
  if (!g.game?.user?.isGM) return aviso("Só o Mestre mexe nisto.", g);
  const scene = g.game?.scenes?.get?.(d.cena);
  const area = scene ? SIS.areas?.areaPorId?.(scene, d.area) : null;
  const arm = armadilhaDe(area);
  if (!arm) return aviso("Essa armadilha não está mais no mapa.", g);
  if (acao === "revelar") {
    const revelar = estaEscondida(area, g);
    if (!(await revelarArea(area, revelar, g))) return aviso(`Não consegui ${revelar ? "revelar" : "esconder"} ${arm.nome}.`, g);
    if (revelar) {
      await postar(cartao({ titulo: arm.nome, linhas: ["Há uma armadilha aqui — ela agora aparece no mapa."],
        botoes: botoesDeDesarmar(arm, scene.id, area.id) }), { alias: arm.nome }, g);
    }
    g.ui?.notifications?.info?.(`${arm.nome}: ${revelar ? "revelada aos jogadores" : "escondida dos jogadores"}.`);
    return revelar ? "revelada" : "escondida";
  }
  if (acao === "ligar") {
    const ligar = !!arm.desligada;
    if (!(await ligarArea(area, ligar))) return aviso(`Não consegui ${ligar ? "ligar" : "desligar"} ${arm.nome}.`, g);
    g.ui?.notifications?.info?.(`${arm.nome}: ${ligar ? "ligada — volta a disparar" : "desligada — ninguém a dispara até ligar de novo"}.`);
    return ligar ? "ligada" : "desligada";
  }
  return null;
}

/** Liga os botões de um cartão do chat (renderChatMessageHTML). */
export function ligarCartao(message, html, g = globalThis) {
  const el = html?.querySelectorAll ? html : (html?.[0] ?? null);
  if (!el?.querySelectorAll) return;
  for (const btn of el.querySelectorAll("[data-ligeia-armadilha]")) {
    if (btn.dataset?.ligado) continue;
    if (btn.dataset) btn.dataset.ligado = "1";
    btn.addEventListener("click", (ev) => {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      aoClicarNoBotao(btn, g).catch?.((e) => console.warn(`${MODULE_ID} | botão da armadilha:`, e));
    });
  }
}

/* ------------------------------------------------------------------ */
/*  A AÇÃO CONTÍNUA: o começo do turno                                 */
/* ------------------------------------------------------------------ */

/** No começo do turno, quem foi pego por uma armadilha contínua e continua dentro dela é atacado de novo. */
export function aoMudarTurno(combat, changed, options, userId, g = globalThis) {
  try {
    if (!souOMestre(g) || !changed || (!("turn" in changed) && !("round" in changed))) return 0;
    const tokenDoc = combat?.combatant?.token;
    const actor = tokenDoc?.actor;
    if (!actor || !FICHAS_QUE_PISAM.includes(actor.type)) return 0;
    const m = medidasDoToken(tokenDoc, g);
    const dentro = dentroPara(m);
    const c = centroAtual(tokenDoc, m);
    let n = 0;
    for (const area of armadilhasDaCena(tokenDoc.parent)) {
      const arm = armadilhaDe(area);
      if (arm.frequencia !== "continua" || !(arm.pegos ?? []).includes(actor.uuid) || !dentro(area, c)) continue;
      enfileirar(() => dispararArmadilha(area, tokenDoc, g));
      n++;
    }
    return n;
  } catch (e) {
    console.warn(`${MODULE_ID} | armadilha (turno):`, e);
    return 0;
  }
}

/* ------------------------------------------------------------------ */
/*  Colocar no mapa                                                    */
/* ------------------------------------------------------------------ */

/**
 * Cria a área da armadilha na cena. O Mestre a cria escondida (a region só
 * para o Mestre no V14; o template escondido no V13); um jogador, à vista —
 * pelo sistema, que pede ao Mestre se o jogador não puder criar regions.
 */
export async function criarAreaDaArmadilha(scene, geo, arm, g = globalThis) {
  const A = SIS.areas;
  if (!A || !scene) return null;
  const user = g.game?.user;
  const escondida = !!arm?.escondida;
  const tpl = {
    t: geo.t, user: user?.id, x: geo.x, y: geo.y, distance: geo.distance, direction: geo.direction ?? 0, angle: 0, width: geo.width ?? 0,
    fillColor: COR, borderColor: COR, hidden: escondida,
    flags: { "ligeia-rpg": { transient: false }, [MODULE_ID]: { armadilha: arm } },
  };
  let criados = [];
  try {
    if (user?.isGM) {
      if (A.usaRegions?.(scene) && typeof A.dadosDeRegion === "function") {
        const dados = A.dadosDeRegion(tpl, scene);
        dados.name = `☠ ${arm.nome}`.slice(0, 60);
        dados.color = COR;
        const V = g.CONST?.REGION_VISIBILITY ?? {};
        dados.visibility = escondida ? (V.GAMEMASTER ?? 1) : (V.ALWAYS ?? 2);
        criados = await scene.createEmbeddedDocuments("Region", [dados]);
      } else {
        criados = await scene.createEmbeddedDocuments(A.nomeDoDocumento?.(scene) ?? "MeasuredTemplate", [tpl]);
      }
    } else if (typeof A.criarAreas === "function") {
      criados = await A.criarAreas(scene, [{ ...tpl, hidden: false }]);
    }
  } catch (e) {
    console.warn(`${MODULE_ID} | não consegui pôr a armadilha no mapa:`, e);
    return null;
  }
  return (Array.isArray(criados) ? criados[0] : criados) ?? null;
}

/**
 * Escolher o lugar no mapa, com a prévia do sistema. O CÍRCULO segue o
 * mouse (encaixado no centro da casa) e o clique confirma. O RETÂNGULO
 * segue o mouse encaixado na grade (os cantos nos vértices das casas); o
 * primeiro clique o fixa, o mouse o gira em volta dele — de 90 em 90°, ou
 * de 15 em 15° com o Shift — e o segundo clique confirma. O botão direito
 * desiste.
 * @returns {Promise<{x, y, direcao}|null>} (no retângulo, x e y são a origem da linha do sistema)
 */
export function escolherLugar(forma, g = globalThis) {
  const canvas = g.canvas;
  const Previa = SIS.previa?.PreviaDeArea;
  if (!canvas?.stage || typeof Previa !== "function") {
    aviso("Não consegui abrir a escolha do lugar no mapa (o sistema mudou?).", g);
    return Promise.resolve(null);
  }
  const retangulo = forma.t === "ray";
  const centroDaTela = (() => {
    try { const p = canvas.stage.pivot; return { x: p.x, y: p.y }; } catch (e) { return { x: 0, y: 0 }; }
  })();
  const M = g.CONST?.GRID_SNAPPING_MODES;
  const grade = canvas.grid;
  const semGrade = !grade || !!grade.isGridless;
  const encaixar = (pt, modo) => {
    try {
      return !semGrade && modo != null && typeof grade.getSnappedPoint === "function" ? grade.getSnappedPoint({ x: pt.x, y: pt.y }, { mode: modo }) : null;
    } catch (e) { return null; }
  };
  const encaixe = (pt) => encaixar(pt, M?.CENTER) ?? pt;
  // Só a grade quadrada tem vértices onde os cantos do retângulo caem.
  const quadrada = !semGrade && (grade.isSquare ?? (grade.type == null || grade.type === 1));
  const gs = Number(grade?.size) || Number(canvas.scene?.grid?.size) || 100;
  const gd = Number(grade?.distance) || Number(canvas.scene?.grid?.distance) || 1.5;
  const noRetangulo = (pt, dir) => retanguloNaGrade(pt, {
    comprimento: forma.distance, largura: forma.width, direcao: dir, gs, gd,
    grade: semGrade ? "livre" : quadrada ? "quadrada" : "centro",
    vertice: (p) => encaixar(p, M?.VERTEX), centroDaCasa: (p) => encaixar(p, M?.CENTER),
  });
  let direcao = 0;
  let ancora = null;
  let lugar = retangulo ? noRetangulo(centroDaTela, direcao) : null;
  let origem = retangulo ? { x: lugar.x, y: lugar.y } : { ...centroDaTela };
  const geo = () => (retangulo
    ? { t: "ray", x: origem.x, y: origem.y, distance: forma.distance, width: forma.width, direction: direcao }
    : { t: "circle", x: origem.x, y: origem.y, distance: forma.distance });
  const previa = new Previa(geo(), { preenchimento: COR, borda: "#ffffff" });
  previa.desenhar();
  const camada = previa.camada;
  const pontoDo = (ev) => {
    if (camada && typeof ev?.getLocalPosition === "function") return ev.getLocalPosition(camada);
    if (camada && ev?.data?.getLocalPosition) return ev.data.getLocalPosition(camada);
    return ancora ?? origem;
  };
  const comShift = (ev) => !!(ev?.shiftKey ?? ev?.data?.originalEvent?.shiftKey ?? ev?.nativeEvent?.shiftKey)
    || !!g.game?.keyboard?.isModifierActive?.("Shift");
  // O retângulo: a direção pelo mouse (em volta do primeiro clique) e o lugar encaixado de novo.
  const girarPara = (p, ev) => {
    if (p.x === ancora.x && p.y === ancora.y) return;
    direcao = direcaoEncaixada((Math.atan2(p.y - ancora.y, p.x - ancora.x) * 180) / Math.PI, comShift(ev));
    lugar = noRetangulo(ancora, direcao);
  };
  const mostrar = () => {
    if (retangulo) { origem = { x: lugar.x, y: lugar.y }; previa.girar(direcao); }
    previa.mover(origem.x, origem.y);
  };
  return new Promise((resolve) => {
    let fase = "lugar";
    let fim = false;
    let ultimo = 0;
    const acabar = (r) => {
      if (fim) return;
      fim = true;
      canvas.stage.off("mousemove", mover);
      canvas.stage.off("mousedown", clicar);
      if (canvas.app?.view) canvas.app.view.oncontextmenu = null;
      previa.destruir();
      resolve(r);
    };
    const mover = (ev) => {
      if (fim) return;
      const agora = Date.now();
      if (agora - ultimo < 20) return;
      ultimo = agora;
      const p = pontoDo(ev);
      if (!retangulo) origem = encaixe(p);
      else if (fase === "lugar") lugar = noRetangulo(p, direcao);
      else girarPara(p, ev);
      mostrar();
    };
    const clicar = (ev) => {
      if (fim) return;
      ev?.stopPropagation?.();
      const p = pontoDo(ev);
      if (!retangulo) {
        origem = encaixe(p);
        mostrar();
        acabar({ x: origem.x, y: origem.y, direcao: 0 });
        return;
      }
      if (fase === "lugar") {
        ancora = { x: p.x, y: p.y };
        lugar = noRetangulo(ancora, direcao);
        mostrar();
        fase = "girar";
        g.ui?.notifications?.info?.("Agora gire o retângulo com o mouse — de 90 em 90°; com o Shift, livre — e clique para confirmar (botão direito desiste).");
        return;
      }
      girarPara(p, ev);
      mostrar();
      acabar({ x: lugar.x, y: lugar.y, direcao });
    };
    canvas.stage.on("mousemove", mover);
    canvas.stage.on("mousedown", clicar);
    if (canvas.app?.view) canvas.app.view.oncontextmenu = (ev) => { ev?.preventDefault?.(); acabar(null); };
    g.ui?.notifications?.info?.(retangulo ? "Clique onde fica o retângulo da armadilha — ele se encaixa nas casas; depois você o gira (botão direito desiste)."
      : "Clique onde fica a armadilha (botão direito desiste).");
  });
}

/**
 * O cartão de quando a armadilha vai para o mapa — com a rolagem de plantar,
 * se houve (`plantio`: { actor, teste, rotulo }). A escondida e a do Mestre
 * vão só para os Mestres (com os botões dele); a do jogador, à vista.
 */
async function avisarColocada(area, arm, scene, g = globalThis, plantio = null) {
  const ids = { cena: scene.id, area: area.id };
  const doMestre = !!arm.doMestre;
  const quem = esc(plantio?.actor?.name ?? g.game?.user?.name ?? "");
  const comoFoi = !plantio ? ""
    : arm.aVistaDeTodos
      ? `<strong>${quem}</strong> não conseguiu esconder a armadilha: ela ficou <strong>à vista de todos</strong> — quem passa a vê e para antes, sem rolar Percepção.${habilidadesEmTexto(plantio.teste)}`
      : `<strong>${quem}</strong> plantou a armadilha${arm.escondida ? " — escondida dos jogadores" : ""}.${habilidadesEmTexto(plantio.teste)}`;
  const regras = "Quem entra rola Percepção: quem percebe para antes; quem não percebe pisa nela e sofre o ataque. Quem a armou e os aliados dele passam sem disparar."
    + (arm.frequencia === "continua" ? " Quem for pego e continuar dentro é atacado de novo no começo de cada turno." : "");
  const corpo = doMestre
    ? {
      titulo: `${arm.nome} — no mapa, ${arm.escondida ? "escondida dos jogadores" : "à vista de todos"}`,
      linhas: [comoFoi, esc(resumoParaOMestre(arm)), arm.aVistaDeTodos ? "" : regras],
      botoes: [botao("revelar", "👁 Revelar/esconder", ids), botao("ligar", "⏻ Ligar/desligar", ids), botao("tirar", "✖ Tirar do mapa", ids)],
    }
    : {
      titulo: `${arm.nome} — no mapa`,
      linhas: [plantio ? comoFoi : `${quem} armou a armadilha.`, esc(resumoParaOMestre(arm))],
      botoes: [botao("tirar", "✖ Tirar do mapa", ids)],
    };
  if (plantio?.teste) {
    // A rolagem de quem plantou: a do Mestre (ou a de uma ficha que rola escondido) só os Mestres veem.
    const oculta = doMestre || !plantio.actor?.hasPlayerOwner || !!plantio.actor?.system?.rollHidden;
    return postarRolagem(plantio.actor, plantio.teste, plantio.rotulo, cartao(corpo), { oculta }, g);
  }
  return postar(cartao(corpo), { alias: arm.nome, para: doMestre ? mestres(g) : null }, g);
}

/**
 * COLOCAR NO MAPA: escolher o lugar, rolar para plantar (24/12) e criar a
 * área com a armadilha. A rolagem é de quem tem a armadilha (a ficha da
 * ação): o atributo de preparar, com +1D por habilidade de preparar do guia,
 * contra a dificuldade de plantar. Na falha, ela vai à vista de todos. A
 * ameaça natural vai sem rolar.
 */
export async function colocarNoMapa(actor, item, g = globalThis) {
  const receita = item?.flags?.[MODULE_ID]?.armadilha;
  if (!receita) { aviso("Este equipamento não é uma armadilha da Criação de Armadilhas.", g); return null; }
  const scene = g.canvas?.scene;
  if (!scene) { aviso("Abra a cena em que a armadilha vai ficar.", g); return null; }
  if (!SIS.areas) await carregarSistema();
  const forma = formaDaArmadilha(receita, scene.grid?.distance ?? g.canvas?.grid?.distance);
  if (!(forma.distance > 0)) { aviso("A armadilha não tem tamanho de área.", g); return null; }
  const quem = actor ?? item.actor ?? item.parent ?? null;
  const s = acertarEstado(receita);
  const cd = dificuldadeDePlantar(s);
  if (cd != null && !quem) { aviso("Plantar a armadilha pede a ficha de quem a tem (abra-a e use \"Colocar no mapa\" de lá).", g); return null; }
  const lugar = await escolherLugar(forma, g);
  if (!lugar) return null;
  let plantio = null;
  if (cd != null) {
    const teste = await rolarTeste(quem, s.prepararAttr, cd, PERICIAS[s.tipo]?.preparar ?? [], g);
    if (!teste) { aviso("Não consegui rolar para plantar a armadilha (o sistema mudou?): ela não foi para o mapa.", g); return null; }
    plantio = { actor: quem, teste, rotulo: `Plantar (${ROTULO_DO_ATRIBUTO[s.prepararAttr] ?? s.prepararAttr}) — ${s.nome.trim() || "Armadilha"}` };
  }
  const doMestre = !!g.game?.user?.isGM;
  const aVistaDeTodos = !!plantio && !plantio.teste.sucesso;
  const arm = dadosDaArmadilhaNoMapa(receita, {
    itemUuid: item.uuid ?? null, donoUuid: quem?.uuid ?? null, autor: g.game?.user?.id ?? null,
    escondida: doMestre && !aVistaDeTodos, doMestre, aVistaDeTodos,
  });
  const area = await criarAreaDaArmadilha(scene, { t: forma.t, x: lugar.x, y: lugar.y, distance: forma.distance,
    direction: lugar.direcao ?? 0, width: forma.width ?? 0 }, arm, g);
  if (!area?.id) { aviso("Não consegui pôr a armadilha no mapa.", g); return null; }
  await avisarColocada(area, arm, scene, g, plantio);
  if (aVistaDeTodos) aviso(`${arm.nome}: a rolagem de plantar falhou (contra ${cd}) — ela ficou à vista de todos.`, g);
  return area;
}

/**
 * Na ficha: o clique em "Colocar no mapa" de uma armadilha passa por aqui
 * antes de chegar ao sistema (que, sozinho, não teria o que fazer com ele).
 */
export function ligarColocarNaFicha(app, html, g = globalThis) {
  const El = g.HTMLElement;
  const el = El && app?.element instanceof El ? app.element : (html?.[0] ?? html ?? app?.element);
  if (!el?.addEventListener || el.dataset?.ligeiaArmadilhaMapa) return;
  if (el.dataset) el.dataset.ligeiaArmadilhaMapa = "1";
  el.addEventListener("click", (ev) => {
    const btn = ev.target?.closest?.('[data-action="itemRoll"]');
    if (!btn) return;
    const actor = app?.document ?? app?.actor;
    const item = actor?.items?.get?.(btn.closest?.("[data-item-id]")?.dataset?.itemId);
    const acao = item?.system?.actions?.[Number(btn.dataset?.actionIndex ?? 0)];
    if (!item?.flags?.[MODULE_ID]?.armadilha || !ehAcaoDeColocar(acao)) return;
    ev.preventDefault();
    ev.stopPropagation();
    colocarNoMapa(actor, item, g).catch((e) => console.warn(`${MODULE_ID} | colocar a armadilha no mapa:`, e));
  }, true);
}

/* ------------------------------------------------------------------ */
/*  As armadilhas da 0.31.0 (migracoes.mjs)                            */
/* ------------------------------------------------------------------ */

export const VERSAO_ARMADILHAS_NO_MAPA = "0.32.0";

/**
 * A armadilha que veio da 0.31.0: ganha "Colocar no mapa" (no FIM da lista,
 * para os índices das outras ações não mudarem), e o ataque da contínua em
 * área deixa de pôr uma área até o fim da cena — quem fica no mapa agora é
 * a do Colocar no mapa. A animação escolhida fica; a área da padrão deixa
 * de procurar a área que ficava. Null = nada a mudar.
 */
export function acertarArmadilhaAntiga(dados) {
  const receita = dados?.flags?.[MODULE_ID]?.armadilha;
  if (dados?.type !== "equipamento" || !receita || typeof receita !== "object") return null;
  if (dados?.flags?.[MODULE_ID]?.armadilhaNoMapa === VERSAO_ARMADILHAS_NO_MAPA) return null;
  const acoes = JSON.parse(JSON.stringify(dados.system?.actions ?? []));
  let mudou = false;
  for (const a of acoes) {
    if (!ehAtaqueDaArmadilha(a) || !a.persistArea) continue;
    Object.assign(a, { persistArea: false, persistRounds: "1", persistDurationMode: "rounds", persistTrigger: "both",
                       persistRerollAttack: false, persistSustain: "none" });
    const area = a.aaConfig?.metaData?.area;
    if (area?.persistente) { delete area.persistente; delete area.rotulo; }
    mudou = true;
  }
  if (!acoes.some(ehAcaoDeColocar)) { acoes.push(acaoDeColocar(receita)); mudou = true; }
  if (!mudou) return null;
  return { "system.actions": acoes, [`flags.${MODULE_ID}.armadilhaNoMapa`]: VERSAO_ARMADILHAS_NO_MAPA };
}

registrarMigracaoDeItem({
  acertar: acertarArmadilhaAntiga,
  aviso: (n) => `Livro do Jogador: ${n} armadilha(s) das fichas ganharam "Colocar no mapa" — a armadilha fica no mapa (escondida dos jogadores) e quem entra rola Percepção.`,
});

/* ------------------------------------------------------------------ */
/*  As armadilhas de antes da 0.33.0: sem o XP, com o que ela faz       */
/* ------------------------------------------------------------------ */

export const VERSAO_ARMADILHAS_SEM_XP = "0.33.0";

/** Os pedaços de XP que a 0.31.0 e a 0.32.0 escreviam na ficha e no resumo. */
const TEXTOS_DE_XP = [
  ["system.description", /\s*\(Desafio \d+ para o XP\)/g],
  ["system.description", /\n?<p><em>Vencer a armadilha[^<]*<\/em><\/p>/g],
  ["system.notes", / · vencê-la dá \d+ XP/g],
];

/**
 * A armadilha de antes da 0.33.0 (pedido de 23/12): sai o XP — da ficha, do
 * resumo e da receita (a mesa distribui o XP de outro jeito) —, e a animação
 * padrão do ataque passa a mostrar o que ela FAZ (as mandíbulas, os dardos,
 * o gás...), pelo nome e pela descrição. A animação puxada fica, com a nova
 * padrão guardada debaixo dela; "Sem animação" continua calado. Uma vez só
 * por armadilha. Null = nada a mudar.
 */
export function acertarArmadilhaSemXP(dados, { existe = null } = {}) {
  const receita = dados?.flags?.[MODULE_ID]?.armadilha;
  if (dados?.type !== "equipamento" || !receita || typeof receita !== "object") return null;
  if (dados?.flags?.[MODULE_ID]?.armadilhaVersao === VERSAO_ARMADILHAS_SEM_XP) return null;
  const up = { [`flags.${MODULE_ID}.armadilhaVersao`]: VERSAO_ARMADILHAS_SEM_XP };
  const textos = {};
  for (const [campo, re] of TEXTOS_DE_XP) {
    const chave = campo.split(".")[1];
    const antes = textos[campo] ?? String(dados.system?.[chave] ?? "");
    textos[campo] = antes.replace(re, "");
  }
  for (const [campo, texto] of Object.entries(textos)) {
    if (texto !== String(dados.system?.[campo.split(".")[1]] ?? "")) up[campo] = texto;
  }
  if ("desafioXP" in receita) up[`flags.${MODULE_ID}.armadilha.-=desafioXP`] = null;
  // A animação: só onde já havia uma (a padrão, ou a puxada com a padrão
  // guardada) — a armadilha salva com as animações automáticas desligadas
  // continua sem.
  const acoes = JSON.parse(JSON.stringify(dados.system?.actions ?? []));
  const animada = acoes.some((a) => a?.aaConfig && typeof a.aaConfig === "object" && Object.keys(a.aaConfig).length && !ehSilencio(a.aaConfig));
  if (animada) {
    const copia = { name: dados.name, type: dados.type, system: { ...dados.system, actions: acoes }, flags: dados.flags };
    animarItem(copia, { existe: existe ?? criarVerificador() });
    if (JSON.stringify(acoes) !== JSON.stringify(dados.system?.actions ?? [])) up["system.actions"] = acoes;
  }
  return up;
}

registrarMigracaoDeItem({
  acertar: (dados) => acertarArmadilhaSemXP(dados),
  aviso: (n) => `Livro do Jogador: ${n} armadilha(s) das fichas ficaram sem o XP do guia e ganharam a animação do que fazem (as mandíbulas, os dardos, o gás...). A animação que você puxou ficou.`,
});

/* ------------------------------------------------------------------ */
/*  As armadilhas de antes da 0.49.0: plantar, desarmar, a área, as      */
/*  condições e o dano                                                  */
/* ------------------------------------------------------------------ */

/** A marca de quem já tem as regras de plantar e desarmar de agora (as marcadas "0.44.0" a "0.48.0" passam de novo). */
export const VERSAO_ARMADILHAS_PLANTAR = "0.49.0";

/**
 * A armadilha de antes da 0.49.0 (pedidos de 24/12):
 *   · PREPARAR E DESARMAR passam a rolar contra a de plantar (02:43) — o
 *     rótulo e a dificuldade das ações que ainda são as de antes
 *     (acoesComDesarmarDeAgora); na ficha, as linhas de desarmar e armar e o
 *     parágrafo de preparar;
 *   · "COLOCAR NO MAPA" passa a dizer a rolagem de plantar de agora (a de
 *     Perceber, a área — o raio no círculo, a cada 6 m² no retângulo —, as
 *     condições pelo peso delas, o dano a menos, as duas defesas) e a
 *     Percepção com a área — o rótulo, no mesmo lugar da lista, se ainda for
 *     o de uma das versões de antes: a 0.43.0 (sem plantar), a 0.44.0 (a área
 *     nos m², um passo a cada 3 m²), a 0.45.0 (sem as condições), a 0.46.0
 *     (2 abaixo da de Perceber, sem o dano a menos, o Inconsciente +5) e a
 *     0.47.0 (2 abaixo da de Perceber); o resto da ação fica;
 *   · a FICHA, a dificuldade de Perceber com a área, a nota da área e o
 *     parágrafo de plantar.
 * Só onde o texto ainda é o que elas escreviam (fichaComAsRegrasDePlantar):
 * o que foi mudado à mão fica. A regra vale mesmo sem a migração: "Colocar
 * no mapa" lê a receita. Uma vez só. Null = nada a mudar (a armadilha nova
 * já sai assim).
 */
export function acertarArmadilhaPlantar(dados) {
  const receita = dados?.flags?.[MODULE_ID]?.armadilha;
  if (dados?.type !== "equipamento" || !receita || typeof receita !== "object") return null;
  if (dados?.flags?.[MODULE_ID]?.armadilhaPlantar === VERSAO_ARMADILHAS_PLANTAR) return null;
  const up = {};
  const acoes = dados.system?.actions ?? [];
  const i = acoes.findIndex(ehAcaoDeColocar);
  const rotulo = acaoDeColocar(receita).label;
  if (i >= 0 && acoes[i].label !== rotulo && rotulosAntigosDoColocar(receita).includes(acoes[i].label)) {
    const novas = JSON.parse(JSON.stringify(acoes));
    novas[i].label = rotulo;
    up["system.actions"] = novas;
  }
  const desarmar = acoesComDesarmarDeAgora(up["system.actions"] ?? acoes, receita);
  if (desarmar) up["system.actions"] = desarmar;
  const antes = String(dados.system?.description ?? "");
  const depois = fichaComAsRegrasDePlantar(antes, receita);
  if (depois !== antes) up["system.description"] = depois;
  if (!Object.keys(up).length) return null;
  up[`flags.${MODULE_ID}.armadilhaPlantar`] = VERSAO_ARMADILHAS_PLANTAR;
  return up;
}

registrarMigracaoDeItem({
  acertar: (dados) => acertarArmadilhaPlantar(dados),
  aviso: (n) => `Livro do Jogador: ${n} armadilha(s) das fichas passaram a rolar para plantar no mapa — e para desarmar e armar, contra a mesma dificuldade — (a partir da dificuldade de Perceber, +1 a cada 3m de raio no círculo ou a cada 6 m² no retângulo, + cada condição pelo quão forte é — o Inconsciente, +10 —, −1 por ponto de dano a menos que o da tabela — sem dano, o da tabela inteiro —, −1 com duas defesas; na falha, ela fica à vista de todos) — e a área tira 1 da dificuldade de Perceber pelos mesmos passos.`,
});

/* ------------------------------------------------------------------ */
/*  Os ganchos                                                         */
/* ------------------------------------------------------------------ */

globalThis.Hooks?.on?.("renderActorSheetV2", (app, html) => ligarColocarNaFicha(app, html));
globalThis.Hooks?.on?.("renderActorSheet", (app, html) => ligarColocarNaFicha(app, html));
globalThis.Hooks?.on?.("renderChatMessageHTML", (message, html) => ligarCartao(message, html));
globalThis.Hooks?.on?.("preMoveToken", (tokenDoc, movement, operation) => aoPlanejarMovimento(tokenDoc, movement, operation));
globalThis.Hooks?.on?.("moveToken", (tokenDoc, movement, operation, user) => aoMoverToken(tokenDoc, movement, operation, user));
globalThis.Hooks?.on?.("updateCombat", (combat, changed, options, userId) => aoMudarTurno(combat, changed, options, userId));
globalThis.Hooks?.once?.("ready", async () => {
  await carregarSistema();
  globalThis.game?.socket?.on?.(CANAL, (msg) => receber(msg));
  const mod = globalThis.game?.modules?.get?.(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { colocarArmadilhaNoMapa: colocarNoMapa });
});
