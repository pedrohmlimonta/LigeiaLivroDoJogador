/**
 * DANO À ESCOLHA NA HORA (pedido de 07/12)
 *
 * O objeto que a Criar arremessa causa o dano do objeto — Concussão,
 * Perfuração ou Corte, de +0 a +6 —, e a Magia Material sem arma escolhida,
 * o dano da arma que vier. O sistema não pergunta o tipo nem o tamanho do
 * dano ao usar uma ação (a caixa da rolagem mexe no bônus, nos dados, na
 * dificuldade, na defesa e no custo), e o "custo escolhido" — o dano que
 * cresce com o gasto — cobra PM, PV ou PH por ponto.
 *
 * Então o módulo pergunta: clicando, na ficha, numa ação cujo nome diz "à
 * escolha na hora", abre uma caixa com o tipo (quando a ação deixa escolher)
 * e o dano; o sistema rola uma CÓPIA da ação com o que foi escolhido — a
 * ficha não muda. Usada de outro jeito (uma macro, outra cadeia), a ação vale
 * o tipo e o dano gravados nela. Só nas ações de alvo, em você ou sem alvo: a
 * de área põe o molde no mapa pela ficha, e essa fica como está.
 */

const MODULE_ID = "ligeia-livro-do-jogador";

/** Os tipos do objeto arremessado (o livro: Concussão, Perfuração ou Corte). */
export const TIPOS_DO_OBJETO = { concussao: "Concussão", perfuracao: "Perfuração", corte: "Corte" };

/** O dano do objeto: de +0 a +6. */
export const DANO_MAXIMO = 6;

const REGIOES = new Set(["area", "aura", "cone", "line", "lineCustom"]);

/**
 * A ação pergunta o dano na hora? null se não; senão, o que perguntar:
 * `{ tipo }` — o tipo também ("tipo e dano à escolha na hora", num tipo do
 * objeto), ou só o dano (o da Magia Material: o tipo é o da magia).
 */
export function escolhaNaHora(acao) {
  const rotulo = String(acao?.label ?? "");
  if (!/à escolha na hora/i.test(rotulo)) return null;
  if (REGIOES.has(acao?.targetMode) || !String(acao?.damage ?? "").trim()) return null;
  const tipo = /tipo e dano à escolha na hora/i.test(rotulo) && (!acao.damageType || acao.damageType in TIPOS_DO_OBJETO);
  return { tipo };
}

/** O dano gravado na ação, se for um número de 0 a 6 (o padrão da caixa). */
function danoPadrao(acao) {
  const n = Number(String(acao?.damage ?? "").trim());
  return Number.isInteger(n) && n >= 0 && n <= DANO_MAXIMO ? n : 0;
}

/**
 * A caixa: o tipo (se a ação deixa) e o dano.
 * @returns {Promise<{damageType: string, damage: string}|null>} null = desistiu
 */
export async function pedirDano(item, acao, quer, DialogV2 = globalThis.foundry?.applications?.api?.DialogV2) {
  if (!DialogV2?.wait) return null;
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const tipoAtual = acao.damageType in TIPOS_DO_OBJETO ? acao.damageType : "concussao";
  const dano0 = danoPadrao(acao);
  const opcoesTipo = Object.entries(TIPOS_DO_OBJETO)
    .map(([k, v]) => `<option value="${k}" ${k === tipoAtual ? "selected" : ""}>${v}</option>`).join("");
  const opcoesDano = Array.from({ length: DANO_MAXIMO + 1 }, (_, n) => `<option value="${n}" ${n === dano0 ? "selected" : ""}>+${n}</option>`).join("");
  const nomeTipo = globalThis.CONFIG?.LIGEIA?.damageTypes?.[acao.damageType] ?? acao.damageType;
  const content = `
    <div class="ligeia-dano-na-hora">
      <p>${esc(item?.name)} — <b>${esc(acao.label)}</b></p>
      ${quer.tipo
        ? `<div class="form-group"><label>Tipo do dano</label><select name="tipo">${opcoesTipo}</select></div>`
        : `<p>Tipo do dano: <b>${esc(nomeTipo)}</b> (o da magia).</p>`}
      <div class="form-group"><label>Dano (o do objeto)</label><select name="dano">${opcoesDano}</select></div>
      <p class="notes">Escalonado: soma metade da diferença entre o ataque e a defesa.</p>
    </div>`;
  const r = await DialogV2.wait({
    window: { title: "Dano do objeto" },
    content,
    rejectClose: false,
    buttons: [{
      action: "rolar", label: "Rolar", default: true,
      callback: (event, button) => {
        const f = button?.form ?? button?.closest?.("form") ?? event?.currentTarget;
        const tipo = f?.querySelector?.('[name="tipo"]')?.value;
        const dano = f?.querySelector?.('[name="dano"]')?.value;
        return { damageType: quer.tipo ? (tipo || tipoAtual) : acao.damageType, damage: String(dano ?? dano0) };
      },
    }, { action: "cancelar", label: "Cancelar" }],
  });
  return r && typeof r === "object" ? r : null;
}

