# Kế hoạch Triển khai Giao diện Desktop Web — Màn Admin & Bệnh nhân (MayDay App)

> **Phạm vi nhiệm vụ:** Xây dựng giao diện **Desktop Web** hoàn chỉnh cho toàn bộ các màn **Admin**, **Bệnh nhân** và đồng bộ các màn **Auth dùng chung** trên codebase `drmayday-app` (Expo Router Web).
> **Nguyên tắc bất biến:** **KHÔNG đụng đến giao diện & luồng Mobile (`isMobileUI`)** và không làm ảnh hưởng các màn Bác sĩ (`/doctor/*`).

---

## 1. Tài liệu tham chiếu & Quyết định đã chốt

### 1.1. Nguồn tham chiếu
- **Web deploy hiện tại:** `https://drmayday-app.vercel.app/` (xem `API/công_việc_hiện_tại/web.html`, [vercel.json](../vercel.json)).
- **Phong cách Desktop Web mẫu:** `API/công_việc_hiện_tại/drmayday_b_nh_n_b_c_s.html` (tham khảo bố cục Topbar cố định `58px`, Sidebar trái, thẻ `16px`, lưới nhiều cột, bảng dữ liệu `.tbl`, pill trạng thái có chấm tròn, thanh hành động cố định đáy `.actionbar`).
- **Checklist chức năng:** `API/công_việc_hiện_tại/Phân_công_công_việc.xlsx` (sheet `Màn Admin` — 19 mục; sheet `Màn bệnh nhân` — 25 mục).
- **Đặc tả API Backend:** `API/công_việc_hiện_tại/api-docs.json` (OpenAPI 3.1.0, `http://160.191.46.107:8090`, 34 controller, 278 schemas).
- **Kế hoạch chức năng Bệnh nhân:** [docs/patient-features-fe-plan.md](./patient-features-fe-plan.md).

### 1.2. Các quyết định đã chốt
| Hạng mục | Quyết định |
| --- | --- |
| **Phạm vi màn hình** | Làm đầy đủ toàn bộ các màn **Auth còn lại**, **Admin (~20 route)** và **Bệnh nhân (~26 route)**. |
| **Khung điều hướng Web** | **Topbar cố định (màu `primary`) + Sidebar trái** cho cả Admin và Bệnh nhân (ẩn Bottom `TabBar` khi ở `isDesktopWeb`). |
| **Design Token & Font** | Giữ nguyên token màu (`primary: #08665D`, `bg: #F4F7F6`, `surface: #FFFFFF`, `border: #D9E3E0`…) và font `Be Vietnam Pro` trong [src/shared/theme/tokens.js](../src/shared/theme/tokens.js) — đồng bộ 100% với [LoginWebLayout.tsx](../src/features/auth/components/LoginWebLayout.tsx) và Mobile. |
| **Điểm vào Desktop Web** | Giữ nguyên [src/app/index.tsx](../src/app/index.tsx): Desktop Web chưa đăng nhập vào thẳng `/login` (Mobile giữ nguyên `/triage`). |
| **Thứ tự triển khai** | Web Shell & UI Kit dùng chung → Auth Web → Admin Web → Bệnh nhân Web → QA & Đối chiếu checklist. |

---

## 2. Kiến trúc Tách biệt Desktop Web vs Mobile (Zero-Regression cho Mobile)

### 2.1. Cơ chế nhận diện thiết bị
Sử dụng duy nhất hook [useLayoutMode](../src/shared/hooks/useLayoutMode.ts):
- `isDesktopWeb`: `Platform.OS === 'web' && width >= 960 && height >= 480 && hasFinePointer`
- `isMobileUI`: `!isDesktopWeb` (toàn bộ iOS, Android, trình duyệt di động, cửa sổ hẹp).

### 2.2. Quy tắc viết code đảm bảo không chạm Mobile
1. **Không sửa JSX/style nhánh Mobile** trong các file `*Screen.tsx` hiện có.
2. **Tách Presentation cho Desktop Web**:
   - Mọi logic (state, React Query hooks, form, handlers, permissions) giữ nguyên ở `*Screen.tsx` (hoặc trích thành custom hook cùng feature nếu file lớn).
   - Tạo component giao diện Desktop Web riêng dạng `<ScreenName>WebView.tsx` (đặt trong `components/web/` của từng feature).
   - Trong `*Screen.tsx`, chỉ thêm nhánh sớm:
     ```tsx
     const { isDesktopWeb } = useLayoutMode();
     if (isDesktopWeb) {
       return <ExampleWebView {...viewProps} />;
     }
     // Giữ nguyên 100% phần render Mobile bên dưới
     ```
3. **Không làm thay đổi hành vi của `TabBar`, `Screen`, `BottomSheet` trên Mobile/Doctor**:
   - Tại `src/app/(app)/admin/_layout.tsx` và `src/app/(app)/patient/_layout.tsx`: khi `isDesktopWeb === true`, bọc `<RoleStack />` bên trong `DesktopAppShell` (Topbar + Sidebar trái) để **mọi route con** (kể cả stack screen ngoài `(tabs)`) đều giữ khung điều hướng cố định.
   - Tại `src/app/(app)/admin/(tabs)/_layout.tsx` và `src/app/(app)/patient/(tabs)/_layout.tsx`: khi `isDesktopWeb === true`, truyền `tabBar={() => null}` để ẩn thanh tab dưới đáy; khi `isMobileUI === true` giữ nguyên `<TabBar />`.
   - Với các thành phần đặc thù Desktop (Bảng dữ liệu, Modal trung tâm/Drawer, Thanh lọc ngang, Actionbar cố định đáy), xây dựng mới tại `src/shared/ui/web/` thay vì sửa đè component mobile.

---

## 3. Quy chuẩn Thiết kế Desktop Web (kết hợp `tokens.js` + bố cục Mockup HTML)

