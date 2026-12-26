FROM node:22-bookworm-slim AS geometry
FROM geometry AS planner
WORKDIR /build
COPY scripts/planner/package*.json scripts/planner/
RUN npm ci --prefix scripts/planner --ignore-scripts --no-audit --no-fund
COPY scripts/planner/build.mjs scripts/planner/
COPY backend/v2/cabinet_assets backend/v2/cabinet_assets
RUN node scripts/planner/build.mjs /build/output

FROM postgres:18-trixie AS pgtools
FROM python:3.12-slim-trixie
COPY --from=geometry /usr/local/bin/node /usr/local/bin/node
# Matching pg_dump/pg_restore major for the existing staging Postgres 18, not a DB server.
COPY --from=pgtools /usr/lib/postgresql/18/bin/pg_dump /usr/local/bin/pg_dump
COPY --from=pgtools /usr/lib/postgresql/18/bin/pg_restore /usr/local/bin/pg_restore
COPY --from=pgtools /usr/lib/x86_64-linux-gnu/libpq.so.5* /usr/lib/x86_64-linux-gnu/
RUN apt-get update && apt-get install -y --no-install-recommends age libstdc++6 liblz4-1 libzstd1 libgssapi-krb5-2 libldap2 libsasl2-2 \
    && rm -rf /var/lib/apt/lists/* && pg_dump --version && pg_restore --version && node --version && age --version
WORKDIR /app
COPY backend/v2/requirements.txt /app/backend/v2/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/v2/requirements.txt
COPY backend/__init__.py /app/backend/__init__.py
COPY backend/v2 /app/backend/v2
COPY agent /app/agent
# Package exact native sources once during the image build.
RUN python -m backend.v2.modern_archive
COPY --from=planner /build/output /app/backend/v2/planner_build
# No v9, legacy Bridge, frontend exporters, public files, or default users.
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["python","-m","backend.v2.serve"]
