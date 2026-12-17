import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { adminPassword, adminUsername } from "./config.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(here, "../data");
const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(dataDir, "dem-nay.sqlite");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Món ăn',
  price INTEGER NOT NULL CHECK(price >= 0),
  image TEXT DEFAULT '',
  available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT DEFAULT '',
  phone TEXT UNIQUE NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_number TEXT NOT NULL DEFAULT '01',
  customer_name TEXT DEFAULT '',
  customer_phone TEXT DEFAULT '',
  note TEXT DEFAULT '',
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INTEGER,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  quantity INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_name TEXT DEFAULT 'Khách',
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const count = db.prepare("SELECT COUNT(*) AS n FROM menu_items").get().n;
if (!count) {
  const insert = db.prepare("INSERT INTO menu_items (name,description,category,price,image) VALUES (?,?,?,?,?)");
  const seed = [
    ["Cá chim nướng muối ớt","Nướng thơm, ăn kèm rau sống.","Món nướng",189000,"/images/ca-chim.jpg"],
    ["Bò lúc lắc","Bò mềm xào cùng hành tây và ớt chuông.","Món ăn",159000,"/images/bo-luc-lac.jpg"],
    ["Lẩu bò tươi Triều Châu","Nước dùng thanh ngọt, nhiều topping.","Lẩu",259000,"/images/lau-bo.jpg"],
    ["Mực nướng sa tế","Mực tươi nướng sa tế cay nhẹ.","Món nướng",169000,"/images/muc-nuong.jpg"],
    ["Đậu hũ chiên giòn","Đậu hũ vàng giòn, chấm mắm hành.","Món ăn",59000,"/images/food-placeholder.jpg"],
    ["Rau muống xào tỏi","Rau xanh xào tỏi thơm.","Món ăn",49000,"/images/rau-xanh.jpg"]
  ];
  const tx = db.transaction(rows => rows.forEach(row => insert.run(...row)));
  tx(seed);
}
if (!db.prepare("SELECT id FROM admins LIMIT 1").get()) {
  db.prepare("INSERT INTO admins (username,password_hash) VALUES (?,?)").run(adminUsername, bcrypt.hashSync(adminPassword, 10));
}
export default db;
