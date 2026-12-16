# StageView · Thiết kế database

SQL Server lưu ghế vật lý và tồn kho bán vé tách biệt. Toàn bộ giá là VND nguyên (`decimal(19,0)`). Mốc thời gian nghiệp vụ dùng UTC (`datetime2`), dựa trên `SYSUTCDATETIME()` khi tạo, hết hạn và quyết toán đơn.

| Nhóm | Bảng và ràng buộc chính |
| --- | --- |
| Danh tính | Users có email duy nhất. Sessions chỉ lưu hash của token, hạn dùng và khóa ngoại đến Users. |
| Địa điểm | Venues, VenueLayouts, Sections và Seats. Mã ghế duy nhất theo layout, kèm transform và tầm mắt. |
| Tồn kho | Events trỏ đến một layout. EventSeats duy nhất theo event/ghế, cùng layout, có giá, trạng thái và version tăng dần. |
| Đơn | Orders có mã duy nhất, cửa sổ giữ chỗ và khóa idempotency theo tài khoản. OrderItems ghi giá tại thời điểm giữ. |
| Kết quả mô phỏng | Payments lưu giao dịch giả lập và mã tham chiếu. Tickets duy nhất theo OrderItem, EventSeat và mã vé. Chỉ lưu hash của token. |
| Quản trị | AdminAudit ghi người thực hiện, thao tác, đối tượng và thời điểm. |

Seed lấy trực tiếp 1.200 Seat ID, tọa độ, hướng và cao độ từ nguồn layout frontend đã có. Chạy `npm run seed:generate` trong backend để đồng bộ script 03 và 04 sau khi thay đổi dữ liệu demo. Kho dữ liệu của ba event có tổng 3.600 EventSeats. Các vị trí demo có trạng thái HELD cũ khởi tạo thành AVAILABLE để mọi hold mới có order chủ sở hữu và thời hạn hợp lệ.

Một layout đã dùng để bán nên tồn tại theo version riêng. Admin chọn layout khi tạo event. Sửa bán vé đi qua domain và quy trình trạng thái. Admin có thể lưu trữ event/venue, và hạ tầng này chưa có endpoint sửa transform hay xóa giao dịch.
