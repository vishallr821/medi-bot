# CareBot Connect 🤖🏥

CareBot Connect is an industry-grade, multi-tenant Hospital Management System (HMS) designed to streamline clinical workflows with AI-integrated reception and smart fulfillment capabilities.

## 🚀 Vision
To provide a seamless, AI-powered experience for both healthcare providers and patients, reducing administrative overhead and improving patient outcomes through intelligent automation.

## ✨ Key Features

### 🏥 Core HMS Modules
- **OPD (Outpatient Department):** Complete patient registration, appointment scheduling, and consulting workflow.
- **IPD (Inpatient Department):** Ward management, bed allocation, clinical logging (vitals, notes), and discharge processing.
- **Pharmacy & Lab:** Integrated inventory management, pricing, and fulfillment status tracking.
- **Billing:** Automated invoice generation for both OPD consultations and IPD stays.

### 🤖 AI Receptionist (CareBot)
- **Natural Language Booking:** Patients can book appointments through a conversational interface powered by Groq (LLM).
- **Smart Context Awareness:** Identifies existing patients by phone number and mentions upcoming appointments.
- **Dynamic Scheduling:** Real-time availability checks against the Prisma/SQLite database.
- **Manage Appointments:** Supports cancellation and rescheduling via natural language.

### 🛠️ Technical Excellence
- **Frontend:** React, TypeScript, Vite, shadcn-ui, and Tailwind CSS.
- **Backend:** Node.js Express server with SSE (Server-Sent Events) for real-time AI streaming.
- **Database:** Prisma ORM with SQLite (local-first approach for speed and reliability).
- **AI Engine:** Groq SDK for high-performance LLM responses.

## 🛠️ Tech Stack
- ![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
- ![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
- ![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white)
- ![Prisma](https://img.shields.io/badge/Prisma-3982CE?style=for-the-badge&logo=Prisma&logoColor=white)
- ![SQLite](https://img.shields.io/badge/sqlite-%2307405e.svg?style=for-the-badge&logo=sqlite&logoColor=white)
- ![TailwindCSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white)

## 🏁 Getting Started

### Prerequisites
- Node.js (v18+)
- npm or bun

### Installation

1. **Clone the repository:**
   ```sh
   git clone <YOUR_GIT_URL>
   cd carebot-connect-main
   ```

2. **Install dependencies:**
   ```sh
   npm install
   ```

3. **Setup Database:**
   ```sh
   npx prisma generate
   npx prisma db push
   ```

4. **Environment Variables:**
   Create a `.env` file and add your Groq API Key:
   ```env
   GROQ_API_KEY=your_key_here
   DATABASE_URL="file:./dev.db"
   ```

5. **Start the applications:**
   - **Frontend (Development):** `npm run dev`
   - **AI Mock Server:** `npm run mock-server` (Starts on http://localhost:3000)

## 🏗️ Architecture
CareBot Connect follows a modern client-server architecture:
- **Frontend** communicate with the **Express Server** for AI tasks and database operations.
- The **Express Server** uses **Prisma** to persist data to **SQLite**.
- AI logic is decoupled, allowing for easy swaps between different LLM providers (currently optimized for Groq).

---
Developed with ❤️ for the healthcare community.
