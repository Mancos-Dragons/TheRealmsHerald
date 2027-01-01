import { z } from 'zod';
import { AIProviderError, ValidationError } from '@core/errors/DomainError';
import { parseSafeJson, validateSafeApiBaseUrl } from '@core/security/securityGuards';

const SESSION_KEY = 'trh_ephemeral_ai_session';
const DEFAULT_TIMEOUT_MS = 25_000;

export const SessionAIConfigSchema = z.object({
  baseUrl: z.string().min(1),
  apiKey: z.string().min(1),
  model: z.string().min(1).max(120),
});

export type SessionAIConfig = z.infer<typeof SessionAIConfigSchema>;

export interface AIProviderPort {
  isConfigured(): boolean;
  getConfigSummary(): { readonly configured: boolean; readonly baseUrl: string; readonly model: string };
  saveSessionConfig(config: SessionAIConfig): void;
  clearSessionConfig(): void;
  generateJson<T>(systemPrompt: string, userPrompt: string, schema: z.ZodType<T>): Promise<T>;
}

const OpenAICompatibleResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string(),
        }),
      }),
    )
    .min(1),
});

function extractJsonBlock(rawText: string): string {
  const trimmed = rawText.trim();
  const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fencedMatch ? (fencedMatch[1] ?? '').trim() : trimmed;
}

export class EphemeralAIService implements AIProviderPort {
  private memoryConfig: SessionAIConfig | null = null;

  public constructor() {
    this.hydrateFromSessionStorage();
  }

  public isConfigured(): boolean {
    return this.memoryConfig !== null;
  }

  public getConfigSummary(): { readonly configured: boolean; readonly baseUrl: string; readonly model: string } {
    if (!this.memoryConfig) {
      return { configured: false, baseUrl: '', model: '' };
    }
    return {
      configured: true,
      baseUrl: this.memoryConfig.baseUrl,
      model: this.memoryConfig.model,
    };
  }

  public saveSessionConfig(rawConfig: SessionAIConfig): void {
    const safeUrl = validateSafeApiBaseUrl(rawConfig.baseUrl);
    const parsed = SessionAIConfigSchema.safeParse({
      ...rawConfig,
      baseUrl: safeUrl,
      model: rawConfig.model.trim(),
      apiKey: rawConfig.apiKey.trim(),
    });
    if (!parsed.success) {
      throw new ValidationError('La configuración de IA requiere URL base HTTPS, modelo y clave API.');
    }
    this.memoryConfig = parsed.data;
    this.persistToSessionStorage(parsed.data);
  }

  public clearSessionConfig(): void {
    this.memoryConfig = null;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }

  public async generateJson<T>(
    systemPrompt: string,
    userPrompt: string,
    schema: z.ZodType<T>,
  ): Promise<T> {
    if (!this.memoryConfig) {
      throw new AIProviderError('IA no configurada en esta sesión.');
    }
    const rawContent = await this.requestCompletion(this.memoryConfig, systemPrompt, userPrompt);
    const jsonBlock = extractJsonBlock(rawContent);
    const parsedJson = parseSafeJson(jsonBlock);
    const validated = schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AIProviderError('La respuesta de la IA no cumplió el esquema esperado.');
    }
    return validated.data;
  }

  private async requestCompletion(
    config: SessionAIConfig,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new AIProviderError(`El proveedor de IA respondió con estado HTTP ${response.status}.`);
      }

      const payload: unknown = await response.json();
      const parsed = OpenAICompatibleResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new AIProviderError('Formato inesperado en la respuesta del proveedor de IA.');
      }
      return parsed.data.choices[0]?.message.content ?? '';
    } catch (error) {
      if (error instanceof AIProviderError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : 'Error de red';
      throw new AIProviderError('Error al comunicarse con el proveedor de IA.', message);
    } finally {
      clearTimeout(timer);
    }
  }

  private hydrateFromSessionStorage(): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) {
      return;
    }
    try {
      const parsed = SessionAIConfigSchema.safeParse(parseSafeJson(raw));
      if (parsed.success) {
        this.memoryConfig = parsed.data;
      }
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }

  private persistToSessionStorage(config: SessionAIConfig): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(config));
  }
}

export const aiService = new EphemeralAIService();
