# University Management System

A secure, multi-service University Management System built with Spring Boot microservices, a NestJS server-rendered frontend, and PostgreSQL. It supports role-based access control (Administrator, Faculty, and Student) for managing courses, student enrollments, and grades, alongside hardened authentication, input validation, and security audit logging.

---

## Tech Stack

| Component | Technology |
| :--- | :--- |
| **Backend Services** | Java 25, Spring Boot (`authentication`, `academic-service`) |
| **Frontend** | NestJS (TypeScript), Handlebars (`.hbs`), Express Session |
| **Database** | PostgreSQL 17 (`auth_db`, `acad_db`) |
| **ORM** | Spring Data JPA / Hibernate |
| **Security** | Spring Security, JWT, BCrypt, CSRF Protection, RBAC, Account Lockout, Password History |
| **Audit Logging** | PostgreSQL `EventLog` & `university-frontend/logs/security.log` (`/admin/logs`) |
| **Build Tools** | Maven (`mvnw.cmd`), npm |
| **API** | REST |

---

## Prerequisites

Make sure the following are installed on your machine before running the system:

- **Java JDK 25**
- **Maven** *(or use the included Maven Wrapper `.\mvnw.cmd`)*
- **Node.js (v20+ / v22)** and **npm**
- **Docker Desktop** *(installed and running, used for the PostgreSQL database containers)*

---

## Ports & Project Structure

### Service Ports

```text
NestJS Frontend            : 3000
Authentication Service     : 8080
Academic Service           : 8081
Authentication PostgreSQL  : 5432 (auth_db)
Academic PostgreSQL        : 5433 (acad_db)
```

### Folder Structure

```text
university-management-system/
├── README.md
├── authentication/
│   ├── src/
│   ├── pom.xml
│   └── docker-compose.yml
├── academic-service/
│   ├── src/
│   ├── pom.xml
│   └── docker-compose.yml
└── university-frontend/
    ├── src/
    ├── views/
    ├── logs/
    └── package.json
```

---

## Running the System

Open the **project root** (`university-management-system`), then open **3 PowerShell terminals**.

### Terminal 1 - Authentication Service

```powershell
cd authentication
docker compose up -d
.\mvnw.cmd spring-boot:run
```

Runs on `http://localhost:8080` (with PostgreSQL on port `5432`).

### Terminal 2 - Academic Service

```powershell
cd academic-service
docker compose up -d
.\mvnw.cmd spring-boot:run
```

Runs on `http://localhost:8081` (with PostgreSQL on port `5433`).

### Terminal 3 - NestJS Frontend

```powershell
cd university-frontend
npm install
npm run start:dev
```

Runs on `http://localhost:3000`.

Open **`http://localhost:3000/login`** in your browser to access the application.

---

## Useful Commands

### Check PostgreSQL Containers

```powershell
docker ps
```

You should see both database containers running:

- `postgres-db` (`5432` -> Authentication Database)
- `academic-postgres` (`5433` -> Academic Database)

### View Security Audit Logs

Log in with an **Administrator** account and navigate to:

```text
http://localhost:3000/admin/logs
```

This displays recorded security events from `university-frontend/logs/security.log` (authentication attempts, access control failures, and input validation failures).

### Stop the System

1. Press `Ctrl + C` in all 3 terminals to stop the Spring Boot services and NestJS frontend.
2. Stop the PostgreSQL containers:

```powershell
docker stop academic-postgres postgres-db
```

### Restart PostgreSQL

From the project root:

```powershell
cd authentication
docker compose up -d
cd ..\academic-service
docker compose up -d
```

Then start both Spring Boot services and the NestJS frontend again.