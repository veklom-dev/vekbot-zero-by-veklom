import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCheck2,
  Layers,
  Link2,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import {
  DRAFTING_THEMES,
  DraftingThemeId,
  FactoryBlueprintJSON,
  INK_PALETTE,
  InkColorId,
  ROLE_TIERS,
  RoleTier,
  VERTICAL_PACKS,
  VerticalPackId,
  encodeBlueprintToHash,
  validateBlueprintJSON,
} from './types.ts';

export type DrawerSection = 'QUICK_SETUP' | 'BLUEPRINTS';

interface OnboardingDrawerProps {
  isOpen: boolean;
  initialSection: DrawerSection;
  currentRole: RoleTier;
  currentPack: VerticalPackId;
  currentTheme: DraftingThemeId;
  currentInk: InkColorId;
  currentBlueprint: FactoryBlueprintJSON;
  signerFingerprint: string;
  signedRecordCount: number;
  onClose: () => void;
  onApplySetup: (config: {
    roleTier: RoleTier;
    verticalPack: VerticalPackId;
    theme: DraftingThemeId;
    ink: InkColorId;
  }) => void;
  onImportBlueprint: (blueprint: FactoryBlueprintJSON) => void;
  onExportFRE902Bundle: () => void;
}

export const OnboardingDrawer: React.FC<OnboardingDrawerProps> = ({
  isOpen,
  initialSection,
  currentRole,
  currentPack,
  currentTheme,
  currentInk,
  currentBlueprint,
  signerFingerprint,
  signedRecordCount,
  onClose,
  onApplySetup,
  onImportBlueprint,
  onExportFRE902Bundle,
}) => {
  const [section, setSection] = useState<DrawerSection>(initialSection);
  const [draftRole, setDraftRole] = useState<RoleTier>(currentRole);
  const [draftPack, setDraftPack] = useState<VerticalPackId>(currentPack);
  const [draftTheme, setDraftTheme] = useState<DraftingThemeId>(currentTheme);
  const [draftInk, setDraftInk] = useState<InkColorId>(currentInk);

  const [importText, setImportText] = useState<string>('');
  const [blueprintStatus, setBlueprintStatus] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  React.useEffect(() => {
    if (isOpen) {
      setSection(initialSection);
      setDraftRole(currentRole);
      setDraftPack(currentPack);
      setDraftTheme(currentTheme);
      setDraftInk(currentInk);
      setBlueprintStatus(null);
    }
  }, [isOpen, initialSection, currentRole, currentPack, currentTheme, currentInk]);

  if (!isOpen) return null;

  const serializedBlueprint = JSON.stringify(currentBlueprint, null, 2);

  const handleCopyBlueprint = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(serializedBlueprint).catch(() => {});
    }
    setCopiedJson(true);
    window.setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleCopyShareUrl = () => {
    const hash = encodeBlueprintToHash(currentBlueprint);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullUrl).catch(() => {});
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleDownloadBlueprint = () => {
    const blob = new Blob([serializedBlueprint], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veklom-blueprint-${currentPack.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyImport = () => {
    try {
      const parsed = JSON.parse(importText);
      const validated = validateBlueprintJSON(parsed);
      if (!validated) {
        setBlueprintStatus({
          kind: 'error',
          message: 'Invalid blueprint schema. Expected version "veklom-command-factory/1.0".',
        });
        return;
      }
      onImportBlueprint(validated);
      setBlueprintStatus({
        kind: 'ok',
        message: `Loaded ${validated.capsules.length} capsules and ${validated.links.length} bus links.`,
      });
      setImportText('');
    } catch {
      setBlueprintStatus({
        kind: 'error',
        message: 'Could not parse JSON. Verify syntax and try again.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[#0b0e14] border-l border-white/14 flex flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              {section === 'QUICK_SETUP'
                ? '28-Second Command Launchpad'
                : 'Blueprints & FRE 902 Evidence'}
            </h2>
            <p className="text-[11px] font-mono text-slate-400">
              {section === 'QUICK_SETUP'
                ? 'Role Preset · Vertical Pack · Visual Grid'
                : 'Shareable URL Layouts & Signed Audit Bundles'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="w-7 h-7 rounded-md border border-white/12 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-white/10 text-xs font-medium">
          <button
            type="button"
            onClick={() => setSection('QUICK_SETUP')}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              section === 'QUICK_SETUP'
                ? 'border-white text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Quick Setup</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('BLUEPRINTS')}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              section === 'BLUEPRINTS'
                ? 'border-white text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Blueprints & Proof</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {section === 'QUICK_SETUP' ? (
            <>
              <div className="space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  1. Operator Role Preset
                </div>
                <div className="space-y-2">
                  {(Object.keys(ROLE_TIERS) as RoleTier[]).map((id) => {
                    const role = ROLE_TIERS[id];
                    const selected = draftRole === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDraftRole(id)}
                        className={`w-full text-left p-3 rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'border-white/45 bg-white/10'
                            : 'border-white/10 bg-white/3 hover:bg-white/6'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-100">
                            {role.label}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {role.shiftHours}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          {role.authoritySummary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  2. Vertical Command Pack
                </div>
                <div className="space-y-2">
                  {(Object.keys(VERTICAL_PACKS) as VerticalPackId[]).map((id) => {
                    const pack = VERTICAL_PACKS[id];
                    const selected = draftPack === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setDraftPack(id);
                          setDraftTheme(pack.recommendedTheme);
                        }}
                        className={`w-full text-left p-3 rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'border-white/45 bg-white/10'
                            : 'border-white/10 bg-white/3 hover:bg-white/6'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-100">
                          {pack.label}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          {pack.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  3. Drafting Grid & Ink
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(DRAFTING_THEMES) as DraftingThemeId[]).map((id) => {
                    const t = DRAFTING_THEMES[id];
                    const selected = draftTheme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDraftTheme(id)}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          selected
                            ? 'border-white/50 bg-white/10'
                            : 'border-white/10 bg-white/3 hover:bg-white/6'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded border border-white/25 shrink-0"
                            style={{ backgroundColor: t.swatch }}
                          />
                          <span className="text-xs font-medium text-slate-100">
                            {t.label}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-1">
                          {t.gridHint}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-400">3D Pencil & Bus Ink</span>
                  <div className="flex items-center gap-2">
                    {(Object.keys(INK_PALETTE) as InkColorId[]).map((id) => {
                      const sw = INK_PALETTE[id];
                      const active = draftInk === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setDraftInk(id)}
                          title={sw.label}
                          className={`w-5 h-5 rounded-full cursor-pointer ${
                            active
                              ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0b0e14]'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* FRE 902(13)/(14) Live WebCrypto Evidence Export */}
              <div className="space-y-2.5 p-3.5 rounded-lg border border-white/12 bg-white/4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-300">
                    FRE 902(13)/(14) Signed Evidence
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400 tabular-nums">
                    {signedRecordCount} signed
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Browser WebCrypto ECDSA P-256 + RFC 8785 Canonical JSON signer (Key{' '}
                  <span className="font-mono text-slate-200">{signerFingerprint.slice(0, 12)}</span>
                  ). Exports both verifiable JSON and signed Markdown audit logs.
                </p>
                <button
                  type="button"
                  onClick={onExportFRE902Bundle}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Export Signed FRE 902 Bundle (JSON + MD)</span>
                </button>
              </div>

              {/* Shareable URL + Static JSON Export */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Shareable Spatial Blueprint
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="py-2 px-2 rounded-lg bg-white text-slate-950 hover:bg-slate-200 font-semibold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedUrl ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedUrl ? 'Linked' : 'Share URL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadBlueprint}
                    className="py-2 px-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-slate-100 font-medium text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyBlueprint}
                    className="py-2 px-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-slate-100 font-medium text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedJson ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedJson ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-black/50 border border-white/10 text-[10px] font-mono text-slate-300 max-h-36 overflow-auto">
                  {serializedBlueprint}
                </pre>
              </div>

              <div className="space-y-2.5 border-t border-white/10 pt-4">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Import Validated JSON Blueprint
                </div>
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder='Paste "veklom-command-factory/1.0" JSON blueprint here...'
                  rows={5}
                  className="w-full p-3 rounded-lg bg-black/50 border border-white/12 text-[11px] font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-white/35"
                />
                <button
                  type="button"
                  onClick={handleApplyImport}
                  disabled={!importText.trim()}
                  className="w-full py-2 px-3 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 disabled:opacity-40 text-slate-100 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Validate & Load Blueprint</span>
                </button>
                {blueprintStatus && (
                  <p
                    className={`text-xs font-mono ${
                      blueprintStatus.kind === 'ok'
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {blueprintStatus.message}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {section === 'QUICK_SETUP' && (
          <div className="p-4 border-t border-white/10 bg-[#080a0f]">
            <button
              type="button"
              onClick={() => {
                onApplySetup({
                  roleTier: draftRole,
                  verticalPack: draftPack,
                  theme: draftTheme,
                  ink: draftInk,
                });
                onClose();
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-white text-slate-950 hover:bg-slate-200 font-semibold text-xs cursor-pointer transition-colors"
            >
              Flip to Live Stage
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
