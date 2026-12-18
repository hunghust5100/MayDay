# Phân tích & Kế hoạch Triển khai FE — Hệ thống Chức năng Bệnh nhân (DrMayDay App)

Tài liệu này tổng hợp và đối chiếu đầy đủ **16 nhóm chức năng phía Bệnh nhân** dựa trên 3 nguồn thực tế:
1. **Mockup tham khảo**: Bộ slide `Mobile_app_mockup_slide_deck 2.pptx` (17 trang — từ màn chào Bước 0 đến Hệ thống thành phần dùng lại).
2. **Codebase hiện tại**: `drmayday-app` (`src/shared/theme/tokens.js`, `src/shared/ui`, `src/shared/form`, `src/features/*`, `src/app/(app)/patient/*`).
3. **Swagger API live**: `http://160.191.46.107:8090/swagger-ui/index.html` (`/v3/api-docs`).

> [!IMPORTANT]
> **Nguyên tắc nhất quán giao diện (Design System Consistency)**
> Mockup PowerPoint chỉ đóng vai trò **gợi ý bố cục & luồng tương tác**. Khi triển khai lên app thật phải giữ nguyên tuyệt đối **Phương án A — "Xanh ngọc tối giản"** trong [`tokens.js`](../src/shared/theme/tokens.js). Đặc biệt, mockup slide 9–15 tô màu đen cho **Nhánh B (Mày đay mạn)** để phân biệt trực quan trên slide; khi lên app thật **KHÔNG đổi sang nút/thẻ màu đen**, mà dùng thống nhất màu thương hiệu `primary (#08665D)` / `primary-soft (#E1F3ED)` ở cả hai nhánh, phân biệt bằng `Badge` ngữ nghĩa và header accent.

---

## 1. Design System & Quy chuẩn Trải nghiệm (UX/UI)

### 1.1. Bảng màu & Typography giữ nguyên theo App

| Token (`tokens.js`) | Giá trị | Vai trò sử dụng trong luồng Bệnh nhân |
| --- | --- | --- |
| `bg` / `surface` / `surface-2` | `#F4F7F6` / `#FFFFFF` / `#ECF2F0` | Nền màn hình, thẻ câu hỏi, vùng tóm tắt / gợi ý |
| `text` / `muted` / `subtle` / `border` | `#182A29` / `#536662` / `#617572` / `#D9E3E0` | Chữ chính, mô tả phụ, viền card/input |
| `primary` / `primary-strong` / `primary-soft` | `#08665D` / `#07534D` / `#E1F3ED` | CTA chính, trạng thái đang chọn, tư vấn cấp thông thường, khối prefill Bước 3 |
| `danger` / `danger-soft` | `#BB2E3E` / `#FEE2E2` | Báo động đỏ (Bước 0), cảnh báo nguy cơ cao (Bước 3.3), triệu chứng đỏ (`A.3` hô hấp, `B.4b` họng–thanh quản) |
| `warning` / `warning-soft` | `#F59E0B` / `#FAF1DF` | Cảnh báo ngưng thuốc trước tái khám, lưu ý bỏ trống / điền bù |
| `success` / `success-soft` | `#22C55E` / `#DCFCE7` | Hoàn tất bước, đã chấm điểm UAS7/AAS7 hôm nay |
| `info` / `info-soft` | `#3B82F6` / `#DBEAFE` | Nhãn phân biệt loại bệnh án / lịch hẹn |

- **Font chữ**: `Be Vietnam Pro` (`regular`, `medium`, `semibold`, `bold`, `extrabold`).
- **Quy chuẩn dễ đọc cho người lớn tuổi** (theo Slide 17):
  - Tiêu đề câu hỏi: `20–24px` (`variant="h2"` / `h1`).
  - Nội dung thân bài & đáp án: **không dưới `15px`**, `lineHeight` ~ `1.45×` (`22–24px`).
  - Vùng bấm các thẻ chọn (`single_choice` / `multi_choice`): tối thiểu `52px` chiều cao (`min-h-[52px]`), khoảng cách giữa các lựa chọn đủ thoáng.
  - Bo góc: `card: 16px`, `btn/input: 12px`, `sheet: 22px`.

---

## 2. Sơ đồ Luồng Tổng thể Bệnh nhân

```mermaid
flowchart TD
    Start["Mở App / Bắt đầu khai báo"] --> Step0["Bước 0.1: Sàng lọc Báo động đỏ (4 dấu hiệu · Không cần đăng nhập)"]
    Step0 -->|"≥ 1 dấu hiệu dương tính"| Popup02["Popup 0.2: NGUY CƠ PHẢN VỆ (Chặn luồng)"]
    Popup02 --> Screen03["Màn 0.3: Hướng dẫn sơ cứu + Nút Gọi 115 (chưa gọi ngay)"]
    Screen03 -->|"Nhấn Gọi 115"| Dialer["Bật trình gọi điện thoại (tel:115) + Ghi log emergency-call (DỪNG)"]

    Step0 -->|"Không có dấu hiệu"| DeviceCheck{"Máy đã từng login thành công trước đây?"}
    DeviceCheck -->|"Có (≥ 1 lần dùng app & đã login)"| LoginDirect["Màn Login (Phương án A)"]
    LoginDirect -->|"Đăng nhập thành công -> attach-patient"| Step2

    DeviceCheck -->|"Chưa (Lần đầu dùng app trên máy)"| Screen11["Màn 1.1: Định danh ban đầu (Slide 4 trái · Lần đầu / Đã khám / Có TK)"]
    Screen11 -->|"Chưa có tài khoản: Chọn Lần đầu + Nhập mã HIS"| Signup["Màn Sign-up (Đăng ký tài khoản)"]
    Signup -->|"Auto-login + set device_has_logged_in + attach-patient"| Screen12["Màn 1.2: Thông tin định danh (Slide 4 phải · Prefill từ Sign-up)"]
    Screen12 -->|"Lưu và tiếp tục"| Step2

    Screen11 -->|"Đã có tài khoản trên máy mới"| LoginFrom11["Màn Login (Phương án A)"]
    LoginFrom11 -->|"Set device_has_logged_in + attach-patient"| Step2

    Step2["Bước 2: Loại tổn thương + Chụp ảnh + Ngưỡng 6 tuần"] --> Step3["Bước 3 (Dùng chung): Đối chiếu ảnh cũ/mới + 4 nhóm dị nguyên + Bệnh nền"]
    Step3 --> RiskCheck{"Hệ thống đánh giá nguy cơ cao?"}
    RiskCheck -->|"Có căn cứ nguy cơ"| HighRisk["Cảnh báo ĐẾN VIỆN NGAY + Nêu căn cứ + Xem CSYT gần nhất"]
    HighRisk -->|"Chọn CSYT gần nhất"| ClinicsSheet["BottomSheet CSYT + Chỉ đường / Gọi điện"]
    HighRisk -->|"Nhấn Tiếp tục khai báo"| BranchSplit
    RiskCheck -->|"Không có yếu tố nguy hiểm"| BranchSplit{"Thời gian diễn biến ≥ 6 tuần?"}

    BranchSplit -->|"< 6 tuần (Nhánh A)"| A0["A.0: Tư vấn mức độ + Mốc quay lại viện"]
    A0 -->|"Khai báo chi tiết"| AMap["A.map + A.1..A.9 (Tự lưu tiến độ)"]

    BranchSplit -->|"≥ 6 tuần (Nhánh B)"| B0["B.0: Cảnh báo 4 phân nhóm (CSU / CIndU / Đồng mắc / Phù mạch)"]
    B0 --> BMap["B.map + B.1..B.8 (Prefill Bước 3 · B.3/B.4 hiện theo B.2)"]
    BMap --> Diary["Phụ lục: Nhật ký 7 ngày UAS7 / AAS7 (Nhắc mỗi tối + Điền bù)"]

    AMap --> Saved["Lưu bệnh án · Bác sĩ tiếp nhận"]
    BMap --> Saved
    Saved --> DoctorOut["Chức năng 16: Xem Dặn dò (dan_do), Ngưng thuốc & Lịch tái khám"]
    DoctorOut -->|"Nhắc trước ngày hẹn"| PreVisit["Trước tái khám: B.9 Tuân thủ/Tác dụng phụ + B.10 Ảnh theo dõi"]
    PreVisit --> Diary
```

---

## 3. Bộ Thành phần Giao diện Dùng lại (Reusable Patient UI Kit)

### 3.1. Component đã có trong `src/shared` được tái sử dụng
- Layout & Navigation: `Screen`, `AppHeader`, `Card`, `Divider`, `BottomSheet`, `ContentModal`, `ConfirmDialog`, `ToastHost`.
- Feedback & Data Display: `Badge`, `StatusBadge`, `Chip`, `ProgressBar`, `StatCard`, `ScoreBarChart`, `Timeline`, `ImageViewer`, `ImageThumbnailGrid`, `InfoRow`.
- Form Inputs: `TextField`, `NumberField`, `Stepper`, `DateField`, `SelectField`, `MultiSelectField`, `RadioGroup`, `CheckboxGroup`, `ScoreScale`, `ImagePickerField`, `ClinicalForm`.

