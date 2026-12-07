import { describe, expect, it } from 'vitest';
import { groupStats, summarize, tempBucket, TOO_LITTLE_DATA, type SummaryInput } from './summary';

const r = (
  place: number,
  count: number,
  snowTemp?: number | null,
  snowType?: NonNullable<SummaryInput['snowTypes']>[number] | null,
): SummaryInput => ({
  place,
  count,
  snowTemp,
  snowTypes: snowType ? [snowType] : [],
});

describe('tempBucket', () => {
  it('grupperer på grensene under −10, −10 til −5, −5 til −1, −1 og varmere', () => {
    expect(tempBucket(-15)).toBe('u10');
    expect(tempBucket(-10.1)).toBe('u10');
    expect(tempBucket(-10)).toBe('m10_5');
    expect(tempBucket(-5.5)).toBe('m10_5');
    expect(tempBucket(-5)).toBe('m5_1');
    expect(tempBucket(-1.5)).toBe('m5_1');
    expect(tempBucket(-1)).toBe('mild');
    expect(tempBucket(0)).toBe('mild');
    expect(tempBucket(3)).toBe('mild');
  });
});

describe('summarize', () => {
  it('sier «For lite data ennå» uten data', () => {
    expect(summarize([]).text).toBe(TOO_LITTLE_DATA);
    expect(summarize([]).enoughData).toBe(false);
  });

  it('uttaler seg ikke om grupper med bare én test', () => {
    const s = summarize([r(1, 8, -12, 'nysno'), r(8, 8, 0, 'vat'), r(4, 8, -3, 'kunstsno')]);
    expect(s.text).toBe(TOO_LITTLE_DATA);
    expect(s.enoughData).toBe(false);
  });

  it('lager eksempelteksten: sterk på kald nysnø, svakere på våt snø', () => {
    const s = summarize([
      r(1, 8, -7, 'nysno'),
      r(2, 8, -8, 'nysno'),
      r(2, 8, -6, 'nysno'),
      r(2, 8, -9, 'nysno'),
      r(6, 8, 0, 'vat'),
      r(6, 8, 1, 'vat'),
    ]);
    expect(s.enoughData).toBe(true);
    expect(s.sentences[0]).toBe('Sterk på kald nysnø, −10 til −5 °C (snittplass 1,8 i 4 tester).');
    expect(s.text).toContain('Svakere på');
    expect(s.text).toContain('snittplass 6,0 i 2 tester');
  });

  it('bruker desimalkomma og én desimal', () => {
    const s = summarize([r(1, 8, -12), r(2, 8, -15), r(2, 8, -11)]);
    expect(s.text).toBe('Sterk på svært kald snø, under −10 °C (snittplass 1,7 i 3 tester).');
  });

  it('bruker relativ plassering slik at testenes størrelse teller', () => {
    // Plass 3 av 16 er sterkt, plass 3 av 4 er svakt
    const strong = summarize([r(3, 16, null, 'finkornet'), r(3, 16, null, 'finkornet')]);
    expect(strong.text).toMatch(/^Sterk på finkornet snø/);
    const weak = summarize([r(3, 4, null, 'finkornet'), r(3, 4, null, 'finkornet')]);
    expect(weak.text).toMatch(/^Svakere på finkornet snø/);
  });

  it('melder ingen tydelige forskjeller når alt er middels', () => {
    const s = summarize([r(4, 8, -3, 'kunstsno'), r(5, 8, -4, 'kunstsno')]);
    expect(s.text).toBe('Ingen tydelige styrker eller svakheter ennå (snittplass 4,5 i 2 tester).');
  });

  it('gjentar ikke overlappende grupper for samme utsagn', () => {
    const s = summarize([r(1, 8, -7, 'nysno'), r(1, 8, -8, 'nysno'), r(1, 8, -6, 'nysno')]);
    // Kombinasjonen, temperaturgruppen og snøtypen er alle sterke, men bare én nevnes.
    expect(s.sentences.length).toBe(1);
    expect(s.sentences[0]).toMatch(/^Sterk på kald nysnø/);
  });

  it('en test med flere snøtyper teller i hver av dem', () => {
    const multi = (place: number): SummaryInput => ({ place, count: 8, snowTemp: -7, snowTypes: ['nysno', 'finkornet'] });
    const stats = groupStats([multi(1), multi(2)]);
    const keys = stats.map((g) => g.key).sort();
    expect(keys).toEqual(['s:finkornet', 's:nysno', 't:m10_5', 'ts:m10_5:finkornet', 'ts:m10_5:nysno']);
    expect(stats.every((g) => g.tests === 2)).toBe(true);
    // Overlappende grupper nevnes ikke to ganger
    expect(summarize([multi(1), multi(2)]).sentences.length).toBe(1);
  });

  it('ignorerer manglende forhold', () => {
    const stats = groupStats([r(1, 8), r(2, 8, null, null)]);
    expect(stats).toEqual([]);
    expect(summarize([r(1, 8), r(2, 8)]).text).toBe(TOO_LITTLE_DATA);
  });
});
