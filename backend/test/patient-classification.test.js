const { buildDailyPatientStats } = require('../src/utils/patientClassification');

describe('buildDailyPatientStats (new vs old patients)', () => {
  const days = ['2026-11-01', '2026-11-02', '2026-11-03'];

  it('counts a patient as NEW only on the day of their first-ever appointment', () => {
    const first = new Map([[1, '2026-11-01']]);
    const res = buildDailyPatientStats(
      days,
      [
        { patientId: 1, day: '2026-11-01' },
        { patientId: 1, day: '2026-11-03' },
      ],
      first,
    );
    expect(res.days[0]).toMatchObject({ date: '2026-11-01', newPatients: 1, oldPatients: 0 });
    expect(res.days[2]).toMatchObject({ date: '2026-11-03', newPatients: 0, oldPatients: 1 });
    expect(res.totalPatients).toBe(1);
    expect(res.totalNewPatients).toBe(1);
  });

  it('treats patients whose first appointment was BEFORE the range as OLD', () => {
    const res = buildDailyPatientStats(days, [{ patientId: 7, day: '2026-11-02' }], new Map([[7, '2026-09-15']]));
    expect(res.days[1]).toMatchObject({ newPatients: 0, oldPatients: 1 });
    expect(res.totalNewPatients).toBe(0);
    expect(res.totalOldPatients).toBe(1);
  });

  it('counts a patient once per day even with multiple appointments that day', () => {
    const res = buildDailyPatientStats(
      days,
      [
        { patientId: 3, day: '2026-11-02' },
        { patientId: 3, day: '2026-11-02' },
      ],
      new Map([[3, '2026-11-02']]),
    );
    expect(res.days[1]).toMatchObject({ newPatients: 1, oldPatients: 0, total: 1 });
  });

  it('mixes new and old patients on the same day', () => {
    const first = new Map([
      [1, '2026-11-02'],
      [2, '2026-10-01'],
      [3, '2026-11-01'],
    ]);
    const res = buildDailyPatientStats(
      days,
      [1, 2, 3].map((patientId) => ({ patientId, day: '2026-11-02' })),
      first,
    );
    expect(res.days[1]).toMatchObject({ newPatients: 1, oldPatients: 2, total: 3 });
  });

  it('returns zero rows for days without appointments and ignores out-of-range visits', () => {
    const res = buildDailyPatientStats(days, [{ patientId: 9, day: '2026-12-25' }], new Map([[9, '2026-12-25']]));
    expect(res.days).toHaveLength(3);
    expect(res.days.every((d) => d.total === 0)).toBe(true);
    expect(res.totalPatients).toBe(0);
  });
});
