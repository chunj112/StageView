# Báo cáo Phase 03

## Bàn giao

- Click hoặc chạm trực tiếp lên ghế trong arena 1.200 chỗ. Hai mesh mặt ghế và khung ghế dùng chung ánh xạ `instanceId → Seat ID` của Phase 02. Ghế bị hình học khác che sẽ không nhận click xuyên vật cản.
- Hover trên desktop hiển thị tooltip với Seat ID, khu vực, hàng, số ghế, giá và biểu tượng trạng thái. Click hoặc chạm ghế mở thông tin nhanh và đánh dấu ghế, với thao tác thêm vào đơn và xem góc nhìn tách riêng.
- Trạng thái vé giả lập gồm `AVAILABLE`, `HELD`, `SOLD` và `BLOCKED`. Đơn demo chấp nhận tối đa sáu Seat ID khả dụng, tính tổng giá bằng VND và cho phép xóa từng ghế hoặc toàn bộ. Ghế ở mọi trạng thái đều có thể xem trước.
- Ba chế độ camera `OVERVIEW`, `SECTION` và `SEAT_VIEW` dùng một perspective camera và cùng scene. Khu vực được fit theo bounding box. Góc nhìn ghế dùng tầm mắt 1,2 m trên mặt sàn tại ghế và FOV 65°. Có thể xoay ngang 360° bằng kéo chuột, chạm kéo hoặc phím mũi tên khi canvas có focus. Nút reset đưa hướng nhìn về điểm biểu diễn.
- Chuyển khu vực thông thường dùng GSAP nội suy 1,1 giây. Khi vào/ra ghế hoặc bắt đầu từ điểm có khoảng hở thấp, camera đổi pose trong fade khoảng 0,88 giây. Đường bay giữa khu vực tăng cao độ giữa hành trình. Yêu cầu mới hủy animation cũ. Chế độ giảm chuyển động áp dụng pose tức thì. Quay lại sơ đồ khôi phục vị trí, góc và tâm orbit đã lưu, giữ ghế đang xem và đơn demo.
- Kiểm tra tầm nhìn bắn tia từ tầm mắt tới ba điểm lấy mẫu trên sân khấu. Kết quả Clear, Partial obstruction hoặc Obstructed dựa trên hình học raycast của scene. Unknown dùng khi chưa có dữ liệu. Khoảng cách trên panel là đường thẳng 3D đến điểm biểu diễn.

## Tệp và trách nhiệm

| Khu vực | Thành phần |
| --- | --- |
| Camera | `cameraStateMachine.ts`, `CameraTransition.ts`, `seatedPose.ts`, `OverviewControls.tsx`, `SeatedLookController.ts` |
| Chọn ghế | `SeatPicker.tsx`, `SeatHighlight.tsx`, `SeatPreviewPanel.tsx`, `demoInventory.ts`, `VisibilityEvaluator.tsx`, `useSeatSelectionStore.ts` |
| Tích hợp preview | `VenueViewport.tsx`, `DevelopmentPreview.tsx`, `PreviewToolbar.tsx`, `usePreviewStore.ts`, `styles.css`, `types/venue.ts` |
| Unit test mới | `seatedPose.test.ts`, `seatSelection.test.ts` |

Cấu hình layout, thứ tự Seat ID, hình học ghế và các mesh arena của Phase 02 được giữ nguyên. Không có thay đổi dependency hoặc lockfile.

## Kiểm thử

Chạy từ `frontend/` trên Windows với Node.js 26.15.0 và npm 11.21.3.

| Lệnh | Kết quả |
| --- | --- |
| `npm run lint` | Đạt. |
| `npx --no-install tsc --noEmit` | Đạt TypeScript strict. |
| `npm run build` | Đạt. Vite cảnh báo gói JavaScript khoảng 1,26 MB sau minify, khoảng 365 kB gzip. |
| `npm run test` | 14 test đạt trong 4 file, gồm các phép kiểm tra Phase 02, hướng nhìn từ mọi ghế và quy tắc đơn demo. |

Khi Vite đang chạy tại 127.0.0.1:5173, chạy `node tests/phase03-browser.cjs` từ gốc dự án. Có thể đặt `STAGEVIEW_CHROME_PATH` nếu Chrome được cài ở đường dẫn khác.

Kiểm thử giao diện trên Chrome 158 headless, WebGL 2 qua ANGLE Direct3D 11 và Intel UHD Graphics. Dùng chuột, bàn phím và sự kiện chạm của trình duyệt trên canvas và các nút thực. Khung desktop 1440 × 960; khung chạm mô phỏng 390 × 844, DPR 1.

- Đối chiếu Seat ID qua click ở năm khu vực, ba hạng vé, gồm VIP sát sân khấu và hàng cao ở ba khán đài. Kiểm tra tooltip, xem ghế held và vô hiệu hóa thêm vào đơn với held, sold, blocked.
- Kiểm tra thêm sáu ghế, từ chối ghế thứ bảy, xóa từng ghế, xóa toàn bộ, chuyển ghế kế tiếp và trước đó. Preview không đổi tồn kho.
- Đối chiếu tọa độ camera với tầm mắt ghế khi nhìn quanh, FOV, reset hướng sân khấu và khôi phục pose góc nhìn khu vực. Kiểm tra yêu cầu camera liên tiếp, điều khiển bằng phím mũi tên và giảm chuyển động. Grid và chỉ số Debug vẫn hoạt động.
- Kiểm tra kéo chuột, kéo một ngón và pinch trên sơ đồ không chọn nhầm ghế. Chạm ngắn chọn đúng Seat ID, kéo trong góc nhìn ghế đổi hướng với vị trí cố định.
- Đối chiếu UUID của arena và seat mesh trước/sau khi đổi mode. Số lượng và loại listener của canvas/window giữ nguyên. Renderer ghi nhận 56 geometry ban đầu và 58 geometry cuối, khi dấu ghế đang hiện. Không phát hiện lỗi console trong lượt chạy cuối.

## Ảnh nghiệm thu

- [Chọn ghế VIP và thông tin nhanh](references/phase-03/seat-selection.png)
- [Góc nhìn từ ghế VIP sát sân khấu](references/phase-03/seat-view-vip.png)
- [Góc nhìn từ hàng cao khán đài sau](references/phase-03/seat-view-grandstand.png)
- [Chọn ghế trong khung mobile mô phỏng](references/phase-03/mobile-seat-selection.png)
- [Góc nhìn ghế trong khung mobile mô phỏng](references/phase-03/seat-view-mobile.png)

## Giới hạn

Chưa kiểm thử trên điện thoại thật, Safari hoặc Firefox. Kiểm tra vòng đời trong phiên Chrome ngắn không thay thế kiểm thử bộ nhớ dài hạn. Tầm nhìn dựa trên mô hình và ba tia lấy mẫu, chưa tính người ngồi phía trước hoặc khác biệt giữa layout mô phỏng và địa điểm thực tế. Phase 03 dừng ở trải nghiệm và đơn demo cục bộ.
