# Development-Only Login Credentials

> **WARNING**: These fictional accounts and credentials exist strictly for local development and evaluation (`npm run seed`). The seed script refuses to execute when `NODE_ENV=production`. Never display these accounts or credentials on public sign-in pages.

Shared development password for all seeded accounts: `CcDevUser!2026`

## Administrators (`ADMIN`)
| Email | Name | Purpose |
| :--- | :--- | :--- |
| `admin@cc.dev` | Rajeshwar Iyer | Primary Admin — trainer approvals, unified Competency & Recruitment, SLA settings, Issue Escalations, read-only Opportunity Hub & Trainer Libraries |
| `ops.admin@cc.dev` | Nandini Kulkarni | Secondary Operations Admin |

## Course Creators (`COURSE_CREATOR`)
| Email | Name | Status | Notes |
| :--- | :--- | :--- | :--- |
| `dr.sanjay.mehta@cc.dev` | Dr. Sanjay Mehta | APPROVED | Eligible for Creator baseline; owns `IMD-101`, `IMD-099`, `IMD-401`; populated Trainer Library |
| `dr.kavita.rao@cc.dev` | Dr. Kavita Rao | APPROVED | Eligible for Creator baseline; owns `IMD-204` (`EXTERNAL_UPLOAD`); populated Trainer Library |
| `dr.ashok.nair@cc.dev` | Dr. Ashok Nair | APPROVED | Eligible for Creator baseline & radar faculty pool; owns `IMD-302`; populated Trainer Library |
| `pooja.menon@cc.dev` | Pooja Menon | APPROVED | **Ineligible** for Creator baseline (missing NWP & PhD); populated Trainer Library for Admin inspection |

## Course Mentors (`COURSE_MENTOR`)
| Email | Name | Status | Notes |
| :--- | :--- | :--- | :--- |
| `prof.vikram.singh@cc.dev` | Prof. Vikram Singh | APPROVED | Assigned Mentor for `IMD-101` & `IMD-401`; populated Trainer Library |
| `dr.neha.joshi@cc.dev` | Dr. Neha Joshi | APPROVED | Assigned Mentor for `IMD-204`; populated Trainer Library |
| `sunil.bhat@cc.dev` | Sunil Bhat | PENDING | **Ineligible** for Mentor baseline; populated Trainer Library |
| `dr.rakesh.gupta@cc.dev` | Dr. Rakesh Gupta | APPROVED | Eligible for Mentor baseline & radar pool; assigned to `IMD-302`; populated Trainer Library |
| `smita.deshmukh@cc.dev` | Smita Deshmukh | PENDING | **Eligible** by criteria, **pending** Admin approval (demonstrates approval gate); populated Trainer Library |
| `arvind.kumar@cc.dev` | Arvind Kumar | APPROVED | **Ineligible** for Mentor baseline; populated Trainer Library for Admin inspection |

## Opportunity Curators (`OPPORTUNITY_CURATOR`)
| Email | Name | Purpose |
| :--- | :--- | :--- |
| `rita.sharma@cc.dev` | Rita Sharma | Shared Opportunity Hub management |
| `kiran.desai@cc.dev` | Kiran Desai | Cross-curator shared editing |
| `suresh.menon@cc.dev` | Suresh Menon | Third Curator for expanded listings |

## Trainees (`TRAINEE`)
| Email | Name | Notes |
| :--- | :--- | :--- |
| `ananya.verma@cc.dev` | Ananya Verma | Enrolled in `IMD-101`, `IMD-302`, `IMD-099` (verified cert `CC2026A7F49E12B8D301C58E4409F1AB`); reporter on `iss_wait24h_5` & `iss_readdressal_4` |
| `rohan.kulkarni@cc.dev` | Rohan Kulkarni | Enrolled in `IMD-101`, `IMD-204`, `IMD-302`; reporter awaiting vote on `iss_vote_2` |
| `priya.nair@cc.dev` | Priya Nair | Enrolled in `IMD-101` |
| `dev.patel@cc.dev` | Dev Patel | Enrolled in `IMD-101` |
| `meera.iyer@cc.dev` | Meera Iyer | Enrolled in `IMD-101` |
| `arjun.das@cc.dev` | Arjun Das | Enrolled in `IMD-101` |
| `shruti.kulkarni@cc.dev` | Shruti Kulkarni | Enrolled in `IMD-101`, `IMD-401` |
| `manish.tiwari@cc.dev` | Manish Tiwari | Enrolled in `IMD-101`, `IMD-302` |
| `divya.sharma@cc.dev` | Divya Sharma | Enrolled in `IMD-401` |
| `karthik.reddy@cc.dev` | Karthik Reddy | Enrolled in `IMD-302` |

## Additional `dev_v3` Accounts & Scenarios
| Email | Role | Name | Notes |
| :--- | :--- | :--- | :--- |
| `governance.admin@cc.dev` | `ADMIN` | Anirudh Deshpande | Governance Admin |
| `dr.deepak.verma@cc.dev` | `COURSE_CREATOR` | Dr. Deepak Verma | **PENDING** approval with populated Trainer Library |
| `varun.malhotra@cc.dev` | `OPPORTUNITY_CURATOR` | Varun Malhotra | Manages active & archived Opportunity Hub listings |
| `nisha.rao@cc.dev` | `TRAINEE` | Nisha Rao | Enrolled in `IMD-101` & `IMD-204` |
| `siddharth.joshi@cc.dev` | `TRAINEE` | Siddharth Joshi | Enrolled in `IMD-302` & `IMD-401` |

### Key `dev_v3` Records
- **Live Classes:** `mtg_v3_live` (LIVE_NOW in `IMD-101`), upcoming classes across `IMD-204`, `IMD-302`, `IMD-401`, past completed sessions (`mtg_v3_past_1`, `mtg_v3_past_2`), and cancelled session (`mtg_v3_canc_1`). Demo links point to `https://meet.jit.si/...`.
- **Courses:** `IMD-501` (`DRAFT`), `IMD-101` / `IMD-204` / `IMD-302` / `IMD-401` (`PUBLISHED`), `IMD-099` (`ARCHIVED`).
- **Certificates:** `CC2026A7F49E12B8D301C58E4409F1AB` (`VALID`, `AUTO`), `CC2026B8D1E4F902A7C5E3198201BCDE` (`REISSUED`, `AUTO`), `CC2026C4A92F01B7D8E234561098FEDC` (`REVOKED`, `AUTO`), `CC2026D7F51A88C3B9E447123045ABCD` (`VALID`, `EXTERNAL_UPLOAD`).
- **Proposals:** `prop_v3_1` (`PENDING` edit in `IMD-101`), `prop_v3_2` (`REJECTED` removal in `IMD-204` with feedback).
- **AI Doubt Solver:** Curated `NOTE`, `FAQ`, and `GLOSSARY` entries across `IMD-101`, `IMD-204`, `IMD-302`, and `IMD-401`.

