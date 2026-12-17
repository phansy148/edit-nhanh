# Đưa app lên GitHub Pages (làm một lần, ~5 phút)

1. Vào https://github.com/new, đặt tên kho (ví dụ `edit-nhanh`), chọn **Public**, bấm Create repository.
   (Pages miễn phí cần kho Public. Ai biết link đều mở được, nhưng app không chứa dữ liệu cá nhân.)
2. Trong kho vừa tạo bấm **uploading an existing file**, kéo TOÀN BỘ nội dung thư mục này
   (index.html, style.css, app.js, photo.js, .nojekyll và các thư mục core, lib, luts, poses)
   vào trang. File core/ffmpeg-core.wasm nặng ~31 MB, dưới giới hạn 100 MB nên tải được.
   Bấm **Commit changes**.
3. Vào **Settings → Pages**, mục Source chọn **Deploy from a branch**, Branch **main**, thư mục **/ (root)**, Save.
4. Chờ 1–2 phút, trang hiện link dạng `https://<tên-bạn>.github.io/edit-nhanh/`.
5. Mở link bằng **Safari** trên iPhone → bấm Chia sẻ → **Thêm vào MH chính** để có icon như app.
6. Lần đầu bấm 📷 → Chụp, Safari hỏi quyền camera: chọn **Cho phép**.
