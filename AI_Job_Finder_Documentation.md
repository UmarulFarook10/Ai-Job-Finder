# AI-Powered Job Finder & Automated Application System

## Abstract

The AI Job Finder is a full-stack application that helps a candidate discover job postings, compare them with a PDF CV, and prepare personalized application emails. The candidate can review and edit each draft before explicitly approving it for email delivery.

The project combines a React interface, a FastAPI backend, PostgreSQL, DuckDuckGo search, an Ollama language model, and SMTP email delivery.

## Project Objectives

- Let candidates upload a PDF CV and create a profile.
- Search for job postings using a job title and location.
- Compare job descriptions with the candidate’s CV.
- Generate a match score, explanation, and tailored application email.
- Let candidates review, edit, approve, or reject drafts.
- Require explicit human approval before sending an application email.

## Technologies Used

| Area | Technology |
|---|---|
| Frontend | React 18 |
| Backend API | FastAPI, Uvicorn, Pydantic |
| Database | PostgreSQL 16, SQLAlchemy |
| Job search | DuckDuckGo through `ddgs` |
| AI orchestration | LangChain |
| Language model | Ollama; defaults to `qwen2.5:3b` |
| PDF processing | `pypdf` |
| Email delivery | SMTP |
| Container setup | Docker Compose |

## Project Structure

```text
Ai-Job-Finder/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── ai_pipeline.py
│   │   ├── database.py
│   │   ├── email_service.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── schemas.py
│   ├── Dockerfile
│   ├── requirements.txt
│   └── requirements_unpinned.txt
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   └── App.jsx
│   ├── Dockerfile
│   └── package.json
├── .env.example
└── docker-compose.yml
```

## How the Project Works

1. The candidate enters their name and email and uploads a PDF CV.
2. The backend saves the PDF, extracts its text, and stores the candidate record in PostgreSQL.
3. The candidate enters a job title, skills, and location.
4. The backend searches DuckDuckGo for job postings and skips results without a usable URL.
5. The AI pipeline compares the candidate’s CV text with each job title and available posting text.
6. The AI pipeline produces a match score, match explanation, recruiter details, email subject, and email body.
7. The backend stores each application draft with `PENDING_APPROVAL` status.
8. The candidate reviews the posting, match information, and email draft in the React interface.
9. The candidate may edit the recipient, subject, and body, then approve and send or reject the draft.
10. For an approved draft, the backend sends an SMTP email with the candidate’s CV attached and records the result.

## Main Modules

### `frontend/src/App.jsx`

Implements the browser interface. It handles CV upload, search form submission, application history display, editing draft fields, confirmation before sending, and draft rejection.

The interface calls the backend at `http://localhost:8000/api`.

### `backend/app/main.py`

Defines the FastAPI application and API routes. Main responsibilities include:

- Receiving CV uploads and extracting PDF text.
- Searching jobs and creating application drafts.
- Listing application records.
- Updating pending drafts.
- Enforcing explicit approval before sending.
- Rejecting drafts and updating their status.

The API documentation is available at `/docs` when the backend is running.

### `backend/app/ai_pipeline.py`

Searches for job postings and uses LangChain with Ollama to analyze job/CV fit and draft application emails. The default model name is `qwen2.5:3b`.

The model prompt instructs the AI to ground candidate experience in the supplied CV. The CV text and job text are limited before being sent to the model.

### `backend/app/models.py`

Defines the database entities:

- **Candidate:** name, email, extracted CV text, stored CV path, and creation time.
- **Job:** title, company, location, URL, description, recruiter email, and creation time.
- **Application:** candidate/job references, match score and explanation, email details, status, and timestamps.

### `backend/app/schemas.py`

Defines and validates API request data, including job search input, draft edits, and approval details.

### `backend/app/database.py`

Creates the SQLAlchemy engine and database sessions. The `DATABASE_URL` environment variable configures the connection.

### `backend/app/email_service.py`

Builds and sends an SMTP email. It attaches the stored CV PDF when the file exists. SMTP credentials are read from environment variables.

