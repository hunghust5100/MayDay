import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useSession } from '@/core/auth';
import { secureStorage, STORAGE_KEYS } from '@/core/storage';

import type {
  AcuteBranchData,
  ChronicBranchData,
  IntakeClassifyData,
  IntakeIdentityData,
  IntakeRiskScreenData,
  OrganThreeTier,
  PatientIntakeDraft,
} from '../types';

const emptyOrgan = (): OrganThreeTier => ({
  symptoms: [],
  history: [],
  historyOther: '',
  vsUsual: null,
});

export function createInitialDraft(): PatientIntakeDraft {
  return {
    draftId: `draft-${Date.now()}`,
    savedAt: new Date().toISOString(),
    lastRoute: null,
    createdRecordId: null,
    identity: {
      visitMode: null,
      hisPatientCode: '',
      fullName: '',
      yearOfBirth: null,
      gender: null,
      phoneNumber: '',
      heightCm: null,
      weightKg: null,
      occupation: '',
    },
    classify: {
      lesionKind: null,
      photos: [],
      over6Weeks: null,
      whealDuration: null,
      branch: null,
    },
    risk: {
      photoTrend: null,
      allergen: {
        food: '',
        medication: '',
        insect: '',
        other: '',
        reactions: {},
      },
      hasAllergyHistory: null,
      allergyHistoryDetail: '',
      hasAnaphylaxisHistory: null,
      anaphylaxisHistoryDetail: '',
      comorbidities: [],
    },
    acute: {
      completedSteps: [],
      onsetQuick: null,
      onsetDate: null,
      skin: emptyOrgan(),
      respiratory: emptyOrgan(),
      cardiovascular: emptyOrgan(),
      gastrointestinal: emptyOrgan(),
      infections: {},
      infectionOtherDetail: '',
      treatmentBeforeVisit: null,
      treatmentDetails: '',
      selfHistoryConfirmed: false,
      selfHistoryNotes: '',
      a8PreviousCount: '',
      a8FirstAge: '',
      a8LastEpisodeAgo: '',
      a8AvgDuration: '',
      familyHistoryHas: null,
      familyHistoryDetail: '',
    },
    chronic: {
      completedSteps: [],
      subgroup: null,
      b1PrevDiagnosis: '',
      b1ClinicInitialDiagnosis: '',
      b2DurationWeeks: 8,
      b2Manifestation: null,
      b2FirstAppeared: null,
      b3CurrentWheal: null,
      b3ReuseStep2Photo: true,
      b3NewPhotos: [],
      b3LocationType: null,
      b3LocationDetail: '',
      b3Triggers: [],
      b3TriggerOther: '',
      b3TriggerSpecificObject: '',
      b3MoreFrequent: null,
      b3CardsNoMed: [
        { id: 'w-no-1', shape: '', size: null, duration: '', commonTimes: [] },
      ],
      b3CardsWithMed: [
        { id: 'w-yes-1', shape: '', size: null, duration: '', commonTimes: [] },
      ],
      b3AggravatingFactors: [],
      b4Contexts: [],
      b4OtherContext: '',
      b4Locations: [],
      b4Side: null,
      b4TotalEpisodes: null,
      b4HospitalEpisodes: null,
      b4DurationNoMed: null,
      b4DurationWithMed: null,
      b4DurationOrderNote: '',
      b4RecentWeekAngioedema: null,
      b5HadPreviousEpisodes: null,
      b5AgeAtOnset: null,
      b5PreviousCount: null,
      b5Course: null,
      b5Hospitalized: null,
      b5HospitalizedCount: '',
      b5LastEpisodeAgo: '',
      b5Notes: '',
      b6TreatedBefore: null,
      b6Drugs: [
        { id: 'drug-1', name: '', dosage: '', duration: '', adherence: null, response: null, photo: null },
        { id: 'drug-2', name: '', dosage: '', duration: '', adherence: null, response: null, photo: null },
      ],
      b7Atopic: null,
      b7Thyroid: null,
      b7Autoimmune: null,
      b7Allergy: null,
      b7AllergyDetail: '',
      b7Anaphylaxis: null,
      b7AnaphylaxisDetail: '',
      b7ChronicInfection: null,
      b7OtherDisease: null,
      b7OtherDiseaseDetail: '',
      b8FamilyHas: null,
      b8FamilyMembers: [{ id: 'fam-1', relation: '', condition: '', note: '' }],
    },
  };
}

function draftStorageKey(userId: number | null) {
  return `${STORAGE_KEYS.patientIntakeDraft}.${userId ?? 'guest'}`;
}

// Chỉ ghi thông tin đăng ký sau khi API đã cấp ID cho bệnh nhân.
export async function saveRegisteredIdentity(userId: number, identity: IntakeIdentityData) {
  if (!(userId > 0)) throw new Error('Missing registered user ID');
  await secureStorage.setJSON(draftStorageKey(userId), { ...createInitialDraft(), identity });
}

type PatientIntakeContextValue = {
  draft: PatientIntakeDraft;
  hydrated: boolean;
  lastSavedAt: string | null;
  hasResumeDraft: boolean;
  patchIdentity: (patch: Partial<IntakeIdentityData>) => void;
  patchClassify: (patch: Partial<IntakeClassifyData>) => void;
  patchRisk: (updater: (prev: IntakeRiskScreenData) => IntakeRiskScreenData) => void;
  patchAcute: (updater: (prev: AcuteBranchData) => AcuteBranchData) => void;
  patchChronic: (updater: (prev: ChronicBranchData) => ChronicBranchData) => void;
  setLastRoute: (route: string | null) => void;
  setCreatedRecordId: (recordId: number | null) => void;
  resetDraft: () => Promise<void>;
};

