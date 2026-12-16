# StageView · Hướng dẫn duyệt master Blender

1. Mở stageview-master-review-v1.blend (ngoài snapshot public) bằng Blender 5.3.1. Cảnh mặc định là **01 | Booking Overview**, camera **DEFAULT_OVERVIEW**.
2. Nhấn **NumPad 0** để thoát khung camera và quan sát tự do. Giữ nút chuột giữa để xoay, cuộn con lăn để zoom và giữ **Shift + nút chuột giữa** để dịch khung nhìn. Nhấn lại **NumPad 0** để trở về camera.
3. Dùng danh sách **Scene** trên thanh trên cùng để chuyển chế độ. **Booking Overview** dùng đèn trung tính và ẩn mái để nhìn bố cục ghế. **Concert Interior** bật mái, tường phía trên và ánh sáng concert. Để xem Concert Mode mà tạm ẩn mái trong viewport, bấm biểu tượng con mắt bên cạnh `ROOF | Interior only` trong Outliner rồi bấm lại để hiện mái.
4. Trong Outliner, mở `06 | Review cameras` → `REVIEW | 3D.05 camera set`. Chọn camera, đưa con trỏ vào viewport và nhấn **Ctrl+NumPad 0**. Các nhóm Overview, Detail, Seat viewpoints, Look around và Sightline evidence có các camera đặt sẵn.
5. Để duyệt ghế, chọn scene **Concert Interior**. Camera có tiền tố **VIP**, **PREMIUM**, **LEFT**, **RIGHT** hoặc **REAR**. Các camera **LOOK** tương ứng với tư thế nhìn ngang, quay sau hoặc nhìn lên. [Chỉ mục ảnh và Seat ID](renders/3d05/README.md)
6. Mở ảnh PNG để xem ngay cả hai cấu hình sáng. Trong Blender, chọn **Rendered** từ menu shading để xem ánh sáng và vật liệu, hoặc nhấn **F12** để render camera hiện hành. Các ảnh nghiệm thu đã có sẵn trong chỉ mục.

Bản này đang chờ chủ dự án duyệt. Khi xem hai ghế mép sau, dùng ảnh POV cùng tên để quan sát vật cản đã ghi nhận. [Báo cáo và giới hạn phép đo](3D_05_REPORT.md)
