import React, { useState } from "react";
import {
  VeklomActivityCue,
  VeklomEcosystemHeader,
  VeklomEcosystemSections,
  useVeklomLocale,
} from "../kit/VeklomEcosystemKit";
import { EDGE_API_BASE, getOrCreateMeterKey } from "../kit/veklom-ecosystem-kit.js";

interface VekbotZeroEcosystemLandingProps {
  onOpenCockpit: () => void;
}

const ZERO_SCENARIOS = {
  actuation: {
    labelEn: "Robotics Lease ($40 · Within Clamp)",
    labelFr: "Bail robotique (40 $ · Sous plafond)",
    spendUsd: 40,
    quorumVotes: 0,
    payload: '{"fabric":"vekbot-zero","actuation":"gripper_torque_lease","spendUsd":40,"walEpoch":1410,"quorum":false}',
    attack: false,
  },
  wal: {
    labelEn: "SQLite WAL Delta + vChip Matrix",
    labelFr: "Delta WAL SQLite + Matrice vChip",
    spendUsd: 185,
    quorumVotes: 0,
    payload: '{"fabric":"vekbot-zero","sqliteWalSha256":"verified","vchipOptical":"PASS","spendUsd":185}',
    attack: false,
  },
  quorum: {
    labelEn: "Quorum E-Stop Breach (423 · $0.00)",
    labelFr: "Quorum arrêt d’urgence (423 · 0,00 $)",
    spendUsd: 1450,
    quorumVotes: 2,
    payload: '{"fabric":"vekbot-zero","spendUsd":1450,"dailyCapUsd":1000,"quorumVotes":2,"expectedHttp":423}',
    attack: true,
  },
} as const;

