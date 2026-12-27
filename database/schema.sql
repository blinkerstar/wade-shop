create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id,email,role)
  values (new.id,new.email,'customer')
  on conflict (id) do update set email=excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  icon_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  icon_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  slug text not null,
  created_at timestamptz not null default now(),
  unique(category_id,slug)
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  game_id uuid references public.games(id) on delete set null,
  subcategory_id uuid references public.subcategories(id) on delete set null,
  name text not null,
  slug text not null,
  description text,
  price numeric(12,2) not null check(price >= 0),
  currency text not null default 'USD',
  stock_quantity integer check(stock_quantity is null or stock_quantity >= 0),
  is_available boolean not null default true,
  is_published boolean not null default false,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(category_id,slug)
);

create index if not exists products_published_idx on public.products(is_published,created_at desc);
create index if not exists products_category_idx on public.products(category_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending' check(status in ('pending','processing','completed','cancelled')),
  total_amount numeric(12,2) not null check(total_amount >= 0),
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null check(unit_price >= 0),
  quantity integer not null check(quantity > 0),
  line_total numeric(12,2) not null check(line_total >= 0)
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.games enable row level security;
alter table public.subcategories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;

-- El bucket guarda imágenes de catálogo públicas. Solo admins pueden subir/editar/borrar.
insert into storage.buckets(id,name,public)
values ('product-images','product-images',true)
on conflict (id) do update set public=true;


-- Checkout atómico: el navegador no decide el total. La base de datos
-- vuelve a leer precios y disponibilidad, calcula el total y descuenta stock.
create or replace function public.create_customer_order(p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_order_id uuid := gen_random_uuid();
  v_total numeric(12,2) := 0;
  v_currency text := null;
  v_item record;
  v_product public.products%rowtype;
begin
  if v_user is null then
    raise exception 'Debes iniciar sesión para crear un pedido.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío.';
  end if;

  for v_item in
    select (x->>'id')::uuid as product_id, (x->>'quantity')::integer as quantity
    from jsonb_array_elements(p_items) x
    group by (x->>'id')::uuid, (x->>'quantity')::integer
  loop
    if v_item.quantity is null or v_item.quantity < 1 then
      raise exception 'Cantidad no válida.';
    end if;
    select * into v_product
    from public.products
    where id = v_item.product_id and is_published = true and is_available = true
    for update;
    if not found then raise exception 'Un producto ya no está disponible.'; end if;
    if v_product.stock_quantity is not null and v_product.stock_quantity < v_item.quantity then
      raise exception 'Existencias insuficientes para %.', v_product.name;
    end if;
    if v_currency is null then v_currency := v_product.currency;
    elsif v_currency <> v_product.currency then
      raise exception 'No se pueden mezclar monedas diferentes en un pedido.';
    end if;
    v_total := v_total + (v_product.price * v_item.quantity);
  end loop;

  insert into public.orders(id,user_id,status,total_amount,currency)
  values(v_order_id,v_user,'pending',v_total,coalesce(v_currency,'USD'));

  for v_item in
    select (x->>'id')::uuid as product_id, (x->>'quantity')::integer as quantity
    from jsonb_array_elements(p_items) x
  loop
    select * into v_product from public.products where id=v_item.product_id for update;
    insert into public.order_items(order_id,product_id,product_name,unit_price,quantity,line_total)
    values(v_order_id,v_product.id,v_product.name,v_product.price,v_item.quantity,v_product.price*v_item.quantity);
    if v_product.stock_quantity is not null then
      update public.products set stock_quantity=stock_quantity-v_item.quantity, updated_at=now()
      where id=v_product.id;
    end if;
  end loop;
  return v_order_id;
end;
$$;

revoke all on function public.create_customer_order(jsonb) from public;
grant execute on function public.create_customer_order(jsonb) to authenticated;
