/**
 * LIGEIA — CRIAÇÃO DE VENENOS: a janela (pedido de 23/12)
 * ===========================================================================
 * Como a Criação de Armadilhas, um botão no cabeçalho da ficha (personagem e
 * NPC) abre a oficina; ao salvar, o veneno entra na ficha em EQUIPAMENTOS,
 * com as doses.
 *
 * A janela segue o Guia de Venenos (as regras ficam em venenos-dados.mjs):
 * a contaminação, o dano e a dificuldade do efeito (cada ponto a mais pelo
 * preço da tabela), o manuseio que sai do preço final — e o efeito
 * secundário: o que acontece ao sofrer o dano e a cada falha no Vigor do fim
 * do turno, como na Lista de Venenos. Ao lado, a ficha do veneno no formato
 * do guia, refeita a cada mudança; em cima, os números.
 *
 * Salvar cria o equipamento (categoria "Veneno") com as animações padrão do
 * módulo (o frasco arremessado, a nuvem) — se a configuração "Animações
 * automáticas nas magias criadas e nos itens encantados" estiver ligada — e,
 * se marcado, paga as doses da bolsa (com troco; sem dinheiro, ele entra sem
 * ser cobrado). Na mesa, quem faz o veneno agir é venenos-mesa.mjs.
 */

