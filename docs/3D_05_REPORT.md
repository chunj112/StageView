# StageView · Visual QA và master review 3D.05

**Trạng thái:** Chờ chủ dự án duyệt Blender.

Master stageview-master-review-v1.blend (ngoài snapshot public) · Bản sao 3D.04 (ngoài snapshot public) · [Hướng dẫn mở và duyệt](BLENDER_REVIEW_GUIDE.md) · [Checklist](3D_VISUAL_CHECKLIST.md) · [Chỉ mục ảnh nghiệm thu](renders/3d05/README.md)

## Audit theo mức độ

| Mức | Kết quả và xử lý |
| --- | --- |
| Critical | Không phát hiện sai khác Seat ID, Section ID, Block ID, số ghế, transform hoặc cao độ mắt trong hai scene. Master mở lại với 52 ảnh được đóng gói và không có thư viện liên kết bên ngoài. |
| High | Hai ghế mép khán đài sau có tựa ghế chắn tâm sân khấu và tâm LED. Giữ hình học và bằng chứng POV để chủ dự án đánh giá. |
| Medium | Khung 16:9 ban đầu cắt viền arena ở Top và Overview, đồng thời cắt một phần chân ghế ở hai ảnh cận. Đã nới hai khung trực giao và giảm tiêu cự ở hai góc cận để thấy chân ghế và mặt sàn. Mười bốn dây treo và bản treo phía trên sân khấu được chuyển sang collection mái. Chúng xuất hiện ở Concert Interior và ẩn khi xem cutaway. |
| Low | Scene là bản diễn giải nhà thi đấu end-stage. Chi tiết cửa và FOH dùng cho duyệt hình ảnh. Khoảng cách vận hành, thoát hiểm, rigging, thiết bị thực tế và độ tin cậy ánh sáng web chưa được thẩm định. |

Ảnh Top trước khi chỉnh khung (ngoài snapshot public) · Ảnh Overview trước khi chỉnh khung (ngoài snapshot public) · Ảnh ghế sàn trước khi chỉnh khung (ngoài snapshot public) · Ảnh ghế khán đài trước khi chỉnh khung (ngoài snapshot public) · [Thông số chỉnh khung](../assets/blender/realistic-arena-v5/camera-framing-revision.json)

Đã đọc lại mốc 3D.01 cùng báo cáo 3D.02–3D.04 và đối chiếu với concept StageView và ảnh arena nhìn từ trên. Bản review giữ vành bo, lối đi giữa các block và điểm nhấn sân khấu của concept StageView. So với ảnh nhà thi đấu tham chiếu, mô hình dùng chung ngôn ngữ màu kim loại, ghế tối và đèn vành ấm. Bố cục vẫn theo năm khu ghế và mặt bằng end-stage của StageView.

## Kiểm tra master đã lưu

