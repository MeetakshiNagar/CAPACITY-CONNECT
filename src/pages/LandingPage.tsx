import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Layers,
  Menu,
  Scale,
  Search,
  ShieldCheck,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, roleHomePath } from '../lib/api';
import { ResilientImage } from '../components/SharedUI';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface PublicCourse {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  banner_url: string | null;
  published_module_count: number;
  enrollment_count: number;
}

const CAPABILITIES = [
  {
    icon: Layers,
    num: '01',
    title: 'Creator & Mentor Separation',
    body: 'Creators govern course identity, gate passing criteria, and certificate modes. Mentors author modules in draft, explicitly publish them, and submit restricted edits for Creator approval.',
  },
  {
    icon: ClipboardCheck,
    num: '02',
    title: 'Version-Safe Assessments',
    body: 'Timed full-screen MCQ tests auto-submit on expiry and compute per-question cohort comparisons (Average ±5 pp and Top 1% including ties) using live Recharts analytics.',
  },
  {
    icon: Scale,
    num: '03',
    title: 'Competency & Recruitment',
    body: 'Unified workflow keeping criteria mapping and course recruitment distinct. Deterministic Skills AND Qualifications evaluation with eligibility filters, missing-criteria explanations, and read-only Trainer Library review.',
  },
  {
    icon: Clock,
    num: '04',
    title: 'SLA-Tracked Issue Resolution',
    body: 'Item-level issue reporting with volume-based severity, SLA monitoring, corrective actions, and exact integer rational Yes/No voting protected by a 24-hour readdressal waiting period.',
  },
  {
    icon: Award,
    num: '05',
    title: 'Verified Certificates',
    body: 'Downloadable AUTO PDF certificates with embedded QR verification hashes alongside EXTERNAL_UPLOAD faculty-assigned credentials. Existing certificates remain preserved on mode change.',
  },
  {
    icon: WifiOff,
    num: '06',
    title: 'Offline-Ready Learning',
    body: 'Service Worker and IndexedDB store authorized syllabus notes for field study and queue assessment attempts safely with server-issued token conflict detection.',
  },
];

