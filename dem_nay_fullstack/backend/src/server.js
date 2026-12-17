import express from "express";
import cors from "cors";
import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { Server } from "socket.io";
import db from "./db.js";
import { isProduction, jwtSecret } from "./config.js";

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const certDir = path.resolve(here, "../../certs");
const certPath = process.env.TLS_CERT_PATH || path.join(certDir,"cert.pem");
const keyPath = process.env.TLS_KEY_PATH || path.join(certDir,"key.pem");
const hasCert = fs.existsSync(certPath);
const hasKey = fs.existsSync(keyPath);
if (!isProduction && hasCert !== hasKey) {
  throw new Error("Cần cấu hình cả TLS_CERT_PATH và TLS_KEY_PATH, hoặc bỏ cả hai.");
}
const server = !isProduction && hasCert
  ? https.createServer({ cert:fs.readFileSync(certPath), key:fs.readFileSync(keyPath) }, app)
  : http.createServer(app);
const allowedOrigins=(process.env.CLIENT_ORIGIN || (isProduction ? "" : "http://localhost:5173,https://localhost:5173")).split(",").map(origin=>origin.trim()).filter(Boolean);
const isAllowedOrigin = origin => !origin || allowedOrigins.includes(origin);
const io = new Server(server, { cors: { origin: allowedOrigins, methods: ["GET","POST","PATCH","DELETE"] } });
app.use(cors({ origin: (origin,callback) => callback(null,isAllowedOrigin(origin)) }));
app.use(express.json({ limit: "1mb" }));

const auth = (req,res,next) => {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  try { req.admin = jwt.verify(token, jwtSecret); next(); }
  catch { res.status(401).json({ error: "Vui lòng đăng nhập quản trị." }); }
};
const safe = (fn) => (req,res,next) => { try { fn(req,res,next); } catch (e) { next(e); } };

