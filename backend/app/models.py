from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base


class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(150), nullable=False)
    location = Column(String(150), nullable=False)
    target_job_title = Column(String(200), nullable=False)
    skills = Column(Text, nullable=False)
    cv_text = Column(Text, nullable=False)
    cv_file_path = Column(String(300), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    applications = relationship("Application", back_populates="candidate")


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    company = Column(String(200), default="Unknown Company")
    location = Column(String(150), nullable=True)
    url = Column(String(500), unique=True, nullable=False)
    description = Column(Text, nullable=False)
    recruiter_email = Column(String(150), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    applications = relationship("Application", back_populates="job")


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False)

    match_score = Column(Float, nullable=False)
    match_reasoning = Column(Text, nullable=False)

    recipient_email = Column(String(150), nullable=False)
    email_subject = Column(String(300), nullable=False)
    email_body = Column(Text, nullable=False)
    cover_letter = Column(Text, nullable=False, default="")

    status = Column(String(50), default="PENDING_APPROVAL", nullable=False)
    approved_at = Column(DateTime, nullable=True)
    sent_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    candidate = relationship("Candidate", back_populates="applications")
    job = relationship("Job", back_populates="applications")