### 3.2. 8 Component mới cần xây dựng để phủ toàn bộ 16 chức năng

| STT | Tên Component | Mô tả chức năng & Spec UI | Vị trí sử dụng |
| --- | --- | --- | --- |
| 1 | `SelectableOptionCard` | Thẻ chọn `single_choice` / `multi_choice`, `min-h-[52px]`, viền `primary` + nền `primary-soft` khi chọn (hoặc `danger` / `danger-soft` cho triệu chứng đỏ), hỗ trợ ảnh minh họa bên trái & mô tả phụ | Bước 0.1, Bước 2.1, 2.3, A.2–A.5, B.2–B.9 |
| 2 | `AlertBannerCard` | Khối kết luận/cảnh báo 3 biến thể theo `tokens.js`: `danger` (Nguy cơ cao / Phản vệ), `primary` (Cấp thông thường — theo dõi tại nhà), `info`/`neutral-accent` (4 phân nhóm mạn tính) kèm danh sách căn cứ có icon | Bước 0.2, Bước 3.3, A.0, B.0 |
| 3 | `StepProgressHeader` | Header wizard gồm: nút Back, `ProgressBar`, nhãn step (`BƯỚC 1/4` hoặc `B.3 SẨN PHÙ · 1/4`), badge `"Đã tự lưu"`, badge tham chiếu tài liệu/nhánh | Toàn bộ Bước 0–3, A.1–A.9, B.1–B.10 |
| 4 | `ThreeLevelComparePicker` | Cụm 3 nút ngang/dọc: `Mới xuất hiện` · `Tăng nặng` · `Không thay đổi` dùng làm tầng 3 cho các cơ quan | A.2 Da, A.3 Hô hấp, A.4 Tuần hoàn, A.5 Tiêu hóa |
| 5 | `LesionPhotoCompareCard` | Khung 2 cột cạnh nhau: ảnh cũ (kèm ngày chụp) vs ảnh mới hôm nay, kèm 3 lựa chọn diễn tiến (`Đỡ hơn` / `Không thay đổi` / `Lan rộng / nặng lên nhanh`) | Bước 3.1, B.10 (theo dõi tiến triển) |
| 6 | `DynamicCardList` | Biến bảng ma trận / nhiều dòng trên giấy thành danh sách thẻ xếp dọc có nút `+ Thêm ...` (viền nét đứt) và nút `Xoá`, hỗ trợ đính kèm ảnh từng dòng | B.3c (ma trận dạng tổn thương), B.6 (thuốc + chụp vỏ thuốc), B.8 (người thân) |
| 7 | `TimingMatrixRow` | Thẻ nhóm triệu chứng nhiễm trùng với 4 pill chọn nhanh `Trước` / `Đồng thời` / `Sau` / `Không`; khi chọn `Trước` hiện ô nhập khoảng cách ngày (VD: `"Cách 3 ngày"`) | A.6 Nhiễm trùng gần đây |
| 8 | `SevenDayDiaryStrip` | Dải 7 ô `T2..CN` hiển thị trạng thái đã điền (nền `primary` + tổng điểm ngày), ngày hiện tại viền nổi, cho phép chạm vào ngày hôm trước để **điền bù** | Chức năng #14 (`UAS7`) & #15 (`AAS7`) |

---

## 4. Phân tích Chi tiết 16 Chức năng Bệnh nhân (Slide — Codebase — Swagger)

> **Lưu ý đánh số**: Danh sách dưới đây giữ đúng **STT 1–16** trong bảng yêu cầu của người dùng (mục 4–7 thuộc Bước 3; mục 8–10 thuộc Nhánh A; mục 11–13 thuộc Nhánh B; mục 14–15 thuộc Nhật ký 7 ngày; mục 16 là Nhận thông tin từ bác sĩ).

### #1. Sàng lọc "Báo động đỏ" (Slide 1 & Slide 3 — Bước 0)
- **Yêu cầu từ Slide & Nghiệp vụ cập nhật**:
  - **Không cần đăng nhập**, mục tiêu hoàn thành `< 30 giây`. Luôn hiển thị đầu tiên trong tình huống cấp, kể cả với người đã có tài khoản trên máy (sau khi sàng lọc an toàn sẽ rẽ vào Login hoặc Màn 1.1 tùy trạng thái thiết bị — xem Mục `#2`).
  - **Màn Chào (Slide 1)**: Giới thiệu ngắn `"Mày đay & Phù mạch — Kiểm tra nhanh dấu hiệu nguy hiểm (~30s)"`, 2 CTA: `"Kiểm tra dấu hiệu nguy hiểm"` và `"Tôi đã có tài khoản"`.
  - **Màn 0.1**: 4 checkbox lớn, chữ to, **không icon gây phân tâm**:
    1. *Khó thở, thở khò khè hoặc cảm giác nghẹn họng*
    2. *Chóng mặt, xây xẩm mặt mày, tức ngực hoặc cảm thấy sắp ngất*
    3. *Sưng nề nhanh ở môi, lưỡi hoặc cổ họng*
    4. *Đau bụng quặn hoặc nôn mửa liên tục*
    - Nút `"Xác nhận"` + nút phụ `"Tôi không có dấu hiệu nào"`.
  - **Màn 0.2**: Nếu `≥ 1` dấu hiệu dương tính → hiện **Popup chặn luồng `"NGUY CƠ PHẢN VỆ"`**, khuyến cáo đến CSYT gần nhất hoặc dùng Adrenalin, **không cho tiếp tục khai báo**, 2 nút: `"Xem hướng dẫn & Gọi 115"` (hoặc `"Gọi cấp cứu 115"` → mở Màn 0.3) và `"Tôi đã có người hỗ trợ"`.
  - **Màn 0.3 (Cập nhật hành vi theo yêu cầu)**: Khi chuyển từ Popup 0.2 sang Màn 0.3, **ứng dụng CHƯA tự động thực hiện cuộc gọi tới cấp cứu**. Thay vào đó, Màn 0.3 đóng vai trò màn hình hướng dẫn khẩn cấp & kích hoạt cuộc gọi thủ công:
    - Hiển thị nổi bật số khẩn cấp `115` (hoặc hotline từ `config`) và lời nhắc ngắn gọn thông tin cần nói (*triệu chứng sưng nề, khó thở*).
    - Hộp hướng dẫn sơ cứu trong lúc chờ (*nằm đầu thấp, kê cao chân, không đứng lên đột ngột; nếu có bút Adrenalin, tiêm mặt ngoài giữa đùi*).
    - **Nút hành động chính `"Gọi 115"`**: Chỉ khi người dùng **chủ động nhấn nút `"Gọi 115"`** mới ghi nhận log `PUT /emergency-call` và **bật trình gọi điện (phone call service / dialer) của điện thoại** qua `Linking.openURL('tel:115')` (trên Web hiển thị hộp thoại xác nhận số & sao chép số vì trình duyệt không có dialer di động).
    - Nút phụ `"Gửi vị trí cho tổng đài"` & `"Tôi đã có người hỗ trợ"`.
    - Màu sắc giữ nhất quán theo `tokens.js`: dùng `danger (#BB2E3E)`, `danger-soft (#FEE2E2)`, thẻ trắng `surface (#FFFFFF)`, chữ `Be Vietnam Pro`.
- **Hiện trạng Codebase**:
  - [`TriageScreen.tsx`](../src/features/triage/screens/TriageScreen.tsx) hiện đang nằm sau auth (`/(app)/patient/triage`), dùng `SwitchField` nhỏ kèm danh sách lịch sử dài, thiếu màn chào, thiếu popup chặn luồng và màn 0.3 hướng dẫn sơ cứu + nút mở dialer.
  - [`triage-api.ts`](../src/features/triage/api/triage-api.ts) đã viết sẵn `getConfig`, `submit`, `attachPatient`, `recordEmergencyCall`.
- **Đối chiếu Swagger API**: **ĐÃ ĐỦ API**.
  - `GET /api/v1/triage/red-alert/config` (câu hỏi, số điện thoại mặc định `default_emergency_phone`, thông điệp cảnh báo).
  - `POST /api/v1/triage/red-alert` (nhận `application_session_id` để chạy ẩn danh không cần token).
  - `PUT /api/v1/triage/red-alert/{session_id}/emergency-call` (ghi nhận `confirmed_emergency_call`, `emergency_call_button_pressed`, `emergency_phone_number`, `emergency_call_pressed_at`).
  - `POST /api/v1/triage/red-alert/{session_id}/attach-patient` (gắn phiên sàng lọc vào bệnh nhân sau khi đăng nhập).
