# StageView 3D.02 · Bản duyệt Blender

Mở `StageView-3D02.blend` bằng Blender 5.3.1. Scene **01 | Booking Overview** mở mặc định ở camera toàn cảnh. Đổi sang **02 | Concert Interior** trong Scene selector để xem mái, tường nội thất và ánh sáng concert. Scene nội thất mở ở POV VIP. Để đổi POV, chọn một camera trong Outliner rồi nhấn **Ctrl+NumPad 0** trong viewport. Nhấn **F12** để render camera đang chọn. Camera đối chiếu được liệt kê trong `scene-manifest.json`. Hai scene tham chiếu cùng các collection ghế, bậc và sân khấu.

- `before/` chứa các render mới từ bản 3D.01 mở read-only.
- `renders/` chứa các render bản 3D.02.
- `verification-v2.json` chứa số đo từng tia bị chắn và kiểm tra transform.
- `StageView-3D02-cutaway-preview.glb` là file thử cutaway, cùng `verification-glb.json` để kiểm tra kích thước, geometry và tọa độ sau khi mở lại.

## Kết quả duyệt

Blender mở lại được cả hai scene và GLB. Tất cả **1.200 Seat ID**, transform và mốc mắt **+1,20 m** khớp dữ liệu nguồn. Tia đến tâm sân khấu và tâm LED thông ở **1.198/1.200 ghế**. Hai ghế mép sau `rear-grandstand-A-1-1` và `rear-grandstand-D-1-10` vẫn bị tựa ghế khán đài bên che tại hai điểm mục tiêu. Khi đưa bản dựng lên công cụ chọn ghế, hai vị trí này phù hợp với nhãn **Tầm nhìn hạn chế**.

GLB cutaway **4,42 MB**, dùng một mesh ghế và năm nhóm instancing. Số đo FPS và thao tác trên web thuộc đợt tích hợp. [Báo cáo đầy đủ và ảnh đối chiếu](../../../docs/REALISTIC_ARENA_REPORT.md)

## Tái lập bằng PowerShell từ thư mục gốc StageView

Để dựng lại từ mốc 3D.01, đặt bản gốc và CSV do chủ dự án lưu riêng trong thư mục StageView-3D01 và thêm Blender vào PATH. Không cần các tệp mốc để mở bản 3D.02 đã tạo.

```powershell
$arenaV2 = Join-Path $PWD 'assets\blender\realistic-arena-v2'
$arenaSource = (Resolve-Path '.\StageView-3D01').Path
$arenaBlender = (Get-Command blender.exe -ErrorAction Stop).Source
$arenaCsv = Join-Path $arenaSource 'stageview-seat-mapping.csv'
$arenaLayout = Join-Path $arenaV2 'layout-source.json'
$arenaBlend = Join-Path $arenaV2 'StageView-3D02.blend'

node --import ./backend/node_modules/tsx/dist/loader.mjs "$arenaV2\export-layout.ts" $arenaLayout
& $arenaBlender -b "$arenaSource\StageView-3D01.blend" -t 8 --python-exit-code 1 -P "$arenaV2\build_v2.py" -- --csv $arenaCsv --layout $arenaLayout --output $arenaV2
& $arenaBlender -b $arenaBlend -t 8 --python-exit-code 1 -P "$arenaV2\verify_and_export.py" -- --csv $arenaCsv --layout $arenaLayout --export
& $arenaBlender -b --factory-startup -t 8 --python-exit-code 1 -P "$arenaV2\verify_glb.py" -- --glb "$arenaV2\StageView-3D02-cutaway-preview.glb" --layout $arenaLayout
& $arenaBlender -b "$arenaSource\StageView-3D01.blend" -t 8 --python-exit-code 1 -P "$arenaV2\render_review.py" -- --output $arenaV2 --before --samples 20
& $arenaBlender -b $arenaBlend -t 8 --python-exit-code 1 -P "$arenaV2\render_review.py" -- --output $arenaV2 --samples 20
```

`--views 01-overview 05-vip` chọn một nhóm render. Mỗi phiên Blender ghi hình vào thư mục v2. Tệp .blend 3D.01 được đọc làm mốc dựng và so sánh. Mô hình thể hiện một arena demo giả lập và tầm nhìn chỉ được kiểm tra theo các điểm mục tiêu mô tả trong báo cáo.
