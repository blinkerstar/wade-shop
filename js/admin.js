(async()=>{
 const db=WADE.client(),$=id=>document.getElementById(id);
 const user=await WADE.requireAdmin();if(!user)return;
 $("logout").onclick=async()=>{await db.auth.signOut();location.href="login.html";};
 const slugify=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 async function load(){
   const [cats,prods,orders]=await Promise.all([
     db.from("categories").select("*").order("sort_order"),
     db.from("products").select("*,categories(name)").order("created_at",{ascending:false}),
     db.from("orders").select("id,status,total_amount,currency,created_at").order("created_at",{ascending:false}).limit(20)
   ]);
   if(cats.error||prods.error||orders.error){alert((cats.error||prods.error||orders.error).message);return;}
   $("statProducts").textContent=prods.data.length;$("statCategories").textContent=cats.data.length;$("statOrders").textContent=orders.data.length;
   $("pCategory").innerHTML=cats.data.map(c=>`<option value="${c.id}">${WADE.escape(c.name)}</option>`).join("");
   $("categoriesTable").innerHTML=`<div class="tablewrap"><table><thead><tr><th>Categoría</th><th>Slug</th><th>Estado</th><th></th></tr></thead><tbody>${cats.data.map(c=>`<tr><td>${WADE.escape(c.name)}</td><td>${WADE.escape(c.slug)}</td><td>${c.is_active?"Activa":"Oculta"}</td><td><button class="btn secondary catToggle" data-id="${c.id}" data-active="${c.is_active}">${c.is_active?"Desactivar":"Activar"}</button> <button class="btn secondary catDelete" data-id="${c.id}">Eliminar</button></td></tr>`).join("")}</tbody></table></div>`;
   $("productsTable").innerHTML=`<div class="tablewrap"><table><thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${prods.data.map(p=>`<tr><td>${WADE.escape(p.name)}</td><td>${WADE.escape(p.categories?.name||"—")}</td><td>${WADE.money(p.price,p.currency)}</td><td>${p.is_published?"Publicado":"Oculto"}</td><td><button class="btn secondary edit" data-id="${p.id}">Editar</button> <button class="btn secondary toggle" data-id="${p.id}" data-pub="${p.is_published}">${p.is_published?"Ocultar":"Publicar"}</button> <button class="btn danger delete" data-id="${p.id}">Eliminar</button></td></tr>`).join("")}</tbody></table></div>`;
   $("ordersTable").innerHTML=orders.data.length?`<div class="tablewrap"><table><thead><tr><th>Pedido</th><th>Fecha</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>${orders.data.map(o=>`<tr><td>${o.id.slice(0,8)}</td><td>${new Date(o.created_at).toLocaleString()}</td><td>${WADE.money(o.total_amount,o.currency)}</td><td><select class="select status" data-id="${o.id}">${["pending","processing","completed","cancelled"].map(s=>`<option ${s===o.status?"selected":""}>${s}</option>`).join("")}</select></td><td><button class="btn secondary saveStatus" data-id="${o.id}">Guardar</button></td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Todavía no hay pedidos.</div>';
   document.querySelectorAll(".catToggle").forEach(b=>b.onclick=async()=>{await db.from("categories").update({is_active:b.dataset.active!=="true"}).eq("id",b.dataset.id);load();});
   document.querySelectorAll(".catDelete").forEach(b=>b.onclick=async()=>{if(confirm("¿Eliminar esta categoría? Los productos asociados deben reasignarse primero.")){const {error}=await db.from("categories").delete().eq("id",b.dataset.id);if(error)alert(error.message);load();}});
   document.querySelectorAll(".toggle").forEach(b=>b.onclick=async()=>{const {error}=await db.from("products").update({is_published:b.dataset.pub!=="true"}).eq("id",b.dataset.id);if(error)alert(error.message);load();});
   document.querySelectorAll(".delete").forEach(b=>b.onclick=async()=>{if(confirm("¿Eliminar permanentemente este producto?")){const {error}=await db.from("products").delete().eq("id",b.dataset.id);if(error)alert(error.message);load();}});
   document.querySelectorAll(".edit").forEach(b=>b.onclick=()=>{const p=prods.data.find(x=>x.id===b.dataset.id);$("productId").value=p.id;$("pName").value=p.name;$("pSlug").value=p.slug;$("pCategory").value=p.category_id;$("pPrice").value=p.price;$("pStock").value=p.stock_quantity??"";$("pImageUrl").value=p.image_url||"";$("pDescription").value=p.description||"";$("pAvailable").value=String(p.is_available);$("pPublished").value=String(p.is_published);window.scrollTo({top:$("productForm").offsetTop-90,behavior:"smooth"});});
   document.querySelectorAll(".saveStatus").forEach(b=>b.onclick=async()=>{const status=document.querySelector(`.status[data-id="${b.dataset.id}"]`).value;const {error}=await db.from("orders").update({status}).eq("id",b.dataset.id);if(error)alert(error.message);else alert("Estado actualizado.");});
 }
 $("addCategory").onclick=async()=>{const name=$("catName").value.trim(),slug=$("catSlug").value.trim()||slugify(name);if(!name)return alert("Escribe el nombre.");const {error}=await db.from("categories").insert({name,slug,description:$("catDescription").value});if(error)alert(error.message);else{$("catName").value=$("catSlug").value=$("catDescription").value="";load();}};
 $("catName").oninput=()=>{if(!$("catSlug").dataset.manual)$("catSlug").value=slugify($("catName").value);};$("catSlug").oninput=()=>{$("catSlug").dataset.manual="1";};
 $("resetForm").onclick=()=>{$("productForm").reset();$("productId").value="";};
 $("productForm").onsubmit=async e=>{e.preventDefault();let imageUrl=$("pImageUrl").value.trim();const file=$("pImage").files[0];if(file){const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-"),path=`${Date.now()}-${safe}`;const {error:upErr}=await db.storage.from(WADE_CONFIG.imageBucket).upload(path,file,{upsert:false});if(upErr)return alert(upErr.message);imageUrl=db.storage.from(WADE_CONFIG.imageBucket).getPublicUrl(path).data.publicUrl;}
   const payload={name:$("pName").value.trim(),slug:$("pSlug").value.trim()||slugify($("pName").value),category_id:$("pCategory").value,price:Number($("pPrice").value),currency:"USD",stock_quantity:$("pStock").value===""?null:Number($("pStock").value),image_url:imageUrl||null,description:$("pDescription").value,is_available:$("pAvailable").value==="true",is_published:$("pPublished").value==="true"};
   const id=$("productId").value;const {error}=id?await db.from("products").update(payload).eq("id",id):await db.from("products").insert(payload);if(error)alert(error.message);else{alert("Producto guardado.");$("productForm").reset();$("productId").value="";load();}
 };
 await load();
})();
