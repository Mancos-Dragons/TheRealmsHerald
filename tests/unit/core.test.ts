import { describe, expect, it } from 'vitest';
import {
  advanceIsoDate,
  calculateEditionNumber,
  formatCampaignDate,
} from '@core/calendar/DateSystem';
import { DiceEngine } from '@core/dice/DiceEngine';
import { ValidationError } from '@core/errors/DomainError';
import { TypedEventBus } from '@core/events/EventBus';

describe('DiceEngine', () => {
  it('rolls standard expressions with modifiers deterministically', () => {
    const seq = [4, 6];
    let idx = 0;
    const engine = new DiceEngine(() => seq[idx++] ?? 1);

    const result = engine.roll('2d6+3');
    expect(result.rolls).toEqual([4, 6]);
    expect(result.keptRolls).toEqual([4, 6]);
    expect(result.modifier).toBe(3);
    expect(result.total).toBe(13);
  });

  it('supports keep-highest (kh) and keep-lowest (kl)', () => {
    const seq = [2, 6, 4, 5];
    let idx = 0;
    const engine = new DiceEngine(() => seq[idx++] ?? 1);

    const kh = engine.roll('4d6kh3');
    expect(kh.keptRolls).toEqual([6, 5, 4]);
    expect(kh.total).toBe(15);

    idx = 0;
    const kl = engine.roll('2d20kl1');
    expect(kl.keptRolls).toEqual([2]);
    expect(kl.total).toBe(2);
  });

  it('rejects malformed or out-of-bounds dice expressions', () => {
    const engine = new DiceEngine(() => 1);
    expect(() => engine.roll('invalid')).toThrow(ValidationError);
    expect(() => engine.roll('101d6')).toThrow(ValidationError);
    expect(() => engine.roll('1d1')).toThrow(ValidationError);
    expect(() => engine.roll('2d6kh5')).toThrow(ValidationError);
    expect(() => engine.pickRandom([])).toThrow(ValidationError);
  });
});

describe('DateSystem', () => {
  it('advances dates cleanly across month and year boundaries', () => {
    expect(advanceIsoDate('1492-12-30', 5)).toBe('1493-01-04');
  });

  it('calculates automatic and manual edition numbers safely', () => {
    expect(calculateEditionNumber('1492-01-01', '1492-01-15', 7, 0)).toBe(3);
    expect(calculateEditionNumber('1492-01-01', '1492-01-15', 7, 42)).toBe(42);
    expect(calculateEditionNumber('1492-01-01', '1492-01-01', 0, 0)).toBe(1);
  });

  it('formats Harptos and custom fantasy calendars', () => {
    expect(formatCampaignDate('1492-01-08', 'harptos', 'es')).toBe('8 Martillo, 1492 DR');
    expect(formatCampaignDate('1492-01-08', 'harptos', 'en')).toBe('8 Hammer, 1492 DR');
    expect(
      formatCampaignDate('1492-02-12', 'custom', 'es', {
        eraName: 'EC',
        months: ['Alba', 'Bruma'],
        daysPerMonth: 28,
      }),
    ).toBe('12 Bruma, 1492 EC');
  });
});

describe('TypedEventBus', () => {
  it('isolates subscriber exceptions and preserves bounded history', () => {
    const errors: unknown[] = [];
    const received: string[] = [];
    const bus = new TypedEventBus((_event, err) => errors.push(err));

    const unsubBad = bus.on('campaign.switched', () => {
      throw new Error('broken listener');
    });
    bus.on('campaign.switched', (payload) => {
      received.push(payload.campaignId);
    });

    bus.emit('campaign.switched', { campaignId: 'camp-1' });
    expect(errors).toHaveLength(1);
    expect(received).toEqual(['camp-1']);

    unsubBad();
    bus.emit('campaign.switched', { campaignId: 'camp-2' });
    expect(errors).toHaveLength(1);
    expect(received).toEqual(['camp-1', 'camp-2']);
    expect(bus.getHistory()).toHaveLength(2);
  });
});
