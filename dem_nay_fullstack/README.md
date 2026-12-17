# QUÁN SÍT ĐÊM — Restaurant Ordering & Management

Ứng dụng đặt món qua QR và quản trị nhà hàng, thiết kế theo hướng mobile-first. Có thể chạy local hoặc triển khai dạng một Node.js service phục vụ frontend, API và Socket.IO cùng một domain.

## Công nghệ

| Layer | Công nghệ | Vai trò |
|---|---|---|
| Frontend | React 18, Vite | Menu, giỏ hàng, checkout, dashboard |
| UI | CSS responsive, Lucide | Design system, icon, trạng thái tương tác |
| Backend | Node.js, Express | REST API và validation phía server |
| Database | SQLite, better-sqlite3 | Lưu menu, đơn hàng, khách hàng, đánh giá |
| Realtime | Socket.IO | Đồng bộ đơn mới và cập nhật trạng thái |
| Authentication | JWT, bcryptjs | Bảo vệ API quản trị và hash mật khẩu |

## Cấu trúc thư mục

```text
dem_nay_fullstack/
├── backend/
│   ├── src/
│   │   ├── db.js             # Khởi tạo schema, seed dữ liệu mẫu
│   │   └── server.js         # REST API, auth, realtime
│   ├── .env.example
│   └── package.json
├── database/
│   └── schema.sql            # Schema tham khảo
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # Giao diện khách hàng và quản trị
│   │   ├── api.js            # API client + Socket.IO client
│   │   ├── main.jsx
│   │   └── styles.css        # Design system và responsive layout
│   ├── index.html
│   └── package.json
├── package.json
└── README.md
```

## 1. Yêu cầu cài đặt

- Node.js 20 LTS trở lên (khuyến nghị).
- Visual Studio Code.
- Kết nối Internet trong lần đầu cài package.

## 2. Cài đặt đúng thư mục

Giải nén ZIP. Trong VS Code, mở **thư mục `dem_nay_fullstack` có chứa `package.json`, `frontend` và `backend`**. Không chạy lệnh ở thư mục cha hoặc trong riêng `frontend`.

Mở Terminal tại thư mục đó và chạy lần lượt:

```bash
npm install
npm run install:all
```

Tạo file cấu hình backend bằng cách sao chép `backend/.env.example` thành `backend/.env`. Ví dụ PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
```

Mở `backend/.env`, thay `JWT_SECRET` bằng một chuỗi bí mật dài, khó đoán và thay `ADMIN_PASSWORD` bằng mật khẩu riêng.

## 3. Khởi chạy

Tại thư mục gốc `dem_nay_fullstack`:

```bash
npm run dev
```

Địa chỉ local mặc định:

- Website khách: http://localhost:5173
- Quản trị: http://localhost:5173/?admin=1
- Menu bàn 01: http://localhost:5173/?table=01
- Menu bàn 02: http://localhost:5173/?table=02
- Kiểm tra API: http://localhost:4000/api/health

Nếu `certs` có đủ chứng chỉ, dùng `https://` thay cho `http://`. Để thử trên điện thoại trong mạng LAN, thêm origin HTTPS của máy tính vào `CLIENT_ORIGIN` trong `.env`; chứng chỉ phải được thiết bị tin cậy.

Tài khoản mặc định chỉ để chạy thử: `admin` / `ChangeMe123!`. Hãy đổi trong `.env` trước khi sử dụng. Nếu database đã được tạo từ lần chạy trước, thay đổi mật khẩu trong `.env` không tự cập nhật tài khoản hiện hữu; cần xóa `backend/data/dem-nay.sqlite` để khởi tạo lại database (việc này sẽ xóa dữ liệu local hiện có).

## 4. Chức năng hiện có

### Khách hàng

- Menu có ảnh, mô tả, giá, danh mục tự lấy từ dữ liệu thực tế.
- Tìm kiếm món, lọc danh mục, ẩn món ngừng bán.
- Giỏ hàng, tăng/giảm số lượng, ghi chú cho bếp.
- Đặt món theo mã bàn từ QR URL (`?table=01`).
- Tên người đặt không bắt buộc; số điện thoại bắt buộc và được lưu để nhận diện khách hàng qua các lần đặt món.
- Đánh giá nhà hàng từ 1–5 sao.

### Nhân viên/quản trị

- Đăng nhập bằng JWT; mật khẩu lưu dạng hash bcrypt.
- Xem đơn hàng, món trong đơn, bàn, ghi chú, tổng tiền.
- Cập nhật trạng thái đơn hàng.
- Nhận sự kiện đơn mới và trạng thái thay đổi qua Socket.IO.
- Thêm món, bật/tắt khả dụng, xóa món trong SQLite; đơn cũ vẫn giữ thông tin món đã đặt.
- Lưu khách hàng theo số điện thoại khi đặt món; xem thông tin và số lượt ghé (tính theo số đơn không bị hủy), đánh giá và xuất CSV.
- Thống kê đơn, doanh thu trong ngày, khách hàng và điểm đánh giá.

