import { useEffect, useRef, useState } from 'react';
import { Dices, Sparkles, ZapOff } from 'lucide-react';
import { defaultDiceEngine, type DiceRollResult } from '@core/dice/DiceEngine';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';

const PREF_KEY = 'trh_dice_animate_pref';
const ANIMATION_DURATION_MS = 560;
const TICK_INTERVAL_MS = 65;

interface DiceTrayWidgetProps {
  readonly locale: SupportedLocale;
  readonly compact?: boolean;
}

function readInitialAnimatePref(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = window.localStorage.getItem(PREF_KEY);
  if (stored === 'false') return false;
  if (stored === 'true') return true;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function getPolyhedronPath(sides: number): string {
  if (sides === 4) return 'M24 5 L43 39 L5 39 Z';
  if (sides === 6) return 'M8 8 H40 V40 H8 Z';
  if (sides === 8) return 'M24 4 L43 24 L24 44 L5 24 Z';
  if (sides === 10 || sides === 100) return 'M24 4 L42 20 L35 42 L13 42 L6 20 Z';
  if (sides === 12) return 'M24 4 L41 16 L35 41 L13 41 L7 16 Z';
  return 'M24 3 L42 13 L42 35 L24 45 L6 35 L6 13 Z';
}

function DieToken({
  value,
  sides,
  dropped,
  animate,
  delayMs,
}: {
  readonly value: number;
  readonly sides: number;
  readonly dropped: boolean;
  readonly animate: boolean;
  readonly delayMs: number;
}) {
  const isCrit = !dropped && value === sides && sides >= 10;
  const isFumble = !dropped && value === 1 && sides >= 10;

  const strokeColor = isCrit
    ? '#e3953d'
    : isFumble
      ? '#d6514b'
      : dropped
        ? '#464037'
        : '#6b6052';

  const textColor = isCrit
    ? 'text-[var(--ui-accent-hover)]'
    : isFumble
      ? 'text-[var(--ui-danger)]'
      : dropped
        ? 'text-[var(--ui-text-muted)] line-through'
        : 'text-[var(--ui-text)]';

  return (
    <div
      style={animate ? { animationDelay: `${delayMs}ms` } : undefined}
      className={`relative flex h-12 w-12 items-center justify-center select-none ${
        animate ? 'animate-die-toss' : ''
      } ${dropped ? 'opacity-45' : ''}`}
      title={`d${sides}: ${value}${dropped ? ' (descartado)' : ''}`}
    >
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 h-full w-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`die-grad-${sides}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#353029" />
            <stop offset="100%" stopColor="#1b1916" />
          </linearGradient>
        </defs>
        <path
          d={getPolyhedronPath(sides)}
          fill={`url(#die-grad-${sides})`}
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`font-mono-tech relative z-10 text-sm font-bold ${textColor}`}>{value}</span>
    </div>
  );
}

function buildDroppedIndices(rolls: readonly number[], kept: readonly number[]): Set<number> {
  const remainingKept = [...kept];
  const dropped = new Set<number>();
  rolls.forEach((roll, idx) => {
    const keptIdx = remainingKept.indexOf(roll);
    if (keptIdx === -1) {
      dropped.add(idx);
    } else {
      remainingKept.splice(keptIdx, 1);
    }
  });
  return dropped;
}

export function DiceTrayWidget({ locale, compact = false }: DiceTrayWidgetProps) {
  const [expression, setExpression] = useState('1d20');
  const [animateDice, setAnimateDice] = useState<boolean>(readInitialAnimatePref);
  const [lastRoll, setLastRoll] = useState<DiceRollResult | null>(null);
  const [displayRolls, setDisplayRolls] = useState<number[]>([]);
  const [rollKey, setRollKey] = useState(0);
  const [isRolling, setIsRolling] = useState(false);
  const [errorText, setErrorText] = useState('');

  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, []);

  function toggleAnimation(): void {
    setAnimateDice((prev) => {
      const next = !prev;
      window.localStorage.setItem(PREF_KEY, String(next));
      return next;
    });
  }

  function executeRoll(rawExpr: string): void {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (intervalRef.current) window.clearInterval(intervalRef.current);

    try {
      setErrorText('');
      setExpression(rawExpr);
      const result = defaultDiceEngine.roll(rawExpr);
      setLastRoll(result);
      setRollKey((k) => k + 1);

      if (!animateDice) {
        setIsRolling(false);
        setDisplayRolls([...result.rolls]);
        return;
      }

      setIsRolling(true);
      setDisplayRolls(result.rolls.map(() => Math.ceil(Math.random() * result.sides)));
      intervalRef.current = window.setInterval(() => {
        setDisplayRolls(result.rolls.map(() => Math.ceil(Math.random() * result.sides)));
      }, TICK_INTERVAL_MS);

      timerRef.current = window.setTimeout(() => {
        if (intervalRef.current) window.clearInterval(intervalRef.current);
        setDisplayRolls([...result.rolls]);
        setIsRolling(false);
      }, ANIMATION_DURATION_MS);
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : 'Expresión inválida');
    }
  }

  const droppedIndices = lastRoll ? buildDroppedIndices(lastRoll.rolls, lastRoll.keptRolls) : new Set<number>();

  return (
    <div className="surface-raised rounded-md p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
          <Dices className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
          {pickLocale(locale, 'Bandeja de Dados', 'Dice Tray')}
        </span>

        <button
          type="button"
          onClick={toggleAnimation}
          aria-pressed={animateDice}
          className="btn-slate inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
          title={pickLocale(locale, 'Activar o desactivar animación de tirada', 'Toggle throw animation')}
        >
          {animateDice ? (
            <Sparkles className="h-3 w-3 text-[var(--ui-accent)]" strokeWidth={1.75} />
          ) : (
            <ZapOff className="h-3 w-3 text-[var(--ui-text-muted)]" strokeWidth={1.75} />
          )}
          {animateDice
            ? pickLocale(locale, 'Animación: Sí', 'Anim: On')
            : pickLocale(locale, 'Animación: No', 'Anim: Off')}
        </button>
      </div>

      <div className="flex gap-1.5">
        <input
          type="text"
          aria-label={pickLocale(locale, 'Expresión de dados', 'Dice expression')}
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') executeRoll(expression);
          }}
          className="surface-recessed font-mono-tech flex-1 rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
        />
        <button
          type="button"
          onClick={() => executeRoll(expression)}
          className="btn-brass rounded px-3.5 py-1.5 text-xs font-semibold"
        >
          {pickLocale(locale, 'Lanzar', 'Roll')}
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {['1d20', '2d6', '1d100', '4d6kh3', '3d8+2', '2d20kl1'].slice(0, compact ? 4 : 6).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => executeRoll(preset)}
            className="btn-slate font-mono-tech rounded px-2 py-0.5 text-[11px] text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
          >
            {preset}
          </button>
        ))}
      </div>

      {/* Recessed Felt Rolling Tray */}
      <div className="surface-recessed mt-3 min-h-[76px] rounded p-3">
        {!lastRoll ? (
          <p className="flex h-12 items-center justify-center text-xs text-[var(--ui-text-muted)]">
            {pickLocale(locale, 'Elige un dado o escribe una fórmula (ej. 2d6+3).', 'Pick a preset or type a formula (e.g. 2d6+3).')}
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {displayRolls.slice(0, 12).map((face, index) => (
                <DieToken
                  key={`${rollKey}-${index}`}
                  value={face}
                  sides={lastRoll.sides}
                  dropped={!isRolling && droppedIndices.has(index)}
                  animate={animateDice}
                  delayMs={index * 45}
                />
              ))}
              {lastRoll.rolls.length > 12 && (
                <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
                  +{lastRoll.rolls.length - 12}
                </span>
              )}
            </div>

            <div className="ml-auto text-right">
              <div className="font-mono-tech text-[10px] text-[var(--ui-text-muted)] uppercase">
                {lastRoll.expression}
              </div>
              <div
                data-testid="dice-total"
                className="font-mono-tech text-2xl font-bold text-[var(--ui-accent)]"
              >
                {isRolling ? '…' : lastRoll.total}
              </div>
            </div>
          </div>
        )}
      </div>

      {errorText && <p className="mt-2 text-xs text-[var(--ui-danger)]">{errorText}</p>}
    </div>
  );
}
