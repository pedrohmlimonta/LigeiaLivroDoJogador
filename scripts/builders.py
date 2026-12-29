# -*- coding: utf-8 -*-
"""Construtores de documentos de Item no schema do sistema ligeia-rpg 0.2.x
(versão 22: fórmulas @variáveis, ações por nível, cura, tipagens de arma,
encantamentos, tamanhos, filtros de área).

Valores numéricos que o schema guarda como string (fórmulas) aceitam int ou
str aqui e são normalizados por _s(). Fórmulas úteis: "@nivel",
"ceil(@nivel/2)", "floor(@nivel/2)", "2*@vigor", "5+@mente".
"""
import hashlib
import re
import unicodedata

VERSION = "0.2.0"


def _s(v, default="0"):
    """Normaliza número/None para o formato string do schema."""
    if v is None:
        return default
    if isinstance(v, bool):
        return "1" if v else "0"
    return str(v)


def make_id(*parts):
    h = hashlib.sha1("|".join(str(p) for p in parts).encode("utf-8")).hexdigest()
    # 16 chars válidos para Foundry (a-p a partir do hex)
    return "".join("abcdefghijklmnop"[int(c, 16)] for c in h[:16])


def slugify(text):
    t = unicodedata.normalize("NFD", text)
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"[^A-Za-z0-9]+", "-", t).strip("-").lower()
    return t or "item"


def p(text):
    """Texto simples -> HTML em parágrafos."""
    if not text:
        return ""
    parts = [x.strip() for x in text.split("\n\n") if x.strip()]
    return "".join(f"<p>{x.replace(chr(10), '<br>')}</p>" for x in parts)


def base_doc(name, itype, img, system, sort=0):
    _id = make_id(itype, name)
    return {
        "_id": _id,
        "_key": f"!items!{_id}",
        "name": name,
        "type": itype,
        "img": img,
        "system": system,
        "effects": [],
        "folder": None,
        "sort": sort,
        "ownership": {"default": 0},
        "flags": {},
        "_stats": {"coreVersion": "13"},
    }


# ---------------------------------------------------------------------------
#  Efeitos, custos, ações
# ---------------------------------------------------------------------------

def cadeia_propria(tipo, nome, indice, when="always", targets="own"):
    """Ação em cadeia para OUTRA ação do próprio item: a referência leva o id
    do item (o mesmo que o gerador dá a ele), senão a ficha não a reconhece."""
    return {"ref": f"action|{make_id(tipo, nome)}|{indice}|{nome}",
            "when": when, "targets": targets, "enabled": True}


def circunstancia(kind="resource", target="hp", op="lte", value=0, percent=False, who="self"):
    """A circunstância de um efeito CONDICIONAL ou da ativação automática
    (sistema de 29/11): o que se observa — recurso (hp/mp/heroic/hpTemp, valor
    ou % do máximo), atributo, condição marcada, item ligado ou ação de um item
    usada —, como se compara e de quem (quem carrega ou quem aplicou)."""
    return {"enabled": True, "kind": kind, "target": target, "op": op,
            "value": _s(value), "percent": bool(percent), "who": who}


def remover(mode="all", value="", count="", polarity="any", nature="any", ask=False):
    """Uma regra de ANULAR efeitos (removesEffects): o modo (pelo nome, pela
    condição, os que eu apliquei, todos), os filtros de classe — polaridade
    (positive/negative/none) e natureza (magical/natural/none), "any" não
    filtra — e se a ação PERGUNTA quais tirar (até `count`; vazio = sem
    limite)."""
    return {"mode": mode, "value": value, "count": _s(count, ""), "polarity": polarity,
            "nature": nature, "ask": bool(ask), "enabled": True}


