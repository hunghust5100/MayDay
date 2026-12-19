# Danh sách Các Điểm Còn Phụ Thuộc Backend (MayDay App)

> **Cập nhật:** 2026-12-19 (sau nghiệm thu Phase 7 — Desktop Web Admin & Bệnh nhân)  
> **Nguồn đối chiếu:** `API/công_việc_hiện_tại/api-docs.json` (OpenAPI 3.1.0, `http://160.191.46.107:8090`) và `API/công_việc_hiện_tại/Phân_công_công_việc.xlsx`.

---

## 1. Bảng tổng hợp các hạng mục phụ thuộc Backend

| # | Hạng mục | Checklist Excel | Hiện trạng Backend (`api-docs.json`) | Cách FE đang xử lý (Fallback) | Yêu cầu phía Backend |
| --- | --- | --- | --- | --- | --- |
| 1 | **Nhật ký AAS7 (Phù mạch 7 ngày)** | Bệnh nhân #21 | Chưa có endpoint `/api/v1/aas7-scores` hoặc chu kỳ AAS7 | Lưu cục bộ (local storage / context), hiển thị đầy đủ 6 câu hỏi, dải 7 ngày, tự cộng điểm (`/15đ` ngày, `/105đ` tuần) và gắn banner `"Bản xem trước — lưu cục bộ, chờ duyệt câu chữ & API Backend"` | Bổ sung bộ API `GET/POST/PUT /api/v1/aas7-scores` & chu kỳ tương tự `UAS7` |
| 2 | **Trước tái khám B.9 (Tuân thủ, tác dụng phụ, câu hỏi bác sĩ)** | Bệnh nhân #19 | Chưa có endpoint riêng để lưu dữ liệu câu hỏi B.9a / B.9b | Lưu cục bộ trong `PatientIntakeContext` (auto-save) và upload ảnh B.10 qua `mediaApi` (`/api/v1/attachments`) | Mở endpoint lưu phiếu trước tái khám B.9 hoặc chuẩn hóa mã mẫu phiếu động cho B.9 |
| 3 | **Mã `HIS`, `height_cm`, `weight_kg` trong hồ sơ bệnh nhân** | Bệnh nhân #3 | `PatientProfileResponse` & `PersonProfileResponse` chưa có các trường `his_patient_code`, `height_cm`, `weight_kg` | Đọc và lưu qua `PatientIntakeContext` trên cả Mobile và Desktop Web | Bổ sung 3 trường `his_patient_code`, `height_cm`, `weight_kg` vào schema & API `GET/PUT /api/v1/profile/patient` |
| 4 | **Tọa độ `latitude` / `longitude` của Chi nhánh** | Bệnh nhân #10 | `BranchResponse` (`GET /api/v1/branches`) chỉ có `name`, `address`, `phone`, chưa có `latitude` / `longitude` | `NearestClinicsWebModal` & Mobile hiển thị danh sách chi nhánh và mở chỉ đường Google Maps bằng truy vấn `address` | Bổ sung `latitude`, `longitude` vào `BranchResponse` để hỗ trợ tính khoảng cách & sắp xếp CSYT gần nhất |
| 5 | **Lỗi HTTP 500 trên `GET /api/v1/permissions` khi thiếu filter** | Admin #9 | BE từng trả HTTP 500 / code `1012` (lỗi tham số null PostgreSQL) khi gọi không kèm `keyword` và `permission_group` | `adminApi.permissions` tự động fallback lần 1 với `keyword: '%'`, lần 2 với `keyword: '%', permission_group: '%'` và có UI báo lỗi + nút Thử lại | Vá query SQL xử lý tham số `null`/rỗng trên `GET /api/v1/permissions` (tương tự `GET /api/v1/admin/staff` và `GET /api/v1/branches`) |
| 6 | **Trường `work_place` (Nơi làm việc) trong hồ sơ cá nhân** | Bệnh nhân #25 | `PersonProfileResponse` / `PUT /api/v1/profile/person` không có trường `work_place` | Đã ẩn trường này trên màn Sửa hồ sơ (`ProfileEditScreen` & `PatientProfileEditWebView`) để tránh mất dữ liệu khi lưu | Nếu nghiệp vụ cần lưu nơi làm việc, bổ sung field `work_place` vào API cập nhật hồ sơ |

