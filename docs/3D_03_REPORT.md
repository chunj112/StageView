# StageView · Nghiệm thu Blender 3D.03

## Bản bàn giao

Master StageView-3D03.blend (ngoài snapshot public) · Bản sao 3D.02 (ngoài snapshot public) · [Script và cách tái lập](../assets/blender/realistic-arena-v3/README.md) · [Chỉ mục ảnh render](renders/3d03/README.md)

3D.03 dùng hai scene và vỏ arena của bản 3D.02. Master 3D.03 được lưu riêng. Bản sao 3D.02 được tạo trước khi dựng và SHA-256 của bản gốc và bản sao được xác nhận sau khi lưu 3D.03.

- VIP và Premium dùng ghế sự kiện bốn chân, đệm ngồi và đệm lưng cong, có viền nối và đế cao su. Các khán đài dùng ghế cố định có vỏ nhựa navy, bản lề, tay vịn và bản đế có bu-lông. Hai mẫu dùng hai mesh liên kết, mỗi mesh phục vụ 600 ghế.
- Giữ kích thước sân khấu, runway và thrust. Bổ sung gờ chống trượt trên bậc lên sân khấu, khớp hàng rào, khung màn hình và giá đỡ phía sau. Giữ nội dung LED giả lập đã duyệt ở 3D.02.
- Sân khấu có hai tháp truss đứng, giằng ngang và chéo, khớp nối, điểm treo và dây treo. Line array có khung treo, sling, pin và lưới bảo vệ driver. Subwoofer có cổng thoát âm và tay xách. Monitor có thêm cụm cổng bên.
- Moving head, wash, LED bars, profile spot và đèn chân runway có thân, gá, lens và chi tiết theo vị trí. Phần đèn mới chỉ dùng để thử hình khối và độ đọc trong Blender. FOH có console, fader, encoder và rack. Backstage có flight case và tủ nguồn. Các nhóm thiết bị dùng collection riêng dưới kết cấu 3D.02.
- Geometry và vật liệu mới dựng cho StageView bằng script. Bản 3D.03 kế thừa artwork LED procedural và vật liệu đóng gói từ 3D.02. Ảnh arena người dùng cung cấp chỉ làm tham chiếu.

## Kiểm thử master đã lưu

| Kiểm tra | Kết quả |
| --- | --- |
| Mở lại bằng Blender 5.3.1 headless | Hai scene Booking Overview và Concert Interior cùng dùng 1.200 ghế. |
| Dữ liệu nguồn | 1.200 Seat ID, Section ID và Block ID khớp layout frontend. CSV gốc khớp vị trí, yaw và Block ID dẫn xuất từ Seat ID. |
| Transform và camera | Tọa độ `(x,-z,y)` khớp toàn bộ sau phép đổi hệ trục. Camera tham chiếu ghế ở +1,20 m. |
| Chân ghế và giao cắt | Các điểm chân đều có nền hoặc bậc đỡ. Chênh lệch lớn nhất 5 mm tại mặt sàn có cao độ −5 mm so với mốc ghế. Không ghi nhận footprint ghế giao nhau qua phép thử hộp bao định hướng. |
| Hình học và vật liệu | Hai mesh ghế manifold, normal đơn vị và thể tích có hướng dương. Ghế sàn 6.016 tam giác, ghế khán đài 4.144 tam giác trong mỗi mesh dùng chung. |
| Kích thước | Vỏ 62 × 82 m. Sân khấu 25 × 12 m, cao 1,55 m. Runway 3,5 × 10,5 m. Thrust 5,4 × 3,7 m. Các số đo khớp master 3D.02. |
| Raycast | Trong cả hai scene, 1.198/1.200 ghế thông tia đến mỗi điểm mẫu. Danh sách ghế bị che ở cả hai điểm giữ nguyên so với mốc 3D.02. |

[JSON kiểm tra](../assets/blender/realistic-arena-v3/verification-3d03.json) · [Layout xuất từ frontend](../assets/blender/realistic-arena-v3/layout.json) · [Manifest camera](../assets/blender/realistic-arena-v3/scene-manifest.json)

Hai ghế mép sau vẫn có tầm nhìn hạn chế đến tâm sân khấu và tâm LED. Ghế `rear-grandstand-A-1-1` bị tựa ghế `left-grandstand-D-2-10` che. Ghế `rear-grandstand-D-1-10` bị tựa ghế `right-grandstand-A-2-1` che. Hai ảnh POV minh họa các vật cản trong mô hình. Raycast đo hai điểm mẫu của arena giả lập, chưa xét khán giả hoặc thiết bị của một buổi diễn thực tế.

## Nghiệm thu trực quan

Đã xem đủ 12 ảnh từ master đã lưu. Ảnh Top kiểm tra năm vùng ghế và lối đi. Hai ảnh cận ghế cho thấy chân sàn và bản đế neo bậc, còn ảnh cận sân khấu cho thấy truss đứng, bộ treo loa và đèn sàn. Ảnh POV ở hai mép sau xác nhận vật cản tại tâm khung. Bộ ảnh 900 × 624 dùng 12 samples mỗi ảnh, mất 6,08–23,25 giây mỗi ảnh trong Blender headless.

[Ảnh nghiệm thu và thời gian render](renders/3d03/README.md)

## Giới hạn

Mật độ mesh hiện tại phục vụ ảnh cận cảnh trong Blender. Đếm toàn bộ instance ghế tương đương khoảng 6,10 triệu tam giác ghế trước khi có LOD. Ảnh nghiệm thu là Cycles headless. Hiệu năng thời gian thực, ánh sáng hoàn thiện và ngân sách hình học web thuộc các đợt sau.
