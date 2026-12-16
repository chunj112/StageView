# Báo cáo Phase 04

## Audit trước khi triển khai

| Nhóm | Hiện trạng Phase 03 | Nâng cấp Phase 04 |
| --- | --- | --- |
| Arena architecture | Đế bo góc và vách cutaway, hành lang thiếu lớp | Dải sàn hành lang, đường ron, cụm lối vào và kết cấu kỹ thuật |
| Grandstands | Mỗi bậc là một khối màu đồng nhất | Bê tông có nhám, mặt bậc và mũi bậc phân biệt rõ |
| Stage | Runway và bục chính có mặt sàn phẳng và màu tím | Sàn tối theo tấm, viền dẫn sáng mỏng, chi tiết hậu trường và rào |
| Seats | Mặt/tựa ghế vát cạnh, bề mặt phẳng | Đệm và tựa lưng cong, khung tối, texture vải và bóng tiếp xúc tùy preset |
| Truss | Đủ giằng nhưng thiết bị treo đơn giản | Cụm gá, cáp, gia cường và bố trí giàn treo trong trần |
| Speakers | Module hình hộp và một mặt lưới phẳng | Module line array tự tạo có lưới loa, tay nắm, mặt gá; subwoofer nhiều lớp |
| LED screens | Họa tiết tĩnh dễ răng cưa ở xa | Viền/tấm LED, lọc chi tiết theo kích thước pixel, chuyển màu chậm tùy preset |
| Railings | Ống và trụ đơn giản | Tay vịn kim loại, thanh giữa và chân gá |
| Stairs | Nấc nhìn rõ, ít tín hiệu chiều sâu | Mũi bậc, ron và vạch dẫn đường hẹp |
| Floor materials | Màu phẳng, khó cảm nhận bề mặt | Bê tông, thảm khu ghế và sàn sân khấu dùng PBR với texture procedural |
| Walls | Vách ít lớp và cửa chỉ có khối báo sáng | Vách chia tấm, cửa có bảng EXIT/ENTRANCE và dải hành lang |
| Lighting | Nguồn sáng tổng thể đều, accent chủ yếu tím và cyan | Key và rim trung tính, điểm nhấn sân khấu, bóng chọn lọc và quầng sáng cục bộ |
| First-person | Vẫn nhìn không gian cutaway hở mái | Hiện trần, giàn treo và tường nội thất khi ngồi; giữ nguyên tầm mắt |

Không tìm thấy Blender trong PATH hoặc các thư mục cài đặt đã kiểm tra. Checkout không có `docs/references/stageview-concept.png`. Hướng hình ảnh áp dụng theo mô tả trong brief: cutaway kiến trúc concert indoor, LED tím/cyan và ghế phân khu rõ.

## Bàn giao

- Arena vẫn dùng cùng layout và 1.200 Seat ID. Mặt bậc, lan can, hành lang, tường, sàn sân khấu và đệm ghế có vật liệu phân biệt rõ hơn. Vách và giàn trần bổ sung chỉ hiện khi vào góc nhìn ghế.
- Sân khấu dùng một GLB tự tạo 51.900 byte cho module line array, lặp bằng instancing. Đèn moving head có gá, lăng kính sáng, chùm sáng nhẹ theo preset và LED có chuyển màu chậm ở High. Quầng High là hiệu ứng additive cục bộ.
- So với [ảnh Phase 02](references/phase-02/overview.png) và [góc nhìn ghế Phase 03](references/phase-03/seat-view-grandstand.png), ghế và sàn có chi tiết bề mặt ở cự ly gần, thiết bị sân khấu có lớp rõ hơn, và khán đài phía sau nhìn thấy vách và kết cấu trần. Không có file concept gốc để so trực tiếp.
- [Pipeline và hướng dẫn Blender](ASSET_PIPELINE.md) · [Preset và tối ưu](GRAPHICS_QUALITY.md) · [Nguồn tài nguyên và giấy phép](../assets/licenses/README.md)

## Kiểm thử

Từ thư mục frontend trên Windows với Node.js 26.15.0 và npm 11.21.3.

| Lệnh | Kết quả |
| --- | --- |
| `npm run lint` | Đạt. |
| `npx --no-install tsc --noEmit` | Đạt TypeScript strict. |
| `npm run build` | Đạt. JavaScript sau minify khoảng 1,32 MB, gzip khoảng 383 kB. Vite cảnh báo kích thước chunk. |
| `npm run test` | 20 test đạt trong 7 file, gồm toàn bộ unit test Phase 02–03 và 6 test về preset, GLB và hình bao ghế. |

