# StageView · Blender master review v1

Master review (ngoài snapshot public) · [Hướng dẫn duyệt Blender](../../../docs/BLENDER_REVIEW_GUIDE.md) · [Bộ ảnh](../../../docs/renders/3d05/README.md)

Bản sao `StageView-3D04.backup.blend` phải khớp SHA-256 với nguồn 3D.04. Master mở mặc định tại **Booking Overview**, camera `DEFAULT_OVERVIEW`. Scene **Concert Interior** giữ mái và ánh sáng concert. Tệp `review-manifest.json` ghi từng camera, scene, profile và Seat ID nếu có.

## Chạy lại kiểm tra hoặc tiếp tục render

Chạy từ thư mục gốc StageView. Nếu master đã lưu, bắt đầu với lệnh kiểm tra hoặc render. Script render dùng manifest và JSON thời gian để tiếp tục từ các ảnh còn thiếu. Tệp `camera-framing-revision.json` ghi hai góc toàn cảnh và hai góc cận ghế đã nới khung 16:9. Các góc có cùng thiết lập được giữ lại.

```powershell
# Set STAGEVIEW_BLENDER_EXE to the path to your Blender executable.
$stageviewV5 = Join-Path $PWD 'assets/blender/realistic-arena-v5'
$stageviewV4 = Join-Path $PWD 'assets/blender/realistic-arena-v4/StageView-3D04.blend'
$stageviewRenders = Join-Path $PWD 'docs/renders/3d05'
$stageviewBlender = $env:STAGEVIEW_BLENDER_EXE

# Chỉ dựng lại khi cần tái lập từ mốc nguồn.
& $stageviewBlender -b $stageviewV4 -t 8 --python-exit-code 1 -P "$stageviewV5\build_review.py"

& $stageviewBlender -b "$stageviewV5\stageview-master-review-v1.blend" -t 5 --python-exit-code 1 -P "$stageviewV5\verify_review.py"
& $stageviewBlender -b "$stageviewV5\stageview-master-review-v1.blend" -t 10 --python-exit-code 1 -P "$stageviewV5\render_review.py" -- --output $stageviewRenders --samples 8
```

`--views 02-overview 08-vip` render một nhóm nhỏ. `verification-3d05.json` chứa dữ liệu kiểm tra từ master mở lại.
