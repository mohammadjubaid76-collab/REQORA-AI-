# 🚀 Reqora AI — Turn Ambiguity Into Clarity

<p align="center">
  <strong>Transform vague client requirements into structured, evidence-backed project specifications using AI.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/AI-Gemini-blueviolet?style=for-the-badge" />
  <img src="https://img.shields.io/badge/React-TypeScript-blue?style=for-the-badge&logo=react" />
  <img src="https://img.shields.io/badge/Backend-Express-green?style=for-the-badge&logo=express" />
  <img src="https://img.shields.io/badge/Validation-Zod-orange?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Status-Active-success?style=for-the-badge" />
</p>

---

## 💡 Overview

**Reqora AI** is an intelligent, full-stack requirement analysis platform designed to eliminate ambiguity in software project planning.

Clients often describe their ideas using incomplete, vague, or unstructured statements. This creates communication gaps, unclear expectations, scope creep, and development delays.

Reqora AI solves this problem by transforming natural-language client requests into structured, actionable, and evidence-backed project specifications.

Powered by Google's Gemini AI, Reqora analyzes user requirements and generates:

- 📋 Structured Project Briefs
- ✅ Detailed Deliverables Checklists
- ❓ Prioritized Clarification Questions
- 🎯 Requirement Priorities
- 🔍 Evidence-Backed Analysis
- 🧠 Context-Aware Requirement Interpretation

**Our Mission:** Turn ambiguity into clarity and make software project planning smarter, faster, and more reliable.

---

## ✨ Key Features

### 1. AI-Powered Requirement Analysis
Uses Google Gemini AI to understand natural-language client requests and identify the actual project requirements.

### 2. Structured Project Brief
Converts unorganized client descriptions into clear and professional project documentation.

### 3. Smart Deliverables Checklist
Generates actionable development tasks and deliverables based on the extracted requirements.

### 4. Intelligent Clarification Questions
Identifies missing information, assumptions, and unclear requirements and generates prioritized questions for clients.

### 5. Evidence-Backed Results
Verifies exact verbatim evidence quotes against the original user request to improve traceability.

### 6. Demo Mode
Allows users to explore the application without a Gemini API key through clearly labeled local mock data.

### 7. Secure API Architecture
Keeps Gemini API credentials on the server and validates requests and AI responses using Zod.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend UI |
| TypeScript | Type-safe development |
| Vite | Fast development and build |
| Tailwind CSS | Responsive styling |
| Node.js | JavaScript runtime |
| Express.js | Backend API |
| Zod | Schema validation |
| Google Gemini AI | AI-powered analysis |
| @google/genai | Gemini integration |
| dotenv | Environment configuration |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User / Client] --> B[React Frontend]
    B --> C[Vite Application]
    C --> D[Express API Server]
    D --> E[Zod Input Validation]
    E --> F[Gemini AI Engine]
    F --> G[Structured AI Response]
    G --> H[Evidence Verification]
    H --> I[Zod Output Validation]
    I --> J[Project Brief]
    I --> K[Deliverables Checklist]
    I --> L[Clarification Questions]
    J --> M[Frontend Results]
    K --> M
    L --> M
```

---

## ⚙️ Application Workflow

| Step | Process | Description |
|---|---|---|
| 01 | User Input | Client submits a project description |
| 02 | Request Validation | Zod validates incoming data |
| 03 | Requirement Processing | Backend prepares the analysis request |
| 04 | Gemini Analysis | AI interprets the requirements |
| 05 | Evidence Verification | Original quotes are checked |
| 06 | Output Validation | Structured response is validated |
| 07 | Final Results | Project brief and checklists are displayed |

---

## 📂 Project Structure

```text
Reqora-AI/
│
├── src/
│   ├── components/
│   ├── App.tsx
│   ├── main.tsx
│   └── ...
│
├── server.ts
├── public/
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

*Note: The structure above is representative. Actual folders may vary depending on the implementation.*

---

## 🚀 Getting Started

### Prerequisites

Make sure you have:

- Node.js v22.x or newer
- npm
- Google Gemini API Key (optional for Demo Mode)

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project

```bash
cd Reqora-AI
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the project root.

```env
GEMINI_API_KEY=your_actual_gemini_api_key
```

Get your API key from [Google AI Studio](https://aistudio.google.com/).

### 5. Start the Application

```bash
npm run dev
```

### 6. Open in Browser

```text
http://localhost:3000
```

---

## 🔌 API Documentation

### Health Check

**Endpoint:**

```http
GET /api/health
```

**Purpose:** Checks backend availability and Gemini configuration status.

**Example Response:**

```json
{
  "status": "ok",
  "geminiConfigured": true
}
```

### Analyze Requirements

**Endpoint:**

```http
POST /api/analyze
```

**Request Body:**

```json
{
  "requestText": "I want to build an online shopping platform with user login, product search and secure payments."
}
```

**Purpose:**

- Validates the incoming request.
- Processes requirements using Gemini AI.
- Verifies evidence quotes.
- Validates structured output.
- Returns the generated requirement analysis.

---

## 🧪 Demo Mode

Reqora AI supports a local Demo Mode for users who do not have a Gemini API key.

**How it works:**

- Uses predefined local mock data.
- Does not require a Gemini API key.
- Allows users to explore the interface.
- Clearly displays a Demo Mode banner.
- Never presents mock results as live AI analysis.

If Gemini is unavailable, the application returns a safe error and offers Demo Mode.

---

## 🔐 Security & Privacy

Security and data privacy are important parts of Reqora AI.

- API keys are stored in server-side environment variables.
- API credentials are never exposed in frontend code.
- `.env.local` is excluded from Git.
- Zod validates incoming requests and AI-generated output.
- Evidence quotes are verified against the original request.
- Client requests are processed in memory.
- No database, local storage, or server-log storage is used for submitted client request content, as described by the application design.

**Important:** Never commit your actual Gemini API key to GitHub.

---

## 🎯 Real-World Applications

Reqora AI can be useful for:

- 💼 Software Development Agencies
- 👨‍💻 Freelance Developers
- 🏢 Project Managers
- 🤝 Business Analysts
- 🚀 Startup Founders
- 📊 Product Management Teams

---

## 🔮 Future Enhancements

Potential future improvements include:

- [ ] PDF and DOCX project brief export.
- [ ] Multi-language requirement analysis.
- [ ] Client and developer collaboration.
- [ ] Requirement version history.
- [ ] Project estimation and timeline generation.
- [ ] Jira and Trello integration.
- [ ] Advanced requirement prioritization.
- [ ] User authentication and project workspace.

---

## 🌟 Why Reqora AI?

Traditional requirement gathering often depends on manual discussions, repeated clarification, and lengthy documentation.

Reqora AI introduces an AI-powered approach that helps teams:

- Reduce requirement misunderstandings.
- Identify missing project details early.
- Improve communication between clients and developers.
- Create structured project documentation.
- Save time during project planning.

**Reqora AI — Because every successful project starts with clear requirements.**

---

## 👨‍💻 Author

**Mohammad Jubaid**
**Tanya Garg**

- GitHub: [@mohammadjubaid76-collab](https://github.com/mohammadjubaid76-collab)


---

<p align="center">
  ⭐ If you find Reqora AI useful, consider giving this repository a star!
</p>

<p align="center">
  <strong>Built with ❤️ using React, TypeScript, Express and Gemini AI.</strong>
</p>