def effect(etype, target, value, level="all", label="", damage_type="",
           enabled=True, reroll_all=False, vuln_percent=False, enchant=False,
           polarity="", nature="", conditional=None, per=None, light=None, target_action=""):
    """Efeito mecânico de item.

    Tipos: dice, rollDice, bonus, attr, stat, set, damage, rd, vuln,
    reroll1, reroll6, crit, fumble, tempHp, areaFilter, condition, size,
    restore, info.
    Alvos de rolagem incluem "arma:<tag>" e "conjuracao:<palavra>".
    value aceita fórmula: "ceil(@nivel/2)".

    Sistema 0.2.0 (visão, luz e adjacência):
    - adjAlliesFoe / adjAlliesSelf / adjEnemiesSelf: o valor conta uma vez a
      cada `per` criaturas adjacentes (ao alvo / a você); alvo de rolagem como
      o do bônus ("all", um atributo, "attack", "defense"...).
    - vision: alvo = modo de visão ("darkvision"...) ou "keep" (só o alcance);
      valor = alcance em metros. visionBlock: alvo = modo proibido.
    - light: alvo = animação ("torch"... ou "none"); valor = raio de luz
      forte em metros; `light` = dict com dim/color/alpha/speed/intensity
      (ver luz()).
    """
    extras = {}
    if etype in ("adjAlliesFoe", "adjAlliesSelf", "adjEnemiesSelf"):
        extras["per"] = _s(per if per is not None else 1, "1")
    if etype == "light":
        extras.update(_campos_de_luz(light or {}, ""))
    # Sistema de 07/12: no alvo "item:<nome ou código>", só UMA ação dele.
    if target_action:
        extras["targetAction"] = str(target_action)
    return {
        "type": etype,
        "target": target,
        "value": _s(value),
        "rerollAll": reroll_all,
        "vulnPercent": vuln_percent,
        "label": label,
        "enabled": enabled,
        "enchant": enchant,
        "level": level,
        "damageType": damage_type,
        # Classificação (vazia = o enhance_classes.py decide pelo efeito e
        # pelo item) e circunstância em que o efeito vale.
        "polarity": polarity,
        "nature": nature,
        **({"conditional": conditional} if conditional else {}),
        **extras,
    }


def luz(dim="", color="", alpha="0.5", speed="5", intensity="5", dark=False, priority="0"):
    """Os extras de uma luz (sistema 0.2.0): raio da luz FRACA em metros (em
    branco = só a luz forte, do raio do valor), cor (#rrggbb; vazio = branca),
    intensidade da cor (0 a 1), velocidade (0 a 10) e intensidade (1 a 10) da
    animação. Sistema de 07/12: dark=True faz da fonte ESCURIDÃO (apaga a luz
    e a visão de quem está dentro; a animação é das de escuridão —
    "magicalGloom", "roiling", "hole"); priority (0+) decide a briga entre luz
    e escuridão sobrepostas — ganha a maior; no empate, a escuridão."""
    return {"dim": dim, "color": color, "alpha": alpha, "speed": speed, "intensity": intensity,
            "dark": dark, "priority": priority}


def _campos_de_luz(cfg, prefixo):
    """Os cinco campos de luz com o prefixo do lugar: "" no efeito de item
    (lightDim...), "fx" no efeito aplicado (fxLightDim...)."""
    cfg = {**luz(), **(cfg or {})}
    nome = (lambda k: f"light{k}") if not prefixo else (lambda k: f"{prefixo}Light{k}")
    return {
        nome("Dim"): _s(cfg["dim"], ""),
        nome("Color"): str(cfg["color"] or ""),
        nome("Alpha"): _s(cfg["alpha"], "0.5"),
        nome("Speed"): _s(cfg["speed"], "5"),
        nome("Intensity"): _s(cfg["intensity"], "5"),
        nome("Dark"): bool(cfg["dark"]),
        nome("Priority"): _s(cfg["priority"], "0"),
    }


def cost(resource, value, label="", level="all"):
    """Custo de ativação (mp, hp, hpTemp, heroic); level B/A/E restringe."""
    return {"resource": resource, "value": _s(value), "label": label, "level": level}


def grant(nome, tipo="habilidade", pack="habilidades", permanent=False):
    """Item que um efeito aplicado CONCEDE (sistema build 38): entra na ficha
    do alvo junto com o efeito e sai com ele (permanent=True: fica).

    `nome` é o do livro, com parênteses ("Palavra Arcana (mortis)"): o id do
    compêndio sai dele, como em base_doc. O generate.py confere a referência
    e completa o nome com colchetes e a imagem do item."""
    _id = make_id(tipo, nome)
    return {
        "enabled": True,
        "itemUuid": f"Compendium.ligeia-livro-do-jogador.{pack}.Item.{_id}",
        "itemName": nome,
        "itemType": tipo,
        "img": "",
        "permanent": bool(permanent),
    }


