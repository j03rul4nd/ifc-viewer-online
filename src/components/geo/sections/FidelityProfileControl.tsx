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
import type { CatastroStatus } from '../../../lib/geo/catastro-source'
import { useGeoCtl } from '../useGeoController'
import { Caption, Choices, Hint } from '../ui'

export function FidelityProfileControl() {
  const { t } = useTranslation('geo')
  const ctl = useGeoCtl()
  const s = useGeoStore(useShallow((st) => ({
    chosen: st.fidelityProfile, plan: st.fidelityPlan, catastro: st.sceneReport?.catastro,
  })))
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
      {s.plan && <FidelityBudget plan={s.plan} catastro={s.catastro} />}
      {eff.id === 'offline' && misses > 0 && <Hint active>{t('quick.profile.noCache', { count: misses })}</Hint>}
    </>
  )
}

/**
 * What the panel says about a Catastro the plan admitted (T-361): nothing when
 * it arrived or was not asked for, "on its way" while the late pass runs, and
 * the reason when it did not arrive. Never silent about a planned source.
 */
export function catastroNotice(
  planned: boolean, status: CatastroStatus | undefined,
): { key: 'sourcePending' } | { key: 'sourceMissing'; reason: 'timeout' | 'error' | 'empty' | 'noCacheSource' } | null {
  if (!planned || !status || status === 'ok' || status === 'off') return null
  if (status === 'pending') return { key: 'sourcePending' }
  return { key: 'sourceMissing', reason: status === 'no-cache' ? 'noCacheSource' : status }
}

export function FidelityBudget({ plan, catastro }: { plan: FidelityPlan; catastro?: CatastroStatus }) {
  const { t } = useTranslation('geo')
  const skipped = plan.layers.filter((l) => !l.on)
  const notice = catastroNotice(plan.layers.some((l) => l.id === 'catastro' && l.on), catastro)
  return (
    <div className="flex flex-col gap-0.5" data-testid="fidelity-budget">
      <Hint active>
        {t('quick.profile.budget', {
          dl: plan.downloadMB, dlMax: plan.downloadLimitMB,
          mem: plan.memoryMB, memMax: plan.memoryLimitMB,
          fps: Math.round(1000 / plan.frameMs),
        })}
      </Hint>
      <Hint>{t('quick.profile.heap', { heap: plan.heapMB, peak: plan.peakHeapMB })}</Hint>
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
      {notice && (
        <Hint active={notice.key === 'sourceMissing'}>
          {t(`quick.profile.${notice.key}`, {
            layer: t('quick.profile.layer.catastro'),
            reason: notice.key === 'sourceMissing' ? t(`quick.profile.reason.${notice.reason}`) : '',
          })}
        </Hint>
      )}
    </div>
  )
}
