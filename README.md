# MJ Jewellers

Clean, separated full-stack app with **Spring Boot 4 + Admin JWT Auth** (`backend/`) and **React + Vite** (`frontend/`).

## Project Structure

```text
demo/
├── backend/                  # Spring Boot 4 (Java 21) REST API + MySQL + JWT Security
│   ├── Dockerfile            # Production Docker build (Render)
│   ├── .env.example          # Env var template (.env is gitignored)
│   ├── public/
│   │   ├── photos/           # Uploaded jewellery photos (max 35, gitignored)
│   │   └── reports/          # Saved customer Pavti PDFs (gitignored)
│   ├── pom.xml
│   └── src/main/java/com/MJ/demo/
│       ├── config/           # CustomerSchemaInitializer
│       ├── controller/       # Auth, Customer, Dashboard, JewelleryPhoto, MetalRate, PavtiShare, PublicShowroom, ShopSettings
│       ├── dto/              # Request / response DTOs
│       ├── entity/           # AppUser, UserRole, Customer, JewelleryPhoto, MetalRate, ShopSettings
│       ├── exception/        # GlobalExceptionHandler & custom exceptions
│       ├── repositorys/      # AppUser, Customer, JewelleryPhoto, MetalRate, ShopSettings repositories
│       ├── security/         # JwtService, JwtAuthenticationFilter, SecurityConfig
│       └── services/         # Customer, Dashboard, JewelleryPhoto, MetalRate, ShopSettings, WhatsApp services
└── frontend/                 # React 19 + Vite + Three.js UI
    ├── vercel.json           # /api/* proxy rewrite to Render & SPA fallback
    ├── .env.example          # Env var template (.env is gitignored)
    ├── vite.config.js        # Dev proxy (/api -> http://localhost:8080)
    └── src/
        ├── api.js            # Auth + API client (HttpOnly cookie credentials)
        ├── App.jsx           # Routing (/ & /admin), auth gate & responsive navigation
        ├── assets/           # cute-artisan.jpg
        ├── components/       # HomeView, LoginView, DashboardView, CustomersView, RatesView, PhotosView, ProfileView, ReportModal, WhatsAppIcon
        ├── features/
        │   ├── hero3d/       # Lazy-loaded Three.js PBR 3D gold & silver hero scene
        │   └── artisan/      # Live 4.8s animated gold necklace footer showcase
        └── utils/            # format.js, pricing.js
```

## Security

- **Admin-Only JWT Auth:** issued via `HttpOnly; SameSite=Lax` cookie (`mj_auth_token`) and also supported via `Authorization: Bearer <token>`.
- Public customer signup/login is disabled — only `ADMIN` accounts can sign in and access any API (including jewellery photos & reports).

### Admin Account
- Managed manually in MySQL (`users` table with `role = 'ADMIN'` and a BCrypt hash in `password_hash`). No automatic admin seeding runs on startup.

### Jewellery Photos
- Stored on disk in `backend/public/photos/` with relative path saved in MySQL (`jewellery_photos.file_path`).
- Strictly capped at **35 photos maximum** (`app.photos.max-count: 35`).
- Validates real image magic bytes (`JPG`, `JPEG`, `PNG`, `WEBP`, `GIF`).

### Environment Variables (Production)
- **Backend** (see `backend/.env.example`):
  - `PUBLIC_APP_URL` — public domain used for signed customer Pavti PDF share links (e.g. `https://mjjewellers.com`)
  - `JWT_SECRET` — strong random 32+ byte secret
  - `JWT_EXPIRATION_MS` — token expiry (default `28800000` / 8 hours)
  - `JWT_COOKIE_SECURE` — set to `true` when serving over HTTPS
- **Frontend** (see `frontend/.env` / `frontend/.env.example`):
  - `VITE_WEBSITE_URL` — website link shared with customers on WhatsApp and printed on the Pavti PDF footer

## How to Run

### 1. Backend
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
Runs at `http://localhost:8080` (requires MySQL running on `localhost:3306`).

### 2. Frontend
```powershell
cd frontend
npm.cmd run dev
```
Runs at `http://localhost:5173`.