def applies(label, fx_type="condition", fx_target="", fx_value=0, fx_all=False,
            duration_mode="scene", duration_rounds=1, resist=False,
            resist_attr="vigor", resist_vs_cast=True, resist_dc=0,
            resist_reroll=False, tick_amount=0, tick_type="",
            tick_resource="hp", tick_heal_amount=0, tick_heal_resource="hp",
            fx_enchant=False, grant_temp_hp=0, fx_sustain="none",
            fx_polarity="", fx_nature="", conditional=None, grants=None,
            fx_per=None, light=None, light_area=False, fx_target_action=""):
    """Efeito aplicado ao alvo quando a ação acerta (vira efeito ativo com
    duração). fx_value aceita fórmula com @variáveis do CONJURADOR.

    grants (sistema build 38): itens que o efeito CONCEDE (ver grant()) —
    com fx_type="granted", o efeito só existe para trazê-los e levá-los.

    Sistema 0.2.0: fx_per é o "a cada quantos" dos efeitos de adjacência;
    light (ver luz()) os extras da luz; light_area=True acende a luz NO CHÃO,
    onde a área da ação caiu, e não em quem foi atingido — ela dura o tempo
    da área (a ação precisa de área persistente)."""
    extras = {}
    if fx_type in ("adjAlliesFoe", "adjAlliesSelf", "adjEnemiesSelf"):
        extras["fxPer"] = _s(fx_per if fx_per is not None else 1, "1")
    if fx_type == "light":
        extras.update(_campos_de_luz(light or {}, "fx"))
        extras["fxLightArea"] = bool(light_area)
    if fx_target_action:
        extras["fxTargetAction"] = str(fx_target_action)
    return {
        **({"grants": [dict(g) for g in grants]} if grants else {}),
        "label": label,
        "fxType": fx_type,
        "fxTarget": fx_target,
        "fxValue": _s(fx_value),
        "fxAll": fx_all,
        "durationMode": duration_mode,
        "durationRounds": _s(duration_rounds, "1"),
        "resist": resist,
        "resistAttr": resist_attr,
        "resistVsCast": resist_vs_cast,
        "resistDc": _s(resist_dc),
        "resistReroll": resist_reroll,
        "tickAmount": _s(tick_amount),
        "tickType": tick_type,
        "tickResource": tick_resource,
        "tickHealAmount": _s(tick_heal_amount),
        "tickHealResource": tick_heal_resource,
        "fxFile": "",
        "fxScale": "1",
        "fxAaConfig": None,
        "fxAaName": "",
        "fxAaPersist": True,
        "fxEnchant": fx_enchant,
        "grantTempHp": _s(grant_temp_hp),
        # Sistema build 31: ação que quem conjurou paga a cada turno para o
        # efeito continuar no alvo ("none" = não precisa sustentar).
        "fxSustain": fx_sustain,
        # Classificação (vazia = o enhance_classes.py decide): é o que as
        # dissipações leem — Cancelar Magia (mágicos), Restaurar (negativos).
        "fxPolarity": fx_polarity,
        "fxNature": fx_nature,
        **({"conditional": conditional} if conditional else {}),
        **extras,
    }


def regeneracao(label, recurso="hp", duration_mode="scene", duration_rounds=1, **kw):
    """A REGENERAÇÃO do sistema (sistema de 29/12): o efeito "regen" — 1 ponto
    do recurso (hp, mp ou heroic) no começo de cada turno de quem o carrega,
    sem passar do máximo e SEM ACUMULAR com outras regenerações do mesmo
    recurso. Não tem valor (vai 1). Até a 0.60.0 era um bônus 0 com a
    regeneração por rodada do efeito (o tickHeal), que somava."""
    return applies(label, fx_type="regen", fx_target=recurso, fx_value=1,
                   duration_mode=duration_mode, duration_rounds=duration_rounds, **kw)


def extra_damage(formula, dtype="", resource="hp", scaling=False):
    return {"formula": _s(formula, ""), "type": dtype, "resource": resource,
            "scaling": scaling}


