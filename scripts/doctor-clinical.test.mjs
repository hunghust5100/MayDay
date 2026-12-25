import assert from 'node:assert/strict';
import test from 'node:test';
import { regimens, sections, serialize } from '../src/features/exams/clinical/sections.ts';

test('UAS7 pairs are independent, including zero and maximum scores', () => {
  for (const group of Object.keys(regimens)) {
    const h = 'hss7_wheal_' + group;
    const i = 'iss7_itch_' + group;
    for (const value of [0, 21]) {
      const data = serialize(sections.activity, { [h]: String(value), [i]: String(value) });
      assert.equal(data['uas7_total_' + group], 2 * value);
    }
    assert.throws(() => serialize(sections.activity, { [i]: '2' }));
    for (const bad of ['-1', '22', '2.3', 'abc']) {
      assert.throws(() => serialize(sections.activity, { [h]: bad, [i]: '2' }));
    }
  }
});

test('Conditional findings and diagnosis do not submit hidden answers', () => {
  assert.deepEqual(
    serialize(sections.diagnosis, {
      chan_doan_chinh: 'CSU',
      may_day_cam_ung_khac: 'true',
      may_day_cam_ung_khac_ghi_ro: 'test',
    }),
    { chan_doan_chinh: 'CSU' },
  );
  assert.throws(() =>
    serialize(sections.diagnosis, {
      chan_doan_chinh: 'CSU + CIndU',
      may_day_cam_ung_khac: 'true',
    }),
  );
  assert.deepEqual(
    serialize(sections.history, {
      tien_su_di_ung: 'KHONG',
      di_ung_thuoc: 'true',
      di_ung_thuoc_ghi_ro: 'test',
    }),
    { tien_su_di_ung: 'KHONG' },
  );
  assert.throws(() => serialize(sections.findings, { trong_dot_co_phu_mach: 'true', diem_aas7: '106' }));
});

test('Lab decimals, ASST and PROM limits', () => {
  assert.deepEqual(
    serialize(sections.labs, {
      autologous_serum_skin_test_result: 'Am tinh',
      asst_wheal_diameter_mm: '4',
      crp: '1,5',
    }),
    { autologous_serum_skin_test_result: 'Am tinh', crp: 1.5 },
  );
  for (const field of ['uct_score', 'aect_score', 'dlqi_score']) {
    assert.throws(() => serialize(sections.proms, { [field]: '31' }));
  }
});

test('Do not accept a follow-up before the visit or incomplete temperature data', () => {
  assert.throws(() => serialize(sections.visit, { exam_date: '2026-12-01', follow_up_date: '2026-11-30' }));
  assert.throws(() => serialize(sections.visit, { has_fever: 'true' }));
  assert.deepEqual(serialize(sections.visit, { has_fever: 'false', fever_temperature_c: '39' }), {
    has_fever: false,
  });
});
