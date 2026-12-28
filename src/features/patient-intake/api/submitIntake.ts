import { canEditClinicalRecord, session } from '@/core/auth';
import { templatesApi } from '@/features/dynamic-form';
import { mediaApi } from '@/features/media';
import { recordsApi } from '@/features/medical-records';
import type { PickedImage } from '@/shared/form';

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
): Promise<{ recordId: number; missing: string[] }> {
  const missing = new Set<string>();
  const { acute, risk, classify } = draft;
  const allowClinical = canWriteClinicalSections();

  // Bệnh nhân tự khai qua FormRecordController với template chuẩn `CAP_TU_KHAI`.
  let templateLoaded = false;
  let recordId = 0;

  if (!allowClinical) {
    try {
      const template = await templatesApi.getDetail(ACUTE_TEMPLATE_CODE);
      const answers = buildAcuteTemplateAnswers(template, draft);
      const created = await recordsApi.create({
        patient_id: patientId,
        loai_benh_an: 'CAP',
        template_id: ACUTE_TEMPLATE_CODE,
        answers,
      });
      recordId = created.medical_record_id;
      templateLoaded = true;
    } catch {
      const created = await recordsApi.create({
        patient_id: patientId,
        loai_benh_an: 'CAP',
        answers: [],
      });
      recordId = created.medical_record_id;
      missing.add('mẫu tự khai CAP_TU_KHAI');
    }

    if (classify.photos.length > 0) {
      await uploadImagesSafe(
        recordId,
        classify.photos,
        'lesion_intake',
        missing,
        templateLoaded ? 'CAP_A2_ANH' : undefined,
      );
    }
    return { recordId, missing: [...missing] };
  }

  // Luồng Bác sĩ / Admin: giữ nguyên ghi trực tiếp các bảng lâm sàng chi tiết.
  const created = await recordsApi.create({
    patient_id: patientId,
    loai_benh_an: 'CAP',
    onset_duration_weeks: classify.over6Weeks ? 6 : 1,
    ...familyHistory(acute.familyHistoryHas, acute.familyHistoryDetail),
    treated_before_first_visit: acute.treatmentBeforeVisit === 'yes',
  });

  recordId = created.medical_record_id;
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

  return { recordId, missing: [...missing] };
}

export async function submitChronicIntake(
  patientId: number,
  draft: PatientIntakeDraft,
): Promise<{ recordId: number; missing: string[] }> {
  const missing = new Set<string>();
  const { chronic, risk, classify } = draft;
  const allowClinical = canWriteClinicalSections();
  const manifestation = chronic.b2Manifestation ?? classify.lesionKind;
  const lesionPhotoQuestionId = manifestation === 'angioedema' ? 'MAN_B4_ANH' : 'MAN_B3_ANH';

  // Bệnh nhân tự khai qua FormRecordController với template chuẩn `MAN_TU_KHAI` (71 câu B.1–B.8 + S.*).
  if (!allowClinical) {
    let templateLoaded = false;
    let recordId = 0;

    try {
      const template = await templatesApi.getDetail(CHRONIC_TEMPLATE_CODE);
      const answers = buildChronicTemplateAnswers(template, draft);
      const created = await recordsApi.create({
        patient_id: patientId,
        loai_benh_an: 'MAN',
        template_id: CHRONIC_TEMPLATE_CODE,
        answers,
      });
      recordId = created.medical_record_id;
      templateLoaded = true;
    } catch {
      const created = await recordsApi.create({
        patient_id: patientId,
        loai_benh_an: 'MAN',
        answers: [],
      });
      recordId = created.medical_record_id;
      missing.add('mẫu tự khai MAN_TU_KHAI');
    }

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
    return { recordId, missing: [...missing] };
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

  return { recordId, missing: [...missing] };
}
