import { ApiError } from '@/core/api';
import { canEditClinicalRecord, session } from '@/core/auth';
import { templatesApi } from '@/features/dynamic-form';
import { mediaApi } from '@/features/media';
import { recordsApi } from '@/features/medical-records';
import type { PickedImage } from '@/shared/form';
import type { AnswerInput } from '@/shared/types/clinical-form';

import {
  ACUTE_TEMPLATE_CODE,
  buildAcuteTemplateAnswers,
  chronicSubgroupToPrimaryDiagnosis,
} from '../rules/acuteTemplateAnswers';
import {
  buildChronicTemplateAnswers,
  CHRONIC_TEMPLATE_CODE,
} from '../rules/chronicTemplateAnswers';
import { allergyContext, allergyHistory, asOptionalBoolean, chronicHistory, familyHistory, positiveDetail, triState } from '../rules/riskRules';
import type { PatientIntakeDraft } from '../types';

export type IntakeSubmitResult = {
  recordId: number;
  updatedExisting: boolean;
  missing: string[];
};

export class IntakeRecordConflictError extends Error {
  readonly existingRecordId?: number;
  readonly existingStatus?: string;

  constructor(message: string, options?: { existingRecordId?: number; existingStatus?: string }) {
    super(message);
    this.name = 'IntakeRecordConflictError';
    this.existingRecordId = options?.existingRecordId;
    this.existingStatus = options?.existingStatus;
  }
}

async function savePatientTemplateIntake({
  patientId,
  recordType,
  templateCode,
  buildAnswers,
  missing,
}: {
  patientId: number;
  recordType: 'CAP' | 'MAN';
  templateCode: string;
  buildAnswers: (template: Awaited<ReturnType<typeof templatesApi.getDetail>>) => AnswerInput[];
  missing: Set<string>;
}): Promise<{ recordId: number; updatedExisting: boolean; templateLoaded: boolean }> {
  let templateLoaded = false;
  let answers: AnswerInput[] = [];

  // Tách riêng bước tải template khỏi recordsApi.create để lỗi nghiệp vụ (VD 1005) không bao giờ gọi create rỗng lần 2.
  try {
    const template = await templatesApi.getDetail(templateCode);
    answers = buildAnswers(template);
    templateLoaded = true;
  } catch {
    missing.add(`mẫu tự khai ${templateCode}`);
  }

  try {
    const created = await recordsApi.create({
      patient_id: patientId,
      loai_benh_an: recordType,
      ...(templateLoaded ? { template_id: templateCode } : {}),
      answers,
    });
    return { recordId: created.medical_record_id, updatedExisting: false, templateLoaded };
  } catch (error) {
    if (!(error instanceof ApiError && error.code === '1005')) {
      throw error;
    }

    // Xử lý xung đột 1005: bệnh nhân đã có hồ sơ đang hoạt động trên hệ thống.
    const history = await recordsApi.history(patientId, 1, 20).catch(() => ({ items: [], total: 0 }));
    const editableExisting = history.items.find(
      (item) =>
        (item.status === 'pending' || item.status === 'draft') &&
        item.record_type === recordType &&
        (!templateLoaded || !item.template_id || item.template_id === templateCode),
    );

    if (editableExisting) {
      if (answers.length > 0) {
        await recordsApi.saveAnswers(editableExisting.medical_record_id, answers);
      }
      return {
        recordId: editableExisting.medical_record_id,
        updatedExisting: true,
        templateLoaded,
      };
    }

    const activeOther = history.items.find(
      (item) =>
        item.status === 'in_progress' || item.status === 'pending' || item.status === 'draft',
    );
    throw new IntakeRecordConflictError(
      activeOther?.status === 'in_progress'
        ? 'Bạn đang có một hồ sơ bệnh án được bác sĩ tiếp nhận khám. Hệ thống sẽ đưa bạn về Trang chủ để theo dõi hồ sơ hiện tại.'
        : 'Bạn đang có một hồ sơ bệnh án chưa hoàn tất trên hệ thống. Hệ thống sẽ đưa bạn về Trang chủ để xem hồ sơ hiện tại.',
      {
        existingRecordId: activeOther?.medical_record_id,
        existingStatus: activeOther?.status,
      },
    );
  }
}

