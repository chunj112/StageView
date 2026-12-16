
# StageView · 3D.07 Interactive Virtual Venue

**Trạng thái:** Arena đã tích hợp vào trang đặt vé local, chờ chủ dự án nghiệm thu.

[Chạy StageView](THREEJS_INTEGRATION_GUIDE.md) · [Kiểm thử](3D_TEST_REPORT.md) · [Hiệu năng](3D_PERFORMANCE_REPORT.md) · [Giới hạn](3D_KNOWN_LIMITATIONS.md)

## Trải nghiệm đặt vé

Toàn cảnh 3D dùng arena, sàn, khán đài, lan can, sân khấu, truss, thiết bị và FOH được xuất từ Blender master đã duyệt. Click một block để focus, xem số chỗ còn trống và khoảng giá. Sau khi focus ổn định, click một ghế khả dụng để xem ở tầm mắt **+1,20 m**, hướng mặc định về sân khấu. Kéo hoặc dùng phím mũi tên để đổi hướng nhìn. Camera giữ vị trí ghế. Mái và nội thất hiện trong POV. Quay lại sơ đồ khôi phục camera khu vực và giữ giỏ vé.

Xem trước ghế chỉ thay đổi ghế đang xem. **Xác nhận ghế** mới đưa ghế vào giỏ. **Tiếp tục đặt vé** gọi API giữ chỗ khi chạy chế độ SQL test. Socket.IO đồng bộ trạng thái và cảnh báo nếu một ghế trong giỏ vừa bị giữ hoặc bán. Các bố cục 3D, 2D và danh sách dùng chung Seat ID và tồn kho. Chế độ sơ đồ cũ vẫn sẵn sàng khi GLB lỗi.

## Kiến trúc và dữ liệu

Giữ các module camera, seated look, phân loại trạng thái ghế, giỏ demo và client inventory hiện có. Thay geometry và vật liệu trang booking bằng loader bundle, block picking, hai mẫu ghế instanced theo block và nguồn camera/bounds đã duyệt. Loại picking dựa vào index toàn cục khỏi model mới. Mỗi phần mesh tra Seat ID từ bảng ID của chính batch.

Các file công khai trùng nội dung export 3D.06. Gói có 1.200 ghế, 5 khu và 17 block. API local truy vấn layout từ SQL. Client xác minh phiên bản, ID, block, hàng, vị trí, yaw và cao độ mắt trước khi mở mua trong phiên chạy live. Khi sai phiên bản mô hình, UI giữ khóa xác nhận cho tới lúc đồng bộ thành công. Bản master Blender chỉ đọc vẫn trùng SHA-256 `11e5c42b6af1eab7e86328eae42560929dc9fb6727efa1a2bcc4f1b5e546abb5`.

## Đối chiếu hình ảnh

| Góc | Kết quả đối chiếu |
| --- | --- |
| Toàn cảnh | Website giữ cùng bố cục cutaway, sàn và khán đài. Camera perspective bám hướng góc Blender orthographic, nên tỷ lệ xa/gần trong ảnh có khác. Web dùng ghế LOD2 và bóng nhẹ. [Blender 3D.05](renders/3d05/02-overview.png) · Website (ngoài snapshot public) |
| Section focus | Bounds của block thu camera vừa khung. Viền block và sắc độ của ghế bên ngoài thay đổi trong lúc chọn khu. Texture PBR được giữ. Website (ngoài snapshot public) |
| First-person | Tọa độ, LED, mái và vật cản thực được giữ. Ánh sáng stage, tone mapping và bóng trên WebGL có khác Blender. [Blender VIP](renders/3d05/08-vip.png) · Website VIP cùng ghế (ngoài snapshot public) · Nhìn lên mái (ngoài snapshot public) |
| Ghế mép | Cả hai điểm thử vẫn bị cùng tựa ghế chắn, khớp Blender. Kết luận giới hạn ở hai tia trong mô hình tĩnh. Rear A (ngoài snapshot public) · Rear D (ngoài snapshot public) |

Dừng tại 3D.07. Thao tác QA chạy ở máy phát triển với dữ liệu giả lập.