| Thành phần | Quy chuẩn áp dụng |
| --- | --- |
| **Topbar (`58px`)** | Nền `bg-primary` (`#08665D`), chữ trắng (`on-primary`), đổ bóng nhẹ `shadows.primary`; trái: nút thu gọn sidebar + logo `MayDay` + nhãn phân hệ (`Quản trị hệ thống` / `Cổng bệnh nhân`); phải: thông báo nhanh (Bệnh nhân) + chip tài khoản (Avatar, tên, vai trò, menu Đổi mật khẩu / Đăng xuất). |
| **Sidebar trái (`260px`, thu gọn `72px`)** | Nền `bg-surface` (`#FFFFFF`), viền phải `border-border` (`#D9E3E0`); mục đang chọn nền `bg-primary-soft` (`#E1F3ED`) + chữ/icon `text-primary` + vạch nhấn trái; hỗ trợ badge số lượng (VD thông báo chưa đọc). |
| **Vùng nội dung chính** | Nền `bg-bg` (`#F4F7F6`), padding `24px–32px`, giới hạn bề rộng linh hoạt (`max-w-[1360px]` cho danh sách/bảng, `max-w-[1120px]` cho form/wizard). |
| **Header trang (`WebPageHeader`)** | Breadcrumb (khi ở màn con) + Tiêu đề `H1` (`24–26px`) + mô tả phụ + nhóm nút hành động chính bên phải. |
| **Bảng dữ liệu (`WebDataTable`)** | Header nền `bg-surface-2` (`#ECF2F0`), dòng phân cách `border-border`, hover hàng nền nhạt, cột thao tác bên phải (Xem / Sửa / Khóa / Xóa có tooltip), phân trang hoặc nút "Tải thêm" tích hợp `usePaginatedQuery`. |
| **Pill trạng thái (`WebStatusPill`)** | Chấm tròn `6px` + chữ `12px semibold` bo tròn `999px`, dùng đúng 5 nhóm token `primary` / `success` / `info` / `warning` / `danger` / `neutral`. |
| **Modal / Drawer (`WebModal`, `WebSideDrawer`)** | Thay thế `BottomSheet` trên Desktop Web (phân công công tác, thêm/sửa phòng khám, lọc nâng cao, danh sách CSYT gần nhất, chọn ảnh). Hỗ trợ bấm `Esc` hoặc nền mờ để đóng. |
| **Thanh hành động cố định (`WebStickyActionBar`)** | Dành cho các form dài & wizard (Mẫu phiếu khám, Khai báo Nhánh A/B, Tái khám): nền `bg-surface`, viền trên `border-border`, trái hiện trạng thái `"Đã tự lưu"`, phải đặt `Bước trước` / `Lưu nháp` / `Bước tiếp` / `Hoàn tất`. |

### 3.1. Danh mục Sidebar theo vai trò

**Admin Sidebar (8 mục chính — truy cập 1-click không cần vòng qua Trang chủ):**
1. Tổng quan (`/admin`)
2. Người dùng (`/admin/users`)
3. Phân quyền (`/admin/rbac`)
4. Cơ sở vật chất (`/admin/facilities`)
5. Mẫu phiếu khám (`/admin/templates`)
6. Danh mục y khoa (`/admin/catalogs`)
7. Hồ sơ bệnh án (`/admin/records`)
8. Tài khoản (`/admin/account`)

**Bệnh nhân Sidebar (nhóm theo hành trình sử dụng):**
- *Tổng quan & Khám bệnh*:
  1. Trang chủ (`/patient`)
  2. Khai báo bệnh án (`/patient/intake/classify` hoặc tiếp tục bản nháp)
  3. Hồ sơ bệnh án (`/patient/records`)
  4. Dặn dò & Tái khám (`/patient/follow-up`)
- *Theo dõi hằng ngày*:
  5. Tổng quan theo dõi (`/patient/tracking`)
  6. Nhật ký UAS7 (`/patient/uas7`)
  7. Nhật ký AAS7 (`/patient/aas7`)
  8. Tổn thương da (`/patient/lesions`)
- *Điều trị & Tiện ích*:
  9. Đơn thuốc (`/patient/prescriptions`)
  10. Kết quả xét nghiệm (`/patient/labs`)
  11. Sàng lọc khẩn cấp (`/patient/triage` — có điểm nhấn cảnh báo nhẹ)
  12. Thông báo (`/patient/notifications` — kèm badge chưa đọc)
  13. Hồ sơ & Tài khoản (`/patient/account`)

---

## 4. Bảng theo dõi Tiến độ Tổng thể

| Phase | Nội dung chính | Trạng thái | Tiến độ |
| --- | --- | --- | --- |
| **Prep** | Đồng bộ môi trường local (`npm ci`, `.env`, `typedRoutes`, `typecheck`, `lint`) | 🟢 Hoàn tất | 100% |
| **Phase 0** | Nền tảng Desktop Web Shell & Shared Web UI Kit (`src/shared/ui/web/`) | 🟢 Hoàn tất | 100% |
| **Phase 1** | Đồng bộ các màn Auth & Đổi mật khẩu trên Desktop Web (4 màn) | 🟢 Hoàn tất | 100% |
| **Phase 2** | Admin Web — Tổng quan, Người dùng & Phân quyền RBAC (11 route) | 🟢 Hoàn tất | 100% |
| **Phase 3** | Admin Web — Cơ sở, Danh mục, Mẫu phiếu, Bệnh án & Tài khoản (10 route) | 🟢 Hoàn tất | 100% |
| **Phase 4** | Bệnh nhân Web — Trang chủ, Bệnh án, Dặn dò, Đơn thuốc, XN, Thông báo, Hồ sơ (11 route) | 🟢 Hoàn tất | 100% |
| **Phase 5** | Bệnh nhân Web — Theo dõi, UAS7, AAS7, Tổn thương da & Báo động đỏ (7 route) | 🟢 Hoàn tất | 100% |
| **Phase 6** | Bệnh nhân Web — Toàn bộ Wizard Khai báo & Tái khám (11 route) | 🟢 Hoàn tất | 100% |
| **Phase 7** | QA toàn diện, đối chiếu API & Checklist 44 mục từ Excel | 🟢 Hoàn tất | 100% |

---

## 5. Chi tiết Triển khai từng Phase (Checklist giám sát)