async function uploadImagesSafe(
  recordId: number,
  photos: PickedImage[],
  category: string,
  missing: Set<string>,
  attachToQuestionId?: string,
) {
  let answerId: number | null = null;
  if (attachToQuestionId && photos.length > 0) {
    try {
      const answers = await recordsApi.answers(recordId);
      answerId = answers.find((a) => a.question_id === attachToQuestionId)?.id ?? null;
    } catch {
      answerId = null;
    }
  }

  for (const photo of photos) {
    try {
      const uploaded = await mediaApi.upload(
        {
          uri: photo.uri,
          name: photo.name,
          mimeType: photo.mimeType,
          size: photo.size,
        },
        {
          medical_record_id: recordId,
          category,
        },
      );
      if (answerId && uploaded.id) {
        await mediaApi
          .attach({ answer_id: answerId, attachment_id: uploaded.id })
          .catch(() => {});
      }
    } catch {
      missing.add(category === 'medication_pack' ? 'ảnh thuốc' : 'ảnh tổn thương');
    }
  }
}

function canWriteClinicalSections(): boolean {
  const auth = session.getState();
  if (auth.status !== 'signedIn') return false;
  return canEditClinicalRecord(auth.user.role_id, auth.user.role_name);
}

export async function submitAcuteIntake(
  patientId: number,
  draft: PatientIntakeDraft,
): Promise<IntakeSubmitResult> {
  const missing = new Set<string>();
  const { acute, risk, classify } = draft;
  const allowClinical = canWriteClinicalSections();

  // Bệnh nhân tự khai qua FormRecordController với template chuẩn `CAP_TU_KHAI`.
  if (!allowClinical) {
    const { recordId, updatedExisting, templateLoaded } = await savePatientTemplateIntake({
      patientId,
      recordType: 'CAP',
      templateCode: ACUTE_TEMPLATE_CODE,
      buildAnswers: (template) => buildAcuteTemplateAnswers(template, draft),
      missing,
    });

    if (classify.photos.length > 0) {
      await uploadImagesSafe(
        recordId,
        classify.photos,
        'lesion_intake',
        missing,
        templateLoaded ? 'CAP_A2_ANH' : undefined,
      );
    }
    return { recordId, updatedExisting, missing: [...missing] };
  }

  // Luồng Bác sĩ / Admin: giữ nguyên ghi trực tiếp các bảng lâm sàng chi tiết.
  const created = await recordsApi.create({
    patient_id: patientId,
    loai_benh_an: 'CAP',
    onset_duration_weeks: classify.over6Weeks ? 6 : 1,
    ...familyHistory(acute.familyHistoryHas, acute.familyHistoryDetail),
    treated_before_first_visit: acute.treatmentBeforeVisit === 'yes',
  });

  const recordId = created.medical_record_id;
  const jobs: Promise<unknown>[] = [];

  jobs.push(
    recordsApi
      .upsertAllergyContext({
        record_id: recordId,
        ...allergyContext(risk.allergen),
      })
      .catch(() => missing.add('dị nguyên')),
  );

  jobs.push(
    recordsApi
      .upsertSelfHistory({
        record_id: recordId,
        co_dia_hen: risk.comorbidities.includes('asthma') || undefined,
        co_dia_viem_mui_di_ung: risk.comorbidities.includes('allergic_rhinitis') || undefined,
        co_dia_viem_da_co_dia: risk.comorbidities.includes('atopic_dermatitis') || undefined,
        tien_su_co_dia: risk.comorbidities.some((item) =>
          ['asthma', 'allergic_rhinitis', 'atopic_dermatitis'].includes(item)) ? 'CO' : undefined,
        ...allergyHistory(chronicHistory(risk)),
      })
      .catch(() => missing.add('tiền sử')),
  );

  const respInf = acute.infections.respiratory;
  const urinInf = acute.infections.urinary;
  const skinInf = acute.infections.skin;
  if (respInf || urinInf || skinInf || acute.infectionOtherDetail.trim()) {
    jobs.push(
      recordsApi
        .upsertInfectionStatus({
          record_id: recordId,
          cough: respInf?.relation && respInf.relation !== 'none' ? true : undefined,
          painful_urination: urinInf?.relation && urinInf.relation !== 'none' ? true : undefined,
          acne: skinInf?.relation && skinInf.relation !== 'none' ? true : undefined,
          other_infection_details: acute.infectionOtherDetail.trim() || undefined,
        })
        .catch(() => missing.add('nhiễm trùng')),
    );
  }

  await Promise.all(jobs);
  if (classify.photos.length > 0) {
    await uploadImagesSafe(recordId, classify.photos, 'lesion_intake', missing);
  }

  return { recordId, updatedExisting: false, missing: [...missing] };
}