Hai lượt kiểm tra giao diện chạy từ gốc dự án với Vite tại `127.0.0.1:5173`. Đặt `STAGEVIEW_NO_SCREENSHOTS=1` cho lượt hồi quy Phase 03 để giữ nguyên ảnh cũ.

- `node tests/phase03-browser.cjs` đạt hồi quy chọn đúng ghế ở 5 khu vực, đơn demo, camera tầm mắt, chuyển mode, góc nhìn bằng phím/chuột/chạm, debug, grid và listener.
- `node tests/phase04-browser.cjs` đạt overview, Top View, góc chính diện/ngang, pan và zoom, 7 góc nhìn từ ghế, đổi và lưu preset, Auto mobile và giữ nguyên 1.200 ghế cùng mesh identity. Kiểm tra mode trong/ngoài, một request GLB, trạng thái tải, fallback khi chặn GLB và thông báo khi WebGL 2 không khả dụng. Chrome chỉ ghi lỗi tải mạng trong phép thử cố ý chặn request. Lặp Low → Medium → High ba lần không tăng bộ đếm renderer ở cùng preset High, giữ 88 geometry và 18 texture ở overview.

## Benchmark

Chrome 158 headless, WebGL 2 qua ANGLE Direct3D 11 với Intel UHD Graphics và CPU Intel Core i7-10850H. Dùng Vite dev server, góc overview cố định, grid tắt, Debug mở. Ba mẫu mỗi preset với cửa sổ đo khoảng 600 ms. Màn hình desktop mô phỏng 1440 × 960 ở deviceScaleFactor 1, vì vậy DPR thực của Medium/High đều là 1. Khung mobile mô phỏng 390 × 844 với Auto (Low), DPR thực 0,85.

| Thiết lập | FPS trong 3 mẫu | Draw calls | Tam giác |
| --- | --- | ---: | ---: |
| Desktop Low | 60 / 60 / 60 | 77 | 225.740 |
| Desktop Medium | 60 / 60 / 60 | 81 | 228.176 |
| Desktop High | 60 / 60 / 60 | 88 | 228.210 |
| Khung mobile Auto (Low) | 60 / 60 / 60 | 79 | 225.788 |

Đây là mẫu tĩnh trên một máy Windows. Chưa đo FPS chuyển camera liên tục, hiệu năng trên thiết bị di động thật hoặc bộ nhớ trong phiên dài.

## Ảnh nghiệm thu

| Góc nhìn | Ảnh |
| --- | --- |
| Overall arena | [Overview](references/phase-04/overview.png) |
| Top View | [Mặt bằng từ trên](references/phase-04/top.png) |
| Cận sân khấu | [Sân khấu, loa và đèn](references/phase-04/close-stage.png) |
| Cận ghế | [Ghế và bậc khán đài phải](references/phase-04/close-seating.png) |
| VIP hàng đầu | [vip-floor-A-1-14](references/phase-04/vip-front.png) |
| VIP gần runway | [vip-floor-A-5-14](references/phase-04/vip-runway.png) |
| Premium ở giữa | [premium-floor-B-6-1](references/phase-04/premium-center.png) |
| Premium phía sau | [premium-floor-A-12-1](references/phase-04/premium-rear.png) |
| Khán đài trái | [left-grandstand-A-5-1](references/phase-04/standard-left.png) |
| Khán đài phải | [right-grandstand-A-5-1](references/phase-04/standard-right.png) |
| Khán đài sau | [rear-grandstand-A-5-1](references/phase-04/standard-rear.png) |
| Khung mobile | [Auto chọn Low](references/phase-04/mobile-low.png) |

Bảy góc ghế được đối chiếu với tầm mắt world space, hướng về stage target và cùng FOV 65°. Sàn ở cao độ mắt 1,20 m; các ghế hàng năm của khán đài ở cao độ mắt 4,46 m.

## Giới hạn

Blender và ảnh concept gốc thiếu trong môi trường hiện tại. GLB do script Three.js xuất; chưa chạy thử lệnh export từ Blender. Scene dùng ánh sáng real-time đơn giản, bóng chọn lọc và hiệu ứng màn hình procedural. Không có capture người ngồi hoặc volumetric chính xác để đánh giá khác biệt với địa điểm thật. Chưa kiểm thử trình duyệt khác hoặc tình trạng mất WebGL context giữa phiên. Công việc dừng ở Phase 04 trong checkout cục bộ.
