FROM node:22-bookworm-slim AS geometry
FROM python:3.12-slim-trixie
COPY --from=geometry /usr/local/bin/node /usr/local/bin/node
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* && node --version
WORKDIR /app
COPY backend/v2/requirements.txt /app/backend/v2/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/v2/requirements.txt
COPY backend/__init__.py /app/backend/__init__.py
COPY backend/v2 /app/backend/v2
COPY tools/wardrobe_review /app/tools/wardrobe_review
# Only label the disposable review build. The planner modules are unmodified.
RUN sed -i 's/СТУДИЯ МЕБЕЛИ/ТЕСТОВЫЙ СТЕНД/g' /app/backend/v2/cabinet_assets/constructor-next.html
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 MF_EMAIL_PROVIDER=fake
USER 10001
EXPOSE 8000
CMD ["python","-m","tools.wardrobe_review.app"]
