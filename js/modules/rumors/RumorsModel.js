import { AIService } from '../../services/AIService.js';
import { LanguageService } from '../../core/LanguageService.js';

const DEFAULTS = {
    town: { es: "Pueblo Viejo", en: "Old Town" },
    npcName: { es: "Desconocido", en: "Unknown" },
    npcRole: { es: "Viajero", en: "Traveler" }
};

export default class RumorsModel {
    constructor() {
        this.defaultTown = DEFAULTS.town;
        this.defaultNpcName = DEFAULTS.npcName;
        this.defaultNpcRole = DEFAULTS.npcRole;

        this.grammar = {
            rumor: {
                es: {
                    intros: [
                        "Se dice que",
                        "Algunos murmuran que",
                        "Dicen las malas lenguas que",
                        "Se rumorea en la taberna que",
                        "Hay rumores de que"
                    ],
                    subjects: [
                        "{npcName}, el {npcRole} de {townName},",
                        "el misterioso {npcName} (el {npcRole} en {townName})",
                        "el conocido {npcRole} local, {npcName} de {townName},"
                    ],
                    actions: [
                        "fue visto haciendo tratos oscuros",
                        "sabe dónde está el tesoro perdido",
                        "está invocando fuerzas que no comprende",
                        "no es quien dice ser",
                        "está fabricando venenos prohibidos"
                    ],
                    endings: [
                        "a medianoche.",
                        "en el bosque viejo.",
                        "en el cementerio.",
                        "a espaldas de la guardia.",
                        "y nadie se atreve a preguntar por qué."
                    ]
                },
                en: {
                    intros: [
                        "They say",
                        "Some whisper that",
                        "Rumor has it that",
                        "Word around the tavern is that",
                        "There are rumors that"
                    ],
                    subjects: [
                        "{npcName}, the {npcRole} of {townName},",
                        "the mysterious {npcName} (the {npcRole} in {townName})",
                        "the known local {npcRole}, {npcName} from {townName},"
                    ],
                    actions: [
                        "was seen making dark deals",
                        "knows where the lost treasure is",
                        "is summoning forces they don't understand",
                        "is not who they claim to be",
                        "is crafting forbidden poisons"
                    ],
                    endings: [
                        "at midnight.",
                        "in the old forest.",
                        "in the graveyard.",
                        "behind the guards' backs.",
                        "and no one dares to ask why."
                    ]
                }
            },
            hook: {
                es: {
                    intros: [
                        "Gancho de Aventura: Si los jugadores investigan,",
                        "Gancho de Aventura: El PNJ negará todo, pero",
                        "Gancho de Aventura: Esto es una trampa y"
                    ],
                    actions: [
                        "encontrarán huellas que llevan a una cueva.",
                        "su diario contiene pistas vitales.",
                        "serán atacados por mercenarios."
                    ]
                },
                en: {
                    intros: [
                        "Plot Hook: If the players investigate,",
                        "Plot Hook: The NPC will deny everything, but",
                        "Plot Hook: This is a trap and"
                    ],
                    actions: [
                        "they will find footprints leading to a cave.",
                        "their diary contains vital clues.",
                        "they will be attacked by mercenaries."
                    ]
                }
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
        const rumorGrammar = this.grammar.rumor[lang] || this.grammar.rumor['es'];
        const hookGrammar = this.grammar.hook[lang] || this.grammar.hook['es'];

        const getRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

        let rumorSubject = getRandom(rumorGrammar.subjects)
            .replace(/{townName}/g, town)
            .replace(/{npcName}/g, name)
            .replace(/{npcRole}/g, role);

        let rumorText = `${getRandom(rumorGrammar.intros)} ${rumorSubject} ${getRandom(rumorGrammar.actions)} ${getRandom(rumorGrammar.endings)}`;

        let hookText = `${getRandom(hookGrammar.intros)} ${getRandom(hookGrammar.actions)}`;

        return {
            rumor: rumorText,
            hook: hookText
        };
    }
}
