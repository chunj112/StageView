# StageView

StageView là dự án trải nghiệm không gian concert và vị trí ghế trong một mô hình 3D tương tác. Arena indoor có sân khấu với runway và 1.200 ghế trong năm khu vực. Phase 03 cho phép chọn ghế và nhìn quanh từ tầm mắt ghế trong cùng mô hình.

## Chạy trên máy phát triển

Cần Node.js 22.13 trở lên trong nhánh 22, hoặc Node.js 24 trở lên, cùng npm, Git và trình duyệt hỗ trợ WebGL 2.

```sh
cd frontend
npm ci
npm run dev
```

Trang đặt vé dùng SQL Server local/test theo [hướng dẫn Phase 06](docs/SQL_SERVER_SETUP.md). Để chạy hồi quy giao diện độc lập, đặt biến môi trường `VITE_STAGEVIEW_MODE=mock` trước khi khởi động Vite. Mở [website demo](http://localhost:5173/), vào một concert đang mở đặt chỗ rồi chọn ghế. [Preview kỹ thuật](http://localhost:5173/preview) dành cho kiểm thử các phase 3D. Kéo chuột hoặc kéo một ngón để xoay. Dùng con lăn hoặc chụm hai ngón để zoom. Kéo chuột phải hoặc kéo hai ngón để dịch tâm quan sát.

- **Reset view** khôi phục góc nhìn mặc định.
- **Top view** chuyển sang góc nhìn từ trên để kiểm tra mặt bằng.
- **Grid** bật lưới theo mét. **Debug** hiển thị FPS, draw calls và số tam giác do WebGL renderer ghi nhận.

Chọn tên khu vực để phóng tới khu đó, rồi click hoặc chạm ngắn vào ghế. Dùng **View from seat** để vào góc nhìn tại ghế, kéo hoặc dùng phím mũi tên khi canvas có focus. **Reset sightline** hướng camera về sân khấu. **Back to map** giữ nguyên ghế và đơn demo khi trở lại sơ đồ.

Dùng **Graphics** để chọn Auto, Low, Medium hoặc High. Xem [hướng dẫn preset](docs/GRAPHICS_QUALITY.md) và [quy trình asset](docs/ASSET_PIPELINE.md).

Chạy các lệnh sau trong `frontend/` để kiểm tra mã nguồn.

```sh
npm run lint
npm run build
npm run test
```

`npm run format` định dạng mã nguồn. Bản dựng cục bộ nằm trong `frontend/dist/`.

- [Kiến trúc và quy ước kỹ thuật](docs/ARCHITECTURE.md)
- [Lộ trình](docs/ROADMAP.md)
- [Báo cáo và ảnh Phase 05](docs/PHASE_05_REPORT.md)
- [Báo cáo và ảnh Phase 04](docs/PHASE_04_REPORT.md)
- [Báo cáo và ảnh Phase 03](docs/PHASE_03_REPORT.md)
- [Báo cáo và ảnh Phase 02](docs/PHASE_02_REPORT.md)
- [Báo cáo Phase 01](docs/PHASE_01_REPORT.md)