def action(label, level="all", can_roll=True, roll_attr="forca", roll_bonus=0,
           roll_dice=0, vs_difficulty=False, fixed_difficulty=8,
           difficulty_attr="nenhum", target_mode="target", include_self=False,
           area_filter="all", defense_attr="esquiva", defense_attr2="",
           damage="", damage_type="", damage_resource="hp",
           scaling_damage=False, heal="", heal_resource="hp",
           scaling_heal=False, temp_stack=False, extra=None, movement=None,
           applies_effects=None, line_width="1.5", cone_angle="45",
           rng=0, area=0, cost_mp=0, cost_hp=0, cost_heroic=0,
           is_weapon=False, is_melee=False, persist_area=False,
           persist_rounds=1, persist_affects_self=False,
           persist_reroll_attack=False, persist_trigger="both",
           pre_activations=None, skip_roll_dialog=True, drain=None,
           removes_effects=None, chain_actions=None, variable_cost=None,
           summons=None, action_cost=None, persist_sustain="none",
           summon_count=1, apply_all=True, transforms=None, transform_rounds=0,
           transform_keep_hp=False, persist_duration_mode="rounds",
           transform_duration_mode="rounds", is_defense=False, is_reaction=False,
           defense_roll_attr="", defense_roll_triggers=False, defense_vs="any",
           is_anti_magic=False, item_summons=None, item_summon_count="1", roll_trigger=None,
           is_barrier=False, barrier="all"):
    """Uma ação de item (schema do sistema, build 30).

    Sistema 0.2.0 (reações ao ser atacado): is_defense=True faz da ação uma
    REAÇÃO DE DEFESA, oferecida quando o personagem vira alvo de um ataque e
    rolada NO LUGAR da esquiva/bloqueio — defense_roll_attr troca o atributo
    ("conjuracao"), defense_roll_triggers faz a MESMA rolagem disparar os
    efeitos. is_reaction=True é a REAÇÃO ATIVÁVEL: oferecida no mesmo
    momento, acontece antes da defesa sem mexer nela (um escudo, uma
    armadura). As duas custam a reação (o custo é imposto).

    Sistema de 20/12: is_barrier=True faz da ÁREA da ação uma BARREIRA — quem
    ataca alguém lá dentro (de fora) precisa vencer, com a mesma rolagem,
    primeiro a rolagem congelada da área (a da conjuração) e depois a defesa
    do alvo. Precisa de persist_area e de rolagem. barrier diz QUEM ela
    protege ("all", "allies" ou "enemies" — as caixas do sistema, separadas
    do filtro de alvos da área: a área pode machucar os inimigos e a casca
    proteger os aliados). O movimento kind="outOfArea" (movement=
    {"kind": "outOfArea", "distance": folga em metros}) põe quem foi atingido
    para FORA da área que a ação criou — ao conjurar e, numa emanação, em
    quem entra ou começa o turno lá dentro.

    Sistema de 07/12: defense_vs ("any", "magic", "mundane") diz contra o
    que a reação serve; is_anti_magic=True faz da ÁREA da ação uma zona de
    anti-magia (desfaz as áreas de magia ali e impede magia enquanto durar);
    item_summons (ver item_summon()) conjura equipamentos — na sua ficha, na
    do alvo ou no chão —, item_summon_count é o número geral.

    - level: "all"/"B"/"A"/"E" — nível em que a ação existe (habilidades).
    - roll_bonus/roll_dice/rng/area/custos/damage/heal aceitam fórmulas
      com @variáveis ("@nivel", "ceil(@nivel/2)", "2*@vigor").
    - movement: dict com kind/who/distance/... (enabled é ligado aqui).
    - drain: dict com resource/from/ratio — parte do dano causado volta como
      recurso para quem conjurou (enabled é ligado aqui).
    - removes_effects / chain_actions: listas no formato do sistema.
    - variable_cost: dict com min/max/label/resource e as fórmulas de bônus
      (damageBonus, healBonus, areaBonus, rangeBonus, rollBonus) — o custo
      escolhido na ativação; @gasto vale nelas (enabled é ligado aqui).
    - summons: CARDÁPIO de criaturas (veja summon()): a ação conjura UMA delas,
      escolhida na hora, na quantidade summon_count (as que seguem o geral).
    - action_cost: ação da rodada que a ação gasta (sistema build 31:
      standard/movement/simple/reaction/free/none). Sem ele, o
      enhance_acoes.py decide pelo livro (ativação, texto, tipo da ação).
    - persist_sustain: ação por turno para a emanação continuar de pé.
    - apply_all: False = a ação PERGUNTA na hora quais dos efeitos aplicados
      entram (um dos benefícios, à escolha) — sistema de 29/11.
    - transforms: cardápio de formas (fichas) em que a ação transforma o
      alvo; transform_rounds (0 = até desfazer) e transform_keep_hp.
    - persist_duration_mode / transform_duration_mode (sistema build 35):
      como a área persistente e a transformação contam a duração —
      rounds/scene/hour/day/week/month/year/permanent; a quantidade é
      persist_rounds / transform_rounds (0 rodadas = até o fim da cena / até
      desfazer).
    """
    dr = {"enabled": False, "resource": "mp", "from": "both", "ratio": "1"}
    if drain:
        dr.update(drain)
        dr["enabled"] = True
        dr["ratio"] = _s(dr.get("ratio", 1), "1")
    vc = variable_cost_field(variable_cost)
    mv = {"enabled": False, "kind": "push", "who": "targets", "distance": "0",
          "lateralSide": "right", "ignoreWalls": False, "snap": True}
    if movement:
        mv.update(movement)
        mv["enabled"] = True
        mv["distance"] = _s(mv.get("distance", 0))
        if mv["kind"] == "teleport":
            mv["ignoreWalls"] = True
    return {
        "label": label,
        "level": level,
        "canRoll": can_roll,
        "rollAttr": roll_attr,
        "rollBonus": _s(roll_bonus),
        "rollDice": _s(roll_dice),
        "vsDifficulty": vs_difficulty,
        "fixedDifficulty": _s(fixed_difficulty, "8"),
        "difficultyAttr": difficulty_attr,
        "targetMode": target_mode,
        "includeSelf": include_self,
        "areaFilter": area_filter,
        "defenseAttr": defense_attr,
        "defenseAttr2": defense_attr2,
        "damage": _s(damage, ""),
        "damageType": damage_type,
        "damageResource": damage_resource,
        "scalingDamage": scaling_damage,
        "heal": _s(heal, ""),
        "healResource": heal_resource,
        "scalingHeal": scaling_heal,
        "tempStack": temp_stack,
        "skipRollDialog": skip_roll_dialog,
        "extraDamage": extra or [],
        "movement": mv,
        "preActivations": pre_activations or [],
        "drain": dr,
        "removesEffects": removes_effects or [],
        "chainActions": chain_actions or [],
        "showInSheet": False,
        "appliesEffects": applies_effects or [],
        "lineWidth": _s(line_width, "1.5"),
        "coneAngle": _s(cone_angle, "45"),
        "isWeapon": is_weapon,
        "isMelee": is_melee,
        "range": _s(rng, ""),
        "area": _s(area, ""),
        "macroUuid": "", "macroName": "", "macroEnabled": True,
        "aaConfig": None, "aaName": "", "aaEnabled": True,
        "animFile": "", "animPlacement": "target", "animScale": "1",
        "animEnabled": True, "animAttach": False,
        "costMp": _s(cost_mp),
        "costHp": _s(cost_hp),
        "costHeroic": _s(cost_heroic),
        "persistArea": persist_area,
        "persistRounds": _s(persist_rounds, "1"),
        "persistAffectsSelf": persist_affects_self,
        "persistRerollAttack": persist_reroll_attack,
        "persistTrigger": persist_trigger,
        "variableCost": vc,
        "summons": [dict(x) for x in (summons or [])],
        "summonCount": _s(summon_count, "1"),
        "persistSustain": persist_sustain,
        "applyAllEffects": bool(apply_all),
        "transforms": [dict(x) for x in (transforms or [])],
        "transformRounds": _s(transform_rounds, "0"),
        "transformKeepHp": bool(transform_keep_hp),
        "transformDurationMode": transform_duration_mode,
        "persistDurationMode": persist_duration_mode,
        **({"actionCost": action_cost} if action_cost else {}),
        **({"isDefense": True, "isReaction": False, "defenseRollAttr": defense_roll_attr,
            "defenseRollTriggers": bool(defense_roll_triggers), "actionCost": "reaction"} if is_defense else {}),
        **({"isDefense": False, "isReaction": True, "defenseRollAttr": "",
            "defenseRollTriggers": False, "actionCost": "reaction"} if is_reaction and not is_defense else {}),
        **({"defenseVs": defense_vs} if (is_defense or is_reaction) else {}),
        **({"isAntiMagic": True} if is_anti_magic else {}),
        **({"isBarrier": True, "barrierAll": barrier == "all", "barrierAllies": barrier == "allies",
            "barrierEnemies": barrier == "enemies"} if is_barrier else {}),
        **({"itemSummons": list(item_summons), "itemSummonCount": _s(item_summon_count, "1")} if item_summons else {}),
        **({"rollTrigger": dict(roll_trigger)} if roll_trigger else {}),
    }


