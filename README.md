# MJ Jewellers

Clean, separated full-stack app with **Spring Boot 4 + Admin JWT Auth** (`backend/`) and **React + Vite** (`frontend/`).

## Project Structure

```text
demo/
├── backend/                  # Spring Boot 4 (Java 21) REST API + MySQL + JWT Security
│   ├── public/
│   │   ├── photos/           # Uploaded jewellery photos (max 35)
│   │   └── reports/          # Saved customer report PDFs (created automatically)
│   ├── pom.xml
│   └── src/main/java/com/MJ/demo/
│       ├── config/           # Admin seed & MySQL nullable-column initializer
│       ├── controller/       # AuthController, CustomerController, DashboardController, JewelleryPhotoController, MetalRateController, ShopSettingsController
│       ├── dto/              # Request / response DTOs
│       ├── entity/           # AppUser, UserRole, Customer, JewelleryPhoto, ShopSettings
│       ├── exception/        # GlobalExceptionHandler & custom exceptions
│       ├── repositorys/      # AppUserRepository, CustomerRepository, JewelleryPhotoRepository, ShopSettingsRepository
│       ├── security/         # JwtService, JwtAuthenticationFilter, SecurityConfig
│       └── services/         # CustomerService, DashboardService, JewelleryPhotoService, MetalRateService, ShopSettingsService
└── frontend/                 # React 19 + Vite UI
    ├── vite.config.js        # Dev proxy (/api -> http://localhost:8080)
    └── src/
        ├── api.js            # Auth + API client (HttpOnly cookie credentials)
        ├── App.jsx           # Auth gate, role check & sidebar navigation
        ├── components/       # LoginView, DashboardView, CustomersView, PhotosView, ProfileView, ReportModal, WhatsAppIcon
        └── utils/format.js   # INR currency, date & string helpers
```

## Security

- **Admin-Only JWT Auth:** issued via `HttpOnly; SameSite=Lax` cookie (`mj_auth_token`) and also supported via `Authorization: Bearer <token>`.
- Public customer signup/login is disabled — only `ADMIN` accounts can sign in and access any API (including jewellery photos & reports).

### Default Local Admin Account
- **Username:** `admin`
- **Password:** stored as a BCrypt hash in MySQL (`users.password_hash`) and configured via `ADMIN_PASSWORD` (accepts plaintext or a pre-hashed BCrypt string).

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
  - `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_FULL_NAME`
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
