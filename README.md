# AI-Powered Job Finder & Automated Application System

A full-stack job search assistant that finds job postings, compares them with a candidate’s PDF CV, and prepares tailored application emails. Drafts require candidate review and explicit approval before sending.

## Features

- Upload a PDF CV and create a candidate profile.
- Search jobs by title and location.
- Generate an AI match score, explanation, and application email draft.
- Review and edit the recipient, subject, and message.
- Approve and send an email with the CV attached, or reject the draft.
- Store application information in PostgreSQL.

## Technology

React, FastAPI, PostgreSQL, SQLAlchemy, DuckDuckGo search, LangChain, Ollama, `pypdf`, SMTP, and Docker Compose.

## Requirements

- Docker Desktop with Docker Compose.
- Ollama running on the host, with `qwen2.5:3b` pulled (the default model).
- SMTP credentials if you want to send emails.

## Run with Docker Compose

1. Copy `.env.example` to `.env` in the project root.
2. Add SMTP credentials to `.env` if email sending is needed. Keep credentials private.
3. Pull the default Ollama model:

   ```bash
   ollama pull qwen2.5:3b
   ```

4. Start the stack from the project root:

   ```bash
   docker compose up --build
   ```

5. Open the app:

   - Frontend: <http://localhost:3000>
   - Backend API: <http://localhost:8000>
   - API documentation: <http://localhost:8000/docs>

## Use the Application

1. Enter your name and email, select a PDF CV, and upload it.
2. Enter a job title, skills, and location, then start the search.
3. Review the job link, match score, match explanation, and generated email.
4. Verify the recipient address and edit the draft if needed.
5. Approve and confirm to send the email with your CV attached, or reject the draft.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/candidates/upload-cv` | Upload a CV |
| `POST` | `/api/jobs/search-and-draft` | Search jobs and create drafts |
| `GET` | `/api/applications` | List applications |
| `PUT` | `/api/applications/{app_id}` | Edit a pending draft |
| `POST` | `/api/applications/{app_id}/approve` | Send after explicit approval |
| `POST` | `/api/applications/{app_id}/reject` | Reject a draft |

## Notes

- The interface currently supports PDF CVs.
- The skills field is collected but is not currently used by backend search or AI analysis.
- Search results may be incomplete or stale.
- Verify AI-generated contact information and message content before sending.
- The app does not include user login and should not be deployed publicly without additional security controls.

See `AI_Job_Finder_Documentation.md` for the detailed project guide. Python dependencies are in `Requirement.txt` (the backend also contains pinned dependencies in `backend/requirements.txt`).