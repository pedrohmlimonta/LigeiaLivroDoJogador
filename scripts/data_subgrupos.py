# -*- coding: utf-8 -*-
"""Habilidades de SUBGRUPO que o livro escreve como uma escolha dentro de uma
habilidade só — e que aqui são uma habilidade para cada opção, com os efeitos
daquela opção (sistema build 38):

  - Escola Arcana [palavra] (Mago): uma para cada Palavra Arcana.
  - Primeiro / Segundo / Terceiro Aspecto [aspecto] (Clérigo e Sacerdote):
    uma para cada um dos 26 Aspectos Divinos da Sessão 12, com a Magia
    Divina (a palavra), o Sentido Divino e, no Avançado, a Arma Divina
    daquele aspecto. Os poderes que OUTRAS habilidades liberam — a Aura
    Divina (Guerreiro da Fé), a Forma Divina e a Ira Divina (Escolhido da
    Divindade) — vêm como ações da habilidade do aspecto, com o nome da
    habilidade que as libera no rótulo; o Servo Divino é igual para todos e
    fica no Guerreiro da Fé.

O que o sistema não automatiza (gatilhos a cada turno, sorteios do Caos,
escolhas do Narrador) fica no texto e no rótulo da ação.
"""
from builders import habilidade, effect, action, applies, circunstancia, grant, luz, make_id

# A luz do aspecto da Luz (sistema 0.2.0): dourada, um sol que pulsa devagar.
LUZ_DIVINA = luz(color="#ffe7a3", alpha="0.4", speed="2", intensity="3")
from data_habilidades_1 import IMG
from data_habilidades_3 import GRUPOS_ARMAS, PALAVRAS_ARCANAS
from data_aspectos_texto import ASPECTOS_TEXTO
from data_magias_1 import MAGIAS_1
from data_magias_2 import MAGIAS_2

ATRIBUTO = {"forca": "Força", "agilidade": "Agilidade", "vigor": "Vigor",
            "mente": "Mente", "percepcao": "Percepção"}
DANO = {"acido": "ácido", "concussao": "concussão", "corte": "corte", "energia": "energia",
        "fogo": "fogo", "frio": "frio", "necrotico": "necrótico", "perfuracao": "perfuração",
        "psiquico": "psíquico", "radiante": "radiante", "raio": "raio", "sonico": "sônico",
        "veneno": "veneno"}
FISICOS = ("corte", "perfuracao", "concussao")
GRUPO_ARMA = {**GRUPOS_ARMAS, "Ataques Desarmados": "desarmado"}
AREA_AURA = "@mente"
AREA_IRA = "10*@nivel"
IDIOMAS = ["Abissal", "Aglaope Rúnico", "Aisengardiano", "Altarano", "Anão", "Celestial",
           "Código dos Ladrões", "Dracônico", "Eddano", "Élfico", "Gigante", "Gnomo",
           "Goblinóide", "Infernal", "Mistanni", "Orc", "Otherano", "Primordial",
           "Sameriano", "Sarunniano"]


# ---------------------------------------------------------------------------
#  Escola Arcana [palavra]
# ---------------------------------------------------------------------------

def _magias_de_dano():
    """As magias do compêndio que causam dano, por palavra (o +1 de dano bruto
    da Escola Arcana Avançada vai nelas pelo nome — o sistema não soma dano
    por palavra, só por item, tipagem de arma ou tipo de criatura)."""
    out = {}
    for m in MAGIAS_1 + MAGIAS_2:
        if any(str(a.get("damage", "")).strip() for a in m["system"].get("actions", [])):
            out.setdefault(m["system"]["wordId"], []).append(m["name"])
    return out


_DANO_POR_PALAVRA = _magias_de_dano()


def _escola_arcana(palavra):
    dano = sorted(_DANO_POR_PALAVRA.get(palavra, []))
    efeitos = [
        effect("bonus", f"conjuracao:{palavra}", "ceil(@nivel/2)", level="B",
               label=f"Escola Arcana [{palavra}]: +metade do Nível na Conjuração de magias com {palavra}"),
        effect("crit", f"conjuracao:{palavra}", 1, level="A",
               label=f"Escola Arcana [{palavra}] (A): 11 ou 12 naturais na Conjuração com {palavra} são acertos críticos"),
        *[effect("damage", f"item:{m}", 1, level="A",
                 label=f"Escola Arcana [{palavra}] (A): +1 de dano bruto em {m}") for m in dano],
        effect("info", "all", 0, level="A",
               label=f"Escola Arcana [{palavra}] (A): toda magia de dano com {palavra} causa +1 de dano bruto"
                     + (" (as do compêndio já somam; nas criadas, some à mão)" if dano else " (some à mão nas magias de dano)")),
    ]
    return habilidade(
        f"Escola Arcana ({palavra})",
        "Mago",
        f"Escolha uma habilidade Palavra Arcana que você tenha aprendido. Você recebe um bônus em rolagens de Conjuração igual a metade do seu nível, para magias que sejam compostas por essa palavra.\n\nPalavra escolhida: {palavra}.",
        "Resultados naturais 11 ou 12 em rolagens de Conjuração relacionadas à palavra arcana escolhida são considerados acertos críticos. Adicionalmente, magias compostas por essa palavra arcana, que causem dano, causarão 1 ponto de dano bruto adicional.",
        20, 40, prereq=f"Palavra Arcana ({palavra})",
        mode="passive", effects=efeitos,
        actions=[action(f"Escola Arcana [{palavra}] — +metade do Nível na Conjuração com {palavra} (no Avançado, crítico 11-12 e +1 de dano)",
                        can_roll=False, target_mode="none", action_cost="none")],
        img=IMG["magia"],
    )


ESCOLAS_ARCANAS = [_escola_arcana(p) for p in PALAVRAS_ARCANAS]


# ---------------------------------------------------------------------------
#  Aspectos: construtores curtos
# ---------------------------------------------------------------------------

def _fx(label, tipo, alvo, valor=0, dur="scene", n=1, **kw):
    return applies(label, fx_type=tipo, fx_target=alvo, fx_value=valor,
                   duration_mode=dur, duration_rounds=n, **kw)


def _marca(label, dur="scene", n=1, **kw):
    """Marcador na ficha (bônus 0): o que o sistema não tem como efeito."""
    return applies(label, fx_type="bonus", fx_target="all", fx_value=0,
                   duration_mode=dur, duration_rounds=n, **kw)


def _cond(label, cond, anula=None, rola=True, dur="scene", n=1, cd=None, **kw):
    """Condição; `anula` é o atributo que a encerra. Numa ação que rola, a CD
    é a rolagem (rola=True); sem rolagem, quem aplicou rola de novo a cada
    rodada (rola=False); com `cd`, a dificuldade é fixa (Normal 10, Difícil 12)."""
    if anula and cd:
        kw.update(resist=True, resist_attr=anula, resist_vs_cast=False, resist_dc=cd, resist_reroll=False)
    elif anula:
        kw.update(resist=True, resist_attr=anula, resist_vs_cast=rola, resist_reroll=not rola)
    return applies(label, fx_type="condition", fx_target=cond,
                   duration_mode=dur, duration_rounds=n, **kw)


def _continuo(label, tipo, anula=None, rola=True, dur="scene"):
    return _cond(label, "dano_continuo", anula, rola, dur=dur, tick_amount=1, tick_type=tipo)


def _rd(label, tipos, valor, dur="scene", n=1):
    return [_fx(f"{label} ({DANO[t]})", "rd", t, valor, dur, n) for t in tipos]


def _dados(rotulo, attrs, valor=1):
    return [_fx(f"{rotulo}: {valor}D em {ATRIBUTO[a]}", "dice", a, valor) for a in attrs]


def _sd(asp, rotulo, **kw):
    kw.setdefault("can_roll", False)
    kw.setdefault("target_mode", "none")
    kw.setdefault("action_cost", "none")
    return action(f"Sentido Divino ({asp}) — {rotulo}", **kw)


def _sd_rolar(asp, attr, oque):
    return action(f"Sentido Divino ({asp}) — rolar {ATRIBUTO[attr]} +1D ({oque})",
                  roll_attr=attr, roll_dice=1, target_mode="none", action_cost="none")


