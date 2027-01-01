import { formatAndSanitizeRichText } from '@core/security/securityGuards';

interface SafeHtmlProps {
  readonly text: string;
  readonly className?: string;
}

export function SafeHtml({ text, className }: SafeHtmlProps) {
  const sanitized = formatAndSanitizeRichText(text);
  return <div className={className} dangerouslySetInnerHTML={{ __html: sanitized }} />;
}
