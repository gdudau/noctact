import { useContext } from 'react'
import { Check } from 'lucide-react'
import { memberId } from '../library/members'
import type { Track } from '../sources/local'
import { markTitle } from './plays'
import { Played } from './useHistory'
import './history.css'

export function Mark({track}:{track:Track}) {
  const time = useContext(Played).marks.get(memberId(track))
  if (!time) return null
  return <span className="played" role="img" aria-label={markTitle(time)} title={markTitle(time)}><Check size={12} strokeWidth={3}/></span>
}