- **Việc FE cần triển khai**:
  - Đưa luồng Bước 0 ra route công khai `/(auth)/welcome` & `/(auth)/triage` (hoặc `/triage` ngoài `SignedInStack`) nhưng vẫn gọi được từ `PatientHomeScreen` / `PatientTrackingScreen` khi đã đăng nhập.
  - Sinh `application_session_id` (UUID) lưu ở `STORAGE_KEYS.pendingTriageSessionId` (`SecureStore`/`localStorage`); khi user đăng nhập/đăng ký thành công ở Bước 1, tự động gọi `attach-patient` ngầm rồi xóa key pending.
  - Thiết kế 4 checkbox chữ lớn theo `SelectableOptionCard`, `ContentModal`/`Dialog` chặn luồng 0.2, màn `EmergencyGuidanceScreen` (0.3) chỉ gọi `Linking.openURL('tel:...')` + `recordEmergencyCall` khi người dùng bấm nút **`Gọi 115`**.

---

### #2. Đăng nhập & Định danh bệnh nhân — 3 Kịch bản Thiết bị (Slide 4 — Bước 1)
- **Nguyên tắc lưu trạng thái trên máy (`device_has_logged_in`)**:
  - Dùng thêm khóa bền vững `STORAGE_KEYS.deviceHasLoggedIn = 'drmayday.device_has_logged_in'` trong [`secure-storage.ts`](../src/core/storage/secure-storage.ts).
  - Cờ này được bật (`'true'`) ngay khi **login thành công** (hoặc **auto-login ngay sau sign-up**), và **KHÔNG bị xóa khi user đăng xuất** (chỉ `logout` mới xóa token/session). Nhờ đó app phân biệt chính xác người dùng lần đầu cài/mở app trên máy với người đã từng đăng nhập thành công trước đó.

- **Bảng điều hướng 3 kịch bản sau khi qua Màn "Sàng lọc" nguy hiểm (Bước 0 an toàn)**:

| Kịch bản | Điều kiện | Luồng điều hướng bắt buộc | Chi tiết xử lý FE |
| --- | --- | --- | --- |
| **1. BN lần đầu dùng app & chưa có tài khoản** | `!device_has_logged_in` & chưa có TK | **Bước 0 → Màn 1.1 (trái Slide 4) → Màn Sign-up → Màn 1.2 Định danh (phải Slide 4)** → Bước 2 | Tại Màn 1.1: chọn **`Lần đầu`** + nhập **`Mã bệnh nhân HIS`** (nếu có / hoặc tạo mới). Nhấn `Tiếp tục` → chuyển sang **`SignupScreen`** (giữ `his_patient_code` trong `PatientIntakeStore`). Khi Sign-up thành công, FE tự gọi `POST /auth/login` bằng SĐT + mật khẩu vừa tạo (vì `/auth/register` không trả JWT token), set `device_has_logged_in = true`, gọi `attach-patient`, rồi chuyển thẳng sang **Màn 1.2 Thông tin định danh** (prefill sẵn Họ tên, SĐT, Giới tính, Năm sinh từ Sign-up để không phải nhập lại; bệnh nhân bổ sung Chiều cao, Cân nặng, Nghề nghiệp) → `Lưu và tiếp tục` sang Bước 2. |
| **2. BN lần đầu dùng app trên máy & đã có tài khoản** | `!device_has_logged_in` & đã có TK | **Bước 0 → Màn 1.1 (trái Slide 4) → Màn Login** → Bước 2 / Trang chủ | Dù đã có tài khoản, vì là **lần đầu dùng app trên máy này**, BN **vẫn phải đi qua giao diện bên trái Slide 4 (`Màn 1.1`)**. Trên `Màn 1.1` cung cấp lựa chọn rõ ràng (`Đã khám — tôi có mã bệnh nhân HIS` / `Tôi đã có tài khoản — Đăng nhập`), cho phép nhập/giữ mã HIS nếu có rồi chuyển sang **`LoginScreen`**. Login thành công → set `device_has_logged_in = true`, gọi `attach-patient` → sang Bước 2 (nếu đang trong luồng khai bệnh án) hoặc Trang chủ. |
| **3. BN đã dùng app ≥ 1 lần & đã login thành công trên máy** | `device_has_logged_in === true` | **Bước 0 (Sàng lọc) → Màn Login luôn** (bỏ qua `Màn 1.1`) → Bước 2 / Trang chủ | Sau khi qua Màn sàng lọc nguy hiểm Bước 0.1 an toàn, nếu phiên hiện tại chưa đăng nhập thì chuyển thẳng sang **`LoginScreen`** (bỏ qua Màn 1.1). Nếu phiên vẫn còn token hợp lệ (`status === 'signedIn'`), vào thẳng Bước 2 hoặc Trang chủ mà không bắt nhập lại. |

- **Thiết kế Màn Login (Nhất quán tuyệt đối Phương án A — Xanh ngọc tối giản)**:
  - Kế thừa & chuẩn hóa từ [`LoginScreen.tsx`](../src/features/auth/screens/LoginScreen.tsx) và [`AuthScaffold.tsx`](../src/features/auth/components/AuthScaffold.tsx):
    - **Bảng màu & Hình khối**: Nền `bg (#F4F7F6)`, card chính `surface (#FFFFFF)` bo góc `16px` + `shadows.raised`, biểu tượng thương hiệu & nút CTA chính `primary (#08665D)` (`#07534D` khi nhấn), input viền `border (#D9E3E0)` bo `12px`, font `Be Vietnam Pro` (`15px+` dễ đọc).
    - **Bố cục màn hình Login**:
      1. **Header gọn**: Nút quay lại Bước 0 (khi đi từ luồng sàng lọc khẩn cấp) + Badge logo `HeartPulse` nền `#08665D` + tên app `MayDay` + dòng phụ ngắn (*"Đăng nhập để theo dõi bệnh án & lịch hẹn"*).
      2. **Thân Card (`Card padding="lg"`)**:
         - Tiêu đề `Đăng nhập` (`variant="h1"`).
         - Input `Số điện thoại hoặc tên đăng nhập` (`TextField` + icon `UserRound`, `min-h-[48px]`).
         - Input `Mật khẩu` (`PasswordField` + icon `Lock`, nút ẩn/hiện mật khẩu).
         - Hàng tiện ích: `Checkbox` `"Ghi nhớ đăng nhập"` + liên kết `"Quên mật khẩu?"` (`tone="primary"`).
         - Nút CTA chính `"Đăng nhập"` (`variant="primary"`, `fullWidth`, màu `#08665D`).
      3. **Footer**: Gợi ý `"Chưa có tài khoản?"` + nút `"Đăng ký bệnh nhân mới"` (`variant="outline"` → dẫn sang luồng **Lần đầu**: Màn 1.1 nhập mã HIS → Sign-up → Màn 1.2).
    - Giữ nguyên cơ chế `ROLE_HOME` sau đăng nhập để không ảnh hưởng luồng đăng nhập của Bác sĩ & Admin (tài khoản Bác sĩ/Admin vẫn vào đúng dashboard vai trò của mình).

- **Chi tiết dữ liệu Màn 1.2 (Thông tin hành chính — Slide 4 phải, BA mạn A1)**:
  - Gồm 7 trường: Họ và tên, Năm sinh, Giới tính (`Nam`/`Nữ`), Số điện thoại liên hệ, Chiều cao (cm), Cân nặng (kg), Nghề nghiệp (`Công nhân`, `Nông dân`, `HS-SV`, `Cán bộ công chức`, `Khác`).
  - Ghi chú phía dưới: *"Dân tộc, địa chỉ, BHYT, người nhà… lấy tự động từ hệ thống His — không hỏi lại."*
- **Hiện trạng Codebase**:
  - Đã có [`LoginScreen.tsx`](../src/features/auth/screens/LoginScreen.tsx), [`SignupScreen.tsx`](../src/features/auth/screens/SignupScreen.tsx), [`ProfileEditScreen.tsx`](../src/features/profile/screens/ProfileEditScreen.tsx) (có `OCCUPATION_OPTIONS`, BHYT, người nhà).
  - Chưa có cờ `device_has_logged_in`, chưa có Màn 1.1 hỏi mã HIS, chưa có auto-login sau Sign-up để nối tiếp sang Màn 1.2, và chưa có 2 trường `chiều cao (cm)` & `cân nặng (kg)`.
