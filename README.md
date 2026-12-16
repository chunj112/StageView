# StageView · 3D.08C

Website đặt vé concert demo với nhà thi đấu 3D từ Blender, 1.200 ghế và lựa chọn 3D/2D/danh sách. Mở góc nhìn ghế để xem trước, rồi xác nhận ghế trước khi tiếp tục checkout.

## Chạy thử từ bản clone

Dùng Node.js 22.13 trở lên trong nhánh 22, Node.js 24 hoặc Node.js 26, cùng Git và npm.

```powershell
git clone --branch stageview-release --single-branch https://github.com/chunj112/StageView.git
cd StageView
npm --prefix frontend ci
$env:VITE_STAGEVIEW_MODE='mock'
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173
```

Trên Bash, dùng `VITE_STAGEVIEW_MODE=mock npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173` sau khi cài dependencies.

[Mở trang đặt vé demo](http://127.0.0.1:5173/events/midnight-frequencies/booking). Mock chạy trên frontend với dữ liệu giả lập. Cho phép WebGL để xem 3D. Sơ đồ 2D và danh sách có sẵn trên cùng trang.

## Kiểm tra cục bộ

```powershell
npm --prefix frontend run lint
npm --prefix frontend exec -- tsc --noEmit --project frontend/tsconfig.json
npm --prefix frontend run build
npm --prefix frontend run test
```

Backend và SQL schema/seed dành cho môi trường phát triển hoặc test riêng. Cài backend bằng `npm --prefix backend ci`. [Hướng dẫn SQL Server](docs/SQL_SERVER_SETUP.md) · [API](docs/API_DOCUMENTATION.md)

[Báo cáo 3D.08C](docs/3D_08C_REPORT.md) · [Phạm vi snapshot public](docs/SNAPSHOT_SCOPE.md) · [Nguồn tài nguyên](assets/licenses/README.md) · [Tiến độ](PROJECT_PROGRESS.md)