def gatilho_rolagem(word="", attr="conjuracao", op="lte", value="12", magic_only=True, any_item=True):
    """GATILHO POR ROLAGEM (sistema de 07/12): a ação dispara sozinha quando
    uma rolagem sai de um lado do número — "quando a Conjuração de uma magia
    com a palavra X sair 12 ou menos". attr: que rolagem ("" = qualquer);
    op: lte, lt, gte, gt, eq; word: só a magia com essa palavra ("" =
    qualquer); magic_only: só rolagem de magia; any_item: vale a rolagem de
    OUTRO item da ficha (a da magia, para o gatilho que mora na complicação)."""
    return {"enabled": True, "attr": attr, "op": op, "value": _s(value, "12"), "word": word,
            "magicOnly": bool(magic_only), "anyItem": bool(any_item)}


def item_summon(nome, uuid="", where="ground", duration_mode="scene", rounds=0, count=1, global_count=True,
                enabled=True):
    """Um equipamento que a ação conjura (sistema de 07/12): onde nasce
    ("self" — na sua ficha; "target" — na de quem a ação atingiu; "ground" —
    um token no chão, onde você escolher) e quanto dura (some sozinho no fim).
    Sem uuid é um MARCADOR: o nome diz o que cabe ali, e o equipamento
    arrastado para a ação na ficha do item ocupa o lugar dele (invocacao.mjs)."""
    return {
        "itemUuid": uuid, "itemName": nome, "count": _s(count, "1"), "useGlobalCount": bool(global_count),
        "where": where, "durationMode": duration_mode, "rounds": _s(rounds, "0"), "enabled": bool(enabled),
    }