/* As funções do sistema que rolam a ação (as mesmas que a ficha usa). */
const rota = (caminho) => (globalThis.foundry?.utils?.getRoute ? globalThis.foundry.utils.getRoute(caminho) : `/${caminho}`);
let importador = (caminho) => import(rota(`systems/ligeia-rpg/module/${caminho}`));

/** Troca o importador (os testes). */
export function trocarImportador(fn) { importador = fn; }

/**
 * Rola uma CÓPIA da ação com o tipo e o dano escolhidos, como a ficha rola
 * (anti-magia, depois a rolagem). false = não deu (o sistema mudou).
 */
export async function rolarComDano(actor, item, indice, acao, escolha) {
  let dados, anti;
  try {
    [dados, anti] = await Promise.all([importador("helpers/dice.mjs"), importador("helpers/anti-magic.mjs")]);
  } catch (err) {
    console.warn(`${MODULE_ID} | dano na hora: não achei as funções do sistema`, err);
    return false;
  }
  if (typeof dados?.rollItemAction !== "function") return false;
  const pode = anti?.magiaPermitida?.(item, actor);
  if (pode && pode.ok === false) {
    globalThis.ui?.notifications?.warn(`${item.name}: ${pode.motivo}.`);
    return true;
  }
  const copia = { ...acao, damage: String(escolha.damage), damageType: escolha.damageType || acao.damageType, _actionIndex: indice };
  await dados.rollItemAction({ actor, item, action: copia, overrideTargets: null, hidden: actor?.system?.rollHidden ?? false });
  return true;
}

/**
 * Liga a pergunta na ficha: o clique numa ação "à escolha na hora" passa
 * por aqui antes de chegar ao sistema.
 */
export function ligarDanoNaHora(app, html) {
  const El = globalThis.HTMLElement;
  const el = El && app?.element instanceof El ? app.element : (html?.[0] ?? html ?? app?.element);
  if (!el?.addEventListener || el.dataset?.ligeiaDanoNaHora) return;
  if (el.dataset) el.dataset.ligeiaDanoNaHora = "1";
  el.addEventListener("click", async (ev) => {
    const btn = ev.target?.closest?.('[data-action="itemRoll"]');
    if (!btn) return;
    // A segunda passada (o sistema não deu para usar): deixa seguir.
    if (btn.dataset?.ligeiaDanoPassa) { delete btn.dataset.ligeiaDanoPassa; return; }
    const actor = app?.document ?? app?.actor;
    const itemId = btn.closest?.("[data-item-id]")?.dataset?.itemId;
    const item = actor?.items?.get?.(itemId);
    const indice = Number(btn.dataset?.actionIndex ?? 0);
    const acao = item?.system?.actions?.[indice];
    const quer = escolhaNaHora(acao);
    if (!quer) return;
    // Daqui em diante é o módulo que rola (os avisos dos outros módulos, que
    // também escutam aqui, continuam).
    ev.preventDefault();
    ev.stopPropagation();
    const escolha = await pedirDano(item, acao, quer);
    if (!escolha) return;
    const rolou = await rolarComDano(actor, item, indice, acao, escolha);
    if (!rolou) {
      globalThis.ui?.notifications?.warn(`${item.name}: não deu para escolher o dano nesta versão do sistema — a ação rola com o tipo e o dano gravados nela.`);
      if (btn.dataset) btn.dataset.ligeiaDanoPassa = "1";
      btn.click?.();
    }
  }, true);
}

Hooks.on("renderActorSheetV2", ligarDanoNaHora);
Hooks.on("renderActorSheet", ligarDanoNaHora);
