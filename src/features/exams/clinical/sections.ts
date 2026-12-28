export type Values = Record<string, string>;
type Choices = Record<string, string>;
export type Field = {
  key: string;
  label: string;
  source?: string;
  kind?: 'date' | 'boolean' | 'memo' | 'number';
  options?: Choices;
  max?: number;
  min?: number;
  decimal?: boolean;
  when?: (values: Values) => boolean;
};
export type Section = { title: string; path: string; fields: Field[] };
const bool = (key: string, label: string, source = key): Field => ({ key, label, source, kind: 'boolean' });
const num = (key: string, label: string, max: number, decimal = false): Field => ({
  key,
  label,
  max,
  decimal,
  kind: 'number',
});
const detail = (key: string, source: string, parent: string, label = 'Ghi rõ'): Field => ({
  key,
  label,
  source,
  when: (v) => v[parent] === 'true',
});
const yesNo = { CO: 'Có', KHONG: 'Không', KHONG_RO: 'Không rõ' };
export const regimens = {
  without_medication: 'Không dùng thuốc',
  with_regular_medication: 'Dùng thuốc đều',
  with_irregular_medication: 'Dùng thuốc không đều',
};
export const diagnosisLabels: Choices = {
  CSU: 'Mày đay tự phát (CSU)',
  CIndU: 'Mày đay cảm ứng (CIndU)',
  'CSU + CIndU': 'CSU đồng mắc CIndU',
  'Phu mach don thuan': 'Phù mạch đơn thuần',
};
const hasInducible = (v: Values) => !!v.chan_doan_chinh?.includes('CIndU');
const historyPairs = [
  ['tuyen_giap', 'Bệnh tuyến giáp', 'thyroid_disease_history', 'thyroid_disease_details'],
  ['tu_mien', 'Bệnh tự miễn', 'autoimmune_disease_history', 'autoimmune_disease_details'],
  ['phan_ve', 'Phản vệ', 'anaphylaxis_history', 'anaphylaxis_history_details'],
  ['viem_nhiem_man', 'Viêm nhiễm mạn', 'chronic_infection_history', 'chronic_infection_history_details'],
  ['benh_khac', 'Bệnh khác', 'other_disease_history', 'other_disease_history_details'],
];
const history: Field[] = [
  { key: 'tien_su_co_dia', label: 'Tiền sử cơ địa', source: 'atopic_history', options: yesNo },
  ...[
    bool('co_dia_viem_da_co_dia', 'Viêm da cơ địa', 'atopic_dermatitis'),
    bool('co_dia_hen', 'Hen', 'asthma'),
    bool('co_dia_viem_mui_di_ung', 'Viêm mũi dị ứng', 'allergic_rhinitis'),
    bool('co_dia_khac', 'Cơ địa khác', 'other_atopic_condition'),
  ].map((f) => ({ ...f, when: (v: Values) => v.tien_su_co_dia === 'CO' })),
  detail('co_dia_khac_ghi_ro', 'other_atopic_condition_details', 'co_dia_khac'),
  { key: 'tien_su_di_ung', label: 'Tiền sử dị ứng', source: 'allergy_history', options: yesNo },
  ...[
    ['thuoc', 'Thuốc', 'drug_allergy'],
    ['thuc_an', 'Thức ăn', 'food_allergy'],
    ['di_nguyen_khac', 'Dị nguyên khác', 'other_allergen_allergy'],
  ].flatMap(([k, l, s]) => [
    { ...bool('di_ung_' + k, l, s), when: (v: Values) => v.tien_su_di_ung === 'CO' },
    detail('di_ung_' + k + '_ghi_ro', s + '_details', 'di_ung_' + k),
  ]),
  ...historyPairs.flatMap(([k, l, s, d]) => [
    bool('tien_su_' + k, l, s),
    detail('tien_su_' + k + '_ghi_ro', d, 'tien_su_' + k),
  ]),
];
const durations = {
  '<1 h': 'Dưới 1 giờ',
  '1-16 hrs': '1–16 giờ',
  '6-12': '6–12 giờ',
  '12-24': '12–24 giờ',
  '24-48': '24–48 giờ',
  '48-72': '48–72 giờ',
  '>72': 'Trên 72 giờ',
  'khong xuat hien': 'Không xuất hiện',
};
const findings: Field[] = [
  bool('hien_tai_co_san_phu', 'Hiện có sẩn phù', 'currently_has_wheals'),
  bool('uu_the_ngau_nhien', 'Mày đay tự phát chiếm ưu thế', 'spontaneous_urticaria_predominant'),
  {
    ...num('spontaneous_urticaria_duration_weeks', 'Thời gian tự phát (tuần)', 9999, true),
    when: (v) => v.uu_the_ngau_nhien === 'true',
  },
  bool('inducible_urticaria_predominant', 'Mày đay cảm ứng chiếm ưu thế'),
  {
    ...num('inducible_urticaria_duration_weeks', 'Thời gian cảm ứng (tuần)', 9999, true),
    when: (v) => v.inducible_urticaria_predominant === 'true',
  },
  bool('equivalent_urticaria_pattern', 'Hai thể tương đương'),
  bool('urticaria_pattern_unknown', 'Chưa xác định thể ưu thế'),
  { key: 'wheal_occurrence_context', label: 'Hoàn cảnh xuất hiện sẩn phù' },
  { key: 'wheal_locations', label: 'Vị trí sẩn phù' },
  { key: 'wheal_exacerbating_factors', label: 'Yếu tố làm nặng sẩn phù' },
  bool('trong_dot_co_phu_mach', 'Phù mạch trong đợt bệnh', 'angioedema_during_episode'),
  bool('hien_tai_co_phu_mach', 'Hiện có phù mạch', 'currently_has_angioedema'),
  ...[
    bool('phu_vi_tri_mat', 'Mi mắt', 'eyelid_swelling'),
    bool('phu_vi_tri_moi', 'Môi', 'lip_swelling'),
    bool('phu_vi_tri_luoi', 'Lưỡi', 'tongue_swelling'),
    bool('phu_vi_tri_thanh_quan', 'Thanh quản', 'laryngeal_swelling'),
    bool('hand_swelling', 'Bàn tay'),
    bool('foot_swelling', 'Bàn chân'),
    bool('phu_vi_tri_bo_phan_sinh_duc', 'Bộ phận sinh dục', 'genital_swelling'),
    bool('phu_vi_tri_khac', 'Vị trí khác', 'swelling_at_other_sites'),
    num('angioedema_episode_count', 'Số đợt phù mạch', 9999),
    num('severe_angioedema_hospitalization_count', 'Số lần nhập viện vì phù mạch', 9999),
    { key: 'angioedema_occurrence_context', label: 'Hoàn cảnh xuất hiện phù mạch' },
    bool('other_facial_swelling', 'Vùng mặt khác'),
    bool('angioedema_within_last_week', 'Có phù mạch trong tuần qua'),
    { key: 'angioedema_side', label: 'Bên phù mạch' },
    { key: 'onset_order_relative_to_wheals', label: 'Thứ tự xuất hiện so với sẩn phù' },
    { key: 'occurrence_interval', label: 'Khoảng cách giữa các lần xuất hiện' },
    {
      key: 'thoi_gian_ton_tai_phu_mach',
      options: durations,
      label: 'Thời gian phù khi không dùng thuốc',
      source: 'angioedema_duration_without_medication',
    },
    { key: 'angioedema_duration_with_medication', options: durations, label: 'Thời gian phù khi dùng thuốc' },
    { ...num('diem_aas7', 'AAS7 · /105', 105), source: 'aas7_score' },
  ].map((f) => ({
    ...f,
    when: (v: Values) => v.trong_dot_co_phu_mach === 'true' || v.hien_tai_co_phu_mach === 'true',
  })),
  detail('phu_vi_tri_khac_ghi_ro', 'other_swelling_site_details', 'phu_vi_tri_khac', 'Vị trí phù khác'),
  bool('other_organ_abnormalities', 'Bất thường cơ quan khác'),
  detail('other_organ_abnormality_details', 'other_organ_abnormality_details', 'other_organ_abnormalities'),
  { key: 'chan_doan_tai_kham', source: 'follow_up_diagnosis', label: 'Chẩn đoán tái khám', kind: 'memo' },
];
const resultOptions = { 'Duong tinh': 'Dương tính', 'Am tinh': 'Âm tính' };
const labOptions = { ...resultOptions, 'Chua lam': 'Chưa làm' };
export const sections: Record<string, Section> = {
  record: {
    title: 'Bệnh sử và gia đình',
    path: '/medical-records/',
    fields: [
      {
        key: 'thoi_diem_kham_lan_dau',
        label: 'Thời điểm khám lần đầu',
        kind: 'date',
        source: 'first_examination_at',
      },
      {
        key: 'ngay_bat_dau_dieu_tri_ngoai_tru',
        label: 'Bắt đầu điều trị ngoại trú',
        kind: 'date',
        source: 'outpatient_treatment_start_date',
      },
      {
        key: 'ngay_ket_thuc_dieu_tri_ngoai_tru',
        label: 'Kết thúc điều trị ngoại trú',
        kind: 'date',
        source: 'outpatient_treatment_end_date',
      },
      {
        key: 'ket_qua_dieu_tri_bao_hiem',
        label: 'Kết quả điều trị BHYT',
        options: {
          'Khoi benh': 'Khỏi bệnh',
          Do: 'Đỡ',
          'Khong do': 'Không đỡ',
          'Nang hon': 'Nặng hơn',
          Chet: 'Tử vong',
          'Bien chung': 'Biến chứng',
        },
        source: 'insurance_treatment_outcome',
      },
      { key: 'chan_doan_tuyen_truoc', source: 'referral_diagnosis', label: 'Chẩn đoán tuyến trước' },
      { key: 'chan_doan_ban_dau_phong_kham', source: 'initial_clinic_diagnosis', label: 'Chẩn đoán ban đầu' },
      {
        ...num('thoi_gian_khoi_phat_tuan', 'Thời gian từ khởi phát (tuần)', 9999),
        source: 'onset_duration_weeks',
      },
      bool('da_dieu_tri_truoc_kham', 'Đã điều trị trước lần khám', 'treated_before_first_visit'),
      {
        key: 'tien_su_gia_dinh',
        source: 'family_history',
        label: 'Tiền sử gia đình',
        options: { Co: 'Có', Khong: 'Không', 'Khong ro': 'Không rõ' },
      },
      {
        key: 'tien_su_gia_dinh_ghi_ro',
        source: 'family_history_details',
        label: 'Thành viên, bệnh lý và diễn biến',
        when: (v) => v.tien_su_gia_dinh === 'Co',
      },
    ],
  },
  labs: {
    title: 'Xét nghiệm tự miễn và cận lâm sàng',
    path: '/lab-results',
    fields: [
      {
        key: 'autologous_serum_skin_test_result',
        label: 'Test huyết thanh tự thân (ASST)',
        options: labOptions,
      },
      {
        ...num('asst_wheal_diameter_mm', 'Đường kính sẩn (mm)', 999, true),
        when: (v) => v.autologous_serum_skin_test_result === 'Duong tinh',
      },
      { key: 'anti_tpo_ige_result', label: 'IgE kháng TPO', options: labOptions },
      {
        key: 'basophil_activation_test_result',
        label: 'Hoạt hóa bạch cầu ái kiềm (BAT)',
        options: labOptions,
      },
      { key: 'anti_il24_ige_result', label: 'IgE kháng IL-24', options: labOptions },
      { key: 'ana_hep2_result', label: 'ANA HEp-2', options: resultOptions },
      ...Object.entries({
        wbc: 'WBC (G/L)',
        crp: 'CRP (mg/L)',
        total_ige: 'IgE toàn phần (IU/mL)',
        eosinophils: 'EO (G/L)',
        basophils: 'BA (G/L)',
        neutrophils: 'NEU (%)',
        lymphocytes: 'LYM (%)',
        platelets: 'Tiểu cầu (G/L)',
        anti_tpo: 'Anti-TPO (IU/mL)',
        tsh: 'TSH (mIU/L)',
        ft4: 'FT4 (pmol/L)',
        ft3: 'FT3 (pmol/L)',
        esr_1h: 'Máu lắng 1h (mm)',
        esr_2h: 'Máu lắng 2h (mm)',
        acute_tryptase: 'Tryptase cấp (µg/L)',
        baseline_tryptase: 'Tryptase nền (µg/L)',
      }).map(([k, l]) => num(k, l, 999999, true)),
      { key: 'thyroid_ultrasound', label: 'Siêu âm tuyến giáp' },
      { key: 'other_tests', label: 'Xét nghiệm khác' },
      { key: 'other_lab_notes', label: 'Ghi chú', kind: 'memo' },
    ],
  },
  activity: {
    title: 'Mức độ hoạt động bệnh',
    path: '/activity-assessments',
    fields: [
      bool('has_seven_days_data', 'Đủ dữ liệu 7 ngày'),
      ...Object.entries(regimens).flatMap(([k, l]) => [
        num('hss7_wheal_' + k, l + ' · HSS7 /21', 21),
        num('iss7_itch_' + k, l + ' · ISS7 /21', 21),
      ]),
      { key: 'notes', label: 'Ghi chú đánh giá', kind: 'memo' },
    ],
  },
  proms: {
    title: 'Kiểm soát bệnh và chất lượng cuộc sống',
    path: '/proms',
    fields: [
      num('uct_score', 'UCT · /16', 16),
      num('aect_score', 'AECT · /16', 16),
      num('dlqi_score', 'DLQI · /30', 30),
      num('cu_q2ol_score', 'CU-Q2oL', 999.99, true),
    ],
  },
  episodes: {
    title: 'Các đợt bệnh trước',
    path: '/previous-episodes',
    fields: [
      bool('had_similar_previous_episodes', 'Đã từng có đợt bệnh tương tự'),
      ...(
        [
          num('age_at_onset', 'Tuổi khởi phát', 130),
          num('previous_episode_count', 'Số đợt trước', 9999),
          {
            key: 'episode_course',
            label: 'Kiểu diễn tiến',
            options: { 'Liên tục': 'Liên tục', 'Từng đợt': 'Từng đợt', 'Không rõ': 'Không rõ' },
          },
          bool('wheal_manifestation', 'Sẩn phù'),
          bool('angioedema_manifestation', 'Phù mạch'),
          { key: 'other_manifestation_details', label: 'Biểu hiện khác' },
          {
            key: 'previous_hospitalization',
            label: 'Đã từng cấp cứu hoặc nhập viện',
            options: { Có: 'Có', Không: 'Không', 'Không rõ': 'Không rõ' },
          },
          {
            ...num('hospitalization_count', 'Số lần nhập viện', 9999),
            min: 1,
            when: (v) => v.previous_hospitalization === 'Có',
          },
          num('time_since_last_episode', 'Thời gian từ đợt gần nhất', 99999, true),
          { key: 'previous_episode_course', label: 'Diễn biến các đợt trước', kind: 'memo' },
        ] satisfies Field[]
      ).map((field: Field) => ({
        ...field,
        when: (v: Values) => v.had_similar_previous_episodes === 'true' && (!field.when || field.when(v)),
      })),
    ],
  },
  history: { title: 'Tiền sử bản thân', path: '/self-history', fields: history },
  findings: { title: 'Khám thực thể', path: '/chronic-exam-findings', fields: findings },
  diagnosis: {
    title: 'Chẩn đoán xác định',
    path: '/chronic-diagnosis',
    fields: [
      {
        key: 'chan_doan_chinh',
        source: 'primary_diagnosis',
        label: 'Chẩn đoán chính',
        options: diagnosisLabels,
      },
      {
        key: 'phan_nhom_csu',
        source: 'csu_subtype',
        label: 'Phân nhóm CSU',
        when: (v) => !!v.chan_doan_chinh?.includes('CSU'),
        options: {
          'CSU Type I': 'Type I',
          'CSU Type IIb': 'Type IIb',
          'Chong lap Type I + Type IIb': 'Chồng lấp Type I + Type IIb',
          'Khong xac dinh': 'Không xác định',
        },
      },
      ...[
        bool('chung_da_ve_noi', 'Chứng da vẽ nổi', 'dermographism'),
        bool('may_day_cholinergic', 'Cholinergic', 'cholinergic_urticaria'),
        bool('may_day_do_lanh', 'Do lạnh', 'cold_urticaria'),
        bool('may_day_adrenergic', 'Adrenergic', 'adrenergic_urticaria'),
        bool('may_day_do_nuoc', 'Do nước', 'aquagenic_urticaria'),
        bool('may_day_do_anh_sang', 'Do ánh sáng', 'solar_urticaria'),
        bool('may_day_cam_ung_khac', 'Cảm ứng khác', 'other_inducible_urticaria'),
      ].map((f) => ({ ...f, when: hasInducible })),
      detail('may_day_cam_ung_khac_ghi_ro', 'other_inducible_urticaria_details', 'may_day_cam_ung_khac'),
      {
        key: 'bieu_hien_qua_trinh_benh',
        source: 'disease_course_manifestation',
        label: 'Biểu hiện trong quá trình bệnh',
        options: {
          'Chi san phu': 'Chỉ sẩn phù',
          'Chi phu mach': 'Chỉ phù mạch',
          'San phu + phu mach': 'Sẩn phù và phù mạch',
        },
      },
    ],
  },
  visit: {
    title: 'Thông tin lần khám',
    path: '/exams/',
    fields: [
      { key: 'exam_date', label: 'Ngày khám', kind: 'date' },
      {
        key: 'status',
        label: 'Trạng thái phiên khám',
        options: { draft: 'Đang khám (nháp)', completed: 'Đã hoàn tất' },
      },
      bool('serum_sample_collected', 'Lưu huyết thanh'),
      bool('has_fever', 'Có sốt'),
      {
        ...num('fever_temperature_c', 'Nhiệt độ (°C)', 45, true),
        min: 30,
        when: (v) => v.has_fever === 'true',
      },
      { key: 'follow_up_date', label: 'Hẹn tái khám', kind: 'date' },
      { key: 'visit_summary', label: 'Tóm tắt buổi khám', kind: 'memo' },
      { key: 'next_visit_plan', label: 'Hướng xử trí lần sau', kind: 'memo' },
      { key: 'instructions', label: 'Dặn dò bệnh nhân', kind: 'memo' },
    ],
  },
  acute_findings: {
    title: 'Khám thực thể (Cấp tính)',
    path: '/acute-exam-findings',
    fields: [
      bool('co_san_phu', 'Hiện tại có sẩn phù', 'has_wheals'),
      bool('trieu_chung_da_niem_mac', 'Triệu chứng da & niêm mạc'),
      {
        key: 'trieu_chung_da_ghi_ro',
        source: 'skin_symptoms',
        label: 'Mô tả triệu chứng da & niêm mạc',
        kind: 'memo',
        when: (v) => v.trieu_chung_da_niem_mac === 'true',
      },
      bool('trieu_chung_ho_hap', 'Triệu chứng hô hấp'),
      {
        key: 'trieu_chung_ho_hap_ghi_ro',
        source: 'respiratory_symptoms',
        label: 'Mô tả triệu chứng hô hấp',
        when: (v) => v.trieu_chung_ho_hap === 'true',
      },
      {
        key: 'respiratory_symptoms_vs_usual',
        label: 'Hô hấp so với thường ngày',
        when: (v) => v.trieu_chung_ho_hap === 'true',
      },
      bool('trieu_chung_tuan_hoan', 'Triệu chứng tuần hoàn'),
      {
        key: 'trieu_chung_tuan_hoan_ghi_ro',
        source: 'cardiovascular_symptoms',
        label: 'Mô tả triệu chứng tuần hoàn',
        when: (v) => v.trieu_chung_tuan_hoan === 'true',
      },
      {
        key: 'cardiovascular_symptoms_vs_usual',
        label: 'Tuần hoàn so với thường ngày',
        when: (v) => v.trieu_chung_tuan_hoan === 'true',
      },
      bool('trieu_chung_tieu_hoa', 'Triệu chứng tiêu hóa'),
      {
        key: 'trieu_chung_tieu_hoa_ghi_ro',
        source: 'gastrointestinal_symptoms',
        label: 'Mô tả triệu chứng tiêu hóa',
        when: (v) => v.trieu_chung_tieu_hoa === 'true',
      },
      {
        ...num('so_lan_non', 'Số lần nôn', 100),
        source: 'vomiting_count',
        when: (v) => v.trieu_chung_tieu_hoa === 'true',
      },
      {
        key: 'gastrointestinal_symptoms_vs_usual',
        label: 'Tiêu hóa so với thường ngày',
        when: (v) => v.trieu_chung_tieu_hoa === 'true',
      },
      { key: 'trieu_chung_khac', label: 'Triệu chứng khác', kind: 'memo' },
    ],
  },
  acute_diagnosis: {
    title: 'Chẩn đoán cấp tính',
    path: '/acute-diagnosis',
    fields: [
      bool('nhap_vien', 'Cần nhập viện', 'hospitalized'),
      bool('cd_soc_phan_ve', 'Sốc phản vệ', 'diagnosed_anaphylactic_shock'),
      bool('cd_phan_ve', 'Phản vệ', 'diagnosed_anaphylaxis'),
      bool('cd_may_day_cap_nang', 'Mày đay cấp nặng', 'diagnosed_severe_acute_urticaria'),
      bool('cd_may_day_cap_thong_thuong', 'Mày đay cấp thông thường', 'diagnosed_common_acute_urticaria'),
      bool('co_nghi_ngo_dot_nay', 'Có yếu tố nghi ngờ đợt này', 'suspected_trigger_this_episode'),
      {
        key: 'nhom_yeu_to_nghi_ngo',
        source: 'suspected_trigger_group',
        label: 'Nhóm yếu tố nghi ngờ',
        when: (v) => v.co_nghi_ngo_dot_nay === 'true',
      },
      {
        key: 'ten_yeu_to_nghi_ngo',
        source: 'suspected_trigger_name',
        label: 'Tên yếu tố nghi ngờ',
        when: (v) => v.co_nghi_ngo_dot_nay === 'true',
      },
      bool('da_dieu_tri_benh_dot_nay', 'Đã điều trị đợt này trước khám', 'treated_for_current_episode'),
      { ...num('tuoi_lan_dau_bi_benh', 'Tuổi lần đầu bị bệnh', 130), source: 'age_at_first_onset' },
      {
        ...num('so_lan_may_day_cap_truoc', 'Số đợt mày đay cấp trước', 999),
        source: 'previous_acute_urticaria_episode_count',
      },
      { key: 'benh_phu', source: 'comorbid_conditions', label: 'Bệnh phụ kèm theo', kind: 'memo' },
    ],
  },
  allergy: {
    title: 'Bối cảnh dị ứng',
    path: '/allergy-context',
    fields: [
      { key: 'suspected_food', label: 'Thức ăn nghi ngờ' },
      num('food_exposure_duration', 'Thời gian tiếp xúc thức ăn (giờ)', 9999, true),
      bool('previous_food_reaction', 'Đã từng phản ứng thức ăn trước đây'),
      { key: 'food_history_details', label: 'Chi tiết dị ứng thức ăn', kind: 'memo' },
      { key: 'suspected_medication', label: 'Thuốc nghi ngờ' },
      num('medication_exposure_duration', 'Thời gian dùng thuốc (giờ)', 9999, true),
      bool('previous_medication_reaction', 'Đã từng phản ứng thuốc trước đây'),
      { key: 'medication_history_details', label: 'Chi tiết dị ứng thuốc', kind: 'memo' },
      { key: 'suspected_insect', label: 'Côn trùng nghi ngờ' },
      { key: 'other_suspected_trigger', label: 'Yếu tố nghi ngờ khác', kind: 'memo' },
    ],
  },
  infection: {
    title: 'Tình trạng nhiễm trùng',
    path: '/infection-status',
    fields: [
      bool('cough', 'Ho'),
      bool('sore_throat', 'Đau họng'),
      bool('sneezing', 'Hắt hơi'),
      bool('runny_nose', 'Chảy nước mũi'),
      num('respiratory_symptom_duration', 'Thời gian triệu chứng hô hấp (ngày)', 999, true),
      bool('painful_urination', 'Tiểu buốt'),
      bool('burning_urination', 'Tiểu rắt'),
      bool('acne', 'Mụn nhọt'),
      bool('skin_abscess', 'Áp xe da'),
      { key: 'other_infection_details', label: 'Chi tiết nhiễm trùng khác', kind: 'memo' },
    ],
  },
};

