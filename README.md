# WADE SYSTEM

Marketplace digital con tienda pública y panel administrativo independiente.
Frontend estático para GitHub Pages + Supabase (PostgreSQL, Auth y Storage).

## Estado de esta entrega

Incluye:
- Tienda pública con catálogo dinámico, búsqueda, filtros por categoría, ficha de producto y carrito.
- Panel privado con inicio de sesión Supabase y gestión de categorías y productos.
- Esquema SQL, políticas RLS y bucket de imágenes.
- Pedidos sin procesamiento de pagos.
- Configuración centralizada para Supabase.

## 1. Configurar Supabase

1. Abre tu proyecto existente en Supabase.
2. En Project Settings → API, copia:
   - Project URL
   - Publishable key (o anon/public key heredada)
3. Abre `js/config.js` y reemplaza los valores `PON_AQUI...`.
4. Nunca coloques `service_role`, claves secretas ni contraseñas en archivos del frontend.

5. En Supabase → SQL Editor, ejecuta el contenido de `database/schema.sql`.
6. Ejecuta después `database/policies.sql`.
7. En Storage, confirma que existe el bucket público `product-images`. El SQL intenta crearlo también.

## 2. Crear el primer administrador

1. En Supabase → Authentication → Users, crea/invita el usuario administrador.
2. Copia su UUID.
3. En SQL Editor ejecuta, sustituyendo el UUID:

```sql
update public.profiles
set role = 'admin'
where id = 'UUID-DEL-USUARIO';
```

La fila de `profiles` se crea automáticamente al registrar al usuario.
No permitas que el usuario se asigne el rol admin desde la web.

## 3. Publicar en GitHub Pages

El repositorio debe conservar esta estructura. En Settings → Pages selecciona:
- Deploy from a branch
- Branch: `main`
- Folder: `/ (root)`

La tienda queda en `/public/` y el administrador en `/admin/`.
Si quieres que la raíz del dominio abra la tienda, puedes configurar GitHub Pages para publicar desde la raíz y añadir un `index.html` de redirección, o mover el contenido de `public/` a la raíz manteniendo las rutas. Para esta entrega se mantiene la estructura solicitada.

## 4. Funcionalidades y límites

- Los precios se introducen manualmente en el administrador.
- Publicar/ocultar cambia `is_published`; ocultar no borra los datos.
- Eliminar producto realiza borrado en la base de datos. Los pedidos conservan una copia del nombre y precio en `order_items`.
- El carrito se conserva en el navegador para comodidad, pero el catálogo, las categorías y los pedidos se almacenan en Supabase.
- Los pedidos de esta versión son solicitudes sin pago. La creación exige iniciar sesión.
- El total se recalcula en una función SQL segura a partir de los precios vigentes; el navegador no puede imponer el importe del pedido.
- La función SQL descuenta existencias en la misma transacción cuando el producto tiene inventario limitado.
- No hay pasarela de pago configurada.
- La tienda no presume que los artículos se pueden revender: el administrador debe comprobar los permisos y condiciones de cada plataforma antes de publicar.

## 5. Rutas

- Tienda: `public/index.html`
- Catálogo: `public/catalog.html`
- Ficha: `public/product.html?id=UUID`
- Carrito: `public/cart.html`
- Pedidos: `public/orders.html`
- Admin: `admin/login.html`
- Dashboard: `admin/dashboard.html`

## 6. Seguridad

Las políticas RLS son la barrera real de seguridad. Ocultar botones en la interfaz no es seguridad.
El rol se consulta desde `profiles`; únicamente un administrador existente puede gestionar catálogo.
No incluyas credenciales de servicio en el navegador.
Antes de aceptar pedidos reales, configura aviso de privacidad, términos, políticas de reembolso y verificación de datos de entrega.
