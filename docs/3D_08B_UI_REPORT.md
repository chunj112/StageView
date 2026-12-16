# StageView · Giao diện đặt vé 3D.08B

**Trạng thái:** Chờ chủ dự án nghiệm thu.

- **Desktop:** Gom nút 3D, 2D và Danh sách thành một nhóm. Tách công cụ camera khỏi tùy chọn chất lượng và khu vực. Cột bên cạnh đưa thông tin khu/ghế và đơn đặt vé lên trước chú giải sơ đồ. Bộ lọc hiển thị số tiêu chí đang áp dụng.
- **Mobile:** Thanh dưới hiển thị mã ghế, số ghế trong giỏ và phân biệt giá ghế đang xem với tổng tiền đơn. Các nút điều khiển chính có vùng chạm tối thiểu 44 px. Sheet giữ thông tin ghế và đơn đặt vé trong hai phần.
- **Phạm vi:** Hai file giao diện là `BookingPage.tsx` và `site.css`. Các nút gọi lại cùng thao tác camera và đặt vé. Model, Seat ID, tồn kho và các cách chọn ghế 3D/2D/danh sách dùng chung dữ liệu hiện có.

## Chạy local

Từ thư mục gốc trong PowerShell:

```powershell
$env:VITE_STAGEVIEW_MODE='mock'
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5195
```

[Trang đặt vé mẫu](http://127.0.0.1:5195/events/midnight-frequencies/booking)

## Kiểm tra

- Frontend lint, typecheck, build và 29 test đã qua. Build vẫn hiện cảnh báo kích thước chunk 3D của Vite. Hash của 15 GLB và Blender master đã khóa khớp manifest.
- `tests/3d07-browser.cjs` qua luồng click ghế trong mô hình, kiểm tra Seat ID, POV, giỏ và checkout mock. `tests/phase05-browser.cjs` qua luồng 3D/2D/danh sách, fullscreen và checkout mock, đồng thời xác minh không tràn ngang ở 360, 390, 768, 1024 và 1440 px.
- Sau khi thu gọn icon, `tests/3d08b-layout-browser.cjs` xác minh thanh công cụ một hàng, vùng chạm, nhãn giá ghế, tổng tiền sau xác nhận và sheet ở viewport 360/390 px.
- Kiểm tra bằng Chrome Headless trên Windows và viewport mobile mô phỏng. Chưa kiểm tra trên điện thoại thật hoặc chạy lại SQL trong mốc chỉnh UI này.

[Desktop](references/3d08b/overview.png) · [Góc nhìn ghế trên mobile](references/3d08b/mobile-booking-final.png) · Chi tiết đơn trên mobile (ngoài snapshot public)
