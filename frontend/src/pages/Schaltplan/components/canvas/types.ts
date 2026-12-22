// SPDX-License-Identifier: AGPL-3.0-or-later

import type { PanStartState } from '../../utilsSchaltCanvas'

export type { PanStartState }

export interface ContextMenuState {
  type: 'node' | 'component'
  targetId: string
  title: string
  x: number
  y: number
}

export interface ComponentDraft {
  type: string
  label: string
  value: string
}

export type SelectedElement =
  | { type: 'node'; id: string; name: string }
  | { type: 'component'; id: string }
