
# StageView · Tích hợp Three.js 3D.07

Trang `/events/:eventId/booking` dùng bộ export 3D.06. `/preview` tiếp tục dùng scene kỹ thuật cũ. Mount `VenueViewport` với cấu hình `booking` để bật arena đã duyệt, chọn block trước ghế và preview tự động khi ghế khả dụng.

## Chạy local

Chạy các lệnh từ thư mục gốc StageView. Cài dependencies với `npm --prefix frontend ci` và `npm --prefix backend ci` khi dùng một checkout mới.

Để thử giao diện và checkout mô phỏng, đặt `$env:VITE_STAGEVIEW_MODE='mock'` trong terminal PowerShell, rồi chạy `npm --prefix frontend run dev -- --host 127.0.0.1 --port 5193`. [Mở trang đặt vé mẫu](http://127.0.0.1:5193/events/midnight-frequencies/booking)

Để thử SQL test, dùng database `STAGEVIEW_DB_PHASE07_TEST` của hướng dẫn Phase 07. Khởi động API riêng với `STAGEVIEW_PORT=4317`, `STAGEVIEW_ORIGINS=http://127.0.0.1:5177`, `STAGEVIEW_SQL_TRUSTED=yes` và `PAYMENT_PROVIDER=disabled` cho thử giữ chỗ và hủy. Terminal khác chạy `npm --prefix frontend run dev -- --config vite.phase07.config.ts --host 127.0.0.1 --port 5177`. [Hướng dẫn chuẩn bị SQL test](PAYMENT_SETUP.md)

## Ranh giới tích hợp

- Loader đọc layout và manifest cùng phiên bản trong `frontend/public/models/stageview-3d06/`. Nạp vỏ, mặt sàn, khán đài, lan can, sân khấu và hai mẫu ghế trước. Âm thanh, truss, đèn và FOH đi theo lượt kế tiếp. Mái và nội thất được nạp trước khi vào POV khi chọn khu, hoặc bắt đầu nạp lúc vào POV trực tiếp từ danh sách.
- Mỗi viewport giữ cache geometry/material GLB qua chuyển chế độ. Retry tạo cache mới. Khi tháo viewport, cache hủy request còn mở và giải phóng geometry, material, texture và ImageBitmap đã nạp. GLB tự chứa ảnh và buffer. Decoder nén chưa cần trong bộ này.
- Từng block có InstancedMesh cho các phần vật liệu của ghế. Hit lấy `mesh.userData.seatIds[instanceId]`. Danh sách này cố định theo layout khi lọc, đổi trạng thái và chuyển LOD. Backend tiếp tục nhận `EventSeatId` qua giỏ và API hold.
- Overview dùng bounding box block riêng cho picking, không vẽ mesh picking. Section focus tính từ bounds export và tỷ lệ khung hình. Chuyển ghế dùng một camera, OrbitControls tắt khi ngồi. Quay lại lấy pose camera đã lưu. Mái và nội thất tháo khỏi scene ở mode sơ đồ.
- Trang so khớp layout export với layout vật lý frontend và so layout API đọc từ DB với frontend. Mismatch khóa xác nhận/mua cho tới khi đồng bộ. Lỗi tải GLB chuyển sang scene cũ và có nút thử lại. Trình duyệt thiếu WebGL chuyển sang danh sách, vẫn có sơ đồ 2D.

[Cấu trúc và checksum GLB 3D.06](ASSET_MANIFEST.md) · [Kiểm thử 3D.07](3D_TEST_REPORT.md)
