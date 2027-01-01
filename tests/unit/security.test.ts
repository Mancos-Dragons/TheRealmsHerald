import { describe, expect, it } from 'vitest';
import { SecurityError, ValidationError } from '@core/errors/DomainError';
import {
  formatAndSanitizeRichText,
  parseSafeJson,
  validateSafeApiBaseUrl,
  validateSafeImageUrl,
} from '@core/security/securityGuards';
import { buildSafePlayerProjection } from '@shared/screen/PlayerProjectionBridge';

describe('ISO/IEC 27001 Security Guards', () => {
  it('neutralizes XSS payloads while preserving safe bold and line breaks (CWE-79)', () => {
    const malicious = 'Hola *mundo*\n<img src=x onerror="alert(1)"><script>evil()</script>';
    const output = formatAndSanitizeRichText(malicious);

    expect(output).toContain('<strong>mundo</strong>');
    expect(output).toContain('<br>');
    expect(output).not.toContain('<script');
    expect(output).not.toContain('onerror');
    expect(output).not.toContain('<img');
  });

  it('blocks Prototype Pollution payloads in JSON imports (CWE-1321)', () => {
    const polluted = '{"__proto__":{"isAdmin":true},"name":"test"}';
    expect(() => parseSafeJson(polluted)).toThrow(SecurityError);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it('enforces size limits and rejects empty or corrupt JSON (CWE-20 / CWE-400)', () => {
    expect(() => parseSafeJson('')).toThrow(ValidationError);
    expect(() => parseSafeJson('{broken')).toThrow(ValidationError);
    expect(() => parseSafeJson('{"a":"1234567890"}', 8)).toThrow(SecurityError);
  });

  it('validates image URLs strictly against javascript: and unsafe data URIs', () => {
    expect(validateSafeImageUrl('https://cdn.example.com/art.webp')).toBe(
      'https://cdn.example.com/art.webp',
    );
    expect(validateSafeImageUrl('/assets/img/paper.png')).toBe('/assets/img/paper.png');
    expect(validateSafeImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    );

    expect(validateSafeImageUrl('javascript:alert(1)')).toBeNull();
    expect(validateSafeImageUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(validateSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(validateSafeImageUrl('http://insecure.example.com/a.png')).toBeNull();
  });

  it('enforces HTTPS or localhost for external AI base URLs', () => {
    expect(validateSafeApiBaseUrl('https://api.openai.com/v1/')).toBe('https://api.openai.com/v1');
    expect(validateSafeApiBaseUrl('http://localhost:11434/v1')).toBe('http://localhost:11434/v1');
    expect(() => validateSafeApiBaseUrl('http://api.insecure.com/v1')).toThrow(SecurityError);
  });

  it('builds sanitized Second Screen PlayerProjectionDTO with no raw script tags (CWE-200)', () => {
    const dto = buildSafePlayerProjection({
      campaignId: 'camp-1',
      kind: 'rumor',
      title: 'Rumor en Vado Verde',
      rawBody: 'Vieron a *Silas* <script>steal()</script>',
      imageUrl: 'javascript:alert(1)',
    });

    expect(dto.bodyHtml).toContain('<strong>Silas</strong>');
    expect(dto.bodyHtml).not.toContain('<script');
    expect(dto.imageUrl).toBeUndefined();
  });
});