const PatientIntakeContext = createContext<PatientIntakeContextValue | null>(null);

export function PatientIntakeProvider({ children }: { children: ReactNode }) {
  const auth = useSession();
  const userId = auth.status === 'signedIn' ? auth.user.user_id : null;
  const [draft, setDraft] = useState<PatientIntakeDraft>(() => createInitialDraft());
  const [loadedId, setLoadedId] = useState<number | null>();
  const hydrated = loadedId === userId;
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      // Không dùng lại dữ liệu khách từ phiên trước trên thiết bị dùng chung.
      if (userId === null) void secureStorage.remove(draftStorageKey(null)).catch(() => {});
      const chosen = userId === null ? null : await secureStorage.getJSON<PatientIntakeDraft>(draftStorageKey(userId));
      if (!active) return;
      if (chosen) {
        const base = createInitialDraft();
        const merged: PatientIntakeDraft = {
          ...base,
          ...chosen,
          identity: { ...base.identity, ...chosen.identity },
          classify: { ...base.classify, ...chosen.classify },
          risk: {
            ...base.risk,
            ...chosen.risk,
            allergen: { ...base.risk.allergen, ...chosen.risk?.allergen },
          },
          acute: { ...base.acute, ...chosen.acute },
          chronic: { ...base.chronic, ...chosen.chronic },
        };
        setDraft(merged);
        setLastSavedAt(merged.savedAt ?? null);
      } else {
        setDraft(createInitialDraft());
        setLastSavedAt(null);
      }
      setLoadedId(userId);
    };

    void load().catch(() => {
      if (active) {
        setDraft(createInitialDraft());
        setLastSavedAt(null);
        setLoadedId(userId);
      }
    });

    return () => {
      active = false;
    };
  }, [userId]);

  const schedulePersist = useCallback(
    (nextDraft: PatientIntakeDraft) => {
      if (userId === null) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void secureStorage
          .setJSON(draftStorageKey(userId), nextDraft)
          .then(() => setLastSavedAt(nextDraft.savedAt))
          .catch(() => {});
      }, 350);
    },
    [userId],
  );

  const updateDraft = useCallback(
    (updater: (prev: PatientIntakeDraft) => PatientIntakeDraft) => {
      setDraft((prev) => {
        const next = { ...updater(prev), savedAt: new Date().toISOString() };
        schedulePersist(next);
        return next;
      });
    },
    [schedulePersist],
  );

  const patchIdentity = useCallback(
    (patch: Partial<IntakeIdentityData>) => {
      updateDraft((prev) => ({ ...prev, identity: { ...prev.identity, ...patch } }));
    },
    [updateDraft],
  );

  const patchClassify = useCallback(
    (patch: Partial<IntakeClassifyData>) => {
      updateDraft((prev) => ({ ...prev, classify: { ...prev.classify, ...patch } }));
    },
    [updateDraft],
  );

  const patchRisk = useCallback(
    (updater: (prev: IntakeRiskScreenData) => IntakeRiskScreenData) => {
      updateDraft((prev) => ({ ...prev, risk: updater(prev.risk) }));
    },
    [updateDraft],
  );

  const patchAcute = useCallback(
    (updater: (prev: AcuteBranchData) => AcuteBranchData) => {
      updateDraft((prev) => ({ ...prev, acute: updater(prev.acute) }));
    },
    [updateDraft],
  );

  const patchChronic = useCallback(
    (updater: (prev: ChronicBranchData) => ChronicBranchData) => {
      updateDraft((prev) => ({ ...prev, chronic: updater(prev.chronic) }));
    },
    [updateDraft],
  );

  const setLastRoute = useCallback(
    (route: string | null) => {
      updateDraft((prev) => (prev.lastRoute === route ? prev : { ...prev, lastRoute: route }));
    },
    [updateDraft],
  );

  const setCreatedRecordId = useCallback(
    (recordId: number | null) => {
      updateDraft((prev) => ({ ...prev, createdRecordId: recordId }));
    },
    [updateDraft],
  );

  const resetDraft = useCallback(async () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const fresh = createInitialDraft();
    setDraft(fresh);
    setLastSavedAt(null);
    await Promise.allSettled([
      secureStorage.remove(draftStorageKey(userId)),
      secureStorage.remove(draftStorageKey(null)),
    ]);
  }, [userId]);

  const hasResumeDraft = Boolean(
    draft.lastRoute &&
      !draft.createdRecordId &&
      (draft.classify.lesionKind !== null ||
        draft.acute.completedSteps.length > 0 ||
        draft.chronic.completedSteps.length > 0),
  );

  const value = useMemo<PatientIntakeContextValue>(
    () => ({
      draft,
      hydrated,
      lastSavedAt,
      hasResumeDraft,
      patchIdentity,
      patchClassify,
      patchRisk,
      patchAcute,
      patchChronic,
      setLastRoute,
      setCreatedRecordId,
      resetDraft,
    }),
    [
      draft,
      hydrated,
      lastSavedAt,
      hasResumeDraft,
      patchIdentity,
      patchClassify,
      patchRisk,
      patchAcute,
      patchChronic,
      setLastRoute,
      setCreatedRecordId,
      resetDraft,
    ],
  );

  return <PatientIntakeContext.Provider value={value}>{children}</PatientIntakeContext.Provider>;
}

export function usePatientIntake() {
  const ctx = useContext(PatientIntakeContext);
  if (!ctx) {
    throw new Error('usePatientIntake phải được gọi bên trong PatientIntakeProvider');
  }
  return ctx;
}