def _aura(asp, ph, rotulo, efeitos=(), heal="", heal_resource="hp", alvo="aura", filtro="allies"):
    """A Aura Divina (Guerreiro da Fé) ativada com `ph` pontos heróicos: o que
    você e os aliados dentro dela recebem ao ativar, até o fim da cena."""
    rot_ph = f"{ph} PH" if ph else "sem custo"
    kw = dict(target_mode="aura", area=AREA_AURA, area_filter=filtro, include_self=True) if alvo == "aura" \
        else dict(target_mode=alvo, include_self=True)
    return action(f"Aura Divina ({asp}, Guerreiro da Fé) — {rot_ph}: {rotulo}",
                  can_roll=False, cost_heroic=ph, heal=heal, heal_resource=heal_resource,
                  action_cost="simple" if ph else "none", applies_effects=list(efeitos), **kw)


def _aura_inimigo(asp, ph, rotulo, efeitos=(), dano="", tipo="", rolar=None, defesa="", drain=None):
    """O que a aura faz no inimigo que entra nela ou começa o turno nela —
    use a ação nele quando isso acontecer (`ph` = os PH gastos ao ativar)."""
    kw = dict(roll_attr="mente", defense_attr=defesa) if rolar else dict(can_roll=False)
    return action(f"Aura Divina ({asp}) — inimigo entra ou começa o turno na aura{f' de {ph} PH' if ph else ''}: {rotulo}",
                  target_mode="target", damage=dano, damage_type=tipo, action_cost="none",
                  applies_effects=list(efeitos), drain=drain, **kw)


def _forma(asp, rotulo, efeitos):
    return action(f"Forma Divina ({asp}, Escolhido da Divindade) — 3 PH: {rotulo} (até o fim da cena)",
                  can_roll=False, target_mode="self", include_self=True, cost_heroic=3,
                  action_cost="simple", applies_effects=list(efeitos))


def _ira(asp, rotulo, ph=3, variavel=False, filtro="enemies", rolar=None, defesa="",
         dano="", tipo="", escala=False, heal="", heal_resource="hp", efeitos=(),
         alvo="aura", extra_vc=None, movement=None, drain=None, area_alvo=None):
    """A Ira Divina (Escolhido da Divindade, Avançado): alcance de 10m × Nível
    em volta de você. `variavel`: "gastando uma quantidade de pontos
    heróicos" — o gasto é escolhido na hora (@gasto amplia o dano/cura)."""
    kw = {}
    if rolar:
        kw.update(roll_attr=rolar, defense_attr=defesa)
    else:
        kw.update(can_roll=False)
    if alvo == "aura":
        kw.update(target_mode="aura", area=AREA_IRA, area_filter=filtro, include_self=filtro == "allies")
    elif alvo == "self":
        kw.update(target_mode="self", include_self=True)
    elif alvo == "area":
        # Uma área em um ponto do alcance (10m × Nível), com o raio `area_alvo`.
        kw.update(target_mode="area", rng=AREA_IRA, area=area_alvo, area_filter=filtro)
    else:
        kw.update(target_mode=alvo, rng=AREA_IRA)
    if variavel:
        vc = {"resource": "heroic", "min": 1, "max": "@ph", "label": "pontos heróicos da Ira Divina"}
        vc.update(extra_vc or {})
        kw["variable_cost"] = vc
        rot_ph = "PH à escolha"
    else:
        kw["cost_heroic"] = ph
        rot_ph = f"{ph} PH" if ph else "sem custo"
    return action(f"Ira Divina ({asp}, Escolhido da Divindade [A]) — {rot_ph}: {rotulo}",
                  level="A", damage=dano, damage_type=tipo, scaling_damage=escala,
                  heal=heal, heal_resource=heal_resource, action_cost="simple" if (ph or variavel) else "none",
                  applies_effects=list(efeitos), movement=movement, drain=drain, **kw)


# ---------------------------------------------------------------------------
#  Os 26 aspectos: a mecânica de cada um
#  (sentido = ações e efeitos do Sentido Divino; aura, forma, ira = ações)
# ---------------------------------------------------------------------------

def _agua(X):
    return dict(
        sentido=[_sd(X, "1 PM: você e os aliados que você vê respiram na água até o fim da cena",
                     target_mode="target", include_self=True, cost_mp=1, action_cost="simple",
                     applies_effects=[_marca("Respira na água (Sentido Divino da Água)")])],
        aura=[_aura(X, n, f"você e os aliados na aura recuperam {n} PV e recebem Proteção {n} contra fogo",
                    heal=n, efeitos=_rd(f"Aura Divina (Água): Proteção {n}", ["fogo"], n)) for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Vigor, imunidade a fogo, respira na água e 1D em natação",
                      _dados("Forma Divina (Água)", ["vigor"])
                      + [_fx("Forma Divina (Água): imune a fogo", "immune", "dano:fogo", 1),
                         _marca("Forma Divina (Água): respira na água; 1D em natação")]),
               action("Forma Divina (Água) — ataque de engolfar: Vigor, Ácido +0; quem sofre dano fica Agarrado e em Afogamento",
                      roll_attr="vigor", target_mode="target", is_melee=True, damage="0", damage_type="acido",
                      scaling_damage=True, action_cost="standard",
                      applies_effects=[_cond("Agarrado (engolfado pela Forma Divina da Água)", "agarrado"),
                                       _marca("Afogamento (engolfado pela Forma Divina da Água)")])],
        ira=[_ira(X, "tempestade de ácido: 3 de dano bruto de ácido nos inimigos (quem entra ou começa o turno nela: 1)",
                  dano=3, tipo="acido"),
             _ira(X, "a mesma tempestade: os aliados recuperam 3 PV", ph=0, filtro="allies", heal=3)],
    )


def _ar(X):
    return dict(
        sentido=[_sd_rolar(X, "percepcao", "ouvir sons muito distantes ou muito baixos")],
        aura=[_aura(X, n, f"aura de ventania: você e os aliados recuperam {n} PV", heal=n) for n in (1, 2, 3)]
        + [_aura_inimigo(X, 0, "rolagem de Força oposta à sua Mente ou cai no chão", rolar=True, defesa="forca",
                         efeitos=[_cond("Caído (Aura Divina do Ar)", "caido", dur="rounds")])],
        forma=[_forma(X, "1D em Agilidade, intangível e voa com o movimento",
                      _dados("Forma Divina (Ar)", ["agilidade"])
                      + [_cond("Intangível (Forma Divina do Ar)", "intangivel"),
                         _marca("Forma Divina (Ar): voa com as ações de movimento (Deslocamento normal)")])],
        ira=[_ira(X, "furacão: 3 de dano bruto sônico, empurrados 5m e caídos",
                  dano=3, tipo="sonico", movement={"kind": "push", "who": "targets", "distance": 5},
                  efeitos=[_cond("Caído (furacão da Ira Divina)", "caido", dur="rounds")])],
    )


def _caos(X):
    aliado = [_cond("Invisível (Aura do Caos: 1-2)", "invisivel"),
              _cond("Intangível (Aura do Caos: 3-4)", "intangivel"),
              _fx("Regeneração (Aura do Caos: 5-6)", "bonus", "all", 0, tick_heal_amount=1)]
    inimigo = [_cond("Imobilizado (Aura do Caos: 1-2 — Mente anula)", "imobilizado", "mente", rola=False),
               _cond("Enfraquecido (Aura do Caos: 3-4 — Mente anula)", "enfraquecido", "mente", rola=False),
               _cond("Atordoado (Aura do Caos: 5-6 — Mente anula)", "atordoado", "mente", rola=False)]
    tipos = [("fogo", 1), ("raio", 2), ("frio", 3), ("acido", 4), ("veneno", 5), ("sonico", 6)]
    return dict(
        sentido=[_sd(X, "1 PM (reação): re-rolar um dado de qualquer rolagem sua, de um aliado ou de um inimigo que você veja",
                     cost_mp=1, action_cost="reaction")],
        aura=[_aura(X, n, f"aura de entropia — até {n} efeito(s) ao mesmo tempo", alvo="self",
                    efeitos=[_marca(f"Aura Divina (Caos): {n} efeito(s) simultâneo(s) — role um dado para um aliado e um inimigo no início do seu turno")])
              for n in (1, 2, 3)]
        + [_aura(X, 0, "no seu turno, um aliado na aura: role um dado e deixe só o efeito do resultado", alvo="target",
                 efeitos=aliado),
           _aura(X, 0, "no seu turno, um inimigo na aura: role um dado e deixe só o efeito do resultado (Mente anula)",
                 alvo="target", efeitos=inimigo)],
        forma=[_forma(X, "role um dado no início de cada turno — a forma divina de outro aspecto",
                      [_marca("Forma Divina (Caos): no início de cada turno, a forma de outro aspecto — Fogo (1), Gelo (2), Raio (3), Água (4), Proteção (5), Destruição (6)")])],
        ira=[_ira(X, f"vórtice entrópico, {d} no dado: 3 de dano bruto de {DANO[t]} (a cada turno, role de novo e cause 3 a um inimigo)",
                  dano=3, tipo=t) for t, d in tipos],
    )


