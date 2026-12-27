(async function(){
 const $ = s => document.querySelector(s);
 if (!window.wadeReady) return;
 const db = WADE.client();
 WADE.saveCart(WADE.cart());
 async function categories(){
   const {data,error}=await db.from("categories").select("id,name,slug,icon_url").eq("is_active",true).order("sort_order");
   if(error) throw error; return data||[];
 }
 async function products(){
   const {data,error}=await db.from("products").select("id,name,slug,description,price,currency,stock_quantity,is_available,image_url,category_id,created_at,categories(name)").eq("is_published",true).order("created_at",{ascending:false});
   if(error) throw error; return data||[];
 }
 function card(p){
   const img=p.image_url?`<img src="${WADE.escape(p.image_url)}" alt="${WADE.escape(p.name)}">`:`<span class="placeholder">◇</span>`;
   return `<article class="product-card"><a href="product.html?id=${encodeURIComponent(p.id)}"><div class="product-img">${img}</div><div class="product-info"><div class="muted" style="font-size:10px;margin-bottom:7px">${WADE.escape(p.categories?.name||"Digital")}</div><h3>${WADE.escape(p.name)}</h3><p>${WADE.escape(p.description||"Producto digital.")}</p><div class="price-row"><span class="price">${WADE.money(p.price,p.currency)}</span><span class="tag">${p.is_available && p.stock_quantity!==0?"Disponible":"Agotado"}</span></div></div></a></article>`;
 }
 async function renderHome(){
   const [cs,ps]=await Promise.all([categories(),products()]);
   const c=$("#categories"); if(c)c.innerHTML=cs.map(x=>`<a class="category-chip" href="catalog.html?category=${encodeURIComponent(x.slug)}">${WADE.escape(x.name)}</a>`).join("")||'<span class="muted">Aún no hay categorías publicadas.</span>';
   const p=$("#products"); if(p)p.innerHTML=ps.filter(x=>x.is_available && (x.stock_quantity===null||x.stock_quantity>0)).slice(0,8).map(card).join("")||'<div class="empty">Próximamente habrá productos disponibles.</div>';
   const input=$("#search"); if(input){input.addEventListener("input",()=>{const q=input.value.toLowerCase().trim();$("#suggestions").innerHTML=q?ps.filter(x=>x.name.toLowerCase().includes(q)).slice(0,5).map(x=>`<a class="category-chip" href="product.html?id=${x.id}">${WADE.escape(x.name)}</a>`).join(""):"";});$("#searchBtn").onclick=()=>location.href="catalog.html?q="+encodeURIComponent(input.value);}
 }
 async function renderCatalog(){
   const [cs,ps]=await Promise.all([categories(),products()]);
   const list=$("#categoryList"); if(list)list.innerHTML='<a href="catalog.html">Todos los productos</a>'+cs.map(c=>`<a href="catalog.html?category=${encodeURIComponent(c.slug)}">${WADE.escape(c.name)}</a>`).join("");
   const params=new URLSearchParams(location.search); let cat=params.get("category"), q=params.get("q")||"";
   const search=$("#catalogSearch"), sort=$("#sort"); if(search)search.value=q;
   function paint(){
     let arr=ps.filter(p=>(!cat||p.categories?.name?.toLowerCase().replace(/\s+/g,"-")===cat)&&(!search.value||p.name.toLowerCase().includes(search.value.toLowerCase())||p.description?.toLowerCase().includes(search.value.toLowerCase())));
     if(sort.value==="low")arr.sort((a,b)=>a.price-b.price); if(sort.value==="high")arr.sort((a,b)=>b.price-a.price);
     $("#products").innerHTML=arr.map(card).join("")||'<div class="empty">No encontramos productos con esos filtros.</div>';$("#resultCount").textContent=`${arr.length} productos`;
   }
   if(search)search.addEventListener("input",paint);if(sort)sort.addEventListener("change",paint);paint();
 }
 async function renderProduct(){
   const id=new URLSearchParams(location.search).get("id"); const target=$("#productDetail"); if(!id){target.innerHTML='<div class="empty">Producto no especificado.</div>';return;}
   const {data:p,error}=await db.from("products").select("*,categories(name)").eq("id",id).eq("is_published",true).maybeSingle();
   if(error||!p){target.innerHTML='<div class="empty">Producto no disponible.</div>';return;}
   target.innerHTML=`<div class="detail-image">${p.image_url?`<img src="${WADE.escape(p.image_url)}" alt="${WADE.escape(p.name)}">`:'<span class="placeholder">◇</span>'}</div><div class="stack"><div class="eyebrow">${WADE.escape(p.categories?.name||"WADE SYSTEM")}</div><h1>${WADE.escape(p.name)}</h1><div class="detail-price">${WADE.money(p.price,p.currency)}</div><p class="muted">${WADE.escape(p.description||"Sin descripción adicional.")}</p><div class="notice">${p.is_available && (p.stock_quantity===null||p.stock_quantity>0)?"Disponible":"Actualmente no disponible"}${p.stock_quantity!==null?` · Existencias: ${p.stock_quantity}`:""}</div><button class="btn" id="add">Añadir al carrito</button><p class="muted">Los pedidos se registran sin cobro. No se procesa ningún pago en esta versión.</p></div>`;
   $("#add").onclick=()=>{if(!p.is_available||(p.stock_quantity!==null&&p.stock_quantity<1)){alert("Producto no disponible.");return;}let c=WADE.cart(),found=c.find(x=>x.id===p.id);if(found)found.quantity++;else c.push({id:p.id,quantity:1});WADE.saveCart(c);alert("Añadido al carrito.");};
 }
 async function renderCart(){
   const target=$("#cartContent");let c=WADE.cart();if(!c.length){target.innerHTML='<div class="empty">Tu carrito está vacío. <a href="catalog.html">Explorar catálogo</a></div>';return;}
   const {data:ps}=await db.from("products").select("id,name,price,currency,is_available,stock_quantity,image_url").in("id",c.map(x=>x.id)).eq("is_published",true);
   let valid=c.map(i=>({...i,p:ps?.find(p=>p.id===i.id)})).filter(i=>i.p);
   let total=valid.reduce((s,i)=>s+Number(i.p.price)*i.quantity,0);
   target.innerHTML=`<div class="tablewrap"><table><thead><tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th>Subtotal</th><th></th></tr></thead><tbody>${valid.map(i=>`<tr><td>${WADE.escape(i.p.name)}</td><td>${WADE.money(i.p.price,i.p.currency)}</td><td>${i.quantity}</td><td>${WADE.money(i.p.price*i.quantity,i.p.currency)}</td><td><button class="btn secondary remove" data-id="${i.id}">Quitar</button></td></tr>`).join("")}</tbody></table></div><div style="display:flex;justify-content:flex-end;align-items:center;gap:20px;padding:22px 0"><strong>Total: ${WADE.money(total)}</strong><button class="btn" id="checkout">Crear pedido</button></div><div class="notice">Para proteger tus pedidos, debes iniciar sesión en una cuenta de cliente. Esta acción no cobra dinero.</div>`;
   target.querySelectorAll(".remove").forEach(b=>b.onclick=()=>{WADE.saveCart(WADE.cart().filter(x=>x.id!==b.dataset.id));renderCart();});
   $("#checkout").onclick=async()=>{const {data:{user}}=await db.auth.getUser();if(!user){const email=prompt("Introduce tu correo para recibir un enlace de acceso:");if(!email)return;const {error}=await db.auth.signInWithOtp({email,options:{emailRedirectTo:location.href}});if(error)alert(error.message);else alert("Te enviamos un enlace de acceso. Ábrelo y vuelve al carrito.");return;}
     for(const i of valid){if(!i.p.is_available||(i.p.stock_quantity!==null&&i.p.stock_quantity<i.quantity)){alert("Disponibilidad insuficiente para "+i.p.name);return;}}
     const {data:orderId,error}=await db.rpc("create_customer_order",{p_items:valid.map(i=>({id:i.id,quantity:i.quantity}))});
     if(error){alert(error.message);return;}
     WADE.saveCart([]);alert("Pedido registrado: "+orderId);location.href="orders.html";
   };
 }
 async function renderOrders(){
   const target=$("#orders");const {data:{user}}=await db.auth.getUser();if(!user){target.innerHTML='<div class="empty">Inicia sesión para consultar tus pedidos.<br><button class="btn" id="signin" style="margin-top:14px">Enviar enlace de acceso</button></div>';$("#signin").onclick=async()=>{let email=prompt("Tu correo electrónico");if(email){const {error}=await db.auth.signInWithOtp({email,options:{emailRedirectTo:location.href}});alert(error?error.message:"Revisa tu correo para entrar.");}};return;}
   const {data,error}=await db.from("orders").select("id,status,total_amount,currency,created_at,order_items(product_name,quantity,unit_price)").order("created_at",{ascending:false});if(error){target.innerHTML=`<div class="empty">${WADE.escape(error.message)}</div>`;return;}
   target.innerHTML=data?.length?`<div class="tablewrap"><table><thead><tr><th>Pedido</th><th>Fecha</th><th>Estado</th><th>Total</th><th>Productos</th></tr></thead><tbody>${data.map(o=>`<tr><td>${o.id.slice(0,8)}</td><td>${new Date(o.created_at).toLocaleDateString()}</td><td>${WADE.escape(o.status)}</td><td>${WADE.money(o.total_amount,o.currency)}</td><td>${o.order_items.map(i=>WADE.escape(i.product_name)+" × "+i.quantity).join(", ")}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Todavía no tienes pedidos.</div>';
 }
 try{
   if($("#categories")||$("#products")&&!$("#catalogTitle")) await renderHome();
   if($("#catalogTitle")) await renderCatalog();
   if($("#productDetail")) await renderProduct();
   if($("#cartContent")) await renderCart();
   if($("#orders")) await renderOrders();
 }catch(e){console.error(e);document.querySelectorAll(".empty").forEach(x=>x.textContent="No se pudo cargar la información. Revisa la configuración y las políticas de Supabase.");}
})();
