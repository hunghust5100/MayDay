import { StatusBar } from 'expo-status-bar';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { APP_NAME } from '@/shared/constants';
import { BrandLogo, Card, IconButton, Screen, Text } from '@/shared/ui';

type AuthScaffoldProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthScaffold({ title, subtitle, onBack, children, footer }: AuthScaffoldProps) {
  return (
    <Screen contentClassName="justify-center py-4 roomy:py-8">
      <StatusBar style="dark" />
      <View className="w-full max-w-[460px] self-center gap-4 roomy:gap-6">
        <View className="flex-row items-center gap-2.5">
          {onBack && <IconButton icon={ChevronLeft} accessibilityLabel="Quay lại" onPress={onBack} />}
          <BrandLogo size={40} variant="filled" />
          <Text variant="h2" tone="primary">
            {APP_NAME}
          </Text>
        </View>
        <Card padding="lg" className="gap-4 roomy:gap-5">
          <View className="gap-1">
            <Text variant="h1" accessibilityRole="header">
              {title}
            </Text>
            {subtitle && <Text tone="muted">{subtitle}</Text>}
          </View>
          {children}
        </Card>
        {footer && <View className="gap-2">{footer}</View>}
      </View>
    </Screen>
  );
}