def _civilizacao(X):
    return dict(
        sentido=[_sd(X, "ao prestar auxílio, o aliado recebe 2D em vez de 1D")],
        aura=[_aura(X, n, f"aura de união: 1D nas defesas e +{n} nos ataques, com um aliado adjacente",
                    efeitos=[_fx("Aura Divina (Civilização): 1D nas defesas (com um aliado adjacente)", "rollDice", "defense", 1),
                             _fx(f"Aura Divina (Civilização): +{n} nos ataques (com um aliado adjacente)", "bonus", "attack", n)])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente; aliados adjacentes recebem 1D em tudo; quem o ataca sofre 1 de energia",
                      _dados("Forma Divina (Civilização)", ["mente"])
                      + [_marca("Forma Divina (Civilização): aliados adjacentes recebem 1D em todas as rolagens; quem o ataca sofre 1 de dano de energia")])],
        ira=[_ira(X, "pilares de energia sagrada (um por Nível): cada aliado que você vê recupera 1 PV por pilar",
                  filtro="allies", heal="@nivel"),
             _ira(X, "inimigo que começa o turno adjacente a um pilar: Lento e Enfraquecido", ph=0, alvo="target",
                  efeitos=[_cond("Lento (pilar sagrado)", "lento", dur="rounds"),
                           _cond("Enfraquecido (pilar sagrado)", "enfraquecido", dur="rounds")]),
             _ira(X, "aliado que começa o turno adjacente a um pilar: Proteção 3 contra corte, perfuração e concussão",
                  ph=0, alvo="target", efeitos=_rd("Pilar sagrado: Proteção 3", FISICOS, 3, dur="rounds"))],
    )


def _conhecimento(X):
    idiomas = [_fx(f"Idioma Adicional [{i}] (Sentido Divino do Conhecimento)", "granted", "all", 0, dur="permanent",
                   grants=[grant(f"Idioma Adicional ({i})")]) for i in IDIOMAS]
    return dict(
        sentido=[_sd_rolar(X, "mente", "rolagens de conhecimento"),
                 _sd(X, "o idioma adicional: deixe marcado só o escolhido (fica na ficha enquanto o efeito durar)",
                     target_mode="self", include_self=True, apply_all=False, applies_effects=idiomas)],
        aura=[_aura(X, 1, "revela as criaturas e os objetos invisíveis no alcance",
                    efeitos=[_cond("Vê o invisível (Aura Divina do Conhecimento)", "vendo_invisivel")]),
              _aura(X, 2, "revela também as criaturas e as passagens escondidas",
                    efeitos=[_cond("Vê o invisível (Aura Divina do Conhecimento)", "vendo_invisivel"),
                             _cond("Vê o oculto (Aura Divina do Conhecimento)", "vendo_oculto")])],
        forma=[_forma(X, "1D em Percepção e Mente; vê o invisível e o escondido",
                      _dados("Forma Divina (Conhecimento)", ["percepcao", "mente"])
                      + [_cond("Vê o invisível (Forma Divina do Conhecimento)", "vendo_invisivel"),
                         _cond("Vê o oculto (Forma Divina do Conhecimento)", "vendo_oculto")])],
        ira=[_ira(X, "energia mental: Mente contra a Mente de cada inimigo — Atordoado e dano contínuo psíquico (Mente anula)",
                  rolar="mente", defesa="mente",
                  efeitos=[_cond("Atordoado (Ira Divina do Conhecimento — Mente anula)", "atordoado", "mente"),
                           _continuo("Dano contínuo psíquico (Ira Divina do Conhecimento — Mente anula)", "psiquico", "mente")])],
    )


def _criacao(X):
    return dict(
        sentido=[action("Sentido Divino (Criação) — reação: barreira em você ou num aliado que você vê; absorve 2 de dano bruto por PH",
                        can_roll=False, target_mode="target", include_self=True, action_cost="reaction",
                        heal_resource="hpTemp",
                        variable_cost={"resource": "heroic", "min": 1, "max": "@ph", "healBonus": "2*@gasto",
                                       "label": "pontos heróicos da barreira (2 de absorção cada)"})],
        aura=[_aura(X, 1, "aliados recebem 1D em Esquiva e Bloqueio na aura",
                    efeitos=[_fx("Aura Divina (Criação): 1D em Esquiva", "rollDice", "esquiva", 1),
                             _fx("Aura Divina (Criação): 1D em Bloqueio", "rollDice", "bloqueio", 1)]),
              _aura_inimigo(X, 0, "fica Lento", efeitos=[_cond("Lento (Aura Divina da Criação)", "lento", dur="rounds")])],
        forma=[_forma(X, "1D em Agilidade e Proteção contra corte, perfuração e concussão igual a metade do Nível",
                      _dados("Forma Divina (Criação)", ["agilidade"])
                      + _rd("Forma Divina (Criação): Proteção metade do Nível", FISICOS, "ceil(@nivel/2)")
                      + [_marca("Forma Divina (Criação): uma vez por rodada, escolha um material — arma dele que o ferir rola Dureza; o dano da arma vira cura (a cada 3, +1 categoria de tamanho)")])],
        ira=[_ira(X, "estalagmites: ataque esquivável de Mente, Perfuração +Nível; quem sofre dano fica Agarrado (Força anula)",
                  rolar="mente", defesa="esquiva", dano="@nivel", tipo="perfuracao", escala=True,
                  efeitos=[_cond("Agarrado (estalagmites — Força anula)", "agarrado", "forca")])],
    )


def _destruicao(X):
    return dict(
        sentido=[_sd(X, "o alvo já está ferido: +1D na próxima Conjuração contra ele", target_mode="self",
                     include_self=True, applies_effects=[_fx("Sentido Divino (Destruição): 1D na Conjuração contra um alvo ferido",
                                                             "rollDice", "conjuracao", 1, dur="turns")])],
        aura=[_aura(X, n, f"aura de destruição: você e os aliados ignoram {n} de Proteção ao causar dano de corte, perfuração ou concussão",
                    efeitos=[_marca(f"Aura Divina (Destruição): ignora {n} de Proteção no dano de corte, perfuração e concussão")])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Força; todo o seu dano é final; quem termina o turno adjacente sangra",
                      _dados("Forma Divina (Destruição)", ["forca"])
                      + [_marca("Forma Divina (Destruição): todo dano causado (magia ou arma) é dano final; inimigo que termina o turno adjacente recebe dano contínuo de sangramento")])],
        ira=[_ira(X, "lâminas invisíveis: ataque esquivável de Mente contra alvos indefesos, Corte +Nível e sangramento",
                  rolar="mente", defesa="esquiva", dano="@nivel", tipo="corte", escala=True,
                  efeitos=[_continuo("Sangramento (Ira Divina da Destruição)", "corte")])],
    )


