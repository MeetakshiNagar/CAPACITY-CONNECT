import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleHomePath } from '../lib/api';
import { AlertMessage } from '../components/SharedUI';

export const AuthPage: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'TRAINEE' | 'COURSE_CREATOR' | 'COURSE_MENTOR' | 'OPPORTUNITY_CURATOR'>('TRAINEE');
  const [organization, setOrganization] = useState('');
  const [designation, setDesignation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register({ fullName, email, password, role, organization, designation });
      navigate(roleHomePath(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F8F6] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <Link to="/" className="font-display text-xl font-bold tracking-tight text-[#2F3E46]">
            CAPACITY CONNECT
          </Link>
          <p className="mt-1 text-xs text-[#6B7280]">One Nation, One Education · InAmigos Foundation</p>
        </div>

        <div className="rounded-lg border border-[#E3E0D8] bg-white p-7">
          <h1 className="font-display text-xl font-semibold text-[#1F2937]">
            {mode === 'login' ? 'Sign in to your workspace' : 'Create a single-role account'}
          </h1>
          <p className="mt-1 text-xs text-[#6B7280]">
            {mode === 'login'
              ? 'Sessions use secure HTTP-only cookies. Each account has exactly one role.'
              : 'Trainer accounts start in pending approval until reviewed by an Administrator.'}
          </p>

          {error && (
            <div className="mt-4">
              <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#1F2937] mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Dr. Meenakshi Nair"
                    className="w-full rounded-md border border-[#E3E0D8] bg-white px-3 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F2937] mb-1">Account Type (Permanent, Single Role)</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as typeof role)}
                    className="w-full rounded-md border border-[#E3E0D8] bg-white px-3 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
                  >
                    <option value="TRAINEE">Trainee</option>
                    <option value="COURSE_MENTOR">Course Mentor</option>
                    <option value="COURSE_CREATOR">Course Creator</option>
                    <option value="OPPORTUNITY_CURATOR">Opportunity Curator</option>
                  </select>
                </div>
                {role === 'TRAINEE' && (
                  <div>
                    <label className="block text-xs font-medium text-[#1F2937] mb-1">Organization / District Unit</label>
                    <input
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-md border border-[#E3E0D8] bg-white px-3 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
                    />
                  </div>
                )}
                {(role === 'COURSE_CREATOR' || role === 'COURSE_MENTOR') && (
                  <div>
                    <label className="block text-xs font-medium text-[#1F2937] mb-1">Designation</label>
                    <input
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Senior Scientist"
                      className="w-full rounded-md border border-[#E3E0D8] bg-white px-3 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1F2937] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.org"
                className="w-full rounded-md border border-[#E3E0D8] bg-white px-3 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2937] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full rounded-md border border-[#E3E0D8] bg-white px-3 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#C05621] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9C4217] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Authenticating…' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#6B7280]">
            {mode === 'login' ? (
              <>
                Need an account?{' '}
                <Link to="/register" className="font-medium text-[#C05621] hover:underline">
                  Register here
                </Link>
              </>
            ) : (
              <>
                Already registered?{' '}
                <Link to="/login" className="font-medium text-[#C05621] hover:underline">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>

        {mode === 'login' && (
          <div className="mt-5 rounded-lg border border-[#E3E0D8] bg-white p-4 text-xs text-[#6B7280]">
            <p className="font-semibold text-[#2F3E46]">Development Evaluation Accounts</p>
            <p className="mt-1">Password documented in <span className="font-mono-num">DEV_CREDENTIALS.md</span> (<span className="font-mono-num">CcDevUser!2026</span>):</p>
            <div className="mt-2 grid grid-cols-1 gap-1 font-mono-num text-[11px]">
              <button type="button" onClick={() => setEmail('ananya.verma@cc.dev')} className="text-left hover:text-[#C05621]">Trainee · ananya.verma@cc.dev</button>
              <button type="button" onClick={() => setEmail('dr.sanjay.mehta@cc.dev')} className="text-left hover:text-[#C05621]">Creator · dr.sanjay.mehta@cc.dev</button>
              <button type="button" onClick={() => setEmail('prof.vikram.singh@cc.dev')} className="text-left hover:text-[#C05621]">Mentor · prof.vikram.singh@cc.dev</button>
              <button type="button" onClick={() => setEmail('rita.sharma@cc.dev')} className="text-left hover:text-[#C05621]">Curator · rita.sharma@cc.dev</button>
              <button type="button" onClick={() => setEmail('admin@cc.dev')} className="text-left hover:text-[#C05621]">Admin · admin@cc.dev</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