VARIABLE_COST_PADRAO = {
    "enabled": False, "resource": "mp", "min": "1", "max": "", "label": "",
    "damageBonus": "", "healBonus": "", "areaBonus": "", "rangeBonus": "", "rollBonus": "",
}


def variable_cost_field(cfg=None):
    """Campo variableCost (sistema build 30): o custo escolhido na ativação.

    Sem cfg, desligado. Com cfg, ligado; números viram texto (o schema guarda
    fórmulas).
    """
    vc = dict(VARIABLE_COST_PADRAO)
    if cfg:
        vc.update(cfg)
        vc["enabled"] = cfg.get("enabled", True)
        for k in ("min", "max", "damageBonus", "healBonus", "areaBonus", "rangeBonus", "rollBonus"):
            vc[k] = _s(vc[k], "")
    return vc


def summon(actor_name="", actor_uuid="", count=1, disposition="same", rounds=0,
           give_control=True, hidden=False, enabled=True, use_global_count=True,
           own_sheet=True, sustain="none", duration_mode="rounds"):
    """Uma criatura que a ação invoca (sistema build 30).

    Sem actor_uuid é um MARCADOR: diz qual criatura cabe ali; a ficha
    arrastada para a ação ocupa o primeiro marcador (gancho do módulo) e leva
    a quantidade, a atitude e a duração dele. Até lá, não invoca nada.
    """
    return {
        "actorUuid": actor_uuid, "actorName": actor_name, "count": _s(count, "1"),
        # Build 31: segue o número geral da ação (summonCount), ganha ficha
        # própria ao aparecer e pode pedir uma ação por rodada para ficar.
        "useGlobalCount": use_global_count, "ownSheet": own_sheet, "sustain": sustain,
        "disposition": disposition, "rounds": _s(rounds, "0"),
        # Build 35: como a duração conta (rounds com 0 = até ser dispensada;
        # scene, hour, day... permanent); a quantidade é `rounds`.
        "durationMode": duration_mode,
        "giveControl": give_control, "hidden": hidden, "enabled": enabled,
    }


AUTO_ATIVACAO_DESLIGADA = {"enabled": False, "kind": "resource", "target": "hp", "op": "lte",
                           "value": "0", "percent": False, "off": True}


def auto_ativar(kind="resource", target="hp", op="lte", value=0, percent=False, off=True):
    """O item se LIGA SOZINHO quando a circunstância acontece (e desliga quando
    ela passa, com off=True) — sistema de 29/11."""
    return {"enabled": True, "kind": kind, "target": target, "op": op,
            "value": _s(value), "percent": bool(percent), "off": bool(off)}


def _activatable(mode, effects, costs, auto=None):
    """Campos comuns dos itens ativáveis (inclui os novos da v22).

    mode=None = automático: o enhance.py decide passive/active pelos efeitos
    e custos. Um modo escrito nos dados é respeitado como está.
    """
    return {
        "enchantments": [],
        "costsCumulative": False,
        "noEnchant": False,
        "fxFile": "", "fxScale": "1",
        "fxAaConfig": None, "fxAaName": "", "fxAaPersist": True,
        "animOnActivate": True,
        "mode": mode,
        "active": False,
        "effects": effects or [],
        "costs": costs or [],
        # Sistema build 31: ação que LIGAR o item consome, e a sustentação do
        # item ligado (uma ação por turno para continuar ligado).
        "actionCost": "none",
        "sustain": {"enabled": False, "action": "simple"},
        "autoActivate": dict(auto) if auto else dict(AUTO_ATIVACAO_DESLIGADA),
    }


# ---------------------------------------------------------------------------
#  Itens
# ---------------------------------------------------------------------------