def _dominacao(X):
    return dict(
        sentido=[_sd_rolar(X, "mente", "intimidar ou persuadir")],
        aura=[_aura(X, n, f"aura de sufocação: inimigo que tenta atacar você ou um aliado rola Mente contra {8 + 2 * n} ou desiste",
                    alvo="self", efeitos=[_marca(f"Aura Divina (Dominação): ataque contra você ou aliado na aura pede Mente {8 + 2 * n} (falha crítica: atordoado até o fim da cena)")])
              for n in (1, 2, 3)]
        + [_aura_inimigo(X, 0, "falha crítica na rolagem de Mente: Atordoado até o fim da cena",
                         efeitos=[_cond("Atordoado (Aura Divina da Dominação)", "atordoado")])],
        forma=[_forma(X, "1D em Mente e em intimidar ou persuadir; quem o vê rola Mente ou cai de joelhos",
                      _dados("Forma Divina (Dominação)", ["mente"])
                      + [_marca("Forma Divina (Dominação): 1D para intimidar ou persuadir")]),
               action("Forma Divina (Dominação) — inimigo que o vê começa o turno: Mente contra Mente ou fica Indefeso e Atordoado até o fim da cena",
                      roll_attr="mente", defense_attr="mente", target_mode="target", action_cost="none",
                      applies_effects=[_cond("Indefeso (de joelhos diante da Forma Divina)", "indefeso"),
                                       _cond("Atordoado (de joelhos diante da Forma Divina)", "atordoado")])],
        ira=[_ira(X, "força dominadora: Mente contra a Mente de cada inimigo — Dominado até o fim da cena (Mente anula; no máximo um por PH gasto)",
                  variavel=True, rolar="mente", defesa="mente",
                  efeitos=[_cond("Dominado (Ira Divina da Dominação — Mente anula)", "dominado", "mente")])],
    )


def _enganacao(X):
    beneficios = [_marca("Aura Divina (Enganação): aparência alterada — 1D para se disfarçar"),
                  _marca("Aura Divina (Enganação): voz alterada — 1D para mentir"),
                  _fx("Aura Divina (Enganação): passos silenciosos — 1D em furtividade", "rollDice", "agilidade", 1)]
    return dict(
        sentido=[_sd_rolar(X, "mente", "mentir e se disfarçar")],
        aura=[action(f"Aura Divina (Enganação, Guerreiro da Fé) — {n} PH: um benefício por PH para você e os aliados na aura (deixe marcados {n})",
                     can_roll=False, target_mode="aura", area=AREA_AURA, area_filter="allies", include_self=True,
                     cost_heroic=n, action_cost="simple", apply_all=False, applies_effects=beneficios)
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e em persuadir e se disfarçar; quem não passa na Mente não o vê",
                      _dados("Forma Divina (Enganação)", ["mente"])
                      + [_marca("Forma Divina (Enganação): 1D para persuadir e se disfarçar")]),
               action("Forma Divina (Enganação) — inimigo começa o turno: Mente contra Mente ou você é Invisível para ele",
                      roll_attr="mente", defense_attr="mente", target_mode="target", action_cost="none",
                      applies_effects=[_marca("Não enxerga quem está na Forma Divina da Enganação (para ele, invisível)", dur="rounds")])],
        ira=[_ira(X, "ilusão atormentadora: Mente contra a Mente de cada inimigo — 1 de dano psíquico por rodada para cada PH gasto",
                  variavel=True, rolar="mente", defesa="mente",
                  efeitos=[_continuo("Tormento ilusório: dano psíquico por rodada (1 por PH gasto)", "psiquico")])],
    )


def _fogo(X):
    return dict(
        sentido=[_sd(X, "conjurar magias de ignis num aliado: as de dano curam, o dano contínuo de fogo vira regeneração (rolagem contra 10)")],
        aura=[_aura(X, n, f"aura de calor: você e os aliados recebem Proteção {n} contra fogo",
                    efeitos=_rd(f"Aura Divina (Fogo): Proteção {n}", ["fogo"], n)) for n in (1, 2, 3)]
        + [_aura_inimigo(X, n, f"{n} de dano bruto de fogo", dano=n, tipo="fogo") for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente, imunidade a fogo e 1D para destruir objetos; a aura custa 1 PH a menos",
                      _dados("Forma Divina (Fogo)", ["mente"])
                      + [_fx("Forma Divina (Fogo): imune a fogo", "immune", "dano:fogo", 1),
                         _marca("Forma Divina (Fogo): 1D para destruir objetos; a Aura Divina custa 1 PH a menos; quem o ataca corpo a corpo sofre 1 de dano bruto de fogo")])],
        ira=[_ira(X, "zona incendiária: dano final de fogo igual aos PH gastos e dano contínuo de fogo (quem entra ou começa o turno nela sofre o mesmo)",
                  variavel=True, dano="0", tipo="final", extra_vc={"damageBonus": "@gasto"},
                  efeitos=[_continuo("Dano contínuo de fogo (zona incendiária)", "fogo")])],
    )


def _forca(X):
    return dict(
        sentido=[_sd(X, "1 PH: você ou um aliado que você toca recebe 1D em Força ou Vigor até o fim da cena (deixe marcado um)",
                     target_mode="target", include_self=True, cost_heroic=1, action_cost="simple", apply_all=False,
                     applies_effects=[_fx("Sentido Divino (Força): 1D em Força", "dice", "forca", 1),
                                      _fx("Sentido Divino (Força): 1D em Vigor", "dice", "vigor", 1)])],
        aura=[_aura(X, n, f"energia bruta: Proteção {n} contra corte, concussão e perfuração; imunes a Enfraquecido, Lento e Atordoado",
                    efeitos=_rd(f"Aura Divina (Força): Proteção {n}", FISICOS, n)
                    + [_fx(f"Aura Divina (Força): imune a {c}", "immune", f"condicao:{k}", 1)
                       for k, c in (("enfraquecido", "Enfraquecido"), ("lento", "Lento"), ("atordoado", "Atordoado"))])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Força e Vigor, Proteção 3 contra corte, concussão e perfuração, +1 categoria de tamanho e não pode ser agarrado",
                      _dados("Forma Divina (Força)", ["forca", "vigor"])
                      + _rd("Forma Divina (Força): Proteção 3", FISICOS, 3)
                      + [_fx("Forma Divina (Força): +1 categoria de tamanho", "size", "shift", 1),
                         _fx("Forma Divina (Força): não pode ser agarrado", "immune", "condicao:agarrado", 1)])],
        ira=[_ira(X, "corpo denso: 2D em Força até o fim da cena (ao se mover, inimigos no alcance rolam Agilidade contra a sua Força ou caem)",
                  variavel=True, alvo="self", extra_vc={"label": "pontos heróicos da Ira Divina (o efeito não muda com o gasto)"},
                  efeitos=_dados("Ira Divina (Força)", ["forca"], 2)),
             _ira(X, "você se move: Agilidade do inimigo contra a sua Força, ou ele cai", ph=0, alvo="target",
                  rolar="forca", defesa="agilidade", efeitos=[_cond("Caído (Ira Divina da Força)", "caido", dur="rounds")])],
    )


def _gelo(X):
    return dict(
        sentido=[_sd(X, "conjurar magias de glacios num aliado: as de dano de frio curam, o dano contínuo de frio vira regeneração (rolagem contra 10)")],
        aura=[_aura(X, n, f"aura congelante ({n} PH): você e os aliados são imunes a ela", alvo="self",
                    efeitos=[_marca(f"Aura Divina (Gelo): {n} de frio e Lento em quem entra ou começa o turno nela")])
              for n in (1, 2, 3)]
        + [_aura_inimigo(X, n, f"{n} de dano bruto de frio e Lento (já Lento: Imobilizado)", dano=n, tipo="frio",
                         efeitos=[_cond("Lento (Aura Divina do Gelo)", "lento", dur="rounds")]) for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e Vigor e Proteção 3 contra frio; quem termina o turno adjacente fica Imobilizado e sofre 3 de frio",
                      _dados("Forma Divina (Gelo)", ["mente", "vigor"]) + _rd("Forma Divina (Gelo): Proteção 3", ["frio"], 3)),
               action("Forma Divina (Gelo) — inimigo termina o turno adjacente: 3 de dano bruto de frio e Imobilizado",
                      can_roll=False, target_mode="target", damage=3, damage_type="frio", action_cost="none",
                      applies_effects=[_cond("Imobilizado (Forma Divina do Gelo)", "imobilizado", dur="rounds")])],
        ira=[_ira(X, "nevasca: Vigor de cada inimigo contra a sua Mente — 3 de dano bruto de frio, Imobilizado e dano contínuo de frio",
                  variavel=True, rolar="mente", defesa="vigor", dano=3, tipo="frio",
                  extra_vc={"label": "pontos heróicos da Ira Divina (o efeito não muda com o gasto)"},
                  efeitos=[_cond("Imobilizado (nevasca)", "imobilizado"),
                           _continuo("Dano contínuo de frio (nevasca)", "frio")])],
    )


