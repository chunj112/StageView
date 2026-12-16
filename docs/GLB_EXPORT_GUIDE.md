
# StageView · Xuất và kiểm tra GLB

Chạy từ thư mục gốc StageView trên Windows. Quy trình dùng Blender 5.3.1 và các dependency JavaScript đã cài trong checkout. Bản duyệt và bản khóa được kiểm tra SHA-256 trước khi xuất. Trong snapshot public, hai script mở trực tiếp master đã khóa và chỉ xử lý bản Blender trong bộ nhớ.

```powershell
# Set STAGEVIEW_BLENDER_EXE to the path to your Blender executable.
$stageviewV6 = Join-Path $PWD 'assets/blender/realistic-arena-v6'
$stageviewBlender = $env:STAGEVIEW_BLENDER_EXE
$stageviewWork = Join-Path $stageviewV6 'stageview-master-approved-v1.blend'

& backend/node_modules/.bin/tsx.cmd "$stageviewV6/snapshot-layout.ts" "$stageviewV6/runtime-layout-source.json"
if ($LASTEXITCODE) { throw 'Layout snapshot failed' }

& $stageviewBlender -b $stageviewWork -t 8 --python-exit-code 1 -P "$stageviewV6/export_assets.py"
if ($LASTEXITCODE) { throw 'GLB export failed' }

& $stageviewBlender -b $stageviewWork -t 8 --python-exit-code 1 -P "$stageviewV6/verify_assets.py"
if ($LASTEXITCODE) { throw 'GLB import verification failed' }

node assets/blender/realistic-arena-v6/verify-web.cjs
if ($LASTEXITCODE) { throw 'Standalone WebGL verification failed' }
```

Bộ xuất nằm ở [assets/export/stageview-3d06](../assets/export/stageview-3d06/asset-manifest.json). Để tiếp tục từ checkpoint sau khi đã xuất đủ GLB và manifest, chạy từ bước kiểm tra nhập lại. Harness WebGL dùng Chrome headless, hồ sơ tạm và cổng loopback tự cấp. Biến `STAGEVIEW_CHROME_PATH` cho phép chỉ định tệp Chrome đã cài.

GLB tĩnh đặt đúng hệ tọa độ arena và ghép dưới các group có transform identity. Mái và nội thất phía trên có asset riêng. Preview ráp toàn bộ profile trong harness QA. Lập lịch tải theo profile thuộc bước triển khai website.

Khi tích hợp, giữ bộ tệp trong một thư mục versioned dưới `frontend/public/models/`. Texture đi kèm từng GLB. `frontend/public/textures/` dành cho texture rời khi pipeline cần tái sử dụng. Giữ các đường dẫn tương đối từ manifest đến các tệp đi kèm.

[Hợp đồng manifest](ASSET_MANIFEST.md) · [Báo cáo kiểm thử](3D_06_REPORT.md)
