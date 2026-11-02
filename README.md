# 🖼️ MediaPortal

Portal multimedia para alojar imágenes, GIFs y vídeos organizados por categorías y subcategorías, optimizado para SEO e indexación. Funciona como un directorio de negocios con imágenes: cada archivo lleva sus propios metadatos SEO (título, descripción, keywords, alt text).

## ✨ Características

- **Directorio por categorías y subcategorías** con iconos y colores
- **Subida masiva** de imágenes con drag & drop
- **SEO por imagen**: título SEO, meta description, keywords, alt text, Open Graph y JSON-LD (schema.org)
- **Buscador** por título, descripción, tags y keywords
- **Sitemap.xml** y **robots.txt** dinámicos
- **Backoffice de usuario**: dashboard, gestión de imágenes, compra de créditos
- **Backoffice de admin**: estadísticas, gestión de categorías, usuarios y moderación
- **Sistema de créditos**: 5 imágenes gratis por categoría + $0.10 por imagen adicional
- **Pagos con PayPal** (con modo demo cuando no hay credenciales configuradas)
- **Reembolso automático** de créditos al eliminar imágenes de pago
- Responsive (móvil y escritorio) con modo claro/oscuro

## 🛠️ Stack tecnológico

- **Next.js 16** con App Router + TypeScript
- **Tailwind CSS 4** + **shadcn/ui** (componentes)
- **Prisma ORM** con **SQLite**
- **Autenticación propia** con scrypt + JWT (sin dependencias externas)
- **PayPal** Checkout SDK (client-side + captura server-side)
- **Zustand** para estado + **Sonner** para notificaciones

## 🚀 Instalación

### Requisitos previos

- [Node.js](https://nodejs.org/) 18+ o [Bun](https://bun.sh/)
- Cuenta de PayPal (opcional, para pagos reales)

### Pasos

1. **Clonar e instalar dependencias**

   ```bash
   git clone https://github.com/TU_USUARIO/mediaportal.git
   cd mediaportal
   bun install   # o: npm install
   ```

2. **Configurar variables de entorno**

   ```bash
   cp .env.example .env
   ```

   Edita `.env` con tus valores. Para activar PayPal, pega tus credenciales del [sandbox de PayPal](https://developer.paypal.com/dashboard/applications/sandbox).

3. **Crear la base de datos y poblarla con datos de ejemplo**

   ```bash
   bun run db:push    # crea las tablas
   bun run db:seed    # crea admin, usuario demo, 6 categorías y 12 imágenes de ejemplo
   ```

4. **Iniciar el servidor de desarrollo**

   ```bash
   bun run dev
   ```

   Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## 🔑 Cuentas de demostración

Tras ejecutar `db:seed`, tendrás estas cuentas disponibles:

| Rol    | Email                       | Contraseña  |
|--------|-----------------------------|-------------|
| Admin  | `admin@mediaportal.com`     | `admin123`  |
| Usuario| `usuario@demo.com`          | `demo123`   |

> ⚠️ **Importante**: cambia estas contraseñas en producción o regenera los hashes.

## 💰 Modelo de negocio

- **Cuenta gratuita**: hasta **5 imágenes por categoría**
- **Créditos**: **$0.10 por imagen** adicional (1 crédito = 1 imagen, sin caducidad)
- **Compra de créditos** vía PayPal (o modo demo para pruebas)
- Al eliminar una imagen de pago, el crédito se **reembolsa automáticamente**

### Activar PayPal real

1. Crea una app en el [PayPal Developer Dashboard](https://developer.paypal.com/dashboard/applications/sandbox)
2. Copia el Client ID y Secret
3. Pégalos en `.env`:

   ```env
   PAYPAL_CLIENT_ID=tu_client_id
   PAYPAL_CLIENT_SECRET=tu_secret
   NEXT_PUBLIC_PAYPAL_CLIENT_ID=tu_client_id
   PAYPAL_API_BASE=https://api-m.sandbox.paypal.com   # sandbox
   # PAYPAL_API_BASE=https://api-m.paypal.com          # producción
   ```

4. Reinicia el servidor. El botón oficial de PayPal aparecerá automáticamente en la vista de créditos.

## 📁 Estructura del proyecto

```
src/
├── app/
│   ├── api/                  # API routes (auth, media, categories, paypal, admin, my)
│   │   ├── auth/             # register, login, logout, me
│   │   ├── media/            # lista + detalle/edición
│   │   ├── upload-media/     # subida masiva
│   │   ├── categories/       # CRUD de categorías
│   │   ├── search/           # buscador público
│   │   ├── paypal/           # create-order, capture-order, config
│   │   ├── payments/         # historial + compra demo
│   │   ├── my/               # stats + media del usuario actual
│   │   └── admin/            # stats, users, media (moderación)
│   ├── sitemap.ts            # sitemap.xml dinámico
│   ├── robots.ts             # robots.txt
│   ├── layout.tsx            # metadata SEO global
│   └── page.tsx              # página principal (App Shell con hash routing)
├── components/
│   ├── portal/               # componentes del portal
│   │   ├── user/             # dashboard, upload, my-media, credits
│   │   ├── admin/             # admin-dashboard, categories, users, media
│   │   ├── *.tsx              # navbar, footer, home, category, media-detail, etc.
│   └── ui/                   # componentes shadcn/ui
├── lib/
│   ├── db.ts                 # cliente Prisma
│   ├── auth.ts               # hashing scrypt + JWT + sesión por cookie
│   ├── paypal.ts             # helpers OAuth2 + create/capture order
│   ├── media-helpers.ts      # saveFile + computeUploadBudget
│   ├── helpers.ts            # slugify, getMediaType, constantes de precio
│   └── api.ts                # cliente API para el frontend
├── stores/
│   └── app-store.ts          # estado global + hash routing
prisma/
├── schema.prisma             # User, Category, Media, Payment
└── seed.ts                   # datos de ejemplo
public/uploads/               # imágenes (seed-* incluidas, uploads de usuario ignorados)
```

## 🔒 Seguridad

- Las contraseñas se hashean con **scrypt** (salt aleatorio por usuario)
- Sesiones mediante **JWT firmado** en cookie httpOnly (7 días)
- `.env` **no se sube** al repositorio (ver `.gitignore`)
- Validación de roles (USER vs ADMIN) en todas las rutas protegidas
- Idempotencia en captura de PayPal (evita doblar créditos ante reintentos)

## 📄 Licencia

MIT — úsalo libremente para tus proyectos.
