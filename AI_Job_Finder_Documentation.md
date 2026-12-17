# AI-Powered Job Finder & Automated Application System

## Abstract

The AI Job Finder helps a candidate discover job postings, compare them with a PDF CV, and prepare job-description-tailored cover letters and personalized application emails. Candidates can filter, search, edit, copy, or reject each draft before explicitly approving it for email delivery.

The application has a React frontend, a FastAPI backend, a PostgreSQL database, DuckDuckGo job search (`ddgs`), an Ollama language model (`qwen2.5:3b`), and SMTP email delivery.

## Project Objectives

- Let candidates upload a PDF CV and extract a candidate profile (`full_name`, `email`, `target_job_title`, `skills`).
- Search for job postings using job title, skills, and location.
- Compare available job details with the candidate’s CV and skills.
- Generate a match score, match reasoning, a job-description-tailored cover letter, and a tailored application email.
- Let candidates search, filter, review, edit, copy, approve, or reject drafts.
- Require explicit human approval before sending an application email.

## Technologies Used

| Area | Technology |
|---|---|
| Frontend | React 18 |
| Backend API | FastAPI, Uvicorn, Pydantic |
| Database | PostgreSQL, SQLAlchemy |
| Job search | DuckDuckGo through `ddgs` |
| AI orchestration | LangChain (`langchain-core`, `langchain-ollama`) |
| Language model | Ollama; defaults to `qwen2.5:3b` |
| PDF processing | `pypdf` |
| Email delivery | SMTP |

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
│   ├── requirements.txt
│   └── requirements_unpinned.txt
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   └── App.jsx
│   └── package.json
├── .env.example
├── docker-compose.yml
├── Requirement.txt
├── AI_Job_Finder_Documentation.md
└── README.md
```

## How the Project Works

1. The candidate enters their preferred location and uploads a PDF CV.
2. The backend saves the PDF, extracts its text, uses the LLM to extract profile details (`full_name`, `email`, `target_job_title`, `skills`), and stores the candidate record in PostgreSQL.
3. The candidate or workflow searches matching jobs using job title, skills, and location.
4. The backend searches DuckDuckGo (`DDGS`) and skips results without a usable URL.
5. The AI pipeline compares the CV and core skills with each job title, URL, and job posting description/snippet.
6. The AI generates a match score, match reasoning, recruiter email, email subject, email body, and a 3–4 paragraph cover letter grounded in the CV and tailored to the job description.
7. The backend stores each application draft with `PENDING_APPROVAL` status.
8. The candidate reviews the posting, match analysis, cover letter, and email draft in the React interface, with status tabs, search filtering, and clipboard copy support.
9. The candidate can edit the email or cover letter, approve and send the application, or reject the draft.
10. An approved email is sent through SMTP with the candidate’s CV (and cover letter) attached. The application records the send outcome.

## Main Modules

### `frontend/src/App.jsx`

Implements the browser interface. It handles PDF CV upload and location input, candidate profile display, summary counters, status and text filtering, editing draft fields (`recipient_email`, `email_subject`, `email_body`, `cover_letter`), clipboard copy actions, approval confirmation, draft rejection, and safe error banners when the backend is offline or returns an error.

The frontend calls the backend at `http://localhost:8000/api`.

### `backend/app/main.py`

Defines the FastAPI application and its API routes. It receives CV uploads, starts job searches, creates and lists drafts, handles draft edits, requires explicit approval before sending, and handles rejections.

### `backend/app/ai_pipeline.py`

Extracts structured candidate profiles from CV text, searches for job postings via DuckDuckGo (`DDGS`), and uses LangChain with Ollama (`qwen2.5:3b` by default) to analyze candidate/job fit, draft application emails, and generate cover letters tailored to the job description.

The AI prompt instructs the model to ground candidate skills and experience in the supplied CV and tailor the cover letter to the job description while limiting the amount of CV and job text sent to the model.

### `backend/app/models.py`

Defines the database entities:

- **Candidate:** name, email, target job title, skills, extracted CV text, stored CV path, and creation time.
- **Job:** title, company, location, URL, description, recruiter email, and creation time.
- **Application:** candidate/job references, match score and explanation, email details, cover letter, status, and timestamps.

### `backend/app/schemas.py`

Defines and validates API request and response data, including candidate profile fields, job search details, draft edits, and approval information.

### `backend/app/database.py`