---

## 2. Chi tiết kỹ thuật & Vị trí mã nguồn liên quan

### 2.1. AAS7 (`/patient/aas7`)
- **File FE:** `src/features/uas7/screens/Aas7Screen.tsx`, `src/features/uas7/components/web/Aas7WebView.tsx`
- **Tình trạng:** Đã có đủ 6 câu hỏi, chấm điểm tự động và điền bù ngày hôm qua. Khi BE mở API, chỉ cần nối mutation/query tương tự `src/features/uas7/api/uas7-api.ts` và gỡ banner xem trước.

### 2.2. Phiếu trước tái khám B.9 (`B.9a`, `B.9b`) & Ảnh B.10
- **File FE:** `src/features/patient-intake/screens/PreVisitFollowUpScreen.tsx`, `src/features/patient-intake/components/web/PreVisitFollowUpWebView.tsx`
- **Tình trạng:** Ảnh chụp hôm nay (`B.10`) đã upload lên server qua `mediaApi`. Các câu trả lời `B.9a` (mức tuân thủ, lý do) và `B.9b` (tác dụng phụ, đáp ứng, câu hỏi gửi bác sĩ) hiện được lưu bền vững trong draft local.

### 2.3. Định danh mở rộng (`his_patient_code`, `height_cm`, `weight_kg`)
- **File FE:** `src/features/patient-intake/screens/IdentityFormScreen.tsx`, `src/features/patient-intake/components/web/IdentityFormWebView.tsx`, `src/features/profile/api/profile-api.ts`
- **Tình trạng:** Các trường tiêu chuẩn (`full_name`, `year_of_birth`, `gender`, `career`, ...) đã đồng bộ với `PUT /api/v1/profile/patient` & `PUT /api/v1/profile/person`. 3 trường mở rộng lưu tạm trong `PatientIntakeContext`.

### 2.4. Cơ sở y tế gần nhất (`lat`/`lng`)
- **File FE:** `src/features/patient-intake/components/web/NearestClinicsWebModal.tsx`, `src/features/facilities/api/facilities-api.ts`
- **Tình trạng:** Đã gọi `GET /api/v1/branches`, hiển thị đầy đủ thông tin liên hệ và tạo liên kết `https://www.google.com/maps/search/?api=1&query=<address>`.

### 2.5. Bug `GET /api/v1/permissions` (và fallback `keyword: '%'` ở Admin)
- **File FE:** `src/features/admin/api/admin-api.ts` (`permissions`, `staffList`), `src/features/admin/components/web/RbacWebView.tsx`, `src/features/admin/components/web/RoleDetailWebView.tsx`
- **Tình trạng:** Đã bọc fallback tự động khi BE trả `HTTP 500` hoặc `code: '1012'`. Cần kiểm tra lại trực tiếp trên live server bằng `npm run smoke:api` sau khi BE deploy bản vá.

---

## 3. Lưu ý giới hạn nền tảng Web (không phải lỗi BE)
- **Nhắc lịch UAS7 cục bộ (`expo-notifications`)**: Chỉ hỗ trợ lập lịch thông báo cục bộ trên iOS/Android. Trên Desktop Web, `Uas7WebView` hiển thị ghi chú hướng dẫn người dùng bật nhắc nhở trên ứng dụng di động (hoặc dùng Web Push nếu sau này bổ sung Service Worker + VAPID từ BE).
- **Gọi khẩn cấp `115` trên Desktop Web**: Trình duyệt máy tính không tự quay số như điện thoại, nên `TriageWebView` mở hộp thoại hiển thị số lớn kèm nút **Sao chép số `115`**, liên kết `tel:115` và vẫn ghi log `PUT /api/v1/triage/red-alert/{sessionId}/emergency-call`.