import {
  ACUMULO_POR_DOSE, CONDICOES_DO_VENENO, CONTAMINACOES, DIFICULDADE_BASE, DOSES_MAX, FALHAS, FORCAS, FORCA_PADRAO, MANUSEIO_A_CADA,
  MULTIPLICADOR_DA_ATIVACAO, NO_SISTEMA, PASSOS_MAX, PRECO_DA_CONDICAO, PRECO_DO_CONTINUO, TIPOS_DE_CONTINUO,
  acertarEstado, danoDoVeneno, dificuldadeDoVeneno, estadoInicial, fichaDoVeneno, itemDoVeneno, manuseioDoVeneno,
  precoDaBase, precoDoEfeitoEm, precoDosEfeitos, precoDoVeneno, problemasDoVeneno,
} from "./venenos-dados.mjs";
import { ROTULO_DO_DANO } from "./armadilhas-dados.mjs";
import { pagarDaBolsa } from "./armadilhas.mjs";
import { ESTILO } from "./criacao.mjs";
import { animarItem, criarVerificador } from "./animacoes.mjs";
import { novoIdDocumento } from "./referencias.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** As fichas que ganham o botão. */
export const FICHAS_COM_VENENOS = ["personagem", "npc"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const opcoes = (pares, atual) => pares.map(([v, r]) => `<option value="${esc(v)}" ${String(v) === String(atual) ? "selected" : ""}>${esc(r)}</option>`).join("");
const vo = (n) => `${Number(n).toLocaleString("pt-BR")} Vo`;

/* ------------------------------------------------------------------ */
/*  Salvar                                                             */
/* ------------------------------------------------------------------ */

/** A configuração "Animações automáticas nas magias criadas e nos itens encantados" está ligada? */
function animacoesLigadas(g = globalThis.game) {
  try { return g?.settings?.get?.(MODULE_ID, "animacoesAutomaticas") !== false; } catch (e) { return true; }
}

/**
 * Salva o veneno na ficha: o equipamento (com as doses), com as animações
 * padrão (se ligadas), e — se pedido — as doses pagas da bolsa.
 * @returns {Promise<{item: object, pago: boolean, faltam: number, total: number}>}
 */
export async function salvarVeneno(actor, estado, { animar = null, existe = null, g = globalThis } = {}) {
  const s = acertarEstado(estado);
  const problemas = problemasDoVeneno(s);
  if (problemas.length) throw new Error(problemas.join(" "));
  // O id vem antes: a cadeia do de contato (a falha em "Aplicar na arma")
  // aponta para o próprio item.
  const _id = novoIdDocumento();
  const dados = { ...itemDoVeneno(s, { id: _id }), _id };
  if (animar ?? animacoesLigadas(g.game)) {
    let verifica = existe;
    if (!verifica) { try { verifica = criarVerificador(); } catch (e) { verifica = undefined; } }
    animarItem(dados, verifica ? { existe: verifica } : {});
  }
  const [item] = await actor.createEmbeddedDocuments("Item", [dados], { ligeiaVeneno: true, keepId: true });
  const total = precoDoVeneno(s) * s.doses;
  let pago = false;
  let faltam = 0;
  if (s.pagar && total > 0) {
    const r = pagarDaBolsa(actor.system?.coins, total);
    if (r.ok) { await actor.update({ "system.coins": r.coins }); pago = true; }
    else faltam = r.faltam;
  }
  return { item, pago, faltam, total };
}

/* ------------------------------------------------------------------ */
/*  A janela                                                           */
/* ------------------------------------------------------------------ */

const ApplicationV2 = globalThis.foundry?.applications?.api?.ApplicationV2 ?? class {};

/** As listas de efeitos da janela: "imediato" e as falhas ("0", "1", "2"). */
const LISTAS = ["imediato", ...Array.from({ length: FALHAS }, (_, i) => String(i))];
const TITULO_DA_LISTA = { imediato: "De imediato (ao ser envenenado)", 0: "Na 1ª falha", 1: "Na 2ª falha", 2: "Na 3ª falha" };
const multiplicador = (nome) => `×${MULTIPLICADOR_DA_ATIVACAO[nome] ?? 1}`;

/** "de 25 Vo (Lento e Surdo) a 750 Vo (Dominado e Inconsciente)": as pontas da tabela das condições. */
function faixaDasCondicoes() {
  const nomes = Object.fromEntries(CONDICOES_DO_VENENO);
  const precos = Object.entries(PRECO_DA_CONDICAO);
  const min = Math.min(...precos.map(([, v]) => v));
  const max = Math.max(...precos.map(([, v]) => v));
  const quem = (v) => precos.filter(([, x]) => x === v).map(([id]) => nomes[id] ?? id).sort().join(" e ");
  return `de ${vo(min)} (${quem(min)}) a ${vo(max)} (${quem(max)})`;
}

export class CriacaoVenenoApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ligeia-veneno-{id}",
    classes: ["ligeia-criacao", "ligeia-veneno"],
    window: { title: "Criação de Venenos", icon: "fa-solid fa-flask-vial", resizable: true },
    position: { width: 1000, height: 800 },
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.veneno = acertarEstado(estadoInicial({ pagar: actor?.type === "personagem", ...(options.estado ?? {}) }));
    this.rolagens = {};
  }

  get title() { return `Criação de Venenos — ${this.actor?.name ?? ""}`; }

  /* ---------------- as mudanças ---------------- */

  #trocar(mudanca) {
    this.veneno = acertarEstado({ ...this.veneno, ...mudanca });
    return this.render();
  }

  /** Um campo simples: nome, descrição, contaminação, doses, acúmulo, trava, cura, pagar. */
  definir(campo, valor) {
    if (["acumula", "trava", "pagar"].includes(campo)) return this.#trocar({ [campo]: !!valor });
    if (["danoExtra", "dificuldadeExtra", "doses"].includes(campo)) return this.#trocar({ [campo]: Number(valor) });
    return this.#trocar({ [campo]: valor });
  }

  /** −1/+1 no dano ou na dificuldade (cada ponto a mais custa o que a tabela diz). */
  passo(campo, delta) {
    if (!["danoExtra", "dificuldadeExtra"].includes(campo)) return null;
    return this.#trocar({ [campo]: (Number(this.veneno[campo]) || 0) + Math.sign(Number(delta) || 0) });
  }

  #lista(nome) { return nome === "imediato" ? this.veneno.imediato : this.veneno.falhas[Number(nome)]; }

  #trocarLista(nome, efeitos) {
    if (nome === "imediato") return this.#trocar({ imediato: efeitos });
    const falhas = this.veneno.falhas.map((f, i) => (i === Number(nome) ? efeitos : f));
    return this.#trocar({ falhas });
  }

  /**
   * Acrescenta um efeito numa lista: "c:<condição>", "continuo" (dano
   * contínuo, de veneno até escolher o tipo) ou "texto" (o que não tem
   * mecânica).
   */
  acrescentar(nome, opcao) {
    const atual = this.#lista(nome);
    if (!atual || !opcao) return null;
    let novo = null;
    if (String(opcao).startsWith("c:")) novo = { tipo: "condicao", id: String(opcao).slice(2) };
    else if (opcao === "continuo") novo = { tipo: "continuo", dano: "veneno" };
    else if (opcao === "texto") novo = { tipo: "texto", texto: "" };
    if (!novo) return null;
    return this.#trocarLista(nome, [...atual, novo]);
  }

  /** Muda um efeito de uma lista (a condição, o tipo do dano contínuo, o texto). */
  mudarEfeito(nome, indice, sub, valor) {
    const atual = this.#lista(nome);
    const i = Number(indice);
    if (!atual?.[i]) return null;
    const efeitos = atual.map((e, j) => (j === i ? { ...e, [sub]: valor } : e));
    return this.#trocarLista(nome, efeitos);
  }

  tirarEfeito(nome, indice) {
    const atual = this.#lista(nome);
    if (!atual) return null;
    return this.#trocarLista(nome, atual.filter((_, j) => j !== Number(indice)));
  }

  async salvar() {
    const s = this.veneno;
    const problemas = problemasDoVeneno(s);
    if (problemas.length) return globalThis.ui?.notifications?.warn?.(problemas[0]);
    try {
      const r = await salvarVeneno(this.actor, s);
      const pagamento = r.pago ? ` — ${vo(r.total)} pagos da bolsa`
        : r.faltam ? ` — faltou dinheiro para os ${vo(r.total)}: entrou sem ser cobrado` : "";
      const doses = s.doses > 1 ? ` (${s.doses} doses)` : "";
      globalThis.ui?.notifications?.info?.(`${this.actor.name}: ${r.item?.name ?? s.nome}${doses} em Equipamentos${pagamento}.`);
      return this.close();
    } catch (e) {
      console.error(`${MODULE_ID} | Criação de Venenos:`, e);
      return globalThis.ui?.notifications?.error?.(`Não deu para salvar o veneno: ${e.message}`);
    }
  }

  /* ---------------- desenho ---------------- */

  async _renderHTML() {
    const s = this.veneno;
    const el = globalThis.document?.createElement?.("div") ?? { innerHTML: "" };
    el.className = "criacao-raiz";
    const problemas = problemasDoVeneno(s);
    const c = CONTAMINACOES[s.contaminacao];
    const proximo = c.arma ? `Depois, em Equipamentos, "Aplicar na arma" o põe ${c.arma === "todas" ? "numa arma" : "numa arma de corte ou perfuração"} por uma cena.`
      : c.uso === "nuvem" ? "Depois, em Equipamentos, o frasco é arremessado e vira uma nuvem." : "Depois, em Equipamentos, ele vai na comida ou na bebida.";
    el.innerHTML = `${ESTILO}${ESTILO_VENENO}
      ${this.#barra()}
      <section class="cr-corpo vn-corpo">
        <div class="vn-form" data-rolagem="form">${this.#formulario()}</div>
        <aside class="vn-ficha" data-rolagem="ficha">
          ${problemas.length ? `<div class="cr-problemas">Falta: <ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
            : `<div class="cr-pronto">Pronto para salvar. ${esc(proximo)}</div>`}
          <div class="vn-bloco">${fichaDoVeneno(s)}</div>
        </aside>
      </section>
      <footer class="cr-rodape">
        <button type="button" data-acao="cancelar">Cancelar</button>
        <span class="cr-espaco"></span>
        <label class="vn-pagar" title="Tira o preço das doses da bolsa de ${esc(this.actor?.name ?? "")}, com troco. Sem dinheiro, o veneno entra sem ser cobrado.">
          <input type="checkbox" data-campo="pagar" ${s.pagar ? "checked" : ""}> Pagar da bolsa (${vo(precoDoVeneno(s) * s.doses)})</label>
        <button type="button" class="cr-criar" data-acao="salvar" ${problemas.length ? "disabled" : ""}><i class="fa-solid fa-floppy-disk"></i> Salvar na ficha</button>
      </footer>`;
    return el;
  }

  #barra() {
    const s = this.veneno;
    return `<div class="cr-bolsos">
      <span><b>${esc(CONTAMINACOES[s.contaminacao].nome)}</b></span>
      <span><b>Dano</b> ${danoDoVeneno(s)} de veneno</span>
      <span><b>Efeito</b> Dificuldade ${dificuldadeDoVeneno(s)}${s.acumula ? ` (+${ACUMULO_POR_DOSE} por dose)` : ""}</span>
      <span><b>Manuseio</b> ${manuseioDoVeneno(s)}</span>
      <span><b>Preço</b> ${vo(precoDoVeneno(s))} a dose${precoDosEfeitos(s) ? ` <small>(${vo(precoDosEfeitos(s))} dos efeitos)</small>` : ""}</span>
    </div>`;
  }

  #formulario() {
    const s = this.veneno;
    const c = CONTAMINACOES[s.contaminacao];
    const partes = [];
    partes.push(`<fieldset><legend>Nome e descrição</legend>
      <input type="text" data-campo="nome" value="${esc(s.nome)}" placeholder="Nome do veneno (ex.: Veneno de Aranha)">
      <textarea data-campo="descricao" rows="2" placeholder="De onde vem e como age (ex.: uma ferida em contato com o veneno o deixa penetrar, atacando os nervos)">${esc(s.descricao)}</textarea>
    </fieldset>`);
    partes.push(`<fieldset><legend>1 · Contaminação</legend>
      <div class="vn-opcoes">${Object.entries(CONTAMINACOES).map(([k, x]) => `<label><input type="radio" name="vn-cont" data-campo="contaminacao" value="${k}" ${s.contaminacao === k ? "checked" : ""}> ${esc(x.nome)}</label>`).join("")}</div>
      <p class="cr-dica">${esc(c.texto)} Preço base ${vo(c.preco)}; manuseio ${c.manuseio}, +1 a cada ${vo(MANUSEIO_A_CADA)} do preço final.</p>
    </fieldset>`);
    partes.push(`<fieldset><legend>2 · Dano causado</legend>
      ${this.#passo("danoExtra", `<b>${danoDoVeneno(s)}</b> de veneno`, s.danoExtra)}
      <p class="cr-dica">Sempre de veneno, no começo de cada turno do envenenado (o dano contínuo do efeito). ${c.nome}: ${c.dano} de base; cada ponto a mais custa ${vo(c.passoDano)}.</p>
    </fieldset>`);
    partes.push(`<fieldset><legend>3 · Dificuldade do efeito</legend>
      ${this.#passo("dificuldadeExtra", `<b>${dificuldadeDoVeneno(s)}</b>`, s.dificuldadeExtra)}
      <p class="cr-dica">A do Vigor para não sofrer o veneno ao ser atingido e a da resistência do efeito, no começo de cada turno, logo depois do dano. ${DIFICULDADE_BASE} de base; cada ponto a mais custa ${vo(c.passoDificuldade)}.</p>
    </fieldset>`);
    partes.push(`<fieldset><legend>4 · Efeito secundário</legend>
      <p class="cr-dica">O veneno é um efeito do sistema: quem falha no Vigor ao ser atingido fica com o dano contínuo de veneno e, no começo de cada turno, logo depois do dano, rola Vigor de novo — um sucesso anula o veneno e tudo o que ele causou; cada falha escalona, e entram os efeitos daquela falha (como a aranha: lento, depois imobilizado, depois paralisado). O que acontece de imediato entra junto, dentro do mesmo efeito (o degrau 0 do escalonamento), e sai com ele; a condição de um degrau é marcada num efeito ao lado (“☠ Veneno de Aranha · Lento”), porque o sistema marca uma condição por efeito.</p>
      <p class="cr-dica"><b>O preço dos efeitos:</b> cada um custa pelo quão forte é — as condições ${faixaDasCondicoes()} na 3ª falha; o dano contínuo, ${vo(PRECO_DO_CONTINUO)}; o que fica no texto, pela força que você der a ele — e quanto mais cedo entra, mais caro: na 2ª falha ${multiplicador("1")}, na 1ª ${multiplicador("0")} e de imediato ${multiplicador("imediato")} (vem junto com o veneno, sem esperar falha nenhuma). O preço de cada um aparece ao lado dele e na lista de acrescentar.</p>
      ${LISTAS.map((nome) => this.#listaDeEfeitos(nome)).join("")}
      <div class="vn-linha vn-soma"><span>Efeitos secundários: <b>${vo(precoDosEfeitos(s))}</b> · o veneno sem eles: ${vo(precoDaBase(s))} · a dose: <b>${vo(precoDoVeneno(s))}</b></span></div>
      <div class="vn-linha">
        <label class="${NO_SISTEMA.acumula ? "" : "vn-travada"}" title="${NO_SISTEMA.acumula ? "" : "O sistema ainda não tem esta mecânica: fica travada até ele ter."}"><input type="checkbox" data-campo="acumula" ${s.acumula ? "checked" : ""} ${NO_SISTEMA.acumula ? "" : "disabled"}> Cada nova dose em quem já está envenenado soma ${ACUMULO_POR_DOSE} na dificuldade${NO_SISTEMA.acumula ? "" : " <small>(ainda não no sistema)</small>"}</label>
      </div>
      <div class="vn-linha">
        <label class="${NO_SISTEMA.trava ? "" : "vn-travada"}" title="${NO_SISTEMA.trava ? "" : "O sistema ainda não tem esta mecânica: fica travada até ele ter."}"><input type="checkbox" data-campo="trava" ${s.trava ? "checked" : ""} ${NO_SISTEMA.trava ? "" : "disabled"}> Depois da última falha, o Vigor não anula mais${NO_SISTEMA.trava ? ": só sai com" : " <small>(ainda não no sistema)</small>"}</label>
        ${s.trava ? `<input type="text" class="vn-texto" data-campo="cura" value="${esc(s.cura)}" placeholder="uma rolagem de Conjuração de uma magia composta por Restaurar">` : ""}
      </div>
    </fieldset>`);
    partes.push(`<fieldset><legend>5 · Doses</legend>
      <div class="vn-linha"><label>Fazer <input type="number" class="vn-num" min="1" max="${DOSES_MAX}" data-campo="doses" value="${s.doses}"> dose(s)</label>
        <span>${vo(precoDoVeneno(s))} cada · ${vo(precoDoVeneno(s) * s.doses)} ao todo</span></div>
      <p class="cr-dica">${c.arma ? `Aplicar na arma: Agilidade contra ${manuseioDoVeneno(s)} por dose (a falha perde a dose${s.contaminacao === "contato" ? " — e o veneno contamina quem o manuseia" : ""}); até 3 doses, por uma cena; cada acerto gasta uma. ` : ""}${c.uso === "frasco" || c.uso === "nuvem" ? "Cada frasco arremessado gasta uma dose." : c.uso === "comida" ? "Cada comida ou bebida envenenada gasta uma dose." : "Cada ferida envenenada gasta uma dose."}</p>
    </fieldset>`);
    return partes.join("");
  }

  #passo(campo, valor, atual) {
    return `<div class="vn-passo">
      <button type="button" data-acao="passo" data-campo="${campo}" data-valor="-1" ${atual <= 0 ? "disabled" : ""}>−</button>
      <span class="vn-valor">${valor}</span>
      <button type="button" data-acao="passo" data-campo="${campo}" data-valor="1" ${atual >= PASSOS_MAX ? "disabled" : ""}>+</button>
      ${atual ? `<small>(+${atual})</small>` : ""}
    </div>`;
  }

  /**
   * Uma lista de efeitos (o imediato ou uma falha), com o que já tem — cada um
   * com o preço dele neste momento — e o "acrescentar", com o preço de cada
   * opção aqui (o multiplicador do momento no título).
   */
  #listaDeEfeitos(nome) {
    const efeitos = this.#lista(nome) ?? [];
    const preco = (e) => `<small class="vn-preco" title="O preço deste efeito ${nome === "imediato" ? "de imediato" : `na ${Number(nome) + 1}ª falha`} (${multiplicador(nome)})">+${vo(precoDoEfeitoEm(e, nome))}</small>`;
    const linhas = efeitos.map((e, i) => {
      let campo = "";
      if (e.tipo === "condicao") {
        campo = `<select data-efeito-lista="${nome}" data-indice="${i}" data-sub="id">${opcoes(CONDICOES_DO_VENENO.map(([id, n]) => [id, `${n} (${vo(precoDoEfeitoEm({ tipo: "condicao", id }, nome))})`]), e.id)}</select>`;
      } else if (e.tipo === "continuo") {
        campo = `<span>Dano contínuo de</span> <select data-efeito-lista="${nome}" data-indice="${i}" data-sub="dano">${opcoes(TIPOS_DE_CONTINUO.map((d) => [d, ROTULO_DO_DANO[d]]), e.dano)}</select> <small>(1 por turno)</small>`;
      } else {
        campo = `<input type="text" class="vn-texto" data-efeito-lista="${nome}" data-indice="${i}" data-sub="texto" value="${esc(e.texto)}" placeholder="O que acontece (fica no texto; ex.: não distingue aliados de inimigos)">
          <select data-efeito-lista="${nome}" data-indice="${i}" data-sub="forca" title="A força do efeito decide o preço dele">${opcoes(Object.entries(FORCAS).map(([k, f]) => [k, `${f.nome} — ${f.exemplo} (${vo(precoDoEfeitoEm({ tipo: "texto", texto: "x", forca: k }, nome))})`]), e.forca ?? FORCA_PADRAO)}</select>`;
      }
      return `<div class="vn-efeito">${campo}${preco(e)}<button type="button" class="vn-tirar" data-acao="tirar-efeito" data-lista="${nome}" data-indice="${i}" title="Tirar">✕</button></div>`;
    }).join("");
    const acrescentar = `<select data-acrescentar="${nome}"><option value="">+ acrescentar…</option>
      <optgroup label="Condição">${CONDICOES_DO_VENENO.map(([id, n]) => `<option value="c:${id}">${esc(n)} (+${vo(precoDoEfeitoEm({ tipo: "condicao", id }, nome))})</option>`).join("")}</optgroup>
      <option value="continuo">Dano contínuo… (+${vo(precoDoEfeitoEm({ tipo: "continuo", dano: "veneno" }, nome))})</option>
      <option value="texto">Outro efeito (texto)… (pela força: +${vo(precoDoEfeitoEm({ tipo: "texto", texto: "x", forca: "leve" }, nome))} a +${vo(precoDoEfeitoEm({ tipo: "texto", texto: "x", forca: "extremo" }, nome))})</option></select>`;
    return `<div class="vn-lista"><div class="vn-lista-titulo">${TITULO_DA_LISTA[nome]} <small class="vn-mult">— preço ${multiplicador(nome)}</small></div>${linhas}<div class="vn-efeito">${acrescentar}</div></div>`;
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
      const { acao, campo, valor, lista, indice } = b.dataset;
      switch (acao) {
        case "cancelar": return this.close();
        case "salvar": return this.salvar();
        case "passo": return this.passo(campo, valor);
        case "tirar-efeito": return this.tirarEfeito(lista, indice);
        default: return null;
      }
    });
    root.addEventListener("change", (ev) => {
      const t = ev.target;
      const d = t?.dataset ?? {};
      if (d.campo) return this.definir(d.campo, t.type === "checkbox" ? !!t.checked : t.value);
      if (d.acrescentar) return this.acrescentar(d.acrescentar, t.value);
      if (d.efeitoLista) return this.mudarEfeito(d.efeitoLista, d.indice, d.sub, t.value);
      return null;
    });
  }
}

const ESTILO_VENENO = `<style>
  .ligeia-veneno .vn-corpo { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 10px; padding: 8px 12px; }
  .ligeia-veneno .vn-form, .ligeia-veneno .vn-ficha { min-height: 0; overflow-y: auto; }
  .ligeia-veneno .vn-form fieldset { margin-bottom: 8px; }
  .ligeia-veneno .vn-travada { opacity: .55; cursor: not-allowed; }
  .ligeia-veneno .vn-form input[type=text], .ligeia-veneno .vn-form textarea { width: 100%; }
  .ligeia-veneno .vn-form textarea { margin-top: 4px; resize: vertical; }
  .ligeia-veneno .vn-opcoes { display: flex; gap: 14px; flex-wrap: wrap; }
  .ligeia-veneno .vn-opcoes label, .ligeia-veneno .vn-linha label { display: flex; align-items: center; gap: 4px; }
  .ligeia-veneno .vn-opcoes input, .ligeia-veneno .vn-linha input[type=checkbox], .ligeia-veneno .vn-pagar input { width: auto; height: auto; margin: 0; }
  .ligeia-veneno .vn-linha { display: flex; align-items: center; gap: 6px 12px; flex-wrap: wrap; margin: 4px 0; }
  .ligeia-veneno .vn-texto { flex: 1 1 220px; width: auto !important; min-width: 0; }
  .ligeia-veneno .vn-num { width: 64px !important; text-align: center; }
  .ligeia-veneno .vn-passo { display: flex; align-items: center; gap: 8px; }
  .ligeia-veneno .vn-passo button { flex: 0 0 34px; font-weight: bold; }
  .ligeia-veneno .vn-valor { min-width: 120px; text-align: center; font-size: 1.15em; }
  .ligeia-veneno .vn-lista { border: 1px solid var(--color-border-light-primary, #8884); border-radius: 6px; padding: 4px 8px; margin: 6px 0; }
  .ligeia-veneno .vn-lista-titulo { font-weight: bold; margin-bottom: 2px; }
  .ligeia-veneno .vn-efeito { display: flex; align-items: center; gap: 6px; margin: 3px 0; }
  .ligeia-veneno .vn-efeito select { width: auto; }
  .ligeia-veneno .vn-tirar { flex: 0 0 auto; width: auto; padding: 0 8px; }
  .ligeia-veneno .vn-preco { white-space: nowrap; opacity: .85; }
  .ligeia-veneno .vn-mult { font-weight: normal; opacity: .75; }
  .ligeia-veneno .vn-soma { justify-content: flex-end; }
  .ligeia-veneno .vn-bloco { border: 1px solid var(--color-border-light-primary, #8886); border-radius: 6px; padding: 6px 10px; }
  .ligeia-veneno .vn-bloco h3 { margin: 8px 0 2px; font-size: 1em; border-bottom: 1px solid var(--color-border-light-primary, #8884); }
  .ligeia-veneno .vn-bloco p { margin: 2px 0; }
  .ligeia-veneno .vn-pagar { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
  @media (max-width: 820px) { .ligeia-veneno .vn-corpo { grid-template-columns: minmax(0, 1fr); } }
</style>`;

/* ------------------------------------------------------------------ */
/*  Abrir e o botão na ficha                                           */
/* ------------------------------------------------------------------ */

export function abrirCriacaoDeVenenos(actor, opcoesDaJanela = {}) {
  actor ??= globalThis.canvas?.tokens?.controlled?.[0]?.actor ?? globalThis.game?.user?.character;
  if (!actor) return globalThis.ui?.notifications?.warn?.("Abra a ficha de um personagem: o veneno é salvo nos equipamentos dele.");
  const app = new CriacaoVenenoApp(actor, opcoesDaJanela);
  app.render({ force: true });
  return app;
}

function inserirBotao(app, html) {
  const doc = app.actor ?? app.document;
  if (!doc || doc.documentName !== "Actor" || !FICHAS_COM_VENENOS.includes(doc.type) || !doc.isOwner) return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const header = el?.closest?.(".app, .application")?.querySelector(".window-header")
    ?? el?.querySelector?.(".window-header")
    ?? app.element?.querySelector?.(".window-header");
  if (!header || header.querySelector(".ligeia-venenos-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-venenos-btn";
  btn.title = "Criação de Venenos (Livro do Jogador)";
  btn.innerHTML = '<i class="fa-solid fa-flask-vial"></i>';
  btn.style.cssText = "flex:0; min-width:24px;";
  btn.addEventListener("click", (ev) => { ev.preventDefault(); abrirCriacaoDeVenenos(doc); });
  const fechar = header.querySelector('[data-action="close"], .close');
  fechar ? header.insertBefore(btn, fechar) : header.appendChild(btn);
}

globalThis.Hooks?.on?.("renderActorSheet", inserirBotao);
globalThis.Hooks?.on?.("renderActorSheetV2", inserirBotao);
globalThis.Hooks?.once?.("ready", () => {
  const mod = globalThis.game?.modules?.get?.(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { abrirCriacaoDeVenenos, itemDoVeneno });
});
