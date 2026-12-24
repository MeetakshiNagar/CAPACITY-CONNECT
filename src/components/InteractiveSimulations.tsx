import React, { useState } from 'react';
import { ExternalLink, AlertCircle, RotateCcw } from 'lucide-react';

interface SimulationItem {
  id: string;
  title: string;
  description: string;
  kind: 'IFRAME' | 'JSON_TEMPLATE';
  iframe_url?: string | null;
  config_json?: string | null;
}

const GeostrophicWindSandbox: React.FC = () => {
  const [deltaP, setDeltaP] = useState(4);
  const [distanceKm, setDistanceKm] = useState(250);
  const [latitude, setLatitude] = useState(20);

  // Physics: Vg = (ΔP / (ρ * f * Δx))
  const rho = 1.2; // kg/m^3 near surface
  const omega = 7.2921e-5; // rad/s
  const f = 2 * omega * Math.sin((latitude * Math.PI) / 180);
  const dpPa = deltaP * 100;
  const dxM = distanceKm * 1000;
  const vgMs = dpPa / (rho * f * dxM);
  const vgKnots = vgMs * 1.94384;

  const barCount = Math.min(10, Math.max(2, Math.round(deltaP / 2) + 2));
  const spacingPx = Math.max(20, Math.min(60, 260 / barCount));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 rounded-md border border-[#E3E0D8] bg-[#F9F8F6] p-5 flex flex-col justify-between">
        <div>
          <p className="text-xs font-medium text-[#52796F]">Live Isobar Schematic (Non-graded Exploration)</p>
          <svg viewBox="0 0 420 200" className="mt-3 w-full h-44 rounded border border-[#E3E0D8] bg-white">
            {Array.from({ length: barCount }).map((_, i) => {
              const x = 40 + i * spacingPx;
              return (
                <g key={i}>
                  <line x1={x} y1={14} x2={x} y2={186} stroke="#52796F" strokeWidth={1.5} strokeDasharray={i % 2 === 0 ? 'none' : '4 3'} />
                  <text x={x} y={196} textAnchor="middle" fontSize="9" fill="#6B7280">
                    {1000 + i * 2}
                  </text>
                </g>
              );
            })}
            {/* Pressure gradient arrow */}
            <line x1="60" y1="100" x2={Math.min(360, 110 + deltaP * 10)} y2="100" stroke="#C05621" strokeWidth="2.5" markerEnd="url(#pgArrow)" />
            <text x="64" y="88" fontSize="10" fill="#C05621" fontWeight="600">PGF</text>
            {/* Geostrophic wind arrow */}
            <line x1="210" y1="150" x2="210" y2={Math.max(24, 150 - Math.min(115, vgKnots * 1.4))} stroke="#2F3E46" strokeWidth="3" markerEnd="url(#vgArrow)" />
            <text x="220" y="54" fontSize="10" fill="#2F3E46" fontWeight="600">Vg ≈ {vgKnots.toFixed(1)} kt</text>
            <defs>
              <marker id="pgArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <path d="M0,0 L0,6 L6,3 z" fill="#C05621" />
              </marker>
              <marker id="vgArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <path d="M0,0 L0,6 L6,3 z" fill="#2F3E46" />
              </marker>
            </defs>
          </svg>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#E3E0D8] pt-3 text-center">
          <div>
            <p className="text-[11px] text-[#6B7280]">Geostrophic Speed</p>
            <p className="font-mono-num text-base font-semibold text-[#2F3E46]">{vgMs.toFixed(1)} m/s</p>
          </div>
          <div>
            <p className="text-[11px] text-[#6B7280]">In Knots</p>
            <p className="font-mono-num text-base font-semibold text-[#C05621]">{vgKnots.toFixed(1)} kt</p>
          </div>
          <div>
            <p className="text-[11px] text-[#6B7280]">Coriolis Parameter (f)</p>
            <p className="font-mono-num text-xs font-semibold text-[#2F3E46] mt-1">{(f * 1e4).toFixed(2)}×10⁻⁴ s⁻¹</p>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-[#1F2937]">Pressure Difference (ΔP)</span>
              <span className="font-mono-num text-[#6B7280]">{deltaP.toFixed(1)} hPa</span>
            </div>
            <input type="range" min={1} max={20} step={0.5} value={deltaP} onChange={(e) => setDeltaP(Number(e.target.value))} className="w-full accent-[#C05621]" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-[#1F2937]">Isobar Spacing (Δx)</span>
              <span className="font-mono-num text-[#6B7280]">{distanceKm} km</span>
            </div>
            <input type="range" min={50} max={800} step={25} value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} className="w-full accent-[#2F3E46]" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-[#1F2937]">Station Latitude</span>
              <span className="font-mono-num text-[#6B7280]">{latitude}°N</span>
            </div>
            <input type="range" min={8} max={37} step={1} value={latitude} onChange={(e) => setLatitude(Number(e.target.value))} className="w-full accent-[#52796F]" />
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setDeltaP(4);
            setDistanceKm(250);
            setLatitude(20);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Parameters
        </button>
      </div>
    </div>
  );
};

const MonsoonAnomalySandbox: React.FC = () => {
  const [lpaMm, setLpaMm] = useState(880);
  const [observedMm, setObservedMm] = useState(910);

  const departurePct = ((observedMm - lpaMm) / lpaMm) * 100;
  const classification =
    departurePct >= 20
      ? 'Excess'
      : departurePct > -20
      ? 'Normal'
      : departurePct >= -59
      ? 'Deficient'
      : 'Scanty';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-md border border-[#E3E0D8] bg-[#F9F8F6] p-5 space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-xs text-[#6B7280]">Departure from LPA</p>
            <p className="font-mono-num text-2xl font-semibold text-[#2F3E46]">
              {departurePct >= 0 ? '+' : ''}
              {departurePct.toFixed(1)}%
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#6B7280]">IMD Category</p>
            <p className={`font-display text-base font-semibold ${departurePct < -19 ? 'text-[#C05621]' : 'text-[#52796F]'}`}>
              {classification}
            </p>
          </div>
        </div>
        <div className="space-y-2 text-xs">
          <div>
            <div className="flex justify-between mb-1"><span>Long Period Average</span><span className="font-mono-num">{lpaMm} mm</span></div>
            <div className="h-3 rounded bg-[#E3E0D8] overflow-hidden">
              <div className="h-full bg-[#2F3E46]" style={{ width: `${Math.min(100, (lpaMm / 2000) * 100)}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between mb-1"><span>Observed Rainfall</span><span className="font-mono-num">{observedMm} mm</span></div>
            <div className="h-3 rounded bg-[#E3E0D8] overflow-hidden">
              <div className="h-full bg-[#C05621]" style={{ width: `${Math.min(100, (observedMm / 2000) * 100)}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-[#1F2937]">Long Period Average (LPA)</span>
            <span className="font-mono-num text-[#6B7280]">{lpaMm} mm</span>
          </div>
          <input type="range" min={400} max={1600} step={20} value={lpaMm} onChange={(e) => setLpaMm(Number(e.target.value))} className="w-full accent-[#2F3E46]" />
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-[#1F2937]">Observed Seasonal Rainfall</span>
            <span className="font-mono-num text-[#6B7280]">{observedMm} mm</span>
          </div>
          <input type="range" min={200} max={2000} step={10} value={observedMm} onChange={(e) => setObservedMm(Number(e.target.value))} className="w-full accent-[#C05621]" />
        </div>
        <p className="text-xs text-[#6B7280]">
          Standard classification bands: Excess (≥ +20%), Normal (−19% to +19%), Deficient (−59% to −20%), Scanty (≤ −60%).
        </p>
      </div>
    </div>
  );
};

export const SimulationCard: React.FC<{ sim: SimulationItem }> = ({ sim }) => {
  const [embedBlocked, setEmbedBlocked] = useState(false);
  const [loadedEmbed, setLoadedEmbed] = useState(false);

  const parsedConfig = (() => {
    try {
      return sim.config_json ? (JSON.parse(sim.config_json) as { templateType?: string }) : {};
    } catch {
      return {};
    }
  })();

  return (
    <div className="rounded-lg border border-[#E3E0D8] bg-white p-6">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div>
          <p className="text-xs text-[#6B7280]">
            {sim.kind === 'JSON_TEMPLATE' ? 'Built-in Interactive Simulation' : 'Allowlisted External Simulation'} · Excluded from formal progress
          </p>
          <h3 className="mt-1 font-display text-base font-semibold text-[#1F2937]">{sim.title}</h3>
          <p className="mt-1 text-sm text-[#6B7280]">{sim.description}</p>
        </div>
      </div>

      {sim.kind === 'JSON_TEMPLATE' ? (
        parsedConfig.templateType === 'MONSOON_ANOMALY' ? (
          <MonsoonAnomalySandbox />
        ) : (
          <GeostrophicWindSandbox />
        )
      ) : (
        <div className="rounded-md border border-[#E3E0D8] bg-[#F9F8F6] overflow-hidden">
          {!loadedEmbed ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#2F3E46]">External visualization ready to load inside a sandboxed HTTPS iframe.</p>
              <p className="mt-1 font-mono-num text-xs text-[#6B7280] truncate">{sim.iframe_url}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button
                  onClick={() => setLoadedEmbed(true)}
                  className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#243036]"
                >
                  Load Simulation Embed
                </button>
                {sim.iframe_url && (
                  <a
                    href={sim.iframe_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] bg-white px-4 py-2 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
                  >
                    Open Externally
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          ) : embedBlocked ? (
            <div className="p-8 text-center space-y-2">
              <AlertCircle className="mx-auto h-5 w-5 text-[#D97706]" />
              <p className="text-sm font-medium text-[#1F2937]">This external simulation blocked iframe embedding.</p>
              <p className="text-xs text-[#6B7280]">You can still open it securely in a separate browser tab.</p>
              {sim.iframe_url && (
                <a
                  href={sim.iframe_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white"
                >
                  Open Simulation Externally
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : (
            <div>
              <iframe
                src={sim.iframe_url || ''}
                title={sim.title}
                sandbox="allow-scripts allow-forms allow-popups"
                className="h-80 w-full border-0"
                onError={() => setEmbedBlocked(true)}
              />
              <div className="flex items-center justify-between border-t border-[#E3E0D8] bg-white px-4 py-2 text-xs text-[#6B7280]">
                <span>Sandbox: allow-scripts allow-forms allow-popups</span>
                <button onClick={() => setEmbedBlocked(true)} className="text-[#C05621] hover:underline">
                  Embed blocked? Use fallback link
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