export async function submitChronicIntake(
  patientId: number,
  draft: PatientIntakeDraft,
): Promise<IntakeSubmitResult> {
  const missing = new Set<string>();
  const { chronic, risk, classify } = draft;
  const allowClinical = canWriteClinicalSections();
  const manifestation = chronic.b2Manifestation ?? classify.lesionKind;
  const lesionPhotoQuestionId = manifestation === 'angioedema' ? 'MAN_B4_ANH' : 'MAN_B3_ANH';

  // Bệnh nhân tự khai qua FormRecordController với template chuẩn `MAN_TU_KHAI` (71 câu B.1–B.8 + S.*).
  if (!allowClinical) {
    const { recordId, updatedExisting, templateLoaded } = await savePatientTemplateIntake({
      patientId,
      recordType: 'MAN',
      templateCode: CHRONIC_TEMPLATE_CODE,
      buildAnswers: (template) => buildChronicTemplateAnswers(template, draft),
      missing,
    });

    const photosToUpload = [
      ...classify.photos,
      ...(!chronic.b3ReuseStep2Photo ? chronic.b3NewPhotos : []),
    ];
    if (photosToUpload.length > 0) {
      await uploadImagesSafe(
        recordId,
        photosToUpload,
        'lesion_intake',
        missing,
        templateLoaded ? lesionPhotoQuestionId : undefined,
      );
    }
    const medPhotos = chronic.b6Drugs
      .map((d) => d.photo)
      .filter((p): p is PickedImage => Boolean(p));
    if (medPhotos.length > 0) {
      await uploadImagesSafe(
        recordId,
        medPhotos,
        'medication_pack',
        missing,
        templateLoaded ? 'MAN_B6_ANH_THUOC' : undefined,
      );
    }
    return { recordId, updatedExisting, missing: [...missing] };
  }

  // Luồng Bác sĩ / Admin: giữ nguyên ghi trực tiếp các bảng lâm sàng chi tiết.
  const familyMembersText = chronic.b8FamilyMembers
    .map((m) => [m.relation, m.condition, m.note].filter((x) => x.trim()).join(' - '))
    .filter(Boolean)
    .join('; ');

  const created = await recordsApi.create({
    patient_id: patientId,
    loai_benh_an: 'MAN',
    referral_diagnosis: chronic.b1PrevDiagnosis.trim() || undefined,
    initial_clinic_diagnosis: chronic.b1ClinicInitialDiagnosis.trim() || undefined,
    onset_duration_weeks: chronic.b2DurationWeeks || 6,
    ...familyHistory(chronic.b8FamilyHas, familyMembersText),
    treated_before_first_visit: chronic.b6TreatedBefore === 'yes',
  });

  const recordId = created.medical_record_id;
  const jobs: Promise<unknown>[] = [];

  jobs.push(
    recordsApi
      .upsertAllergyContext({
        record_id: recordId,
        ...allergyContext(risk.allergen),
      })
      .catch(() => missing.add('dị nguyên')),
  );

  jobs.push(
    recordsApi
      .upsertSelfHistory({
        record_id: recordId,
        tien_su_co_dia: triState(chronic.b7Atopic),
        ...(chronic.b7Atopic === 'no' || chronic.b7Atopic === 'unknown' ? {} : {
          co_dia_hen: risk.comorbidities.includes('asthma') || undefined,
          co_dia_viem_mui_di_ung: risk.comorbidities.includes('allergic_rhinitis') || undefined,
          co_dia_viem_da_co_dia: risk.comorbidities.includes('atopic_dermatitis') || undefined,
        }),
        ...allergyHistory(chronic),
        tien_su_tuyen_giap: asOptionalBoolean(chronic.b7Thyroid),
        tien_su_tuyen_giap_ghi_ro: positiveDetail(chronic.b7Thyroid, chronic.b7ThyroidDetail),
        tien_su_tu_mien: asOptionalBoolean(chronic.b7Autoimmune),
        tien_su_tu_mien_ghi_ro: positiveDetail(chronic.b7Autoimmune, chronic.b7AutoimmuneDetail),
        tien_su_viem_nhiem_man: asOptionalBoolean(chronic.b7ChronicInfection),
        tien_su_viem_nhiem_man_ghi_ro: positiveDetail(chronic.b7ChronicInfection, chronic.b7ChronicInfectionDetail),
        tien_su_benh_khac: asOptionalBoolean(chronic.b7OtherDisease),
        tien_su_benh_khac_ghi_ro: positiveDetail(chronic.b7OtherDisease, chronic.b7OtherDiseaseDetail),
      })
      .catch(() => missing.add('tiền sử')),
  );

  if (chronic.b5HadPreviousEpisodes !== null) {
    const lesion = chronic.b2Manifestation ?? classify.lesionKind;
    jobs.push(
      recordsApi
        .upsertPreviousEpisodes({
          record_id: recordId,
          had_similar_previous_episodes: chronic.b5HadPreviousEpisodes === 'yes',
          age_at_onset: chronic.b5AgeAtOnset ?? undefined,
          previous_episode_count: chronic.b5PreviousCount ?? undefined,
          episode_course:
            chronic.b5Course === 'continuous'
              ? 'Liên tục'
              : chronic.b5Course === 'intermittent'
                ? 'Từng đợt'
                : undefined,
          wheal_manifestation: lesion === 'wheal' || lesion === 'both' || undefined,
          angioedema_manifestation: lesion === 'angioedema' || lesion === 'both' || undefined,
          previous_hospitalization:
            chronic.b5Hospitalized === 'yes'
              ? 'Có'
              : chronic.b5Hospitalized === 'no'
                ? 'Không'
                : undefined,
          hospitalization_count: Number(chronic.b5HospitalizedCount) || undefined,
          previous_episode_course: chronic.b5Notes.trim() || undefined,
        })
        .catch(() => missing.add('đợt bệnh trước')),
    );
  }

  jobs.push(
    recordsApi
      .upsertChronicDiagnosis({
        record_id: recordId,
        chan_doan_chinh: chronicSubgroupToPrimaryDiagnosis(chronic.subgroup),
      })
      .catch(() => missing.add('phân nhóm mạn tính')),
  );

  await Promise.all(jobs);

  const photosToUpload = [
    ...classify.photos,
    ...(!chronic.b3ReuseStep2Photo ? chronic.b3NewPhotos : []),
  ];
  if (photosToUpload.length > 0) {
    await uploadImagesSafe(recordId, photosToUpload, 'lesion_intake', missing);
  }
  const medPhotos = chronic.b6Drugs
    .map((d) => d.photo)
    .filter((p): p is PickedImage => Boolean(p));
  if (medPhotos.length > 0) {
    await uploadImagesSafe(recordId, medPhotos, 'medication_pack', missing);
  }

  return { recordId, updatedExisting: false, missing: [...missing] };
}
