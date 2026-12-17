from pydantic import BaseModel, EmailStr
from typing import Optional


class JobSearchRequest(BaseModel):
    candidate_id: int
    location: Optional[str] = None


class ApplicationEditRequest(BaseModel):
    recipient_email: EmailStr
    email_subject: str
    email_body: str
    cover_letter: Optional[str] = ""


class ApproveRequest(BaseModel):
    explicit_human_approval: bool
    recipient_email: Optional[EmailStr] = None
    email_subject: Optional[str] = None
    email_body: Optional[str] = None
    cover_letter: Optional[str] = None