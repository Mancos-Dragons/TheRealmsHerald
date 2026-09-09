import { AIService } from '../../services/AIService.js';
import { LanguageService } from '../../core/LanguageService.js';

const DEFAULTS = {
    town: { es: "Villa Oscura", en: "Darkville" },
    npcName: { es: "El Forastero", en: "The Stranger" },
    npcRole: { es: "Mendigo", en: "Beggar" }
};

export default class RumorsModel {
    constructor() {
        this.defaultTown = DEFAULTS.town;
        this.defaultNpcName = DEFAULTS.npcName;
        this.defaultNpcRole = DEFAULTS.npcRole;

        this.grammar = {
            es: {
                intros: [
                    "Se dice que",
                    "Corre el rumor de que",
                    "Un viajero juró que",
                    "Cuentan las malas lenguas que",
                    "Es un secreto a voces que"
                ],
                subjects: [
                    "{npcName}, el {npcRole} de {townName},",
                    "{npcName}, a quien todos conocen como el {npcRole} en {townName},",
                    "el propio {npcName}, el infame {npcRole} que reside en {townName},"
                ],
                actions: [
                    "esconde un oscuro secreto en su sótano.",
                    "hizo un pacto con entidades de otros planos.",
                    "fue visto enterrando algo misterioso cerca del cementerio.",
                    "posee un mapa que lleva a un tesoro olvidado.",
                    "está conspirando contra el alcalde del pueblo."
                ],
                hooks: [
                    "Gancho de Aventura: Si los jugadores investigan el área, encontrarán huellas misteriosas que llevan a una cueva oculta.",
                    "Gancho de Aventura: El PNJ negará todo rotundamente y se pondrá a la defensiva si se le presiona, pero su diario contiene pistas vitales.",
                    "Gancho de Aventura: Esto es solo un malentendido creado por un rival del PNJ para arruinar su reputación. El rival ofrecerá oro si los aventureros lo confirman.",
                    "Gancho de Aventura: Los rumores son ciertos. El PNJ está bajo los efectos de un encantamiento y necesita ser rescatado o detenido antes del próximo eclipse.",
                    "Gancho de Aventura: El PNJ fue contratado en secreto por el alcalde para investigar la corrupción local, y el rumor es una trampa."
                ]
            },
            en: {
                intros: [
                    "Word on the street is that",
                    "Rumor has it that",
                    "A traveler swore that",
                    "It is whispered in the shadows that",
                    "It is an open secret that"
                ],
                subjects: [
                    "{npcName}, the {npcRole} of {townName},",
                    "{npcName}, who is known as the {npcRole} in {townName},",
                    "{npcName} themselves, the infamous {npcRole} residing in {townName},"
                ],
                actions: [
                    "hides a dark secret in their basement.",
                    "made a pact with entities from other planes.",
                    "was seen burying something mysterious near the graveyard.",
                    "possesses a map leading to a forgotten treasure.",
                    "is conspiring against the town mayor."
                ],
                hooks: [
                    "Plot Hook: If the players investigate the area, they will find mysterious footprints leading to a hidden cave.",
                    "Plot Hook: The NPC will strongly deny everything and become defensive if pressed, but their diary contains vital clues.",
                    "Plot Hook: This is just a misunderstanding created by a rival of the NPC to ruin their reputation. The rival will offer gold if the adventurers confirm it.",
                    "Plot Hook: The rumors are true. The NPC is under an enchantment and needs to be rescued or stopped before the next eclipse.",
                    "Plot Hook: The NPC was secretly hired by the mayor to investigate local corruption, and the rumor is a trap."
                ]
            }
        };
    }

    async generateRumor(townName, npcName, npcRole) {
        const lang = LanguageService.currentLang || 'es';

        const town = townName || this.defaultTown[lang];
        const name = npcName || this.defaultNpcName[lang];
        const role = npcRole || this.defaultNpcRole[lang];

        if (AIService.isConfigured()) {
            const systemPrompt = `Eres un experto Dungeon Master para juegos de rol de mesa. Genera un rumor o chisme intrigante sobre un PNJ en una ciudad de fantasía, y también proporciona un breve "Gancho de Aventura" (DM Notes) basado en ese rumor.
            El idioma de la respuesta DEBE ser: ${lang === 'es' ? 'Español' : 'Inglés'}.
            Formatea tu respuesta exactamente en JSON con este esquema: {"rumor": "texto del rumor", "hook": "texto del gancho"}`;

            const userPrompt = `Ciudad/Pueblo: ${town}\nPNJ: ${name}\nRol del PNJ: ${role}`;

            const aiResponse = await AIService.generate(systemPrompt, userPrompt);
            if (aiResponse) {
                try {
                    // Extract JSON if wrapped in markdown
                    let jsonText = aiResponse;
                    if (jsonText.startsWith('```json')) {
                        jsonText = jsonText.replace(/^```json/m, '').replace(/```$/m, '').trim();
                    }
                    const parsed = JSON.parse(jsonText);
                    if (parsed.rumor && parsed.hook) {
                        return parsed;
                    }
                } catch (e) {
                    console.error("RumorsModel: Failed to parse AI response", e);
                }
            }
        }

        // Fallback procedural generation
        const langGrammar = this.grammar[lang] || this.grammar['es'];

        const introIndex = Math.floor(Math.random() * langGrammar.intros.length);
        const subjectIndex = Math.floor(Math.random() * langGrammar.subjects.length);
        const actionIndex = Math.floor(Math.random() * langGrammar.actions.length);
        const hookIndex = Math.floor(Math.random() * langGrammar.hooks.length);

        let rumorText = `${langGrammar.intros[introIndex]} ${langGrammar.subjects[subjectIndex]} ${langGrammar.actions[actionIndex]}`;
        rumorText = rumorText.replace(/{townName}/g, town);
        rumorText = rumorText.replace(/{npcName}/g, name);
        rumorText = rumorText.replace(/{npcRole}/g, role);

        const hookText = langGrammar.hooks[hookIndex];

        return {
            rumor: rumorText,
            hook: hookText
        };
    }
}