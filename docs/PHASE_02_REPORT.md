# Báo cáo Phase 02

## Kết quả bàn giao

- Arena indoor rộng 62 × 82 m, dạng cutaway với nền bo góc, tường bao, hai cửa ở đầu sân khấu, cột và giàn thép trên cao. Ba khán đài tạo thành chữ U, có bậc ghế, cầu thang và lan can.
- Sân khấu nhiều lớp, có runway, bục mở rộng, ba màn hình LED tính màu bằng shader, truss, loa line array, subwoofer, cầu thang, đèn moving head, rào và backstage.
- Ghế low-poly gồm mặt, tựa lưng, tay vịn và chân. Hai batch instancing dùng chung thứ tự instance; ID thực được tra từ dữ liệu ghế. Màu vàng, tím và cyan lần lượt biểu thị VIP, Premium và Standard.
- Preview có orbit, pan, zoom, framing theo bounding box, reset, Top view, grid và thống kê renderer. Cấu hình hiện tại dùng procedural geometry; không tìm thấy ảnh `docs/references/stageview-concept.png` trong workspace.

## Layout ghế

| Khu vực | Block × hàng × ghế mỗi hàng/block | Sức chứa |
| --- | --- | ---: |
| VIP Floor | 2 × 8 × 15 | 240 |
| Premium Floor | 3 × 12 × 10 | 360 |
| Left Grandstand | 4 × 5 × 10 | 200 |
| Right Grandstand | 4 × 5 × 10 | 200 |
| Rear Grandstand | 4 × 5 × 10 | 200 |
| **Tổng** | **17 block** | **1.200** |

Ghế sàn ở cao độ 0 m. Khán đài có năm bậc từ 0,54 m đến 3,26 m. Tọa độ mắt dùng cao độ mặt sàn tại ghế cộng 1,2 m. Tất cả ghế sinh từ cấu hình.

## Kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| `npm run lint` | Đạt. |
| `npm run build` | Đạt với TypeScript strict. |
| `npm run test` | Đạt 10 test trong hai file, gồm số ghế, định danh, chồng lấn, lối đi, cao độ, tọa độ mắt, hướng ghế, giá trị hữu hạn, mapping instance và framing ở bốn tỷ lệ canvas. |
| Chrome headless | Đạt các thao tác orbit, pan, zoom, reset, Top view, grid, debug, resize và cảm ứng mô phỏng. Khi mô phỏng tắt WebGL 2, preview hiện thông báo. Kiểm tra sáu góc nhìn bên dưới, không phát hiện lỗi console. |

## Ảnh nghiệm thu

| Góc nhìn | Ảnh |
| --- | --- |
| Isometric overview | [Toàn bộ Development Preview](references/phase-02/overview.png) |
| Top view | [Mặt bằng và các block ghế](references/phase-02/top.png) |
| Front view | [Góc chính diện hướng về sân khấu](references/phase-02/front.png) |
| Side view | [Góc ngang nhìn qua khán đài](references/phase-02/side.png) |
| Close-up stage | [Sân khấu, LED, truss và runway](references/phase-02/stage.png) |
| Close-up seating | [Ghế, bậc, cầu thang và lan can](references/phase-02/seating.png) |

## Mã nguồn thay đổi

| Vị trí trong `frontend/src/` | Tệp |
| --- | --- |
| `config/`, `types/` | `venueConfig.ts`, `venue.ts` |
| `features/venue3d/geometry/` | `VenueGeometry.tsx`, `ArenaFoundation.tsx`, `ArenaWalls.tsx`, `Grandstand.tsx`, `primitives.tsx`, `stage/StageDeck.tsx`, `stage/StageProduction.tsx` |
| `features/venue3d/seating/` | `venueLayout.ts`, `venueLayout.test.ts`, `SeatGeometry.ts`, `SeatInstances.tsx` |
| `features/venue3d/camera/`, `features/venue3d/controls/` | `cameraConfig.ts`, `frameArena.ts`, `frameArena.test.ts`, `OverviewControls.tsx`, `PreviewToolbar.tsx` |
| `features/venue3d/scene/`, `features/venue3d/lighting/` | `VenueViewport.tsx`, `RendererDiagnostics.tsx`, `VenueLighting.tsx` |
| `app/`, `pages/`, `stores/` | `styles.css`, `DevelopmentPreview.tsx`, `usePreviewStore.ts` |

Tài liệu cập nhật gồm README, kiến trúc, lộ trình và báo cáo này. Phiên bản thư viện và lockfile giữ nguyên.

## Đo hiệu năng

Chrome 158 headless trên Windows, CPU Intel Core i7-10850H, Vite dev server, DPR 1, grid tắt. Giữ camera ở overview, mở Debug để render liên tục và lấy năm mẫu cách nhau khoảng 700 ms sau khi có số liệu đầu tiên. Mỗi mẫu FPS dùng cửa sổ khoảng 600 ms.

| Renderer | Khung desktop 1440 × 960 | Khung dọc mô phỏng 390 × 844 | Draw calls / tam giác |
| --- | ---: | ---: | ---: |
| Intel UHD Graphics, ANGLE Direct3D 11 | 60 FPS ở cả 5 mẫu | 60 FPS ở cả 5 mẫu | 56 / 177.402 |
| SwiftShader, một mẫu trong lượt kiểm tra trình duyệt | 5 FPS | 7 FPS | 56 / 177.402 |

Các số đo ở góc cố định trên một máy Windows. Cần đo riêng khi di chuyển camera liên tục và trên điện thoại thật. Chrome SwiftShader ghi cảnh báo `ReadPixels` khi chụp ảnh.

## Giới hạn và hướng phát triển

- Vite vẫn cảnh báo gói JavaScript khoảng 1,18 MB sau minify, khoảng 331 kB gzip.
- Các góc gần hiện dùng hình học low-poly và chiếu sáng trực tiếp. Vật liệu không mô phỏng đầy đủ phản xạ, khói hoặc bóng sân khấu.
- Trong Phase 03, dùng `instanceId` từ raycast để tra Seat ID, rồi lấy `eyePosition` và hướng ghế để dựng góc nhìn người ngồi. Kiểm tra đường đi camera qua lan can, bậc và các vật cản trước khi thêm chuyển cảnh.