def _gloria(X):
    com_ph = circunstancia("resource", "heroic", "gt", 0)
    return dict(
        efeitos=[effect("immune", "condicao:abalado", 1, level="B", conditional=com_ph,
                        label="Sentido Divino (Glória): imune a Abalado enquanto tiver pontos heróicos"),
                 effect("immune", "condicao:dominado", 1, level="B", conditional=com_ph,
                        label="Sentido Divino (Glória): imune a Dominado enquanto tiver pontos heróicos")],
        aura=[_aura(X, n, f"aura gloriosa: os aliados recebem {n} ponto(s) de glória (de novo no início de cada turno seu)",
                    efeitos=[_marca(f"Pontos de glória: {n} — gaste no seu turno para +1 por ponto num ataque ou defesa, ou 2 para cancelar uma condição")])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e Vigor e imunidade a Abalado e Dominado",
                      _dados("Forma Divina (Glória)", ["mente", "vigor"])
                      + [_fx("Forma Divina (Glória): imune a Abalado", "immune", "condicao:abalado", 1),
                         _fx("Forma Divina (Glória): imune a Dominado", "immune", "condicao:dominado", 1)]),
               action("Forma Divina (Glória) — inimigo que o vê começa o turno: Mente contra Mente ou 2 de dano bruto radiante",
                      roll_attr="mente", defense_attr="mente", target_mode="target", damage=2, damage_type="radiante",
                      action_cost="none")],
        ira=[_ira(X, "tempestade de poder divino: Mente contra a Mente de cada inimigo — 3 de dano bruto radiante e Abalado (Mente anula)",
                  variavel=True, rolar="mente", defesa="mente", dano=3, tipo="radiante",
                  extra_vc={"label": "pontos heróicos da Ira Divina (o efeito não muda com o gasto)"},
                  efeitos=[_cond("Abalado (Ira Divina da Glória — Mente anula)", "abalado", "mente")]),
             _ira(X, "a mesma tempestade: os aliados no alcance têm todas as condições negativas canceladas",
                  ph=0, filtro="allies", efeitos=[_marca("Condições negativas canceladas (Ira Divina da Glória) — tire-as da ficha", dur="rounds")])],
    )


def _guerra(X):
    return dict(
        sentido=[_sd_rolar(X, "mente", "intimidar e avaliar as condições dos inimigos")],
        aura=[_aura(X, n, f"aura de furor: os aliados recebem +{n} nos ataques (perdem o bônus no turno em que não atacarem)",
                    filtro="allies", efeitos=[_fx(f"Aura Divina (Guerra): +{n} nos ataques", "bonus", "attack", n)])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Força e Vigor; dados iguais no ataque que acerta são acerto crítico",
                      _dados("Forma Divina (Guerra)", ["forca", "vigor"])
                      + [_marca("Forma Divina (Guerra): dados de resultado igual num ataque que acerta = golpe crítico")])],
        ira=[_ira(X, "guerreiros devastadores: você e os aliados no alcance recebem 1D nos ataques por inimigo em combate (até os PH gastos) e sobrevida igual aos PH",
                  variavel=True, filtro="allies", heal="0", heal_resource="hpTemp",
                  extra_vc={"healBonus": "@gasto"},
                  efeitos=[_marca("Ira Divina (Guerra): 1D nos ataques por inimigo em combate nesta cena (até os PH gastos) — some os dados na rolagem")])],
    )


def _luz(X):
    return dict(
        sentido=[_sd(X, "ação rápida: o símbolo sagrado ilumina 10m; quem tem Corrupção 8+ e entra na luz sofre -1 em todas as rolagens",
                     target_mode="self", include_self=True, action_cost="simple",
                     applies_effects=[_fx("Sentido Divino (Luz): o símbolo sagrado ilumina 10m", "light", "pulse", 10,
                                          light=LUZ_DIVINA)])],
        # Sistema 0.2.0: a aura É a luz — o token ilumina o alcance dela.
        aura=[_aura(X, n, f"aura de luz ({dur}): quem tem Corrupção 8+ e tenta entrar rola Vigor contra a sua Mente", alvo="self",
                    efeitos=[_fx("Aura Divina (Luz): ilumina o alcance", "light", "sunburst", AREA_AURA, dur=modo,
                                 light=LUZ_DIVINA)])
              for n, dur, modo in ((1, "uma cena", "scene"), (2, "1 hora", "hour"), (3, "1 dia", "day"))]
        + [_aura_inimigo(X, n, f"criatura de Corrupção 8+ tenta entrar: Vigor contra a sua Mente ou {n} de dano radiante e empurrada para fora",
                         rolar=True, defesa="vigor", dano=n, tipo="radiante") for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e Percepção; quem o vê rola Percepção ou fica Cego (uma vez por criatura)",
                      _dados("Forma Divina (Luz)", ["mente", "percepcao"])),
               action("Forma Divina (Luz) — criatura que o vê: Percepção contra a sua Mente ou Cega até o fim da cena (uma vez por criatura)",
                      roll_attr="mente", defense_attr="percepcao", target_mode="target", action_cost="none",
                      applies_effects=[_cond("Cego (Forma Divina da Luz)", "cego")])],
        ira=[_ira(X, "supernova: Percepção de cada inimigo contra a sua Mente — dano bruto radiante igual aos PH, Atordoado e Cego (Percepção anula)",
                  variavel=True, rolar="mente", defesa="percepcao", dano="0", tipo="radiante",
                  extra_vc={"damageBonus": "@gasto"},
                  efeitos=[_cond("Atordoado (supernova — Percepção anula)", "atordoado", "percepcao"),
                           _cond("Cego (supernova — Percepção anula)", "cego", "percepcao")])],
    )


def _magia(X):
    regen_pm = _fx("Recuperação arcana (1 PM por turno; acaba ao sofrer dano)", "bonus", "all", 0,
                   tick_heal_amount=1, tick_heal_resource="mp")
    return dict(
        sentido=[_sd(X, "1 PH, ação rápida: recuperação arcana até o fim da cena (acaba se você sofrer dano)",
                     target_mode="self", include_self=True, cost_heroic=1, action_cost="simple",
                     applies_effects=[regen_pm])],
        aura=[_aura(X, n, f"proteção mágica: você e os aliados recebem Proteção {n} contra o dano das magias",
                    efeitos=[_marca(f"Aura Divina (Magia): Proteção {n} contra dano de magia — subtraia do dano das magias")])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e para evitar dano e efeitos de magia; recuperação arcana",
                      _dados("Forma Divina (Magia)", ["mente"])
                      + [_fx("Forma Divina (Magia): 1D contra magias", "rollDice", "defenseMagia", 1), regen_pm])],
        ira=[_ira(X, "explosão arcana: Mente contra a Mente de cada inimigo — dano bruto de energia igual aos PH, e perde 1 PM por ponto de dano",
                  variavel=True, rolar="mente", defesa="mente", dano="0", tipo="energia",
                  extra_vc={"damageBonus": "@gasto"},
                  efeitos=[_marca("Perde pontos de magia iguais ao dano sofrido (Ira Divina da Magia)", dur="rounds")])],
    )


def _morte(X):
    return dict(
        sentido=[action("Sentido Divino (Morte) — ação e 1 PV: cada morto-vivo que você vê rola Mente contra a sua Mente ou fica Dominado",
                        roll_attr="mente", defense_attr="mente", target_mode="target", cost_hp=1, action_cost="standard",
                        applies_effects=[_cond("Dominado (Sentido Divino da Morte)", "dominado")])],
        aura=[_aura(X, n, f"dreno de vida ({n} PH): quem entra ou começa o turno nela sofre {n} de necrótico, e você ou um aliado recupera o mesmo",
                    alvo="self", efeitos=[_marca(f"Aura Divina (Morte): {n} de dano necrótico em quem entra ou começa o turno nela")])
              for n in (1, 2, 3)]
        + [_aura_inimigo(X, n, f"{n} de dano necrótico — você recupera o mesmo (ou passe a cura a um aliado na aura)",
                         dano=n, tipo="necrotico", drain={"resource": "hp", "from": "both", "ratio": 1}) for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e para dominar mortos-vivos; com 0 PV não cai inconsciente e fica estabilizado",
                      _dados("Forma Divina (Morte)", ["mente"])
                      + [_marca("Forma Divina (Morte): 1D para dominar mortos-vivos; com 0 PV fica estabilizado e consciente — dano nesse estado o deixa gravemente ferido")])],
        ira=[_ira(X, "onda profana: Mente contra a Mente de cada inimigo — dano bruto necrótico igual aos PH; você recebe 1 de sobrevida por ponto de dano causado",
                  variavel=True, rolar="mente", defesa="mente", dano="0", tipo="necrotico",
                  extra_vc={"damageBonus": "@gasto"},
                  drain={"resource": "hpTemp", "from": "both", "ratio": 1})],
    )


