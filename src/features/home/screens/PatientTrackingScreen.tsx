import { useRouter, type Href } from 'expo-router';
import {
  Activity,
  CalendarClock,
  ChevronRight,
  ClipboardPlus,
  ScanFace,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';

import { useLayoutMode } from '@/shared/hooks';
import { Card, Icon, IconTile, Screen, ScreenTitle, Text, type IconTileTone } from '@/shared/ui';

import { PatientTrackingWebView } from '../components/web/PatientTrackingWebView';

function TrackingCard({
  icon,
  tone,
  title,
  description,
  onPress,
}: {
  icon: LucideIcon;
  tone: IconTileTone;
  title: string;
  description?: string;
  onPress: () => void;
}) {
  return (
    <Card onPress={onPress} padding="lg" className="flex-row items-center gap-4">
      <IconTile icon={icon} tone={tone} />
      <View className="flex-1 gap-1">
        <Text variant="h3">{title}</Text>
        {description && <Text variant="caption" tone="muted">{description}</Text>}
      </View>
      <Icon as={ChevronRight} size={20} color="subtle" />
    </Card>
  );
}

/** Tab "Theo dõi" của bệnh nhân — lối vào sàng lọc, UAS7, AAS7, tổn thương da & tái khám. */
export function PatientTrackingScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();

  if (isDesktopWeb) {
    return (
      <PatientTrackingWebView
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateUas7={() => router.push('/patient/uas7')}
        onNavigateAas7={() => router.push('/patient/aas7' as Href)}
        onNavigateLesions={() => router.push('/patient/lesions')}
        onNavigatePreVisit={(recordId) =>
          router.push(
            recordId
              ? ({
                  pathname: '/patient/intake/pre-visit' as '/patient/intake/pre-visit',
                  params: { recordId: String(recordId) },
                } as Href)
              : ('/patient/intake/pre-visit' as Href),
          )
        }
        onNavigateTriage={() => router.push('/patient/triage')}
        onNavigateFollowUp={(recordId) =>
          router.push(
            recordId
              ? ({
                  pathname: '/patient/follow-up' as '/patient/follow-up',
                  params: { recordId: String(recordId) },
                } as Href)
              : ('/patient/follow-up' as Href),
          )
        }
      />
    );
  }

  return (
    <Screen header={<ScreenTitle title="Theo dõi" />}>
      <View className="gap-3 pb-6">
        <TrackingCard
          icon={ShieldAlert}
          tone="rose"
          title="Sàng lọc dấu hiệu cấp cứu"
          description="Kiểm tra 4 dấu hiệu cảnh báo đỏ phản vệ"
          onPress={() => router.push('/patient/triage')}
        />
        <TrackingCard
          icon={Activity}
          tone="teal"
          title="Nhật ký UAS7 (7 ngày)"
          description="Ghi điểm sẩn phù & ngứa hằng tối, hỗ trợ điền bù hôm qua"
          onPress={() => router.push('/patient/uas7')}
        />
        <TrackingCard
          icon={Activity}
          tone="amber"
          title="Nhật ký AAS7 (Phù mạch)"
          description="Ghi nhận sưng phù 7 ngày liên tiếp, hỗ trợ điền bù hôm qua"
          onPress={() => router.push('/patient/aas7' as Href)}
        />
        <TrackingCard
          icon={CalendarClock}
          tone="indigo"
          title="Dặn dò bác sĩ & Lịch tái khám"
          description="Xem lời dặn, thuốc cần ngưng trước hẹn & lịch tái khám"
          onPress={() => router.push('/patient/follow-up' as Href)}
        />
        <TrackingCard
          icon={ClipboardPlus}
          tone="teal"
          title="Chuẩn bị trước tái khám (B.9–B.10)"
          description="Báo cáo tuân thủ, tác dụng phụ & ảnh tiến triển"
          onPress={() => router.push('/patient/intake/pre-visit' as Href)}
        />
        <TrackingCard
          icon={ScanFace}
          tone="rose"
          title="Theo dõi tổn thương da"
          description="Ghi đợt, vị trí và ảnh theo mốc thời gian"
          onPress={() => router.push('/patient/lesions')}
        />
      </View>
    </Screen>
  );
}
