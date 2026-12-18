import { mediaApi } from '@/features/media';
import { recordsApi } from '@/features/medical-records';
import type { PickedImage } from '@/shared/form';

import { evaluateRiskScreen } from '../rules/riskRules';
import type { PatientIntakeDraft } from '../types';

async function uploadImagesSafe(recordId: number, photos: PickedImage[], category: string) {
  for (const photo of photos) {
    try {
      await mediaApi.upload(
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
    } catch {
      // Best-effort upload so temporary attachment failure does not discard clinical answers.
    }
  }
}

export async function submitAcuteIntake(
  patientId: number,
  draft: PatientIntakeDraft,
): Promise<number> {
  const { acute, risk, classify } = draft;
  const riskEval = evaluateRiskScreen(draft);

  const created = await recordsApi.create({
    patient_id: patientId,
    loai_benh_an: 'CAP',
    onset_duration_weeks: classify.over6Weeks ? 6 : 1,
    family_history:
      acute.familyHistoryHas === 'yes'
        ? 'Có'
        : acute.familyHistoryHas === 'no'
          ? 'Không'
          : 'Không rõ',
    family_history_details: acute.familyHistoryDetail.trim() || undefined,
    treated_before_first_visit: acute.treatmentBeforeVisit === 'yes',
    initial_clinic_diagnosis: riskEval.isHighRisk
      ? 'Mày đay cấp — có yếu tố nguy cơ cao'
      : 'Mày đay cấp thông thường',
  });

  const recordId = created.medical_record_id;
  const jobs: Promise<unknown>[] = [];

  jobs.push(
    recordsApi
      .upsertAllergyContext({
        record_id: recordId,
        suspected_food: risk.allergen.food.trim() || undefined,
        suspected_medication: risk.allergen.medication.trim() || undefined,
        suspected_insect: risk.allergen.insect.trim() || undefined,
        other_suspected_trigger: risk.allergen.other.trim() || undefined,
        previous_food_reaction:
          risk.allergen.food.trim() && risk.allergen.previousSimilarReaction === 'yes'
            ? true
            : undefined,
        previous_medication_reaction:
          risk.allergen.medication.trim() && risk.allergen.previousSimilarReaction === 'yes'
            ? true
            : undefined,
        previous_insect_reaction:
          risk.allergen.insect.trim() && risk.allergen.previousSimilarReaction === 'yes'
            ? true
            : undefined,
      })
      .catch(() => null),
  );

  jobs.push(
    recordsApi
      .upsertSelfHistory({
        record_id: recordId,
        co_dia_hen: risk.comorbidities.includes('asthma') || undefined,
        co_dia_viem_mui_di_ung: risk.comorbidities.includes('allergic_rhinitis') || undefined,
        co_dia_viem_da_co_dia: risk.comorbidities.includes('atopic_dermatitis') || undefined,
        tien_su_co_dia: risk.comorbidities.length ? risk.comorbidities.join(', ') : undefined,
        tien_su_di_ung: risk.allergyHistoryDetail.trim() || undefined,
        di_ung_thuc_an: Boolean(risk.allergen.food.trim()) || undefined,
        di_ung_thuoc: Boolean(risk.allergen.medication.trim()) || undefined,
        tien_su_phan_ve: risk.hasAnaphylaxisHistory === 'yes' ? true : undefined,
        tien_su_phan_ve_ghi_ro: risk.anaphylaxisHistoryDetail.trim() || undefined,
      })
      .catch(() => null),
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
        .catch(() => null),
    );
  }

  jobs.push(
    recordsApi
      .upsertAcuteDiagnosis({
        record_id: recordId,
        nhap_vien: riskEval.isHighRisk,
        cd_may_day_cap_thong_thuong: !riskEval.isHighRisk,
        cd_may_day_cap_nang: riskEval.isHighRisk,
        da_dieu_tri_benh_dot_nay: acute.treatmentBeforeVisit === 'yes',
        ten_yeu_to_nghi_ngo:
          [
            risk.allergen.food,
            risk.allergen.medication,
            risk.allergen.insect,
            risk.allergen.other,
          ]
            .filter((s) => s.trim())
            .join(', ') || undefined,
      })
      .catch(() => null),
  );

  await Promise.all(jobs);
  if (classify.photos.length > 0) {
    await uploadImagesSafe(recordId, classify.photos, 'lesion_intake');
  }

  return recordId;
}