def _natureza(X):
    return dict(
        sentido=[_sd(X, "comunicar-se com criaturas dos tipos Fera e Planta")],
        aura=[_aura(X, n, f"energia natural: os aliados recebem 1D para ouvir e observar e Proteção {n} contra veneno e ácido",
                    filtro="allies", efeitos=[_fx("Aura Divina (Natureza): 1D para ouvir e observar", "rollDice", "percepcao", 1)]
                    + _rd(f"Aura Divina (Natureza): Proteção {n}", ["veneno", "acido"], n)) for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Vigor e Percepção, imunidade a veneno e ácido e uma habilidade animal (deixe marcada a escolhida)",
                      _dados("Forma Divina (Natureza)", ["vigor", "percepcao"])
                      + [_fx("Forma Divina (Natureza): imune a veneno", "immune", "dano:veneno", 1),
                         _fx("Forma Divina (Natureza): imune a ácido", "immune", "dano:acido", 1)]),
               action("Forma Divina (Natureza) — a habilidade animal da forma: deixe marcada uma (até o fim da cena)",
                      can_roll=False, target_mode="self", include_self=True, action_cost="none", apply_all=False,
                      applies_effects=[_fx(f"Forma Divina (Natureza): {h}", "granted", "all", 0, grants=[grant(h)])
                                       for h in ("Garras", "Cauda", "Presas", "Asas")])],
        ira=[_ira(X, "enxame venenoso: Vigor de cada inimigo contra a sua Mente — dano bruto de veneno igual aos PH e dano contínuo de veneno (Vigor anula)",
                  variavel=True, rolar="mente", defesa="vigor", dano="0", tipo="veneno",
                  extra_vc={"damageBonus": "@gasto"},
                  efeitos=[_continuo("Dano contínuo de veneno (enxame — Vigor anula)", "veneno", "vigor")])],
    )


def _ordem(X):
    return dict(
        sentido=[_sd(X, "os aliados nunca ficam Indefesos enquanto estiverem à sua vista", target_mode="target",
                     applies_effects=[_fx("Sentido Divino (Ordem): não fica Indefeso à vista do clérigo", "immune",
                                          "condicao:indefeso", 1)])],
        aura=[_aura(X, n, f"aura de ordem: os aliados recebem Proteção {n} contra corte, perfuração e concussão (e 1D contra quem tem mais PV)",
                    filtro="allies", efeitos=_rd(f"Aura Divina (Ordem): Proteção {n}", FISICOS, n)
                    + [_marca("Aura Divina (Ordem): 1D para se defender ou resistir a magia de quem tem mais PV")])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e Vigor; no início do turno, seus PV igualam os do inimigo com mais PV (o excesso vira sobrevida)",
                      _dados("Forma Divina (Ordem)", ["mente", "vigor"])
                      + [_marca("Forma Divina (Ordem): no início de cada turno, iguale os PV aos do inimigo com mais PV (o que passar do máximo vira sobrevida)")])],
        ira=[_ira(X, "zona de ordem: os inimigos no alcance ficam Imobilizados; quem tenta se mover sofre dano final igual aos PH e se solta",
                  variavel=True, efeitos=[_cond("Imobilizado (zona de ordem — mover-se causa dano final e solta)", "imobilizado")],
                  extra_vc={"label": "pontos heróicos da Ira Divina (= o dano final de quem tentar se mover)"}),
             _ira(X, "zona de ordem: os escolhidos (aliados ou inimigos) têm PV e PM igualados aos seus — ajuste na ficha", ph=0,
                  filtro="all", efeitos=[_marca("PV e PM igualados aos do clérigo (zona de ordem)", dur="rounds")])],
    )


SENTIDO_PROTECAO_COMO = "você, ao usar; em seguida, clique no aliado"
SENTIDO_PROTECAO_ALIADO = ("↳ Sentido Divino (Proteção): o aliado escolhido recebe +1 em suas proteções até o "
                           "próximo descanso (clique nele; Esc: nenhum)")


def _protecao(X):
    escolha = [_fx(f"Aura Divina (Proteção): Proteção contra {DANO[t]}", "rd", t, 1) for t in DANO]
    # "Você e um aliado escolhido" (pedido de 29/12): cada um com o seu alvo —
    # você ao usar; o aliado, num clique logo depois (a cadeia VARIÁVEL do
    # sistema: um clique, um alvo; Esc, nenhum). A ação do aliado vai no fim
    # das ações (`fim`): a referência é feita em _aspecto.
    return dict(
        sentido=[_sd(X, f"após um descanso: você e um aliado escolhido recebem +1 em suas proteções até o próximo descanso ({SENTIDO_PROTECAO_COMO})",
                     target_mode="self", include_self=True,
                     applies_effects=[_fx("Sentido Divino (Proteção): +1 de Proteção", "rd", "all", 1, dur="day")],
                     chain_actions=[{"_fim": 0, "when": "always", "targets": "pick", "enabled": True}])],
        fim=[action(SENTIDO_PROTECAO_ALIADO, can_roll=False, target_mode="target", action_cost="none",
                    applies_effects=[_fx("Sentido Divino (Proteção): +1 de Proteção", "rd", "all", 1, dur="day")])],
        aura=[action(f"Aura Divina (Proteção, Guerreiro da Fé) — {n} PH: aliados recebem 1D em Bloqueio, Esquiva e contra magias, e Proteção {n} contra um tipo de dano (deixe marcado o 1D e o tipo escolhido)",
                     can_roll=False, target_mode="aura", area=AREA_AURA, area_filter="allies", include_self=True,
                     cost_heroic=n, action_cost="simple", apply_all=False,
                     applies_effects=[_fx("Aura Divina (Proteção): 1D nas defesas e contra magias", "rollDice", "defense", 1)]
                     + [{**e, "fxValue": str(n), "label": e["label"].replace("Proteção contra", f"Proteção {n} contra")} for e in escolha])
              for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Vigor e Proteção 3 contra todo tipo de dano; inimigos adjacentes precisam de Força contra a sua Mente para desengajar",
                      _dados("Forma Divina (Proteção)", ["vigor"]) + [_fx("Forma Divina (Proteção): Proteção 3 contra todo dano", "rd", "all", 3)]
                      + [_marca("Forma Divina (Proteção): inimigo adjacente rola Força contra a sua Mente para desengajar")])],
        ira=[_ira(X, "vórtice: Mente contra a Mente de cada inimigo — dano radiante igual aos PH, puxado 5m por PH; quem termina adjacente fica Atordoado (Mente anula)",
                  variavel=True, rolar="mente", defesa="mente", dano="0", tipo="radiante",
                  extra_vc={"damageBonus": "@gasto"},
                  movement={"kind": "pull", "who": "targets", "distance": 5},
                  efeitos=[_cond("Atordoado (vórtice — Mente anula; só quem termina adjacente)", "atordoado", "mente")])],
    )


def _raio(X):
    return dict(
        sentido=[_sd(X, "inimigo que se move ou começa o turno adjacente sofre 1 de dano bruto de raio", target_mode="target",
                     damage=1, damage_type="raio")],
        aura=[_aura(X, n, f"aura de raios ({n} PH): quem entra ou começa o turno nela sofre {n} de raio e rola Vigor ou fica Paralisado",
                    alvo="self", efeitos=[_marca(f"Aura Divina (Raio): {n} de dano de raio em quem entra ou começa o turno nela")])
              for n in (1, 2, 3)]
        + [_aura_inimigo(X, n, f"{n} de dano bruto de raio; Vigor contra a sua Mente ou Paralisado até o fim da cena",
                         rolar=True, defesa="vigor", dano=n, tipo="raio",
                         efeitos=[_cond("Paralisado (Aura Divina do Raio)", "paralisado")]) for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Agilidade e o dobro do Deslocamento; quem o ataca corpo a corpo sofre 3 de raio e rola Vigor ou fica Paralisado",
                      _dados("Forma Divina (Raio)", ["agilidade"])
                      + [_fx("Forma Divina (Raio): o dobro do Deslocamento", "stat", "deslocamento", "@deslocamento")]),
               action("Forma Divina (Raio) — quem o ataca corpo a corpo: 3 de dano bruto de raio; Vigor contra a sua Mente ou Paralisado",
                      roll_attr="mente", defense_attr="vigor", target_mode="target", damage=3, damage_type="raio",
                      action_cost="none", applies_effects=[_cond("Paralisado (Forma Divina do Raio)", "paralisado")])],
        ira=[_ira(X, "raio do céu num inimigo no alcance: dano de raio igual aos PH nele e em cada inimigo até 10m dele — no atingido pelo raio é dano final (ignora a Proteção)",
                  variavel=True, alvo="area", area_alvo=10, dano="0", tipo="raio", extra_vc={"damageBonus": "@gasto"})],
    )


