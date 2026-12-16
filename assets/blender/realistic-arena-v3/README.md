# StageView · Blender 3D.03

Mở `StageView-3D03.blend` trong Blender 5.3.1. Overview mở mặc định. Chọn **02 | Concert Interior** để xem sân khấu và các camera ở tầm ghế. Tên camera và Seat ID tương ứng nằm trong `scene-manifest.json`.

- `StageView-3D02.backup.blend` là bản sao kiểm tra SHA-256 của master 3D.02, được tạo trước khi dựng.
- `layout.json` xuất trực tiếp từ layout StageView, gồm Seat ID, Section ID, Block ID, vị trí, hướng và tầm mắt.
- `verification-3d03.json` chứa kết quả cho hai scene. Ảnh và thống kê render nằm trong [docs/renders/3d03](../../../docs/renders/3d03/).
- [Báo cáo nghiệm thu 3D.03](../../../docs/3D_03_REPORT.md)

## Tái lập hoặc tiếp tục render

Chạy từ thư mục gốc StageView trong PowerShell. Nếu file 3D.03 và `scene-manifest.json` đã có, tiếp tục từ lệnh verify hoặc render. Script render giữ lại PNG hợp lệ đã ghi vào `render-timings.json`.

```powershell
# Set STAGEVIEW_BLENDER_EXE to the path to your Blender executable.
$stageviewV3 = Join-Path $PWD 'assets/blender/realistic-arena-v3'
$stageviewBase = Join-Path $PWD 'assets/blender/realistic-arena-v2/StageView-3D02.blend'
$stageviewBlender = $env:STAGEVIEW_BLENDER_EXE
$stageviewRenders = Join-Path $PWD 'docs/renders/3d03'

# Chỉ dựng khi cần tái lập. Bản sao 3D.02 phải khớp với SHA-256 của đầu vào.
node --import ./backend/node_modules/tsx/dist/loader.mjs "$stageviewV3\export-layout.ts" "$stageviewV3\layout.json"
& $stageviewBlender -b $stageviewBase -t 8 --python-exit-code 1 -P "$stageviewV3\build_3d03.py" -- --layout "$stageviewV3\layout.json" --output $stageviewV3

# Mở lại master đã lưu và nghiệm thu.
& $stageviewBlender -b "$stageviewV3\StageView-3D03.blend" -t 6 --python-exit-code 1 -P "$stageviewV3\verify_3d03.py"
& $stageviewBlender -b "$stageviewV3\StageView-3D03.blend" -t 8 --python-exit-code 1 -P "$stageviewV3\render_3d03.py" -- --output $stageviewRenders --width 900 --samples 12
```

Nguồn gồm Blender 3D.02 do StageView duyệt, layout trong mã nguồn dự án và hình học tự dựng bằng script. Nội dung LED giả lập từ 3D.02 đã đóng gói trong master. Bản 3D.03 dùng lại các tham chiếu ảnh của đợt duyệt trước để định hướng vật liệu và tỷ lệ.