export async function submitChronicIntake(
  patientId: number,
  draft: PatientIntakeDraft,
): Promise<number> {
  const { chronic, risk, classify } = draft;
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
    family_history:
      chronic.b8FamilyHas === 'yes'
        ? 'Có'
        : chronic.b8FamilyHas === 'no'
          ? 'Không'
          : 'Không rõ',
    family_history_details: familyMembersText || undefined,
    treated_before_first_visit: chronic.b6TreatedBefore === 'yes',
  });

  const recordId = created.medical_record_id;
  const jobs: Promise<unknown>[] = [];

  jobs.push(
    recordsApi
      .upsertAllergyContext({
        record_id: recordId,
        suspected_food: risk.allergen.food.trim() || undefined,
        suspected_medication: risk.allergen.medication.trim() || undefined,
        suspected_insect: risk.allergen.insect.trim() || undefined,
        other_suspected_trigger: risk.allergen.other.trim() || undefined,
      })
      .catch(() => null),
  );

  jobs.push(
    recordsApi
      .upsertSelfHistory({
        record_id: recordId,
        tien_su_co_dia:
          chronic.b7Atopic === 'yes' ? 'Có' : chronic.b7Atopic === 'no' ? 'Không' : undefined,
        co_dia_hen: risk.comorbidities.includes('asthma') || undefined,
        co_dia_viem_mui_di_ung: risk.comorbidities.includes('allergic_rhinitis') || undefined,
        co_dia_viem_da_co_dia: risk.comorbidities.includes('atopic_dermatitis') || undefined,
        tien_su_tuyen_giap:
          chronic.b7Thyroid === 'yes' ? true : chronic.b7Thyroid === 'no' ? false : undefined,
        tien_su_tu_mien:
          chronic.b7Autoimmune === 'yes' ? true : chronic.b7Autoimmune === 'no' ? false : undefined,
        tien_su_di_ung:
          chronic.b7Allergy === 'yes'
            ? chronic.b7AllergyDetail.trim() || 'Có'
            : chronic.b7Allergy === 'no'
              ? 'Không'
              : undefined,
        di_ung_thuc_an: Boolean(risk.allergen.food.trim()) || undefined,
        di_ung_thuoc: Boolean(risk.allergen.medication.trim()) || undefined,
        tien_su_phan_ve:
          chronic.b7Anaphylaxis === 'yes'
            ? true
            : chronic.b7Anaphylaxis === 'no'
              ? false
              : undefined,
        tien_su_phan_ve_ghi_ro: chronic.b7AnaphylaxisDetail.trim() || undefined,
        tien_su_viem_nhiem_man:
          chronic.b7ChronicInfection === 'yes'
            ? true
            : chronic.b7ChronicInfection === 'no'
              ? false
              : undefined,
        tien_su_benh_khac:
          chronic.b7OtherDisease === 'yes'
            ? true
            : chronic.b7OtherDisease === 'no'
              ? false
              : undefined,
        tien_su_benh_khac_ghi_ro: chronic.b7OtherDiseaseDetail.trim() || undefined,
      })
      .catch(() => null),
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
        .catch(() => null),
    );
  }

  jobs.push(
    recordsApi
      .upsertChronicDiagnosis({
        record_id: recordId,
        phan_nhom_csu: chronic.subgroup ?? 'csu',
      })
      .catch(() => null),
  );

  await Promise.all(jobs);

  const photosToUpload = [
    ...classify.photos,
    ...(!chronic.b3ReuseStep2Photo ? chronic.b3NewPhotos : []),
  ];
  if (photosToUpload.length > 0) {
    await uploadImagesSafe(recordId, photosToUpload, 'lesion_intake');
  }
  const medPhotos = chronic.b6Drugs
    .map((d) => d.photo)
    .filter((p): p is PickedImage => Boolean(p));
  if (medPhotos.length > 0) {
    await uploadImagesSafe(recordId, medPhotos, 'medication_pack');
  }

  return recordId;
}
