import { useMemo } from 'react'
import type { Play } from '../history/plays'
import { filled, pool } from '../library/smart'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'

export function useSmart(lists:Playlist[],tracks:Track[],plays:Play[]) {
  const source = useMemo(()=>pool(lists,tracks,plays),[lists,tracks,plays])
  return {source,lists:useMemo(()=>filled(lists,source),[lists,source])}
}
