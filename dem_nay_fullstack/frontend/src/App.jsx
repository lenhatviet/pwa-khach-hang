import React,{useEffect,useMemo,useState} from "react";
import {ShoppingBag, Search, Plus, Minus, X, Star, Flame, Utensils, ClipboardList, Users, LogOut, CheckCircle2, Clock, ChefHat, Eye, Download, Trash2, LayoutDashboard, MessageSquare, RefreshCw} from "lucide-react";
import {API,request,socket} from "./api";

const money=n=>new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(n||0);
const statuses={pending:"Chờ xác nhận",confirmed:"Đã xác nhận",preparing:"Đang chế biến",served:"Đã phục vụ",cancelled:"Đã hủy"};
const spaceImages=[
 "/images/hero.png","/images/quan-sit-dem-01.jpg","/images/quan-sit-dem-02.jpg","/images/quan-sit-dem-03.jpg",
 "/images/quan-sit-dem-04.jpg","/images/quan-sit-dem-05.jpg","/images/quan-sit-dem-06.jpg",
 "/images/quan-sit-dem-07.jpg","/images/quan-sit-dem-08.jpg","/images/quan-sit-dem-09.jpg",
 "/images/quan-sit-dem-10.jpg"
];

export default function App(){
 const params=new URLSearchParams(location.search);
 const [adminMode,setAdminMode]=useState(params.has("admin"));
 const [isOnline,setIsOnline]=useState(navigator.onLine);
 const [menu,setMenu]=useState([]),[cart,setCart]=useState([]),[category,setCategory]=useState("Tất cả"),[search,setSearch]=useState("");
 const [drawer,setDrawer]=useState(false),[table,setTable]=useState(params.get("table")||"01");
 const [name,setName]=useState(""),[phone,setPhone]=useState(""),[note,setNote]=useState(""),[consent,setConsent]=useState(false);
 const [toast,setToast]=useState(""),[loading,setLoading]=useState(false),[reviews,setReviews]=useState([]);
 const [reviewName,setReviewName]=useState(""),[rating,setRating]=useState(5),[comment,setComment]=useState("");
 const [token,setToken]=useState(localStorage.getItem("demnay_token")||""),[username,setUsername]=useState("admin"),[password,setPassword]=useState("");
 const [tab,setTab]=useState("orders"),[orders,setOrders]=useState([]),[customers,setCustomers]=useState([]),[summary,setSummary]=useState(null);
 const [newItem,setNewItem]=useState({name:"",description:"",category:"Món ăn",price:"",image:""});
 const [showAdd,setShowAdd]=useState(false);
 const [spaceImageIndex,setSpaceImageIndex]=useState(0);
 const notify=s=>{setToast(s);setTimeout(()=>setToast(""),3000)};
 const loadMenu=()=>request("/api/menu").then(setMenu).catch(e=>notify(e.message));
 const loadReviews=()=>request("/api/reviews").then(setReviews).catch(()=>{});
 useEffect(()=>{loadMenu();loadReviews();},[]);
 useEffect(()=>{
  const updateOnline=()=>setIsOnline(navigator.onLine);
  window.addEventListener("online",updateOnline);
  window.addEventListener("offline",updateOnline);
  return()=>{window.removeEventListener("online",updateOnline);window.removeEventListener("offline",updateOnline);};
 },[]);
 useEffect(()=>{
  const gallery=setInterval(()=>setSpaceImageIndex(index=>(index+1)%spaceImages.length),5000);
  return()=>clearInterval(gallery);
 },[]);
 useEffect(()=>{
  const refresh=()=>{if(token){loadAdmin();}};
  socket.on("order:new",refresh);socket.on("order:updated",refresh);socket.on("review:new",loadReviews);socket.on("menu:changed",loadMenu);
  const polling=setInterval(loadMenu,15000);
  const onVisible=()=>{if(document.visibilityState==="visible")loadMenu();};
  document.addEventListener("visibilitychange",onVisible);
  return()=>{socket.off("order:new",refresh);socket.off("order:updated",refresh);socket.off("review:new",loadReviews);socket.off("menu:changed",loadMenu);clearInterval(polling);document.removeEventListener("visibilitychange",onVisible);};
 },[token]);
 async function loadAdmin(){
  try{const [s,o,c]=await Promise.all([request("/api/admin/summary"),request("/api/admin/orders"),request("/api/admin/customers")]);setSummary(s);setOrders(o);setCustomers(c);}
  catch(e){notify(e.message);}
 }
 useEffect(()=>{if(token)loadAdmin();},[token]);
 const categories=useMemo(()=>["Tất cả",...new Set(menu.map(item=>item.category).filter(Boolean))],[menu]);
 const shown=useMemo(()=>menu.filter(m=>(category==="Tất cả"||m.category===category)&&`${m.name} ${m.description}`.toLowerCase().includes(search.toLowerCase())&&m.available),[menu,category,search]);
 const total=cart.reduce((s,x)=>s+x.price*x.quantity,0),count=cart.reduce((s,x)=>s+x.quantity,0);
 const add=m=>setCart(old=>{const found=old.find(x=>x.id===m.id);return found?old.map(x=>x.id===m.id?{...x,quantity:x.quantity+1}:x):[...old,{...m,quantity:1}];});
 const change=(id,delta)=>setCart(old=>old.map(x=>x.id===id?{...x,quantity:x.quantity+delta}:x).filter(x=>x.quantity>0));
 async function checkout(){
  if(!cart.length)return notify("Bạn chưa chọn món nào.");
  if(!navigator.onLine)return notify("Bạn đang offline. Đơn hàng chưa được gửi; hãy kết nối mạng rồi thử lại.");
  const phoneNumber=phone.trim();
  if(!phoneNumber)return notify("Vui lòng nhập số điện thoại để đặt món.");
  if(!/^0\d{9}$/.test(phoneNumber))return notify("Số điện thoại cần đủ 10 chữ số và bắt đầu bằng 0.");
  setLoading(true);
  try{const order=await request("/api/orders",{method:"POST",body:JSON.stringify({tableNumber:table,customerName:name,customerPhone:phoneNumber,phoneConsent:consent,note,items:cart.map(x=>({id:x.id,quantity:x.quantity}))})});setCart([]);setDrawer(false);setNote("");notify(`Đặt món thành công! Mã đơn #${order.id}`);}
  catch(e){notify(e.message);}finally{setLoading(false);}
 }
 async function sendReview(e){e.preventDefault();try{await request("/api/reviews",{method:"POST",body:JSON.stringify({customerName:reviewName||"Khách",rating,comment})});setComment("");notify("Cảm ơn bạn đã đánh giá!");loadReviews();}catch(e){notify(e.message);}}
 async function login(e){e.preventDefault();try{const data=await request("/api/auth/login",{method:"POST",body:JSON.stringify({username,password})});localStorage.setItem("demnay_token",data.token);setToken(data.token);notify("Đăng nhập thành công");}catch(e){notify(e.message);}}
 function logout(){localStorage.removeItem("demnay_token");setToken("");setSummary(null);}
 async function updateStatus(id,status){try{await request(`/api/admin/orders/${id}/status`,{method:"PATCH",body:JSON.stringify({status})});loadAdmin();}catch(e){notify(e.message);}}
 async function saveItem(e){e.preventDefault();try{await request("/api/admin/menu",{method:"POST",body:JSON.stringify({...newItem,price:Number(newItem.price)})});setShowAdd(false);setNewItem({name:"",description:"",category:"Món ăn",price:"",image:""});loadMenu();notify("Đã thêm món mới");}catch(e){notify(e.message);}}
 async function toggleItem(m){try{await request(`/api/admin/menu/${m.id}`,{method:"PATCH",body:JSON.stringify({available:!m.available})});loadMenu();}catch(e){notify(e.message);}}
 async function deleteItem(id){if(!confirm("Xóa món này khỏi menu?"))return;try{await request(`/api/admin/menu/${id}`,{method:"DELETE"});loadMenu();}catch(e){notify(e.message);}}
 async function exportCustomers(){try{const res=await fetch(`${API}/api/admin/customers.csv`,{headers:{Authorization:`Bearer ${token}`}});if(!res.ok)throw Error("Không thể xuất dữ liệu");const blob=await res.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="customers.csv";a.click();URL.revokeObjectURL(url);}catch(e){notify(e.message);}}
 if(adminMode)return <div className="admin-shell">
  <aside className="sidebar"><div className="brand"><img className="brand-logo" src="/images/hero.png" alt="Logo Quán Sít Đêm"/><div><b>QUÁN SÍT ĐÊM</b><small>QUẢN TRỊ NHÀ HÀNG</small></div></div>
   {token&&<><nav>{[["orders",ClipboardList,"Đơn hàng"],["menu",Utensils,"Thực đơn"],["customers",Users,"Khách hàng"],["reviews",MessageSquare,"Đánh giá"]].map(([id,Icon,label])=><button className={tab===id?"active":""} onClick={()=>setTab(id)} key={id}><Icon size={18}/>{label}</button>)}</nav><button className="logout" onClick={logout}><LogOut size={17}/> Đăng xuất</button></>}
  </aside>
  <main className="admin-main"><header className="admin-top"><div><span className="eyebrow">HỆ THỐNG QUẢN LÝ</span><h1>{token?({orders:"Quản lý đơn hàng",menu:"Quản lý thực đơn",customers:"Khách hàng",reviews:"Đánh giá khách hàng"}[tab]):"Đăng nhập quản trị"}</h1></div>{token&&<button className="icon-btn" onClick={loadAdmin}><RefreshCw size={18}/></button>}</header>
  {!token?<form className="login-card" onSubmit={login}><img className="brand-logo big" src="/images/hero.png" alt="Logo Quán Sít Đêm"/><h2>Đăng nhập quản trị</h2><label>Tên đăng nhập<input value={username} onChange={e=>setUsername(e.target.value)} required/></label><label>Mật khẩu<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary full">Đăng nhập</button><p className="muted">Tài khoản mặc định xem trong README. Hãy đổi mật khẩu trước khi triển khai thực tế.</p></form>
  :<>{summary&&<div className="stats">{[[ClipboardList,"Đơn hôm nay",summary.orders],[Flame,"Doanh thu hôm nay",money(summary.revenue)],[Users,"Khách hàng",summary.customers],[Star,"Điểm đánh giá",`${summary.average}/5`]].map(([I,l,v])=><div className="stat" key={l}><I/><small>{l}</small><b>{v}</b></div>)}</div>}
   {tab==="orders"&&<section className="panel"><div className="panel-head"><h2>Đơn hàng gần đây</h2><span className="muted">{orders.length} đơn</span></div>{orders.length===0?<Empty text="Chưa có đơn hàng nào."/>:<div className="order-list">{orders.map(o=><article className="order-card" key={o.id}><div className="order-heading"><div><b>Đơn #{o.id} · Bàn {o.table_number}</b><small>{new Date(o.created_at+"Z").toLocaleString("vi-VN")}</small></div><strong>{money(o.total)}</strong></div><p>{o.customer_name||"Khách"} {o.customer_phone&&`· ${o.customer_phone}`}</p><ul>{o.items.map(i=><li key={i.id}>{i.name} × {i.quantity}</li>)}</ul>{o.note&&<p className="note">Ghi chú: {o.note}</p>}<div className="status-row"><span className={`status ${o.status}`}>{statuses[o.status]}</span><select value={o.status} onChange={e=>updateStatus(o.id,e.target.value)}>{Object.entries(statuses).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></div></article>)}</div>}</section>}
   {tab==="menu"&&<section className="panel"><div className="panel-head"><h2>Danh sách món</h2><button className="primary" onClick={()=>setShowAdd(!showAdd)}><Plus size={16}/> Thêm món</button></div>{showAdd&&<form className="add-form" onSubmit={saveItem}><input placeholder="Tên món" value={newItem.name} onChange={e=>setNewItem({...newItem,name:e.target.value})} required/><input placeholder="Giá (VNĐ)" type="number" value={newItem.price} onChange={e=>setNewItem({...newItem,price:e.target.value})} required/><select value={newItem.category} onChange={e=>setNewItem({...newItem,category:e.target.value})}><option>Món ăn</option><option>Món nướng</option><option>Lẩu</option><option>Đồ uống</option></select><input placeholder="Mô tả" value={newItem.description} onChange={e=>setNewItem({...newItem,description:e.target.value})}/><input placeholder="URL hình ảnh (không bắt buộc)" value={newItem.image} onChange={e=>setNewItem({...newItem,image:e.target.value})}/><button className="primary">Lưu món</button></form>}<div className="manage-menu">{menu.map(m=><div className="manage-item" key={m.id}><img loading="lazy" src={m.image||"/images/food-placeholder.jpg"} alt={m.name} onError={e=>e.currentTarget.src="/images/food-placeholder.jpg"}/><div><b>{m.name}</b><small>{money(m.price)} · {m.category}</small></div><button className="small-btn" onClick={()=>toggleItem(m)}>{m.available?"Đang bán":"Đã ẩn"}</button><button className="icon-btn danger" onClick={()=>deleteItem(m.id)}><Trash2 size={17}/></button></div>)}</div></section>}
   {tab==="customers"&&<section className="panel"><div className="panel-head"><h2>Danh sách khách hàng</h2><button className="secondary" onClick={exportCustomers}><Download size={16}/> Xuất CSV</button></div><div className="table-wrap"><table><thead><tr><th>Họ tên</th><th>Số điện thoại</th><th>Ngày ghi nhận</th><th>Lượt ghé</th></tr></thead><tbody>{customers.map(c=><tr key={c.id}><td>{c.name||"—"}</td><td>{c.phone}</td><td>{c.created_at}</td><td>{c.visit_count}</td></tr>)}</tbody></table></div></section>}
   {tab==="reviews"&&<section className="panel"><h2>Đánh giá khách hàng</h2>{reviews.map(r=><div className="review-row" key={r.id}><b>{r.customer_name}</b><span className="stars">{"★".repeat(r.rating)}{"☆".repeat(5-r.rating)}</span><p>{r.comment||"Không có nhận xét."}</p><small>{r.created_at}</small></div>)}</section>}
  </>}
  </main>{toast&&<div className="toast">{toast}</div>}</div>;
 return <div className="app"><header className="topbar"><a className="brand" href="#"><img className="brand-logo" src="/images/hero.png" alt="Logo Quán Sít Đêm"/><div><b>QUÁN SÍT ĐÊM</b><small>ĂN NGON · VUI TRỌN ĐÊM</small></div></a><div className="table-pill">BÀN <b>{table}</b></div><button className="cart-button" onClick={()=>setDrawer(true)}><ShoppingBag size={19}/><span>Giỏ hàng</span>{count>0&&<i>{count}</i>}</button></header>
  {!isOnline&&<div className="offline-notice" role="status">Đang offline — thực đơn có thể là bản đã lưu; đơn hàng chỉ được gửi khi có kết nối mạng.</div>}
  <section className="hero"><div className="hero-copy"><span className="eyebrow"><Flame size={14}/> HẸN NHAU BÊN MÂM</span><h1>Sít Đêm,<br/><em>ăn gì cũng vui.</em></h1><p>Món ngon nóng hổi, đồ nướng thơm lừng và những cuộc vui chưa muốn tàn.</p><a href="#menu" className="hero-link">Khám phá thực đơn <span>↗</span></a></div><div className="hero-image" aria-label="Không gian quán Sít Đêm"><img key={spaceImages[spaceImageIndex]} src={spaceImages[spaceImageIndex]} alt={`Không gian quán Sít Đêm ${spaceImageIndex+1}`}/><button className="gallery-arrow gallery-prev" type="button" aria-label="Ảnh trước" onClick={()=>setSpaceImageIndex(index=>(index-1+spaceImages.length)%spaceImages.length)}>‹</button><button className="gallery-arrow gallery-next" type="button" aria-label="Ảnh sau" onClick={()=>setSpaceImageIndex(index=>(index+1)%spaceImages.length)}>›</button><div className="gallery-dots">{spaceImages.map((image,index)=><button key={image} type="button" className={spaceImageIndex===index?"active":""} aria-label={`Xem ảnh ${index+1}`} onClick={()=>setSpaceImageIndex(index)}/>)}</div></div></section>
  <main className="content"><div className="section-head" id="menu"><div><span className="eyebrow">BẾP QUÁN SÍT ĐÊM</span><h2>Thực đơn <em>hấp dẫn</em></h2></div><div className="search"><Search size={17}/><input placeholder="Tìm món bạn thích..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
   <div className="category-tabs">{categories.map(c=><button key={c} className={category===c?"selected":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
   <div className="food-grid">{shown.map(m=><article className="food-card" key={m.id}><div className="food-photo"><img loading="lazy" src={m.image||"/images/food-placeholder.jpg"} alt={m.name} onError={e=>e.currentTarget.src="/images/food-placeholder.jpg"}/><span>{m.category}</span></div><div className="food-info"><h3>{m.name}</h3><p>{m.description}</p><div><strong>{money(m.price)}</strong><button onClick={()=>add(m)} aria-label={`Thêm ${m.name}`}><Plus size={19}/></button></div></div></article>)}</div>
   {shown.length===0&&<Empty text="Không tìm thấy món phù hợp."/>}
   <section className="review-section"><div><span className="eyebrow">LỜI NHẮN TỪ BẠN</span><h2>Cuộc vui của bạn<br/><em>là động lực của tụi mình.</em></h2><p>Để lại vài dòng đánh giá để Quán Sít Đêm phục vụ tốt hơn nhé.</p><div className="review-list">{reviews.slice(0,3).map(r=><div className="review-quote" key={r.id}><span className="stars">{"★".repeat(r.rating)}</span><p>“{r.comment||"Trải nghiệm tuyệt vời!"}”</p><small>{r.customer_name}</small></div>)}</div></div><form className="review-form" onSubmit={sendReview}><h3>Đánh giá trải nghiệm</h3><label>Tên hiển thị<input value={reviewName} onChange={e=>setReviewName(e.target.value)} placeholder="Tên của bạn"/></label><label>Mức độ hài lòng</label><div className="rating-pick">{[1,2,3,4,5].map(n=><button type="button" className={rating>=n?"on":""} onClick={()=>setRating(n)} key={n}><Star fill="currentColor"/></button>)}</div><label>Nhận xét<textarea rows="4" value={comment} onChange={e=>setComment(e.target.value)} placeholder="Món ăn, phục vụ, không gian..."/></label><button className="primary full">Gửi đánh giá</button></form></section>
  </main><footer><div className="brand"><img className="brand-logo" src="/images/hero.png" alt="Logo Quán Sít Đêm"/><b>QUÁN SÍT ĐÊM</b></div><p>Ăn ngon · Vui trọn đêm</p><small>© {new Date().getFullYear()} Quán Sít Đêm</small><a href="?admin=1">Quản trị viên</a></footer>
  {drawer&&<div className="overlay" onClick={()=>setDrawer(false)}><aside className="cart-drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><div><span className="eyebrow">QUÁN SÍT ĐÊM</span><h2>Giỏ hàng của bạn</h2></div><button className="icon-btn" onClick={()=>setDrawer(false)}><X/></button></div>{cart.length===0?<Empty text="Chưa có món nào trong giỏ."/>:<><div className="cart-lines">{cart.map(x=><div className="cart-line" key={x.id}><div><b>{x.name}</b><small>{money(x.price)}</small></div><div className="quantity"><button onClick={()=>change(x.id,-1)}><Minus size={14}/></button><b>{x.quantity}</b><button onClick={()=>change(x.id,1)}><Plus size={14}/></button></div></div>)}</div><div className="checkout"><label>Số bàn<input value={table} onChange={e=>setTable(e.target.value)} /></label><label>Tên người đặt<input value={name} onChange={e=>setName(e.target.value)} placeholder="Không bắt buộc"/></label><label>Số điện thoại <span style={{color:"#d7a85f"}}>*</span><input type="tel" inputMode="numeric" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Ví dụ: 0912345678" required/></label><label>Ghi chú cho bếp<textarea rows="2" value={note} onChange={e=>setNote(e.target.value)} placeholder="Ít cay, không hành..."/></label><div className="total-line"><span>Tổng cộng</span><b>{money(total)}</b></div><button className="primary full" onClick={checkout} disabled={loading}>{loading?"Đang gửi đơn...":"Xác nhận đặt món"}</button></div></>}</aside></div>}
  {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
 </div>;
}
function Empty({text}){return <div className="empty"><Utensils size={24}/><p>{text}</p></div>}
