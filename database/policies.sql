-- Ejecutar después de schema.sql. Políticas para tienda pública y administrador.

drop policy if exists "profile read own or admin" on public.profiles;
create policy "profile read own or admin" on public.profiles
for select to authenticated using (id=auth.uid() or public.is_admin());

drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles
for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read active categories" on public.categories;
create policy "public read active categories" on public.categories
for select to anon, authenticated using (is_active=true or public.is_admin());
drop policy if exists "admin manage categories" on public.categories;
create policy "admin manage categories" on public.categories
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read active games" on public.games;
create policy "public read active games" on public.games
for select to anon, authenticated using (is_active=true or public.is_admin());
drop policy if exists "admin manage games" on public.games;
create policy "admin manage games" on public.games
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read subcategories" on public.subcategories;
create policy "public read subcategories" on public.subcategories
for select to anon, authenticated using (exists(select 1 from public.categories c where c.id=category_id and c.is_active=true) or public.is_admin());
drop policy if exists "admin manage subcategories" on public.subcategories;
create policy "admin manage subcategories" on public.subcategories
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read published products" on public.products;
create policy "public read published products" on public.products
for select to anon, authenticated using (is_published=true or public.is_admin());
drop policy if exists "admin manage products" on public.products;
create policy "admin manage products" on public.products
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "customer read own orders or admin" on public.orders;
create policy "customer read own orders or admin" on public.orders
for select to authenticated using (user_id=auth.uid() or public.is_admin());
drop policy if exists "customer create own pending order" on public.orders;
create policy "customer create own pending order" on public.orders
for insert to authenticated with check (user_id=auth.uid() and status='pending');
drop policy if exists "admin update orders" on public.orders;
create policy "admin update orders" on public.orders
for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "customer read own order items or admin" on public.order_items;
create policy "customer read own order items or admin" on public.order_items
for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and (o.user_id=auth.uid() or public.is_admin())));
drop policy if exists "customer add items to own pending order" on public.order_items;
create policy "customer add items to own pending order" on public.order_items
for insert to authenticated with check (exists(select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid() and o.status='pending'));
drop policy if exists "admin manage order items" on public.order_items;
create policy "admin manage order items" on public.order_items
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read order history own or admin" on public.order_status_history;
create policy "read order history own or admin" on public.order_status_history
for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and (o.user_id=auth.uid() or public.is_admin())));
drop policy if exists "admin insert order history" on public.order_status_history;
create policy "admin insert order history" on public.order_status_history
for insert to authenticated with check (public.is_admin());

drop policy if exists "public read product images" on storage.objects;
create policy "public read product images" on storage.objects
for select to anon, authenticated using (bucket_id='product-images');
drop policy if exists "admin upload product images" on storage.objects;
create policy "admin upload product images" on storage.objects
for insert to authenticated with check (bucket_id='product-images' and public.is_admin());
drop policy if exists "admin update product images" on storage.objects;
create policy "admin update product images" on storage.objects
for update to authenticated using (bucket_id='product-images' and public.is_admin()) with check (bucket_id='product-images' and public.is_admin());
drop policy if exists "admin delete product images" on storage.objects;
create policy "admin delete product images" on storage.objects
for delete to authenticated using (bucket_id='product-images' and public.is_admin());
