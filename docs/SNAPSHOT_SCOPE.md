# StageView · Public snapshot 3D.08C

Snapshot này là bản đầy đủ của ứng dụng tại mốc 3D.08C. Nhánh phân phối là `stageview-release` của `chunj112/StageView`.

- Bao gồm source frontend/backend, SQL schema và seed giả lập, hướng dẫn, script kiểm thử, tài liệu nguồn tài nguyên, GLB runtime và bộ GLB export, layout/manifest và Blender master đã duyệt. Các tệp runtime, GLB và master giữ nguyên byte so với bản 3D.08C đã kiểm tra.
- Bao gồm ảnh arena và bằng chứng 3D được tuyển chọn, cùng JSON benchmark. Ảnh luồng tài khoản, thanh toán hoặc checkout, ảnh tham chiếu gốc, Blender đời cũ, bản sao làm việc, backup và output trung gian nằm ngoài snapshot public. Một số tài liệu lịch sử nhắc tới các hiện vật này. Để tạo lại GLB 3D.06, mở master đã duyệt bằng lệnh trong [hướng dẫn xuất GLB](GLB_EXPORT_GUIDE.md).
- Dependencies lấy theo lockfile. Build, cache, cấu hình thật, credential, dữ liệu người dùng, file database, dump và bản ghi phiên local nằm ngoài bản phát hành. File `backend/.env.example` là mẫu cấu hình.
- Ghi nhận điều khoản tài nguyên tại [assets/licenses](../assets/licenses/README.md). Snapshot giữ các điều khoản hiện có của dự án và dependencies.

[Hướng dẫn cài và chạy mock](../README.md) · [Báo cáo 3D.08C](3D_08C_REPORT.md)
