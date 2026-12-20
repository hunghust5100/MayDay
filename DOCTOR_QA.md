# Kiểm tra luồng bác sĩ

Đối chiếu các mục DOCTOR của Sheet1 và bản PDF thiết kế bệnh án mạn. Phần thử ghi chạy với Spring Boot trên nền commit `3ae7c54` đã sửa kê đơn, PostgreSQL và Redis riêng. Không dùng bệnh án thật. Server nhóm chỉ được kiểm tra Swagger và phản hồi khi thiếu dữ liệu đăng nhập.

| STT | Chức năng | Kết quả kiểm tra |
| --- | --- | --- |
| 17 | Đăng nhập | Đăng nhập bác sĩ trên web thành công. Sai mật khẩu trả HTTP 401. |
| 18 | Khám mới | Tạo bệnh án và lần khám số 1 qua API. Danh sách nhóm theo số lần khám, trong từng trang. |
| 19 | Tái khám | Tạo thêm lần khám, backend tự cấp số 2. Kiểm tra mở danh sách tái khám trên web. |
| 20 | Hành chính | Tìm và đọc chi tiết bệnh nhân. Mã HIS có thể trống nếu chưa khai. |
| 21 | Chẩn đoán | Đã đọc lại chẩn đoán chính và kết quả khám thực thể. |
| 22 | BHYT | Có số thẻ, hạn và kết quả điều trị. Đã lưu kết quả điều trị, chưa thử hồ sơ có đủ dữ liệu thẻ. |
| 23 | Lưu nháp | Thử tải lại tab trên web với API giả lập. Nháp tách theo bác sĩ và lần khám. Chưa thử SecureStore trên máy thật. |
| 24 | Tìm kiếm | Tìm theo số điện thoại bằng API bác sĩ. |
| 25 | Xem tự khai | Tạo biểu mẫu thử, đăng nhập bệnh nhân để trả lời rồi đọc lại bằng tài khoản bác sĩ. Thử tải, liệt kê và xóa ảnh riêng. |
| 26 | Hoạt động bệnh | Sửa HSS7, tải lại trang và kiểm tra UAS7. Có ba nhóm dùng thuốc, chưa thử nhật ký đủ bảy ngày từ bệnh nhân. |
| 27 | Thang đo | Lưu và đọc lại UCT, AECT, DLQI, CU-Q2oL. |
| 28 | CIndU | Tạo phiên, ghi và đọc kết quả test da vẽ nổi. Chưa kiểm tra mọi loại test và đơn vị. |
| 29 | Bệnh sử | Đã lưu tiền sử gia đình, cơ địa, các đợt trước và số lần nhập viện. |
| 30 | Khám thực thể | Ghi sinh hiệu, AAS7, đọc lại kích thước, số lượng và thời gian tồn tại sẩn phù mạn. |
| 31 | Xét nghiệm | Kiểm tra ASST dương tính, đường kính và CRP. Chưa nhập thử từng xét nghiệm. |
| 32 | Chẩn đoán xác định | Đã lưu phối hợp CSU và CIndU. Có kiểm thử ẩn câu trả lời phụ thuộc. |
| 33 | Điều trị | Đã tạo đơn thuốc ngoài danh mục và trong danh mục. Backend từ chối lần khám thuộc bệnh án khác. Phân nhóm theo danh mục thuốc do server cung cấp. |
| 34 | Ngừng thuốc | Đã thử ghi nhiều dòng, đọc và xóa. Giao diện thêm từng dòng. |
| 35 | Hẹn tái khám | Bệnh nhân đọc được ngày hẹn. Chưa thử thông báo trên thiết bị. |
| 36 | Tóm tắt và dặn dò | Đã lưu tóm tắt, kế hoạch và dặn dò theo lần khám, đọc lại bằng vai trò bệnh nhân và chốt bệnh án qua API bác sĩ. |

## Điều kiện triển khai

- Cập nhật backend cùng thay đổi frontend. `POST /prescriptions` nhận `exam_id`, đối chiếu với `record_id` và lưu vào `donthuoc.ma_phien_kham`. Client cũ thiếu mã lần khám sẽ dùng lần gần nhất của hồ sơ. Không cần sửa bảng ở bản V1 hiện tại.
- Phiếu mạn dùng các trường API sẵn có. Các mục như bệnh phụ riêng, bảng lặp thuốc đã điều trị trước lần khám và các lựa chọn chi tiết theo từng thời điểm xuất hiện sẩn phù chưa có đầy đủ cấu trúc tương ứng trên API. Không coi trường ghi chú tự do là dữ liệu có cấu trúc.
- Web được kiểm tra bằng Chromium ở 360 và 1366 px. Việc xuất bundle không thay thế kiểm thử trên iOS và Android thật.
