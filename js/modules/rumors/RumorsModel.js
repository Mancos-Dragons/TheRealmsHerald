import { AIService } from '../../services/AIService.js';
import { LanguageService } from '../../core/LanguageService.js';

export default class RumorsModel {
    constructor() {
        this.DEFAULTS = {
            town: { es: "Pueblo Viejo", en: "Old Town" },
            npcName: { es: "Desconocido", en: "Unknown" },
            npcRole: { es: "Viajero", en: "Traveler" }
        };

        this.defaultTown = this.DEFAULTS.town;
        this.defaultNpcName = this.DEFAULTS.npcName;
        this.defaultNpcRole = this.DEFAULTS.npcRole;

        this.grammar = {
            es: {
                intros: [
                    "Se dice en las calles que",
                    "Algunos murmuran que",
                    "Dicen las malas lenguas que",
                    "En la taberna se susurra que",
                    "Hay rumores de que"
                ],
                subjects: [
                    "{npcName}, el {npcRole} de {townName},",
                    "nuestro {npcRole}, {npcName}, recién llegado a {townName},",
                    "{npcName}, conocido en {townName} como un simple {npcRole},"
                ],
                actions: [
                    "fue visto haciendo tratos oscuros",
                    "sabe dónde está el tesoro perdido",
                    "está invocando fuerzas que no comprende",
                    "no es quien dice ser",
                    "hizo un pacto con un demonio de encrucijada"
                ],
                complements: [
                    "cerca del bosque viejo a medianoche.",
                    "pero tiene demasiado miedo para hablar.",
                    "y que en realidad es un espía del reino vecino.",
                    "para un asesino a sueldo.",
                    "en el cementerio olvidado."
                ]
            },
            en: {
                intros: [
                    "It is said in the streets that",
                    "Some whisper that",
                    "Rumor has it that",
                    "In the tavern it is whispered that",
                    "There are rumors that"
                ],
                subjects: [
                    "{npcName}, the {npcRole} from {townName},",
                    "our {npcRole}, {npcName}, newly arrived in {townName},",
                    "{npcName}, known in {townName} as a simple {npcRole},"
                ],
                actions: [
                    "was seen making dark deals",
                    "knows where the lost treasure is",
                    "is summoning forces they don't understand",
                    "is not who they claim to be",
                    "made a pact with a crossroad demon"
                ],
                complements: [
                    "near the old forest at midnight.",
                    "but is too afraid to speak.",
                    "and is actually a spy from the neighboring kingdom.",
                    "for a hired assassin.",
                    "in the forgotten graveyard."
                ]
            }
        };

        this.plotHooks = {
            es: [
                "Gancho de Aventura: Si los jugadores investigan el área, encontrarán huellas misteriosas que llevan a una cueva oculta.",
                "Gancho de Aventura: El PNJ negará todo rotundamente y se pondrá a la defensiva si se le presiona, pero su diario contiene pistas vitales.",
                "Gancho de Aventura: Esto es solo un malentendido creado por un rival del PNJ para arruinar su reputación. El rival ofrecerá oro si los aventureros lo confirman.",
                "Gancho de Aventura: Los rumores son ciertos. El PNJ está bajo los efectos de un encantamiento y necesita ser rescatado o detenido antes del próximo eclipse.",
                "Gancho de Aventura: El PNJ fue contratado en secreto por el alcalde para investigar la corrupción local, y el rumor es una trampa."
            ],
            en: [
                "Plot Hook: If the players investigate the area, they will find mysterious footprints leading to a hidden cave.",
                "Plot Hook: The NPC will strongly deny everything and become defensive if pressed, but their diary contains vital clues.",
                "Plot Hook: This is just a misunderstanding created by a rival of the NPC to ruin their reputation. The rival will offer gold if the adventurers confirm it.",
                "Plot Hook: The rumors are true. The NPC is under an enchantment and needs to be rescued or stopped before the next eclipse.",
                "Plot Hook: The NPC was secretly hired by the mayor to investigate local corruption, and the rumor is a trap."
            ]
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
                    if (jsonText.startsWith('\`\`\`json')) {
                        jsonText = jsonText.replace(/^\`\`\`json/m, '').replace(/\`\`\`$/m, '').trim();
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
        const g = this.grammar[lang] || this.grammar['es'];
        const hooks = this.plotHooks[lang] || this.plotHooks['es'];

        const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

        let intro = pick(g.intros);
        let subject = pick(g.subjects);
        let action = pick(g.actions);
        let complement = pick(g.complements);

        // Required variables are strictly in the subjects array.
        subject = subject.replace(/{townName}/g, town);
        subject = subject.replace(/{npcName}/g, name);
        subject = subject.replace(/{npcRole}/g, role);

        const rumorText = `${intro} ${subject} ${action} ${complement}`;
        const hookText = pick(hooks);

        return {
            rumor: rumorText,
            hook: hookText
        };
    }
}