## API Routes

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/candidates/upload-cv` | Upload a PDF CV and create a candidate |
| `POST` | `/api/jobs/search-and-draft` | Search jobs, analyze matches, and create drafts |
| `GET` | `/api/applications` | List applications and drafts |
| `PUT` | `/api/applications/{app_id}` | Edit a pending draft |
| `POST` | `/api/applications/{app_id}/approve` | Send an application after explicit approval |
| `POST` | `/api/applications/{app_id}/reject` | Mark a draft as rejected |

## Installation and Setup

### Recommended: Docker Compose

Requirements:

- Docker Desktop with Docker Compose.
- Ollama installed and running on the host.
- SMTP account credentials if sending emails.

1. Copy `.env.example` to `.env` in the project root.
2. Set `SMTP_USER` and `SMTP_PASSWORD` if you plan to send emails.
3. Pull the default Ollama model:

   ```bash
   ollama pull qwen2.5:3b
   ```

4. Start the application from the project root:

   ```bash
   docker compose up --build
   ```

5. Open:

   - Frontend: <http://localhost:3000>
   - API: <http://localhost:8000>
   - API documentation: <http://localhost:8000/docs>

### Run the Backend Without Docker

The backend Dockerfile uses Python 3.11.

```bash
cd backend
python -m venv .venv
```

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Configure the database and Ollama environment variables first. PostgreSQL and Ollama must be running and reachable.

### Run the Frontend Without Docker

```bash
cd frontend
npm install
npm start
```

The frontend development server starts at <http://localhost:3000> and calls the backend at `http://localhost:8000/api`.

## Environment Variables

| Variable | Purpose | Default or example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Compose example: `postgresql://jobuser:jobpass@db:5432/jobfinder` |
| `OLLAMA_BASE_URL` | Ollama server address | Compose example: `http://host.docker.internal:11434` |
| `OLLAMA_MODEL` | Ollama model used for analysis | `qwen2.5:3b` |
| `SMTP_HOST` | SMTP server | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP server port | `587` |
| `SMTP_USER` | Sender email account | Set in `.env` |
| `SMTP_PASSWORD` | SMTP/app password | Set in `.env` |

Keep `.env` private and do not commit real credentials.

## Requirements Summary

### Functional requirements

- Accept candidate name, email, and PDF CV.
- Extract CV text and save the candidate profile.
- Search jobs by title and location.
- Analyze job postings against CV text.
- Create and store application email drafts.
- Display match details and the original posting link.
- Allow editing of pending draft recipient, subject, and body.
- Require explicit human approval before sending.
- Support rejecting drafts and viewing application history.

### Non-functional requirements and current constraints

- Job discovery requires an internet connection.
- AI analysis requires a reachable Ollama service and available model.
- Email delivery requires valid SMTP configuration.
- Candidate data and CV files contain personal information and should be protected.
- The current application does not provide login or user-level access control.
- The current API allows all CORS origins and should be restricted before public deployment.
- The current upload flow does not enforce a file size limit or comprehensive file validation.

## Known Limitations

- Only PDF CV uploads are supported.
- The skills field is collected by the interface but is not currently used by the backend search query or AI prompt.
- Search results depend on DuckDuckGo and may be stale or incomplete.
- When a recruiter email is unavailable, the AI output may contain a placeholder address. Verify or replace it before sending.
- User authentication, CV deletion, and data retention controls are not implemented.
- Job/application deduplication and advanced search filters are not implemented.

## Human Review and Email Safety

Generated scores and email drafts are suggestions. Candidates should verify the job posting, recruiter address, and email content before sending. The API requires `explicit_human_approval: true` before the approval route attempts to send email.

## Data Storage

- PostgreSQL stores candidate, job, and application records.
- Docker Compose stores PostgreSQL data in the `pgdata` named volume.
- Uploaded CV files are kept in `backend/uploaded_cvs` and mounted into the backend container.

Treat both CV files and extracted CV text as private personal information.