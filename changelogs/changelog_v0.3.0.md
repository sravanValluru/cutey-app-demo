# Changelog v0.3.0

**Release Date:** 2026-01-25

## Static Login Protection

Added simple password-based authentication to protect the application for private deployment.

### Features

#### Login Page (`/login`)
- Clean, minimal login form matching existing app styling
- Password input with loading state
- Error handling with user-friendly messages
- Auto-redirect to main app on successful authentication

#### Authentication API
- **POST `/api/auth/login`** - Validates password against `LOGIN_PASS` environment variable
- **POST `/api/auth/logout`** - Clears authentication session
- **GET `/api/auth/logout`** - Alternative logout with redirect

#### Route Protection
- Next.js middleware protects all routes except public paths
- HTTP-only cookie-based session (`auth_session`)
- 24-hour session expiry
- Automatic redirect to login for unauthenticated users

### Security

- Timing-safe password comparison to prevent timing attacks
- HTTP-only cookie (not accessible via JavaScript)
- `SameSite=Strict` for CSRF protection
- `Secure` flag enabled in production (HTTPS only)

### Configuration

New environment variable:
```
LOGIN_PASS=your_secure_password_here
```

### Files Created

| File | Description |
|------|-------------|
| `src/middleware.ts` | Route protection middleware |
| `src/app/api/auth/login/route.ts` | Password verification endpoint |
| `src/app/api/auth/logout/route.ts` | Session clearing endpoint |
| `src/app/login/page.tsx` | Login form UI |

### Files Modified

| File | Change |
|------|--------|
| `.env.example` | Added `LOGIN_PASS` variable |
| `package.json` | Version bump to 0.3.0 |

### Public Paths (No Auth Required)

- `/login` - Login page
- `/api/auth/login` - Login API
- `/api/auth/logout` - Logout API
- `/api/health` - Health check endpoint
- Static assets (`/_next/*`, etc.)
