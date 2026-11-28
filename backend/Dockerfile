FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV CAMPUS_DB_PATH=/data/campuscravings.sqlite3

WORKDIR /app
RUN mkdir -p /app/backend /data
COPY server.py /app/backend/server.py

CMD ["python", "/app/backend/server.py"]