export function visibleValues(section: Section, values: Values) {
  const result = { ...values };
  for (const f of section.fields) if (f.when && !f.when(result)) delete result[f.key];
  return result;
}

export function serialize(section: Section, values: Values) {
  const v = visibleValues(section, values);
  const body: Record<string, unknown> = {};
  for (const f of section.fields) {
    const raw = v[f.key]?.trim();
    if (!raw) {
      if (
        f.when &&
        f.when(v) &&
        (f.key.endsWith('_ghi_ro') ||
          f.key === 'fever_temperature_c' ||
          f.key === 'other_organ_abnormality_details')
      )
        throw new Error('Vui lòng nhập ' + f.label.toLowerCase() + '.');
      continue;
    }
    if (f.kind === 'number') {
      const n = Number(raw.replace(',', '.'));
      if (
        !/^\d+([.,]\d{1,2})?$/.test(raw) ||
        (!f.decimal && !Number.isInteger(n)) ||
        n < (f.min ?? 0) ||
        n > f.max!
      )
        throw new Error(f.label + ' cần nằm trong khoảng ' + (f.min ?? 0) + '–' + f.max + '.');
      body[f.key] = n;
    } else body[f.key] = f.kind === 'boolean' ? raw === 'true' : raw;
  }
  if (
    v.ngay_ket_thuc_dieu_tri_ngoai_tru &&
    v.ngay_bat_dau_dieu_tri_ngoai_tru &&
    v.ngay_ket_thuc_dieu_tri_ngoai_tru < v.ngay_bat_dau_dieu_tri_ngoai_tru
  )
    throw new Error('Ngày kết thúc không được trước ngày bắt đầu điều trị.');
  if (v.follow_up_date && v.exam_date && v.follow_up_date < v.exam_date)
    throw new Error('Ngày hẹn không được trước ngày khám.');
  for (const k of Object.keys(regimens)) {
    const h = body['hss7_wheal_' + k],
      i = body['iss7_itch_' + k];
    if ((h == null) !== (i == null)) throw new Error('Nhập đủ HSS7 và ISS7 cho cùng một nhóm dùng thuốc.');
    if (typeof h === 'number' && typeof i === 'number') body['uas7_total_' + k] = h + i;
  }
  return body;
}