### Phase 0 — Nền tảng Desktop Web Shell & Shared Web UI Kit
- [x] Tạo thư mục `src/shared/ui/web/` và export qua `src/shared/ui/index.ts` (hoặc `@/shared/ui/web`):
  - [x] `DesktopAppShell.tsx` (Topbar `58px` + Sidebar có thu gọn + Active route highlight kể cả sub-route + Menu user góc phải).
  - [x] `WebPageHeader.tsx` (Breadcrumb, tiêu đề, phụ đề, actions phải).
  - [x] `WebDataTable.tsx` (Bảng desktop có column config, empty/loading skeleton, pagination / load-more).
  - [x] `WebFilterBar.tsx` (Thanh search + filter pills/select inline trên 1 hàng).
  - [x] `WebDetailLayout.tsx` (Bố cục 2 cột `main` + `aside` chuẩn desktop).
  - [x] `WebModal.tsx` & `WebSideDrawer.tsx` (Modal trung tâm & Drawer trượt phải thay `BottomSheet` khi `isDesktopWeb`).
  - [x] `WebStickyActionBar.tsx` (Thanh hành động cố định đáy màn hình).
  - [x] `WebStatusPill.tsx` (Pill trạng thái có dot màu theo `tokens.js`).
- [x] Tích hợp `DesktopAppShell` cho phân hệ **Admin**:
  - [x] Cập nhật `src/app/(app)/admin/_layout.tsx` (bọc `<RoleStack group="admin" />` bằng `AdminWebShell` khi `isDesktopWeb`).
  - [x] Cập nhật `src/app/(app)/admin/(tabs)/_layout.tsx` (ẩn `TabBar` khi `isDesktopWeb`).
- [x] Tích hợp `DesktopAppShell` cho phân hệ **Bệnh nhân**:
  - [x] Cập nhật `src/app/(app)/patient/_layout.tsx` (bọc `<RoleStack group="patient" />` bằng `PatientWebShell` khi `isDesktopWeb`, gắn badge thông báo chưa đọc trên Sidebar/Topbar).
  - [x] Cập nhật `src/app/(app)/patient/(tabs)/_layout.tsx` (ẩn `TabBar` khi `isDesktopWeb`).
- [x] **DoD Phase 0**: Đăng nhập Admin/Bệnh nhân trên Desktop Web thấy ngay Topbar + Sidebar trái, không còn Bottom TabBar; trên viewport mobile (`390×844`) giao diện giữ nguyên 100%.

---

### Phase 1 — Đồng bộ các màn Auth & Đổi mật khẩu trên Desktop Web
> Tái sử dụng khung Split-Screen 2 cột của [LoginWebLayout.tsx](../src/features/auth/components/LoginWebLayout.tsx) (hoặc tổng quát hóa thành `AuthWebLayout.tsx`).

- [x] `/(auth)/signup` → `src/features/auth/screens/SignupScreen.tsx`: Layout 2 cột, form đăng ký chia lưới 2 cột cho các trường ngắn (Họ tên, SĐT, Giới tính, Ngày sinh, Mật khẩu).
- [x] `/(auth)/forgot-password` → `src/features/auth/screens/ForgotPasswordScreen.tsx`: Layout 2 cột đồng nhất với Login.
- [x] `/(auth)/reset-password` → `src/features/auth/screens/ResetPasswordScreen.tsx`: Layout 2 cột nhập OTP & mật khẩu mới.
- [x] `/(app)/change-password` → `src/features/auth/screens/ChangePasswordScreen.tsx`: Khi `isDesktopWeb`, hiển thị trong `DesktopAppShell` (hoặc thẻ trung tâm rõ ràng kèm breadcrumb về Tài khoản tùy theo role Admin/Bệnh nhân).
- [x] **DoD Phase 1**: Toàn bộ luồng đăng nhập / đăng ký / quên mật khẩu / đổi mật khẩu liền mạch trên Desktop Web; Mobile không đổi.

---

### Phase 2 — Admin Web: Tổng quan, Người dùng & Phân quyền RBAC

#### 2.1. Tổng quan Admin
- [x] `/admin` → `src/features/home/screens/AdminHomeScreen.tsx`:
  - 4 KPI `StatCard` trên 1 hàng (`lg:grid-cols-4`) kèm lối tắt điều hướng nhanh.
  - Khối **Thao tác nhanh** (6–8 card 3 cột) + bảng **Người dùng mới gần đây** / **Cơ sở hoạt động** (tận dụng dữ liệu `useUsers`, `useFacilities` đã có) giúp trang tổng quan giàu thông tin đúng chất Web Admin.

#### 2.2. Quản lý Người dùng (`src/features/admin/`)
- [x] `/admin/users` → `AdminUsersScreen.tsx`:
  - `WebFilterBar` inline (Ô tìm kiếm + lọc Trạng thái dạng segmented + dropdown Vai trò + nút `Thêm mới` & `Thêm nhân viên`).
  - `WebDataTable` gồm các cột: `Người dùng (Avatar + Tên)` · `SĐT / Tài khoản` · `Vai trò` · `Đơn vị công tác` · `Trạng thái` · `Thao tác nhanh` (Xem / Sửa / Phân công / Khóa-Mở khóa).
- [x] `/admin/users/[id]` → `UserDetailScreen.tsx`:
  - `WebDetailLayout` 2 cột: Trái là thẻ hồ sơ chi tiết (thông tin cá nhân, liên hệ, vị trí công tác — ẩn với Bệnh nhân/Admin theo checklist); Phải là thẻ Avatar + Trạng thái + Nhóm nút hành động (Sửa, Phân công công tác mở `WebModal`, Khóa/Mở khóa, Xóa — ẩn khóa/xóa với chính tài khoản đang đăng nhập).
- [x] `/admin/users/new` & `/admin/users/new-staff` → `UserCreateScreen.tsx`:
  - Form 2 cột rõ ràng theo nhóm: *Thông tin tài khoản*, *Thông tin cá nhân*, *Vai trò & Đơn vị công tác* (chỉ hiện chi nhánh/phòng khi chọn nhân viên y tế).
- [x] `/admin/users/[id]/edit` → `UserEditScreen.tsx`:
  - Form 2 cột có breadcrumb `Người dùng / [Tên] / Chỉnh sửa` + `WebStickyActionBar`.
