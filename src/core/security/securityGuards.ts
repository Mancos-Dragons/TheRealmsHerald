import DOMPurify from 'dompurify';
import { SecurityError, ValidationError } from '@core/errors/DomainError';

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const PROTOTYPE_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_IMAGE_DATA_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/webp;base64,',
  'data:image/gif;base64,',
];
const LOCAL_ASSET_PATTERN = /^(\.?\/)?assets\/[a-zA-Z0-9/_-]+\.(png|jpg|jpeg|webp|svg)$/;
const PROTOTYPE_KEY_REGEX = /"(?:__proto__|constructor|prototype)"\s*:/;

export function escapePlainText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatAndSanitizeRichText(rawText: string): string {
  const escaped = escapePlainText(rawText);
  const withEmphasis = escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');

  return DOMPurify.sanitize(withEmphasis, {
    ALLOWED_TAGS: ['strong', 'em', 'br', 'p'],
    ALLOWED_ATTR: [],
  });
}

export function parseSafeJson(rawJson: string, maxBytes: number = MAX_IMPORT_BYTES): unknown {
  const byteSize = new TextEncoder().encode(rawJson).byteLength;
  if (byteSize === 0) {
    throw new ValidationError('El archivo JSON está vacío.');
  }
  if (byteSize > maxBytes) {
    throw new SecurityError(
      `El archivo excede el límite permitido de ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }
  if (PROTOTYPE_KEY_REGEX.test(rawJson)) {
    throw new SecurityError('El archivo JSON contiene claves prohibidas de contaminación de prototipo.');
  }

  try {
    return JSON.parse(rawJson, (key, value: unknown) => {
      if (PROTOTYPE_POLLUTION_KEYS.has(key)) {
        return undefined;
      }
      return value;
    }) as unknown;
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Sintaxis inválida';
    throw new ValidationError('No se pudo analizar el archivo JSON.', detail);
  }
}

export function validateSafeImageUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  if (LOCAL_ASSET_PATTERN.test(trimmed)) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (ALLOWED_IMAGE_DATA_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return trimmed;
  }
  return parseHttpImageUrl(trimmed);
}

function parseHttpImageUrl(candidate: string): string | null {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    const isLocalhost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol === 'http:' && isLocalhost) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function validateSafeApiBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError('La URL base del proveedor de IA no es válida.');
  }

  const isLocalhost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalhost)) {
    throw new SecurityError('El endpoint de IA debe usar HTTPS (o localhost para modelos locales).');
  }
  return parsed.toString().replace(/\/+$/, '');
}
