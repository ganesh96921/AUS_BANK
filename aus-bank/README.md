# AUS BANK — Digital Banking Application

A full-stack, production-style digital banking platform with three workspaces —
**Customer Banking Portal**, **Employee Banking Dashboard** and **Admin & Compliance
Console** — built with **React + Material UI (Vite)** on the frontend and
**Java Spring Boot + PostgreSQL** on the backend.

> ₹ amounts, IMPS/NEFT/RTGS flows, OTP verification, EMI calculators, fraud
> monitoring, audit logs and KYC/AML workflows are all modelled to look and behave
> like a real retail bank.

---

## 1. Highlights

- **Three role-based workspaces** with a guided demo login (Customer / Employee / Administrator).
- **34 screens** covering the full customer journey plus branch operations and compliance.
- **Two-step authentication**: credentials → 6-digit OTP (demo OTP `123456`).
- **Money transfer wizard** (IMPS / NEFT / RTGS) with review + receipt.
- **Loans** with product catalogue, live EMI calculator and amortisation schedule.
- **Fraud monitoring** with risk scores, **Audit logs**, **KYC/AML** review queues and **System settings**.
- **Premium UI**: custom MUI theme (navy/gold brand), gradient balance cards, charts (Recharts), data tables, dark sidebar, toast notifications, responsive layout.
- **Runs with or without the backend**: the frontend ships an offline mock data layer so the
  whole app is usable immediately; flip one env flag to talk to the real Spring Boot API.

---

## 2. Repository structure

```
aus-bank/
├── frontend/                 # React 18 + Vite + Material UI
│   ├── public/logo.svg
│   ├── src/
│   │   ├── components/       # Sidebar, Navbar, AppLayout, AuthLayout, DataTable, StatCard, SectionCard, StatusChip, ...
│   │   ├── config/navigation.js
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── auth/         # Login, Register, VerifyOTP, ForgotPassword
│   │   │   ├── customer/     # Dashboard, Accounts, Transactions, Transfer, Beneficiaries, Loans, Statements, Kyc, Notifications, Profile
│   │   │   ├── employee/     # Dashboard, Customers, Accounts, Approvals, LoanApplications, KycReview, Reports
│   │   │   └── admin/        # Dashboard, UserManagement, EmployeeManagement, AccountManagement, FraudMonitoring, KycAml, TransactionMonitoring, LoanApprovals, Reports, AuditLogs, SystemSettings
│   │   ├── services/         # api.js (single data contract) + mockDb.js (offline dataset)
│   │   ├── utils/format.js
│   │   ├── theme.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── backend/                  # Spring Boot 3.2 + JPA + PostgreSQL + JWT
│   ├── src/main/java/com/ausbank/
│   │   ├── config/           # SecurityConfig, WebConfig (CORS), DataSeeder
│   │   ├── security/         # JwtService, JwtAuthFilter
│   │   ├── model/            # AppUser, Account, Transaction, Beneficiary, Loan, Notification, KycDocument, FraudAlert, AuditLog, SystemSettings
│   │   ├── repository/       # Spring Data JPA repositories
│   │   ├── dto/              # Request/response DTOs
│   │   ├── service/          # AuthService, BankingService, EmployeeService, AdminService, AuditService
│   │   ├── controller/       # Auth, Account, Transaction, Transfer, Beneficiary, Loan, Notification, Kyc, Employee, Admin
│   │   └── exception/        # GlobalExceptionHandler, ApiException
│   ├── src/main/resources/application.yml
│   ├── pom.xml
│   └── mvnw / mvnw.cmd       # Maven Wrapper (no global Maven required)
│
├── db/init.sql               # Creates the `ausbank` database
└── README.md
```

---

## 3. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 18+ (tested on 22) | for the frontend |
| Java (JDK) | 17 | for the backend |
| PostgreSQL | 14+ (tested on 18) | database server running on `localhost:5432` |
| Maven | not required | use the bundled `mvnw` wrapper |

