import os
import re
from typing import List, Dict
from pydantic import BaseModel, Field
from langchain_ollama import ChatOllama
from ddgs import DDGS
from dotenv import load_dotenv
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()


class CandidateProfileOutput(BaseModel):
    full_name: str = Field(description="Candidate's full name from the CV")
    email: str = Field(description="Candidate's email address from the CV, or '' if not found")
    target_job_title: str = Field(description="Best matching job title based on the CV (e.g., AI Developer, Python Backend Developer)")
    skills: str = Field(description="Comma-separated list of top 5-8 technical/core skills from the CV")


class JobAnalysisOutput(BaseModel):
    company_name: str = Field(description="Hiring company name")
    recruiter_email: str = Field(
        description="Recruiter or careers email from posting, or 'careers@example.com' if none found"
    )
    match_score: float = Field(description="Candidate-to-job fit score from 0 to 100")
    match_reasoning: str = Field(description="Concise explanation of matching skills and gaps")
    email_subject: str = Field(description="Clear, tailored job application email subject")
    email_body: str = Field(description="Concise personalized application email introducing the candidate and noting the attached CV and cover letter")
    cover_letter: str = Field(description="Well-structured, tailored 3-4 paragraph cover letter grounded strictly in the candidate's CV and the job details")


def get_llm() -> ChatOllama:
    return ChatOllama(
        model=os.getenv("OLLAMA_MODEL", "qwen2.5:3b"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0,
        reasoning=False,
    )


def extract_profile_from_cv(cv_text: str) -> CandidateProfileOutput:
    structured_llm = get_llm().with_structured_output(CandidateProfileOutput)
    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "Extract the candidate's full name, email address, best-fit target job title, "
                "and top comma-separated skills strictly from the provided CV text.",
            ),
            ("human", "CV:\n{cv_text}"),
        ]
    )
    chain = prompt | structured_llm
    profile = chain.invoke({"cv_text": cv_text[:6000]})

    # Regex fallback for email if LLM misses it
    if not profile.email or "@" not in profile.email:
        match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", cv_text)
        profile.email = match.group(0) if match else "unknown@example.com"

    if not profile.full_name.strip():
        profile.full_name = "Candidate"

    return profile


def search_recent_jobs(job_title: str, skills: str, location: str) -> List[Dict]:
    queries = [
        f"{job_title} jobs in {location}".strip(),
        f"{job_title} {skills} jobs in {location}".strip(),
        f"{job_title} jobs".strip(),
    ]

    raw_results = []
    for q in queries:
        if not q:
            continue
        try:
            results = DDGS().text(q, max_results=5)
            raw_results = list(results) if results else []
            if raw_results:
                break
        except Exception:
            raw_results = []

    return [
        {
            "title": item.get("title") or job_title,
            "url": item.get("href") or item.get("link") or "",
            "content": item.get("body") or item.get("snippet") or "",
        }
        for item in raw_results
    ]


def analyze_and_draft_application(
    candidate_name: str,
    cv_text: str,
    job_title: str,
    job_content: str,
    job_url: str,
    candidate_skills: str = "",
) -> JobAnalysisOutput:
    structured_llm = get_llm().with_structured_output(JobAnalysisOutput)

    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "You are a career assistant evaluating job fit and drafting tailored application materials. "
                "Ground EVERY claim, skill, project, and credential strictly in the provided CV and candidate skills—never "
                "invent experience, tools, metrics, or qualifications not present in the CV. "
                "Tailor the cover letter specifically to the job description: reference concrete requirements, "
                "responsibilities, or tech stack items from Job Details and explain how the candidate's CV matches them.",
            ),
            (
                "human",
                "Candidate Name: {candidate_name}\n"
                "Candidate Core Skills: {candidate_skills}\n\n"
                "Candidate CV:\n{cv_text}\n\n"
                "Target Job Title: {job_title}\n"
                "Job URL: {job_url}\n"
                "Job Details / Description:\n{job_content}\n\n"
                "Cover letter rules:\n"
                "- Write 3-4 focused paragraphs tailored to this specific job posting and company.\n"
                "- Explicitly connect at least 2 specific requirements/responsibilities in Job Details to matching experience in the CV.\n"
                "- Note any skill gaps honestly in match_reasoning without fabricating fit.\n"
                "- Do not use bracketed placeholders like [Company Name] or [Your Name].",
            ),
        ]
    )

    chain = prompt | structured_llm
    return chain.invoke(
        {
            "candidate_name": candidate_name,
            "candidate_skills": candidate_skills or "Extract from CV",
            "cv_text": cv_text[:8000],
            "job_title": job_title,
            "job_url": job_url,
            "job_content": (
                job_content
                or "No detailed job description snippet available; tailor to the job title and URL context."
            )[:4000],
        }
    )