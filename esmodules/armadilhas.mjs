/**
 * LIGEIA — CRIAÇÃO DE ARMADILHAS: a janela (pedido de 22/12)
 * ===========================================================================
 * Como a Criação de Magias, um botão no cabeçalho da ficha (personagem e NPC)
 * abre a oficina; ao salvar, a armadilha entra na ficha em EQUIPAMENTOS.
 *
 * A janela segue os passos do Guia de Armadilhas (as regras ficam em
 * armadilhas-dados.mjs): 1 Desafio · 2 Tipo · 3 Frequência · 4 Ataque ·
 * 5 Dano · 6 Área · 7 Condições e efeitos · 8 Preparação · 9 Custo — mais o
 * nome, a descrição, o gatilho e o que se percebe e se faz com ela. Ao lado, a
 * ficha da armadilha como na Lista de Armadilhas do guia, refeita a cada
 * mudança; em cima, os números da tabela. A ANIMAÇÃO mostra o que ela faz
 * (as mandíbulas, os dardos, o gás...): a janela sugere pelo texto e deixa
 * escolher (animacoes.mjs, MECANISMOS_DE_ARMADILHA).
 *
 * No equipamento, "Colocar no mapa" a põe na cena: quem entra rola Percepção
 * (armadilhas-mapa.mjs, pedido de 23/12). Para pô-la, quem a tem rola para
 * PLANTÁ-LA (pedidos de 24/12): a dificuldade parte da de Perceber do
 * Desafio (9 no Desafio 1–3); a área soma 1 nela e tira 1 da de
 * perceber a cada 3m de raio (no círculo) ou a cada 6 m² (no retângulo);
 * cada condição e efeito soma pelo quão forte é (+1 a +5, o Inconsciente
 * +10; além da cena, +1 a mais); o dano escolhido abaixo do da tabela tira 1
 * por ponto (sem dano, o da tabela inteiro); duas defesas tiram 1 dela. A
 * janela mostra as duas, de onde elas saem, o peso de cada condição e o do
 * dano. Desarmar e armar são contra a mesma de plantar (02:43).
 *
 * Salvar cria o equipamento (categoria "Armadilha") com as animações padrão
 * do módulo — se a configuração "Animações automáticas nas magias criadas e
 * nos itens encantados" estiver ligada — e, se marcado, paga o material da
 * bolsa (com troco; sem dinheiro, a armadilha entra sem ser cobrada, como no
 * equipamento arrastado para a ficha).
 *
 * O ataque da armadilha rola o bônus fixo da tabela, sem atributo de quem a
 * tem: para isso a lista de atributos de ataque do sistema ganha "Nenhum (só
 * o bônus)".
 */

import {
  ALEM_DA_CENA_NO_PLANTAR, DESAFIO_MAX, DESAFIO_MIN, DUAS_DEFESAS_NO_PLANTAR, EFEITO, FORMAS_DA_AREA, METROS_DE_RAIO_POR_PASSO,
  METROS_QUADRADOS_POR_PASSO, PESO_NO_PLANTAR, ROTULO_DA_DEFESA, ROTULO_DO_ATRIBUTO, ROTULO_DO_DANO, TEMPOS, TIPOS,
  acertarEstado, ataqueDaArmadilha, contaDoPerceber, contaDoPlantar, custoDoPreparo, danoAMenosNoPlantar, danoDaArmadilha, danoDaTabela,
  dificuldadeDeDesarmar,
  dificuldadeDePerceber, dificuldadeDePlantar, efeitosDoTipo, estadoInicial, faixaDoAtaque, fichaDaArmadilha, itemDaArmadilha,
  linhaDoDesafio, medidaDaArea, passosDaArea, pesoDoEfeitoNoPlantar, pesoDosEfeitosNoPlantar, problemasDaArmadilha, rotuloDaDificuldade,
  tempoDePreparo,
} from "./armadilhas-dados.mjs";
import { ESTILO } from "./criacao.mjs";
import { animarItem, criarVerificador, MECANISMOS_DE_ARMADILHA, ORDEM_DOS_MECANISMOS, sugestaoDeMecanismo } from "./animacoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** As fichas que ganham o botão. */
export const FICHAS_COM_ARMADILHAS = ["personagem", "npc"];
/** O atributo de ataque "nenhum": a rolagem é só 2d6 + o bônus da ação. */
export const SEM_ATRIBUTO = "nenhum";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const opcoes = (pares, atual) => pares.map(([v, r]) => `<option value="${esc(v)}" ${String(v) === String(atual) ? "selected" : ""}>${esc(r)}</option>`).join("");

/* ------------------------------------------------------------------ */
/*  A bolsa                                                            */
/* ------------------------------------------------------------------ */

const VALOR = { platina: 1000, ouro: 100, prata: 10, cobre: 1 };
const emCobre = (b) => Object.entries(VALOR).reduce((t, [k, v]) => t + Math.max(0, Math.floor(Number(b?.[k]) || 0)) * v, 0);
function deCobre(c) {
  let resto = Math.max(0, Math.floor(c));
  const out = {};
  for (const [k, v] of Object.entries(VALOR)) { out[k] = Math.floor(resto / v); resto -= out[k] * v; }
  return out;
}

/**
 * Tira o material da bolsa (em moedas de ouro), com troco — a mesma conta do
 * sistema ao arrastar um equipamento. Sem dinheiro, nada sai.
 * @returns {{ok: boolean, coins: object, faltam: number}} `faltam` em cobre
 */