def _xp_habilidade(cost_b, cost_a, cost_e):
    """Custos de XP no formato do sistema (string).

    Vazio = tabela padrão (20/40/80); "0" = de graça. No livro, "-" marca um
    nível que não existe: ele vira "0" para nunca cobrar XP por um nível sem
    conteúdo (ex.: Melhorar Atributo 40/-, habilidades só Épicas -/-/60).
    Épico não citado no livro fica vazio (padrão do sistema).
    """
    b = str(cost_b) if cost_b else "0"
    a = str(cost_a) if cost_a else "0"
    e = str(cost_e) if cost_e else ""
    return b, a, e


def habilidade(name, lists, desc_b, desc_a, cost_b, cost_a, cost_e=0,
               desc_e="", prereq="", activation="", target="", area="",
               rng="", duration="", mode=None, effects=None, costs=None,
               actions=None, img="icons/svg/book.svg", sort=0,
               costs_cumulative=False, auto_activate=None):
    xb, xa, xe = _xp_habilidade(cost_b, cost_a, cost_e)
    so_epica = not cost_b and not cost_a and bool(cost_e)
    system = {
        # Habilidades só Épicas (- / - / 60) já entram no nível Épico.
        "level": "E" if so_epica else "B",
        "costBasic": xb,
        "costAdvanced": xa,
        "costSpecial": xe,
        "prereq": prereq,
        "lists": lists,
        "activation": activation,
        "target": target, "area": area, "range": rng, "duration": duration,
        "descBasic": p(desc_b),
        "descAdvanced": p(desc_a),
        "descSpecial": p(desc_e) if desc_e else "",
        "actions": actions or [],
        **_activatable(mode, effects, costs, auto_activate),
    }
    system["costsCumulative"] = costs_cumulative
    return base_doc(name, "habilidade", img, system, sort)


def complicacao(name, lists, desc_b, desc_a, xp=0, desc_e="",
                prereq="", activation="", target="", area="", rng="",
                duration="", mode=None, effects=None, costs=None,
                actions=None, img="icons/svg/downgrade.svg", sort=0):
    # XP concedido (sistema build 36): UM valor só, e é XP DE CRIAÇÃO de
    # personagem — engrossa o bolso dos 60 da criação, não o XP de progresso.
    # Sempre escrito: vazio faria o sistema usar o padrão dele (20), e há
    # complicações de 10. O nível fica "B" (o campo é do maquinário comum com
    # as habilidades; complicação não tem nível).
    system = {
        "level": "B",
        "xp": _s(xp),
        "prereq": prereq,
        "lists": lists,
        "activation": activation,
        "target": target, "area": area, "range": rng, "duration": duration,
        "descBasic": p(desc_b),
        "descAdvanced": p(desc_a),
        "descSpecial": p(desc_e) if desc_e else "",
        "actions": actions or [],
        **_activatable(mode, effects, costs),
    }
    return base_doc(name, "complicacao", img, system, sort)


def magia(name, word, tier, casting, target, area, rng, duration, desc,
          pecs, word2="", word3="", actions=None, effects=None, costs=None,
          mode="active", img="icons/svg/daze.svg", sort=0):
    system = {
        "wordId": word,
        "wordId2": word2,
        "wordId3": word3,
        "tier": tier,
        "casting": casting,
        "target": target, "area": area, "range": rng, "duration": duration,
        "description": p(desc),
        "peculiarities": p(pecs),
        "metamagics": [],
        "actions": actions or [],
        **_activatable(mode, effects, costs),
    }
    return base_doc(name, "magia", img, system, sort)


# MOEDAS (sistema build 37): 1 platina = 10 ouro = 100 prata = 1000 cobre. O
# livro escreve Vp (platina), Vo (ouro), Va (prata), Vc (cobre) e Vn (níquel,
# 5 de cobre) — o sistema não tem níquel, então o Vn vira cobre.
MOEDAS = ("platina", "ouro", "prata", "cobre")
_MOEDA_DO_LIVRO = {"vp": "platina", "vo": "ouro", "va": "prata", "vc": "cobre"}


def custo_em_moedas(texto):
    """O preço do livro nas quatro peças do sistema.

    "25 Vo" → 25 de ouro; "1.000 Vo" → 1000 de ouro; "3 Vn" → 15 de cobre;
    "1 Vn por Km" → 5 de cobre (o preço de uma unidade); "—", "" ou um número
    sem moeda → tudo zero (custo zero é um preço: não cobra nada)."""
    c = {k: 0 for k in MOEDAS}
    m = re.match(r"^\s*(\d[\d.]*)\s*(V[pocan])\b", str(texto or ""), re.I)
    if not m:
        return c
    n = int(m.group(1).replace(".", ""))
    k = m.group(2).lower()
    if k == "vn":
        c["cobre"] = 5 * n
    else:
        c[_MOEDA_DO_LIVRO[k]] = n
    return c