## 5. API chính

| Method | Endpoint | Quyền |
|---|---|---|
| GET | `/api/health` | Công khai |
| GET | `/api/menu` | Công khai |
| POST | `/api/orders` | Công khai |
| GET/POST | `/api/reviews` | Công khai |
| POST | `/api/auth/login` | Công khai |
| GET | `/api/admin/summary` | Quản trị |
| GET | `/api/admin/orders` | Quản trị |
| PATCH | `/api/admin/orders/:id/status` | Quản trị |
| POST/PATCH/DELETE | `/api/admin/menu` | Quản trị |
| GET | `/api/admin/customers` | Quản trị |
| GET | `/api/admin/reviews` | Quản trị |
| GET | `/api/admin/customers.csv` | Quản trị |

## 6. Build và triển khai production

Ứng dụng được cấu hình để chạy frontend, API và Socket.IO cùng một origin. Điều này giúp QR không phụ thuộc `localhost` và cho phép service worker lưu menu công khai để xem lại offline.

1. Trên nền tảng hosting, cài Node.js 20+ và chạy `npm install` cùng `npm run install:all`.
2. Build frontend bằng `npm run build`.
3. Khai báo biến môi trường cho service:
   - `NODE_ENV=production`
   - `PORT` (nếu hosting cấp)
   - `JWT_SECRET`: chuỗi ngẫu nhiên dài ít nhất 32 ký tự
   - `ADMIN_USERNAME` và `ADMIN_PASSWORD`: tài khoản riêng; mật khẩu ít nhất 12 ký tự
   - `DATABASE_PATH`: đường dẫn file SQLite trên persistent disk/volume của hosting
   - `CLIENT_ORIGIN`: chỉ cần khai báo nếu frontend chạy ở origin khác; nhập danh sách origin cách nhau bằng dấu phẩy
   - `VITE_API_URL`: chỉ đặt lúc build nếu API nằm ở origin khác; khi đó `CLIENT_ORIGIN` phải cho phép origin frontend
4. Chạy `npm start`. Hosting/reverse proxy phải cấp HTTPS cho domain công khai và chuyển tiếp HTTP, API cùng kết nối WebSocket/Socket.IO đến service này.
5. Sau khi deploy, tạo QR từ URL HTTPS thật, ví dụ `https://ten-mien-cua-quan/?table=01`. Quét bằng điện thoại dùng mạng di động (tắt Wi-Fi) để xác nhận Internet, TLS và mã bàn hoạt động.

Production sẽ từ chối khởi động nếu thiếu secret hoặc tài khoản admin đủ mạnh, và không đọc certificate local. Nếu database đã có admin, thay đổi `ADMIN_USERNAME`/`ADMIN_PASSWORD` không tự cập nhật tài khoản đã lưu. Database phải nằm trên persistent storage và được sao lưu; không dùng SQLite local trên nhiều máy chủ ghi đồng thời.

Service worker chỉ lưu app shell, tài nguyên đã truy cập và phản hồi GET `/api/menu`. Offline cho phép mở menu đã cache; đặt đơn, đăng nhập, đánh giá và quản trị vẫn cần Internet. Nếu menu chưa được tải khi online trước đó, không thể hiển thị thực đơn offline.

## 7. Ghi chú vận hành và bảo mật

Đây là cấu hình để đóng gói và triển khai; **chưa có domain, hosting, HTTPS công khai hoặc API Internet cho đến khi bạn thực hiện các bước deploy và kiểm thử ở trên**. Trước khi vận hành thật cần bổ sung/kiểm thử ít nhất:

- HTTPS, secret riêng, CORS theo domain thật, rate limit đăng nhập và chống spam API.
- Quy trình phân quyền chủ quán/thu ngân/bếp, nhật ký thao tác và quản lý phiên đăng nhập.
- Chính sách quyền riêng tư, thời hạn lưu và quy trình xóa dữ liệu khách hàng.
- Sao lưu database tự động, giám sát lỗi, phục hồi dữ liệu và kiểm thử tải.
- Quy trình xử lý hủy đơn, hoàn tiền, thanh toán và đối soát doanh thu.
- Hosting có persistent storage; SQLite local không phù hợp nếu nhiều máy chủ cùng ghi dữ liệu.

Database SQLite được chọn để dễ chạy thử, không cần cài riêng PostgreSQL/MySQL. Có thể chuyển sang PostgreSQL khi triển khai đa chi nhánh hoặc tải truy cập lớn.

Không đưa `backend/.env`, `backend/data/*.sqlite*` hoặc private key TLS vào ZIP/public hosting. Nếu các file này từng được chia sẻ, hãy thay `JWT_SECRET`, đổi mật khẩu quản trị và cấp lại chứng chỉ TLS; `.gitignore` chỉ ngăn Git theo dõi file mới, không xóa chúng khỏi ZIP đã tạo hoặc khỏi lịch sử Git.