export function pagarDaBolsa(bolsa, ouro) {
  const tinha = emCobre(bolsa);
  const preco = Math.max(0, Math.floor(Number(ouro) || 0)) * VALOR.ouro;
  if (preco > tinha) return { ok: false, coins: deCobre(tinha), faltam: preco - tinha };
  return { ok: true, coins: deCobre(tinha - preco), faltam: 0 };
}

/* ------------------------------------------------------------------ */
/*  Salvar                                                             */
/* ------------------------------------------------------------------ */

/** A configuração "Animações automáticas nas magias criadas e nos itens encantados" está ligada? */
function animacoesLigadas(g = globalThis.game) {
  try { return g?.settings?.get?.(MODULE_ID, "animacoesAutomaticas") !== false; } catch (e) { return true; }
}

/**
 * Salva a armadilha na ficha: o equipamento, com as animações padrão (se
 * ligadas), e — se pedido e se houver preço — o material pago da bolsa.
 * @returns {Promise<{item: object, pago: boolean, faltam: number}>}
 */
export async function salvarArmadilha(actor, estado, { animar = null, existe = null, g = globalThis } = {}) {
  const s = acertarEstado(estado);
  const problemas = problemasDaArmadilha(s);
  if (problemas.length) throw new Error(problemas.join(" "));
  const dados = itemDaArmadilha(s);
  if (animar ?? animacoesLigadas(g.game)) {
    let verifica = existe;
    if (!verifica) { try { verifica = criarVerificador(); } catch (e) { verifica = undefined; } }
    animarItem(dados, verifica ? { existe: verifica } : {});
  }
  const [item] = await actor.createEmbeddedDocuments("Item", [dados], { ligeiaArmadilha: true });
  const ouro = Number(dados.system.cost?.ouro) || 0;
  let pago = false;
  let faltam = 0;
  if (s.pagar && ouro > 0) {
    const r = pagarDaBolsa(actor.system?.coins, ouro);
    if (r.ok) { await actor.update({ "system.coins": r.coins }); pago = true; }
    else faltam = r.faltam;
  }
  return { item, pago, faltam };
}

/* ------------------------------------------------------------------ */
/*  A janela                                                           */
/* ------------------------------------------------------------------ */

const ApplicationV2 = globalThis.foundry?.applications?.api?.ApplicationV2 ?? class {};

