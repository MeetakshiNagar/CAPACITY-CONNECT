import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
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

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [certHash, setCertHash] = useState('');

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
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E3E0D8] bg-[#F9F8F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-8 px-6">
          <Link to="/" className="font-display text-base font-bold tracking-tight text-[#2F3E46] whitespace-nowrap shrink-0">
            CAPACITY CONNECT
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6B7280]">
            <a href="#capabilities" className="hover:text-[#1F2937] transition-colors whitespace-nowrap shrink-0">Capabilities</a>
            <a href="#courses" className="hover:text-[#1F2937] transition-colors whitespace-nowrap shrink-0">Courses</a>
            <a href="#roles" className="hover:text-[#1F2937] transition-colors whitespace-nowrap shrink-0">User Groups</a>
            <a href="#verify" className="hover:text-[#1F2937] transition-colors whitespace-nowrap shrink-0">Verify Certificate</a>
          </nav>

          <div className="shrink-0">
            {user ? (
              <Link
                to={roleHomePath(user.role)}
                className="inline-flex items-center gap-2 rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#243036] transition-colors whitespace-nowrap shrink-0"
              >
                Open Workspace
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217] transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-[1240px] px-6 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#52796F]">
              InAmigos Foundation · SIH2026075 · One Nation, One Education
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.15rem,4vw,3.4rem)] font-bold leading-[1.1] tracking-tight text-[#2F3E46] text-balance">
              Unified capacity building with strict academic governance.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#6B7280]">
              CAPACITY CONNECT brings trainees, course creators, course mentors, opportunity curators, and administrators onto a single verified platform—linking structured coursework, gate assessments, trainer competency mapping, SLA-backed issue resolution, and public certificate verification.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={user ? roleHomePath(user.role) : '/register'}
                className="inline-flex items-center gap-2 rounded-md bg-[#C05621] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9C4217] transition-colors whitespace-nowrap"
              >
                {user ? 'Go to Dashboard' : 'Create Account'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#courses"
                className="inline-flex items-center rounded-md border border-[#E3E0D8] bg-white px-5 py-2.5 text-sm font-medium text-[#2F3E46] hover:bg-[#F2F0EC] transition-colors whitespace-nowrap"
              >
                Browse Published Courses
              </a>
              <PWAInstallButton />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] overflow-hidden rounded-lg border border-[#E3E0D8] bg-white">
              <ResilientImage
                src="/src/assets/images/hero_capacity_connect_1798133612501.jpg"
                alt="Educators and trainees collaborating around meteorological charts"
                className="h-full w-full object-cover"
                fallbackLabel="CAPACITY CONNECT Training Academy"
              />
            </div>
          </div>
        </div>

        {/* Full-width architectural metric strip */}
        <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-b border-[#E3E0D8] py-7">
          <div>
            <p className="font-mono-num text-2xl font-semibold text-[#2F3E46]">5</p>
            <p className="mt-1 text-xs text-[#6B7280]">Separate single-role workspaces enforced server-side</p>
          </div>
          <div>
            <p className="font-mono-num text-2xl font-semibold text-[#2F3E46]">100%</p>
            <p className="mt-1 text-xs text-[#6B7280]">Deterministic competency & exact rational issue voting</p>
          </div>
          <div>
            <p className="font-mono-num text-2xl font-semibold text-[#2F3E46]">0</p>
            <p className="mt-1 text-xs text-[#6B7280]">External AI APIs — local TF-IDF course assistant only</p>
          </div>
          <div>
            <p className="font-mono-num text-2xl font-semibold text-[#2F3E46]">PWA</p>
            <p className="mt-1 text-xs text-[#6B7280]">Offline syllabus cache and idempotent assessment queue</p>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="capabilities" className="mx-auto max-w-[1240px] px-6 py-12">
        <div className="mb-8">
          <h2 className="font-display text-2xl font-semibold text-[#2F3E46]">Core Platform Capabilities</h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[#6B7280]">
            Every operational workflow runs against a shared normalized relational schema with backend-enforced authorization boundaries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              num: '01',
              title: 'Creator & Mentor Separation',
              body: 'Creators govern course identity, gate passing criteria, and certificate modes. Mentors author modules in draft, explicitly publish them, and submit restricted edits for Creator approval.',
            },
            {
              num: '02',
              title: 'Version-Safe Assessments',
              body: 'Timed full-screen MCQ tests auto-submit on expiry and issue per-question cohort comparisons (Average ±5 pp and Top 1% including ties) using Recharts without inventing data.',
            },
            {
              num: '03',
              title: 'Competency & Recruitment',
              body: 'Independent Competency Mapping evaluates Skills AND Qualifications deterministically using AND/OR logic with zero ranking or auto-relaxation. Trainer Recruitment runs separately.',
            },
            {
              num: '04',
              title: 'SLA-Tracked Issue Resolution',
              body: 'Trainees report item-level issues; volume thresholds classify severity; corrective actions trigger Yes/No voting evaluated via exact integer rational comparisons.',
            },
            {
              num: '05',
              title: 'Verified Certificates',
              body: 'Supports AUTO downloadable PDF certificates with embedded QR verification hashes and EXTERNAL_UPLOAD faculty-assigned credentials. Prior certificates are never overwritten on mode change.',
            },
            {
              num: '06',
              title: 'Offline-Ready Learning',
              body: 'Service Worker and IndexedDB store authorized syllabus notes for field study and queue assessment attempts safely with server-issued token conflict detection.',
            },
          ].map((cap) => (
            <div key={cap.num} className="rounded-lg border border-[#E3E0D8] bg-white p-6">
              <p className="font-mono-num text-xs font-medium text-[#C05621]">{cap.num}</p>
              <h3 className="mt-2 font-display text-base font-semibold text-[#1F2937]">{cap.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">{cap.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Published Public Courses */}
      <section id="courses" className="mx-auto max-w-[1240px] px-6 py-12">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#2F3E46]">Published Courses</h2>
            <p className="mt-1.5 text-sm text-[#6B7280]">
              Public syllabus overview. Internal modules, videos, assessments, and simulations require Trainee enrollment.
            </p>
          </div>
          <Link to="/register" className="text-sm font-medium text-[#C05621] hover:underline whitespace-nowrap">
            Enroll as a Trainee →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.map((c) => (
            <div key={c.id} className="overflow-hidden rounded-lg border border-[#E3E0D8] bg-white flex flex-col">
              <div className="h-52 overflow-hidden bg-[#E9F0EE]">
                <ResilientImage src={c.banner_url} alt={c.title} className="h-full w-full object-cover" fallbackLabel={c.code} />
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <p className="text-xs text-[#6B7280] font-mono-num">
                  {c.code} · {c.category} · {c.difficulty}
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-[#1F2937]">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6B7280] line-clamp-3 flex-1">{c.description}</p>
                <div className="mt-5 flex items-center justify-between border-t border-[#E3E0D8] pt-4 text-xs text-[#6B7280]">
                  <span className="tabular-nums">{c.published_module_count} published modules · {c.enrollment_count} enrolled</span>
                  <Link to={`/courses/${c.id}`} className="font-medium text-[#2F3E46] hover:text-[#C05621]">
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Five Distinct User Groups */}
      <section id="roles" className="mx-auto max-w-[1240px] px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-[#2F3E46]">Five Distinct Account Types</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Each account holds exactly one role with dedicated navigation and backend-verified permissions. Multi-role accounts and role switching are strictly disallowed.
            </p>
            <div className="mt-6 overflow-hidden rounded-lg border border-[#E3E0D8] bg-white">
              <ResilientImage
                src="/src/assets/images/library_training_desk_1798133615265.jpg"
                alt="Trainer research atlases and notebook"
                className="h-64 w-full object-cover"
                fallbackLabel="Trainer Library & Governance"
              />
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#E3E0D8] rounded-lg border border-[#E3E0D8] bg-white">
            {[
              { role: 'Trainee', desc: 'Browse all published courses, enroll immediately, study modules & offline notes, take timed tests, use the local course chatbot, report issues, bookmark opportunities, and download verified certificates.' },
              { role: 'Course Creator', desc: 'Create courses, assign Mentors, configure gate passing criteria and certificate modes, edit published module metadata, approve/reject Mentor modification proposals, and monitor performance.' },
              { role: 'Course Mentor', desc: 'Build draft modules, add videos/materials/exercises/tests/simulations, reorder modules, explicitly publish modules, manage deadlines, propose edits for Creator approval, and host doubt sessions.' },
              { role: 'Opportunity Curator', desc: 'Shared collaborative workspace to publish, edit, and archive Contests, Examinations, and Scholarships across the national Opportunity Hub.' },
              { role: 'Administrator', desc: 'Approve trainer accounts, define Competency Mapping criteria, run Trainer Recruitment, configure SLA thresholds and escalations, oversee platform analytics, and review Opportunity Hub read-only.' },
            ].map((item) => (
              <div key={item.role} className="p-5">
                <h3 className="font-display text-sm font-semibold text-[#2F3E46]">{item.role}</h3>
                <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Public Certificate Verification */}
      <section id="verify" className="mx-auto max-w-[1240px] px-6 py-12">
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="font-display text-xl font-semibold text-[#2F3E46]">Public Certificate Verification</h2>
            <p className="mt-1.5 text-sm text-[#6B7280]">
              Enter a unique certificate identifier hash to check its live issuance status (VALID, REVOKED, or REISSUED) against the registry.
            </p>
          </div>
          <form onSubmit={handleVerify} className="flex w-full max-w-md gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B7280]" />
              <input
                type="text"
                value={certHash}
                onChange={(e) => setCertHash(e.target.value)}
                placeholder="Enter certificate hash…"
                className="w-full rounded-md border border-[#E3E0D8] bg-[#F9F8F6] pl-9 pr-3 py-2 text-sm font-mono-num focus:border-[#2F3E46] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-[#2F3E46] px-4 py-2 text-sm font-medium text-white hover:bg-[#243036] whitespace-nowrap"
            >
              Verify
            </button>
          </form>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="mt-8 border-t border-[#E3E0D8] bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-8 text-xs text-[#6B7280]">
          <p>
            <strong className="text-[#2F3E46]">CAPACITY CONNECT</strong> · One Nation, One Education · InAmigos Foundation (SIH2026075)
          </p>
          <div className="flex items-center gap-5">
            <Link to="/verify/CC2026A7F49E12B8D301C58E4409F1AB" className="hover:text-[#1F2937]">Sample Verification</Link>
            <Link to="/login" className="hover:text-[#1F2937]">Sign In</Link>
            <Link to="/register" className="hover:text-[#1F2937]">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