def _segredos(X):
    return dict(
        sentido=[_sd(X, "1 PH: apagar os rastros seus e dos aliados num ambiente", cost_heroic=1),
                 _sd(X, "2 PH: apagar-se da memória de uma criatura (ela resiste com Mente Normal, 10)",
                     target_mode="target", cost_heroic=2,
                     applies_effects=[_marca("Esqueceu o clérigo dos Segredos (Mente 10 anula)", dur="permanent", resist=True, resist_attr="mente", resist_vs_cast=False, resist_dc=10)]),
                 _sd(X, "3 PH: apagar-se da memória de uma criatura (ela resiste com Mente Difícil, 12)",
                     target_mode="target", cost_heroic=3,
                     applies_effects=[_marca("Esqueceu o clérigo dos Segredos (Mente 12 anula)", dur="permanent", resist=True, resist_attr="mente", resist_vs_cast=False, resist_dc=12)])],
        aura=[_aura(X, 1, "você e os aliados ficam Invisíveis enquanto estiverem imóveis",
                    efeitos=[_cond("Invisível enquanto imóvel (Aura Divina dos Segredos)", "invisivel")]),
              _aura(X, 2, "Invisíveis mesmo se movendo, sem atacar nem conjurar",
                    efeitos=[_cond("Invisível sem atacar nem conjurar (Aura Divina dos Segredos)", "invisivel")]),
              _aura(X, 3, "Invisíveis sem restrições",
                    efeitos=[_cond("Invisível (Aura Divina dos Segredos)", "invisivel")])],
        forma=[_forma(X, "1D em Agilidade e intangível; uma vez por rodada, o toque cega (Mente Normal resiste)",
                      _dados("Forma Divina (Segredos)", ["agilidade"]) + [_cond("Intangível (Forma Divina dos Segredos)", "intangivel")]),
               action("Forma Divina (Segredos) — toque, uma vez por rodada: Cego até o fim da cena (Mente Normal, 10, resiste)",
                      can_roll=False, target_mode="target", is_melee=True, action_cost="none",
                      applies_effects=[_cond("Cego (toque da Forma Divina dos Segredos — Mente 10 anula)", "cego", "mente", cd=10)])],
        ira=[_ira(X, "zona de silêncio: até um inimigo por PH rola Mente contra a sua Mente — Cego e mudo até o fim da cena (Mente anula; magias não funcionam na zona)",
                  variavel=True, rolar="mente", defesa="mente", alvo="target",
                  efeitos=[_cond("Cego (Ira Divina dos Segredos — Mente anula)", "cego", "mente"),
                           _cond("Mudo (Ira Divina dos Segredos — Mente anula)", "surdo", "mente")])],
    )


def _terra(X):
    return dict(
        sentido=[_sd_rolar(X, "percepcao", "ações que envolvam minerais"),
                 _sd(X, "receber a habilidade Sentido Sísmico (Básico) — fica na ficha enquanto este efeito durar",
                     target_mode="self", include_self=True,
                     applies_effects=[_fx("Sentido Sísmico (Sentido Divino da Terra)", "granted", "all", 0, dur="permanent",
                                          grants=[grant("Sentido Sísmico")]),
                                      _marca("Sentido Divino (Terra): 1D em ações que envolvam minerais", dur="permanent")])],
        aura=[_aura(X, n, f"rochas flutuantes ({n} PH): os aliados na aura recebem 1D em Bloqueio",
                    filtro="allies", efeitos=[_fx("Aura Divina (Terra): 1D em Bloqueio", "rollDice", "bloqueio", 1)]) for n in (1, 2, 3)]
        + [_aura_inimigo(X, n, f"Agilidade contra a sua Mente ou {n} de dano bruto de concussão e derrubado",
                         rolar=True, defesa="agilidade", dano=n, tipo="concussao",
                         efeitos=[_cond("Caído (rochas da Aura Divina da Terra)", "caido", dur="rounds")]) for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Vigor e Proteção 3 contra corte, perfuração e concussão; quem se move adjacente cai",
                      _dados("Forma Divina (Terra)", ["vigor"]) + _rd("Forma Divina (Terra): Proteção 3", FISICOS, 3)),
               action("Forma Divina (Terra) — inimigo se move adjacente: cai no chão",
                      can_roll=False, target_mode="target", action_cost="none",
                      applies_effects=[_cond("Caído (Forma Divina da Terra)", "caido", dur="rounds")])],
        ira=[_ira(X, "terremoto: dano de concussão igual aos PH e caídos; Agilidade contra a sua Mente ou Agarrados ao solo até serem escavados",
                  variavel=True, rolar="mente", defesa="agilidade", dano="0", tipo="concussao",
                  extra_vc={"damageBonus": "@gasto"},
                  efeitos=[_cond("Caído (terremoto)", "caido", dur="rounds"),
                           _cond("Agarrado ao solo (até ser escavado)", "agarrado", dur="permanent")])],
    )


def _trevas(X):
    return dict(
        sentido=[_sd_rolar(X, "agilidade", "se esconder"),
                 _sd(X, "receber a Visão no Escuro 10m (se ainda não tiver) — fica na ficha enquanto este efeito durar",
                     target_mode="self", include_self=True,
                     applies_effects=[_fx("Visão no Escuro (Sentido Divino das Trevas)", "granted", "all", 0, dur="permanent",
                                          grants=[grant("Visão no Escuro (10m)", tipo="traco", pack="tracos")]),
                                      _marca("Sentido Divino (Trevas): 1D para se esconder", dur="permanent")])],
        aura=[_aura(X, n, f"aura de trevas ({n} PH): os aliados ficam Invisíveis para os inimigos",
                    filtro="allies", efeitos=[_cond("Invisível (Aura Divina das Trevas)", "invisivel")]) for n in (1, 2, 3)]
        + [_aura_inimigo(X, n, f"perde {n} PM", efeitos=[_marca(f"Perdeu {n} PM na Aura Divina das Trevas — tire da ficha", dur="rounds")])
           for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e intangível; inimigos adjacentes ficam cegos",
                      _dados("Forma Divina (Trevas)", ["mente"]) + [_cond("Intangível (Forma Divina das Trevas)", "intangivel")]),
               action("Forma Divina (Trevas) — inimigo adjacente: Cego enquanto estiver adjacente",
                      can_roll=False, target_mode="target", action_cost="none",
                      applies_effects=[_cond("Cego (escuridão da Forma Divina das Trevas)", "cego", dur="rounds")])],
        ira=[_ira(X, "emanação de escuridão: os inimigos ficam Cegos até o fim da cena (Percepção anula) e as luzes se apagam",
                  variavel=True, extra_vc={"label": "pontos heróicos da Ira Divina (o efeito não muda com o gasto)"},
                  efeitos=[_cond("Cego (Ira Divina das Trevas — Percepção anula)", "cego", "percepcao", rola=False)]),
             _ira(X, "por luz apagada: 1D na Conjuração e 1 PV", ph=0, alvo="self", heal=1,
                  efeitos=[_fx("Ira Divina (Trevas): 1D na Conjuração por luz apagada", "rollDice", "conjuracao", 1)])],
    )


