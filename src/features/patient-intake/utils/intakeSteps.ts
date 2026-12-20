// Mỗi bước chính chiếm một phần tư thanh tiến độ khai báo bệnh án.
export const classificationSteps = {
  1: { label: 'BƯỚC 2/4 · LOẠI TỔN THƯƠNG', progress: 1 / 3 },
  2: { label: 'BƯỚC 2/4 · ẢNH TỔN THƯƠNG', progress: 5 / 12 },
  3: { label: 'BƯỚC 2/4 · THỜI GIAN MẮC BỆNH', progress: 0.5 },
} as const;

export const riskSteps = {
  1: { label: 'BƯỚC 3/4 · ĐỐI CHIẾU ẢNH', progress: 7 / 12 },
  2: { label: 'BƯỚC 3/4 · TIỀN SỬ DỊ ỨNG', progress: 2 / 3 },
  3: { label: 'BƯỚC 3/4 · ĐÁNH GIÁ NGUY CƠ', progress: 0.75 },
} as const;
