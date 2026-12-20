import { View } from 'react-native';

import { TextField } from '@/shared/form';
import { Card, Text } from '@/shared/ui';

import { suspects } from '../rules/riskRules';
import { usePatientIntake } from '../store/PatientIntakeContext';

export function TriggerRecap() {
  const { draft: { risk } } = usePatientIntake();
  const entries = suspects.filter(({ key }) => risk.allergen[key].trim());
  if (!entries.length) return null;
  return (
    <Card padding="md" className="gap-1 bg-primary-soft">
      <Text tone="primary" weight="semibold">Yếu tố nghi ngờ đã khai ở bước 3</Text>
      {entries.map(({ key, label }) => (
        <Text key={key}>{label}: {risk.allergen[key].trim()}</Text>
      ))}
    </Card>
  );
}

export function AllergyDetails({ review = false }: { review?: boolean }) {
  const { draft: { chronic, risk }, patchRisk, patchChronic } = usePatientIntake();
  return (
    <View className="gap-3">
      <TextField
        label="Thức ăn từng gây dị ứng"
        placeholder="VD: Tôm biển"
        value={(review ? chronic.b7FoodAllergyDetail : risk.foodAllergyDetail) ?? ''}
        onChange={(value) => review
          ? patchChronic((prev) => ({ ...prev, b7FoodAllergyDetail: value }))
          : patchRisk((prev) => ({ ...prev, foodAllergyDetail: value }))}
      />
      <TextField
        label="Thuốc từng gây dị ứng"
        placeholder="Tên thuốc"
        value={(review ? chronic.b7MedicationAllergyDetail : risk.medicationAllergyDetail) ?? ''}
        onChange={(value) => review
          ? patchChronic((prev) => ({ ...prev, b7MedicationAllergyDetail: value }))
          : patchRisk((prev) => ({ ...prev, medicationAllergyDetail: value }))}
      />
      <TextField
        label="Tác nhân khác"
        placeholder="Ghi tác nhân hoặc “Không rõ”"
        value={review ? chronic.b7AllergyDetail : risk.allergyHistoryDetail}
        onChange={(value) => review
          ? patchChronic((prev) => ({ ...prev, b7AllergyDetail: value }))
          : patchRisk((prev) => ({ ...prev, allergyHistoryDetail: value }))}
      />
    </View>
  );
}

export function HistoryDetails() {
  const { draft: { chronic }, patchChronic } = usePatientIntake();
  return (
    <>
      {chronic.b7Allergy === 'yes' && <AllergyDetails review />}
      {([
        ['b7Anaphylaxis', 'b7AnaphylaxisDetail', 'Tác nhân gây phản vệ'],
        ['b7Thyroid', 'b7ThyroidDetail', 'Bệnh lý tuyến giáp'],
        ['b7Autoimmune', 'b7AutoimmuneDetail', 'Bệnh tự miễn'],
        ['b7ChronicInfection', 'b7ChronicInfectionDetail', 'Viêm nhiễm mạn tính'],
      ] as const).map(([flag, field, label]) => chronic[flag] === 'yes' && (
        <TextField
          key={field}
          label={label}
          value={chronic[field] ?? ''}
          onChange={(value) => patchChronic((prev) => ({ ...prev, [field]: value }))}
        />
      ))}
    </>
  );
}