Creates the SQLAlchemy database engine and sessions. The `DATABASE_URL` environment variable configures the database connection.

### `backend/app/email_service.py`

Builds and sends an SMTP email. If the stored CV file exists, it attaches that PDF (along with cover letter content as configured). SMTP settings are read from environment variables.

## API Routes

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/candidates/upload-cv` | Upload a PDF CV and create a candidate |
| `POST` | `/api/jobs/search-and-draft` | Search jobs, analyze matches, and create drafts |
| `GET` | `/api/applications` | List application drafts and history |
| `PUT` | `/api/applications/{app_id}` | Edit a pending draft |
| `POST` | `/api/applications/{app_id}/approve` | Send an application after explicit approval |
| `POST` | `/api/applications/{app_id}/reject` | Mark a draft as rejected |

FastAPI’s interactive API documentation is available at `/docs` while the backend is running.

## Installation and Setup (How to Run for Demo & Presentation)

### Requirements

- Python 3.11
- Node.js 20 and npm
- PostgreSQL running locally
- Ollama running locally, with the configured model (`qwen2.5:3b`) available
- SMTP credentials if you want to send application emails

### Start the FastAPI Backend

Open PowerShell in the project folder and install the backend packages:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Set environment variables for your local services. Change the PostgreSQL username and password to match your local database:

```powershell
$env:DATABASE_URL = "postgresql://jobuser:jobpass@localhost:5432/jobfinder"
$env:OLLAMA_BASE_URL = "http://localhost:11434"
$env:OLLAMA_MODEL = "qwen2.5:3b"
```

Pull the default Ollama model if it is not already available:

```powershell
ollama pull qwen2.5:3b
```

Start the backend:

```powershell
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Start the React Frontend

Open a second PowerShell terminal in the project folder:

```powershell
cd frontend
npm install
npm start
```

The frontend runs at <http://localhost:3000>. The backend runs at <http://localhost:8000>, and its interactive API documentation is at <http://localhost:8000/docs>.

### Email Configuration

To send application emails, set these variables in the PowerShell terminal used to start FastAPI:

```powershell
$env:SMTP_HOST = "smtp.gmail.com"
$env:SMTP_PORT = "587"
$env:SMTP_USER = "your_email@gmail.com"
$env:SMTP_PASSWORD = "your_email_app_password"
```

Use an app password where the email provider requires one. Keep real credentials private and do not commit them to GitHub.

## Requirements Summary

### Functional Requirements

- Accept a PDF CV and extract candidate profile details (`full_name`, `email`, `target_job_title`, `skills`) and preferred location.
- Extract CV text and save the candidate profile.
- Search job postings by job title, skills, and location.
- Analyze job postings against the candidate’s CV and skills.
- Create and store application email and cover letter drafts.
- Display match details, cover letter, email fields, and links to original postings.
- Allow search/status filtering, clipboard copying, and edits to pending draft recipients, subjects, bodies, and cover letters.
- Require explicit approval before sending.
- Allow candidates to reject drafts and view application history.

### Non-Functional Requirements and Constraints

- Job discovery requires an internet connection.
- AI analysis requires Ollama to be running and the selected model to be available.
- Email sending requires valid SMTP configuration.
- CV files and extracted text contain personal information and should be protected.
- The current application does not provide login or user-level access control.
- The current API allows all CORS origins; restrict this before public deployment.
- The current upload flow does not enforce a file size limit or comprehensive file validation.

## Known Limitations

- The current interface supports PDF CV uploads only.
- Search results depend on DuckDuckGo and may be stale or incomplete.
- If no recruiter email is found, the generated output may contain a placeholder address. Verify or replace it before sending.
- User authentication, CV deletion, and data retention controls are not implemented.
- Advanced search filters and duplicate-application prevention are not implemented.

## Human Review and Email Safety

Match scores, cover letters, and email drafts are AI-generated suggestions. Candidates should verify the job posting, recruiter address, and message content before sending. The approval API requires `explicit_human_approval: true` before it attempts to send an email.

## Data Storage

- PostgreSQL stores candidate, job, and application records.
- Uploaded CV files are stored under `backend/uploaded_cvs`.
- The database and CV files contain personal information and should be treated as private.

## Docker

A `docker-compose.yml` file is included for users who prefer running the services with Docker. The setup instructions above describe running the frontend and FastAPI backend directly.

```powershell
docker compose up --build
```