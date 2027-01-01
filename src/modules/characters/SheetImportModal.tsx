import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  verifyCharacterSheetImport,
  type SheetImportMode,
  type SheetImportVerification,
  type StoredCharacterSheet,
} from '@core/characters/sheetIntegrity';
import {
  getAllSheetTemplates,
  type SheetTemplate,
} from '@core/characters/sheetTemplates';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { Modal } from '@shared/ui/Modal';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';

interface SheetImportModalProps {
  readonly open: boolean;
  readonly locale: SupportedLocale;
  readonly existingSheets: readonly StoredCharacterSheet[];
  readonly customTemplates: readonly SheetTemplate[];
  readonly defaultTargetId: string | null;
  readonly onClose: () => void;
  readonly onApplyImport: (
    verification: SheetImportVerification,
    forceOverride: boolean,
  ) => Promise<void>;
}

function resolveDefaultTarget(
  existingSheets: readonly StoredCharacterSheet[],
  targetId: string,
): StoredCharacterSheet | null {
  return existingSheets.find((s) => s.data.id === targetId) ?? existingSheets[0] ?? null;
}

export function SheetImportModal({
  open,
  locale,
  existingSheets,
  customTemplates,
  defaultTargetId,
  onClose,
  onApplyImport,
}: SheetImportModalProps) {
  const allTemplates = useMemo(() => getAllSheetTemplates(customTemplates), [customTemplates]);

  const [importMode, setImportMode] = useState<SheetImportMode>(
    existingSheets.length > 0 ? 'update' : 'new',
  );
  const [targetCharacterId, setTargetCharacterId] = useState<string>(
    defaultTargetId ?? existingSheets[0]?.data.id ?? '',
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(allTemplates[0]?.id ?? 'dnd5e');
  const [rawJson, setRawJson] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [verification, setVerification] = useState<SheetImportVerification | null>(null);

  const targetSheet =
    importMode === 'update' ? resolveDefaultTarget(existingSheets, targetCharacterId) : null;
  const effectiveTemplateId = targetSheet ? targetSheet.data.templateId : selectedTemplateId;

  function runVerification(
    jsonText: string,
    mode: SheetImportMode,
    tplId: string,
    targetId: string | null,
  ): void {
    setParseError(null);
    try {
      setVerification(
        verifyCharacterSheetImport({
          rawJson: jsonText,
          importMode: mode,
          expectedTemplateId: tplId,
          targetCharacterId: targetId,
          existingSheets,
          customTemplates,
        }),
      );
    } catch (error) {
      setVerification(null);
      setParseError(error instanceof Error ? error.message : 'Archivo .sheet.json inválido.');
    }
  }

  function handleModeChange(nextMode: SheetImportMode): void {
    setImportMode(nextMode);
    if (!rawJson) return;
    const nextTarget =
      nextMode === 'update' ? resolveDefaultTarget(existingSheets, targetCharacterId) : null;
    const nextTpl = nextTarget ? nextTarget.data.templateId : selectedTemplateId;
    runVerification(rawJson, nextMode, nextTpl, nextTarget?.data.id ?? null);
  }

  function handleTargetChange(nextTargetId: string): void {
    setTargetCharacterId(nextTargetId);
    if (!rawJson) return;
    const nextTarget = resolveDefaultTarget(existingSheets, nextTargetId);
    runVerification(
      rawJson,
      'update',
      nextTarget ? nextTarget.data.templateId : selectedTemplateId,
      nextTargetId,
    );
  }

  function handleTemplateChange(nextTplId: string): void {
    setSelectedTemplateId(nextTplId);
    if (!rawJson) return;
    runVerification(rawJson, importMode, nextTplId, targetSheet?.data.id ?? null);
  }

  async function handleSelectFile(file: File | undefined): Promise<void> {
    if (!file) return;
    const text = await file.text();
    setFileName(file.name);
    setRawJson(text);
    runVerification(text, importMode, effectiveTemplateId, targetSheet?.data.id ?? null);
  }

  function handleCloseAndReset(): void {
    setRawJson(null);
    setFileName('');
    setParseError(null);
    setVerification(null);
    onClose();
  }

  function handleSwitchToExisting(existingId: string): void {
    setTargetCharacterId(existingId);
    setImportMode('update');
    if (!rawJson) return;
    const target = resolveDefaultTarget(existingSheets, existingId);
    runVerification(rawJson, 'update', target?.data.templateId ?? effectiveTemplateId, existingId);
  }

  return (
    <Modal
      open={open}
      size="lg"
      title={pickLocale(locale, 'Importar y Verificar Ficha (.sheet.json)', 'Import & Verify Character Sheet')}
      subtitle={pickLocale(
        locale,
        'Indica primero si es un personaje nuevo o una actualización, y la plantilla esperada para validar compatibilidad y código de seguridad.',
        'Specify whether this is a new character or an update and select the expected template before loading.',
      )}
      onClose={handleCloseAndReset}
    >
      <div className="space-y-4">
        <ImportConfigSection
          locale={locale}
          importMode={importMode}
          existingSheets={existingSheets}
          allTemplates={allTemplates}
          targetSheet={targetSheet}
          selectedTemplateId={selectedTemplateId}
          onModeChange={handleModeChange}
          onTargetChange={handleTargetChange}
          onTemplateChange={handleTemplateChange}
        />

        <div className="surface-raised flex flex-wrap items-center justify-between gap-3 rounded p-4">
          <div className="min-w-0">
            <span className="font-mono-tech block text-[11px] text-[var(--ui-accent)] uppercase">
              {pickLocale(locale, 'Seleccionar archivo .sheet.json', 'Select .sheet.json file')}
            </span>
            <span className="text-xs text-[var(--ui-text-secondary)]">
              {fileName || pickLocale(locale, 'Ningún archivo seleccionado aún.', 'No file chosen yet.')}
            </span>
          </div>
          <label className="btn-slate inline-flex cursor-pointer items-center gap-1.5 rounded px-3.5 py-2 text-xs font-semibold">
            <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Elegir archivo', 'Choose file')}
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                void handleSelectFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {parseError && (
          <div className="rounded border border-[var(--ui-danger)]/60 bg-[var(--ui-danger)]/10 p-3 text-xs text-[var(--ui-danger)]">
            {parseError}
          </div>
        )}

        {verification && (
          <VerificationReportCard
            verification={verification}
            locale={locale}
            onSwitchToUpdate={handleSwitchToExisting}
          />
        )}

        <ImportModalFooter
          locale={locale}
          verification={verification}
          onCancel={handleCloseAndReset}
          onApply={async (force) => {
            if (!verification) return;
            await onApplyImport(verification, force);
            handleCloseAndReset();
          }}
        />
      </div>
    </Modal>
  );
}

function ImportConfigSection({
  locale,
  importMode,
  existingSheets,
  allTemplates,
  targetSheet,
  selectedTemplateId,
  onModeChange,
  onTargetChange,
  onTemplateChange,
}: {
  readonly locale: SupportedLocale;
  readonly importMode: SheetImportMode;
  readonly existingSheets: readonly StoredCharacterSheet[];
  readonly allTemplates: readonly SheetTemplate[];
  readonly targetSheet: StoredCharacterSheet | null;
  readonly selectedTemplateId: string;
  readonly onModeChange: (mode: SheetImportMode) => void;
  readonly onTargetChange: (id: string) => void;
  readonly onTemplateChange: (id: string) => void;
}) {
  return (
    <div className="surface-raised space-y-3 rounded p-4">
      <span className="font-mono-tech block text-[11px] font-semibold tracking-wider text-[var(--ui-accent)] uppercase">
        1. {pickLocale(locale, 'Tipo de carga (obligatorio)', 'Load type (required)')}
      </span>

      <SegmentedTabs
        ariaLabel="Modo de carga de ficha"
        value={importMode}
        onChange={onModeChange}
        options={[
          { value: 'new', label: pickLocale(locale, 'Personaje nuevo', 'New character') },
          {
            value: 'update',
            label: pickLocale(locale, 'Actualizar personaje existente', 'Update existing character'),
          },
        ]}
      />

      {importMode === 'update' ? (
        existingSheets.length === 0 ? (
          <p className="text-xs text-[var(--ui-warning)]">
            {pickLocale(
              locale,
              'Aún no hay personajes en esta campaña. Cambia el modo a "Personaje nuevo".',
              'There are no characters in this campaign yet. Switch to "New character".',
            )}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="imp-target" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Personaje a actualizar', 'Character to update')}
              </label>
              <select
                id="imp-target"
                value={targetSheet?.data.id ?? ''}
                onChange={(e) => onTargetChange(e.target.value)}
                className="surface-recessed w-full rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
              >
                {existingSheets.map((item) => (
                  <option key={item.data.id} value={item.data.id}>
                    {item.data.name} ({item.data.templateName} · {item.currentSecurityCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Plantilla requerida (bloqueada al PJ)', 'Required template (locked to PC)')}
              </span>
              <div className="surface-recessed flex items-center justify-between rounded px-3 py-2 text-xs">
                <span className="font-semibold text-[var(--ui-text)]">
                  {targetSheet?.data.templateName ?? '-'}
                </span>
                <span className="font-mono-tech text-[11px] text-[var(--ui-accent)]">
                  {targetSheet?.currentSecurityCode ?? '-'}
                </span>
              </div>
            </div>
          </div>
        )
      ) : (
        <div>
          <label htmlFor="imp-template" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
            {pickLocale(
              locale,
              '2. Plantilla / Sistema esperado para verificar compatibilidad',
              '2. Expected Template / System for compatibility check',
            )}
          </label>
          <select
            id="imp-template"
            value={selectedTemplateId}
            onChange={(e) => onTemplateChange(e.target.value)}
            className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
          >
            {allTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} {tpl.isBuiltIn ? '(Oficial)' : '(Custom bautizada)'}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

function ImportModalFooter({
  locale,
  verification,
  onCancel,
  onApply,
}: {
  readonly locale: SupportedLocale;
  readonly verification: SheetImportVerification | null;
  readonly onCancel: () => void;
  readonly onApply: (force: boolean) => Promise<void>;
}) {
  const canDirect =
    verification?.status === 'valid_new' || verification?.status === 'valid_update';
  const canForce =
    verification?.status === 'stale_code' || verification?.status === 'code_mismatch';

  return (
    <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--ui-border)] pt-3">
      <button type="button" onClick={onCancel} className="btn-slate rounded px-3.5 py-2 text-xs">
        {pickLocale(locale, 'Cancelar', 'Cancel')}
      </button>

      {canDirect && verification && (
        <button
          type="button"
          onClick={() => void onApply(false)}
          className="btn-brass inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold"
        >
          <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          {verification.status === 'valid_new'
            ? pickLocale(locale, 'Cargar personaje nuevo y emitir código', 'Load new character & issue code')
            : pickLocale(locale, 'Confirmar actualización y rotar código', 'Confirm update & rotate code')}
        </button>
      )}

      {canForce && (
        <button
          type="button"
          onClick={() => void onApply(true)}
          className="rounded border border-[var(--ui-warning)]/70 bg-[var(--ui-warning)]/15 px-3.5 py-2 text-xs font-semibold text-[var(--ui-warning)] hover:bg-[var(--ui-warning)]/25"
        >
          {pickLocale(
            locale,
            'Aceptar manualmente y emitir nuevo código',
            'Override & issue fresh code',
          )}
        </button>
      )}
    </div>
  );
}

function VerificationReportCard({
  verification,
  locale,
  onSwitchToUpdate,
}: {
  readonly verification: SheetImportVerification;
  readonly locale: SupportedLocale;
  readonly onSwitchToUpdate: (existingId: string) => void;
}) {
  const isOk = verification.status === 'valid_new' || verification.status === 'valid_update';
  const isHardBlock =
    verification.status === 'incompatible_template' || verification.status === 'target_not_found';

  return (
    <div className="space-y-3 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] p-4 text-xs">
      <div
        className={`flex items-start gap-2.5 rounded border p-3 ${
          isHardBlock
            ? 'border-[var(--ui-danger)]/60 bg-[var(--ui-danger)]/10 text-[var(--ui-danger)]'
            : isOk
              ? 'border-[var(--ui-success)]/60 bg-[var(--ui-success)]/10 text-[var(--ui-success)]'
              : 'border-[var(--ui-warning)]/60 bg-[var(--ui-warning)]/10 text-[var(--ui-warning)]'
        }`}
      >
        {isHardBlock ? (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        ) : isOk ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="space-y-1">
          <p className="font-semibold">{verification.reason}</p>
          {verification.compatibilityIssues.length > 1 && (
            <ul className="list-disc pl-4 text-[11px]">
              {verification.compatibilityIssues.slice(1).map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="surface-recessed rounded p-2.5">
          <span className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase">
            Plantilla esperada vs archivo
          </span>
          <span className="text-[var(--ui-text)]">
            {verification.expectedTemplate.name} ↔ {verification.envelope.template.name}
          </span>
        </div>
        <div className="surface-recessed rounded p-2.5">
          <span className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase">
            Personaje en archivo
          </span>
          <span className="font-semibold text-[var(--ui-text)]">
            {verification.envelope.sheet.name} ({verification.envelope.sheet.classRole || 'Sin clase'})
          </span>
        </div>
      </div>

      {verification.importMode === 'update' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="surface-recessed rounded p-2.5">
            <span className="font-mono-tech block text-[10px] text-[var(--ui-accent)] uppercase">
              Código esperado (DM)
            </span>
            <span className="font-mono-tech font-semibold text-[var(--ui-text)]">
              {verification.expectedSecurityCode ?? 'N/A'}
            </span>
          </div>
          <div className="surface-recessed rounded p-2.5">
            <span className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase">
              Código previo (DM)
            </span>
            <span className="font-mono-tech text-[var(--ui-text-secondary)]">
              {verification.previousSecurityCode ?? 'INICIAL'}
            </span>
          </div>
          <div className="surface-recessed rounded p-2.5">
            <span className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase">
              Código recibido (Archivo)
            </span>
            <span className="font-mono-tech font-semibold text-[var(--ui-text)]">
              {verification.receivedSecurityCode}
            </span>
          </div>
        </div>
      )}

      {verification.status === 'already_exists' && verification.targetSheet && (
        <button
          type="button"
          onClick={() => onSwitchToUpdate(verification.targetSheet!.data.id)}
          className="btn-slate rounded px-3 py-1.5 text-xs font-semibold text-[var(--ui-accent-hover)]"
        >
          {pickLocale(
            locale,
            `Cambiar a "Actualizar existente" (${verification.targetSheet.data.name})`,
            `Switch to "Update existing" (${verification.targetSheet.data.name})`,
          )}
        </button>
      )}
    </div>
  );
}