---

## 4. Quick start

### 4.1 Create the database

```powershell
psql -U postgres -f db/init.sql
```

Tables are created automatically by Hibernate (`ddl-auto=update`) and the demo
dataset is inserted by `DataSeeder` on first startup.

### 4.2 Start the backend (port 8081)

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

The first run downloads Maven + dependencies. Override the DB connection with
environment variables if needed:

```
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/ausbank
SPRING_DATASOURCE_USERNAME=postgres
SPRING_DATASOURCE_PASSWORD=postgres
```

### 4.3 Start the frontend (port 5173)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5174**.

---

## 5. Demo login

The login screen has a **workspace selector** and one-tap demo buttons. Every
demo login completes with the OTP **`123456`**.

| Workspace | Email | Password |
| --- | --- | --- |
| Customer | `rahul.sharma@example.com` | `Customer@123` |
| Employee | `priya.nair@ausbank.in` | `Employee@123` |
| Administrator | `arun.verma@ausbank.in` | `Admin@123` |

You can also log in with the mobile numbers above (e.g. `9874563210`).

---

## 6. Mock mode vs. real backend

The frontend talks to the backend through a single module, `src/services/api.js`.
Switch the data source with `frontend/.env`:

```ini
# true  -> fully offline demo (dataset in mockDb.js, persisted to localStorage)
# false -> talk to the Spring Boot backend
VITE_USE_MOCK=true
VITE_API_BASE_URL=http://localhost:8088/api
```

Every screen calls the same `api.*` methods in both modes, so no page code changes
when you move from mock to live data.

---

## 7. API reference (base path `/api`)

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/login`, `POST /auth/verify-otp`, `POST /auth/register`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/resend-otp` |
| Accounts | `GET /accounts?customerId=` |
| Transactions | `GET /transactions?customerId=&search=&type=&accountId=` |
| Transfers | `POST /transfers` |
| Beneficiaries | `GET /beneficiaries`, `POST /beneficiaries`, `PATCH /beneficiaries/{id}/verify`, `DELETE /beneficiaries/{id}` |
| Loans | `GET /loans?customerId=`, `POST /loans` |
| Notifications | `GET /notifications`, `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all` |
| KYC | `GET /kyc?customerId=`, `POST /kyc` |
| Employee | `GET /employee/overview`, `GET /employee/customers`, `GET /employee/approvals`, `GET /employee/kyc-queue`, `PATCH /employee/kyc/{id}/decision`, `PATCH /employee/loans/{id}/decision` |
| Admin | `GET /admin/overview`, `GET /admin/users`, `GET /admin/employees`, `GET /admin/accounts`, `PATCH /admin/users/{id}/status`, `PATCH /admin/accounts/{id}/status`, `GET /admin/fraud-alerts`, `PATCH /admin/fraud-alerts/{id}/status`, `GET /admin/kyc`, `GET /admin/transactions`, `GET /admin/loans`, `GET /admin/reports`, `GET /admin/audit-logs`, `GET /admin/settings`, `PATCH /admin/settings` |

All endpoints except `/auth/**` require an `Authorization: Bearer <token>` header.
Errors return `{ "message": "..." }`.

---

## 8. Production build

```powershell
# Frontend bundle -> frontend/dist
cd frontend
npm run build

# Backend jar -> backend/target/aus-bank-backend-1.0.0.jar
cd ..\backend
.\mvnw.cmd clean package
java -jar target\aus-bank-backend-1.0.0.jar
```

---

## 9. Notes & assumptions

- This is a **demonstration** system. Passwords are BCrypt-hashed and JWT-secured, but
  the OTP is fixed (`123456`) and no role-based authorization is enforced server-side.
- The demo dataset is seeded only when the `users` table is empty. To re-seed,
  drop the `ausbank` database and restart the backend.
- In mock mode, use **System Settings → Danger zone → Reset demo data** to restore the
  offline dataset.
