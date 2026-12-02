This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Estructura de la aplicación

- `src/app/`: páginas de inicio, registro, inicio de sesión, onboarding y dashboard.
- `src/features/authentication/`: formulario de cuenta, perfil y detección de avance.
- `src/features/organizations/`: creación de la organización y personalización visual.
- `src/features/subscriptions/`: planes y periodicidades.
- `src/components/`: componentes reutilizables de interfaz.
- `src/lib/supabase/`: clientes de Supabase para servidor y navegador.

El alta se reanuda según los registros persistidos: perfil, organización y propietario, ajustes, y suscripción. La organización/propietario y los ajustes/suscripción se guardan en RPCs transaccionales. Los 30 días de prueba empiezan al terminar el onboarding.

## Módulo de asesorados

La primera etapa agrega el listado, búsqueda, filtros, paginación, consulta de datos personales, edición y registro de asesorados bajo `/dashboard/clients`. Para habilitar el módulo, aplica en orden `supabase/migrations/20261116000000_client_registration_limits.sql` y `supabase/migrations/20261116010000_active_client_rls.sql`. La primera migración no recrea tablas: agrega la creación transaccional del asesorado y su expediente de salud inicial, y serializa las altas/cambios a estado activo por organización para respetar `subscription_plan.max_clients`. La segunda conserva las políticas permisivas de aislamiento y añade guardas restrictivas de membresía activa en las seis tablas; elimina solo dos duplicados SELECT idénticos, reemplazados por `nutria_member_select_self` y `nutria_plan_select_active`.

La aplicación considera vigente una suscripción `trialing` cuyo `trial_ends_at` aún no vence o una `active` cuyo `current_period_ends_at` aún no vence; `past_due`, `suspended` y suscripciones terminadas no permiten altas activas. `max_clients = NULL` significa ilimitado. Los cambios a inactivo o archivado siguen permitidos para liberar espacios. Las políticas RLS existentes para las tablas de asesorados todavía deben revisarse y ajustarse a membresías activas antes de habilitar el módulo en producción.

## Directorio de profesionales

El directorio y los perfiles de integrantes están disponibles en `/dashboard/team`. Para habilitarlos, aplica `supabase/migrations/20261116020000_organization_team_directory.sql` después de las migraciones de asesorados. La migración agrega la especialidad a `organization_member` y crea RPCs con validación de membresía activa; los profesionales solo consultan su propio perfil y asignaciones, mientras que los demás integrantes activos pueden consultar el directorio de su organización. No envía invitaciones ni cambia asignaciones.

El perfil del profesional muestra únicamente datos básicos de sus clientes asignados. La consulta de expedientes completos y la administración de asignaciones requieren una etapa posterior de permisos por rol; no ejecutes la migración en Supabase hasta revisar que el esquema remoto coincida y decidas aplicarla.

## Catálogo de alimentos

El catálogo está disponible en `/admin/foods` para Super Admin y `/dashboard/foods` para integrantes activos de una organización. Owner y Admin pueden administrar alimentos, categorías, marcas, porciones e imágenes de su organización; otros miembros activos solo consultan. Las escrituras vuelven a validar permisos en el servidor y las políticas RLS continúan siendo obligatorias.

Las imágenes de organización usan el bucket privado `food-organizations` y se muestran con URLs firmadas; las imágenes globales usan `food-global`. Para eliminar porciones, la acción intenta la eliminación normal y muestra el error si Supabase rechaza una porción referenciada.

No se agregó ni ejecutó SQL para este módulo. La acción de recálculo requiere que exista `public.recalculate_food_recipe(UUID)` en Supabase; el código la invoca con el argumento `p_food_id`. Esa función y el nombre del argumento deben verificarse en el esquema desplegado: los archivos SQL locales no contienen su definición. Sin ella, las recetas conservan los valores nutricionales guardados y la aplicación no calcula un reemplazo en JavaScript.

## Preparar Supabase

Las tablas de negocio (`profile`, `organization`, `organization_member`, `organization_setting`, `organization_subscription` y `subscription_plan`) deben existir con las columnas usadas por la aplicación. Aplica en orden las migraciones `supabase/migrations/20261113210000_signup_workflow.sql` y `supabase/migrations/20261113220000_profile_storage_access.sql` desde el flujo de migraciones de Supabase o SQL Editor antes de usar el onboarding. La primera agrega políticas de lectura, RPCs transaccionales, buckets de Storage y una restricción única para nombres normalizados (ignora mayúsculas y espacios al inicio/final); la segunda permite que cada usuario cree y actualice únicamente su perfil, y asegura el bucket de avatares. Si ya hay nombres duplicados bajo esa normalización, la primera migración se detiene para evitar renombrarlos automáticamente. Aplica las dos migraciones del módulo de asesorados solo después de comprobar que existen las columnas/relaciones indicadas en la definición de Supabase.

Los logos oficiales se almacenan en `organization.logo_url`; el onboarding no escribe `organization_setting.logo_url`. Las fotos y recursos gráficos se guardan en los buckets `nutria-avatars` y `nutria-organization-assets`; la base de datos conserva únicamente las rutas públicas.

## Confirmación de correo

El README solo explica estos pasos; **no configura Supabase automáticamente**. Para que el enlace de confirmación vuelva a la aplicación:

1. En Supabase abre **Authentication → URL Configuration**.
2. En **Site URL**, coloca el origen público de la aplicación, sin una ruta: `https://nutriahealth.online`.
3. En **Redirect URLs** (no solo en Site URL), agrega:
   - `http://localhost:3000/auth/confirm`
   - `http://127.0.0.1:3000/auth/confirm`, si abres la aplicación con `127.0.0.1`
   - `https://nutriahealth.online/auth/confirm`
4. En las variables de entorno de la aplicación en Hostinger, define `NEXT_PUBLIC_SITE_URL` como `https://nutriahealth.online` y vuelve a compilar/reiniciar el despliegue. No uses `0.0.0.0:3000`: es una dirección interna, no el dominio de la aplicación.
5. Guarda los cambios y solicita un **correo de confirmación nuevo**. El enlace anterior que muestra `otp_expired` ya venció o fue utilizado y no se puede recuperar.

El registro pasa `emailRedirectTo` a Supabase y `/auth/confirm` intercambia el código de un solo uso por una sesión. El callback usa `NEXT_PUBLIC_SITE_URL` para regresar al dominio público aunque el servidor esté detrás de un proxy. Si el redirect no está permitido, Supabase puede usar Site URL y devolver al inicio, en vez del callback. En el correo nuevo, el botón debe apuntar a `{{ .ConfirmationURL }}`; ese enlace primero verifica el token en Supabase y luego redirige a la aplicación. No cambies ese valor por la URL de la aplicación.

Para personalizar el correo, abre **Authentication → Email Templates → Confirm signup**, usa el asunto `Confirma tu correo para comenzar con Nutria` y pega el contenido de `supabase/templates/confirm_signup.html`. Conserva `{{ .ConfirmationURL }}` en ambos enlaces. Si el enlace venció, abre la aplicación, solicita que lo reenvíen e intenta solo el más reciente.

La confirmación de correo verifica la cuenta; para **iniciar sesión** después también necesitas la contraseña que elegiste al registrarte. Usa la misma dirección de correo: el avance pendiente se asocia a la cuenta de Supabase Auth de ese correo, no al mensaje ni al navegador.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
