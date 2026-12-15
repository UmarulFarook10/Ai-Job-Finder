from pydantic import BaseModel, EmailStr
from typing import Optional


class JobSearchRequest(BaseModel):
    candidate_id: int
    job_title: str
    skills: str
    location: str


class ApplicationEditRequest(BaseModel):
    recipient_email: EmailStr
    email_subject: str
    email_body: str


class ApproveRequest(BaseModel):
    explicit_human_approval: bool
    recipient_email: Optional[EmailStr] = None
    email_subject: Optional[str] = None
    email_body: Optional[str] = None