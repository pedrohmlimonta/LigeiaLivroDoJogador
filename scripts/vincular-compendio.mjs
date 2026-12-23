// Vincula os efeitos do compêndio inteiro (packs-source/**) — pedido de 23/12.
//
// Os efeitos que uma ação aplica de uma vez e que acabam de uma vez (a mesma
// rolagem para se livrar, a mesma duração) viram UM efeito, com os outros no
// degrau 0 do escalonamento — as regras estão em esmodules/vinculos.mjs, as
// mesmas da Criação de Magias, do Encantamento, da Criação de Criaturas e
// das Armadilhas.
//
// Chamado por scripts/generate.py depois das animações (as condições ganham
// o visual delas antes) e dos itens mágicos, e antes de validar: o que o
// validador confere é o que vai para o pack.
//
// Os instantâneos embutidos (traços das raças e heranças, habilidades-chave
// das vocações, o "antes" de cada encantamento dos itens mágicos) também são
// vinculados: é o que a ficha recria a partir deles.
//
// E cada efeito aplicado ganha o NOME do item de onde vem (pedido de 23/12,
// 16:47 — esmodules/nomes.mjs): vincularItem já o faz.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { vincularItem, quantosVinculou } from "../esmodules/vinculos.mjs";
import { comecaPeloNome } from "../esmodules/nomes.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const fonte = path.join(root, process.argv[2] ?? "packs-source");
const MODULO = "ligeia-livro-do-jogador";

const porPack = {};
let instantaneos = 0;
let comNome = 0;
let efeitos = 0;
const contarNomes = (d) => {
  for (const a of d.system?.actions ?? []) {
    for (const ap of a.appliesEffects ?? []) {
      efeitos++;
      if (comecaPeloNome(ap.label, d.name)) comNome++;
    }
  }
};
for (const pack of fs.readdirSync(fonte).sort()) {
  const dir = path.join(fonte, pack);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const nome of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const arquivo = path.join(dir, nome);
    const doc = JSON.parse(fs.readFileSync(arquivo, "utf8"));
    const antes = quantosVinculou(doc);
    vincularItem(doc);
    const n = quantosVinculou(doc) - antes;
    for (const campo of ["grantedTraits", "keySkills"]) {
      for (const snap of doc.system?.[campo] ?? []) {
        const a = quantosVinculou(snap);
        vincularItem(snap);
        instantaneos += quantosVinculou(snap) - a;
      }
    }
    for (const enc of doc.flags?.[MODULO]?.encantamentos ?? []) {
      if (!enc?.antes?.system) continue;
      const a = quantosVinculou(enc.antes);
      vincularItem(enc.antes);
      instantaneos += quantosVinculou(enc.antes) - a;
    }
    contarNomes(doc);
    const t = (porPack[pack] ??= { itens: 0, degraus: 0 });
    if (n) { t.itens++; t.degraus += n; }
    fs.writeFileSync(arquivo, JSON.stringify(doc, null, 2) + "\n", "utf8");
  }
}
const resumo = Object.entries(porPack)
  .filter(([, t]) => t.itens)
  .map(([p, t]) => `${p}: ${t.itens} itens, ${t.degraus} efeitos no degrau 0`)
  .join("; ");
console.log(`Efeitos vinculados — ${resumo || "nada a vincular"}; ${instantaneos} nos instantâneos.`);
console.log(`Nomes dos efeitos — ${comNome} de ${efeitos} efeitos aplicados com o nome do item (os outros: o veneno e o que o próprio item tira pelo nome).`);
