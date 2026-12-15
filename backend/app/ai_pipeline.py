import os
from typing import List, Dict
from pydantic import BaseModel, Field
from langchain_community.utilities import DuckDuckGoSearchAPIWrapper
from langchain_ollama import ChatOllama
from ddgs import DDGS
from dotenv import load_dotenv

from langchain_core.prompts import ChatPromptTemplate


class JobAnalysisOutput(BaseModel):
    company_name: str = Field(description="Hiring company name")
    recruiter_email: str = Field(
        description="Recruiter or careers email from posting, or 'careers@example.com' if none found"
    )
    match_score: float = Field(description="Candidate-to-job fit score from 0 to 100")
    match_reasoning: str = Field(description="Concise explanation of matching skills and gaps")
    email_subject: str = Field(description="Clear, tailored job application email subject")
    email_body: str = Field(description="Personalized application email grounded in the candidate's CV")

load_dotenv()
def get_llm() -> ChatOllama:
    return ChatOllama(
        model=os.getenv("OLLAMA_MODEL", "qwen2.5:3b"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0,
        reasoning=False,
    )

def search_recent_jobs(job_title: str, skills: str, location: str) -> List[Dict]:
    queries = [
        f"{job_title} jobs in {location}".strip(),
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
) -> JobAnalysisOutput:
    structured_llm = get_llm().with_structured_output(JobAnalysisOutput)

    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                "You are an assistant that compares a candidate's CV against a job posting, "
                "scores fit from 0 to 100, extracts any contact email if present, and drafts "
                "a concise, tailored application email. Only state skills and experience that "
                "appear in the provided CV.",
            ),
            (
                "human",
                "Candidate: {candidate_name}\n\n"
                "CV:\n{cv_text}\n\n"
                "Job Title: {job_title}\n"
                "Job URL: {job_url}\n"
                "Job Details:\n{job_content}",
            ),
        ]
    )

    chain = prompt | structured_llm
    return chain.invoke(
        {
            "candidate_name": candidate_name,
            "cv_text": cv_text[:8000],
            "job_title": job_title,
            "job_url": job_url,
            "job_content": job_content[:4000],
        }
    )       