# StageView · Realistic Arena 3D.02

## Bản duyệt Blender

[Mở StageView-3D02.blend](../assets/blender/realistic-arena-v2/StageView-3D02.blend) · [GLB thử nghiệm](../assets/blender/realistic-arena-v2/StageView-3D02-cutaway-preview.glb) · [Script và cách tái lập](../assets/blender/realistic-arena-v2/README.md) · [Nguồn và giấy phép asset](../assets/blender/realistic-arena-v2/SOURCES.md)

3D.02 dẫn xuất từ bản 3D.01 do người dùng cung cấp. Bản duyệt có hai scene dùng chung hình học ghế, bậc và sân khấu. **Booking Overview** là cutaway nhìn từ trên với ánh sáng trung tính. **Concert Interior** có vỏ kín, panel tiêu âm, truss, catwalk, đèn dịch vụ và đèn sân khấu.

- Ghế có lưng cong, đệm bọc, gối tay và chân neo. Các cụm navy dùng chung một mesh. Khán đài giữ nguyên bậc và lối đi, thêm cửa, biển hàng, gờ hành lang và chi tiết hoàn thiện.
- Main LED và hai side screen dùng ảnh 512 × 256 tự tạo. Thiết bị bổ sung gồm thùng loa dạng module, subwoofer có grille, moving head, monitor, micro, barrier, flight case và bàn FOH.
- Vật liệu Principled dùng roughness, metalness, micro-normal theo mét và emissive có kiểm soát. Render Cycles dùng AgX và khử nhiễu. Vật liệu procedural được giữ trong .blend. GLB thử nghiệm mang material PBR cơ bản và ảnh LED, còn micro-normal procedural chưa bake cho glTF.

[Audit hình học và kế hoạch dựng](../assets/blender/realistic-arena-v2/AUDIT_AND_PLAN.md)

## Ảnh đối chiếu

Ảnh cũ được render lại từ file 3D.01 read-only. So sánh bố cục và vật liệu theo cùng nhóm góc nhìn. Bản v2 tinh chỉnh khung Overview và thêm các camera POV.

Ảnh Top giữ bố cục end-stage và các lối đi, đồng thời làm rõ phần hành lang, bậc và FOH. Ảnh VIP và khán đài sau cho thấy cùng sân khấu ở hai khoảng cách, với bóng đổ dưới chân ghế và mái đóng kín trong khung. Vành sáng màu hổ phách trên nền tối là liên hệ chính với ảnh tham chiếu nhìn từ trên.

Đã duyệt trực quan bộ ảnh hiện có, gồm **11 ảnh v2** và **4 ảnh đối chiếu 3D.01**. Ảnh nhìn lên cho thấy panel trần, giàn và đèn treo. Hai ảnh ghế mép sau cho thấy tựa ghế gần chiếm giữa khung, phù hợp với kết quả raycast. Lượt kiểm tra bàn giao dùng lại các ảnh đã lưu.

| Góc nhìn | 3D.01 | 3D.02 |
| --- | --- | --- |
| Overview | [Trước](../assets/blender/realistic-arena-v2/before/01-overview.png) | [Sau](../assets/blender/realistic-arena-v2/renders/01-overview.png) |
| Top | [Trước](../assets/blender/realistic-arena-v2/before/02-top.png) | [Sau](../assets/blender/realistic-arena-v2/renders/02-top.png) |
| VIP | [Trước](../assets/blender/realistic-arena-v2/before/05-vip.png) | [Sau](../assets/blender/realistic-arena-v2/renders/05-vip.png) |
| Khán đài sau | [Trước](../assets/blender/realistic-arena-v2/before/08-rear.png) | [Sau](../assets/blender/realistic-arena-v2/renders/08-rear.png) |

[Cận cảnh ghế](../assets/blender/realistic-arena-v2/renders/03-chair-detail.png) · [Cận cảnh sân khấu](../assets/blender/realistic-arena-v2/renders/04-stage-detail.png) · [Premium](../assets/blender/realistic-arena-v2/renders/06-premium.png) · [Khán đài trái](../assets/blender/realistic-arena-v2/renders/07-left.png) · [Nhìn lên mái](../assets/blender/realistic-arena-v2/renders/09-roof.png) · [Ghế mép A](../assets/blender/realistic-arena-v2/renders/10-rear-edge-a.png) · [Ghế mép D](../assets/blender/realistic-arena-v2/renders/11-rear-edge-d.png)

