import { useMemo, useState } from 'react';
import {
  calculateProjectEstimate,
  formatEstimateSummaryText,
  PROJECT_ADDONS,
  PROJECT_TYPES,
  SCALE_OPTIONS,
  type CalculatedProjectEstimate,
  type EstimateCurrency,
  type ProjectAddonId,
  type ProjectEstimateInput,
  type ProjectPaceId,
  type ProjectScaleId,
  type ProjectTypeId,
} from '../data/projectEstimator';

export interface InlineProjectEstimatorProps {
  initialConfig?: ProjectEstimateInput;
  onSendScope: (estimate: CalculatedProjectEstimate) => void;
}

const DEFAULT_CONFIG: ProjectEstimateInput = {
  projectType: 'website',
  scale: 'standard',
  addons: [],
  pace: 'standard',
  currency: 'USD',
};

export default function InlineProjectEstimator({
  initialConfig,
  onSendScope,
}: InlineProjectEstimatorProps) {
  const [config, setConfig] = useState<ProjectEstimateInput>(
    () => initialConfig ?? DEFAULT_CONFIG,
  );
  const [copied, setCopied] = useState(false);

  const estimate = useMemo(() => calculateProjectEstimate(config), [config]);

  const setType = (projectType: ProjectTypeId) => {
    setConfig((prev) => ({
      ...prev,
      projectType,
      scale: projectType === 'landing' ? 'compact' : prev.scale,
      detectedPageCount: undefined,
    }));
  };

  const setScale = (scale: ProjectScaleId) => {
    setConfig((prev) => ({ ...prev, scale, detectedPageCount: undefined }));
  };

  const setPace = (pace: ProjectPaceId) => {
    setConfig((prev) => ({ ...prev, pace }));
  };

  const setCurrency = (currency: EstimateCurrency) => {
    setConfig((prev) => ({ ...prev, currency }));
  };

  const toggleAddon = (addonId: ProjectAddonId) => {
    setConfig((prev) => ({
      ...prev,
      addons: prev.addons.includes(addonId)
        ? prev.addons.filter((id) => id !== addonId)
        : [...prev.addons, addonId],
    }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatEstimateSummaryText(estimate));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="mt-2.5 rounded-[12px] bg-canvas border border-neon-green/35 p-3 flex flex-col gap-3 text-left">
      <div className="flex items-center justify-between gap-2">
        <span className="font-ui font-bold text-[11.5px] uppercase tracking-[0.07em] text-neon-green">
          Project Estimator
        </span>

        <div
          className="inline-flex items-center rounded-full bg-black-blue border border-white/15 p-0.5"
          role="group"
          aria-label="Estimate currency"
        >
          {(['USD', 'INR'] as const).map((curr) => {
            const active = config.currency === curr;
            return (
              <button
                key={curr}
                type="button"
                onClick={() => setCurrency(curr)}
                className={`rounded-full px-2.5 py-0.5 font-ui font-bold text-[11px] transition-colors ${
                  active
                    ? 'bg-neon-green text-black-blue'
                    : 'text-grey hover:text-white'
                }`}
              >
                {curr === 'USD' ? '$ USD' : '₹ INR'}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="font-ui font-semibold text-[11.5px] text-grey">
          Project Type
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {PROJECT_TYPES.map((typeItem) => {
            const active = config.projectType === typeItem.id;
            return (
              <button
                key={typeItem.id}
                type="button"
                onClick={() => setType(typeItem.id)}
                className={`rounded-[8px] px-2.5 py-1.5 text-left font-ui font-bold text-[11.5px] leading-tight transition-colors border ${
                  active
                    ? 'bg-neon-green text-black-blue border-neon-green'
                    : 'bg-black-blue text-[#d0d7de] border-white/10 hover:border-neon-green/45 hover:text-white'
                }`}
              >
                {typeItem.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-col gap-1.5">
          <span className="font-ui font-semibold text-[11.5px] text-grey">
            Scale
          </span>
          <div className="flex flex-wrap gap-1">
            {SCALE_OPTIONS.map((scaleItem) => {
              const active = config.scale === scaleItem.id;
              return (
                <button
                  key={scaleItem.id}
                  type="button"
                  onClick={() => setScale(scaleItem.id)}
                  className={`rounded-[6px] px-2.5 py-1 font-ui font-bold text-[11px] border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-neon-green/20 text-neon-green border-neon-green/70'
                      : 'bg-black-blue text-grey border-white/10 hover:text-white'
                  }`}
                >
                  {scaleItem.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-ui font-semibold text-[11.5px] text-grey">
            Timeline Pace
          </span>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'standard', label: 'Standard' },
                { id: 'priority', label: 'Priority' },
              ] as const
            ).map((paceItem) => {
              const active = config.pace === paceItem.id;
              return (
                <button
                  key={paceItem.id}
                  type="button"
                  onClick={() => setPace(paceItem.id)}
                  className={`rounded-[6px] px-2.5 py-1 font-ui font-bold text-[11px] border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-neon-green/20 text-neon-green border-neon-green/70'
                      : 'bg-black-blue text-grey border-white/10 hover:text-white'
                  }`}
                >
                  {paceItem.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="font-ui font-semibold text-[11.5px] text-grey">
          Optional Add-ons
        </span>
        <div className="flex flex-wrap gap-1.5">
          {PROJECT_ADDONS.map((addon) => {
            const active = config.addons.includes(addon.id);
            return (
              <button
                key={addon.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAddon(addon.id)}
                className={`rounded-full px-2.5 py-1 font-ui font-semibold text-[11px] border transition-colors ${
                  active
                    ? 'bg-neon-green text-black-blue border-neon-green'
                    : 'bg-black-blue text-[#d0d7de] border-white/12 hover:border-neon-green/50 hover:text-neon-green'
                }`}
              >
                {active ? `✓ ${addon.shortLabel.replace(/^\+\s*/, '')}` : addon.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-[10px] bg-black-blue border border-neon-green/30 p-3 flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <div>
            <span className="block font-ui text-[11px] font-semibold text-grey">
              Indicative Estimate
            </span>
            <span className="font-ui font-bold text-[18px] leading-tight text-neon-green">
              {estimate.budgetRangeLabel}
            </span>
          </div>
          <div className="text-right">
            <span className="block font-ui text-[11px] font-semibold text-grey">
              Timeline
            </span>
            <span className="font-ui font-bold text-[13px] text-white">
              {estimate.timelineLabel}
            </span>
          </div>
        </div>

        <p className="m-0 font-body text-[11.5px] leading-snug text-[#d0d7de]">
          <strong className="text-white">Stack:</strong>{' '}
          {estimate.recommendedStack.join(', ')}
        </p>

        <ul className="m-0 pl-4 list-disc text-[11px] leading-snug text-grey marker:text-neon-green">
          {estimate.milestones.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>

        <p className="m-0 font-body text-[10.5px] text-grey/80">
          Ballpark scope estimate · Final quote confirmed after a short discovery chat.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSendScope(estimate)}
          className="flex-1 h-9 rounded-[8px] bg-neon-green text-black-blue font-ui font-bold text-[12px] hover:brightness-105 transition-[filter]"
        >
          Send Scope to Sneh →
        </button>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="h-9 rounded-[8px] bg-dark-blue text-white border border-white/15 px-3 font-ui font-bold text-[12px] hover:border-neon-green hover:text-neon-green transition-colors"
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