app.get("/api/health", (req,res) => res.json({ ok:true, service:"Quán Sít Đêm API" }));
app.get("/api/menu", safe((req,res) => {
  const rows = db.prepare("SELECT * FROM menu_items ORDER BY category,name").all();
  res.setHeader("Cache-Control","no-store");
  res.json(rows.map(x => ({...x, available: !!x.available})));
}));
app.post("/api/auth/login", safe((req,res) => {
  const { username, password } = req.body || {};
  const admin = db.prepare("SELECT * FROM admins WHERE username=?").get(username || "");
  if (!admin || !bcrypt.compareSync(password || "", admin.password_hash)) return res.status(401).json({error:"Tên đăng nhập hoặc mật khẩu không đúng."});
  const token = jwt.sign({ id:admin.id, username:admin.username }, jwtSecret, { expiresIn:"12h" });
  res.json({ token, username:admin.username });
}));
app.post("/api/orders", safe((req,res) => {
  const { tableNumber="01", customerName="", customerPhone: requestedPhone="", phoneConsent=false, note="", items=[] } = req.body || {};
  const customerPhone = String(requestedPhone || "").trim();
  if (!Array.isArray(items) || !items.length) return res.status(400).json({error:"Giỏ hàng đang trống."});
  if (!customerPhone) return res.status(400).json({error:"Vui lòng nhập số điện thoại để đặt món."});
  if (!/^0\d{9}$/.test(customerPhone)) return res.status(400).json({error:"Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0."});
  if (items.length > 80) return res.status(400).json({error:"Giỏ hàng có quá nhiều dòng món."});
  if (String(tableNumber).trim().length > 20) return res.status(400).json({error:"Số bàn không hợp lệ."});
  const quantities = new Map();
  for (const item of items) {
    const id = Number(item.id);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(id) || id < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50)
      return res.status(400).json({error:"Thông tin món hoặc số lượng không hợp lệ."});
    quantities.set(id, (quantities.get(id) || 0) + quantity);
  }
  const normalized = [];
  for (const [id, quantity] of quantities) {
    if (quantity > 50) return res.status(400).json({error:"Mỗi món chỉ được đặt tối đa 50 phần."});
    const menu = db.prepare("SELECT id,name,price,available FROM menu_items WHERE id=?").get(id);
    if (!menu || !menu.available) return res.status(400).json({error:`Món ${menu?.name || "đã chọn"} hiện không khả dụng.`});
    normalized.push({...menu, quantity});
  }
  if (String(customerName).length > 80 || String(note).length > 500)
    return res.status(400).json({error:"Tên hoặc ghi chú vượt quá độ dài cho phép."});
  const total = normalized.reduce((sum,x)=>sum+x.price*x.quantity,0);
  const create = db.transaction(() => {
    if (customerPhone) {
      db.prepare(`INSERT INTO customers(name,phone) VALUES(?,?)
        ON CONFLICT(phone) DO UPDATE SET name=excluded.name`).run(customerName,customerPhone);
    }
    const result = db.prepare("INSERT INTO orders(table_number,customer_name,customer_phone,note,total) VALUES(?,?,?,?,?)")
      .run(String(tableNumber).slice(0,20),customerName,customerPhone,note,total);
    const orderId = Number(result.lastInsertRowid);
    const insertItem = db.prepare("INSERT INTO order_items(order_id,menu_item_id,name,price,quantity) VALUES(?,?,?,?,?)");
    normalized.forEach(x=>insertItem.run(orderId,x.id,x.name,x.price,x.quantity));
    return orderId;
  });
  const orderId = create();
  const order = getOrder(orderId);
  io.emit("order:new", order);
  res.status(201).json(order);
}));
function getOrder(id) {
  const order = db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  if (!order) return null;
  return {...order, items:db.prepare("SELECT * FROM order_items WHERE order_id=?").all(id)};
}
app.get("/api/reviews", safe((req,res)=>res.json(db.prepare("SELECT * FROM reviews ORDER BY id DESC LIMIT 50").all())));
app.post("/api/reviews", safe((req,res)=>{
  const { customerName="Khách", rating, comment="" } = req.body || {};
  const score = Number(rating);
  if (!Number.isInteger(score) || score<1 || score>5) return res.status(400).json({error:"Vui lòng chọn số sao từ 1 đến 5."});
  const result = db.prepare("INSERT INTO reviews(customer_name,rating,comment) VALUES(?,?,?)").run(String(customerName).slice(0,80),score,String(comment).slice(0,1000));
  const review = db.prepare("SELECT * FROM reviews WHERE id=?").get(Number(result.lastInsertRowid));
  io.emit("review:new",review);
  res.status(201).json(review);
}));
app.get("/api/admin/summary", auth, safe((req,res)=>{
  const orders = db.prepare("SELECT COUNT(*) AS count, COALESCE(SUM(total),0) AS revenue FROM orders WHERE date(created_at)=date('now','localtime')").get();
  const customers = db.prepare("SELECT COUNT(*) AS count FROM customers").get().count;
  const reviews = db.prepare("SELECT COUNT(*) AS count, COALESCE(AVG(rating),0) AS average FROM reviews").get();
  res.json({orders:orders.count,revenue:orders.revenue,customers,reviews:reviews.count,average:Number(reviews.average.toFixed(1))});
}));
app.get("/api/admin/orders", auth, safe((req,res)=>{
  const rows = db.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 200").all();
  res.json(rows.map(o=>({...o,items:db.prepare("SELECT * FROM order_items WHERE order_id=?").all(o.id)})));
}));
app.patch("/api/admin/orders/:id/status", auth, safe((req,res)=>{
  const allowed = ["pending","confirmed","preparing","served","cancelled"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({error:"Trạng thái không hợp lệ."});
  const result = db.prepare("UPDATE orders SET status=? WHERE id=?").run(req.body.status,req.params.id);
  if (!result.changes) return res.status(404).json({error:"Không tìm thấy đơn hàng."});
  const order=getOrder(Number(req.params.id)); io.emit("order:updated",order); res.json(order);
}));
app.get("/api/admin/customers", auth, safe((req,res)=>res.json(db.prepare(`
  SELECT customers.*,
    (SELECT COUNT(*) FROM orders
      WHERE orders.customer_phone=customers.phone AND orders.status!='cancelled') AS visit_count
  FROM customers
  ORDER BY customers.id DESC
`).all())));
app.get("/api/admin/reviews", auth, safe((req,res)=>res.json(db.prepare("SELECT * FROM reviews ORDER BY id DESC").all())));
app.post("/api/admin/menu", auth, safe((req,res)=>{
  const {name,description="",category="Món ăn",price,image=""}=req.body||{};
  if (!name || !Number.isFinite(Number(price)) || Number(price)<0) return res.status(400).json({error:"Tên món và giá hợp lệ là bắt buộc."});
  const result=db.prepare("INSERT INTO menu_items(name,description,category,price,image) VALUES(?,?,?,?,?)").run(String(name).slice(0,100),String(description).slice(0,300),String(category).slice(0,50),Number(price),String(image));
  const item=db.prepare("SELECT * FROM menu_items WHERE id=?").get(Number(result.lastInsertRowid));
  io.emit("menu:changed",item);
  res.status(201).json(item);
}));
app.patch("/api/admin/menu/:id", auth, safe((req,res)=>{
  const {name,description,category,price,image,available}=req.body||{};
  const existing=db.prepare("SELECT * FROM menu_items WHERE id=?").get(req.params.id);
  if(!existing) return res.status(404).json({error:"Không tìm thấy món."});
  db.prepare("UPDATE menu_items SET name=?,description=?,category=?,price=?,image=?,available=? WHERE id=?")
    .run(name??existing.name,description??existing.description,category??existing.category,price??existing.price,image??existing.image,available===undefined?existing.available:(available?1:0),req.params.id);
  const item=db.prepare("SELECT * FROM menu_items WHERE id=?").get(req.params.id);
  io.emit("menu:changed",item);
  res.json(item);
}));
app.delete("/api/admin/menu/:id", auth, safe((req,res)=>{
  const result=db.prepare("DELETE FROM menu_items WHERE id=?").run(req.params.id);
  if(!result.changes) return res.status(404).json({error:"Không tìm thấy món."});
  io.emit("menu:changed",{id:Number(req.params.id),deleted:true});
  res.json({ok:true});
}));
app.get("/api/admin/customers.csv", auth, safe((req,res)=>{
  const rows=db.prepare(`
    SELECT customers.name,customers.phone,customers.created_at,
      (SELECT COUNT(*) FROM orders
        WHERE orders.customer_phone=customers.phone AND orders.status!='cancelled') AS visit_count
    FROM customers
    ORDER BY customers.id DESC
  `).all();
  const csv=["Tên,Số điện thoại,Ngày ghi nhận,Lượt ghé",...rows.map(x=>[x.name,x.phone,x.created_at,x.visit_count].map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(","))].join("\n");
  res.setHeader("Content-Type","text/csv; charset=utf-8"); res.setHeader("Content-Disposition",'attachment; filename="customers.csv"');
  res.send("\uFEFF"+csv);
}));
if (isProduction) {
  const frontendDist = path.resolve(here, "../../frontend/dist");
  if (!fs.existsSync(path.join(frontendDist, "index.html"))) {
    throw new Error("Thiếu frontend/dist/index.html. Hãy build frontend trước khi chạy production.");
  }
  app.use(express.static(frontendDist, {
    setHeaders(res, filePath) {
      const fileName = path.basename(filePath);
      if (fileName === "index.html" || fileName === "sw.js" || fileName === "manifest.webmanifest") {
        res.setHeader("Cache-Control", "no-cache");
      }
    }
  }));
  app.get("*", (req,res,next) => {
    if (req.path.startsWith("/api/") || req.path.startsWith("/socket.io/")) return next();
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}
app.use((err,req,res,next)=>{ console.error(err); res.status(500).json({error:"Lỗi máy chủ. Vui lòng thử lại."}); });
const port=Number(process.env.PORT)||4000;
server.listen(port,()=>console.log(`Quán Sít Đêm đang chạy tại cổng ${port}${isProduction ? " (TLS do hosting/reverse proxy xử lý)" : ""}`));
