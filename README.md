# City Nexus – AI-Powered Urban Intelligence and Community Reporting Platform

## 1. Project Description

City Nexus is an urban intelligence and community reporting platform developed using modern full-stack technologies. It focuses on improving urban awareness and helping users understand city conditions through geospatial visualization, traffic and weather monitoring, incident tracking, and community participation.

The project uses React.js for the frontend and Node.js with Express.js for backend API development.

It follows a hybrid database architecture:
- **MongoDB:** Stores and manages Community Reports.
- **PostgreSQL/PostGIS:** Stores urban observations, incidents, geospatial information, analytics, and simulation data.

The application uses MongoDB, Express.js, React.js, and Node.js, alongside PostgreSQL/PostGIS for specialized geospatial functionality.

## 2. Key Features

### Urban Intelligence
- Urban traffic monitoring and visualization.
- Weather information and monitoring.
- Geospatial road and area visualization.
- Urban incident tracking.
- Digital Twin visualization.
- Urban disruption and impact simulation.

### Community Reports
- Submit community reports.
- Validate report information and geographical coordinates.
- View personal submitted reports.
- Edit and delete eligible reports.
- Operator/admin report review.
- Report status management.
- Role-based access control.

### Authentication and Security
- User registration and login.
- JWT-based authentication.
- Protected API routes.
- Role-based authorization.
- Login rate limiting.
- Input validation and error handling.

### Additional Capabilities
- RESTful API architecture.
- MongoDB integration using Mongoose.
- PostgreSQL/PostGIS integration.
- Frontend and backend validation.
- Automated unit and integration testing.

## 3. Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React.js, TypeScript, Vite |
| Backend | Node.js, Express.js, TypeScript |
| NoSQL Database | MongoDB |
| ODM | Mongoose |
| Relational Database | PostgreSQL |
| Geospatial Database | PostGIS |
| Authentication | JWT |
| API Communication | REST APIs |
| Testing | Existing backend unit and integration testing tools |
| Development Tools | VS Code, Code0, Git, GitHub, Postman |

## 4. Application Architecture

City Nexus uses a hybrid database architecture.

```text
                 CITY NEXUS
                     |
          React.js + TypeScript
                     |
              REST API Calls
                     |
          Node.js + Express.js
                     |
             Backend Services
                     |
          -----------------------
          |                     |
      MongoDB              PostgreSQL
          |                     |
  Community Reports      PostGIS / Urban Data
                                |
                    Traffic / Weather / Incidents
                                |
                     Analytics / Simulations
```

### Database Responsibilities

**MongoDB**
- Community report storage.
- Report ownership and management.
- Report moderation and status updates.

**PostgreSQL/PostGIS**
- Urban observations.
- Traffic and weather information.
- Geospatial data.
- Existing incident management.
- Analytics and simulation-related data.

Community Reports are maintained separately from PostgreSQL incidents and generated alerts.

## 5. Project Setup and Installation

### Prerequisites

Install the following:

- Node.js (backend: `>=20.19`; frontend: `^20.19.0 || >=22.12.0`).
- npm.
- PostgreSQL with PostGIS.
- MongoDB.
- Git.

### Step 1: Clone the Repository

```bash
git clone YOUR_PUBLIC_GITHUB_REPOSITORY_URL
cd CITY-NEXUS
```

Replace the placeholder with the actual public GitHub repository URL.

### Step 2: Configure PostgreSQL

Create your development database and apply the schema:

```text
backend/src/database/schema.sql
```

Ensure that the required PostGIS extension is installed.

### Step 3: Configure MongoDB

Start your local MongoDB service.

Create or use a development database for Community Reports.

### Step 4: Configure Environment Variables

Create `backend/.env` using:

```text
backend/.env.example
```

Configure the required database credentials, `MONGODB_URI`, and a strong random `AUTH_SECRET`.

Configure the frontend environment using:

```text
frontend/.env.example
```

Set `VITE_API_URL` to the backend API address.

Never commit `.env` files or expose database credentials and authentication secrets.

### Step 5: Start the Backend

Open a terminal:

```powershell
cd backend
npm ci
npm run dev
```

### Step 6: Start the Frontend

Open another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Vite development URL displayed in the frontend terminal.

Create an account and sign in.

New accounts are citizens. Operator/admin accounts have additional moderation permissions.

## 6. Testing and Validation

### Backend Testing

Run from the backend directory:

```powershell
npm test
npm run test:integration
npm run typecheck
npm run build
npm audit
```

### Frontend Testing

Run from the frontend directory:

```powershell
npm run lint
npm run build
npm audit
```

Integration tests use isolated loopback database connections and dedicated test databases named `city_nexus_test`.

They are designed to avoid modifying development or production data.

## 7. Screenshots and Demonstration

Add application screenshots to a folder named `screenshots/`.

Suggested screenshots:

1. City Nexus homepage.
2. Urban intelligence dashboard.
3. Digital Twin visualization.
4. Traffic and weather monitoring.
5. Community Reports page.
6. Community Report submission form.
7. Operator/admin moderation interface.

### Demonstration Video

Add your public demonstration video link here:

**Demo Video:** TO BE ADDED

**Live Application:** TO BE ADDED

## 8. AI Development Experience – Code0

Code0 VS Code Extension was used during the development of City Nexus to assist with understanding the project, implementation, debugging, refactoring, and testing.

### Development Activities Using Code0

**Activity 1 – Project Architecture Analysis**

- Used Code0 to inspect the existing project structure and understand the frontend, backend, and database architecture.
- Reviewed the existing implementation before making changes.
- Independently verified the existing application structure and preserved the PostgreSQL/PostGIS functionality.

**Activity 2 – MongoDB Integration**

- Used Code0 to assist with MongoDB connection setup, Mongoose model development, backend services, and Community Reports API integration.
- Independently verified database connectivity, report creation, retrieval, editing, deletion, and ownership restrictions through integration tests.

**Activity 3 – Backend API Development**

- Used Code0 to assist with implementing and improving Express.js routes, API validation, authentication, and authorization.
- Independently verified API behavior, response handling, and access restrictions through automated tests.

**Activity 4 – Security Improvements**

- Used Code0 to assist with login rate limiting, input validation, and authentication-related improvements.
- Independently verified the changes through backend tests and security audits.

**Activity 5 – Testing and Debugging**

- Used Code0 to assist with identifying issues, improving test coverage, and resolving dependency vulnerabilities.
- Independently verified the results through backend tests, database integration tests, frontend linting, production builds, and npm security audits.

Code0 was used as a development assistant. Implementation changes were reviewed and tested to verify that the application behaved as expected.

## 9. Known Limitations

- City Nexus is an urban intelligence prototype focused on Coimbatore.
- Availability of live urban data depends on the configured data sources and APIs.
- PostgreSQL/PostGIS and MongoDB must be configured separately.
- Production deployment requires hosted database services and appropriate environment configuration.

## 10. Project Information

**Project:** City Nexus

**Category:** Full-Stack Web Development

**Frontend:** React.js

**Backend:** Node.js and Express.js

**Databases:** MongoDB and PostgreSQL/PostGIS

**AI Development Tool:** Code0 VS Code Extension

**Developer:** M. Archanaa

**GitHub:** TO BE ADDED