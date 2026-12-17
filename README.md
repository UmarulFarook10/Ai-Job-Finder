# AI-Powered Job Finder & Automated Application System

A job search assistant that discovers job postings, compares them with a candidate’s PDF CV, and prepares job-description-tailored cover letters and personalized application emails. Candidates review, edit, copy, or reject drafts before explicitly approving email delivery.

## Features

- Upload a PDF CV to extract a candidate profile (`full_name`, `email`, `target_job_title`, `skills`) and store the candidate record in PostgreSQL.
- Search for recent job postings via DuckDuckGo (`ddgs`) using job title, skills, and preferred location.
- Compare job posting details against the candidate’s CV and skills to generate a fit score, match reasoning, a job-description-tailored cover letter, and an application email draft.
- Filter, search, edit, copy, approve, or reject drafts in the React review dashboard with `PENDING_APPROVAL` human-in-the-loop controls.
- Send approved application emails via SMTP with attachments (CV PDF and cover letter) and record application history in PostgreSQL.

## Technology

React 18, FastAPI, Uvicorn, Pydantic, PostgreSQL, SQLAlchemy, DuckDuckGo search (`ddgs`), LangChain (`langchain-core`, `langchain-ollama`), Ollama (`qwen2.5:3b`), `pypdf`, and SMTP.

## Requirements

- Python 3.11
- Node.js 20 and npm
- PostgreSQL running locally
- Ollama running locally with `qwen2.5:3b` available
- SMTP credentials if you want to send emails

## Run the FastAPI Backend

From the project folder, open PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Set the database and Ollama settings. Adjust the database credentials for your local PostgreSQL setup:

```powershell
$env:DATABASE_URL = "postgresql://jobuser:jobpass@localhost:5432/jobfinder"
$env:OLLAMA_BASE_URL = "http://localhost:11434"
$env:OLLAMA_MODEL = "qwen2.5:3b"
```

Download the model if needed:

```powershell
ollama pull qwen2.5:3b
```

Start the API:

```powershell
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Run the React Frontend

Open a second PowerShell terminal from the project folder:

```powershell
cd frontend
npm install
npm start
```

Open the frontend at <http://localhost:3000>. The API is at <http://localhost:8000>, with interactive documentation at <http://localhost:8000/docs>.

## Send Application Emails

Set these variables in the terminal used to start FastAPI. Use your own SMTP account details:

```powershell
$env:SMTP_HOST = "smtp.gmail.com"
$env:SMTP_PORT = "587"
$env:SMTP_USER = "your_email@gmail.com"
$env:SMTP_PASSWORD = "your_email_app_password"
```

Keep credentials private and do not commit them to Git.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/candidates/upload-cv` | Upload a PDF CV and create a candidate |
| `POST` | `/api/jobs/search-and-draft` | Search jobs, analyze fit, and create drafts |
| `GET` | `/api/applications` | List applications and history |
| `PUT` | `/api/applications/{app_id}` | Edit a pending draft |
| `POST` | `/api/applications/{app_id}/approve` | Send after explicit human approval |
| `POST` | `/api/applications/{app_id}/reject` | Reject a draft |

## Notes

- The interface currently supports PDF CVs only.
- Search results depend on DuckDuckGo (`ddgs`) and may be incomplete or stale.
- Verify AI-generated recruiter emails, cover letters, and message content before sending.
- The app does not include user authentication, file size/type hardening, or restricted CORS origins and needs additional security controls before public deployment.
- Python packages are listed in `Requirement.txt`, `backend/requirements.txt`, and `backend/requirements_unpinned.txt`. Frontend packages are listed in `frontend/package.json`.

## What Is Docker?

Docker packages an application with the software it needs to run, such as libraries and configuration, into containers. A container runs the app in a predictable environment, which helps reduce differences between computers.

Think of a container as a ready-to-run package for one part of an application. Docker Compose can start several containers together.

### Example in This Project

The project’s Docker Compose setup can run three services:

- **Frontend:** the React website at <http://localhost:3000>
- **Backend:** the FastAPI API at <http://localhost:8000>
- **Database:** PostgreSQL, which stores candidate, job, and application data

To start those services together, run this command from the project folder:

```powershell
docker compose up --build
```

Docker is optional for this project. You can also run the React frontend and FastAPI backend directly on your computer.