export function VekbotZeroEcosystemLanding({ onOpenCockpit }: VekbotZeroEcosystemLandingProps) {
  const [locale] = useVeklomLocale();
  const isFr = locale === "fr-CA";

  const [scenario, setScenario] = useState<keyof typeof ZERO_SCENARIOS>("actuation");
  const [spendUsd, setSpendUsd] = useState<number>(40);
  const [payload, setPayload] = useState<string>(ZERO_SCENARIOS.actuation.payload);
  const [running, setRunning] = useState(false);
  const [cueCondition, setCueCondition] = useState<"present" | "active" | "verified" | "failed">("present");
  const [output, setOutput] = useState<string>(
    isFr
      ? "Prêt. Évaluez un bail d’actionnement robotique ou déclenchez un quorum E-Stop contre Cloudflare Edge."
      : "Ready. Evaluate an embodied robotics lease or trigger a quorum E-Stop against Cloudflare Edge."
  );

  const dailyClampUsd = 1000;
  const clamped = spendUsd > dailyClampUsd;

  const evaluateFabric = async (forceAttack?: boolean) => {
    setRunning(true);
    setCueCondition("active");
    const isAttack = forceAttack ?? (clamped || ZERO_SCENARIOS[scenario].attack);
    try {
      const meterKey = getOrCreateMeterKey();
      const res = await fetch(`${EDGE_API_BASE}/api/demo/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meterKey,
          product: "vekbot-zero",
          action: isAttack ? "quorum_estop_423" : "zero_trust_fabric_lease",
          payload: JSON.stringify({ spendUsd, dailyClampUsd, clamped: isAttack, detail: payload }),
          attackSimulation: isAttack,
        }),
      });
      const data = await res.json();
      window.dispatchEvent(new CustomEvent("veklom:entitlement", { detail: data }));

      if (res.status === 423) setCueCondition("failed");
      else if (res.ok) setCueCondition("verified");
      else setCueCondition("present");

      setOutput(
        JSON.stringify(
          {
            httpStatus: res.status,
            epistemicState: data.epistemicState,
            spendClampStatus: isAttack ? "CLAMP_TRIPPED_QUORUM_423" : "LEASE_AUTHORIZED",
            proposedSpendUsd: spendUsd,
            dailyClampUsd,
            edgeColo: data.colo,
            payloadSha256: data.payloadSha256,
            receiptDigest: data.receiptDigest,
            meter: data.meter
              ? {
                  freeUsed: data.meter.freeUsed,
                  freeLimit: data.meter.freeLimit,
                  blockedCount: data.meter.blockedCount,
                  billedUsd: data.meter.billedUsd,
                }
              : null,
          },
          null,
          2
        )
      );
    } catch (err) {
      setCueCondition("failed");
      setOutput(err instanceof Error ? err.message : "Vekbot-Zero fabric check failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="vk-scope min-h-screen bg-[#0B1219] text-white">
      <VeklomEcosystemHeader
        activeProduct="vekbot-zero"
        productLabel="Vekbot Zero"
        primaryCtaHref="#demo"
        primaryCtaLabel={isFr ? "Essayer la démo" : "Try Live Demo"}
      />

      <section id="demo" className="py-12 border-b border-[#1E3345] bg-[#0B1219]">
        <div className="vk-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            <div className="lg:col-span-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="vk-badge vk-badge-cyan">
                  {isFr ? "PONT ZÉRO-CONFIANCE · QUORUM E-STOP" : "ZERO-TRUST FABRIC · QUORUM E-STOP"}
                </span>
                <VeklomActivityCue
                  kind="execution"
                  condition={cueCondition}
                  liveness="healthy"
                  showToken
                  domain="VEKBOT_ZERO"
                />
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                {isFr
                  ? "VekBot-Zero & Veklom Fabric — Pont zéro-confiance pour robotique et temps réel"
                  : "VekBot-Zero & Veklom Fabric — Zero-Trust Consequence Operating Fabric"}
              </h1>

              <p className="text-[#CBD5E1] text-base leading-relaxed">
                {isFr
                  ? "Tissu d’exploitation local zéro-confiance combinant cockpit spatial 3D, stockage delta SQLite WAL, matrice optique vChip, moteur SpendClamp et quorum d’arrêt d’urgence sur Base L2."
                  : "Zero-trust local consequence operating fabric uniting a 3D spatial cockpit, SQLite WAL delta store, vChip optical matrix, SpendClamp invariant engine, and Base L2 settlement."}
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void evaluateFabric()}
                  disabled={running}
                  className="vk-btn vk-btn-primary"
                >
                  {running
                    ? isFr
                      ? "Vérification Edge..."
                      : "Verifying Fabric..."
                    : isFr
                      ? "Évaluer le bail zéro-confiance"
                      : "Evaluate Zero-Trust Lease"}
                </button>
                <button type="button" onClick={onOpenCockpit} className="vk-btn">
                  {isFr ? "Ouvrir le cockpit VekBot-Zero complet →" : "Open Full VekBot-Zero Cockpit →"}
                </button>
                <a href="#downloads" className="vk-btn">
                  {isFr ? "Télécharger / CLI" : "Download / CLI"}
                </a>
                <a href="#join" className="vk-btn vk-btn-verified">
                  {isFr ? "S’inscrire et adhérer" : "Sign Up & Join"}
                </a>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="vk-stat-box">
                  <div className="vk-stat-label">{isFr ? "BUS ZÉRO COPIE" : "ZERO-COPY BUS"}</div>
                  <div className="vk-stat-val text-[#22D3EE]">5,760 ev/s</div>
                </div>
                <div className="vk-stat-box">
                  <div className="vk-stat-label">{isFr ? "PLAFOND CLAMP" : "SPEND CLAMP"}</div>
                  <div className="vk-stat-val">${dailyClampUsd}/day</div>
                </div>
                <div className="vk-stat-box">
                  <div className="vk-stat-label">{isFr ? "IMMUNITÉ 423" : "423 IMMUNITY"}</div>
                  <div className="vk-stat-val text-[#10B981]">$0.00</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 vk-card space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="vk-kicker" style={{ marginBottom: 0 }}>
                  {isFr ? "DÉMO INTERACTIVE EN DIRECT · VEKBOT-ZERO.VEKLOM.COM" : "INTERACTIVE LIVE DEMO · VEKBOT-ZERO.VEKLOM.COM"}
                </div>
                <span className="vk-badge vk-badge-cyan">vgpu.veklom.com/api/demo/execute</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {(Object.keys(ZERO_SCENARIOS) as Array<keyof typeof ZERO_SCENARIOS>).map((key) => {
                  const s = ZERO_SCENARIOS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setScenario(key);
                        setSpendUsd(s.spendUsd);
                        setPayload(s.payload);
                      }}
                      className={`vk-btn ${scenario === key ? "vk-btn-primary" : ""}`}
                      style={{ padding: "5px 10px", fontSize: "11.5px" }}
                    >
                      {isFr ? s.labelFr : s.labelEn}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="vk-stat-label block mb-1">
                    {isFr ? "Dépense d’actionnement (USD)" : "Actuation Spend (USD)"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50000}
                    value={spendUsd}
                    onChange={(e) => setSpendUsd(Number(e.target.value) || 1)}
                    className="vk-input"
                  />
                </div>
                <div className="vk-stat-box" style={{ padding: "8px 12px" }}>
                  <div className="vk-stat-label">{isFr ? "VERROU SPENDCLAMP" : "SPENDCLAMP GATE"}</div>
                  <div className={`vk-stat-val ${clamped ? "text-[#EF4444]" : "text-[#10B981]"}`} style={{ fontSize: "13px" }}>
                    {clamped ? `TRIPPED > $${dailyClampUsd} (423)` : `SAFE ≤ $${dailyClampUsd}`}
                  </div>
                </div>
              </div>

              <div>
                <label className="vk-stat-label block mb-1">
                  {isFr ? "Charge d’état WAL / Actionnement" : "WAL / Actuation State Payload"}
                </label>
                <textarea
                  rows={2}
                  value={payload}
                  onChange={(e) => setPayload(e.target.value)}
                  className="vk-input"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void evaluateFabric(false)}
                  disabled={running}
                  className="vk-btn vk-btn-primary"
                >
                  {isFr ? "Sceller le bail (200)" : "Seal Fabric Lease (200)"}
                </button>
                <button
                  type="button"
                  onClick={() => void evaluateFabric(true)}
                  disabled={running}
                  className="vk-btn vk-btn-danger"
                >
                  {isFr ? "Déclencher Quorum E-Stop (423 · $0.00)" : "Trigger Quorum E-Stop (423 · $0.00)"}
                </button>
              </div>

              <div>
                <div className="vk-stat-label mb-1">
                  {isFr ? "Reçu SpendClamp Edge et compteur D1" : "SpendClamp Edge Receipt & D1 Meter"}
                </div>
                <pre className="vk-console">{output}</pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      <VeklomEcosystemSections
        activeProduct="vekbot-zero"
        productLabel="Vekbot Zero"
        repo="vekbot-zero-by-veklom"
        packageName="@veklom/vekbot-zero"
        cliCommand="git clone https://github.com/veklom-dev/vekbot-zero-by-veklom.git"
        quickstartCmd="npm install && npm run build"
      />
    </div>
  );
}
