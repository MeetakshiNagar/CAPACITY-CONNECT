import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle, ArrowLeft } from 'lucide-react';
import { apiFetch, formatDate } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';

interface VerifyResult {
  verified: boolean;
  certificate?: {
    certificate_hash: string;
    mode_issued: string;
    status: string;
    issued_at: string;
    recipient_name: string;
    course_code: string;
    course_title: string;
    category: string;
  };
  error?: string;
}

export const VerifyCertificatePage: React.FC = () => {
  const { hash } = useParams<{ hash: string }>();
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hash) return;
    setLoading(true);
    apiFetch<VerifyResult>(`/api/verify/${encodeURIComponent(hash)}`)
      .then((d) => setResult(d))
      .catch((err) => setResult({ verified: false, error: err instanceof Error ? err.message : 'Not found' }))
      .finally(() => setLoading(false));
  }, [hash]);

  return (
    <div className="min-h-screen bg-[#F9F8F6] px-4 py-14">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#2F3E46]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to CAPACITY CONNECT
          </Link>
          <BrandLogo size="sm" showWordmark={false} showTagline={false} />
        </div>

        <div className="mt-6 rounded-lg border border-[#E3E0D8] bg-white p-8">
          <p className="text-xs font-medium text-[#52796F]">Public Certificate Registry</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#2F3E46]">Verification Record</h1>
          <p className="mt-1 font-mono-num text-xs text-[#6B7280]">Hash: {hash}</p>

          {loading ? (
            <p className="mt-6 text-sm text-[#6B7280]">Checking registry…</p>
          ) : result?.verified && result.certificate ? (
            <div className="mt-6 border-t border-[#E3E0D8] pt-6 space-y-4">
              <div className="flex items-center gap-2.5">
                {result.certificate.status === 'REVOKED' ? (
                  <XCircle className="h-5 w-5 text-[#DC2626]" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-[#52796F]" />
                )}
                <span className="font-display text-base font-semibold text-[#1F2937]">
                  Status: {result.certificate.status}
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
                <div>
                  <dt className="text-xs text-[#6B7280]">Recipient</dt>
                  <dd className="mt-0.5 font-medium text-[#1F2937]">{result.certificate.recipient_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Course</dt>
                  <dd className="mt-0.5 font-medium text-[#1F2937]">
                    {result.certificate.course_code}: {result.certificate.course_title}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Domain</dt>
                  <dd className="mt-0.5 text-[#1F2937]">{result.certificate.category}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Issued Date</dt>
                  <dd className="mt-0.5 font-mono-num text-[#1F2937]">{formatDate(result.certificate.issued_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Issuance Mode</dt>
                  <dd className="mt-0.5 font-mono-num text-[#1F2937]">{result.certificate.mode_issued}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="mt-6 border-t border-[#E3E0D8] pt-6 flex items-start gap-3 text-sm text-[#991B1B]">
              <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <p>{result?.error || 'No valid certificate matches this identifier hash.'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
