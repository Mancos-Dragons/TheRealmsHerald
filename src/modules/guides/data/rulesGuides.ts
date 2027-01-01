import type { SupportedLocale } from '@core/i18n/translations';

export type RuleSystemId = 'dnd5e' | 'pf2e' | 'universal';
export type RuleCategoryId = 'combat' | 'actions' | 'exploration' | 'conditions' | 'rest';

export interface RuleGuideEntry {
  readonly id: string;
  readonly systems: readonly RuleSystemId[];
  readonly category: RuleCategoryId;
  readonly title: Record<SupportedLocale, string>;
  readonly keywords: readonly string[];
  readonly summary: Record<SupportedLocale, string>;
  readonly steps: Record<SupportedLocale, readonly string[]>;
  readonly dmTips: Record<SupportedLocale, string>;
  readonly systemNotes?: Partial<Record<RuleSystemId, Record<SupportedLocale, string>>>;
}

export const RULES_GUIDES: readonly RuleGuideEntry[] = [
  {
    id: 'attack',
    systems: ['dnd5e', 'pf2e', 'universal'],
    category: 'combat',
    title: { es: 'Ataque (Cuerpo a cuerpo y Distancia)', en: 'Attack (Melee & Ranged)' },
    keywords: ['ataque', 'atacar', 'impactar', 'ca', 'critico', 'attack', 'hit', 'ac', 'map'],
    summary: {
      es: 'Resuelve si un golpe o proyectil supera la defensa del objetivo y calcula el daño.',
      en: 'Determines whether a strike or shot beats the target defense and deals damage.',
    },
    steps: {
      es: [
        '1. Elige objetivo dentro del alcance y verifica línea de visión y cobertura.',
        '2. Tira 1d20 + modificador de característica + bonificador de competencia.',
        '3. Compara el total contra la Clase de Armadura (CA) del objetivo: igual o mayor impacta.',
        '4. Si impacta, tira los dados de daño del arma/conjuro + modificador correspondiente.',
      ],
      en: [
        '1. Pick a target in range and verify line of sight and cover.',
        '2. Roll 1d20 + ability modifier + proficiency bonus.',
        '3. Compare against target Armor Class (AC): equal or higher hits.',
        '4. On a hit, roll weapon/spell damage dice + relevant modifier.',
      ],
    },
    dmTips: {
      es: 'En ataques a distancia con un enemigo hostil adyacente (5 pies), aplica desventaja en 5e salvo rasgo específico.',
      en: 'Ranged attacks made while an enemy is adjacent usually suffer disadvantage in 5e.',
    },
    systemNotes: {
      dnd5e: {
        es: '20 natural siempre impacta y duplica los dados de daño (crítico). 1 natural siempre falla.',
        en: 'Natural 20 always hits and doubles damage dice. Natural 1 always misses.',
      },
      pf2e: {
        es: 'Superar la CA por +10 (o 20 natural mejorando grado) es Golpe Crítico (daño x2). El 2.º ataque en el mismo turno sufre -5 (MAP) y el 3.º -10 (-4/-8 con armas Ágiles).',
        en: 'Beating AC by +10 scores a Critical Hit (double damage). Subsequent Strikes suffer -5 / -10 Multiple Attack Penalty (-4/-8 Agile).',
      },
    },
  },
  {
    id: 'opportunity-attack',
    systems: ['dnd5e', 'pf2e'],
    category: 'combat',
    title: { es: 'Ataque de Oportunidad / Golpe Reactivo', en: 'Opportunity Attack / Reactive Strike' },
    keywords: ['ataque de oportunidad', 'oportunidad', 'reaccion', 'retirarse', 'opportunity', 'aoo', 'reactive strike'],
    summary: {
      es: 'Ataque cuerpo a cuerpo inmediato usando tu Reacción cuando un enemigo baja la guardia al salir de tu alcance.',
      en: 'Immediate melee strike using your Reaction when a foe leaves your reach unguarded.',
    },
    steps: {
      es: [
        '1. Detonante habitual: una criatura hostil que puedes ver sale voluntariamente de tu alcance cuerpo a cuerpo.',
        '2. El atacante gasta su Reacción (1 por ronda) para realizar un único ataque cuerpo a cuerpo.',
        '3. El ataque se resuelve justo antes de que el objetivo abandone la casilla.',
        '4. El movimiento forzado (empujón, conjuro que desplaza sin usar movimiento/reacción propia) NO lo dispara.',
      ],
      en: [
        '1. Standard trigger: a visible hostile creature willingly leaves your melee reach.',
        '2. Spend your Reaction (1 per round) to make a single melee attack.',
        '3. Resolve the strike right before the target leaves the square.',
        '4. Forced movement (shove, teleport, knockback) does NOT trigger it.',
      ],
    },
    dmTips: {
      es: 'Usar la acción Retirarse (Disengage) evita provocar ataques de oportunidad durante todo el turno.',
      en: 'Taking the Disengage action prevents provoking opportunity attacks for the rest of the turn.',
    },
    systemNotes: {
      dnd5e: {
        es: 'Todas las criaturas disponen de Ataque de Oportunidad por defecto.',
        en: 'All creatures have Opportunity Attack by default.',
      },
      pf2e: {
        es: 'Solo las criaturas/clases con el rasgo Golpe Reactivo (como Guerreros) pueden hacerlo, pero también se dispara por acciones de Manipular o ataques a distancia en alcance.',
        en: 'Only creatures with Reactive Strike (such as Fighters) have it, and it also triggers on Manipulate and ranged actions.',
      },
    },
  },
  {
    id: 'ready-action',
    systems: ['dnd5e', 'pf2e'],
    category: 'actions',
    title: { es: 'Preparar una Acción (Ready)', en: 'Ready an Action' },
    keywords: ['preparar', 'preparar accion', 'detonante', 'reaccion', 'ready', 'delay', 'esperar'],
    summary: {
      es: 'Te permite esperar un evento concreto durante la ronda y actuar justo después usando tu Reacción.',
      en: 'Lets you wait for a concrete trigger during the round and act immediately using your Reaction.',
    },
    steps: {
      es: [
        '1. En tu turno, declara un detonante observable claro (ej. "cuando el goblin cruce la puerta").',
        '2. Declara qué acción o movimiento ejecutarás cuando ocurra.',
        '3. Al activarse el detonante, decide si gastas tu Reacción para ejecutarlo o la ignoras.',
        '4. Si preparas un conjuro en 5e, gastas el espacio inmediatamente y mantienes Concentración hasta lanzarlo (si no ocurre, el espacio se pierde).',
      ],
      en: [
        '1. On your turn, declare a clear observable trigger (e.g. "when the goblin steps through the door").',
        '2. Declare the action or movement you will execute.',
        '3. When triggered, choose whether to spend your Reaction to act.',
        '4. Readying a spell in 5e expends the slot immediately and requires Concentration until released.',
      ],
    },
    dmTips: {
      es: 'En 5e, Ataque Extra solo aplica en tu propio turno; un ataque preparado es siempre un único ataque.',
      en: 'In 5e, Extra Attack only applies on your own turn; a readied Attack is a single strike.',
    },
    systemNotes: {
      pf2e: {
        es: 'Preparar cuesta 2 acciones para dejar lista una actividad de 1 acción. Si solo quieres actuar después, usa Retrasar (Delay, acción gratuita) para bajar tu iniciativa.',
        en: 'Ready costs 2 actions to prepare a 1-action activity. To simply act later, use the Delay free action.',
      },
    },
  },
  {
    id: 'stealth',
    systems: ['dnd5e', 'pf2e', 'universal'],
    category: 'exploration',
    title: { es: 'Sigilo y Esconderse (Stealth)', en: 'Stealth & Hiding' },
    keywords: ['sigilo', 'esconderse', 'oculto', 'percepcion', 'pasiva', 'stealth', 'hide', 'sneak'],
    summary: {
      es: 'Reglas para pasar desapercibido, emboscar enemigos y resolver cuándo alguien te detecta.',
      en: 'Rules for staying unseen, ambushing foes, and resolving detection.',
    },
    steps: {
      es: [
        '1. Requisito previo: no puedes esconderte a plena vista; necesitas cobertura, oscuridad o estar ocultado.',
        '2. Realiza una prueba de Destreza (Sigilo). El resultado se compara contra la Percepción pasiva de los observadores (o activa si usan la acción Buscar).',
        '3. Mientras estés oculto, los enemigos no saben tu posición exacta y tu primer ataque tiene Ventaja (en 5e).',
        '4. Atacar, gritar o salir a espacio abierto sin cobertura revela tu ubicación inmediatamente.',
      ],
      en: [
        '1. Prerequisite: you cannot hide in plain sight; you need cover or heavy obscurement.',
        '2. Roll Dexterity (Stealth) vs observers Passive Perception (or an active Search check).',
        '3. While hidden, foes do not know your location and your first attack gains Advantage (5e).',
        '4. Attacking, shouting, or stepping into open sight reveals your position.',
      ],
    },
    dmTips: {
      es: 'En pruebas de grupo de sigilo, si al menos la mitad del grupo supera la CD, todo el grupo tiene éxito (evita que un solo PJ con armadura pesada arruine cada infiltración).',
      en: 'For group Stealth checks, if at least half the party succeeds, the whole group succeeds.',
    },
    systemNotes: {
      pf2e: {
        es: 'Distingue entre Oculto (saben tu casilla, prueba plana CD 11 para impactarte) y No Detectado (desconocen tu casilla). El DM tira Sigilo en secreto.',
        en: 'Distinguishes Hidden (square known, DC 11 flat check) from Undetected (square unknown). GM rolls Stealth secretly.',
      },
    },
  },
  {
    id: 'movement',
    systems: ['dnd5e', 'pf2e', 'universal'],
    category: 'exploration',
    title: { es: 'Movimiento, Terreno Difícil y Levantarse', en: 'Movement, Difficult Terrain & Standing' },
    keywords: ['movimiento', 'terreno dificil', 'levantarse', 'tumbado', 'saltar', 'trepar', 'movement', 'prone'],
    summary: {
      es: 'Cómo gastar velocidad en combate, dividir el desplazamiento y superar obstáculos.',
      en: 'How to spend speed in combat, split movement, and cross obstacles.',
    },
    steps: {
      es: [
        '1. Puedes dividir tu velocidad antes y después de tu acción (e incluso entre ataques en 5e).',
        '2. Terreno difícil (escombros, barro, nieve, espacio de un aliado): cada pie/casilla cuesta el doble de movimiento.',
        '3. Levantarse desde Derribado (Tumbado): cuesta la mitad de tu velocidad total en 5e (o 1 acción en PF2e).',
        '4. Trepar o nadar sin velocidad específica cuesta el doble de movimiento (como terreno difícil).',
      ],
      en: [
        '1. You may split movement before and after your action (and between attacks in 5e).',
        '2. Difficult terrain (rubble, mud, ally squares): every foot/square costs double movement.',
        '3. Standing up from Prone costs half your total speed in 5e (or 1 action in PF2e).',
        '4. Climbing or swimming without a dedicated speed costs double movement.',
      ],
    },
    dmTips: {
      es: 'Salto de longitud con carrerilla (10 pies) en 5e = tu puntuación de Fuerza en pies sin tirada. Sin carrerilla = la mitad.',
      en: 'Running long jump in 5e covers your Strength score in feet without a roll (half from standing).',
    },
  },
  {
    id: 'cover',
    systems: ['dnd5e', 'pf2e'],
    category: 'combat',
    title: { es: 'Cobertura (Media, Tres Cuartos y Total)', en: 'Cover (Half, Three-Quarters & Total)' },
    keywords: ['cobertura', 'parapeto', 'escudo', 'muro', 'cover', 'ca', 'destreza'],
    summary: {
      es: 'Bonificadores defensivos al resguardarse tras muros, columnas, muebles u otras criaturas.',
      en: 'Defensive bonuses granted by walls, pillars, furniture, or intervening creatures.',
    },
    steps: {
      es: [
        '1. Cobertura Media (muro bajo, otra criatura en medio): +2 a CA y salvaciones de Destreza.',
        '2. Cobertura Tres Cuartos (aspillera, reja gruesa): +5 a CA y salvaciones de Destreza.',
        '3. Cobertura Total (muro completo): no puede ser elegido directamente como objetivo de ataques ni conjuros.',
        '4. Si hay múltiples coberturas, se aplica únicamente la de mayor grado (no se acumulan).',
      ],
      en: [
        '1. Half Cover (low wall, intervening creature): +2 to AC and Dexterity saves.',
        '2. Three-Quarters Cover (arrow slit, portcullis): +5 to AC and Dexterity saves.',
        '3. Total Cover: cannot be directly targeted by attacks or spells.',
        '4. Multiple sources of cover do not stack; apply only the highest degree.',
      ],
    },
    dmTips: {
      es: 'Recuerda aplicar Cobertura Media (+2 CA) cuando un arquero dispara a través de un aliado enzarzado en cuerpo a cuerpo.',
      en: 'Remember Half Cover (+2 AC) when firing ranged attacks through an ally in melee.',
    },
    systemNotes: {
      pf2e: {
        es: 'Menor (+1 CA, criaturas), Estándar (+2 CA/Reflejos/Sigilo) y Mayor (+4 con acción Cubrirse).',
        en: 'Lesser (+1 AC), Standard (+2 AC/Reflex/Stealth), and Greater (+4 via Take Cover).',
      },
    },
  },
  {
    id: 'grapple-shove',
    systems: ['dnd5e', 'pf2e'],
    category: 'combat',
    title: { es: 'Agarrar y Empujar (Grapple & Shove)', en: 'Grapple & Shove' },
    keywords: ['agarrar', 'empujar', 'derribar', 'atletismo', 'grapple', 'shove', 'tumbado'],
    summary: {
      es: 'Maniobras cuerpo a cuerpo para inmovilizar, desplazar 5 pies o derribar a un enemigo.',
      en: 'Melee maneuvers to lock down, push 5 feet, or knock a foe prone.',
    },
    steps: {
      es: [
        '1. El objetivo debe ser como máximo una categoría de tamaño mayor que tú y estar a tu alcance.',
        '2. En 5e (2014): sustituye un ataque por Atletismo enfrentado a Atletismo o Acrobacias del rival. En 5e (2024): el rival hace TS Fuerza o Destreza contra CD 8 + Mod Fue + Comp.',
        '3. Agarrar (requiere una mano libre): deja la velocidad del rival en 0; puedes arrastrarlo a mitad de velocidad.',
        '4. Empujar: lo desplazas 5 pies o lo dejas Derribado (ventaja cuerpo a cuerpo contra él, desventaja a distancia).',
      ],
      en: [
        '1. Target must be no more than one size larger than you and within reach.',
        '2. 5e (2014): contested Athletics vs Athletics/Acrobatics. 5e (2024): target makes Str/Dex save vs DC 8 + Str + Prof.',
        '3. Grapple (needs one free hand): target speed becomes 0; you can drag at half speed.',
        '4. Shove: push 5 ft away or knock Prone (melee attacks gain Advantage, ranged suffer Disadvantage).',
      ],
    },
    dmTips: {
      es: 'El combo Agarrar + Derribar bloquea al enemigo en el suelo porque su velocidad es 0 y no puede gastar movimiento para levantarse hasta librarse del agarre.',
      en: 'Grapple + Shove Prone locks a target down because 0 speed prevents standing up until they escape.',
    },
  },
  {
    id: 'concentration',
    systems: ['dnd5e'],
    category: 'actions',
    title: { es: 'Concentración en Conjuros', en: 'Spell Concentration' },
    keywords: ['concentracion', 'conjuro', 'magia', 'constitucion', 'concentration', 'spell'],
    summary: {
      es: 'Cómo mantener activos conjuros continuos cuando el lanzador recibe daño o lanza otro hechizo.',
      en: 'Maintaining ongoing spells when taking damage or casting another spell.',
    },
    steps: {
      es: [
        '1. Solo puedes mantener Concentración en UN conjuro a la vez; empezar otro finaliza el primero al instante.',
        '2. Al recibir daño, realiza una Salvación de Constitución con CD = 10 o la mitad del daño recibido (lo que sea mayor).',
        '3. Si recibes daño de múltiples fuentes (ej. 3 dardos de Proyectil Mágico), haces una tirada separada por cada impacto.',
        '4. Quedar Incapacitado o morir rompe la concentración automáticamente.',
      ],
      en: [
        '1. You can only concentrate on ONE spell at a time; starting another ends the previous one immediately.',
        '2. When damaged, roll a Constitution saving throw: DC 10 or half the damage taken, whichever is higher.',
        '3. Multiple separate damage instances (e.g. Magic Missile darts) each trigger a separate check.',
        '4. Being Incapacitated or killed ends concentration automatically.',
      ],
    },
    dmTips: {
      es: 'Recibir daño por un ataque a 0 PG o distraerse en un barco sacudido por tormenta (CD 10 a criterio del DM) también puede exigir tirada.',
      en: 'Severe environmental disruptions (storm-tossed ship deck) can warrant a DC 10 check at GM discretion.',
    },
  },
  {
    id: 'combat-actions',
    systems: ['dnd5e', 'universal'],
    category: 'actions',
    title: { es: 'Acciones Estándar: Correr, Retirarse, Esquivar y Ayudar', en: 'Standard Actions: Dash, Disengage, Dodge & Help' },
    keywords: ['correr', 'retirarse', 'esquivar', 'ayudar', 'dash', 'disengage', 'dodge', 'help', 'acciones'],
    summary: {
      es: 'Referencia ultrarrápida de las cuatro acciones tácticas más usadas fuera de atacar o lanzar conjuros.',
      en: 'Quick reference for the four core tactical actions beyond attacking or casting.',
    },
    steps: {
      es: [
        '1. Correr (Dash): ganas movimiento adicional igual a tu velocidad actual en este turno.',
        '2. Retirarse (Disengage): tu movimiento no provoca Ataques de Oportunidad durante el resto del turno.',
        '3. Esquivar (Dodge): hasta tu próximo turno, ataques contra ti tienen Desventaja y tus TS de Destreza tienen Ventaja.',
        '4. Ayudar (Help): otorgas Ventaja a un aliado en su próxima prueba de característica o en el siguiente ataque contra un enemigo a 5 pies de ti.',
      ],
      en: [
        '1. Dash: gain extra movement equal to your current speed for this turn.',
        '2. Disengage: your movement does not provoke Opportunity Attacks for the rest of the turn.',
        '3. Dodge: until your next turn, attacks against you have Disadvantage and your Dex saves have Advantage.',
        '4. Help: grant an ally Advantage on their next ability check or next attack against a foe within 5 ft of you.',
      ],
    },
    dmTips: {
      es: 'En Ayudar para una prueba de habilidad, el ayudante debe ser razonablemente capaz de realizar la tarea (ej. no ayudar a forzar una cerradura sin herramientas o competencia si la tarea es especializada).',
      en: 'For skill Help, the helper must plausibly be able to attempt the task.',
    },
  },
  {
    id: 'death-saves',
    systems: ['dnd5e', 'pf2e'],
    category: 'conditions',
    title: { es: '0 PG, Moribundo y Salvaciones de Muerte', en: '0 HP, Dying & Death Saves' },
    keywords: ['muerte', 'moribundo', 'inconsciente', 'salvacion', 'estabilizar', 'death save', 'dying'],
    summary: {
      es: 'Qué sucede exactamente cuando un personaje cae a 0 puntos de golpe en combate.',
      en: 'Exact procedure when a character drops to 0 hit points during combat.',
    },
    steps: {
      es: [
        '1. Al llegar a 0 PG caes Inconsciente (sueltas lo que sostienes y caes Derribado). Si el daño sobrante iguala o supera tus PG máximos, mueres al instante.',
        '2. Al inicio de tu turno tiras 1d20 sin modificadores: 10+ es Éxito, 9- es Fallo. 3 Éxitos = Estable; 3 Fallos = Muerte.',
        '3. 20 natural: recuperas 1 PG y despiertas. 1 natural: cuenta como 2 fallos.',
        '4. Recibir daño a 0 PG suma 1 fallo (2 fallos si es crítico; ataques cuerpo a cuerpo a 5 pies contra inconsciente son críticos automáticos).',
      ],
      en: [
        '1. At 0 HP you fall Unconscious and Prone. Massive overflow damage >= max HP kills instantly.',
        '2. Start of turn: roll flat 1d20. 10+ Success, 9- Failure. 3 Successes = Stable; 3 Failures = Death.',
        '3. Natural 20: regain 1 HP immediately. Natural 1: counts as 2 failures.',
        '4. Taking damage at 0 HP adds 1 failure (2 if critical; hits within 5 ft are automatic crits).',
      ],
    },
    dmTips: {
      es: 'Cualquier curación (incluso 1 PG) reinicia a cero el contador de éxitos y fallos y devuelve la consciencia.',
      en: 'Any healing resets both successes and failures and restores consciousness.',
    },
    systemNotes: {
      pf2e: {
        es: 'Usa condición Moribundo 1–4 (mueres en 4) + Herido 1+ al recuperarte, que se suma la próxima vez que caigas.',
        en: 'Uses Dying 1–4 (death at 4) plus Wounded 1+ upon recovery, adding to future Dying values.',
      },
    },
  },
  {
    id: 'vision-darkness',
    systems: ['dnd5e', 'pf2e', 'universal'],
    category: 'exploration',
    title: { es: 'Oscuridad, Luz Tenue y Visión en la Oscuridad', en: 'Darkness, Dim Light & Darkvision' },
    keywords: ['oscuridad', 'vision', 'darkvision', 'penumbra', 'luz tenue', 'cegado', 'antorcha'],
    summary: {
      es: 'La regla más olvidada en mazmorras: cómo afecta la iluminación a Percepción y ataques.',
      en: 'The most commonly forgotten dungeon rule: how lighting impacts Perception and attacks.',
    },
    steps: {
      es: [
        '1. Luz brillante: visión normal sin penalizaciones.',
        '2. Luz tenue (penumbra): ligeramente oscurecido → Desventaja en pruebas de Percepción basadas en la vista (-5 a Percepción pasiva).',
        '3. Oscuridad total: fuertemente oscurecido → se considera Cegado (ataques con Desventaja, ataques contra ti con Ventaja).',
        '4. Visión en la Oscuridad (Darkvision): convierte oscuridad total en LUZ TENUE (en escala de grises), por lo que sigue aplicando -5 a Percepción pasiva visual.',
      ],
      en: [
        '1. Bright light: normal vision with no penalties.',
        '2. Dim light: lightly obscured → Disadvantage on sight-based Perception (-5 Passive Perception).',
        '3. Darkness: heavily obscured → treated as Blinded (attacks at Disadvantage, attacks against you at Advantage).',
        '4. Darkvision treats total darkness as DIM LIGHT (grayscale), so sight Perception still suffers Disadvantage / -5 passive.',
      ],
    },
    dmTips: {
      es: 'Por esta regla las antorchas siguen siendo vitales incluso para grupos con Darkvision si quieren detectar trampas y emboscadas.',
      en: 'This is why torches still matter even for all-Darkvision parties trying to spot traps.',
    },
  },
  {
    id: 'conditions-quick',
    systems: ['dnd5e', 'universal'],
    category: 'conditions',
    title: { es: 'Estados Frecuentes en Combate', en: 'Common Combat Conditions' },
    keywords: ['estados', 'condiciones', 'aturdido', 'paralizado', 'derribado', 'asustado', 'envenenado', 'conditions'],
    summary: {
      es: 'Tabla condensada de los seis estados que más se consultan en medio de un encuentro.',
      en: 'Condensed reference for the six conditions most checked mid-encounter.',
    },
    steps: {
      es: [
        '1. Derribado (Prone): solo gatea; ataques cuerpo a cuerpo a 5 pies contra él tienen Ventaja, a distancia Desventaja; sus ataques tienen Desventaja.',
        '2. Apresado (Restrained): velocidad 0; ataques contra él con Ventaja, sus ataques y TS Destreza con Desventaja.',
        '3. Envenenado (Poisoned): Desventaja en tiradas de ataque y pruebas de característica.',
        '4. Asustado (Frightened): Desventaja en ataques y pruebas mientras vea la fuente del miedo; no puede acercarse voluntariamente.',
        '5. Aturdido (Stunned): Incapacitado, falla TS Fue/Des automáticamente, ataques contra él con Ventaja.',
        '6. Paralizado (Paralyzed): igual que Aturdido, pero además todo impacto cuerpo a cuerpo a 5 pies es Crítico automático.',
      ],
      en: [
        '1. Prone: melee attacks within 5 ft gain Advantage, ranged suffer Disadvantage; own attacks at Disadvantage.',
        '2. Restrained: speed 0; attacks against have Advantage, own attacks and Dex saves at Disadvantage.',
        '3. Poisoned: Disadvantage on attack rolls and ability checks.',
        '4. Frightened: Disadvantage while source is in sight; cannot willingly move closer.',
        '5. Stunned: Incapacitated, auto-fails Str/Dex saves, attacks against have Advantage.',
        '6. Paralyzed: same as Stunned, plus hits within 5 ft are automatic Critical Hits.',
      ],
    },
    dmTips: {
      es: 'Incapacitado impide tomar Acciones y Reacciones (y rompe Concentración), pero NO reduce la velocidad a 0 por sí solo.',
      en: 'Incapacitated prevents Actions and Reactions (and breaks Concentration) but does not reduce speed on its own.',
    },
  },
  {
    id: 'rests',
    systems: ['dnd5e', 'universal'],
    category: 'rest',
    title: { es: 'Descanso Corto y Descanso Largo', en: 'Short Rest & Long Rest' },
    keywords: ['descanso', 'corto', 'largo', 'dados de golpe', 'curar', 'rest', 'short rest', 'long rest'],
    summary: {
      es: 'Recuperación de recursos, puntos de golpe y gestión del ritmo de aventura.',
      en: 'Resource recovery, Hit Dice healing, and adventuring day pacing.',
    },
    steps: {
      es: [
        '1. Descanso Corto (≥ 1 hora de actividad ligera): los PJs pueden gastar Dados de Golpe (+ mod Constitución) para curarse y recuperar rasgos de descanso corto.',
        '2. Descanso Largo (≥ 8 horas, máx. 1 cada 24 h): recupera todos los PG, espacios de conjuro y hasta la mitad de los Dados de Golpe máximos.',
        '3. Interrupción: si hay 1 hora o más de combate/marcha forzada/lanzamiento continuo durante el descanso largo, debe reiniciarse.',
        '4. Guardias nocturnas: un PJ puede montar hasta 2 horas de guardia dentro de un descanso largo de 8 horas.',
      ],
      en: [
        '1. Short Rest (>= 1 hour light activity): spend Hit Dice (+ Con mod) to heal and refresh short-rest features.',
        '2. Long Rest (>= 8 hours, max 1 per 24h): restores full HP, spell slots, and up to half max Hit Dice.',
        '3. Interruption: 1+ hour of strenuous activity/combat resets a long rest.',
        '4. Night watch: characters may stand up to 2 hours of watch during an 8-hour long rest.',
      ],
    },
    dmTips: {
      es: 'Un combate breve de 30 segundos (5 rondas) NO cancela automáticamente un descanso largo según las reglas estándar.',
      en: 'A 30-second ambush (5 rounds) does NOT automatically cancel a long rest under standard rules.',
    },
  },
  {
    id: 'pf2e-three-actions',
    systems: ['pf2e'],
    category: 'actions',
    title: { es: 'Economía de 3 Acciones y Grados de Éxito (PF2e)', en: '3-Action Economy & Degrees of Success (PF2e)' },
    keywords: ['pf2e', 'pathfinder', '3 acciones', 'grados de exito', 'critico', 'map', 'economia'],
    summary: {
      es: 'Núcleo táctico de Pathfinder 2e: cómo combinar 3 acciones flexibles y evaluar ±10 sobre la CD.',
      en: 'Core tactical loop of Pathfinder 2e: flexible 3-action turns and +/-10 degrees of success.',
    },
    steps: {
      es: [
        '1. Cada turno recibes 3 Acciones + 1 Reacción por ronda (moverse, atacar, alzar escudo o intimidar cuestan 1 acción; la mayoría de conjuros 2 acciones).',
        '2. Penalizador por Ataque Múltiple (MAP): 1.er ataque 0, 2.º -5, 3.º -10 (-4/-8 si el arma tiene rasgo Ágil).',
        '3. Grados de Éxito: ≥ CD+10 = Éxito Crítico; ≥ CD = Éxito; < CD = Fallo; ≤ CD-10 = Fallo Crítico.',
        '4. 20 natural sube el resultado un grado; 1 natural lo baja un grado.',
      ],
      en: [
        '1. Each turn grants 3 Actions + 1 Reaction per round (Stride, Strike, Raise Shield cost 1; most spells cost 2).',
        '2. Multiple Attack Penalty (MAP): 1st Strike 0, 2nd -5, 3rd -10 (-4/-8 Agile).',
        '3. Degrees of Success: >= DC+10 Crit Success; >= DC Success; < DC Failure; <= DC-10 Crit Failure.',
        '4. Natural 20 improves degree by one step; natural 1 worsens it by one step.',
      ],
    },
    dmTips: {
      es: 'Anima a los jugadores a usar su 3.ª acción para moverse, recordar conocimiento, intimidar o alzar escudo en vez de atacar a -10.',
      en: 'Encourage players to spend their 3rd action moving, Demoralizing, Recalling Knowledge, or Raising a Shield instead of attacking at -10.',
    },
  },
];
