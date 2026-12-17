import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.application import MIMEApplication


def send_application_email_with_cv(
    to_email: str,
    subject: str,
    body: str,
    cv_file_path: str,
    cover_letter: str = "",
) -> str:
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER")
    smtp_password = os.getenv("SMTP_PASSWORD")

    if not smtp_user or not smtp_password:
        raise ValueError("SMTP_USER and SMTP_PASSWORD must be set in .env")

    message = MIMEMultipart()
    message["From"] = smtp_user
    message["To"] = to_email
    message["Subject"] = subject
    message.attach(MIMEText(body, "plain"))

    if os.path.exists(cv_file_path):
        with open(cv_file_path, "rb") as f:
            pdf_part = MIMEApplication(f.read(), _subtype="pdf")
            pdf_part.add_header(
                "Content-Disposition",
                "attachment",
                filename=os.path.basename(cv_file_path),
            )
            message.attach(pdf_part)

    if cover_letter and cover_letter.strip():
        cl_part = MIMEText(cover_letter.strip(), "plain", "utf-8")
        cl_part.add_header(
            "Content-Disposition",
            "attachment",
            filename="cover_letter.txt",
        )
        message.attach(cl_part)

    with smtplib.SMTP(smtp_host, smtp_port) as server:
        server.starttls()
        server.login(smtp_user, smtp_password)
        server.send_message(message)

    return "SENT_VIA_SMTP"