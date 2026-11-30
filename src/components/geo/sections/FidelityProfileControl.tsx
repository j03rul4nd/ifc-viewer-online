// ─── FidelityProfileControl (T-359a, FUSION F6) ───────────────────────────────
// The fidelity profile picker of the Environment panel, and the budget it
// spends: estimated MB downloaded and memory against the profile's limits,
// and every optional layer left out with the reason it was left out.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useGeoStore } from '../../../stores/geoStore'
import {
  FIDELITY_PROFILES, effectiveFidelityProfile, type FidelityPlan,
} from '../../../lib/geo/scene-presets'
import { forcesFastFidelity } from '../../../lib/geo/scene-budget'
import { offlineMisses, onOfflineMiss } from '../../../lib/geo/net-gate'
import { useGeoCtl } from '../useGeoController'
import { Caption, Choices, Hint } from '../ui'

export function FidelityProfileControl() {
  const { t } = useTranslation('geo')
  const ctl = useGeoCtl()
  const s = useGeoStore(useShallow((st) => ({ chosen: st.fidelityProfile, plan: st.fidelityPlan })))
  const lowMemory = forcesFastFidelity()
  const eff = effectiveFidelityProfile(s.chosen, lowMemory)
  const [misses, setMisses] = useState(offlineMisses)
  useEffect(() => onOfflineMiss(setMisses), [])

  return (
    <>
      <Caption>{t('quick.profile.title')}</Caption>
      <Choices
        label={t('quick.profile.title')}
        minWidth={70}
        options={FIDELITY_PROFILES.map((p) => ({
          id: p.id,
          label: t(`quick.profile.${p.id}.name`),
          active: eff.id === p.id,
        }))}
        onSelect={(id) => ctl.setFidelityProfile(id)}
      />
      <Hint>{t(`quick.profile.${eff.id}.desc`)}</Hint>
      {eff.forced && <Hint active>{t('quick.profile.forced')}</Hint>}
      {s.plan && <FidelityBudget plan={s.plan} />}
      {eff.id === 'offline' && misses > 0 && <Hint active>{t('quick.profile.noCache', { count: misses })}</Hint>}
    </>
  )
}

export function FidelityBudget({ plan }: { plan: FidelityPlan }) {
  const { t } = useTranslation('geo')
  const skipped = plan.layers.filter((l) => !l.on)
  return (
    <div className="flex flex-col gap-0.5" data-testid="fidelity-budget">
      <Hint active>
        {t('quick.profile.budget', {
          dl: plan.downloadMB, dlMax: plan.downloadLimitMB,
          mem: plan.memoryMB, memMax: plan.memoryLimitMB,
          fps: Math.round(1000 / plan.frameMs),
        })}
      </Hint>
      {plan.peakMemoryMB > plan.memoryMB && (
        <Hint>{t('quick.profile.peak', { peak: plan.peakMemoryMB, memMax: plan.memoryLimitMB })}</Hint>
      )}
      {skipped.map((l) => (
        <Hint key={l.id}>
          {t('quick.profile.skipped', {
            layer: t(`quick.profile.layer.${l.id}`),
            reason: t(`quick.profile.reason.${l.reason ?? 'profile'}`),
          })}
        </Hint>
      ))}
    </div>
  )
}