const ROLES = [
  {
    icon: GraduationCap,
    role: 'Trainee',
    accent: 'text-[#52796F]',
    desc: 'Browse published courses, enroll immediately, study modules & offline notes, take timed tests, use the local course assistant, report issues, bookmark opportunities, and download verified certificates.',
  },
  {
    icon: BookOpen,
    role: 'Course Creator',
    accent: 'text-[#2F3E46]',
    desc: 'Create courses, assign Mentors, configure gate passing criteria and certificate modes, edit published module metadata, approve/reject Mentor modification proposals, and monitor performance.',
  },
  {
    icon: Users,
    role: 'Course Mentor',
    accent: 'text-[#C05621]',
    desc: 'Author draft modules, add videos, materials, exercises, tests, and simulations, reorder and explicitly publish modules, update deadlines, propose edits for Creator approval, and host doubt sessions.',
  },
  {
    icon: CheckCircle2,
    role: 'Opportunity Curator',
    accent: 'text-[#52796F]',
    desc: 'Shared collaborative workspace to publish, edit, and archive verified Contests, Examinations, and Scholarships across the Opportunity Hub.',
  },
  {
    icon: ShieldCheck,
    role: 'Administrator',
    accent: 'text-[#2F3E46]',
    desc: 'Approve trainer accounts, run unified Competency Mapping & Trainer Recruitment, inspect Trainer Libraries read-only, configure SLA thresholds and escalations, and monitor platform health.',
  },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [certHash, setCertHash] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    apiFetch<{ courses: PublicCourse[] }>('/api/courses/public')
      .then((d) => setCourses(d.courses))
      .catch(() => setCourses([]));
  }, []);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = certHash.trim();
    if (cleaned) navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#1F2937]">
      {/* Strict 3-Zone Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E3E0D8] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-6 px-5 sm:px-6">
          <Link to="/" className="flex flex-col leading-none shrink-0">
            <span className="font-display text-base font-bold tracking-tight text-[#2F3E46] whitespace-nowrap">
              CAPACITY CONNECT
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-[#52796F] whitespace-nowrap">
              One Nation, One Education
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6B7280]">
            <a href="#capabilities" className="hover:text-[#2F3E46] transition-colors whitespace-nowrap shrink-0">Capabilities</a>
            <a href="#courses" className="hover:text-[#2F3E46] transition-colors whitespace-nowrap shrink-0">Courses</a>
            <a href="#roles" className="hover:text-[#2F3E46] transition-colors whitespace-nowrap shrink-0">User Groups</a>
            <a href="#verify" className="hover:text-[#2F3E46] transition-colors whitespace-nowrap shrink-0">Verify Certificate</a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <Link
                to={roleHomePath(user.role)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#1F2937] transition-colors whitespace-nowrap"
              >
                Open Workspace
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217] transition-colors whitespace-nowrap"
              >
                Sign In
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex md:hidden items-center justify-center rounded-md border border-[#E3E0D8] p-2 text-[#2F3E46]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3E0D8] bg-white px-5 py-3 flex flex-col gap-2 text-sm font-medium text-[#2F3E46]">
            <a href="#capabilities" onClick={() => setMobileMenuOpen(false)} className="py-1.5">Capabilities</a>
            <a href="#courses" onClick={() => setMobileMenuOpen(false)} className="py-1.5">Courses</a>
            <a href="#roles" onClick={() => setMobileMenuOpen(false)} className="py-1.5">User Groups</a>
            <a href="#verify" onClick={() => setMobileMenuOpen(false)} className="py-1.5">Verify Certificate</a>
          </div>
        )}
      </header>

      {/* Hero Band */}
      <section className="bg-[#F9F8F6] border-b border-[#E3E0D8]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-6 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#52796F]">
                <span className="h-px w-6 bg-[#C05621]" aria-hidden="true" />
                One Nation, One Education
              </div>

              <h1 className="font-display text-[clamp(2.2rem,4.2vw,3.55rem)] font-bold leading-[1.08] tracking-tight text-[#2F3E46] text-balance">
                Structured capacity building built on verifiable academic governance.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#6B7280]">
                CAPACITY CONNECT unites trainees, course creators, course mentors, opportunity curators, and administrators on a single platform—combining disciplined course workflows, gate assessments, deterministic competency mapping, SLA-tracked issue resolution, and public certificate verification.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? roleHomePath(user.role) : '/register'}
                  className="inline-flex items-center gap-2 rounded-md bg-[#C05621] px-6 py-3 text-sm font-medium text-white hover:bg-[#9C4217] transition-colors whitespace-nowrap shadow-xs"
                >
                  {user ? 'Go to Dashboard' : 'Get Started'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#courses"
                  className="inline-flex items-center rounded-md border border-[#D4CFC4] bg-white px-5 py-3 text-sm font-medium text-[#2F3E46] hover:bg-[#F2F0EC] transition-colors whitespace-nowrap"
                >
                  Browse Published Courses
                </a>
                <PWAInstallButton />
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[#6B7280]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#52796F]" />
                  Immediate trainee enrollment
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#52796F]" />
                  Offline syllabus cache (PWA)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#52796F]" />
                  QR-verified certificates
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-xl border border-[#E3E0D8] bg-white shadow-sm">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#E9F0EE]">
                  <ResilientImage
                    src="/src/assets/images/hero_capacity_connect_1798133612501.jpg"
                    alt="Educators and trainees collaborating around meteorological charts"
                    className="h-full w-full object-cover"
                    fallbackLabel="CAPACITY CONNECT Learning Workspace"
                  />
                </div>
                <div className="grid grid-cols-3 divide-x divide-[#E3E0D8] border-t border-[#E3E0D8] bg-white px-2 py-3.5 text-center">
                  <div>
                    <p className="font-mono-num text-lg font-semibold text-[#2F3E46]">5</p>
                    <p className="text-[11px] text-[#6B7280]">Single-Role Spaces</p>
                  </div>
                  <div>
                    <p className="font-mono-num text-lg font-semibold text-[#2F3E46]">{courses.length || '4'}</p>
                    <p className="text-[11px] text-[#6B7280]">Live Courses</p>
                  </div>
                  <div>
                    <p className="font-mono-num text-lg font-semibold text-[#52796F]">24h</p>
                    <p className="text-[11px] text-[#6B7280]">Readdressal Gate</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities Band */}
      <section id="capabilities" className="bg-white border-b border-[#E3E0D8]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-6 py-16 lg:py-20">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C05621]">Architecture & Governance</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#2F3E46]">
              Core Platform Capabilities
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Every module shares a single relational backend, unified notification center, and strict server-side authorization rules.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.num}
                  className="group rounded-xl border border-[#E3E0D8] bg-[#F9F8F6]/60 p-6 hover:border-[#2F3E46]/30 hover:bg-white transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2F3E46]/8 text-[#2F3E46] group-hover:bg-[#2F3E46] group-hover:text-white transition-colors">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono-num text-xs font-medium text-[#C05621]">{cap.num}</span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-[#1F2937]">{cap.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">{cap.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Published Courses Band */}
      <section id="courses" className="bg-[#F9F8F6] border-b border-[#E3E0D8]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-6 py-16 lg:py-20">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#52796F]">Public Catalogue</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#2F3E46]">
                Published Courses
              </h2>
              <p className="mt-2 text-sm text-[#6B7280]">
                Public overview of active training programmes. Internal modules, videos, assessments, and simulations unlock immediately upon Trainee enrollment.
              </p>
            </div>
            <Link
              to={user ? roleHomePath(user.role) : '/register'}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C05621] hover:underline whitespace-nowrap"
            >
              {user ? 'Open My Workspace' : 'Enroll as a Trainee'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {courses.length === 0 ? (
            <div className="rounded-xl border border-[#E3E0D8] bg-white p-10 text-center text-sm text-[#6B7280]">
              Published courses will appear here as soon as they are available.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {courses.map((c) => (
                <div
                  key={c.id}
                  className="group overflow-hidden rounded-xl border border-[#E3E0D8] bg-white flex flex-col hover:border-[#2F3E46]/35 hover:shadow-sm transition-all"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#E9F0EE]">
                    <ResilientImage
                      src={c.banner_url}
                      alt={c.title}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      fallbackLabel={c.code}
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-num text-[#6B7280]">
                      <span className="font-semibold text-[#52796F]">{c.code}</span>
                      <span>{c.category} · {c.difficulty}</span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-semibold text-[#1F2937] leading-snug">
                      {c.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#6B7280] line-clamp-2 flex-1">
                      {c.description || 'Structured competency-based training programme with gate assessments.'}
                    </p>
                    <div className="mt-5 flex items-center justify-between border-t border-[#E3E0D8] pt-4 text-xs text-[#6B7280]">
                      <span className="font-mono-num tabular-nums">
                        {c.published_module_count} modules · {c.enrollment_count} enrolled
                      </span>
                      <Link
                        to={`/courses/${c.id}`}
                        className="inline-flex items-center gap-1 font-medium text-[#2F3E46] hover:text-[#C05621] transition-colors"
                      >
                        View Details <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Five Distinct User Groups Band */}
      <section id="roles" className="bg-white border-b border-[#E3E0D8]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C05621]">Role Boundaries</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#2F3E46]">
                Five Distinct Account Types
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
                Every account holds exactly one permanent role with dedicated navigation and backend-enforced permissions. Multi-role accounts and role switching are strictly prohibited.
              </p>
              <div className="mt-6 overflow-hidden rounded-xl border border-[#E3E0D8] bg-[#F9F8F6] shadow-xs">
                <ResilientImage
                  src="/src/assets/images/library_training_desk_1798133615265.jpg"
                  alt="Trainer research atlases and notebook"
                  className="h-64 w-full object-cover"
                  fallbackLabel="Trainer Library & Governance"
                />
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E3E0D8] rounded-xl border border-[#E3E0D8] bg-[#F9F8F6]/50">
              {ROLES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.role} className="p-5 sm:p-6 flex items-start gap-4 bg-white first:rounded-t-xl last:rounded-b-xl">
                    <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F9F8F6] border border-[#E3E0D8] ${item.accent}`}>
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#2F3E46]">{item.role}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Public Certificate Verification Band */}
      <section id="verify" className="bg-[#F9F8F6]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-6 py-16">
          <div className="rounded-2xl bg-[#2F3E46] px-6 py-10 sm:px-10 sm:py-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 text-white shadow-sm">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#E9F0EE]">
                <Award className="h-4 w-4 text-[#E9A682]" />
                Public Registry
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white">
                Verify a Certificate
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                Enter a unique certificate identifier hash to inspect its live issuance record (VALID, REVOKED, or REISSUED) directly from the platform registry.
              </p>
            </div>

            <form onSubmit={handleVerify} className="flex flex-col sm:flex-row w-full max-w-md gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#6B7280]" />
                <input
                  type="text"
                  value={certHash}
                  onChange={(e) => setCertHash(e.target.value)}
                  placeholder="Enter certificate hash…"
                  className="w-full rounded-md border border-transparent bg-white pl-9 pr-3 py-2.5 text-sm text-[#1F2937] font-mono-num placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#C05621]"
                />
              </div>
              <button
                type="submit"
                className="rounded-md bg-[#C05621] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9C4217] transition-colors whitespace-nowrap"
              >
                Verify Hash
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E3E0D8] bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 sm:px-6 py-8 text-xs text-[#6B7280]">
          <p>
            <strong className="text-[#2F3E46]">CAPACITY CONNECT</strong> — One Nation, One Education
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/verify/CC2026A7F49E12B8D301C58E4409F1AB" className="hover:text-[#2F3E46] transition-colors">
              Sample Verification
            </Link>
            <Link to="/login" className="hover:text-[#2F3E46] transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-[#2F3E46] transition-colors">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
