---
layout: ../../layouts/BaseLayout.astro
title: Resume
---
# Eric Aguayo

**Headline:** Senior Solutions & Implementation Engineer
**Location:** Quito, Pichincha - Ecuador | **Phone:** +593983337611
**Email:** [me@ericmaster.ninja](mailto:me@ericmaster.ninja)
**Website:** [ericmaster.ninja](https://ericmaster.ninja)
**GitHub:** [github.com/ericmaster](https://github.com/ericmaster)
**LinkedIn:** [linkedin.com/in/eric-aguayo](https://www.linkedin.com/in/eric-aguayo/)
**Drupal.org:** [drupal.org/u/ericmaster](https://www.drupal.org/u/ericmaster)

---

## Professional Summary

Senior Solutions & Implementation Engineer with 15+ years of full-stack and platform delivery, enterprise integrations, and cloud infrastructure for media, financial, education, government, and enterprise clients. Combines hands-on depth in Drupal 11/CMS migrations, TypeScript/Cloudflare serverless architectures, AWS, and DevOps automation with client discovery, cross-functional leadership, and concrete delivery and business outcomes. Recent work includes production RAG systems, agentic SDLC tooling (`agent-fabric`, `skills-manager`, `artifacts-manager`), bilingual PII masking, and Zero Trust edge platforms; AI is a differentiator applied when it improves delivery, not a prerequisite for target roles.

---

## Technical Skills

- **Solutions Architecture & CMS:** Solution Design, Implementation, Integrations, Enterprise Architecture, Drupal 7/8/9/10/11, Drupal Migrations, Decoupled / Headless CMS, Multilingual Multisite, Acquia / Pantheon, WordPress, Decap CMS
- **Backend & Full-Stack Engineering:** TypeScript, JavaScript, Node.js, Hono, PHP 8.x, Symfony, Laravel, Python, FastAPI, Django, Go, React, Next.js, Svelte / SvelteKit, Astro, REST / GraphQL APIs
- **Cloud, Edge & Serverless:** Cloudflare Workers, Durable Objects, Workers KV / D1 / R2, Vectorize, AI Gateway / AI Search, Workers AI, Cloudflare Zero Trust / Access / Tunnels, AWS Lambda, EC2 / VPC / S3 / RDS / DynamoDB, API Gateway, Serverless Framework
- **DevOps, Infrastructure & Security:** Platform Delivery, Docker / Docker Compose, Kubernetes (EKS & Self-hosted), Terraform (IaC), Ansible, GitHub Actions, GitLab CI, GitOps (ArgoCD / Flux), Proxmox VE / LXC, Nginx Hardening, Infisical Secrets Management, Linux / Bash, SSO / OIDC / Fail-Closed Auth
- **Databases, Search & Caching:** PostgreSQL, JSONB, pgvector / pg_trgm, MySQL / MariaDB, SQLite / D1, MongoDB, Redis, Memcached, Apache Solr
- **Testing, Delivery & Agile:** Playwright (E2E Testing), Unit & Integration Testing, Git / GitFlow, Scrum / Kanban, Client Discovery, Technical Roadmaps, Cross-Functional Leadership, Code & Adversarial Review
- **AI Engineering & Agentic Systems:** Production RAG Architectures, Retrieval Evaluation Benchmarks, Agentic SDLC Workflows, Multi-Agent Orchestration (Supervisor-Worker), MCP (Model Context Protocol), Vercel AI SDK, Google Gen AI SDK (`@google/genai`), Cloudflare Agents SDK, OpenAI / Anthropic SDKs, AWS Bedrock, LiteLLM / OpenRouter, Generative UI Protocols (A2UI), Prompt Engineering, PyTorch / TensorFlow
- **AI Governance, Privacy & Tooling:** LLM Hallucination Auditing, Deterministic Guardrails, PII Masking (Presidio / spaCy), GLiNER Zero-Shot Classification, LOPDP / Consent Governance, Human-in-the-Loop Controls, Spec-Driven & Agentic Development, Claude Code, Codex, Antigravity, OpenCode, Cursor
- **Structured Data & AI Discoverability (AEO/GEO):** JSON-LD, Schema.org, `llms.txt`, JSON Resume, Entity Authority, Knowledge Graph Optimization, Answer Engine Optimization (AEO), Generative Engine Optimization (GEO)

---

## Work Experience

### Director of Applied AI · Nimblersoft
_Feb 2025 – Present · Quito, Ecuador_
Directing applied AI engineering, enterprise platform delivery, and client solution implementation across institutional and product initiatives.
- Built portable agentic SDLC and AI governance tooling (`agent-fabric` in Go, `skills-manager` in TypeScript, `artifacts-manager` in SvelteKit, `nestlab-kit`) standardizing multi-harness workflows, patch lifecycles, and human review across engineering teams.
- Engineered bilingual (EN/ES) PII masking (`pii-masking`: Python/FastAPI, Microsoft Presidio, spaCy with Ecuadorian/financial recognizers) and CPU-native classification (`gliner-decide-api`) on isolated Proxmox LXC behind Cloudflare Zero Trust Access.
- Architected Drupal 11 institutional platforms: MIT / Gobierno Electrónico del Ecuador (`gobec_platform`, PostgreSQL 16 `pg_trgm`, DDEV, parallel worktree automation in `gobec-ops`) and Cooperativa San Cristóbal redesign (PHP 8.4, `pgvector`, Docker Compose dev/UAT, Nginx hardening and failover).
- Built Cloudflare Serverless solutions (Workers, Durable Objects, D1, R2, Vectorize, AI Gateway, Vercel AI SDK, Agents SDK): NimblerCRM (LOPDP export, MCP API) and Papá Noel te Escribe.
- Developed Teleconsulta (multi-instance telehealth MVP verified on synthetic data, MSP AM 00044-2025 consent governance) and Nimblerbot V2 (P1 bot builder, deterministic sandbox, epoch-fenced takeover, linear-time secret redaction).
- Automated CI/CD and DataOps/MLOps pipelines (GitHub Actions, GitLab CI) across AWS (Lambda, EC2, RDS, DynamoDB, S3, Bedrock) and self-hosted Proxmox VE/Docker/Infisical infrastructure while keeping teams accountable for customer-facing outcomes.

### Senior AI Software Engineer & Agentic Systems Consultant · Independent Developer / Contractor
_Feb 2025 – Present · Quito, Ecuador_
Designing and implementing production AI integrations, CMS migrations, and automation solutions tied to client discovery and business outcomes.
- Built and tuned enterprise RAG architectures and generative UI protocols for Paftesting/Velir CMS-migration consultancy, establishing ground-truth retrieval benchmarks, chunking optimization, and LLM hallucination audits; contributed Drupal engineering for institutional clients including `cogr.edu`.
- Built **Job Posts** (Cloudflare Workers, D1, Cron, `@google/genai`) to ingest and score job listings against a structured profile using fail-closed auth, host allowlisting, and disabled tool calling.
- Shipped **Yachak** (Workers AI Whisper word-timestamp analytics with Cloudflare Access RS256 JWT verification), **SERCOP Monitor** (Python/Playwright procurement monitoring with evidence-based rubric scoring), and **meli.run** (React/Next.js, Decap CMS, GitHub Actions).
- Implemented Schema.org JSON-LD entity markup and `llms.txt` discoverability across client web properties to improve structured search and answer-engine accuracy.

### Senior Web Developer · REDSpace
_Feb 2021 – Feb 2025 · Halifax, Canada_
Delivered high-performance full-stack web platforms and cloud integrations for global media and enterprise utility brands.
- **bleacherreport.com** – Engineered Drupal GraphQL backend, full-stack features, and analytics library integrations for a 50M+ MAU sports platform with E2E-tested releases and cross-team coordination.
- **nypost.com (AdTech)** – Built bid-optimization and real-time bidding services, consolidating first-party and third-party libraries alongside LiveRamp identity resolution with privacy by design.
- **la.sonychannel.com** – Led migration from legacy Drupal to a decoupled full-stack architecture with Schema.org structured data optimization.
- **Enterprise Integrations** – Implemented SSO/identity platforms (LoginRadius) and serverless AWS Lambda backends for high-traffic utility portals including `nspower.ca`.

### Senior Drupal Developer · Taoti
_Feb 2020 – Feb 2021 · United States_
Delivered full-stack Drupal platforms for government, healthcare, and NGO clients with focus on complex migrations and structured data.
- **wsscwater.com** – Architected and launched a responsive Drupal platform serving 1M+ users with complex data migration and Schema.org markup improving search entity coverage.
- **lmi.org** – Refactored a tightly coupled frontend into a decoupled, maintainable architecture, improving page performance and search crawlability.
- **hfsa.org** – Engineered an events content system with JSON-LD structured data, improving structured-data event discoverability in search engines.
- **inee.org** – Orchestrated multilingual search via Apache Solr, enabling structured content retrieval across 5 languages.

### Co-Founder & Software Architect · Nimblersoft
_Jan 2014 – Feb 2020 · Quito, Ecuador_
Architected and led enterprise CMS and web platforms for US and LATAM clients from discovery through deployment.
- Engineered automated editorial and content-discovery pipelines that reduced content production time by 25%.
- Implemented Schema.org structured data across 15+ client properties, establishing entity authority and search visibility frameworks.
- **usfq.edu.ec** – Led Digital Marketing web development team to redesign the institutional Drupal platform on high-availability infrastructure with Schema.org entity graphs.
- **help.blackboard.com** – Architected a scalable Drupal migration with a semi-autonomous multilingual translation workflow covering 10+ languages.

### Drupal Lead Developer · Devsu
_Feb 2011 – Dec 2013 · Quito, Ecuador_
- Trained developers in Git workflows, PHP best practices, and modular CMS architecture.
- Built and maintained client Drupal platforms including `cotopaxi.k12.ec` and `quicentro.com.ec`.

### Java/PHP Developer · Oshyn Inc.
_May 2008 – Jul 2010 · Quito, Ecuador_
- Developed backend features and integrations for client sites including `eamobile.com` and `icon4x4.com`.

---

## Selected Projects

- **[agent-fabric](https://github.com/ericmaster/agent-fabric)** (2025 – 2026) – Go CLI installing 12 portable agent workflows across Claude Code, Codex, Antigravity CLI, OpenCode, Kilo, and Pi with manifest-tracked ownership.
- **[skills-manager](https://github.com/ericmaster/skills-manager)** (2025 – 2026) – TypeScript SSOT agent skill registry managing multi-agent symlinks and survivable unified-diff patches with 3-way conflict resolution.
- **[artifacts-manager](https://github.com/ericmaster/artifacts-manager)** (2025 – 2026) – SvelteKit/Node multi-project viewer and review hub for interactive HTML and Markdown agent-generated artifacts.
- **[PII Masking & Zero Trust Demo](https://pii-demo.ericmaster.ninja)** (2026) – Bilingual (EN/ES) PII redaction microservice (FastAPI, Microsoft Presidio, spaCy) with Ecuadorian/financial recognizers and Cloudflare Workers interactive demo.
- **[informa-t](https://informa-t.nimblersoft.com/)** (Aug 2026) – MediaHack II hackathon prototype for AI-assisted electoral evidence tracing and structured fact-checking for journalists.

---

## Education

**Master in Artificial Intelligence** · _Jan 2026 · 4.00/4.00 GPA_
Universidad San Francisco de Quito

**B.S. / Engineering in Systems Engineering and Mathematics** · _2008 · 3.91/4.00 GPA_
Universidad San Francisco de Quito

---

## Certifications

**Certified Developer** · Acquia · _2015_

---

## Languages

Spanish (Native) · English (Advanced – Full Professional) · French (Basic)

---

## Leadership & Community

- Participant, Hackathon MediaHack II (Aug 2026, Quito, Ecuador)
- Speaker – OpenClaw AI Agents Workshop, [FLISOL 2026](https://github.com/ericmaster/taller-openclaw) (Apr 2026, Quito, Ecuador)
- Participant, SALA AI 2026 (Mar 2026, Quito, Ecuador)
- Participant, Hackathon Conecta Impacto (Feb 2026, Quito, Ecuador)
- Speaker, FLISOL 2025 (2025, Quito, Ecuador)
- Sponsor, DrupalCamp & PHP Day Quito (2017)
- Speaker, DrupalCamp Costa Rica (2016) & DrupalCamp Chile (2015)
- Mentor, DrupalCon Latin America (2015)
- Co-Organizer, DrupalCamp 2014 (Guayaquil, Ecuador)