- **Đối chiếu Swagger API**: **THIẾU MỘT PHẦN TRÊN BE**.
  - Đã có: `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `GET/PUT /api/v1/profile/person`, `GET/PUT /api/v1/profile/patient`.
  - **Thiếu**: Endpoint tra cứu/liên kết `his_patient_code` để auto-fill hành chính từ HIS; DTO `PersonProfileResponse` và `PatientProfileResponse` chưa có `height_cm`, `weight_kg`.
- **Việc FE cần triển khai**:
  - Thêm `STORAGE_KEYS.deviceHasLoggedIn` và `STORAGE_KEYS.pendingTriageSessionId` vào `secure-storage.ts`; cập nhật `logout.ts` để giữ nguyên `deviceHasLoggedIn`.
  - Xây dựng Màn 1.1 (bên trái Slide 4) và Màn 1.2 (bên phải Slide 4), hỗ trợ cả 3 kịch bản thiết bị ở bảng trên.
  - Cập nhật `SignupScreen` để nhận `his_patient_code` từ `PatientIntakeStore`, tự `login` sau khi `register` thành công (nhận session JWT), đánh dấu `deviceHasLoggedIn`, gắn `attach-patient`, rồi điều hướng thẳng sang Màn 1.2 (prefill sẵn dữ liệu vừa nhập).
  - Tạm lưu `his_patient_code`, `height_cm`, `weight_kg` trong `PatientIntakeStore` (và gửi kèm khi BE mở field trên `/profile/patient`).

---

### #3. Phân nhánh Cấp / Mạn — ngưỡng 6 tuần (Slide 5 — Bước 2)
- **Yêu cầu từ Slide**:
  - **Màn 2.1 (`Loại tổn thương`)**: *"Bạn bị nổi sẩn đỏ ngứa, hay sưng nề da không ngứa, hay cả hai?"* — 3 thẻ lớn có **ảnh minh họa thực tế** bên trái: `Mày đay` / `Phù mạch` / `Cả hai`.
  - **Màn 2.2 (`Ảnh tổn thương — photo_upload`)**: Chụp bằng camera hoặc chọn từ thư viện ảnh, kèm hướng dẫn *"Chụp vuông góc, đủ sáng, lấy cả vùng da lành xung quanh để so sánh kích thước"*, hiển thị strip thumbnail + nút `+`. Ảnh này **dùng lại cho Bước 3 và A.2 / B.3**.
  - **Màn 2.3 (`Câu phân nhánh chính`)**:
    1. *"Tình trạng của bạn đã kéo dài trên 6 tuần chưa?"* → 2 ô lớn: `Rồi (≥ 6 tuần)` | `Chưa (< 6 tuần)`.
    2. *"Mỗi nốt sẩn phù đơn lẻ thường biến mất trong bao lâu?"* → `Dưới 1 giờ` | `1 – 24 giờ` | `Trên 24 giờ`.
    - Ngay sau khi chọn: hiện callout thông báo hệ thống đã ghi nhận nhánh `MÀY ĐAY CẤP` hay `MÀY ĐAY MẠN` trước khi sang Bước 3.
- **Hiện trạng Codebase**:
  - [`MedicalRecordCreateScreen.tsx`](../src/features/medical-records/screens/MedicalRecordCreateScreen.tsx) hiện dùng `SegmentedControl` bắt bệnh nhân tự chọn `'MAN' | 'CAP'` và chọn biểu mẫu thủ công, không có wizard ảnh minh họa hay câu ngưỡng 6 tuần.
- **Đối chiếu Swagger API**: **ĐỦ CƠ BẢN**.
  - Tạo bệnh án: `POST /api/v1/patients/{patient_id}/medical-records` (`loai_benh_an: 'CAP' | 'MAN'`, `thoi_gian_khoi_phat_tuan`) hoặc `POST /api/v1/medical_records`.
  - Upload ảnh: `POST /api/v1/attachments?record_id=...&purpose_category=...`.
- **Việc FE cần triển khai**:
  - Bổ sung bộ 3 ảnh minh họa chuẩn y khoa (asset local) cho Mày đay / Phù mạch / Cả hai ở Màn 2.1.
  - Xây dựng bước 2.2 cho phép chọn nhiều ảnh trước khi tạo `record_id` (lưu tạm local URI trong store, upload ngay lên `POST /attachments` khi tạo bệnh án ở cuối Bước 2/3 hoặc sau Bước 3).
  - Tự động quyết định `branch = duration >= 6 tuần ? 'MAN' : 'CAP'` ở Màn 2.3, không bắt bệnh nhân tự hiểu thuật ngữ kỹ thuật.

---

### #4, #5, #6, #7. Sàng lọc nguy hiểm & Tiền sử dị nguyên — Bước 3 dùng chung (Slide 6)

| Mục | Tên chức năng | Thiết kế từ Slide | Đối chiếu Codebase & Swagger | Việc FE cần làm |
| --- | --- | --- | --- | --- |
| **#4** | **Đối chiếu ảnh cũ & mới (Màn 3.1)** | Hiển thị ảnh đã lưu lần trước (kèm ngày chụp, VD `28.08.2026`) cạnh ảnh mới vừa chụp ở 2.2. Hỏi: *"Bạn thấy tổn thương hôm nay so với ảnh cũ thế nào?"* (`Đỡ hơn` / `Không thay đổi` / `Lan rộng / nặng lên nhanh` tô đỏ). | Hiện [`LesionsScreen.tsx`](../src/features/lesions/screens/LesionsScreen.tsx) quản lý ảnh theo từng episode mạn tính. Swagger có `GET /lesion-photos`, `GET /attachments` theo `record_id`, **nhưng thiếu endpoint lấy ảnh gần nhất theo `patient_id` xuyên suốt các bệnh án cũ**. | Xây dựng `LesionPhotoCompareCard`; nếu là lần khám đầu (chưa có ảnh cũ) tự hiển thị trạng thái *"Lần đầu ghi nhận ảnh — ảnh này sẽ làm mốc đối chiếu cho lần sau"*; nếu đã có ảnh cũ trên các bệnh án trước thì tự nạp ảnh mới nhất để so sánh. |
| **#5** | **4 nhóm dị nguyên & tiền sử/bệnh nền (Màn 3.2)** | Hỏi yếu tố nghi ngờ đợt này theo 4 nhóm: `Thức ăn`, `Thuốc`, `Côn trùng đốt/chích`, `Yếu tố khác`. Kèm câu *"Bạn đã từng phản ứng tương tự với yếu tố này chưa?"* (`Có` / `Không` / `Không rõ`), câu tiền sử phản vệ/dị ứng (ghi rõ tác nhân) và danh sách **bệnh nền** (`hen`, `COPD`, `viêm mũi dị ứng`, `tim mạch`, `ngất tái diễn`, `rối loạn tế bào mast`, `viêm da cơ địa`). | Codebase đã có `recordsApi.upsertAllergyContext`, `upsertSelfHistory`, `upsertAcuteDiagnosis`. Swagger **ĐÃ CÓ ĐỦ** `PUT /allergy-context` (đúng 4 nhóm food/medication/insect/other + duration + previous reaction), `PUT /self-history`, `PUT /acute-diagnosis`. | Dựng form Bước 3.2 chia 2 bước nhỏ hoặc nhóm thẻ gọn: (a) 4 nhóm dị nguyên + toggle tái phản ứng; (b) Tiền sử phản vệ/dị ứng + chọn nhanh chip bệnh nền. Map thẳng sang `PUT /allergy-context` & `PUT /self-history`. |
| **#6** | **Tự động cảnh báo nhập viện & CSYT gần nhất (Màn 3.3)** | Nếu phát hiện yếu tố nguy cơ cao (VD: tiền sử phản vệ + dị nguyên nghi ngờ, bệnh nền hen/COPD, tổn thương lan rộng nhanh 24h) → hiển thị `AlertBannerCard` đỏ `"Bạn có yếu tố nguy cơ cao — Nên đến CSYT / nhập viện"` và liệt kê **từng dòng "Căn cứ cảnh báo"** minh bạch. Có nút `"Xem cơ sở y tế gần nhất"` và nút `"Tiếp tục khai báo bệnh án"` (sang #8 hoặc #11). | Chưa có trên FE. Swagger có `GET /api/v1/branches` (trả tên, địa chỉ, SĐT chi nhánh) nhưng **`BranchResponse` chưa có tọa độ GPS (`lat/lng`)** và chưa có API tính rule cảnh báo từ BE. | Cài đặt rule engine minh bạch ở FE (tách thành module cấu hình để dễ chỉnh khi bác sĩ chốt ngưỡng) + danh sách căn cứ tường minh. Nút `"Xem cơ sở y tế gần nhất"` mở `BottomSheet` liệt kê các chi nhánh từ `GET /branches`, kèm nút gọi hotline và mở Google/Apple Maps dẫn đường theo địa chỉ. |
| **#7** | **Chia sẻ dữ liệu Prefill sang B.3, B.4, B.7 (và A.2, A.8)** | Dữ liệu Bước 3 là dùng chung cho cả Nhánh A và Nhánh B, không hỏi lại ở bộ câu hỏi sau (cụ thể prefill sang `B.3`, `B.4`, `B.7`). | Chưa có cơ chế chia sẻ cross-step. | Thiết kế `PatientIntakeStore` tập trung (kèm persist offline) làm single source of truth: ảnh từ Bước 2.2 tự đổ vào `A.2` & `B.3a`; loại tổn thương ở 2.1 tự điều hướng `B.3`/`B.4`; tiền sử dị ứng & phản vệ ở 3.2 tự prefill vào `B.7` & `A.8` kèm badge `"Đã lấy từ Bước 3 — chỉ cần xác nhận"`. |

---

### #8, #9, #10. Sàng lọc Nhánh A — Mày đay cấp `< 6 tuần` (Slide 7 & Slide 8)

- **#8. Màn tư vấn mức độ trước khi khai (`A.0` — Slide 7 trái)**:
  - Khi không có yếu tố nguy hiểm ở Bước 3 (hoặc người dùng chọn tiếp tục khai báo): hiển thị thẻ xanh ngọc `"KẾT QUẢ SÀNG LỌC — Mày đay cấp thông thường"`, hướng dẫn theo dõi tại nhà và 3 mốc **bắt buộc đến CSYT ngay**: *(1) Triệu chứng nặng lên/lan rộng nhanh; (2) Xuất hiện khó thở, sưng môi–lưỡi, chóng mặt; (3) Kéo dài quá 6 tuần*.
  - Có khối ghi chú chờ bác sĩ duyệt câu chữ tư vấn OTC & 2 CTA: `"Khai báo chi tiết bệnh án"` (vào `A.map`) và `"Để sau"` (lưu sơ bộ và về Trang chủ).
- **#9. Khai báo 9 phần `A.1–A.9` (Slide 7 giữa/phải & Slide 8)**:
  - **Màn `A.map`**: Danh sách 9 phần với dấu ✓ hoàn thành / số thứ tự đang làm dở + nút `"Tiếp tục phần A.x"`.
  - **`A.1` Thời gian diễn biến**: Chip chọn nhanh (`Hôm nay`, `2 ngày trước`, `1 tuần`, `2–3 tuần`, `4–6 tuần`) + `DateField` chọn ngày cụ thể để hạn chế gõ chữ cho người lớn tuổi (kèm lưu ý nếu vượt 6 tuần sẽ đề xuất chuyển Nhánh B).
  - **Khuôn 3 tầng dùng lại cho `A.2 Da` · `A.3 Hô hấp` · `A.4 Tuần hoàn` · `A.5 Tiêu hóa`**:
    1. *Triệu chứng đợt này* (`multi_choice` bằng `SelectableOptionCard`). Riêng ở **`A.3 Hô hấp`** (thở khò khè, tiếng rít thanh quản, khó thở, nghẹn họng) và dấu hiệu sốc ở **`A.4 Tuần hoàn`** đánh dấu viền/nền `danger-soft` — khi tick chọn sẽ hiện cảnh báo và **kích hoạt lại Popup Bước 0**.
    2. *Tiền sử / bệnh nền liên quan* (`multi_choice` / text ngắn: Hen phế quản, COPD, Viêm mũi dị ứng…).
    3. *So với thường ngày* (`ThreeLevelComparePicker`: `Mới xuất hiện` / `Tăng nặng` / `Không thay đổi`).
  - **`A.6` Nhiễm trùng gần đây**: Chuyển câu hỏi mở thành lưới `TimingMatrixRow` cho 3 nhóm (*Ho/hắt hơi/đau họng/sổ mũi*, *Tiểu buốt hoặc tiểu rắt*, *Mụn hoặc nhọt*) + mục khác với lựa chọn `Trước` (nhập số ngày) / `Đồng thời` / `Sau` / `Không`.
  - **`A.7` Điều trị đã dùng, `A.8` Tiền sử bản thân (prefill từ Bước 3), `A.9` Tiền sử gia đình**: Form thẻ ngắn có trường phụ ẩn/hiện theo điều kiện.
  - **Đối chiếu Swagger API**: Đã có `PUT /api/v1/acute-exam-findings`, `PUT /api/v1/acute-diagnosis`, `PUT /api/v1/infection-status`, `PUT /api/v1/self-history`, `PUT /api/v1/medical-records/{id}`. Tuy nhiên `acute-exam-findings` gắn theo `exam_id` (do bác sĩ/buổi khám tạo), nên nếu bệnh nhân tự khai trước khi gặp bác sĩ cần chốt lưu qua `POST /api/v1/medical_records` + `PUT /medical_records/{id}/answers` (hoặc BE cho phép tạo draft exam/cập nhật trực tiếp theo `record_id`).
- **#10. Thanh tiến độ & Tự lưu giữa chừng**:
  - `StepProgressHeader` luôn hiện tiến độ hiện tại (`1/9 .. 9/9`) và badge `"Đã tự lưu"`.
  - Debounce 400ms tự lưu toàn bộ đáp án vào local storage (key theo `user_id` + `draft_id`), đồng bộ lên server khi có `record_id`. Nếu thoát app giữa chừng, hiển thị banner **"Tiếp tục bệnh án đang khai báo dở (A.x/9)"** ngay trên `PatientHomeScreen` và tab `Bệnh án`.

---

### #11, #12, #13. Sàng lọc Nhánh B — Mày đay mạn `≥ 6 tuần` (Slide 9 → Slide 15)

- **#11. Màn cảnh báo theo 4 phân nhóm (`B.0` — Slide 9 trái)**:
  - Xác định phân nhóm dự kiến từ dữ liệu Bước 2 & Bước 3:
    1. **CSU — Mày đay mạn tính tự phát**: Quản lý & điều trị lâu dài · Gợi ý thang điểm `UAS7`, `UCT`, `AAS7` (nếu có phù mạch), `AECT`.
    2. **CIndU — Mày đay mạn tính cảm ứng**: Cần test kích thích chuyên sâu (test lạnh, test áp lực) · `UCT`.
    3. **CSU đồng mắc CIndU**: Test chuyên sâu + quản lý lâu dài · Đủ 4 thang điểm.
    4. **Phù mạch đơn thuần**: Đến CSYT để đánh giá và tìm nguyên nhân.
  - Hiển thị bằng `AlertBannerCard` (giữ tông `primary` nhất quán thay vì màu đen trên mockup) + danh sách thang điểm cần theo dõi + CTA `"Bắt đầu bộ câu hỏi mạn tính"`.
- **#12. Bản đồ 10 mục `B.1–B.10` & Logic ẩn/hiện theo `B.2` (Slide 10, 11, 12)**:
  - **Màn `B.map`**: Hiển thị tiến độ 10 mục (`B.1` → `B.10`); mục `B.3` và `B.4` tự động khóa/ẩn hoặc gạch mờ cho đến khi chọn ở `B.2`.
  - **`B.1` Chẩn đoán trước khi đến khám**: 2 ô text (chẩn đoán nơi khác trước đó, chẩn đoán ban đầu khi đăng ký hôm nay), **cả hai đều cho phép bỏ trống**.
  - **`B.2` Thời gian & biểu hiện bệnh**: `Stepper` đếm số tuần khởi phát + câu hỏi quyết định nhánh con:
    - *Chỉ nổi sẩn phù* → hiện **`B.3`** (ẩn `B.4`).
    - *Chỉ phù mạch* → hiện **`B.4`** (ẩn `B.3`).
    - *Cả sẩn phù và phù mạch* → hiện **`B.3` + `B.4`** + câu so sánh thứ tự xuất hiện (`Sẩn phù trước` / `Phù mạch trước` / `Đồng thời`).
  - **`B.3` Đặc điểm sẩn phù (4 sub-step)**:
    - `B.3a`: Đang nổi sẩn phù không? (`Có`/`Không`) + gợi ý **dùng lại ảnh đã tải ở Bước 3** (hiển thị thumbnail + ngày chụp) hoặc chụp ảnh mới + vị trí xuất hiện.
    - `B.3b`: Hoàn cảnh xuất hiện (12 lựa chọn dài được gom thành nhóm chip: `Ngẫu nhiên` vs `Có yếu tố kích thích`: gãi/chà xát, tì đè/đồ chật, nóng, nước, nước nóng/thể dục/ăn cay, lạnh, rung lắc, ra nắng, vật cụ thể, khác) + cái nào thường xuyên hơn (`Ngẫu nhiên` / `Kích thích` / `Tương đương`).
    - `B.3c`: Ma trận đặc điểm sẩn phù (xem #13).
    - `B.3d`: Yếu tố làm nặng hơn (thiết kế hỗ trợ chọn nhiều sau khi bác sĩ chốt).
  - **`B.4` Đặc điểm phù mạch (3 sub-step)**:
    - `B.4a`: Hoàn cảnh xuất hiện, tách riêng nhóm `Sau khi dùng thuốc` (`NSAIDs`, `Ức chế men chuyển`, `Opioids`, `Thuốc khác`) để bệnh nhân dễ nhận biết.
    - `B.4b`: Vị trí sưng dạng chip (`Môi`, `Mí mắt`, `Lưỡi`, `Vùng khác trên mặt`, `Họng – thanh quản`, `Bàn tay`, `Bàn chân`, `Bộ phận sinh dục`), **tô đỏ `Họng – thanh quản`** (nếu kèm khó thở/nuốt vướng kích hoạt lại cảnh báo phản vệ Bước 0) + chọn `Một bên`/`Hai bên` + **tách 2 ô số riêng**: `Tổng số lần sưng` và `Số lần phải đến viện`.
    - `B.4c`: Thời gian mỗi lần sưng theo 2 nhóm (`Khi KHÔNG dùng thuốc` và `Khi CÓ dùng thuốc`), thứ tự xuất hiện, và câu cầu nối *"Trong 1 tuần gần đây có bị phù mạch không?"* để gợi ý mở phụ lục `AAS7`.
- **#13. Chuyển bảng ma trận thành thẻ dọc & Bảng thuốc chụp vỏ thuốc + `B.5–B.10` (Slide 11, 13, 14, 15)**:
  - **`B.3c` Ma trận dạng sẩn phù (`DynamicCardList`)**: Tab chuyển `Khi KHÔNG thuốc` | `Khi CÓ thuốc`; bên dưới mỗi tab là danh sách thẻ `Dạng 1`, `Dạng 2`… (`Dạng tổn thương`, `Kích thước ≤5mm / >5mm`, `Thời gian tồn tại`, `Hay xuất hiện Sáng/Chiều/Đêm`) + nút `+ Thêm một dạng tổn thương`.
  - **`B.5` Các đợt bệnh trước đây**: Gộp 8 câu gọn vào 1 màn (đã từng bị chưa, tuổi khởi phát, số đợt trước, diễn tiến liên tục/từng đợt, đã từng cấp cứu/nhập viện + số lần, mô tả thêm) → khớp `PUT /api/v1/previous-episodes`.
  - **`B.6` Thuốc đã dùng trước khám (`DynamicCardList`)**: Có/Không/Không rõ → thẻ dọc cho từng thuốc (`Tên thuốc`, `Liều dùng`, `Thời gian`, `Tuân thủ Đều/Không đều/Không rõ`, `Đáp ứng Hết hẳn/Đỡ một phần/Không đỡ`), nút `+ Thêm thuốc` và **nút chụp ảnh vỏ thuốc / đơn cũ** (từ `POST /attachments`, không bắt buộc gõ tên thuốc nếu bệnh nhân không nhớ).
  - **`B.7` Tiền sử bản thân**: 7 dòng (`Cơ địa`, `Tuyến giáp`, `Tự miễn`, `Dị ứng thuốc/thức ăn`, `Phản vệ`, `Viêm nhiễm mạn tính`, `Bệnh lý khác`) với nút chọn nhanh `Có`/`Không`/`Không rõ`. **2 mục dị ứng và phản vệ tự động prefill & tô màu `primary-soft` từ Bước 3**, bệnh nhân chỉ xác nhận hoặc sửa → khớp 100% `PUT /api/v1/self-history` (đã có sẵn trường `tien_su_viem_nhiem_man`).
  - **`B.8` Tiền sử gia đình**: Gộp 3 câu cũ thành 1 câu chung + `DynamicCardList` ghi từng người thân (quan hệ, bệnh, ghi chú) + nút `+ Thêm người trong gia đình`.
  - **`B.9` Tuân thủ, tác dụng phụ & đáp ứng (lặp lại trước mỗi lần tái khám)**:
    - `B.9a`: Tuân thủ đơn trước (4 mức) + `Vì sao không đều?` (chọn nhiều: quên uống, thấy đỡ tự giảm, tác dụng phụ, dùng không đỡ, không mua được, khác) kèm câu trấn an tâm lý.
    - `B.9b`: Tác dụng phụ (`Có`/`Không` + chip `Buồn ngủ`, `Khô miệng`, `Đau đầu`, `Tăng cân`, `Khác`), mức đáp ứng 5 bậc, ô tự do *"Bạn muốn hỏi bác sĩ điều gì trước buổi khám này?"*.
    - **Lưu ý Swagger**: Hiện BE **chưa có schema/endpoint cho B.9** (xem Mục 5).
  - **`B.10` Thư viện ảnh theo dõi tái khám**: Nhóm ảnh theo từng lần khám (`Lần khám 1`, `Lần khám 2`, `Lần khám 3 · hôm nay`), chọn loại tổn thương (`Sẩn phù`/`Phù mạch`/`Khác`) và `+ Thêm ảnh cho lần khám này` → dùng chung hạ tầng `lesion-photos` / `attachments` với Bước 3.1.

---

### #14 & #15. Nhật ký hằng ngày 7 ngày liên tiếp (`UAS7` & `AAS7` — Slide 16)

- **#14. Nhật ký hằng ngày `UAS7`**:
  - **Hiện trạng [`Uas7Screen.tsx`](../src/features/uas7/screens/Uas7Screen.tsx)**: Đã chạy tốt với `GET /uas7-scores/eligibility`, `POST /uas7-scores`, `PUT /uas7-scores/{id}`, `GET /uas7-scores/patient/{id}`, `POST /patients/{id}/uas7-cycles`, biểu đồ `ScoreBarChart`, tự tính `daily_score` & tổng `weeklyTotal` (`/ 42`).
  - **Điểm thiếu so với Slide 16**:
    1. Chưa có **dải 7 ngày (`SevenDayDiaryStrip`: `T2..CN`)** hiển thị trực quan đã điền tới ngày nào trong chu kỳ và điểm từng ngày.
    2. Chưa hỗ trợ **chọn ngày hôm trước để điền bù** (hiện đang khóa cứng `score_date = todayKey`).
    3. Chưa có **thông báo nhắc nhở cục bộ mỗi tối** (VD: 20:30 hằng ngày).
  - **Nâng cấp FE**: Thêm `SevenDayDiaryStrip` trên đầu card chấm điểm (cho phép chạm vào ô ngày hôm trước nếu chưa chấm để điền bù `score_date = yesterdayKey`; `POST /uas7-scores` trên Swagger nhận `date` nên hoàn toàn hỗ trợ điền bù nếu BE không chặn), hiển thị rõ nhãn `0đ–3đ` ở từng lựa chọn, giải thích công thức `HSS + ISS = điểm UAS ngày`, và tích hợp nhắc lịch hằng tối qua `expo-notifications`.
- **#15. Nhật ký hằng ngày `AAS7`**:
  - **Yêu cầu từ Slide 16 phải**: 6 câu cho 24h qua:
    1. Có đợt sưng phù nào trong 24h qua không? (`Có` / `Không`)
    2. Thời điểm trong ngày (`0h–8h`, `8h–16h`, `16h–0h` — chọn nhiều)
    3. Khó chịu về thể chất (đau, bỏng rát, ngứa): `Không / Nhẹ / Vừa / Nặng` (`0–3đ`)
    4. Hoạt động hằng ngày: `Không hạn chế / Nhẹ / Nặng / Không thể` (`0–3đ`)
    5. Ảnh hưởng đến ngoại hình: `Không / Nhẹ / Trung bình / Nặng` (`0–3đ`)
    6. (Mức độ tổng thể của đợt phù — cộng điểm ngày `0–15đ`, 7 ngày `0–105đ`), dùng chung `SevenDayDiaryStrip`, cho điền bù ngày hôm trước và nhắc mỗi tối.
  - **Đối chiếu Swagger & Codebase**:
    - Trên BE hiện **chưa có API `/aas7-scores` hay `/aas7-cycles`** (chỉ có 1 trường tổng `diem_aas7` trong `UpsertChronicExamFindingsRequest` cho bác sĩ nhập).
    - Slide 16 ghi rõ badge **`CHƯA DUYỆT`** (*"Cấu trúc suy luận theo AAS7 chuẩn — cần đối chiếu bản dịch chính thức trước khi dùng"*).
  - **Chiến lược FE**: Tạo `Aas7Screen.tsx` dùng chung `SevenDayDiaryStrip`, gắn banner cảnh báo nhẹ/feature flag `"Bản xem trước — chờ duyệt câu chữ & kết nối API"` khi chưa có API lưu server (hoặc lưu nháp local trước), và tự mở từ `PatientTrackingScreen` khi bệnh nhân thuộc nhóm có Phù mạch / Cả hai.
- **Ghi chú các thang điểm khác (`UCT`, `AECT`, `DLQI`, `CU-Q2oL`)**: Theo Slide 16, tài liệu hiện chỉ có trường điểm tổng do bác sĩ nhập, chưa có bộ câu hỏi từng câu tiếng Việt chuẩn hóa → chưa dựng màn hình tự chấm ở giai đoạn này, chỉ hiển thị điểm kết quả do bác sĩ ghi nếu có trên hồ sơ.

---

### #16. Nhận thông tin từ Bác sĩ — Dặn dò (`dan_do`) & Lịch hẹn tái khám (Tự thiết kế)

- **Dữ liệu đã có trên Swagger API & Codebase**:
  1. **Lịch hẹn tái khám & Dặn dò theo lần khám**:
     - `GET /api/v1/exams?record_id=...` & `GET /api/v1/exams/{exam_id}` (`ExamResponse` / `ExamDetailResponse`): trả về `instructions` (biến dặn dò từ bảng khám), `follow_up_date` (ngày hẹn tái khám), `visit_summary` (tóm tắt buổi khám), `next_visit_plan` (kế hoạch lần khám tới), `exam_date`, `visit_number`, `doctor`, `clinic`.
     - `GET /api/v1/patients/{patient_id}/medical-records/history`: trả về danh sách `ExamHistoryResponse` gồm `follow_up_date`, `visit_number`, `exam_date`, `doctor`, `clinic`.
  2. **Kết luận / Dặn dò cấp bệnh án**: `MedicalRecordDetailResponse` (được `normalizeRecord` trong `records-api.ts` map qua `instructions` / `insurance_treatment_outcome`).
  3. **Hướng dẫn ngưng thuốc trước tái khám**: `GET /api/v1/stop-instructions?prescription_id=...` (`StopInstruction[]`: `medication_to_stop`, `stop_from_date`, `duration_off_days`, `purpose`) và `PrescriptionResponse.medications_to_stop_before_follow_up` + `treatment_notes`.
  4. **Thông báo đẩy & hộp thư**: `GET /api/v1/notifications`, `PUT /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/token` (hiện [`notification-navigation.ts`](../src/features/notifications/components/notification-navigation.ts) mới xử lý `prescription` và `lab_result`, chưa có nhánh cho `follow_up` / `appointment` / `instructions`).

- **Thiết kế Giao diện & UX (nhất quán `tokens.js`)**:
  1. **Widget `"Lịch tái khám & Dặn dò mới"` trên `PatientHomeScreen`**:
     - Hiển thị ngay dưới banner UAS7 nếu bệnh nhân có `follow_up_date >= today`: ngày tái khám (VD: *Thứ Năm, 24/12/2026*), tên bác sĩ, phòng khám/chi nhánh, chip đếm ngược (`Còn 3 ngày`).
     - Có 2 nút nhanh: `"Xem dặn dò"` và (khi còn `≤ 3 ngày` trước hẹn) CTA nổi bật `"Khai báo trước tái khám (B.9–B.10)"`.
  2. **Màn hình chuyên biệt `DoctorAdviceScreen` (`/patient/follow-up` + gắn lối vào trong `MedicalRecordDetailScreen`)**:
     - **Khối 1 — Thẻ Lịch hẹn tái khám (`primary-soft` card)**: Ngày giờ hẹn, Bác sĩ phụ trách, Chi nhánh/Phòng khám, `next_visit_plan`, nút bật/tắt `"Nhắc trước 1 ngày & 3 ngày"`.
     - **Khối 2 — Dặn dò của bác sĩ (`instructions` / `dan_do`)**: Thẻ nổi bật dễ đọc (`15px`, icon `Stethoscope` / `FileText`), tách rõ **Lời dặn chăm sóc & điều trị** (`exam.instructions` + `record.instructions`) và **Tóm tắt buổi khám** (`visit_summary`).
     - **Khối 3 — Cảnh báo Ngưng thuốc trước tái khám (`warning-soft` card)**: Tự động tổng hợp từ `stop-instructions` của đơn thuốc hiện hành (VD: *"Ngưng Loratadine trước 5 ngày (từ 19/12) để làm test kích thích"*), kèm badge trạng thái `"Đã đến ngày cần ngưng"` nếu `today >= stop_from_date`.
     - **Khối 4 — Timeline lịch sử các lần khám & dặn dò cũ**: Dùng component `Timeline` có sẵn để bệnh nhân xem lại dặn dò qua từng lần tái khám.
  3. **Thông báo nhắc trước ngày hẹn**:
     - **Remote push + In-app**: Mở rộng `getNotificationRoute` trong `notification-navigation.ts` cho loại thông báo tái khám/dặn dò → điều hướng thẳng vào `/patient/follow-up?recordId=...`.
     - **Local Notification Scheduler** (`expo-notifications`): Khi fetch được `follow_up_date` hoặc `stop_from_date` mới từ API, app tự đặt lịch nhắc cục bộ ở máy bệnh nhân: (a) Đúng ngày `stop_from_date` nếu có thuốc cần ngưng; (b) Trước ngày hẹn **1 ngày** nhắc điền **B.9–B.10** và mang giấy tờ/ảnh theo dõi khi đi khám; (c) Sáng ngày hẹn khám.

---

## 5. Tổng hợp Khoảng trống Backend (BE Gaps) & Các điểm cần chốt

### 5.1. Bảng Khoảng trống Backend API (Swagger hiện tại vs Yêu cầu 16 chức năng)

| STT | Hạng mục thiếu trên Backend | Tác động tới chức năng | Hướng FE làm trước (không bị block) |
| --- | --- | --- | --- |
| 1 | Tra cứu hồ sơ theo `his_patient_code` & thiếu trường `height_cm`, `weight_kg` trên Profile | #2 (Bước 1.1 & 1.2) | Cho nhập tay & lưu cục bộ trong `PatientIntakeStore`; tự map ngay khi BE thêm field vào `/profile/patient` |
| 2 | API lấy ảnh tổn thương gần nhất theo `patient_id` trên mọi bệnh án (kể cả CAP) | #4 (Bước 3.1) | Tổng hợp client-side từ danh sách bệnh án + `GET /attachments?record_id=...` / `GET /lesion-photos` |
| 3 | Tọa độ `latitude`, `longitude` trong `BranchResponse` (`GET /branches`) | #6 (Bước 3.3 — CSYT gần nhất) | Hiển thị danh sách chi nhánh từ `GET /branches` + mở bản đồ chỉ đường theo `address` |
| 4 | Endpoint / cấu hình ngưỡng cảnh báo nguy cơ cao Bước 3 | #6 (Bước 3.3) | Tách rule engine thành config file phía FE để dễ cập nhật theo bác sĩ |
| 5 | Endpoint/quyền cho BN lưu trực tiếp bệnh án tự khai Nhánh A (`A.1–A.9`) & Nhánh B (`B.1–B.8`) khi chưa có `exam_id` | #9, #12, #13 | Lưu qua **Dynamic Form (`POST /medical_records` + `answers`)** kết hợp `POST /patients/{id}/medical-records`, `PUT /allergy-context`, `PUT /self-history`, `PUT /previous-episodes`, `PUT /infection-status` |
| 6 | Schema & API cho `B.9` (tuân thủ, lý do, tác dụng phụ, mức đáp ứng, câu hỏi gửi bác sĩ) và `B.10` (ảnh gắn theo lần hẹn) | #13 (`B.9–B.10`) | Dựng UI hoàn chỉnh; `B.10` dùng `POST /attachments` với `purpose_category`; `B.9` tạm serialize vào Dynamic Form answers hoặc lưu local chờ endpoint |
| 7 | API nhật ký hằng ngày `AAS7` (`/aas7-scores`, `/aas7-cycles`) | #15 (`AAS7`) | Đặt sau feature flag `"Bản xem trước — chưa lưu server"` cho đến khi BE mở API |
| 8 | Bộ câu hỏi chuẩn `UCT`, `AECT`, `DLQI`, `CU-Q2oL` | Phụ lục Slide 16 | Chưa dựng form câu hỏi; chỉ hiển thị điểm tổng bác sĩ nhập (nếu có) |

### 5.2. 9 Điểm lâm sàng & nghiệp vụ còn mở (tổng hợp từ Slide 17)
1. Số gọi khẩn cấp ở Bước 0: dùng **115 quốc gia** hay **hotline cấp cứu riêng của bệnh viện**?
2. Hạ tầng lưu và gắn mốc thời gian ảnh xuyên suốt cho Bước 3.1 & B.10.
3. Ngưỡng chính xác kích hoạt cảnh báo nhập viện ở Bước 3.3.
4. Câu chữ y khoa cho lời khuyên *"theo dõi tại nhà / dùng thuốc OTC"* ở Nhánh A (`A.0`).
5. Kiến trúc đồng bộ dữ liệu prefill Bước 3 → `B.3`, `B.4`, `B.7` trên database BE.
6. Bác sĩ xác nhận lại các câu mang nhãn `SUY LUẬN` ở `B.3–B.8` có đúng để bệnh nhân tự khai không (và câu làm nặng hơn ở `B.3d` dùng chọn một hay chọn nhiều).
7. Phê duyệt bản dịch tiếng Việt chính thức của **6 câu `AAS7`** và bổ sung schema `B.9–B.10`.
8. Cung cấp bộ câu hỏi tiếng Việt chuẩn hóa cho `UCT`, `AECT`, `DLQI`, `CU-Q2oL`.
9. Chốt schema bảng biến bác sĩ cho Nhánh Cấp (giảm phụ thuộc vào `exam_id` khi BN tự khai).

### 5.3. Thư viện FE cần cân nhắc bổ sung vào `package.json`
- `expo-notifications`: Đặt lịch nhắc cục bộ hằng tối (UAS7/AAS7) và nhắc trước ngày tái khám / ngưng thuốc.
- `expo-location` *(tùy chọn)*: Chỉ cài nếu chốt triển khai nút `"Gửi vị trí cho tổng đài"` ở màn 0.3.
- Bộ 3 ảnh minh họa tổn thương (`wheal.png`, `angioedema.png`, `both.png`) lưu trong `assets/images/triage/`.

---

## 6. Kế hoạch Triển khai Frontend theo từng Phase (6 Phases — Ưu tiên Mobile trước)

> [!NOTE]
> **Đồng bộ với commit `53d9b2f` (`useLayoutMode` & `LoginWebLayout`)**:
> - Hệ thống đã có hook `useLayoutMode()` (`src/shared/hooks/useLayoutMode.ts`) phân biệt `isDesktopWeb` vs `isMobileUI`.
> - Giai đoạn hiện tại triển khai **100% giao diện Mobile (`isMobileUI`) trước**, tách toàn bộ logic (`store`, `hooks`, `rules`, `schemas`, `api`) ra khỏi presentation layer để đội Web sau này chỉ cần bổ sung layout Desktop Web (`if (isDesktopWeb) return <*WebLayout ... />`) mà không phải viết lại nghiệp vụ.
> - Giữ nguyên điểm vào `LoginWebLayout` cho Desktop Web tại `src/app/index.tsx`; trên Mobile cho phép đi từ Bước 0 (`/(auth)/triage`) khi chưa đăng nhập.

Kiến trúc code tuân thủ phân tầng `app -> features -> core -> shared`; đóng gói luồng sàng lọc & khai báo mới vào feature `src/features/patient-intake/` (và mở rộng các feature sẵn có `triage`, `uas7`, `medical-records`, `notifications`, `home`), giao tiếp chéo feature qua `index.ts`.

| Phase | Trọng tâm & Chức năng phủ | Deliverables chính (Files / Routes) | Tiêu chí nghiệm thu (DoD) |
| --- | --- | --- | --- |
| **Phase 0** | Nền tảng UI Kit, Store, Cờ thiết bị & Routing công khai | • 8 component mới trong `src/features/patient-intake/components/`<br>• `PatientIntakeStore` (AsyncStorage/SecureStore auto-save draft theo `user_id`)<br>• Thêm `STORAGE_KEYS.deviceHasLoggedIn` & `STORAGE_KEYS.pendingTriageSessionId` trong `secure-storage.ts` (không xóa `deviceHasLoggedIn` khi logout) + helper `resolvePostTriageRoute` cho 3 kịch bản<br>• Tách route công khai `/(auth)/welcome` & `/(auth)/triage` | `typecheck` & `lint` pass; draft tự lưu & khôi phục sau reload; helper định tuyến trả đúng đường dẫn cho cả 3 kịch bản thiết bị; không phá vỡ luồng login Bác sĩ/Admin |
| **Phase 1** | Luồng đầu vào & an toàn (**#1 → #7**: Bước 0 → Bước 3) | • Nâng cấp `TriageScreen` (0.1 → Popup 0.2 → Màn 0.3 hướng dẫn sơ cứu + nút **`Gọi 115`** chỉ bật dialer `tel:115` khi user bấm + `emergency-call` + `attach-patient`)<br>• Bước 1 (3 kịch bản): Màn 1.1 (`Lần đầu` + nhập mã HIS / `Đã có tài khoản`), chuẩn hóa `LoginScreen` (Phương án A `#08665D`), `SignupScreen` auto-login sau đăng ký nối thẳng sang Màn 1.2 Thông tin định danh (prefill từ Sign-up), và cơ chế sau Bước 0 đi thẳng Login ở lần dùng tiếp theo<br>• Bước 2 (3 ảnh mẫu + `photo_upload` + ngưỡng 6 tuần) & Bước 3 (đối chiếu ảnh + 4 nhóm dị nguyên + rule cảnh báo + `BottomSheet` CSYT gần nhất) | Hoàn tất sàng lọc Bước 0 không cần login `< 30s`; Màn 0.3 không tự gọi trước khi bấm `Gọi 115`; kiểm chứng đủ 3 kịch bản Đăng nhập/Đăng ký/Màn 1.1/Màn 1.2; rẽ đúng `< 6w` / `≥ 6w`; màu sắc nhất quán 100% Phương án A |
| **Phase 2** | Nhánh A — Mày đay cấp `< 6 tuần` (**#8 → #10**) | • `AcuteAdviceScreen` (`A.0`)<br>• `AcuteMapScreen` (`A.map`) & `AcuteStepScreen` (`A.1–A.9`)<br>• Dùng lại khuôn 3 tầng cho `A.2–A.5`, `TimingMatrixRow` cho `A.6`, trigger lại Bước 0 khi chọn triệu chứng đỏ ở `A.3` | Điền đủ 9 phần với thanh tiến độ + tự lưu; thoát ra vào lại tiếp tục đúng phần dở; tạo/lưu bệnh án cấp thành công |
| **Phase 3** | Nhánh B — Mày đay mạn `≥ 6 tuần` (**#11 → #13** phần lần đầu) | • `ChronicGroupBannerScreen` (`B.0`: 4 phân nhóm)<br>• `ChronicMapScreen` (`B.map`) & `B.1–B.8`: logic ẩn/hiện `B.3`/`B.4` theo `B.2`, thẻ ma trận `B.3c`, vị trí đỏ `Họng – thanh quản` ở `B.4b`, thẻ thuốc + chụp vỏ thuốc `B.6`, prefill xanh `B.7`, thẻ người thân `B.8` | Ẩn/hiện `B.3`, `B.4` chính xác theo `B.2`; không hỏi lại dữ liệu dị ứng/phản vệ đã có ở Bước 3; tạo/lưu hồ sơ mạn tính thông suốt |
| **Phase 4** | Tái khám `B.9–B.10` & Nhận thông tin từ bác sĩ (**#13** tái khám + **#16**) | • `PreVisitFollowUpScreen` (`B.9a`, `B.9b`, `B.10` thư viện ảnh theo lần khám)<br>• `DoctorAdviceScreen` (`/patient/follow-up`: lịch hẹn, `instructions`/`dan_do`, cảnh báo ngưng thuốc `stop-instructions`, timeline)<br>• Mở rộng `notification-navigation.ts` & local reminder trước ngày hẹn | Bệnh nhân thấy widget lịch tái khám + dặn dò ngay ở Trang chủ; xem rõ thuốc cần ngưng; nhận thông báo nhắc trước ngày hẹn và điền `B.9–B.10` |
| **Phase 5** | Nhật ký hằng ngày `UAS7` & `AAS7` (**#14 → #15**) | • Nâng cấp `Uas7Screen.tsx`: `SevenDayDiaryStrip`, cho phép điền bù ngày hôm trước, nhắc mỗi tối (`expo-notifications`)<br>• Xây dựng `Aas7Screen.tsx` (6 câu, dải 7 ngày, tự cộng điểm) sau feature flag chờ duyệt | `UAS7` hiển thị dải 7 ngày chính xác, điền bù được hôm qua và tự cộng điểm; `AAS7` hoạt động trơn tru dưới chế độ preview chờ BE |
| **Phase 6** | Tối ưu Trang chủ, Responsive & QA toàn diện | • Cập nhật `PatientHomeScreen` & `PatientTrackingScreen` (tiếp tục bệnh án dở, lối vào Bước 0/Tái khám/UAS7/AAS7)<br>• Kiểm tra responsive Mobile & Web, offline draft fallback<br>• Chạy `npm run typecheck`, `npm run lint`, kiểm thử luồng end-to-end | 0 lỗi TypeScript & ESLint; giao diện nhất quán 100% token Xanh ngọc tối giản; đáp ứng đủ 16/16 chức năng |

---

## 7. Thứ tự ưu tiên triển khai thực tế
1. **Làm ngay không chờ BE**: Phase 0 → Phase 1 (trừ tra cứu HIS dùng fallback nhập tay) → Phase 4 phần `#16 DoctorAdviceScreen` (API `exams`, `stop-instructions`, `notifications` đã sẵn sàng) → Phase 5 phần `#14 UAS7`.
2. **Chốt nhanh với Bác sĩ & Team BE song song trong lúc làm Phase 0–1**: Chốt phương án lưu `A.1–A.9` và `B.1–B.8` (dùng Dynamic Form template trên BE hay mở API riêng), chốt schema `B.9–B.10` và bản dịch + API `AAS7`.
