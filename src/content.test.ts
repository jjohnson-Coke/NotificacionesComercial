import { describe, expect, it } from 'vitest';
import { CHANNELS, FECHA_VALIDACION, slides } from './content';

const { asIs, toBe, timeline, journey } = slides;
const commercialCols = timeline.columns.filter((c) => !c.context);
const commercialMoments = commercialCols.flatMap((c) => c.moments);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('Consistencia lógica de content.ts', () => {
  it('Línea del tiempo: 5 + 2 + 1 = 8 momentos de Comercial (sin contar contexto)', () => {
    expect(commercialCols.map((c) => c.stage)).toEqual(['Exploración', 'Definición', 'Continuidad']);
    expect(commercialCols.map((c) => c.moments.length)).toEqual([5, 2, 1]);
    expect(commercialMoments).toHaveLength(8);
    expect(commercialMoments.every((m) => m.kind !== 'C')).toBe(true);
  });

  it('Columnas de contexto solo contienen momentos [C]', () => {
    timeline.columns
      .filter((c) => c.context)
      .forEach((c) => expect(c.moments.every((m) => m.kind === 'C')).toBe(true));
  });

  it('Principales = 5, excepciones = 3 (5 + 3 = 8)', () => {
    const p = commercialMoments.filter((m) => m.kind === 'P').length;
    const e = commercialMoments.filter((m) => m.kind === 'E').length;
    expect(p).toBe(5);
    expect(e).toBe(3);
    expect(toBe.split.principal.count).toBe(p);
    expect(toBe.split.exception.count).toBe(e);
    expect(p + e).toBe(toBe.morph.to);
    expect(toBe.split.heading).toContain(`${p + e} momentos`);
  });

  it('Decisiones: 1 + 2 + 1 + 2 + 2 = 8', () => {
    expect(toBe.decisions.map((d) => d.count)).toEqual([1, 2, 1, 2, 2]);
    const total = sum(toBe.decisions.map((d) => d.count));
    expect(total).toBe(8);
    expect(total).toBe(toBe.morph.to);
    expect(total).toBe(commercialMoments.length);
    expect(toBe.totalLabel).toContain(String(total));
    expect(toBe.title).toContain(`${toBe.morph.to} momentos`);
    expect(toBe.title).toContain(`${toBe.morph.from} correos`);
  });

  it('«Comercial · N» coincide con los momentos reales y con el journey (Exploración 5, Definición 2, Continuidad 1)', () => {
    commercialCols.forEach((c) => {
      expect(c.declaredCount).toBe(c.moments.length);
      const stage = journey.stages.find((s) => s.name === c.stage);
      expect(stage, `etapa ${c.stage} en el journey`).toBeDefined();
      expect(stage!.highlight).toBe(true);
      expect(stage!.teams).toContain('Comercial');
      expect(stage!.moments).toBe(c.moments.length);
    });
    const hi = journey.stages.filter((s) => s.highlight);
    expect(hi.map((s) => [s.name, s.moments])).toEqual([['Exploración', 5], ['Definición', 2], ['Continuidad', 1]]);
    expect(sum(hi.map((s) => s.moments ?? 0))).toBe(8);
    expect(journey.stages).toHaveLength(7);
  });

  it('Momentos nuevos: «Oferta especial» (Exploración) y «Tu siguiente paso» (Continuidad), principales y por correo', () => {
    const nuevos = commercialCols.flatMap((c) => c.moments.filter((m) => m.isNew).map((m) => [c.stage, m.name, m.kind, m.channels]));
    expect(nuevos).toEqual([
      ['Exploración', 'Oferta especial', 'P', ['Correo']],
      ['Continuidad', 'Tu siguiente paso', 'P', ['Correo']],
    ]);
    expect(toBe.decisions.find((d) => d.label === 'Crear')?.count).toBe(nuevos.length);
    // As Is 7 − 1 (fusión de cancelaciones) + nuevos = To Be
    expect(asIs.commercial.total - 1 + nuevos.length).toBe(toBe.morph.to);
  });

  it('Oferta especial va justo después de la carta de temas, a las 72 horas', () => {
    const exp = commercialCols.find((c) => c.stage === 'Exploración')!.moments.map((m) => m.name);
    expect(exp.indexOf('Oferta especial')).toBe(exp.indexOf('Carta de temas (marca nueva)') + 1);
    expect(commercialMoments.some((m) => /carta de venta/i.test(m.name))).toBe(false);
  });

  it('Canales: todos los momentos tienen al menos uno y solo WhatsApp, Correo o Cypher', () => {
    timeline.columns.flatMap((c) => c.moments).forEach((m) => {
      expect(m.channels.length, m.name).toBeGreaterThan(0);
      m.channels.forEach((ch) => expect(CHANNELS).toContain(ch));
    });
    const asesor = commercialMoments.find((m) => m.name === 'Presentación del asesor')!;
    expect(asesor.trigger).toContain('15 minutos');
    expect(asesor.channels).toEqual(['WhatsApp', 'Correo']);
    expect(asesor.channelJoin).toBe('o');
  });

  it('As Is de Comercial: 7 correos; 3 manuales y 1 con ajuste (ambos ≤ 7)', () => {
    const c = asIs.commercial;
    expect(c.total).toBe(7);
    expect(c.manual).toBe(3);
    expect(c.needsAdjustment).toBe(1);
    expect(c.manual).toBeLessThanOrEqual(c.total);
    expect(c.needsAdjustment).toBeLessThanOrEqual(c.total);
    expect(c.cards.map((x) => x.value)).toEqual([c.total, c.manual, c.needsAdjustment]);
    expect(toBe.morph.from).toBe(c.total);
  });

  it('86/131 ≈ 66 % y 111/131 ≈ 85 %', () => {
    const a = asIs.allTeams;
    expect(Math.round((a.needsAdjustment / a.total) * 100)).toBe(66);
    expect(Math.round((a.manual / a.total) * 100)).toBe(85);
    expect(a.cards[0].value).toBe(a.total);
    expect(a.cards[1].value).toBe(Math.round((a.needsAdjustment / a.total) * 100));
    expect(a.cards[2].value).toBe(Math.round((a.manual / a.total) * 100));
    expect(a.cards[1].text).toContain(String(a.needsAdjustment));
    expect(a.cards[2].text).toContain(String(a.manual));
  });

  it('Acuerdos: solo «Confirmar dueños» y «Fecha de validación», con fecha 9 de diciembre', () => {
    expect(journey.asks.map((a) => a.title)).toEqual(['Confirmar dueños', 'Fecha de validación']);
    expect(FECHA_VALIDACION).toBe('9 de diciembre');
    expect(journey.notes).toContain('9 de diciembre');
  });
});
