import type { PickedImage } from '@/shared/form';

export type IntakeBranch = 'CAP' | 'MAN';
export type LesionKind = 'wheal' | 'angioedema' | 'both';
export type WhealDurationChoice = 'lt_1h' | '1_24h' | 'gt_24h';
export type PhotoCompareTrend = 'better' | 'same' | 'worse';
export type YesNoUnknown = 'yes' | 'no' | 'unknown';
export type CompareVsUsual = 'new' | 'worsened' | 'unchanged';
export type TimingRelation = 'before' | 'concurrent' | 'after' | 'none';
export type ChronicSubgroup = 'csu' | 'cindu' | 'csu_cindu' | 'angioedema_only';

export type IntakeIdentityData = {
  visitMode: 'first_time' | 'with_his' | 'returning' | null;
  hisPatientCode: string;
  fullName: string;
  yearOfBirth: number | null;
  gender: 'Nam' | 'Nu' | null;
  phoneNumber: string;
  heightCm: number | null;
  weightKg: number | null;
  occupation: string;
};

export type IntakeClassifyData = {
  lesionKind: LesionKind | null;
  photos: PickedImage[];
  over6Weeks: boolean | null;
  whealDuration: WhealDurationChoice | null;
  branch: IntakeBranch | null;
};

export type SuspectKey = 'food' | 'medication' | 'insect' | 'other';

export type AllergenSuspect = {
  food: string;
  medication: string;
  insect: string;
  other: string;
  /** Older drafts stored one answer for all suspected triggers. */
  previousSimilarReaction?: YesNoUnknown | null;
  reactions?: Partial<Record<SuspectKey, YesNoUnknown>>;
};

export type IntakeRiskScreenData = {
  photoTrend: PhotoCompareTrend | null;
  allergen: AllergenSuspect;
  hasAllergyHistory: YesNoUnknown | null;
  allergyHistoryDetail: string;
  foodAllergyDetail?: string;
  medicationAllergyDetail?: string;
  hasAnaphylaxisHistory: YesNoUnknown | null;
  anaphylaxisHistoryDetail: string;
  comorbidities: string[];
};

export type OrganThreeTier = {
  symptoms: string[];
  history: string[];
  historyOther?: string;
  vsUsual: CompareVsUsual | null;
};

export type TimingEntry = {
  relation: TimingRelation | null;
  daysBefore: string;
};

export type AcuteBranchData = {
  completedSteps: string[];
  onsetQuick: string | null;
  onsetDate: string | null;
  skin: OrganThreeTier;
  respiratory: OrganThreeTier;
  cardiovascular: OrganThreeTier;
  gastrointestinal: OrganThreeTier;
  infections: Record<string, TimingEntry>;
  infectionOtherDetail: string;
  treatmentBeforeVisit: YesNoUnknown | null;
  treatmentDetails: string;
  selfHistoryConfirmed: boolean;
  selfHistoryNotes: string;
  a8PreviousCount?: string;
  a8FirstAge?: string;
  a8LastEpisodeAgo?: string;
  a8AvgDuration?: string;
  familyHistoryHas: YesNoUnknown | null;
  familyHistoryDetail: string;
};

export type WhealMorphologyCard = {
  id: string;
  shape: string;
  size: 'le_5mm' | 'gt_5mm' | null;
  duration: string;
  commonTimes: string[];
};

export type DrugHistoryCard = {
  id: string;
  name: string;
  dosage: string;
  duration: string;
  adherence: 'regular' | 'irregular' | 'unknown' | null;
  response: 'resolved' | 'partial' | 'none' | null;
  photo?: PickedImage | null;
};

export type FamilyMemberCard = {
  id: string;
  relation: string;
  condition: string;
  note: string;
};

export type ChronicBranchData = {
  completedSteps: string[];
  subgroup: ChronicSubgroup | null;
  b1PrevDiagnosis: string;
  b1ClinicInitialDiagnosis: string;
  b2DurationWeeks: number;
  b2Manifestation: LesionKind | null;
  b2FirstAppeared: 'wheal' | 'angioedema' | 'simultaneous' | null;
  b3CurrentWheal: 'yes' | 'no' | null;
  b3ReuseStep2Photo: boolean;
  b3NewPhotos: PickedImage[];
  b3LocationType: 'generalized' | 'specific' | 'unknown' | null;
  b3LocationDetail: string;
  b3Triggers: string[];
  b3TriggerOther: string;
  b3TriggerSpecificObject: string;
  b3MoreFrequent: 'spontaneous' | 'inducible' | 'equal' | null;
  b3CardsNoMed: WhealMorphologyCard[];
  b3CardsWithMed: WhealMorphologyCard[];
  b3AggravatingFactors: string[];
  b4Contexts: string[];
  b4OtherContext: string;
  b4Locations: string[];
  b4Side: 'unilateral' | 'bilateral' | null;
  b4TotalEpisodes: number | null;
  b4HospitalEpisodes: number | null;
  b4DurationNoMed: string | null;
  b4DurationWithMed: string | null;
  b4DurationOrderNote: string;
  b4RecentWeekAngioedema: YesNoUnknown | null;
  b5HadPreviousEpisodes: YesNoUnknown | null;
  b5AgeAtOnset: number | null;
  b5PreviousCount: number | null;
  b5Course: 'continuous' | 'intermittent' | null;
  b5Hospitalized: YesNoUnknown | null;
  b5HospitalizedCount: string;
  b5LastEpisodeAgo?: string;
  b5Notes: string;
  b6TreatedBefore: YesNoUnknown | null;
  b6Drugs: DrugHistoryCard[];
  b7Atopic: YesNoUnknown | null;
  b7Thyroid: YesNoUnknown | null;
  b7Autoimmune: YesNoUnknown | null;
  b7Allergy: YesNoUnknown | null;
  b7AllergyDetail: string;
  b7FoodAllergyDetail?: string;
  b7MedicationAllergyDetail?: string;
  b7ThyroidDetail?: string;
  b7AutoimmuneDetail?: string;
  b7ChronicInfectionDetail?: string;
  b7Anaphylaxis: YesNoUnknown | null;
  b7AnaphylaxisDetail: string;
  b7ChronicInfection: YesNoUnknown | null;
  b7OtherDisease: YesNoUnknown | null;
  b7OtherDiseaseDetail: string;
  b8FamilyHas: YesNoUnknown | null;
  b8FamilyMembers: FamilyMemberCard[];
};

export type PatientIntakeDraft = {
  draftId: string;
  savedAt: string;
  lastRoute: string | null;
  createdRecordId: number | null;
  identity: IntakeIdentityData;
  classify: IntakeClassifyData;
  risk: IntakeRiskScreenData;
  acute: AcuteBranchData;
  chronic: ChronicBranchData;
};