def _viagem(X):
    return dict(
        efeitos=[effect("stat", "deslocamento", "@nivel", level="B",
                        label="Sentido Divino (Viagem): +1m de Deslocamento por Nível")],
        sentido=[_sd_rolar(X, "percepcao", "encontrar comida e água em ambientes selvagens")],
        aura=[_aura(X, n, f"distorção planar: os aliados recebem +{n}m de Deslocamento",
                    filtro="allies", efeitos=[_fx(f"Aura Divina (Viagem): +{n}m de Deslocamento", "stat", "deslocamento", n)])
              for n in (1, 2, 3)]
        + [_aura_inimigo(X, n, f"fica Lento e com +{n} de Carga", efeitos=[_cond("Lento (Aura Divina da Viagem)", "lento", dur="rounds"),
                                                                          _marca(f"+{n} de Carga (Aura Divina da Viagem)", dur="rounds")])
           for n in (1, 2, 3)],
        forma=[_forma(X, "1D em Mente e Agilidade, o dobro do Deslocamento e sem reações de ataque",
                      _dados("Forma Divina (Viagem)", ["mente", "agilidade"])
                      + [_fx("Forma Divina (Viagem): o dobro do Deslocamento", "stat", "deslocamento", "@deslocamento"),
                         _marca("Forma Divina (Viagem): não sofre reações de ataque")])],
        ira=[_ira(X, "troca de lugar: até uma criatura por PH, teleportadas umas com as outras — inimigos sofrem dano bruto de energia igual aos PH",
                  variavel=True, alvo="target", dano="0", tipo="energia", extra_vc={"damageBonus": "@gasto"},
                  movement={"kind": "teleport", "who": "targets", "distance": 0}),
             *[_ira(X, f"os aliados trocados de lugar recuperam {n} PV ({n} PH gasto{'s' if n > 1 else ''} na Ira)",
                    ph=0, alvo="target", heal=n) for n in (1, 2, 3)]],
    )


def _vida(X):
    return dict(
        sentido=[_sd_rolar(X, "mente", "cuidados médicos")],
        aura=[_aura(X, n, f"aura de cura ({n} PH): no início de cada turno seu, role um dado — com {n} ou menos, você e os aliados recuperam 1 PV",
                    alvo="self", efeitos=[_marca(f"Aura Divina (Vida): role um dado no início do turno — {n} ou menos cura 1 PV")])
              for n in (1, 2, 3)]
        + [_aura(X, 0, "o dado saiu baixo: você e os aliados na aura recuperam 1 PV", heal=1)],
        forma=[_forma(X, "1D em Mente e regeneração; aliados que começam o turno adjacentes recuperam 1 PV",
                      _dados("Forma Divina (Vida)", ["mente"])
                      + [_fx("Forma Divina (Vida): regeneração", "bonus", "all", 0, tick_heal_amount=1)]),
               action("Forma Divina (Vida) — aliado começa o turno adjacente: recupera 1 PV",
                      can_roll=False, target_mode="target", heal=1, action_cost="none")],
        ira=[_ira(X, "emanação de cura: você e os aliados recuperam o dobro dos PH gastos (o que passar do máximo vira sobrevida)",
                  variavel=True, filtro="allies", heal="0", extra_vc={"healBonus": "2*@gasto"})],
    )


_MECANICA = {
    "Água": _agua, "Ar": _ar, "Caos": _caos, "Civilização": _civilizacao,
    "Conhecimento": _conhecimento, "Criação": _criacao, "Destruição": _destruicao,
    "Dominação": _dominacao, "Enganação": _enganacao, "Fogo": _fogo, "Força": _forca,
    "Gelo": _gelo, "Glória": _gloria, "Guerra": _guerra, "Luz": _luz, "Magia": _magia,
    "Morte": _morte, "Natureza": _natureza, "Ordem": _ordem, "Proteção": _protecao,
    "Raio": _raio, "Segredos": _segredos, "Terra": _terra, "Trevas": _trevas,
    "Viagem": _viagem, "Vida": _vida,
}


# ---------------------------------------------------------------------------
#  Primeiro / Segundo / Terceiro Aspecto [aspecto]
# ---------------------------------------------------------------------------

_TIERS = [
    ("Primeiro Aspecto", "Clérigo", "",
     "Escolha um aspecto relacionado à sua divindade. Você tem acesso à Magia Divina e ao Sentido Divino pertencentes a esse aspecto."),
    ("Segundo Aspecto", "Clérigo", "Primeiro Aspecto [B]",
     "Escolha um segundo aspecto relacionado à sua divindade. Você tem acesso à Magia Divina e ao Sentido Divino pertencentes a esse aspecto."),
    ("Terceiro Aspecto", "Sacerdote", "Segundo Aspecto",
     "Você manifesta agora o último aspecto da sua divindade. Você tem acesso à Magia Divina e ao Sentido Divino pertencentes a esse aspecto."),
]


def _aspecto(tier, lista, prereq, texto_tier, a):
    X = a["nome"]
    palavra = a["palavra"]
    tag = GRUPO_ARMA[a["arma"]]
    mec = _MECANICA[X](X)
    desc_b = (
        f"{texto_tier}\n\n"
        f"Aspecto: {X}. {a['descricao']}\n\n"
        f"Magia Divina — {palavra}: sempre que fizer uma rolagem de Conjuração para uma magia composta pela palavra {palavra} e obtiver resultados 1, você pode re-rolá-los até obter um resultado diferente.\n\n"
        f"Sentido Divino: {a['sentido']}\n\n"
        f"Com o Guerreiro da Fé — Aura Divina: {a['aura']}\n\n"
        f"Com o Guerreiro da Fé (Avançado) — Servo Divino: {a['servo']}\n\n"
        f"Com o Escolhido da Divindade — Forma Divina: {a['forma']}\n\n"
        f"Com o Escolhido da Divindade (Avançado) — Ira Divina: {a['ira']}\n\n"
        f"Para canalizar um poder do aspecto, empunhe o símbolo sagrado (ou profano) da divindade da qual recebeu o aspecto."
    )
    desc_a = (
        "Você tem acesso à Arma Divina do aspecto escolhido.\n\n"
        f"Arma Divina — {a['arma']}: quando você faz um ataque utilizando uma arma do grupo {a['arma']}, você recebe 1D nesse ataque. "
        "Adicionalmente, você pode gastar um ponto heróico para receber um bônus de dano radiante ou necrótico, dependendo da sua divindade, "
        "em seus ataques com essa arma igual a metade do seu nível (arredondado para cima)."
    )
    efeitos = [
        effect("reroll1", f"conjuracao:{palavra}", 1, level="B", reroll_all=True,
               label=f"Magia Divina ({X}): re-rola os resultados 1 na Conjuração de magias com {palavra}"),
        *mec.get("efeitos", []),
        effect("rollDice", f"arma:{tag}", 1, level="A",
               label=f"Arma Divina ({X}): 1D nos ataques com {a['arma']}"),
    ]
    arma = action(f"Arma Divina ({X}) — 1 PH: +metade do Nível de dano (radiante ou necrótico, conforme a divindade) com {a['arma']}, até o fim da cena",
                  level="A", can_roll=False, target_mode="self", include_self=True, cost_heroic=1,
                  action_cost="free",
                  applies_effects=[_fx(f"Arma Divina ({X}): +metade do Nível de dano com {a['arma']}", "damage", f"arma:{tag}",
                                       "ceil(@nivel/2)")])
    fim = mec.get("fim", [])
    acoes = [*mec.get("sentido", []), arma, *mec.get("aura", []), *mec.get("forma", []), *mec.get("ira", []), *fim]
    # As cadeias para as ações do fim (o aliado do Sentido Divino da Proteção):
    # o id do item (o do gerador) e o NOME final, com colchetes — o sistema
    # procura pelo id e, na ficha (id novo), pelo nome.
    ref = lambda k: f"action|{make_id('habilidade', f'{tier} ({X})')}|{acoes.index(fim[k])}|{tier} [{X}]"
    for ac in acoes:
        if any("_fim" in elo for elo in ac.get("chainActions", [])):
            ac["chainActions"] = [{"ref": ref(elo["_fim"]), **{c: v for c, v in elo.items() if c != "_fim"}}
                                  if "_fim" in elo else elo for elo in ac["chainActions"]]
    return habilidade(
        f"{tier} ({X})", lista, desc_b, desc_a, 20, 40, prereq=prereq,
        mode="passive", effects=efeitos, actions=acoes,
        img=IMG["social"],
    )


ASPECTOS = [_aspecto(t, l, pr, tx, a) for t, l, pr, tx in _TIERS for a in ASPECTOS_TEXTO]

HABILIDADES_SUBGRUPOS = ESCOLAS_ARCANAS + ASPECTOS