## Kiểm thử hình học

Xác minh bằng Blender chính hãng 5.3.1 trên Windows. Dùng mã nguồn StageView để xuất 1.200 ghế rồi so từng ID, khu, vị trí, góc quay và cao độ với CSV gốc và hai scene Blender mở lại. Quy ước trục là Three.js `(x,y,z)` sang Blender `(x,-z,y)`. Camera POV giữ cao độ **+1,20 m** trên mốc ghế và góc nhìn dọc 65°. Báo cáo JSON kiểm tra năm khu VIP 240, Premium 360 và ba khán đài mỗi khu 200.

Mô hình là arena giả lập. Phép đo bắn một tia tới tâm sân khấu và một tia tới tâm LED. Kết quả mô tả hai điểm này trong hình học tĩnh, trước khi có khán giả và thiết bị của một buổi diễn cụ thể.

Trong cả hai scene, **1.198/1.200 ghế** thông tia đến từng điểm mục tiêu, bằng kết quả 3D.01. Khi thêm micro, kiểm tra bắt được bốn tia mới bị chắn ở khán đài bên. Chuyển micro lùi lên sân khấu đã khôi phục cả bốn tia. Kiểm tra bổ sung bắn sáu tia dài 45 mm theo các trục từ mỗi điểm tầm mắt, không ghi nhận mesh sát camera.

| Ghế | Vật cản đến cả tâm sân khấu và tâm LED |
| --- | --- |
| `rear-grandstand-A-1-1` | Tựa ghế `left-grandstand-D-2-10` |
| `rear-grandstand-D-1-10` | Tựa ghế `right-grandstand-A-2-1` |

Điểm chạm nằm trên phần giữa tựa lưng dù hình dáng ghế đã thuôn ở mép. Giữ hình học này trong bản duyệt và đề xuất gắn nhãn **Tầm nhìn hạn chế** cho hai ghế khi tích hợp.

[Kiểm tra .blend và raycast](../assets/blender/realistic-arena-v2/verification-v2.json) · [Kết quả mốc 3D.01](../assets/blender/realistic-arena-v2/sightlines-baseline.json) · [Kiểm tra GLB mở lại](../assets/blender/realistic-arena-v2/verification-glb.json)

## Phạm vi hiệu năng

Số đo ở đây là thời gian Cycles headless và thống kê tài sản GLB, với dữ liệu chi tiết trong các tệp JSON. Hai bộ render dùng camera kiểm tra trong Blender. Benchmark FPS, section highlight, camera focus, seat picking, thiết bị mobile và Three.js runtime thuộc đợt tích hợp sau duyệt.

Bộ ảnh v2 có độ phân giải **1140 × 790**, 20 samples mỗi ảnh. Thời gian ghi nhận từ **23,41 đến 123,09 giây mỗi ảnh** trên phiên render headless. Hai bộ ảnh có độ phân giải khác nhau, nên số đo được lưu để tái lập và quản lý thời gian render.

GLB cutaway có **4.418.276 byte**, **136.706 tam giác trong các mesh duy nhất** và một PNG LED **130.422 byte**. Ghế dùng một mesh **1.620 tam giác** với năm nhóm `EXT_mesh_gpu_instancing`. Blender mở lại đủ 1.200 instance. Kiểm tra GLB khớp toàn bộ vị trí với layout nguồn, sai số yaw tối đa khoảng **1,77 × 10⁻⁷ rad**. Nếu đếm mọi instance ghế đã bung, scene cutaway khoảng **2,08 triệu tam giác**. Đây là bản duyệt hình ảnh, còn ngân sách LOD và gộp cấu kiện tĩnh cần được đánh giá khi tích hợp.

GLB gom ghế theo năm nhóm nên lấy danh tính ghế từ layout nguồn và ánh xạ instance ở bước tích hợp. File `.blend` giữ tên và metadata riêng trên từng đối tượng ghế.

[Thời gian render 3D.01](../assets/blender/realistic-arena-v2/render-timings-before.json) · [Thời gian render 3D.02](../assets/blender/realistic-arena-v2/render-timings-v2.json)
