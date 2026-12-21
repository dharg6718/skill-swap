# SkillSwap — Peer-to-Peer Skill Exchange Platform

A modern, full-stack MERN platform where users exchange knowledge and skills directly with one another without money. The platform features an intelligent bidirectional skill matching algorithm, real-time requests, session scheduling, peer reviews, user dashboards with interactive analytics, and comprehensive admin management.

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Architecture & Folder Structure](#architecture--folder-structure)
4. [Database Design & Models](#database-design--models)
5. [Skill Matching Algorithm](#skill-matching-algorithm)
6. [API Documentation](#api-documentation)
7. [Installation & Setup](#installation--setup)
8. [Environment Variables](#environment-variables)
9. [Seed Data & Demo Accounts](#seed-data--demo-accounts)
10. [Running the Application](#running-the-application)
11. [How to Explain This Project in an Interview](#how-to-explain-this-project-in-an-interview)
12. [Complete Interview Preparation Guide](#complete-interview-preparation-guide)
13. [Skill Credits](#skill-credits)

---

## 1. Project Overview

SkillSwap solves the problem of learning new technical and creative skills by connecting peers with complementary skill sets:
- **User A** knows *React, JavaScript, MongoDB* and wants to learn *Docker, AWS*.
- **User B** knows *Docker, AWS, Python* and wants to learn *React*.
- **SkillSwap Engine** computes a bidirectional match score, allows users to initiate swap requests, schedule live learning sessions, track progress, and leave verified ratings and reviews.

### Key Features:
- **Authentication & Authorization:** Secure JWT-based auth, role-based access control (`user` vs `admin`), bcrypt password hashing, and active user account checks.
- **Dynamic Skill Matching:** Deterministic, explainable matching algorithm calculating compatibility based on complementary skills, ratings, and profile completeness.
- **Discovery & Exploration:** Search by keyword/name with multi-parameter filtering (by skill, category, location, rating) and server-side MongoDB pagination.
- **Lifecycle Management:** Complete state-driven flows for Swap Requests (`pending` -> `accepted`/`rejected`/`cancelled`), Sessions (`scheduled` -> `completed`/`cancelled`), and Post-Session Verified Reviews.
- **Analytics & Dashboard:** Real-time metrics and charts powered by Recharts (session trends, request statuses, skill distribution).
- **Admin Control Panel:** Manage users (activate/deactivate, delete), manage skill taxonomy (CRUD), oversee requests and sessions, and monitor platform-wide analytics.
- **In-App Notifications:** Automated event notifications for incoming requests, status updates, scheduled sessions, and received reviews.

---

## 2. Tech Stack

### Frontend:
- **React.js (v18)** + **Vite**
- **Tailwind CSS** (Custom responsive design system)
- **React Router (v6)** (Protected and Admin routes)
- **Axios** (Centralized API client with JWT interceptor and error handlers)
- **Recharts** (Interactive data visualization)
- **Lucide React** (Modern iconography)
- **React Toastify** (Notifications and feedback alerts)

### Backend:
- **Node.js** & **Express.js**
- **MongoDB** & **Mongoose** (ODM with indexing and schema validation)
- **JWT (JSON Web Tokens)** & **bcryptjs**
- **express-validator** (Request payload validation)
- **Helmet** (HTTP security headers) & **Morgan** (HTTP request logger)
- **CORS** & **express-rate-limit** (DDoS and brute-force prevention on auth endpoints)

---

## 3. Architecture & Folder Structure

```
skillswap/
├── client/                     # Vite + React Frontend
│   ├── src/
│   │   ├── assets/             # Static assets
│   │   ├── components/
│   │   │   ├── common/         # Navbar, Footer, UserCard, MatchCard, StarRating, etc.
│   │   │   └── modals/         # SwapRequestModal, SessionModal, ReviewModal
│   │   ├── context/            # AuthContext (state, login, register, logout)
│   │   ├── hooks/              # useAuth, usePagination
│   │   ├── layouts/            # MainLayout, AdminLayout, AuthLayout
│   │   ├── pages/              # Landing, Dashboard, Explore, Matches, Requests, Sessions, etc.
│   │   │   └── admin/          # AdminDashboard, AdminUsers, AdminSkills, AdminRequests, AdminSessions
│   │   ├── routes/             # AppRoutes, ProtectedRoute, AdminRoute
│   │   ├── services/           # Axios API modules (auth, user, skill, match, request, session, review, etc.)
│   │   ├── utils/              # constants.js, formatDate.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── server/                     # Node.js + Express Backend
│   ├── config/
│   │   └── db.js               # MongoDB connection with graceful shutdown & retry logic
│   ├── controllers/            # Request handlers (auth, user, skill, match, request, session, review, admin)
│   ├── middleware/             # auth (protect, admin, activeUser), errorHandler, validate
│   ├── models/                 # Mongoose schemas (User, Skill, SwapRequest, Session, Review, Notification)
│   ├── routes/                 # Express API routes
│   ├── seed/
│   │   └── seed.js             # Database seeder with realistic test data
│   ├── services/               # matchService (matching algorithm), notificationService
│   ├── utils/                  # apiResponse.js, AppError.js
│   ├── validators/             # express-validator schema rules
│   ├── .env.example
│   ├── package.json
│   └── server.js               # Server entry point
│
├── package.json                # Root package.json with concurrent start scripts
├── .gitignore
└── README.md
```

---

## 4. Database Design & Models

### 1. User
- `name` (String, required, 2-50 chars)
- `email` (String, required, unique, lowercase)
- `password` (String, hashed with bcryptjs, select: false)
- `avatar`, `bio`, `location`
- `skillsKnown` (Array of ObjectId references to `Skill`)
- `skillsWanted` (Array of ObjectId references to `Skill`)
- `role` (Enum: `user`, `admin`)
- `rating` (Number, 0 to 5) & `totalReviews` (Number)
- `isActive` (Boolean, default: true)

### 2. Skill
- `name` (String, required, unique, trim)
- `category` (Enum: `Programming`, `Frontend`, `Backend`, `Database`, `Cloud`, `DevOps`, `AI/ML`, `Mobile`, `Design`, `Testing`, `Other`)
- `description` (String)

### 3. SwapRequest
- `sender` (ObjectId -> `User`)
- `receiver` (ObjectId -> `User`)
- `offeredSkill` (ObjectId -> `Skill`)
- `requestedSkill` (ObjectId -> `Skill`)
- `message` (String)
- `status` (Enum: `pending`, `accepted`, `rejected`, `cancelled`)

### 4. Session
- `request` (ObjectId -> `SwapRequest`)
- `mentor` (ObjectId -> `User`)
- `learner` (ObjectId -> `User`)
- `skill` (ObjectId -> `Skill`)
- `scheduledAt` (Date)
- `duration` (Number in minutes, 15 to 480)
- `meetingLink` (String)
- `status` (Enum: `scheduled`, `completed`, `cancelled`)
- `notes` (String)

### 5. Review
- `session` (ObjectId -> `Session`)
- `reviewer` (ObjectId -> `User`)
- `reviewee` (ObjectId -> `User`)
- `rating` (Number, 1 to 5)
- `comment` (String)
- *Compound unique index:* `{ session: 1, reviewer: 1 }` prevents double reviewing.

### 6. Notification
- `user` (ObjectId -> `User`)
- `type` (Enum: `swap_request`, `request_accepted`, `request_rejected`, `session`, `review`, `system`)
- `title`, `message`, `relatedId`, `isRead`

---

## 5. Skill Matching Algorithm

The platform features a deterministic, explainable matching algorithm located in `server/services/matchService.js`:

$$\text{outgoingMatches} = \text{candidate.skillsKnown} \cap \text{currentUser.skillsWanted}$$
$$\text{incomingMatches} = \text{candidate.skillsWanted} \cap \text{currentUser.skillsKnown}$$

### Match Score Calculation:
$$\text{Score} = \min\left(100, (\text{outgoingMatches.count} \times 15) + (\text{incomingMatches.count} \times 15) + (\text{candidate.rating} \times 4) + \text{profileBonus}\right)$$

Candidates are sorted in descending order by `matchScore`, returning:
```json
{
  "user": { ... },
  "matchScore": 88,
  "skillsYouCanTeach": [ ... ],
  "skillsYouCanLearn": [ ... ]
}
```

---

## 6. API Documentation

### Base URL: `http://localhost:5000/api`

| Method | Endpoint | Description | Access |
|---|---|---|---|
| **POST** | `/auth/register` | Register user & receive JWT token | Public |
| **POST** | `/auth/login` | Login user & receive JWT token | Public |
| **GET** | `/auth/me` | Fetch authenticated user's profile | Authenticated |
| **GET** | `/users` | Explore users (with search, filters, pagination) | Authenticated |
| **GET** | `/users/:id` | Get public profile of a user | Authenticated |
| **PUT** | `/users/:id` | Update current user's profile & skills | Owner |
| **GET** | `/skills` | Fetch all available skills or search by category | Public |
| **POST** | `/skills` | Create new skill | Admin |
| **PUT** | `/skills/:id` | Update skill | Admin |
| **DELETE** | `/skills/:id` | Delete skill | Admin |
| **GET** | `/matches` | Get ranked skill matches for current user | Authenticated |
| **GET** | `/requests` | Fetch sent and received swap requests | Authenticated |
| **POST** | `/requests` | Create a new swap request | Authenticated |
| **PUT** | `/requests/:id` | Accept, reject, or cancel swap request | Participant |
| **GET** | `/sessions` | Get user's learning sessions | Authenticated |
| **POST** | `/sessions` | Create a session from an accepted request | Participant |
| **PUT** | `/sessions/:id` | Update session or mark as completed | Participant |
| **POST** | `/reviews` | Submit post-session review & update ratings | Participant |
| **GET** | `/reviews/user/:userId` | Get verified reviews for a user | Authenticated |
| **GET** | `/notifications` | Get user notifications & unread count | Authenticated |
| **PUT** | `/notifications/:id/read`| Mark single notification as read | Owner |
| **PUT** | `/notifications/read-all`| Mark all notifications as read | Owner |
| **GET** | `/dashboard/stats` | Get personal dashboard analytics & recent items | Authenticated |
| **GET** | `/admin/stats` | Get platform-wide metrics & charts data | Admin |
| **GET** | `/admin/users` | Manage all registered platform users | Admin |
| **PUT** | `/admin/users/:id/status`| Activate/deactivate user account | Admin |
| **DELETE** | `/admin/users/:id` | Delete user and cascade cleanups | Admin |

---

## 7. Installation & Setup

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- MongoDB Atlas account (or local MongoDB Community Server)

### Step 1: Clone or Open Workspace
```bash
cd "skill swap"
```

### Step 2: Install All Dependencies
```bash
# Install root, backend, and frontend dependencies
npm run install-all
```

---

## 8. Environment Variables

### Backend Configuration (`server/.env`)
```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/skillswap?retryWrites=true&w=majority
JWT_SECRET=skillswap_jwt_secret_key_2024_secure
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

> **Important note on MongoDB Atlas Connection:**
> If you are using MongoDB Atlas, make sure your IP is whitelisted in your MongoDB Atlas Dashboard:
> 1. Go to **Network Access** in the Atlas menu.
> 2. Click **Add IP Address**.
> 3. Select **Allow Access from Anywhere (`0.0.0.0/0`)** or add your current IP address.

### Frontend Configuration (`client/.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

### Vercel Deployment

The frontend and API are deployed together. Leave `VITE_API_URL` unset in Vercel so the client uses the same-origin `/api` path. Add these variables in the Vercel project settings for the Production environment:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_SECRET=<long-random-secret>
JWT_EXPIRES_IN=7d
CLIENT_URL=https://<your-vercel-domain>
```

After changing environment variables, redeploy so Vite rebuilds the client and the API function receives the new values.

---

## 9. Seed Data & Demo Accounts

Populate the database with preconfigured skills, sample users, active swap requests, scheduled sessions, and reviews:

```bash
# Run from the server directory or root:
npm run seed
```

### Preconfigured Test Accounts (Development Only):

| Role | Email | Password | Details |
|---|---|---|---|
| **Admin** | `admin@skillswap.com` | `admin123` | Platform Administrator |
| **User 1** | `user1@skillswap.com` | `password123` | Developer with Frontend & Backend skills |
| **User 2** | `user2@skillswap.com` | `password123` | Cloud & DevOps enthusiast |
| **User 3** | `user3@skillswap.com` | `password123` | UI/UX Designer & Mobile developer |
| **User 4** | `user4@skillswap.com` | `password123` | AI/ML practitioner |
| *(Users 5-8)* | `user5@skillswap.com` to `user8@skillswap.com` | `password123` | Varied global profiles |

---

## 10. Running the Application

### Development Mode (Both Frontend and Backend concurrently):
```bash
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api`

### Or Run Individually:
```bash
# Terminal 1 (Backend)
cd server
npm run dev

# Terminal 2 (Frontend)
cd client
npm run dev
```

### Build the Android App
Install the project dependencies and ensure the Android SDK and Java 21 are available. Then, from the `client` directory, build the web app and sync its assets into the native Android project:

```bash
npm run build
npx cap sync android
```

From `client/android`, build a debug APK on Windows with:

```powershell
.\gradlew.bat assembleDebug
```

The APK is generated at `client/android/app/build/outputs/apk/debug/app-debug.apk`. Build outputs and synced web assets are generated locally and are not committed.

---

## 11. How to Explain This Project in an Interview

Here are clean, senior-level explanations for technical questions interviewers commonly ask about this architecture:

### 1. Why MERN Stack?
> "MERN allows end-to-end JavaScript/TypeScript development across the browser and server. JSON is the native data format across React, Express, and MongoDB, eliminating serialization mismatch and accelerating development while maintaining strong separation of concerns."

### 2. Why MongoDB for SkillSwap?
> "SkillSwap models profiles with dynamic arrays of skills (`skillsKnown`, `skillsWanted`), varied attributes (locations, bios), and relational document references (`ObjectId` references for sessions, reviews, and requests). MongoDB handles semi-structured document data natively while Mongoose provides strict schema validation and population when joins are required."

### 3. How does Authentication & Authorization work?
> "Authentication uses stateless JSON Web Tokens (JWT). When a user logs in, their password is verified using `bcrypt.compare`. Upon success, a signed JWT containing their `userId` and `role` is returned. A custom Express middleware (`protect`) intercepts subsequent requests via the `Authorization: Bearer <token>` header, verifies the token signature, and attaches the active user document to `req.user`. Role-based authorization (`admin` middleware) ensures only users with `role: 'admin'` can execute restricted mutations."

### 4. How is Password Security handled?
> "Passwords are hashed using `bcryptjs` with 10 salt rounds inside a Mongoose `pre('save')` hook whenever the password is created or modified. In the Mongoose schema, `select: false` ensures password hashes are never accidentally leaked in queries or API JSON responses."

### 5. How does the Bidirectional Skill Matching Algorithm work?
> "Instead of simple search, the matching algorithm computes a symmetric intersection between two users' skill sets: skills the candidate knows that the current user wants ($\text{outgoingMatches}$) and skills the current user knows that the candidate wants ($\text{incomingMatches}$). We then apply a deterministic scoring formula weighted by mutual skill overlap, candidate rating, and profile completeness to rank compatibility from 0 to 100%."

### 6. How does Server-Side Pagination work?
> "We avoid loading all records into memory by implementing server-side pagination with Mongoose `skip((page - 1) * limit)` and `limit(Number(limit))`. We execute a parallel `countDocuments()` query to return metadata (`total`, `totalPages`, `page`), enabling fast queries and minimal bandwidth."

### 7. How does the Frontend communicate with the Backend?
> "The client uses a singleton Axios instance configured with `baseURL: import.meta.env.VITE_API_URL`. A request interceptor automatically attaches `Bearer <token>` from `localStorage`. A response interceptor catches 401 Unauthorized responses to automatically log out expired sessions and redirect the user cleanly to `/login`."

### 8. How are Transactions and Relational Integrity enforced?
> "We use compound unique indexes (e.g. `{ session: 1, reviewer: 1 }` on `Review` and `{ sender: 1, receiver: 1, offeredSkill: 1, requestedSkill: 1, status: 1 }` on `SwapRequest`) at the database level to prevent race conditions and duplicate operations. Rating recalculation is executed on the backend by aggregating all submitted reviews rather than trusting user-provided client numbers."

### 9. How is Centralized Error Handling structured?
> "Express routes delegate errors to `next(err)`. A custom `AppError` class standardizes operational errors with HTTP status codes. A global error-handling middleware intercepts errors, distinguishes Mongoose validation and duplicate key errors (code 11000) from unexpected server bugs, and returns consistent `{ success: false, message, errors }` payloads without leaking sensitive stack traces in production."

---

## 12. Complete Interview Preparation Guide

Use this section to explain the project in a clear, conversational way. The goal is to describe the actual product flow and technical decisions, not to claim that every feature is unique or production-scale.

### The 60-Second Project Introduction

> "SkillSwap is a peer-to-peer learning platform built with React, Node.js, Express, and MongoDB. Users add skills they know and skills they want to learn. The matching engine compares those profiles in both directions, ranks compatible people, and lets users start a skill exchange. From there, the app supports swap requests, scheduled learning sessions, notifications, and post-session reviews. I also built features such as skill-gap guidance, skill assessments, and an in-app assistant. The main idea is to manage the complete learning-exchange journey, rather than just showing a directory of people."

### The Two-Minute Project Walkthrough

> "The project is called SkillSwap. It helps people learn from one another by exchanging skills instead of paying for a traditional course or tutor. A user creates an account, builds a profile, and lists skills they know and skills they want to learn.
>
> The React frontend communicates with an Express API. The backend uses Mongoose models to store users, skills, swap requests, sessions, reviews, and notifications in MongoDB. Authentication uses JWTs, and protected API routes use middleware to identify the user and enforce access rules.
>
> The central product logic is the bidirectional matching engine. It checks what a candidate can teach the current user and what the current user can teach the candidate. It then calculates a deterministic score using the skill matches, the candidate's rating, and profile completeness. Users can review the matches, send requests, and manage the request lifecycle. Accepted exchanges can become scheduled sessions; after a session, participants can leave reviews that contribute to reputation.
>
> I also included learning-support features such as skill-gap guidance, skill assessments, and an AI chat assistant. Those features complement the matching workflow: the app helps users decide what to learn, find a learning partner, carry out the exchange, and build trust through feedback."

### How the Application Works, End to End

1. **Account and profile:** A visitor registers or logs in. The backend validates credentials, returns a JWT, and the user builds a profile with known skills, wanted skills, and other profile details.
2. **Discovery and matching:** The frontend requests users or ranked matches from the API. The backend compares the current user's wanted skills with the candidate's known skills, and the candidate's wanted skills with the current user's known skills.
3. **Swap request:** A user sends a request describing the proposed exchange. The recipient can accept or reject it, and the sender can cancel a pending request. Request status represents the workflow state.
4. **Learning session:** Participants arrange a session based on an accepted exchange. The session records information such as participants, skill, schedule, duration, and status.
5. **Review and reputation:** After the session, a participant submits a review. Reviews are associated with sessions, and the platform uses them to build trust and inform ratings.
6. **Support and oversight:** Notifications keep users informed about important events. Dashboards summarize activity, while admin routes support platform management.

In short:

```text
Profile -> Match -> Request -> Session -> Review -> Reputation
```

### How the Main Pieces Fit Together

```text
React pages and components
        |
        v
Frontend services / Axios API client
        |
        v
Express routes -> middleware -> controllers
                              |
                              v
                       services and models
                              |
                              v
                         MongoDB
```

- **React pages and components** present the user journey and collect input.
- **Frontend services** make API calls so page components do not need to construct every request themselves.
- **Express routes** define API endpoints and connect them to middleware and controller handlers.
- **Middleware** handles cross-cutting concerns such as authentication, role checks, and validation.
- **Controllers** implement HTTP request and response handling.
- **Services** contain reusable business logic, such as match scoring.
- **Mongoose models** define persisted data shapes, validation, references, and indexes.

### Key Files to Know

#### Backend

| File or folder | Responsibility |
|---|---|
| `server/server.js` | Starts the API, configures middleware, mounts route modules, and handles unmatched routes and errors. |
| `server/config/db.js` | Connects the backend to MongoDB and manages database connection behavior. |
| `server/routes/` | Maps API paths and HTTP methods to middleware and controller functions. |
| `server/middleware/auth.js` | Verifies JWT authentication and applies authorization checks such as active-user or admin access. |
| `server/controllers/authController.js` | Handles registration, login, token creation, and the authenticated user's profile endpoint. |
| `server/controllers/userController.js` | Handles user-profile operations such as retrieving, updating, and deleting user data. |
| `server/controllers/matchController.js` | Exposes matching behavior through the API. |
| `server/services/matchService.js` | Compares skill profiles and computes ranked match results. |
| `server/controllers/requestController.js` | Handles the swap-request lifecycle: create, list, accept, reject, and cancel. |
| `server/controllers/sessionController.js` | Creates and updates learning sessions and their lifecycle state. |
| `server/controllers/reviewController.js` | Handles session reviews and the associated rating updates. |
| `server/controllers/chatController.js` | Validates chat input, adds relevant signed-in user context, calls the configured AI provider, and returns its answer. |
| `server/services/learningService.js` | Implements learning and skill-gap guidance functionality. |
| `server/services/assessmentService.js` | Implements skill assessment generation and evaluation. |
| `server/models/` | Defines MongoDB schemas for users, skills, requests, sessions, reviews, assessments, and other persisted records. |
| `server/utils/` | Holds shared response and error utilities used by controllers and middleware. |

#### Frontend

| File or folder | Responsibility |
|---|---|
| `client/src/main.jsx` | Boots the React application. |
| `client/src/App.jsx` | Provides the top-level application composition. |
| `client/src/routes/AppRoutes.jsx` | Defines application routes and protected or admin-only route boundaries. |
| `client/src/context/AuthContext.jsx` | Shares authentication state and login, registration, and logout actions across the UI. |
| `client/src/services/api.js` | Configures the Axios client, API base URL, token attachment, and authentication-error handling. |
| `client/src/pages/` | Contains page-level UI for discovery, dashboards, requests, sessions, and learning features. |
| `client/src/pages/SkillGapAnalyzer.jsx` | Collects skill-gap inputs and presents learning guidance. |
| `client/src/pages/SkillProof.jsx` | Presents the skill-assessment experience to the user. |
| `client/src/pages/Chat.jsx` | Presents the in-app assistant conversation UI. |
| `client/src/components/` | Contains reusable interface elements such as cards, navigation, and workflow modals. |

The folder structure can change as the project evolves. When discussing a file in an interview, connect it to its actual responsibility in the current code rather than memorizing the table word for word.

### Explain the Matching Logic Clearly

The match is bidirectional:

- **Skills the candidate can teach:** `candidate.skillsKnown ∩ currentUser.skillsWanted`
- **Skills the current user can teach:** `candidate.skillsWanted ∩ currentUser.skillsKnown`

The documented scoring formula is:

```text
score = min(
  100,
  outgoingMatches * 15
  + incomingMatches * 15
  + candidate.rating * 4
  + profileBonus
)
```

The results are sorted by score and include the skills each person can teach or learn. This is a deterministic, explainable ranking formula—not an AI-generated match. Its advantage over searching for one shared skill is that it evaluates the potential for an exchange in both directions.

### What Makes SkillSwap Different?

Avoid saying that no other product has these ideas. A stronger and more credible answer is that SkillSwap combines them into one workflow:

- It focuses on **reciprocal learning**, not just profile discovery or one-way tutoring.
- It supports the full exchange lifecycle: **matching, requests, sessions, and reviews**.
- It uses reviews and ratings to provide **trust and reputation signals**.
- It combines peer matching with **skill-gap guidance, assessments, and an assistant**.
- It includes dashboards, notifications, and admin management around the core learning flow.

> "The differentiator is the combination: SkillSwap connects people through complementary skills and then gives them a structured way to complete and review the exchange."

### Common Interview Questions and Sample Answers

#### Why did you build this project?

> "I wanted to make peer learning more actionable. People often know useful skills but have no simple way to find someone who wants to exchange knowledge. SkillSwap gives them a profile, a way to discover complementary partners, and a workflow to carry out and review the exchange."

#### Why did you use the MERN stack?

> "React, Express, Node, and MongoDB let me build the client and server in JavaScript, with JSON used naturally across the API boundary. React supports reusable UI and route-based screens, Express provides a straightforward API structure, and MongoDB with Mongoose supports the profile and workflow data model. I still keep responsibilities separated between routes, controllers, services, and models."

#### Why MongoDB?

> "The product has user profiles with arrays of skill references, plus separate records for requests, sessions, and reviews. MongoDB gives me document storage, and Mongoose adds schema validation, references, indexes, and population where related data needs to be returned."

#### How does authentication work?

> "When a user registers or logs in, the backend verifies the credentials and creates a signed JWT. The client sends that token with API requests. Authentication middleware verifies it and attaches the authenticated user to the request; additional checks restrict access to owners, active users, or admins where appropriate. Passwords are hashed rather than stored as plain text."

#### How do you prevent duplicate reviews?

> "A review is tied to a session and reviewer. A compound unique index on those fields enforces the one-review-per-session-per-reviewer rule at the database level, rather than relying only on a frontend check."

#### What was the hardest part?

> "The hardest part was modeling the full exchange lifecycle, not just building CRUD screens. Requests, sessions, and reviews have different participants and valid state transitions. Keeping the permissions and data consistent as an exchange moves from a request to a session and then to a review required careful separation of responsibilities."

#### What did you learn?

> "I learned to design a feature as an end-to-end workflow: data model, API rules, business logic, UI state, and error handling all need to agree. I also learned that trust and clear state transitions are important when an application connects users to one another."

#### What would you improve next?

> "I would strengthen automated tests around authorization and state transitions, add more observability around failed workflows, and evaluate the matching formula with real usage data. I would also review token storage and other security decisions against the deployment threat model before scaling the product."

#### How would you scale the matching feature?

> "I would first measure the current query and matching costs. Then I would reduce the candidate set with indexed filters, avoid loading unnecessary fields, and paginate or limit results. If usage justified it, I would consider precomputed match data or a dedicated search/indexing approach, while keeping the score explainable and validating the results against product outcomes."

### Interview Presentation Tips

- Start with the **user problem and value**, then explain the stack.
- Walk through one concrete exchange: one person wants Python and knows React; another knows Python and wants React.
- Explain matching as two intersections, then state the actual scoring factors.
- Distinguish **authentication** (who the user is) from **authorization** (what they may do).
- Name a real challenge and explain the design choice you made to address it.
- Be precise about what is implemented. Do not describe a feature as real-time, production-scale, or AI-powered unless the current code and deployment support that claim.
- If asked about a limitation, explain the next step you would take and how you would verify it.

---

## 13. Skill Credits

Users receive one starter credit when they register. Existing accounts receive the same one-time grant through the migration below. A credit is reserved when a learner requests a credit booking, returned if the request/session is declined or cancelled, and transferred to the mentor only after both participants confirm completion after the scheduled session ends. Each credit booking is exactly 30 minutes and has no offered-skill requirement.

Run the migration from the repository root for an existing database; it is safe to rerun:

```bash
cd server
npm run migrate:starter-credits
```

New accounts receive their grant automatically. Seeded demo accounts also start with one credit. Credit balance changes use MongoDB transactions, so use MongoDB Atlas or a local MongoDB replica set. The development in-memory fallback starts a single-node replica set for this purpose.