export class CriacaoArmadilhaApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ligeia-armadilha-{id}",
    classes: ["ligeia-criacao", "ligeia-armadilha"],
    window: { title: "Criação de Armadilhas", icon: "fa-solid fa-skull-crossbones", resizable: true },
    position: { width: 1060, height: 820 },
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.armadilha = acertarEstado(estadoInicial({ pagar: actor?.type === "personagem", ...(options.estado ?? {}) }));
    this.rolagens = {};
  }

  get title() { return `Criação de Armadilhas — ${this.actor?.name ?? ""}`; }

  /* ---------------- as mudanças ---------------- */

  #trocar(mudanca) {
    this.armadilha = acertarEstado({ ...this.armadilha, ...mudanca });
    return this.render();
  }

  /** Um campo simples: nome, tipo, desafio, frequência, defesas, dano, área... */
  definir(campo, valor) {
    const s = this.armadilha;
    if (campo === "tipo") {
      const t = TIPOS[valor] ? valor : s.tipo;
      // O gatilho e o peso de exemplo acompanham o tipo, se ainda eram os de exemplo.
      const gatilho = Object.values(TIPOS).some((x) => x.gatilho === s.gatilho) ? TIPOS[t].gatilho : s.gatilho;
      const peso = Object.values(TIPOS).some((x) => x.peso === s.peso) ? TIPOS[t].peso : s.peso;
      // O atributo de preparar também, se era o do tipo de antes.
      const prepararAttr = s.prepararAttr === (TIPOS[s.tipo]?.preparar?.atributo ?? "") ? (TIPOS[t].preparar?.atributo ?? "") : s.prepararAttr;
      return this.#trocar({ tipo: t, gatilho, peso, prepararAttr });
    }
    if (campo === "desafio") return this.#trocar({ desafio: Number(valor) });
    if (campo === "ataque") return this.#trocar({ ataque: valor === "" ? null : Number(valor) });
    if (["pagar", "soInimigos"].includes(campo)) return this.#trocar({ [campo]: !!valor });
    return this.#trocar({ [campo]: valor });
  }

  mudarDesafio(delta) { return this.#trocar({ desafio: (Number(this.armadilha.desafio) || 1) + Math.sign(delta) }); }

  /** Liga ou desliga uma condição ou efeito. */
  marcarEfeito(id, ligado) {
    const efeitos = this.armadilha.efeitos.filter((e) => e.id !== id);
    if (ligado && EFEITO[id]) efeitos.push({ id, anula: EFEITO[id].anula ?? "", duradouro: false, quantos: 1, tipoContinuo: "" });
    const ordem = efeitosDoTipo(this.armadilha.tipo).map((e) => e.id);
    efeitos.sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));
    return this.#trocar({ efeitos });
  }

  /** Um detalhe de um efeito escolhido: quem anula, dura além da cena, quantos, o tipo do dano contínuo. */
  mudarEfeito(id, campo, valor) {
    return this.#trocar({ efeitos: this.armadilha.efeitos.map((e) => (e.id === id ? { ...e, [campo]: valor } : e)) });
  }

  acrescentar(lista) {
    const s = this.armadilha;
    if (lista === "perceber") {
      return this.#trocar({ perceberExtras: [...s.perceberExtras, { texto: "O personagem encontra o painel que controla a armadilha.", cd: dificuldadeDePerceber(s) + 2 }] });
    }
    return this.#trocar({ interacoes: [...s.interacoes, { atributo: "agilidade", dificuldade: "interagir", tempo: "movimento", texto: "" }] });
  }

  tirar(lista, i) {
    const k = lista === "perceber" ? "perceberExtras" : "interacoes";
    return this.#trocar({ [k]: this.armadilha[k].filter((_, j) => j !== Number(i)) });
  }

  mudarLinha(lista, i, campo, valor) {
    const k = lista === "perceber" ? "perceberExtras" : "interacoes";
    return this.#trocar({ [k]: this.armadilha[k].map((x, j) => (j === Number(i) ? { ...x, [campo]: valor } : x)) });
  }

  async salvar() {
    const s = this.armadilha;
    const problemas = problemasDaArmadilha(s);
    if (problemas.length) return globalThis.ui?.notifications?.warn?.(problemas.join(" "));
    try {
      const r = await salvarArmadilha(this.actor, s);
      const ouro = custoDoPreparo(s.desafio).vo;
      const pagamento = r.pago ? ` — ${ouro.toLocaleString("pt-BR")} Vo pagos da bolsa`
        : r.faltam ? ` — faltou dinheiro para os ${ouro.toLocaleString("pt-BR")} Vo do material: entrou sem ser cobrada` : "";
      globalThis.ui?.notifications?.info?.(`${this.actor.name}: ${r.item?.name ?? s.nome} em Equipamentos${pagamento}.`);
      return this.close();
    } catch (e) {
      console.error(`${MODULE_ID} | Criação de Armadilhas:`, e);
      return globalThis.ui?.notifications?.error?.(`Não deu para salvar a armadilha: ${e.message}`);
    }
  }

  /* ---------------- desenho ---------------- */

  async _renderHTML() {
    const s = this.armadilha;
    const el = globalThis.document?.createElement?.("div") ?? { innerHTML: "" };
    el.className = "criacao-raiz";
    const problemas = problemasDaArmadilha(s);
    el.innerHTML = `${ESTILO}${ESTILO_ARMADILHA}
      ${this.#barra()}
      <section class="cr-corpo ar-corpo">
        <div class="ar-form" data-rolagem="form">${this.#formulario()}</div>
        <aside class="ar-ficha" data-rolagem="ficha">
          ${problemas.length ? `<div class="cr-problemas">Falta: <ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
            : `<div class="cr-pronto">Pronta para salvar. Depois, em Equipamentos, "Colocar no mapa" a põe na cena (escondida dos jogadores, se for você, Mestre)${
              dificuldadeDePlantar(s) == null ? " — a ameaça natural vai sem rolagem"
                : ` — rolando ${ROTULO_DO_ATRIBUTO[s.prepararAttr]} contra ${dificuldadeDePlantar(s)} para plantá-la; na falha, ela fica à vista de todos`}.</div>`}
          <div class="ar-bloco">${fichaDaArmadilha(s)}</div>
        </aside>
      </section>
      <footer class="cr-rodape">
        <button type="button" data-acao="cancelar">Cancelar</button>
        <span class="cr-espaco"></span>
        ${s.tipo !== "natural" ? `<label class="ar-pagar" title="Tira o material da bolsa de ${esc(this.actor?.name ?? "")}, com troco. Sem dinheiro, a armadilha entra sem ser cobrada.">
          <input type="checkbox" data-campo="pagar" ${s.pagar ? "checked" : ""}> Pagar o material da bolsa (${custoDoPreparo(s.desafio).vo.toLocaleString("pt-BR")} Vo)</label>` : ""}
        <button type="button" class="cr-criar" data-acao="salvar" ${problemas.length ? "disabled" : ""}><i class="fa-solid fa-floppy-disk"></i> Salvar na ficha</button>
      </footer>`;
    return el;
  }

  #barra() {
    const s = this.armadilha;
    const l = linhaDoDesafio(s.desafio);
    const c = custoDoPreparo(s.desafio);
    return `<div class="cr-bolsos">
      <span><b>Desafio ${s.desafio}</b></span>
      <span><b>Ataque</b> +${ataqueDaArmadilha(s)} · <b>Dano</b> ${s.dano ? `+${danoDaArmadilha(s)}` : "—"}</span>
      <span><b>Perceber</b> ${dificuldadeDePerceber(s)} · ${dificuldadeDePlantar(s) == null ? `<b>Desarmar</b> ${dificuldadeDeDesarmar(s)}`
        : `<b>Plantar e desarmar</b> ${dificuldadeDePlantar(s)}`} · <b>Interagir</b> ${l.interagir}</span>
      <span><b>Material</b> ${s.tipo === "natural" ? "—" : `${c.vo.toLocaleString("pt-BR")} Vo`}${s.tipo === "magica" ? ` · <b>${c.pm} PM</b> por preparo` : ""}</span>
    </div>`;
  }

  #formulario() {
    const s = this.armadilha;
    const t = TIPOS[s.tipo];
    const l = linhaDoDesafio(s.desafio);
    const sel = (campo, pares, atual, extra = "") => `<select data-campo="${campo}" ${extra}>${opcoes(pares, atual)}</select>`;
    const atributos = Object.entries(ROTULO_DO_ATRIBUTO);
    const partes = [];
    partes.push(`<fieldset><legend>Nome e descrição</legend>
      <input type="text" data-campo="nome" value="${esc(s.nome)}" placeholder="Nome da armadilha (ex.: Boca de Lobo)">
      <textarea data-campo="descricao" rows="2" placeholder="O que ela é e como funciona (ex.: dois arcos de metal dentados, presos a uma mola...)">${esc(s.descricao)}</textarea>
    </fieldset>`);
    partes.push(`<fieldset><legend>1 · Desafio</legend>
      <div class="ar-desafio">
        <button type="button" data-acao="desafio" data-valor="-1" ${s.desafio <= DESAFIO_MIN ? "disabled" : ""}>−</button>
        <input type="number" data-campo="desafio" min="${DESAFIO_MIN}" max="${DESAFIO_MAX}" value="${s.desafio}">
        <button type="button" data-acao="desafio" data-valor="1" ${s.desafio >= DESAFIO_MAX ? "disabled" : ""}>+</button>
        <span class="cr-dica">Desafio ${l.de}${Number.isFinite(l.ate) ? `–${l.ate}` : "+"} na tabela: ele dá o ataque, o dano e as dificuldades.</span>
      </div>
    </fieldset>`);
    partes.push(`<fieldset><legend>2 · Tipo</legend>
      <div class="ar-opcoes">${Object.entries(TIPOS).map(([k, x]) => `<label><input type="radio" name="ar-tipo" data-campo="tipo" value="${k}" ${s.tipo === k ? "checked" : ""}> ${esc(x.nome)}</label>`).join("")}</div>
      <p class="cr-dica">${esc(t.descricao)} Perceber: ${esc(t.perceber.join(", "))}. Desarmar (${t.desarmar.atributos.map((a) => ROTULO_DO_ATRIBUTO[a]).join(" ou ")}): ${esc(t.desarmar.habilidades.join(", "))}.</p>
    </fieldset>`);
    partes.push(`<fieldset><legend>3 · Frequência</legend>
      <div class="ar-opcoes">
        <label><input type="radio" name="ar-freq" data-campo="frequencia" value="unica" ${s.frequencia === "unica" ? "checked" : ""}> Ação única</label>
        <label><input type="radio" name="ar-freq" data-campo="frequencia" value="continua" ${s.frequencia === "continua" ? "checked" : ""}> Ação contínua</label>
      </div>
      <p class="cr-dica">${s.frequencia === "continua" ? "Ataca os alvos a cada rodada em que eles permanecerem no espaço da armadilha. No mapa, quem for pego e continuar dentro é atacado de novo no começo de cada turno."
        : "Age uma vez e termina. Rearmável conta como única se for preciso uma ação dos jogadores para agir de novo."}</p>
    </fieldset>`);
    partes.push(`<fieldset><legend>4 · Ataque</legend>
      <div class="ar-linha">
        <label>Ataque ${sel("ataque", faixaDoAtaque(s.desafio).map((v) => [v, `+${v}`]), ataqueDaArmadilha(s))}</label>
        <label>contra ${sel("defesa", t.defesas.map((d) => [d, ROTULO_DA_DEFESA[d]]), s.defesa)}</label>
        <label>ou ${sel("defesa2", [["", "—"], ...t.defesas.filter((d) => d !== s.defesa).map((d) => [d, ROTULO_DA_DEFESA[d]])], s.defesa2)}</label>
      </div>
      <p class="cr-dica">A rolagem de ataque da tabela no Desafio ${s.desafio}: ${faixaDoAtaque(s.desafio).map((v) => `+${v}`).join(", ")}. A ação rola 2d6 + o bônus — sem atributo de quem tem a armadilha.${
        !t.preparar ? "" : s.defesa2 ? ` Com duas defesas, plantá-la fica mais fácil: −${DUAS_DEFESAS_NO_PLANTAR}.`
          : ` Com uma segunda defesa, plantá-la fica mais fácil (−${DUAS_DEFESAS_NO_PLANTAR}).`}</p>
    </fieldset>`);
    // O dano se escolhe (24/12, 02:15): de 1 até o da tabela; cada ponto a menos tira 1 da dificuldade de plantar.
    const tabela = danoDaTabela(s);
    const valores = Array.from({ length: tabela }, (_, i) => tabela - i).map((v) => [v === tabela ? "" : String(v),
      `+${v}${v === tabela ? " (o da tabela)" : t.preparar ? ` (−${tabela - v} para plantar)` : ""}`]);
    const menos = danoAMenosNoPlantar(s);
    partes.push(`<fieldset><legend>5 · Dano</legend>
      <div class="ar-linha">
        <label>Tipo ${sel("dano", [...t.danos.map((d) => [d, ROTULO_DO_DANO[d]]), ["", "Sem dano"]], s.dano)}</label>
        ${s.dano && tabela > 1 ? `<label>Dano ${sel("danoValor", valores, s.danoValor == null ? "" : String(s.danoValor))}</label>`
          : `<span>${s.dano ? `${ROTULO_DO_DANO[s.dano]} +${danoDaArmadilha(s)}` : "sem dano"}</span>`}
      </div>
      <p class="cr-dica">Na tabela: ação única ${l.unica.alvo} (alvo) / ${l.unica.area} (área); ação contínua ${l.continua.alvo} (alvo) / ${l.continua.area} (área).${
        t.preparar ? ` O dano se escolhe, de 1 até o da tabela (+${tabela}): cada ponto a menos tira 1 da dificuldade de plantar; sem dano, −${tabela}.${
          menos ? ` <b>Agora: −${menos} para plantar.</b>` : ""}` : " O dano se escolhe, de 1 até o da tabela."}</p>
    </fieldset>`);
    partes.push(`<fieldset><legend>6 · Área de ação</legend>
      <div class="ar-opcoes">
        <label><input type="radio" name="ar-alcance" data-campo="alcance" value="alvo" ${s.alcance === "alvo" ? "checked" : ""}> Um alvo</label>
        <label><input type="radio" name="ar-alcance" data-campo="alcance" value="area" ${s.alcance === "area" ? "checked" : ""}> Uma área</label>
      </div>
      ${s.alcance === "area" ? `<div class="ar-linha">
        <label>Forma ${sel("forma", Object.entries(FORMAS_DA_AREA), s.forma)}</label>
        ${s.forma === "retangulo"
          ? `<label>Largura <input type="text" class="ar-num" data-campo="largura" value="${esc(s.largura)}"> m</label>
        <label>Comprimento <input type="text" class="ar-num" data-campo="tamanho" value="${esc(s.tamanho)}"> m</label>`
          : `<label>Raio <input type="text" class="ar-num" data-campo="tamanho" value="${esc(s.tamanho)}"> m</label>`}
        ${s.tipo === "magica" ? `<label><input type="checkbox" data-campo="soInimigos" ${s.soInimigos ? "checked" : ""}> Só inimigos</label>` : ""}
      </div>
      <p class="cr-dica">${s.forma === "retangulo"
        ? "O retângulo é a linha do sistema: com 1,5m de largura, uma linha (os pêndulos, um corredor de lâminas); mais largo, um piso inteiro. Em \"Colocar no mapa\", ele se encaixa nas casas da grade e gira de 90 em 90° (com o Shift, livre)"
        : "Em \"Colocar no mapa\", a armadilha fica com esta área"}; usado pela ficha, o ataque põe a área onde você clicar — sem limite de distância de quem a tem.</p>` : ""}
      <p class="cr-dica ar-area">${this.#contaDaArea()}</p>
    </fieldset>`);
    partes.push(this.#animacao());
    partes.push(`<fieldset><legend>7 · Condições e efeitos <small>(opcional)</small></legend>
      <p class="cr-dica">Valem nos alvos que a armadilha acerta e duram até o fim da cena; um atributo os anula — ou duram além da cena, e só cuidados médicos ou magia os anulam.
      ${s.tipo === "magica" ? "" : "Os marcados com ¹ no guia são só das mágicas."}</p>
      ${t.preparar ? `<p class="cr-dica ar-peso-dica">Cada um pesa na dificuldade de plantar, pelo quão forte é — de +1 (Lento, Surdo, Abalado...) a +5 (Dominado, Transforma...), e o Inconsciente, +${PESO_NO_PLANTAR.inconsciente}; as penalidades, por ponto; o que dura além da cena, +${ALEM_DA_CENA_NO_PLANTAR} a mais.${
        s.efeitos.length ? ` <b>Agora: +${pesoDosEfeitosNoPlantar(s)} para plantar.</b>` : ""}</p>` : ""}
      <div class="ar-efeitos">${efeitosDoTipo(s.tipo).map((def) => this.#efeito(def)).join("")}</div>
    </fieldset>`);
    partes.push(`<fieldset><legend>8 e 9 · Preparação e custo</legend>
      ${t.preparar ? `<div class="ar-linha">
          <label>Preparar e plantar com ${sel("prepararAttr", atributos, s.prepararAttr)}</label>
          <span>preparar contra ${dificuldadeDeDesarmar(s)} (${rotuloDaDificuldade(dificuldadeDeDesarmar(s))}) · ${tempoDePreparo(s.desafio)}</span>
        </div>
        <p class="cr-dica">Valem ${esc(t.preparar.habilidades.join(", "))}. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: ${custoDoPreparo(s.desafio).vo.toLocaleString("pt-BR")} Vo${t.preparar.pm ? `; ${custoDoPreparo(s.desafio).pm} PM a cada preparo (a ação de preparar gasta)` : ""}.</p>
        <div class="ar-linha ar-plantar"><span><b>Plantar no mapa</b>: ${ROTULO_DO_ATRIBUTO[s.prepararAttr]} contra <b>${dificuldadeDePlantar(s)}</b> (${rotuloDaDificuldade(dificuldadeDePlantar(s))})</span></div>
        <p class="cr-dica">A dificuldade de plantar é ${esc(contaDoPlantar(s))} — e é a mesma de desarmar e de armar. Quem tem a armadilha rola ao pô-la no mapa (o Mestre também), com as mesmas habilidades; na falha, ela vai para o mapa à vista de todos — quem passa a vê e para antes, sem rolar Percepção.</p>`
        : `<p class="cr-dica">Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente. Não têm preço.</p>`}
      ${s.tipo === "natural" ? `<div class="ar-linha"><label>Desarmar com ${sel("desarmarAttr", [["", "Mente ou Agilidade (as duas)"], ["mente", "Mente"], ["agilidade", "Agilidade"]], s.desarmarAttr)}</label></div>` : ""}
      <div class="ar-linha"><label>Peso <input type="text" class="ar-num" data-campo="peso" value="${esc(s.peso)}"></label></div>
    </fieldset>`);
    partes.push(`<fieldset><legend>Gatilho</legend>
      <input type="text" data-campo="gatilho" value="${esc(s.gatilho)}" placeholder="O que a dispara (ex.: entrar no espaço ocupado pela armadilha, pisando na base)">
    </fieldset>`);
    partes.push(`<fieldset><legend>Perceber</legend>
      <p class="cr-dica">Resultado ${dificuldadeDePerceber(s)}: ${s.tipo === "natural" ? "encontra a ameaça" : "encontra a armadilha"} — ${esc(contaDoPerceber(s))}. Acrescente o que mais se nota (o painel, a abertura na parede...).</p>
      ${s.perceberExtras.map((x, i) => `<div class="ar-linha">
        <label>Resultado <input type="number" class="ar-num" data-lista="perceber" data-indice="${i}" data-sub="cd" value="${x.cd}"></label>
        <input type="text" class="ar-texto" data-lista="perceber" data-indice="${i}" data-sub="texto" value="${esc(x.texto)}">
        <button type="button" class="ar-tirar" data-acao="tirar" data-lista="perceber" data-indice="${i}" title="Tirar">✕</button></div>`).join("")}
      <button type="button" class="ar-mais" data-acao="mais" data-lista="perceber">+ o que mais se percebe</button>
    </fieldset>`);
    const cds = [["interagir", `Interagir (${l.interagir})`], ["desarmar", `Desarmar (${dificuldadeDeDesarmar(s)})`], ["perceber", `Perceber (${dificuldadeDePerceber(s)})`], ["facil", "Fácil (8)"]];
    partes.push(`<fieldset><legend>Interagir</legend>
      <p class="cr-dica">Desarmar (${t.desarmar.atributos.map((a) => ROTULO_DO_ATRIBUTO[a]).join(" ou ")} contra ${dificuldadeDeDesarmar(s)})${t.preparar ? ` e armar (${ROTULO_DO_ATRIBUTO[s.prepararAttr]} contra ${dificuldadeDeDesarmar(s)})` : ""} entram sozinhos. Acrescente o que mais se pode fazer com ela (saltar por cima, quebrar, travar...).</p>
      ${s.interacoes.map((x, i) => `<div class="ar-linha">
        <select data-lista="interacao" data-indice="${i}" data-sub="atributo">${opcoes(atributos, x.atributo)}</select>
        <select data-lista="interacao" data-indice="${i}" data-sub="dificuldade">${opcoes(cds, x.dificuldade)}</select>
        <select data-lista="interacao" data-indice="${i}" data-sub="tempo">${opcoes(Object.entries(TEMPOS), x.tempo)}</select>
        <input type="text" class="ar-texto" data-lista="interacao" data-indice="${i}" data-sub="texto" value="${esc(x.texto)}" placeholder="O que se faz (ex.: saltar por cima de um dos espaços)">
        <button type="button" class="ar-tirar" data-acao="tirar" data-lista="interacao" data-indice="${i}" title="Tirar">✕</button></div>`).join("")}
      <button type="button" class="ar-mais" data-acao="mais" data-lista="interacao">+ interação</button>
    </fieldset>`);
    return partes.join("");
  }

  /** O que a área faz nas dificuldades (24/12): no círculo, o raio; no retângulo, os m². */
  #contaDaArea() {
    const s = this.armadilha;
    const n = passosDaArea(s);
    const planta = dificuldadeDePlantar(s) != null;
    const muda = `${planta ? "+1 para plantar e " : ""}−1 para perceber`;
    if (s.alcance !== "area") {
      return `Um alvo ocupa um espaço: a área não muda as dificuldades (na área, ${muda} a cada ${METROS_DE_RAIO_POR_PASSO}m de raio no círculo, `
        + `ou a cada ${METROS_QUADRADOS_POR_PASSO} m² no retângulo).`;
    }
    const regra = s.forma === "retangulo"
      ? `No retângulo, a cada ${METROS_QUADRADOS_POR_PASSO} m² inteiros (largura × comprimento), ${muda}`
      : `No círculo, a cada ${METROS_DE_RAIO_POR_PASSO}m inteiros de raio, ${muda}`;
    if (!n) return `${regra}: com ${medidaDaArea(s)}, a área ainda não muda as dificuldades.`;
    const tirou = linhaDoDesafio(s.desafio).perceber - dificuldadeDePerceber(s);
    return `${regra}: <b>${medidaDaArea(s)}</b> — ${planta ? `<b>+${n}</b> para plantar e ` : ""}<b>−${tirou}</b> para perceber${tirou < n ? " (a de perceber não cai abaixo de 1)" : ""}.`;
  }

  /** A animação: o que ela faz (a sugerida pelo texto, ou a escolhida). */
  #animacao() {
    const s = this.armadilha;
    const sug = sugestaoDeMecanismo(s);
    const id = s.animacao || sug.id;
    const m = MECANISMOS_DE_ARMADILHA[id];
    const ONDE = {
      alvo: "toca no atingido",
      chao: "sai do chão, debaixo do atingido",
      projetil: "voa até o atingido, saindo da própria armadilha (da origem da linha, ou de um lado fixo dela)",
      area: "enche a área da armadilha, e o golpe cai no atingido",
      runa: "o símbolo acende onde a armadilha está, e o golpe cai no atingido",
    };
    // A cor muda com o dano só onde o mecanismo tem a do elemento (o virote de fogo, a runa necrótica...).
    const cor = s.dano && (m.usaElemento || m.porElemento?.[s.dano]) ? ` A cor é a do dano (${ROTULO_DO_DANO[s.dano]}).` : "";
    const automatica = `Automática — ${MECANISMOS_DE_ARMADILHA[sug.id].nome} (${sug.pista === "texto" ? "pelo nome e pela descrição" : "pelo tipo e pelo dano"})`;
    return `<fieldset><legend>Animação — o que ela faz</legend>
      <div class="ar-linha"><select data-campo="animacao">${opcoes([["", automatica], ...ORDEM_DOS_MECANISMOS.map((k) => [k, MECANISMOS_DE_ARMADILHA[k].nome])], s.animacao)}</select></div>
      <p class="cr-dica">${esc(m.nome)}: ${ONDE[m.onde]}.${cor} No mapa, ela toca no lugar certo sozinha; usada pela ficha, pelo Automated Animations (a partir do seu token). Para uma animação que não está na lista, configure o item no Automated Animations e puxe-a na ficha, como nas magias.</p>
    </fieldset>`;
  }

  /** Uma linha da tabela de Condições e Efeitos. */
  #efeito(def) {
    const s = this.armadilha;
    const sel = s.efeitos.find((e) => e.id === def.id);
    const t = TIPOS[s.tipo];
    // O peso na dificuldade de plantar (01:49): o da tabela; nas penalidades, por ponto.
    const peso = t.preparar ? `<small class="ar-peso" title="na dificuldade de plantar">+${PESO_NO_PLANTAR[def.id] ?? 1}${def.cada ? " cada" : ""}</small>` : "";
    const marca = `<label class="ar-efeito-nome"><input type="checkbox" data-efeito="${def.id}" ${sel ? "checked" : ""}> ${esc(def.nome)}${def.magica ? "¹" : ""}${peso}</label>`;
    if (!sel) return `<div class="ar-efeito">${marca}</div>`;
    const detalhes = [];
    if (def.cond || def.bonus) {
      detalhes.push(`<label>anula <select data-efeito-campo="${def.id}" data-sub="anula">${opcoes([["", def.ateSeLevantar ? "— (até se levantar)" : "—"], ...Object.entries(ROTULO_DO_ATRIBUTO)], sel.anula)}</select></label>`);
    }
    if (def.cada) detalhes.push(`<label>quantos <input type="number" class="ar-num" min="1" data-efeito-campo="${def.id}" data-sub="quantos" value="${sel.quantos}"></label>`);
    if (def.cond === "dano_continuo") {
      detalhes.push(`<label>de <select data-efeito-campo="${def.id}" data-sub="tipoContinuo">${opcoes(t.danos.map((d) => [d, ROTULO_DO_DANO[d]]), sel.tipoContinuo)}</select></label>`);
    }
    detalhes.push(`<label title="Dura além da cena: só cuidados médicos ou uma magia específica o anulam"><input type="checkbox" data-efeito-campo="${def.id}" data-sub="duradouro" ${sel.duradouro ? "checked" : ""}> além da cena</label>`);
    if (!def.cond && !def.bonus) detalhes.push(`<small class="cr-dica">fica no texto da armadilha</small>`);
    if (t.preparar) detalhes.push(`<small class="ar-peso-total">+${pesoDoEfeitoNoPlantar(sel)} para plantar${sel.duradouro ? " (além da cena)" : ""}</small>`);
    return `<div class="ar-efeito marcado">${marca}<div class="ar-efeito-det">${detalhes.join("")}</div></div>`;
  }

  _replaceHTML(result, content) {
    for (const r of content.querySelectorAll?.("[data-rolagem]") ?? []) {
      if (r?.dataset?.rolagem) this.rolagens[r.dataset.rolagem] = r.scrollTop;
    }
    content.replaceChildren(result);
    for (const r of content.querySelectorAll?.("[data-rolagem]") ?? []) {
      const y = this.rolagens[r?.dataset?.rolagem];
      if (y) r.scrollTop = y;
    }
    this.#ligar(result);
  }

  #ligar(root) {
    if (!root?.addEventListener) return;
    root.addEventListener("click", (ev) => {
      const b = ev.target?.closest?.("[data-acao]");
      if (!b || b.disabled) return;
      ev.preventDefault();
      const { acao, valor, lista, indice } = b.dataset;
      switch (acao) {
        case "cancelar": return this.close();
        case "salvar": return this.salvar();
        case "desafio": return this.mudarDesafio(Number(valor));
        case "mais": return this.acrescentar(lista);
        case "tirar": return this.tirar(lista, indice);
        default: return null;
      }
    });
    root.addEventListener("change", (ev) => {
      const t = ev.target;
      const d = t?.dataset ?? {};
      if (d.campo) return this.definir(d.campo, t.type === "checkbox" ? !!t.checked : t.value);
      if (d.efeito) return this.marcarEfeito(d.efeito, !!t.checked);
      if (d.efeitoCampo) return this.mudarEfeito(d.efeitoCampo, d.sub, t.type === "checkbox" ? !!t.checked : t.value);
      if (d.lista) return this.mudarLinha(d.lista, d.indice, d.sub, t.value);
      return null;
    });
  }
}

const ESTILO_ARMADILHA = `<style>
  .ligeia-armadilha .ar-corpo { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 10px; padding: 8px 12px; }
  .ligeia-armadilha .ar-form, .ligeia-armadilha .ar-ficha { min-height: 0; overflow-y: auto; }
  .ligeia-armadilha .ar-form fieldset { margin-bottom: 8px; }
  .ligeia-armadilha .ar-form input[type=text], .ligeia-armadilha .ar-form textarea { width: 100%; }
  .ligeia-armadilha .ar-form textarea { margin-top: 4px; resize: vertical; }
  .ligeia-armadilha .ar-desafio { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .ligeia-armadilha .ar-desafio button { flex: 0 0 34px; font-weight: bold; }
  .ligeia-armadilha .ar-desafio input { flex: 0 0 64px; text-align: center; font-size: 1.3em; font-weight: bold; }
  .ligeia-armadilha .ar-desafio .cr-dica { flex: 1 1 240px; }
  .ligeia-armadilha .ar-opcoes { display: flex; gap: 14px; flex-wrap: wrap; }
  .ligeia-armadilha .ar-opcoes label, .ligeia-armadilha .ar-linha label { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
  .ligeia-armadilha .ar-opcoes input, .ligeia-armadilha .ar-linha input[type=checkbox], .ligeia-armadilha .ar-efeito input[type=checkbox],
  .ligeia-armadilha .ar-pagar input { width: auto; height: auto; margin: 0; }
  .ligeia-armadilha .ar-linha { display: flex; align-items: center; gap: 6px 12px; flex-wrap: wrap; margin: 3px 0; }
  .ligeia-armadilha .ar-linha select { width: auto; }
  .ligeia-armadilha .ar-linha .ar-texto { flex: 1 1 220px; width: auto; min-width: 0; }
  .ligeia-armadilha .ar-num { width: 64px !important; text-align: center; }
  .ligeia-armadilha .ar-tirar, .ligeia-armadilha .ar-mais { flex: 0 0 auto; width: auto; padding: 0 8px; }
  .ligeia-armadilha .ar-efeitos { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 3px 10px; }
  .ligeia-armadilha .ar-efeito { border: 1px solid transparent; border-radius: 6px; padding: 2px 4px; }
  .ligeia-armadilha .ar-efeito.marcado { border-color: var(--color-border-light-primary, #8886); background: rgba(200,140,0,0.08); grid-column: span 2; }
  .ligeia-armadilha .ar-efeito-nome { display: flex; align-items: center; gap: 4px; }
  .ligeia-armadilha .ar-efeito-nome small { opacity: 0.7; margin-left: auto; }
  .ligeia-armadilha .ar-efeito-det .ar-peso-total { margin-left: auto; font-weight: bold; opacity: 0.85; }
  .ligeia-armadilha .ar-efeito-det { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 2px 0 2px 22px; font-size: 0.92em; }
  .ligeia-armadilha .ar-efeito-det label { display: flex; align-items: center; gap: 4px; }
  .ligeia-armadilha .ar-efeito-det select { width: auto; }
  .ligeia-armadilha .ar-bloco { border: 1px solid var(--color-border-light-primary, #8886); border-radius: 6px; padding: 6px 10px; }
  .ligeia-armadilha .ar-bloco h3 { margin: 8px 0 2px; font-size: 1em; border-bottom: 1px solid var(--color-border-light-primary, #8884); }
  .ligeia-armadilha .ar-bloco p { margin: 2px 0; }
  .ligeia-armadilha .ar-pagar { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
  @media (max-width: 820px) { .ligeia-armadilha .ar-corpo { grid-template-columns: minmax(0, 1fr); } }
</style>`;

/* ------------------------------------------------------------------ */
/*  Abrir e o botão na ficha                                           */
/* ------------------------------------------------------------------ */

export function abrirCriacaoDeArmadilhas(actor, opcoesDaJanela = {}) {
  actor ??= globalThis.canvas?.tokens?.controlled?.[0]?.actor ?? globalThis.game?.user?.character;
  if (!actor) return globalThis.ui?.notifications?.warn?.("Abra a ficha de um personagem: a armadilha é salva nos equipamentos dele.");
  const app = new CriacaoArmadilhaApp(actor, opcoesDaJanela);
  app.render({ force: true });
  return app;
}

function inserirBotao(app, html) {
  const doc = app.actor ?? app.document;
  if (!doc || doc.documentName !== "Actor" || !FICHAS_COM_ARMADILHAS.includes(doc.type) || !doc.isOwner) return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const header = el?.closest?.(".app, .application")?.querySelector(".window-header")
    ?? el?.querySelector?.(".window-header")
    ?? app.element?.querySelector?.(".window-header");
  if (!header || header.querySelector(".ligeia-armadilhas-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-armadilhas-btn";
  btn.title = "Criação de Armadilhas (Livro do Jogador)";
  btn.innerHTML = '<i class="fa-solid fa-skull-crossbones"></i>';
  btn.style.cssText = "flex:0; min-width:24px;";
  btn.addEventListener("click", (ev) => { ev.preventDefault(); abrirCriacaoDeArmadilhas(doc); });
  const fechar = header.querySelector('[data-action="close"], .close');
  fechar ? header.insertBefore(btn, fechar) : header.appendChild(btn);
}

/** "Nenhum (só o bônus)" na lista de atributos de ataque do sistema: a rolagem do ataque da armadilha. */
export function acrescentarAtributoNenhum(cfg = globalThis.CONFIG?.LIGEIA) {
  if (!cfg?.attackAttrs || cfg.attackAttrs[SEM_ATRIBUTO]) return false;
  cfg.attackAttrs[SEM_ATRIBUTO] = "Nenhum (só o bônus)";
  return true;
}

globalThis.Hooks?.on?.("renderActorSheet", inserirBotao);
globalThis.Hooks?.on?.("renderActorSheetV2", inserirBotao);
globalThis.Hooks?.once?.("setup", () => acrescentarAtributoNenhum());
globalThis.Hooks?.once?.("ready", () => {
  const mod = globalThis.game?.modules?.get?.(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { abrirCriacaoDeArmadilhas, itemDaArmadilha });
});