- **Dữ liệu ghế:** 240 ghế VIP, 360 ghế Premium và 200 ghế ở mỗi khán đài trái, phải, sau. Cả hai scene dùng chung hai mesh ghế và đủ **1.200** bản ghi khớp layout. Sai số vị trí ghi nhận bằng 0 trong phép so sánh Blender. Góc quay khớp hướng layout và tất cả ghế hướng về phía sân khấu.
- **Hình học:** 3.600 tia kiểm tra chân ghế mỗi scene chạm được mặt sàn hoặc mặt bậc. Sai lệch tối đa với mốc sàn là 5 mm ở khu sàn. Kiểm tra hộp bao định hướng không phát hiện footprint ghế chồng. Hai mesh ghế, nền, sân khấu, runway và thrust đều có thể tích có hướng dương và không có cạnh non-manifold ở nhóm kiểm tra. Không có mesh trùng cùng transform và vật liệu, mặt suy biến hoặc UV thiếu/không hữu hạn trong phép quét datablock.
- **Kiến trúc và chiếu sáng:** Kiểm tra trực quan bậc, lối đi, lan can, cửa, các mảng tường, mái, truss, loa, đèn và sân khấu. Booking đọc rõ sơ đồ. Concert có bóng tiếp xúc, LED và mái trong các góc POV. Phép kiểm tra trùng mặt hiển thị dựa trên ảnh và so khớp mesh, nên các va chạm cục bộ, khe hở nhỏ ở những phần khuất và cách lắp ráp thực tế nằm ngoài kết luận.
- **Camera:** Có 28 camera trong bộ nghiệm thu, gồm 26 góc yêu cầu và hai camera giữ mẫu vật cản. Kiểm tra camera theo đúng scene và Seat ID, tầm mắt +1,20 m, FOV dọc 65°, hướng sân khấu của các POV và 45 mm khoảng trống sát camera theo sáu hướng. Khung Overview mặc định nhìn không mái.
- **Dependency:** File được mở lại bằng Blender 5.3.1 trên Windows. Tất cả ảnh được đóng gói. Bản gốc 3D.04 và bản sao có SHA-256 trùng nhau.
- **Nguồn hình ảnh:** Vật liệu, texture và artwork LED tự tạo được kế thừa từ 3D.04. Ảnh tham chiếu chỉ dùng để đối chiếu bằng mắt. [Nguồn tài nguyên trong báo cáo 3D.04](3D_04_REPORT.md)

[Kết quả JSON](../assets/blender/realistic-arena-v5/verification-3d05.json) · [Manifest camera và ánh sáng](../assets/blender/realistic-arena-v5/review-manifest.json)

## Tầm nhìn tại điểm mẫu

Đối chiếu với 3D.04 ở đúng hai điểm cũ, tâm sân khấu và tâm LED. Cả hai scene giữ **1.198/1.200 ghế thông tia tới từng điểm**. Hai ghế sau vẫn bị chắn ở cả hai điểm. Không phát hiện ghế mới bị che trong phép đo này. Kết quả chỉ áp dụng cho hai điểm cố định trong mô hình demo. Tầm nhìn tại một buổi diễn thực tế nằm ngoài phạm vi kiểm tra.

| Ghế | Vật cản | Scene và ánh sáng | Ảnh |
| --- | --- | --- | --- |
| `rear-grandstand-A-1-1` | Tựa ghế `left-grandstand-D-2-10` | Concert Interior · Concert Mode | [REAR_EDGE_A](renders/3d05/16-rear-edge-a.png) |
| `rear-grandstand-D-1-10` | Tựa ghế `right-grandstand-A-2-1` | Concert Interior · Concert Mode | [REAR_EDGE_D](renders/3d05/17-rear-edge-d.png) |

## Ảnh để bắt đầu duyệt

Đã xem trực quan đủ 17 PNG ở 1920 × 1080. Bộ ảnh chiếm 47,8 MB, dùng Cycles, 8 mẫu, khử nhiễu, tối đa 4 lần nảy và 10 luồng render. Thời gian ghi nhận từ 16,48 đến 110,38 giây/ảnh trên máy Windows chạy Blender 5.3.1. Một số ảnh được render song song, nên lấy các số này làm thời gian của lượt tạo ảnh. Đã render lại bốn khung thay đổi và đối chiếu hash của master cùng các thiết lập camera để giữ 13 khung còn lại. [Chỉ mục đầy đủ](renders/3d05/README.md) · [Thời gian từng ảnh](renders/3d05/render-timings.json)

| Ảnh | Camera | Seat ID | Scene và ánh sáng |
| --- | --- | --- | --- |
| [Toàn cảnh không mái](renders/3d05/02-overview.png) | DEFAULT_OVERVIEW | — | Booking Overview · Booking Mode |
| [VIP POV](renders/3d05/08-vip.png) | VIP_FRONT | `vip-floor-A-1-9` | Concert Interior · Concert Mode |
| [Rear POV](renders/3d05/12-rear.png) | REAR_HIGH | `rear-grandstand-B-5-8` | Concert Interior · Concert Mode |

Giai đoạn Blender dừng tại checkpoint duyệt 3D.05. Không có bước tích hợp website trong kết quả này.
