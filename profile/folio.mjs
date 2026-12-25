// Each linked image is a strip of the same page. The README can use ordinary
// GitHub links and responsive pictures without client-side CSS or scripts.
export const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const label = p => p.title+' · '+p.subtitle
const serif = 'Georgia,Times New Roman,serif'
const kai = 'Kaiti SC,STKaiti,KaiTi,Songti SC,Noto Serif CJK SC,serif'
const sans = 'PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif'
const num = n => +n.toFixed(2)
const line = (a,b,y,opacity=.45) =>
  `<path d="M${a} ${y}Q${(a+b)/2} ${y-2.6} ${b} ${y-.3}" stroke="#79746d" stroke-width="1.1" opacity="${opacity}" fill="none"/>`

function paper(width,height,title,content,binding){
  let margin=''
  if(binding){
    margin='<path d="M34 0v'+height+' M36 0v'+height+'" stroke="#80796f" opacity=".15"/>'
    for(let y=36;y<height;y+=42)margin+='<circle cx="17" cy="'+y+'" r="4" fill="#efefee" stroke="#c8c6c1" stroke-width=".85"/>'
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" preserveAspectRatio="none" style="background-color:#fcfbf8">
<title>${esc(title)}</title>
<defs><filter id="fiber" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency=".62 .72" numOctaves="3" seed="27" stitchTiles="stitch"/>
<feColorMatrix values="0 0 0 0 .27  0 0 0 0 .23  0 0 0 0 .16  .17 .055 0 0 -.099"/>
</filter></defs>
<rect x="-3" y="-3" width="${width+6}" height="${height+6}" fill="#fcfbf8" shape-rendering="crispEdges"/><rect width="100%" height="100%" filter="url(#fiber)" opacity=".67"/>
${margin}<g fill="#252422" font-family="${sans}">${content}</g></svg>\n`
}

// Reserve space for a wide Latin glyph or a full Chinese character and keep
// closing punctuation with the previous line. The link has the complete text.
function wrap(text,limit,rows){
  const chars=Array.from(text),out=[]
  while(chars.length && out.length<rows){
    let used=0,count=0
    for(const ch of chars){
      const em=/[WMwm]/.test(ch)?1.06:/[A-Z]/.test(ch) ? .8 : /[iltrjf. -]/.test(ch) ? .44 : ch.codePointAt(0)>255?1:.68
      if(used+em>limit)break
      used+=em
      count++
    }
    // Keep English words together where one whole word fits on a line.
    if(count<chars.length&&/[a-zA-Z0-9]/.test(chars[count])){
      let at=count
      while(at>0&&/[a-zA-Z0-9]/.test(chars[at-1]))at--
      if(at>0&&at>=count*.45)count=at
    }
    if(count>1&&/^[。！？、，；：）]/.test(chars[count]||''))count--
    out.push(chars.splice(0,Math.max(1,count)).join('').trim())
  }
  if(chars.length)out[rows-1]=Array.from(out[rows-1]).slice(0,-2).join('')+'…'
  return out
}

export function card(p,small,side='left'){
  const single=side==='full', left=side!=='right', right=side!=='left'
  const w=(small?192:512)*(single?2:1), h=small?(single?102:150):126
  const x=small?(left?18:12):(left?62:31)
  const end=w-(small?(right?18:12):(right?62:31))
  const width=end-x
  const stacked=small&&!single
  const size=small?17:26
  const subSize=small?12.5:15
  const room=width-(stacked?0:p.subtitle.length*subSize+24)-(small?20:32)
  const name=wrap(p.title,room/size,1)[0]
  const titleY=small?30:42
  const subtitle=stacked?`x="${x}" y="52"`:'dx="16"'
  const bodySize=small?13.5:15.5
  const limit=width/bodySize
  let desc=wrap(p.body,limit,stacked?3:2)
  if(desc.length===2&&Array.from(desc[1]).length<5){
    const balanced=wrap(p.body,limit*.71,2)
    if(!balanced[1]?.endsWith('…'))desc=balanced
  }
  const y0=small?(stacked?80:61):76
  const arrow=small?11:15
  const content=`<text x="${x}" y="${titleY}"><tspan font-family="${serif}" font-weight="bold" font-size="${size}" font-style="italic" letter-spacing="-.3">${esc(name)}</tspan><tspan ${subtitle} font-size="${subSize}" fill="#696761" letter-spacing=".4">${esc(p.subtitle)}</tspan></text>
<path d="M0 ${arrow}L${arrow} 0H${num(arrow*.39)}M${arrow} 0V${num(arrow*.61)}" transform="translate(${end-arrow-2} ${titleY-arrow})" stroke="#797773" stroke-width="1.2" stroke-linecap="round" fill="none"/>
${desc.map((s,i)=>`<text x="${x}" y="${y0+i*(small?20:24)}" fill="#4c4b47" font-size="${bodySize}">${esc(s)}</text>`).join('')}
${line(x,end,h-3,.33)}`
  return paper(w,h,label(p),content,!small&&left)
}

const shades=['#f1f0ed','#d1d0cc','#a1a09e','#686765','#343331']
export function activitySheet(cal,small){
  const w=small?384:1024, h=small?240:410, x=small?18:56
  const center=w/2, gap=small?63:100, mid=small?35:56
  const heading=`<text x="${center}" y="${mid}" text-anchor="middle" font-family="${kai}" font-weight="600" letter-spacing="2.5" font-size="${small?19:27}">代码足迹</text>`
  let content=heading+line(x,center-gap,mid-8,.66)+line(center+gap,w-x,mid-8,.66)
  let title='代码足迹'
  if(cal?.weeks?.length){
    const weeks=cal.weeks, total=Number(cal.totalContributions)
    const last=weeks.at(-1).contributionDays.at(-1).date
    if(!Number.isSafeInteger(total)||total<0)throw Error('Invalid contribution total')
    title+=' · 过去一年共 '+total+' 次贡献 · 截至 '+last
    content+=`<text x="${center}" y="${small?61:94}" font-size="${small?13:16}" fill="#55524e" text-anchor="middle">过去一年共 <tspan font-family="${serif}" font-weight="bold" font-style="italic" font-size="${small?17:22}">${total}</tspan> 次贡献</text>`
    const pitch=(w-x*2)/weeks.length, box=num(pitch*.764), top=small?92:143
    let labelAt=-5,month=''
    weeks.forEach(({contributionDays:days},i)=>{
      const m=days[0].date.slice(5,7),start=num(x+i*pitch+1)
      if(m!==month&&(!small||Number(m)%2===1)&&i-labelAt>=3&&i<weeks.length-1&&(i>1||days[0].date.slice(-2)<='10')){
        month=m;labelAt=i
        content+=`<text x="${start}" y="${top-(small?8:11)}" font-size="${small?10:13}" fill="#68645f">${Number(m)}月</text>`
      }
      content+='<g stroke="#aaa7a1" stroke-width="'+(small ? .35 : .58)+'">'
      for(const [j,day] of days.entries()){
        const n=day.contributionCount, level=n===0?0:n<=2?1:n<=5?2:n<=9?3:4
        const y=num(top+j*pitch), angle=(i*5+j*3)%9-4
        content+=`<rect x="${start}" y="${y}" width="${box}" height="${box}" rx="${num(box*.18)}" fill="${shades[level]}" transform="rotate(${angle} ${num(start+box/2)} ${num(y+box/2)})"/>`
      }
      content+='</g>'
    })
    const baseline=small?164:297, step=small?13:18, font=small?11:14
    content+=`<g font-size="${font}" fill="#605c57"><text x="${x}" y="${baseline}">截至 ${esc(last)}</text><text x="${w-x-step*7}" y="${baseline}">少</text><text x="${w-x}" y="${baseline}" text-anchor="end">多</text></g>`
    shades.forEach((fill,i)=>{
      content+=`<rect x="${num(w-x-(5.65-i)*step)}" y="${baseline-font+1}" width="${font-1}" height="${font-1}" rx="2" stroke="#afa9a2" stroke-width=".45" fill="${fill}"/>`
    })
  }else{
    content+=`<text x="${center}" y="${h/2}" text-anchor="middle" font-size="16">贡献记录暂未同步</text>`
  }
  const footer=small?216:371
  content+=line(x,w-x,small?186:330,.75)
  content+=`<text x="${x}" y="${footer}" font-family="${serif}" font-size="${small?14:18}" font-style="italic">Kleinrat / GitHub</text><text x="${w-x}" y="${footer}" font-family="${kai}" text-anchor="end" letter-spacing="1" font-size="${small?13:17}">返回扉页 ↑</text>`
  return paper(w,h,title,content,!small)
}

export function readme(projects,site){
  const picture=(link,base,ext,alt,width=100)=>
    `<a href="${link}"><picture><source media="(max-width: 740px)" srcset="./assets/${base}-small.${ext}"><img align="top" width="${width}%" src="./assets/${base}.${ext}" alt="${esc(alt)}"></picture></a>`
  const strips=[picture(site+'#blue','folio','jpg','Kleinrat · 洛琪希在海边伏案书写 · 蓝白版 ↗ · 手边的项目')]
  for(let i=0;i<projects.length;i+=2){
    const pair=projects.slice(i,i+2)
    strips.push(pair.map(p=>picture(p.url,'projects/'+p.id,'svg',label(p)+' · '+p.body,100/pair.length)).join(''))
  }
  strips.push(picture('#folio','projects/activity','svg','代码足迹 · 过去一年的贡献日历 · 返回扉页'))
  return '<p align="center"><a name="folio"></a>\n  '+strips.join('<br>\n  ')+'\n</p>\n'
}