def equipamento(name, category, price, weight, description, notes="",
                tags=None, qty=1, mode=None, effects=None, costs=None,
                actions=None, img="icons/svg/item-bag.svg", sort=0):
    # O preço do livro vira o CUSTO em moedas, que é o que a ficha cobra ao
    # arrastar o item; o texto livre de antes (`price`) fica vazio — com
    # conteúdo, a ficha o mostraria como "preço antigo".
    system = {
        "category": category,
        "tags": tags or [],
        "tagsExtra": "",
        "qty": qty,
        "weight": weight,
        "price": "",
        "cost": custo_em_moedas(price),
        "notes": notes,
        "description": p(description),
        "actions": actions or [],
        **_activatable(mode, effects, costs),
    }
    return base_doc(name, "equipamento", img, system, sort)


def traco(name, source, description, is_weapon=False, mode=None,
          effects=None, costs=None, actions=None, img="icons/svg/aura.svg",
          sort=0, auto_activate=None):
    system = {
        "source": source,
        "description": p(description),
        "isWeapon": is_weapon,
        "actions": actions or [],
        **_activatable(mode, effects, costs, auto_activate),
    }
    return base_doc(name, "traco", img, system, sort)


def trait_snapshot(trait_doc):
    """Snapshot de um traço para o campo grantedTraits das definições."""
    return {
        "name": trait_doc["name"],
        "img": trait_doc["img"],
        "system": trait_doc["system"],
        "sourceUuid": f"Compendium.ligeia-livro-do-jogador.tracos.Item.{trait_doc['_id']}",
    }


def key_skill_snapshot(hab_doc, in_pack=True):
    """Snapshot de uma habilidade para o campo keySkills das vocações.

    in_pack=False para chaves montadas só para a vocação (Pacto [Único]...),
    que não existem como item do compêndio.
    """
    return {
        "name": hab_doc["name"],
        "img": hab_doc["img"],
        "system": hab_doc["system"],
        "sourceUuid": (f"Compendium.ligeia-livro-do-jogador.habilidades.Item.{hab_doc['_id']}"
                       if in_pack else ""),
    }


def definicao(name, itype, description, skill_list=None, granted=None,
              key_skills=None, img="icons/svg/mystery-man.svg", sort=0,
              size=None, progression_list=None, **extra):
    """Item de definição: raca, heranca, vocacao, organizacao ou carreira.

    - raca: size ("pequeno"/"medio"/...) + moveBonus (ajuste por cima do
      deslocamento da categoria; o livro dá o total, então moveBonus =
      bônus do livro - move da categoria) + creationXp (o XP DE RAÇA, por
      cima dos 60 da criação: um bolso que nunca custa o dobro).
    - vocacao: hpBonus/mpBonus (aceitam fórmula); skill_list é a lista de
      habilidades INICIAIS (com a chave) e progression_list a LISTA DE
      PROGRESSÃO (sistema build 36: dá acesso, mas custa o dobro quando paga
      com o XP de criação).
    - carreira: hpBonus/mpBonus também (sistema de 16/12) — somam-se aos da
      vocação e saem junto com a carreira.
    """
    if progression_list and itype != "vocacao":
        raise ValueError(f"{name}: só a vocação tem lista de progressão no sistema")
    system = {
        "description": p(description),
        "skillList": skill_list or [],
        "grantedTraits": [trait_snapshot(t) for t in (granted or [])],
    }
    if itype == "raca":
        system["size"] = size or "medio"
        system["moveBonus"] = _s(extra.pop("moveBonus", 0))
        system["creationXp"] = _s(extra.pop("creationXp", 0))
    if itype == "heranca":
        # Sistema build 37: o custo da herança, pago com XP de criação.
        system["cost"] = _s(extra.pop("cost", 0))
    if itype == "vocacao":
        system["progressionList"] = progression_list or []
        system["hpBonus"] = _s(extra.pop("hpBonus", 0))
        system["mpBonus"] = _s(extra.pop("mpBonus", 0))
        system["keySkills"] = [key_skill_snapshot(h, in_pack=not h.get("_generic"))
                               for h in (key_skills or [])]
    if itype == "carreira":
        system["hpBonus"] = _s(extra.pop("hpBonus", 0))
        system["mpBonus"] = _s(extra.pop("mpBonus", 0))
    system.update(extra)
    return base_doc(name, itype, img, system, sort)
