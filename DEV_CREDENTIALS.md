# Development-Only Login Credentials

> **WARNING**: These fictional accounts and credentials exist strictly for local development and evaluation (`npm run seed`). The seed script refuses to execute when `NODE_ENV=production`.

Shared development password for all seeded accounts: `CcDevUser!2026`

| Account Type | Email | Name | Purpose |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@cc.dev` | Rajeshwar Iyer | User & trainer approvals, Competency Mapping, Trainer Recruitment, SLA settings, Issue Escalations, read-only Opportunity Hub |
| **COURSE_CREATOR** | `dr.sanjay.mehta@cc.dev` | Dr. Sanjay Mehta | Owns `IMD-101` & `IMD-099`, approves/rejects Mentor proposals, sets gate passing criteria & certificate mode |
| **COURSE_CREATOR** | `dr.kavita.rao@cc.dev` | Dr. Kavita Rao | Owns `IMD-204` (`EXTERNAL_UPLOAD` certificate mode) |
| **COURSE_MENTOR** | `prof.vikram.singh@cc.dev` | Prof. Vikram Singh | Assigned Mentor for `IMD-101` (has a Draft module & pending proposal) |
| **COURSE_MENTOR** | `dr.neha.joshi@cc.dev` | Dr. Neha Joshi | Assigned Mentor for `IMD-204` |
| **COURSE_MENTOR** | `sunil.bhat@cc.dev` | Sunil Bhat | Pending / ineligible trainer profile (for testing deterministic Competency Mapping) |
| **OPPORTUNITY_CURATOR** | `rita.sharma@cc.dev` | Rita Sharma | Shared Opportunity Hub management (create/edit/archive any entry) |
| **OPPORTUNITY_CURATOR** | `kiran.desai@cc.dev` | Kiran Desai | Second Curator to verify shared cross-curator editing |
| **TRAINEE** | `ananya.verma@cc.dev` | Ananya Verma | Enrolled in `IMD-101` (Module 1 completed) & `IMD-099` (verified certificate `CC2026A7F49E12B8D301C58E4409F1AB`) |
| **TRAINEE** | `rohan.kulkarni@cc.dev` | Rohan Kulkarni | Enrolled in `IMD-101` & `IMD-204`; original reporter awaiting vote on `iss_vote_2` |
