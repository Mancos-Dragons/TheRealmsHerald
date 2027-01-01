import { ValidationError } from '@core/errors/DomainError';

const MAX_DICE_COUNT = 100;
const MAX_DICE_SIDES = 1000;
const EXPRESSION_REGEX = /^(\d{1,3})d(\d{1,4})(?:(kh|kl)(\d{1,3}))?([+-]\d{1,4})?$/i;

export type RandomIntProvider = (minInclusive: number, maxInclusive: number) => number;

export interface DiceRollResult {
  readonly expression: string;
  readonly sides: number;
  readonly rolls: readonly number[];
  readonly keptRolls: readonly number[];
  readonly modifier: number;
  readonly total: number;
}

export function cryptoRandomInt(minInclusive: number, maxInclusive: number): number {
  const range = maxInclusive - minInclusive + 1;
  if (range <= 1) {
    return minInclusive;
  }
  const buffer = new Uint32Array(1);
  const maxUnbiased = Math.floor(0xffffffff / range) * range;
  let value = maxUnbiased;
  while (value >= maxUnbiased) {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  }
  return minInclusive + (value % range);
}

interface ParsedDiceSpec {
  readonly count: number;
  readonly sides: number;
  readonly keepMode?: 'kh' | 'kl';
  readonly keepCount?: number;
  readonly modifier: number;
}

const SHORTHAND_REGEX = /^(adv|dis)([+-]\d{1,4})?$/i;

function normalizeDiceNotation(rawExpression: string): string {
  const compact = rawExpression.replace(/\s+/g, '');
  const shorthand = SHORTHAND_REGEX.exec(compact);
  if (!shorthand) {
    return compact;
  }
  const base = shorthand[1]?.toLowerCase() === 'adv' ? '2d20kh1' : '2d20kl1';
  return `${base}${shorthand[2] ?? ''}`;
}

function parseDiceExpression(rawExpression: string): ParsedDiceSpec {
  const normalized = normalizeDiceNotation(rawExpression);
  const match = EXPRESSION_REGEX.exec(normalized);
  if (!match) {
    throw new ValidationError(
      `Notación de dados inválida: "${rawExpression}". Ejemplo: 2d6+3, 4d6kh3, adv+4.`,
    );
  }

  const count = Number.parseInt(match[1] ?? '0', 10);
  const sides = Number.parseInt(match[2] ?? '0', 10);
  const keepMode = match[3]?.toLowerCase() as 'kh' | 'kl' | undefined;
  const keepCount = match[4] ? Number.parseInt(match[4], 10) : undefined;
  const modifier = match[5] ? Number.parseInt(match[5], 10) : 0;

  validateDiceBounds(count, sides, keepCount);
  return { count, sides, keepMode, keepCount, modifier };
}

function validateDiceBounds(count: number, sides: number, keepCount?: number): void {
  if (count < 1 || count > MAX_DICE_COUNT) {
    throw new ValidationError(`La cantidad de dados debe estar entre 1 y ${MAX_DICE_COUNT}.`);
  }
  if (sides < 2 || sides > MAX_DICE_SIDES) {
    throw new ValidationError(`Las caras del dado deben estar entre 2 y ${MAX_DICE_SIDES}.`);
  }
  if (keepCount !== undefined && (keepCount < 1 || keepCount > count)) {
    throw new ValidationError('La cantidad de dados retenidos (kh/kl) debe estar entre 1 y el total tirado.');
  }
}

function selectKeptRolls(
  rolls: readonly number[],
  keepMode?: 'kh' | 'kl',
  keepCount?: number,
): number[] {
  if (!keepMode || keepCount === undefined) {
    return [...rolls];
  }
  const sorted = [...rolls].sort((a, b) => (keepMode === 'kh' ? b - a : a - b));
  return sorted.slice(0, keepCount);
}

export class DiceEngine {
  private readonly randomInt: RandomIntProvider;

  public constructor(randomInt: RandomIntProvider = cryptoRandomInt) {
    this.randomInt = randomInt;
  }

  public roll(expression: string): DiceRollResult {
    const spec = parseDiceExpression(expression);
    const rolls: number[] = [];
    for (let index = 0; index < spec.count; index += 1) {
      rolls.push(this.randomInt(1, spec.sides));
    }

    const keptRolls = selectKeptRolls(rolls, spec.keepMode, spec.keepCount);
    const subtotal = keptRolls.reduce((acc, current) => acc + current, 0);

    return {
      expression: expression.replace(/\s+/g, '').toLowerCase(),
      sides: spec.sides,
      rolls,
      keptRolls,
      modifier: spec.modifier,
      total: subtotal + spec.modifier,
    };
  }

  public pickRandom<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new ValidationError('No se puede seleccionar un elemento de una lista vacía.');
    }
    const index = this.randomInt(0, items.length - 1);
    const picked = items[index];
    if (picked === undefined) {
      throw new ValidationError('Índice fuera de rango en selección aleatoria.');
    }
    return picked;
  }
}

export const defaultDiceEngine = new DiceEngine();