- [x] `/admin/users/[id]/assign` → `AssignWorkplaceScreen.tsx` & `AssignWorkplaceSheet.tsx`:
  - Khi mở từ `UserDetailScreen` trên Desktop Web dùng `WebModal` gọn gàng; route trực tiếp `/admin/users/[id]/assign` render card trung tâm 2 cột.

#### 2.3. Phân quyền RBAC (`src/features/admin/`)
- [x] `/admin/rbac` → `RbacScreen.tsx`:
  - Tab ngang chuẩn mockup (`Vai trò` | `Quyền hạn`) + nút CTA tạo mới theo tab.
  - Tab `Vai trò`: Bảng/Lưới hiển thị cây vai trò, mô tả, số lượng quyền, thao tác Xem/Sửa quyền.
  - Tab `Quyền hạn`: Thanh lọc nhóm quyền + tìm kiếm inline + `WebDataTable` quyền hạn.
  - **Lưu ý API (`api-docs.json` & Excel mục #9):** Kiểm tra xử lý lỗi/fallback khi `GET /api/v1/permissions` chưa truyền `permission_group`/`keyword` (tránh crash UI nếu BE còn trả HTTP 500; truyền params hợp lệ hoặc hiển thị thông báo rõ ràng kèm nút thử lại).
- [x] `/admin/roles/new` → `RoleCreateScreen.tsx`: Form 2 cột + chọn vai trò cha.
- [x] `/admin/roles/[id]` → `RoleDetailScreen.tsx`: Bố cục 2 cột — Trái: thông tin vai trò (sửa tên/mô tả, xóa); Phải: ma trận checkbox gán/thu hồi quyền theo nhóm (`permission_group`) với nút tìm kiếm nhanh quyền.
- [x] `/admin/permissions/new` & `/admin/permissions/[id]` → `PermissionFormScreen.tsx`: Form gọn chuẩn web kèm breadcrumb về `Phân quyền`.

- [x] **DoD Phase 2**: Khớp checklist mục 1–9 trong sheet `Màn Admin`; `typecheck` & `lint` pass.

---

### Phase 3 — Admin Web: Cơ sở vật chất, Danh mục, Mẫu phiếu khám, Bệnh án & Tài khoản

#### 3.1. Cơ sở vật chất (`src/features/facilities/`)
- [x] `/admin/facilities` → `FacilitiesScreen.tsx`:
  - `WebFilterBar` (Tìm kiếm + Trạng thái hoạt động + nút `+ Thêm chi nhánh`).
  - Bố cục **Master-Detail 2 cột** (hoặc bảng chi nhánh mở rộng hàng): Trái là danh sách Chi nhánh (tên, địa chỉ, SĐT, badge số phòng khám, trạng thái); Phải là chi tiết chi nhánh đang chọn + bảng **Phòng khám trực thuộc** có nút `+ Thêm phòng`, Sửa, Xóa bằng `WebModal`.
- [x] `/admin/facilities/[kind]/[id]` → `FacilityDetailScreen.tsx`: Form 2 cột tạo/sửa Chi nhánh hoặc Phòng khám kèm breadcrumb.

#### 3.2. Danh mục y khoa (`src/features/catalogs/`)
- [x] `/admin/catalogs` → `CatalogsScreen.tsx`:
  - Tab ngang 3 mục: `Thuốc` (`/api/v1/medicines`) · `Loại xét nghiệm` (`/api/v1/test-types`) · `Đặc điểm sẩn phù` (`/api/v1/wheal-characteristics`).
  - Mỗi tab hiển thị `WebFilterBar` + `WebDataTable` + nút `+ Thêm mới` mở `WebModal` thêm/sửa trực tiếp không mất ngữ cảnh.

#### 3.3. Bộ tạo mẫu phiếu khám động (`src/features/dynamic-form/`)
- [x] `/admin/templates` → `TemplatesScreen.tsx`:
  - `WebFilterBar` (Tìm kiếm + lọc Trạng thái + nút `+ Tạo mẫu phiếu`).
  - `WebDataTable`: Tên mẫu, mô tả, phiên bản, trạng thái, ngày cập nhật, thao tác (Thiết kế / Sửa thông tin). Giữ đúng quy tắc Excel mục #13: không hiện ID thô và không đặt nút xóa ngoài danh sách.
- [x] `/admin/templates/new` & `/admin/templates/[id]/edit` → `TemplateFormScreen.tsx`: Form thông tin mẫu chuẩn web 2 cột.
- [x] `/admin/templates/[id]` → `TemplateDetailScreen.tsx`:
  - Bố cục **Builder 2–3 cột chuyên nghiệp trên Desktop Web**:
    - Header tóm tắt mẫu gọn (tên, phiên bản, trạng thái, nút `Sửa thông tin`, nút `Xem thử (Preview)` mở `WebModal` rộng, nút xóa mẫu).
    - Cột trái: Cây **Phần (Sections)** & **Câu hỏi (Questions)** dạng outline có số thứ tự (`1.1`, `1.2`…), nút `+ Thêm phần` / `+ Thêm câu hỏi`.
    - Cột phải (Inspector): Chỉnh sửa trực tiếp **Nội dung câu hỏi**, **Cài đặt**, **Rẽ nhánh (Branching)** và **Danh sách lựa chọn** (nhấn Enter thêm nhanh, bật/tắt Yêu cầu ảnh, sắp xếp lên/xuống, xóa) mà không phải nhảy qua lại quá nhiều màn hình.

#### 3.4. Hồ sơ bệnh án phía Admin (`src/features/medical-records/`)
- [x] `/admin/records` → `RecordsScreen.tsx`: `WebFilterBar` (Tìm kiếm, loại `CAP`/`MAN`, trạng thái) + `WebDataTable` bệnh án + nút `+ Tạo bệnh án`.
- [x] `/admin/records/new` → `MedicalRecordCreateScreen.tsx`: Form 2 cột chọn bệnh nhân, loại bệnh án, mẫu phiếu động (nếu có).
- [x] `/admin/records/[id]` → `MedicalRecordDetailScreen.tsx`: Bố cục 2 cột (thông tin hành chính + câu trả lời/tóm tắt bên trái, trạng thái/thao tác xóa bên phải). *(Lưu ý: component này dùng chung Admin/Bệnh nhân/Bác sĩ — chỉ kích hoạt WebView riêng khi role là `admin` hoặc `patient`, giữ nguyên `doctor` nếu bác sĩ có luồng riêng).*

#### 3.5. Tài khoản Admin (`src/features/profile/`)
- [x] `/admin/account` → `AccountScreen.tsx`: Bố cục 2 cột (thẻ hồ sơ & avatar đổi/xóa ảnh bên trái; thẻ bảo mật Đổi mật khẩu & Đăng xuất bên phải; không hiện Vị trí công tác đối với Admin).

- [x] **DoD Phase 3**: Khớp đủ 19/19 mục sheet `Màn Admin`; toàn bộ phân hệ Admin dùng mượt trên Desktop Web.

---

### Phase 4 — Bệnh nhân Web: Trang chủ, Bệnh án, Dặn dò tái khám, Đơn thuốc, Xét nghiệm, Thông báo & Hồ sơ

- [x] `/patient` → `src/features/home/screens/PatientHomeScreen.tsx`:
  - Lưới Dashboard 2 cột (`8/12 + 4/12`):
    - Cột chính: Banner tiếp tục bản khai báo dở (nếu có) + Thẻ **Lịch tái khám & Dặn dò mới nhất** + **Thao tác nhanh** (lưới 3 cột: Khai báo bệnh án, Chấm UAS7, Tổn thương da, Đơn thuốc, Xét nghiệm, Báo động đỏ) + Bảng **Bệnh án gần đây**.
    - Cột phải: Widget tiến độ **Nhật ký UAS7 7 ngày** + Hộp **Cảnh báo ngưng thuốc / nhắc hẹn** + Thông báo mới nhất.
- [x] `/patient/records` → `src/features/medical-records/screens/PatientRecordsScreen.tsx`:
  - `WebFilterBar` (lọc Loại Cấp/Mạn, Trạng thái, nút `+ Khai báo bệnh án mới`).
  - `WebDataTable` danh sách bệnh án (Ngày tạo, Loại bệnh án, Mẫu phiếu, Trạng thái, Chi tiết).
- [x] `/patient/records/new` → `MedicalRecordCreateScreen.tsx`: Card wizard/form gọn cho bệnh nhân trên Web.
- [x] `/patient/records/[id]` → `MedicalRecordDetailScreen.tsx`:
  - Header thông tin bệnh án (mã, loại Cấp/Mạn, ngày khám, trạng thái) + Tab ngang (`Tổng quan & Câu trả lời` · `Dặn dò & Tái khám` · `Ảnh đính kèm`), bố cục 2 cột đọc dễ dàng cho người lớn tuổi (font thân bài `≥ 15px`).
- [x] `/patient/follow-up` → `src/features/medical-records/screens/DoctorAdviceScreen.tsx`:
  - Bố cục 2 cột: Trái là thẻ **Lịch hẹn tái khám** + thẻ **Dặn dò của bác sĩ (`instructions`/`dan_do`)** + **Timeline các lần khám cũ**; Phải là thẻ cảnh báo **Ngưng thuốc trước tái khám (`stop-instructions`)** + CTA mở **Khai báo trước tái khám (B.9–B.10)**.
- [x] `/patient/prescriptions` → `src/features/prescriptions/screens/PrescriptionsScreen.tsx`:
  - Bố cục Master-Detail hoặc danh sách thẻ rộng + bảng chi tiết thuốc (Tên thuốc, Liều dùng, Thời gian, Lưu ý, Thuốc cần ngưng).
- [x] `/patient/labs` → `src/features/labs/screens/LabsScreen.tsx`:
  - Bộ lọc trạng thái (Chờ kết quả / Đã có kết quả) + `WebDataTable` kết quả xét nghiệm kèm chỉ số tham chiếu & đánh dấu bất thường.
- [x] `/patient/notifications` → `src/features/notifications/screens/NotificationsScreen.tsx`:
  - Bố cục hộp thư Web: Header có nút `Đánh dấu tất cả đã đọc` + bộ lọc `Tất cả / Chưa đọc`, danh sách thông báo rộng rãi có chấm chưa đọc, thời gian, hành động xóa và điều hướng thẳng sang màn đích.
- [x] `/patient/account`, `/patient/profile`, `/patient/profile/edit` → `AccountScreen.tsx`, `ProfileScreen.tsx`, `ProfileEditScreen.tsx`:
  - Hồ sơ cá nhân 2 cột (Thông tin hành chính, BHYT, Liên hệ khẩn cấp, đổi/xóa Avatar); màn Sửa hồ sơ chia form 2 cột + `WebStickyActionBar`.

- [x] **DoD Phase 4**: Khớp các mục 22–25 trong sheet `Màn bệnh nhân`; hiển thị rõ ràng, chữ dễ đọc `≥ 15px` trên màn rộng.

---

### Phase 5 — Bệnh nhân Web: Theo dõi triệu chứng, UAS7, AAS7, Tổn thương da & Sàng lọc khẩn cấp

- [x] `/patient/tracking` → `src/features/home/screens/PatientTrackingScreen.tsx`:
  - Lưới 2–3 cột các công cụ theo dõi: Nhật ký `UAS7`, Nhật ký `AAS7`, Theo dõi Tổn thương da, Kho ảnh, Sàng lọc khẩn cấp; kèm tóm tắt chu kỳ gần nhất.
- [x] `/patient/uas7` → `src/features/uas7/screens/Uas7Screen.tsx`:
  - Bố cục 2 cột:
    - Trái: Dải 7 ngày `SevenDayDiaryStrip` (`T2–CN`, bấm hôm qua để điền bù) + Form chấm điểm **HSS (sẩn phù 0–3đ)** & **ISS (ngứa 0–3đ)** dạng thẻ chọn lớn theo hàng ngang + tổng điểm ngày tự tính.
    - Phải: Thẻ tổng điểm tuần (`/ 42`), biểu đồ `ScoreBarChart` rộng rãi, lịch sử các chu kỳ UAS7.
    - *(Lưu ý Web: ẩn/chú thích nhẹ phần local notification trên trình duyệt vì `expo-notifications` chỉ hỗ trợ đặt lịch cục bộ trên mobile).*
- [x] `/patient/aas7` → `src/features/uas7/screens/Aas7Screen.tsx`:
  - Bố cục 2 cột tương tự `UAS7` cho 6 câu hỏi `AAS7` + dải 7 ngày + banner rõ ràng `"Bản xem trước — lưu cục bộ, chờ duyệt câu chữ & API Backend"` (vì `api-docs.json` chưa có `/aas7-scores`).
- [x] `/patient/lesions`, `/patient/lesions/[episodeId]`, `/patient/lesions/[episodeId]/locations/[locationId]` → `LesionsScreen.tsx`, `EpisodeDetailScreen.tsx`, `LocationDetailScreen.tsx`:
  - `/patient/lesions`: Bộ chọn bệnh án + lưới thẻ Đợt tổn thương + nút `+ Tạo đợt mới` (dùng `WebModal`).
  - `/patient/lesions/[episodeId]`: Bố cục 2 cột (Thông tin đợt + Lưới các Vị trí cơ thể + nút `+ Thêm vị trí`).
  - `/patient/lesions/[episodeId]/locations/[locationId]`: Khối **So sánh 3 mốc** (`Khởi phát` · `Đỉnh điểm` · `Trở lại bình thường`) xếp **3 cột cạnh nhau** trên Desktop Web + Form ghi nhận ảnh tiến triển & điểm ngứa/đau/rát (0–10) + Lightbox xem ảnh toàn màn hình.
- [x] `/patient/triage` & `/(auth)/triage` → `src/features/triage/screens/TriageScreen.tsx`:
  - Màn 0.1: Thẻ trung tâm (`max-w-[780px]`), 4 checkbox lớn 2 cột (hoặc xếp dọc rõ ràng), chữ to không icon phân tâm.
  - Popup 0.2: `WebModal` cảnh báo `NGUY CƠ PHẢN VỆ` chặn luồng.
  - Màn 0.3: Hướng dẫn sơ cứu 2 cột (bên trái hướng dẫn nằm/tiêm Adrenalin, bên phải khối gọi `115` — trên Web mở hộp thoại hiển thị số lớn + nút **Sao chép số `115`** + ghi log `PUT /emergency-call`).

- [x] **DoD Phase 5**: Khớp mục 1–2, 20–21, 23 trong sheet `Màn bệnh nhân`; trải nghiệm so sánh ảnh & chấm điểm 7 ngày tối ưu rõ rệt trên màn rộng.

---

### Phase 6 — Bệnh nhân Web: Toàn bộ Wizard Khai báo Bệnh án & Tái khám (`src/features/patient-intake/`)

> Xây dựng khung dùng chung `IntakeWebWizardShell` (Stepper ngang hoặc Sidebar tiến độ các bước bên trái + Thẻ câu hỏi trung tâm `max-w-[820px]` bên phải + `WebStickyActionBar` cố định đáy với badge `"Đã tự lưu"`).

- [x] **Bước 1 — Định danh**:
  - [x] `/(auth)/identify` → `IdentifyStepScreen.tsx`: Split-Screen hoặc thẻ trung tâm 2 lựa chọn (`Lần đầu` + mã HIS / `Đã có tài khoản`).
  - [x] `/patient/intake/identity-confirm` → `IdentityFormScreen.tsx`: Form 2 cột 7 trường hành chính (prefill từ Sign-up; ghi chú `his_patient_code`, `height_cm`, `weight_kg` đang lưu local store do BE chưa mở field trong `PatientProfileResponse`).
- [x] **Bước 2 — Phân loại tổn thương & Ngưỡng 6 tuần**:
  - [x] `/patient/intake/classify` → `ClassifyStepScreen.tsx`:
    - 2.1: 3 thẻ loại tổn thương (`Mày đay` / `Phù mạch` / `Cả hai`) xếp **3 cột ngang** có ảnh minh họa.
    - 2.2: Vùng kéo-thả / chọn ảnh từ máy tính kèm hướng dẫn chụp & lưới thumbnail.
    - 2.3: Câu ngưỡng 6 tuần & thời gian biến mất nốt sẩn + banner kết luận nhánh `Cấp` / `Mạn`.
- [x] **Bước 3 — Sàng lọc nguy cơ & Tiền sử dị nguyên**:
  - [x] `/patient/intake/risk-screen` → `RiskAndAllergenScreen.tsx`:
    - 3.1: So sánh ảnh cũ & mới đặt **2 cột cạnh nhau** (`LesionPhotoCompareCard`).
    - 3.2: 4 nhóm dị nguyên lưới 2×2 + tiền sử phản vệ/bệnh nền dạng chip thoáng.
    - 3.3: Khối cảnh báo nguy cơ cao + nút `"Xem CSYT gần nhất"` mở `WebModal` liệt kê chi nhánh từ `GET /api/v1/branches` kèm nút mở Google Maps theo địa chỉ.
- [x] **Nhánh A — Mày đay cấp (`< 6 tuần`)**:
  - [x] `/patient/intake/acute/advice` → `AcuteAdviceScreen.tsx` (`A.0`): Thẻ kết luận xanh ngọc + 3 mốc quay lại viện 3 cột + CTA bắt đầu / để sau.
  - [x] `/patient/intake/acute/map` → `AcuteMapScreen.tsx` (`A.map`): Lưới 9 phần `A.1–A.9` (3×3) có trạng thái hoàn thành rõ ràng.
  - [x] `/patient/intake/acute/[step]` → `AcuteStepScreen.tsx` (`A.1–A.9`):
    - Cột trái: Mini-map 9 phần (nhảy nhanh giữa các phần đã mở khóa).
    - Cột phải: Nội dung bước (khuôn 3 tầng cho `A.2–A.5`, bảng `TimingMatrixRow` cho `A.6`, prefill `A.8`, cảnh báo đỏ kích hoạt lại Bước 0 ở `A.3`/`A.4`) + `WebStickyActionBar`.
- [x] **Nhánh B — Mày đay mạn (`≥ 6 tuần`)**:
  - [x] `/patient/intake/chronic/overview` → `ChronicOverviewScreen.tsx` (`B.0`): Thẻ cảnh báo 4 phân nhóm giữ tông xanh ngọc `#08665D` + danh sách thang điểm gợi ý.
  - [x] `/patient/intake/chronic/map` → `ChronicMapScreen.tsx` (`B.map`): Lưới 10 mục `B.1–B.10` thể hiện rõ trạng thái ẩn/hiện của `B.3` và `B.4` theo `B.2`.
  - [x] `/patient/intake/chronic/[step]` → `ChronicStepScreen.tsx` (`B.1–B.8`):
    - Cột trái: Mini-map `B.1–B.8` tự ẩn/hiện `B.3`/`B.4` theo `B.2`.
    - Cột phải: Form chi tiết (`B.3c` ma trận tổn thương dạng bảng/thẻ dọc rộng, `B.4b` vị trí đỏ `Họng – thanh quản` + 2 ô số ngang nhau, `B.6` bảng thuốc + tải ảnh vỏ thuốc, `B.7` prefill xanh nhạt từ Bước 3, `B.8` người thân) + `WebStickyActionBar`.
- [x] **Trước tái khám (`B.9–B.10`)**:
  - [x] `/patient/intake/pre-visit` → `PreVisitFollowUpScreen.tsx`: Bố cục 2 cột hoặc 2 bước gọn — `B.9a/b` tuân thủ, tác dụng phụ, câu hỏi gửi bác sĩ & `B.10` thư viện ảnh theo từng lần khám.

- [x] **DoD Phase 6**: Khớp mục 3–19 trong sheet `Màn bệnh nhân`; tự lưu nháp hoạt động ổn định trên Web (`localStorage`/store) và gửi hồ sơ đúng payload `api-docs.json`.

---

### Phase 7 — Kiểm thử Toàn diện & Đối chiếu Nghiệm thu
- [x] Chạy kiểm tra tĩnh và build Web:
  - [x] `npm run typecheck` — 0 lỗi
  - [x] `npm run lint` — 0 lỗi
  - [x] `npm run build:web` — export `dist/` thành công không lỗi bundle
- [x] Kiểm tra **không hồi quy Mobile (Zero Regression)**:
  - [x] Mở Web ở viewport `390×844` (emulate mobile touch) → xác nhận toàn bộ màn Admin, Bệnh nhân, Auth vẫn giữ đúng UI Mobile ban đầu (Bottom TabBar, BottomSheet, bước `/triage`).
  - [x] Xác nhận các route `/doctor/*` không bị ảnh hưởng.
- [x] Kiểm tra Desktop Web ở `1280×800` và `1440×900` (chuột + bàn phím):
  - [x] Rà soát đủ **19/19 mục** trong sheet `Màn Admin` (`Phân_công_công_việc.xlsx`).
  - [x] Rà soát đủ **25/25 mục** trong sheet `Màn bệnh nhân` (`Phân_công_công_việc.xlsx`).
  - [x] Kiểm tra kết nối API thật (`http://160.191.46.107:8090/api/v1` hoặc proxy `/api/v1`) cho luồng đăng nhập, phân trang, tạo/sửa/xóa và upload ảnh multipart.

---

## 6. Lưu ý đối chiếu Backend (`api-docs.json`) trong quá trình làm Web

Các điểm đã xác nhận trong `API/công_việc_hiện_tại/api-docs.json` để tránh nhầm lẫn khi nối giao diện:
1. **`GET /api/v1/permissions`**: Có params `permission_group`, `keyword`, `page`, `page_size`. Sheet `Màn Admin` ghi chú BE từng trả HTTP 500 khi thiếu cả `permission_group` và `keyword` — cần xử lý error state thân thiện và kiểm tra lại trực tiếp trên live server.
2. **`PatientProfileResponse` & `PersonProfileResponse`**: Chưa có `his_patient_code`, `height_cm`, `weight_kg` → Web tiếp tục đọc/lưu qua `PatientIntakeContext` giống Mobile.
3. **`BranchResponse`**: Chưa có `latitude`, `longitude` → modal CSYT gần nhất hiển thị tên, địa chỉ, SĐT từ `GET /api/v1/branches` và mở Google Maps theo `address`.
4. **`AAS7` & `B.9`**: Chưa có endpoint riêng trong `api-docs.json` → giữ đúng cơ chế preview/local fallback và dynamic-form serialization như hiện tại.
5. **Upload ảnh trên Web**: `createFormData` trong [src/core/api/client.ts](../src/core/api/client.ts) đã hỗ trợ `Platform.OS === 'web'` chuyển URI sang `Blob` — các màn Web chỉ cần tái sử dụng `ImagePickerField` / `mediaApi` hiện có.

---

## 7. Nhật ký Tiến độ (Progress Log)

| Ngày | Phase | Tóm tắt thực hiện | Kết quả kiểm tra |
| --- | --- | --- | --- |
| 2026-12-18 | Prep | Đọc tài liệu dự án, đồng bộ `node_modules` (`npm ci`), `.env`, xóa cache `typedRoutes` cũ, lập kế hoạch triển khai | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 0 | Xây dựng Desktop Web UI Kit tại `src/shared/ui/web/` (`DesktopAppShell`, `WebPageHeader`, `WebDataTable`, `WebFilterBar`, `WebDetailLayout`, `WebModal`, `WebSideDrawer`, `WebStickyActionBar`, `WebStatusPill`), tạo `AdminWebShell` (8 mục) & `PatientWebShell` (13 mục + badge thông báo/nháp) và tích hợp vào layout Admin & Bệnh nhân (ẩn Bottom TabBar khi `isDesktopWeb`) | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 1 | Mở rộng `LoginWebLayout` (`badgeLabel`, `size: 'default' \| 'wide'`, `backAction`, `useId()` cho gradient), tạo `SignupWebView`, `ForgotPasswordWebView`, `ResetPasswordWebView`, `ChangePasswordWebView` và gắn nhánh `if (isDesktopWeb)` cho 4 màn; bọc `/change-password` bằng `AdminWebShell`/`PatientWebShell` theo vai trò và đồng bộ `matchPrefixes` Sidebar | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 2 | Bổ sung `adminApi.staffList`, fallback `keyword: '%'` cho `adminApi.permissions`, `useStaffList`, `useToggleUserActive`, `useUpdateRole`; tạo `AdminHomeWebView`, `AdminUsersWebView`, `UserDetailWebView`, `UserCreateWebView`, `UserEditWebView`, `AssignWorkplaceWebModal`, `AssignWorkplaceWebView`, `RbacWebView`, `RoleCreateWebView`, `RoleDetailWebView`, `PermissionFormWebView` và gắn nhánh `isDesktopWeb` cho toàn bộ 10 màn hình + `AssignWorkplaceSheet` (giữ nguyên 100% Mobile) | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 3 | Tạo `FacilitiesWebView`, `FacilityDetailWebView`, `ClinicFormWebModal`, `CatalogsWebView`, `TemplatesWebView`, `TemplateFormWebView`, `TemplateDetailWebView` (Builder 2 cột + Inspector), `TemplatePreviewWebModal`, `AdminRecordsWebView`, `AdminRecordCreateWebView`, `AdminRecordDetailWebView`, `AdminAccountWebView`, `AvatarPickerWebModal`; gắn nhánh `isDesktopWeb` cho `FacilitiesScreen`, `FacilityDetailScreen`, `ClinicFormSheet`, `CatalogsScreen`, `TemplatesScreen`, `TemplateFormScreen`, `TemplateDetailScreen` và gắn nhánh `isDesktopWeb && group === 'admin'` cho `RecordsScreen`, `MedicalRecordCreateScreen`, `MedicalRecordDetailScreen`, `AccountScreen` (giữ nguyên 100% Mobile, Doctor & Patient) | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 4 | Export thêm `useUas7Cycles`/`useUas7Eligibility`/`useUas7History` và prop `presentation` cho `RecordSelector`; tạo `PatientHomeWebView`, `PatientRecordsWebView`, `PatientRecordCreateWebView`, `PatientRecordDetailWebView` (3 tab ngang + 2 cột), `DoctorAdviceWebView`, `PatientPrescriptionsWebView` (Master-Detail), `PatientLabsWebView`, `PatientNotificationsWebView` (hộp thư 2 cột), `PatientAccountWebView`, `PatientProfileWebView`, `PatientProfileEditWebView` với cỡ chữ thân bài `>= 15px`; gắn nhánh `isDesktopWeb` (và `isPatientUser` / `group === 'patient'` cho màn dùng chung) vào 11 màn hình mục tiêu (giữ nguyên 100% Mobile, Admin & Doctor) | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 5 | Export `useEpisodes`/`LesionEpisode`/`Milestone` và thêm prop tùy chọn `defaultMilestone` cho `PhotoForm`; tạo `PatientTrackingWebView` (4 KPI + lưới 2–3 cột 6 công cụ), `Uas7WebView` (2 cột: dải 7 ngày + thẻ HSS/ISS ngang + tổng điểm `/ 42` + `ScoreBarChart` + chu kỳ + bảng lịch sử + ghi chú thông báo Web), `Aas7WebView` (2 cột + banner xem trước + 6 câu hỏi + tổng `/ 105`), `LesionsWebView`, `EpisodeDetailWebView`, `LocationDetailWebView` (3 cột so sánh 3 mốc cạnh nhau + Lightbox + `WebModal`), `TriageWebView` (Màn 0.1 `max-w-[780px]` không icon phân tâm + Popup 0.2 `WebModal` chặn luồng + Màn 0.3 2 cột + hộp thoại số `115` & Sao chép số); gắn nhánh `isDesktopWeb` cho 7 màn hình mục tiêu (giữ nguyên 100% Mobile) | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 6 | Tạo khung dùng chung `IntakeWebWizardShell`, `NearestClinicsWebModal` (`WebModal` + Google Maps theo `address`), `RedAlertWebModal` và 11 `*WebView` (`IdentifyStepWebView`, `IdentityFormWebView`, `ClassifyStepWebView`, `RiskAndAllergenWebView`, `AcuteAdviceWebView`, `AcuteMapWebView`, `AcuteStepWebView`, `ChronicOverviewWebView`, `ChronicMapWebView`, `ChronicStepWebView`, `PreVisitFollowUpWebView`); gắn nhánh `isDesktopWeb` vào 11 màn hình `src/features/patient-intake/screens/` (giữ nguyên 100% Mobile, auto-save, prefill Bước 3 → A.8/B.7, ẩn/hiện B.3/B.4 theo B.2, cảnh báo Bước 0 và payload `submitIntake.ts`) | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo) |
| 2026-12-19 | Phase 7 | Rà soát Zero-Regression (`git diff 0c1b519`: 0 file `/doctor/*` bị đổi, nhánh `isMobileUI` nguyên vẹn, 0 vi phạm kiến trúc import `app -> features -> core -> shared`, đồng bộ token màu); đối chiếu đủ **19/19 mục Admin** và **25/25 mục Bệnh nhân** theo Excel & `api-docs.json`; khắc phục triệt để các lỗi phát hiện trong QA: sửa nhánh lặp thừa trong `MedicalRecordCreateScreen`, đổi đích cảnh báo đỏ Bước 0 từ `/triage` → `/patient/triage` (`AcuteStepScreen`, `ChronicStepScreen`), sửa breadcrumb `Tổng quan` ở `AdminUsersWebView`, hỗ trợ nhân viên chưa phân công ở `AssignWorkplaceScreen`, ẩn tên phần trong Question Inspector (`TemplateDetailWebView`), bỏ trường `work_place` không có trên BE ở `PatientProfileEditWebView`, chuẩn hóa đếm tiến độ Nhánh B theo mục hiển thị (`ChronicStepWebView`, `ChronicMapWebView`), mở tạo chu kỳ mới ở `Uas7Screen`, trỏ thẳng `/(auth)/login` khi bấm Đăng nhập ở `TriageScreen`, thêm fallback `permission_group: '%'` cho `adminApi.permissions`, giới hạn `ChangePasswordScreen` không đổi UI Bác sĩ và bọc `router.canGoBack()` cho các màn Admin/Bệnh án trên Web | `npm run typecheck` pass (0 lỗi), `npm run lint` pass (0 lỗi, 0 cảnh báo), `npm run build:web` pass (xuất sạch `dist/`, 4.324 module, 86 web bundle) |
