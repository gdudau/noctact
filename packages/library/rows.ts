const spare = 12
const step = 8

// Which rows are drawn. A few more on both sides keep scrolling smooth, and the steps keep the page from being redrawn at every pixel.
export function drawn(top:number,height:number,row:number,count:number) {
  const from = Math.floor(top/row)-spare, to = Math.ceil((top+height)/row)+spare
  const end = Math.min(count,Math.ceil(Math.max(0,to)/step)*step)
  return {from:Math.min(end,Math.max(0,Math.floor(from/step)*step)),to:end}
}

export const rowHeight = (list:HTMLElement)=>list.querySelector<HTMLElement>('.trackRow[data-id]')?.offsetHeight||32

// Works also for a row that is not drawn now.
export function reveal(list:HTMLElement,index:number) {
  const row = rowHeight(list), top = index*row
  const head = list.querySelector<HTMLElement>('.headings')?.offsetHeight??0
  if (top<list.scrollTop) list.scrollTop = top
  else if (head+top+row>list.scrollTop+list.clientHeight) list.scrollTop = head+top+row-list.clientHeight
}
