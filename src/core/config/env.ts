import { Platform } from 'react-native';

/**
 * Cấu hình ứng dụng. Biến môi trường khai báo trong `.env` (xem `.env.example`);
 * chỉ biến có tiền tố `EXPO_PUBLIC_` mới được đưa vào bundle.
 */
const webApiUrl = Platform.OS === 'web' ? process.env.EXPO_PUBLIC_WEB_API_URL : undefined;

export const env = {
  /** Gốc REST API, không có dấu `/` ở cuối. Web ưu tiên `EXPO_PUBLIC_WEB_API_URL` (proxy CORS khi dev). */
  apiUrl: (webApiUrl || process.env.EXPO_PUBLIC_API_URL || 'http://160.191.46.107:8090/api/v1').replace(/\/+$/, ''),
  /** Thời gian chờ tối đa mỗi request (ms). */
  apiTimeout: Number(process.env.EXPO_PUBLIC_API_TIMEOUT ?? 20000),
  /** Số bản ghi mặc định mỗi trang (API mặc định 20). */
  pageSize: 20,
} as const;
