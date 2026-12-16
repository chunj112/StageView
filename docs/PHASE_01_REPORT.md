# Báo cáo Phase 01

## Kết quả bàn giao

- Scene WebGL 2 gồm mặt sàn, sân khấu, ba màn hình LED, khối loa, khán đài hai bên và ánh sáng cơ bản. Blockout được dựng trong mã nguồn. Workspace ban đầu chưa có ảnh `stageview-concept.png`.
- Layout sinh 56 ghế trong hai cụm, cách nhau bởi lối đi 2 m. Hai mesh instancing dùng chung hình học cho các bộ phận ghế. Vị trí tầm mắt lấy từ cao độ hàng.
- Trang **Concert 3D Preview** có camera overview, điều khiển chuột và cảm ứng, reset, grid trong dev mode, debug và thông báo khi WebGL 2 không khả dụng.
- [Cây thư mục và quy ước kỹ thuật](ARCHITECTURE.md)
- [Ảnh chụp trên Chrome ở 1440 × 960](references/stageview-phase-01-preview.png)

## Môi trường và thư viện

Kiểm tra trên Windows với Node.js 26.15.0, npm 11.21.3 và Git 2.51.0.windows.2. `frontend/package-lock.json` ghi phiên bản của toàn bộ cây phụ thuộc. Quá trình cài không dùng cờ bỏ qua kiểm tra tương thích peer dependencies.

| Nhóm | Phiên bản đã cài |
| --- | --- |
| Giao diện | React và React DOM 19.3.1, Tailwind CSS 4.3.5, Lucide React 0.577.0 |
| 3D | Three.js 0.183.2, React Three Fiber 9.8.2, Drei 10.7.9 |
| Trạng thái và chuyển cảnh | Zustand 5.1.0, GSAP 3.15.1 |
| Build | TypeScript 5.9.3, Vite 7.3.8, Vite React plugin 5.2.0, Tailwind Vite plugin 4.3.5 |
| Kiểm tra mã nguồn | Vitest 4.1.12, ESLint 10.17.0, typescript-eslint 8.76.0, Prettier 3.10.3 |

## Kết quả kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| `npm run lint` | Đạt, không có lỗi hoặc cảnh báo lint. |
| `npm run build` | Đạt, TypeScript strict kiểm tra thành công. |
| `npm run test` | Đạt 3 test Vitest cho kích thước, lối đi, khoảng hở giữa các ghế, sinh tọa độ và vị trí tầm mắt. |
| `npm run dev` | Khởi động thành công tại cổng 5173. |
| Chrome headless, WebGL 2 qua SwiftShader | Scene render. Kéo chuột và cuộn làm thay đổi góc nhìn; reset trả ảnh canvas về khung hình ban đầu. Grid và debug bật/tắt được. |
| Chrome với màn hình cảm ứng mô phỏng | Thu viewport từ 1440 × 960 xuống 390 × 844. Canvas đổi kích thước. Kéo một ngón, pinch và reset hoạt động. |
| WebGL 2 bị vô hiệu hóa mô phỏng | Hiện thông báo lỗi đúng. Không phát hiện lỗi console hoặc ngoại lệ trong lượt kiểm tra trình duyệt cuối cùng. |

## Giới hạn kiểm thử và vấn đề còn mở

- Vite cảnh báo gói JavaScript khoảng 1,16 MB sau minify, tương đương khoảng 325 kB gzip. Build thành công.
- Chrome dùng SwiftShader và ghi cảnh báo `ReadPixels` khi chụp canvas. Chưa đo hiệu năng trên GPU hoặc điện thoại thật.
- npm báo `esbuild` có postinstall ngoài danh sách cho phép của npm 11. Các lệnh dev, build và test chạy được trên Windows với binary nền tảng được cài theo lockfile.
