import type { Track } from '../sources/local'

// Rows dragged inside the window. Files from outside never pass through here.
let tracks:Track[] = []
export const dragged = {
  start(items:Track[]) {tracks = items},
  peek:()=>tracks,
  end() {tracks = []},
  take() {
    const items = tracks
    tracks = []
    return items
  }
}
