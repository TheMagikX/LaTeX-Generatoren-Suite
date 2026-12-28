// SPDX-License-Identifier: AGPL-3.0-or-later

import { ChartArea } from 'lucide-react'
import { GeneratorHeader } from '../../../components/HeaderSection'
import { COMPONENT_VERSIONS } from '../../versions'
import type { HistoryActions } from '../../../hooks/useGeneratorHistory'

interface VerteilungenHeaderProps {
  onCompile: () => void
  onReset: () => void
  isCompiling: boolean
  latexCode: string | null
  history?: HistoryActions
}

export const VerteilungenHeader = ({
  onCompile,
  onReset,
  isCompiling,
  latexCode,
  history,
}: VerteilungenHeaderProps) => {
  return (
    <GeneratorHeader
      title="Verteilungen"
      icon={<ChartArea size={24} />}
      version={COMPONENT_VERSIONS.verteilungen}
      history={history}
      onReset={onReset}
      onCompile={onCompile}
      isCompiling={isCompiling}
      latexCode={latexCode}
      texFilename="verteilungen.tex"
    />
  )
}
