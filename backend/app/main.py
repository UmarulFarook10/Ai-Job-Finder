import os
import shutil
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pypdf import PdfReader

from .database import Base, engine, get_db
from .models import Candidate, Job, Application
from .schemas import JobSearchRequest, ApplicationEditRequest, ApproveRequest
from .ai_pipeline import (
    extract_profile_from_cv,
    search_recent_jobs,
    analyze_and_draft_application,
)
from .email_service import send_application_email_with_cv

Base.metadata.create_all(bind=engine)

app = FastAPI(title="AI-Powered Job Finder & Automated Application System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "uploaded_cvs"
os.makedirs(UPLOAD_DIR, exist_ok=True)


@app.post("/api/candidates/upload-cv")
def upload_cv(
    location: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    file_path = os.path.join(UPLOAD_DIR, f"{int(datetime.utcnow().timestamp())}_{file.filename}")
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    reader = PdfReader(file_path)
    cv_text = "\n".join(page.extract_text() or "" for page in reader.pages)

    profile = extract_profile_from_cv(cv_text)

    candidate = Candidate(
        full_name=profile.full_name,
        email=profile.email,
        location=location,
        target_job_title=profile.target_job_title,
        skills=profile.skills,
        cv_text=cv_text,
        cv_file_path=file_path,
    )
    db.add(candidate)
    db.commit()
    db.refresh(candidate)
    return {
        "candidate_id": candidate.id,
        "full_name": candidate.full_name,
        "email": candidate.email,
        "location": candidate.location,
        "target_job_title": candidate.target_job_title,
        "skills": candidate.skills,
    }


@app.post("/api/jobs/search-and-draft")
def search_and_draft(payload: JobSearchRequest, db: Session = Depends(get_db)):
    candidate = db.query(Candidate).filter(Candidate.id == payload.candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    search_location = payload.location or candidate.location
    raw_jobs = search_recent_jobs(
        candidate.target_job_title,
        candidate.skills,
        search_location,
    )
    created_apps = []

    for item in raw_jobs:
        url = item.get("url")
        if not url:
            continue

        job = db.query(Job).filter(Job.url == url).first()
        analysis = analyze_and_draft_application(
            candidate_name=candidate.full_name,
            cv_text=candidate.cv_text,
            job_title=item.get("title", candidate.target_job_title),
            job_content=item.get("content", ""),
            job_url=url,
        )

        if not job:
            job = Job(
                title=item.get("title", candidate.target_job_title),
                company=analysis.company_name,
                location=search_location,
                url=url,
                description=item.get("content", ""),
                recruiter_email=analysis.recruiter_email,
            )
            db.add(job)
            db.commit()
            db.refresh(job)

        application = Application(
            candidate_id=candidate.id,
            job_id=job.id,
            match_score=analysis.match_score,
            match_reasoning=analysis.match_reasoning,
            recipient_email=analysis.recruiter_email,
            email_subject=analysis.email_subject,
            email_body=analysis.email_body,
            cover_letter=analysis.cover_letter,
            status="PENDING_APPROVAL",
        )
        db.add(application)
        db.commit()
        db.refresh(application)
        created_apps.append(application.id)

    return {"drafts_created": len(created_apps), "application_ids": created_apps}


@app.get("/api/applications")
def list_applications(db: Session = Depends(get_db)):
    apps = db.query(Application).order_by(Application.created_at.desc()).all()
    return [
        {
            "id": a.id,
            "status": a.status,
            "match_score": a.match_score,
            "match_reasoning": a.match_reasoning,
            "recipient_email": a.recipient_email,
            "email_subject": a.email_subject,
            "email_body": a.email_body,
            "cover_letter": a.cover_letter,
            "sent_at": a.sent_at,
            "job": {
                "title": a.job.title,
                "company": a.job.company,
                "location": a.job.location,
                "url": a.job.url,
            },
        }
        for a in apps
    ]


@app.put("/api/applications/{app_id}")
def update_draft(
    app_id: int, payload: ApplicationEditRequest, db: Session = Depends(get_db)
):
    application = db.query(Application).filter(Application.id == app_id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
    if application.status != "PENDING_APPROVAL":
        raise HTTPException(status_code=400, detail="Only pending drafts can be edited")

    application.recipient_email = payload.recipient_email
    application.email_subject = payload.email_subject
    application.email_body = payload.email_body
    if payload.cover_letter is not None:
        application.cover_letter = payload.cover_letter
    db.commit()
    return {"message": "Draft updated"}


@app.post("/api/applications/{app_id}/approve")
def approve_and_send(
    app_id: int, payload: ApproveRequest, db: Session = Depends(get_db)
):
    if not payload.explicit_human_approval:
        raise HTTPException(
            status_code=403,
            detail="Explicit human approval is required before sending any email.",
        )

    application = db.query(Application).filter(Application.id == app_id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
    if application.status == "SENT":
        raise HTTPException(status_code=400, detail="Application already sent")

    if payload.recipient_email:
        application.recipient_email = payload.recipient_email
    if payload.email_subject:
        application.email_subject = payload.email_subject
    if payload.email_body:
        application.email_body = payload.email_body
    if payload.cover_letter is not None:
        application.cover_letter = payload.cover_letter

    try:
        send_application_email_with_cv(
            to_email=application.recipient_email,
            subject=application.email_subject,
            body=application.email_body,
            cv_file_path=application.candidate.cv_file_path,
            cover_letter=application.cover_letter,
        )
        application.status = "SENT"
        application.approved_at = datetime.utcnow()
        application.sent_at = datetime.utcnow()
        db.commit()
        return {
            "status": "SENT",
            "message": "Email approved and sent with CV and cover letter attached.",
        }
    except Exception as e:
        application.status = "FAILED"
        db.commit()
        raise HTTPException(status_code=500, detail=f"SMTP send failed: {str(e)}")


@app.post("/api/applications/{app_id}/reject")
def reject_draft(app_id: int, db: Session = Depends(get_db)):
    application = db.query(Application).filter(Application.id == app_id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    application.status = "REJECTED"
    db.commit()
    return {"status": "REJECTED"}