import {mkdirSync,readFileSync,writeFileSync,readdirSync,unlinkSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const owner = 'Kleinrat'
const site = 'https://kleinrat.github.io/Kleinrat/'
const featured = new Map([
  [1451521526, ['MoonFriction','表格数据校验','moonfriction','检查表格中的重复编号、字段类型和跨表引用。']],
  [1413417557, ['MoonTrip','旅行路书规划','moontrip','为杭州和成都排一份路书，看看换一站要花多少时间。']],
  [1479552369, ['AtlasPatch','增量纹理图集','atlaspatch','把图标排进纹理图集，只更新发生变化的区域。']],
  [1510083018, ['MoonBit Skill','黑客松参赛工具','tool','从选题查重到提交前自查，整理 MoonBit 黑客松参赛步骤。']]
])
const classes = [
  ['game','游戏开发',/\b(game|gaming|godot|unity|arcade|pygame|games)\b|游戏/],
  ['ai','智能应用',/\b(ai|llm|ml|gpt|rag|agent|agents|chatbot|pytorch|transformers)\b|智能体|模型推理|机器学习/],
  ['writing','文档笔记',/\b(docs?|notes?|blog|tutorial|handbook|wiki)\b|笔记|文档|博客/],
  ['data','数据处理',/\b(data|csv|sql|dataset|database|analytics|visualization)\b|数据|可视化/],
  ['tool','开发工具',/\b(cli|terminal|skill|tools?|command|script|utility|utilities|plugin)\b|命令行|工具/],
  ['library','程序库',/\b(library|sdk|lib|framework|package|parser|module)\b|组件库|依赖库/],
  ['app','应用程序',/\b(ios|android|mobile|flutter|desktop|macos|swift|kotlin|app)\b|小程序|桌面应用/],
  ['web','网站开发',/\b(website|web|site|homepage|html|css|react|vue|svelte|frontend|portfolio)\b|网站|网页|前端/]
]
export const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const clean = s=>String(s??'').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()
function clip(s,n){
  let size=0,txt=''
  for(const c of s){size+=c.codePointAt(0)>255?2:1;if(size>n)return txt+'…';txt+=c}
  return txt
}
export function select(repos){
  const seen=new Set()
  return repos.filter(r=>{
    if(!r||r.owner?.login!==owner||r.private!==false||r.visibility!=='public'||r.archived||r.disabled||r.fork||
      !Number.isSafeInteger(r.id)||r.id<=0||seen.has(r.id)||!/^[a-zA-Z0-9._-]{1,100}$/.test(r.name)||/^\.+$/.test(r.name)||
      r.name.toLowerCase()===owner.toLowerCase())return false
    seen.add(r.id);return true
  }).map(r=>{
    const desc=clean(r.description),language=clean(r.language)
    const signal=[r.name,...(r.topics||[]),desc,language].join(' ').replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' ').toLowerCase()
    const [kind,category]=classes.find(c=>c[2].test(signal))||['other','开源项目']
    const [title,subtitle,icon,body]=featured.get(r.id)||[r.name,category,kind,desc||[language,category].filter(Boolean).join(' · ')]
    return {id:r.id,url:'https://github.com/'+owner+'/'+r.name,name:r.name,title,subtitle,icon,body:clip(body,150),
      order:[...featured.keys()].indexOf(r.id),created:r.created_at,language}
  }).sort((a,b)=>(a.order<0?99:a.order)-(b.order<0?99:b.order)||b.created.localeCompare(a.created)||b.id-a.id)
}
async function api(path,query){
  const token=process.env.GITHUB_TOKEN
  const res=await fetch('https://api.github.com/'+path,{
    headers:{Accept:'application/vnd.github+json','User-Agent':'Kleinrat-profile',...(token?{Authorization:'Bearer '+token}:{})},
    signal:AbortSignal.timeout(30000),redirect:'error',
    ...(query?{method:'POST',body:JSON.stringify({query})}:{})
  })
  if(!res.ok)throw new Error(path+' HTTP '+res.status)
  return res.json()
}
export async function repositories(request=api){
  const repos=[]
  for(let page=1;;page++){
    const rows=await request('users/'+owner+'/repos?type=owner&sort=created&direction=desc&per_page=100&page='+page)
    if(!Array.isArray(rows)||rows.some(r=>!r.id||!r.name||!r.visibility||!r.owner?.login||typeof r.private!=='boolean'))throw new Error('Incomplete repository response')
    repos.push(...rows)
    if(rows.length<100)break
  }
  if(!repos.some(r=>r.id===1479304172&&r.name===owner&&r.owner.login===owner&&r.visibility==='public'))throw new Error('Missing profile repository, refusing to replace the index')
  return repos
}
async function activity(){
  const result=await api('graphql','query { user(login:"Kleinrat") { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }')
  const c=result.data?.user?.contributionsCollection?.contributionCalendar
  if(!c?.weeks?.length||result.errors)throw new Error(result.errors?.[0]?.type||'No calendar data')
  return c
}
const colors=':root{--ink:#272727;--type:#222;--fg:#545454}@media(prefers-color-scheme:dark){:root{--ink:#ccc;--type:#f0f0f0;--fg:#bdbdbd}}'
const svg=(w,h,label,content)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'"><title>'+esc(label)+'</title><style>'+colors+'</style>'+content+'</svg>\n'
const label=p=>p.title+' · '+p.subtitle
export function card(p,small){
  let line='',em=0
  for(const ch of p.title){
    const width=/[WMwm]/.test(ch) ? 1.14 : /[A-Z]/.test(ch) ? .83 : /[iltrjf. -]/.test(ch) ? .44 : .68
    if(em+width>(small?10.5:16)){line+='…';em+=1;break}
    line+=ch
    em+=width
  }
  const width=small?190:420, height=small?77:95
  const size=Math.min(small?20:24,Math.floor((width-26)/em))
  return svg(width,height,label(p),
    '<g text-anchor="middle"><text x="50%" y="'+(small?29:37)+'" font-family="Georgia,Times New Roman,serif" font-style="italic" font-weight="bold" font-size="'+size+'" fill="var(--type)">'+esc(line)+'</text>'+
    '<text x="50%" y="'+(small?53:64)+'" font-size="'+(small?14:15)+'" font-family="PingFang SC,Microsoft YaHei,sans-serif" letter-spacing="1.4" fill="var(--fg)">'+esc(p.subtitle)+'</text></g>'+
    '<path d="M9 '+(height-6)+'q'+(width*.5)+' -3 '+(width-18)+' -.6" stroke="var(--ink)" opacity=".38" stroke-width=".9" fill="none"/>')
}
function readme(projects){
  const head='<p align="center">\n  <a href="'+site+'"><img src="./assets/paper.jpg" alt="Kleinrat · 洛琪希在海边伏案书写，点击打开完整手绘主页" width="100%"></a><br>\n  <a href="'+site+'"><img src="./assets/notebook.svg" width="100%" alt="翻开手绘主页"></a><br>\n'
  const rows=[]
  for(let i=0;i<projects.length;i+=2){
    rows.push(projects.slice(i,i+2).map(p=>{
      const src='./assets/projects/'+p.id
      return '<a href="'+p.url+'" title="'+esc(label(p))+'"><picture><source media="(max-width: 660px)" srcset="'+src+'-small.svg"><img src="'+src+'.svg" alt="'+esc(label(p))+'" width="49%"></picture></a>'
    }).join(''))
  }
  return head+'  '+rows.join('<br>\n  ')+'\n</p>\n'
}
function calendar(c){
  const weeks=c?.weeks
  if(!weeks?.length)return '<p><a href="https://github.com/Kleinrat#year-list-container">在 GitHub 查看贡献记录 ↗</a></p>'
  const last=weeks.at(-1).contributionDays.at(-1).date
  let month='',months='',cells=''
  weeks.forEach(({contributionDays:days},w)=>{
    const m=days[0].date.slice(5,7)
    if(month!==m && (w>1||days[0].date.slice(-2)<='10')&&w<weeks.length-1){
      month=m;months+='<span style="grid-column:'+(w+1)+';grid-row:1">'+Number(m)+'月</span>'
    }
    days.forEach(({date,contributionCount:n},d)=>{
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isSafeInteger(n)||n<0)throw Error('Invalid day')
      const level=n===0?0:n<=2?1:n<=5?2:n<=9?3:4
      cells+='<i class="l'+level+'" style="grid-column:'+(w+1)+';grid-row:'+(d+2)+';--tilt:'+((w*5+d*3)%9-4)+'deg" title="'+date+' · '+n+' 次贡献"></i>'
    })
  })
  return '<div class="totals">过去一年共 <b>'+Number(c.totalContributions)+'</b> 次贡献</div><div class="days" tabindex="0" aria-label="GitHub 每日贡献"><div class="squares" style="--n:'+weeks.length+'">'+months+cells+'</div></div><div class="legend"><time>截至 '+esc(last)+'</time><div>少 <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> 多</div></div>'
}
function entry(p){
  return '<a class="project" href="'+p.url+'"><span class="ptext"><strong>'+esc(p.title)+'</strong><span class="subtitle">'+esc(p.subtitle)+'</span></span><span class="arrow" aria-hidden="true">↗</span><span class="desc">'+esc(p.body)+'</span></a>'
}
export function render(projects,cal){
  const slots={PROJECTS:projects.map(entry).join('\n'),CALENDAR:calendar(cal)}
  return readFileSync(new URL('./page.html',import.meta.url),'utf8').replace(/@@(PROJECTS|CALENDAR)@@/g,(_,key)=>slots[key])
}
export function build(repos,cal){
  const projects=select(repos)
  const page=render(projects,cal)
  const dir='assets/projects/'
  const files=new Map()
  for(const p of projects){
    files.set(p.id+'.svg',card(p,false))
    files.set(p.id+'-small.svg',card(p,true))
  }
  mkdirSync(dir,{recursive:true})
  for(const name of readdirSync(dir)){
    if(/^\d+(-small)?\.svg$/.test(name)&&!files.has(name))unlinkSync(dir+name)
  }
  for(const [name,content] of files)writeFileSync(dir+name,content)
  const path='README.md',old=readFileSync(path,'utf8')
  const start='<!-- projects:start -->',end='<!-- projects:end -->'
  if(old.split(start).length!==2||old.split(end).length!==2||old.indexOf(start)>old.indexOf(end))throw new Error('Missing or invalid project markers')
  writeFileSync(path,old.slice(0,old.indexOf(start))+start+'\n'+readme(projects)+old.slice(old.indexOf(end)))
  mkdirSync('_site',{recursive:true})
  for(const f of ['kleinrat.png','avatar.png','noir.png'])copyFileSync('assets/'+f,'_site/'+f)
  writeFileSync('_site/index.html',page)
  console.log('Projects:',projects.map(p=>p.name).join(', '),'| Contribution calendar:',cal?.totalContributions??'unavailable')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const repos=await repositories()
  const cal=await activity().catch(e=>{console.warn('::warning::Calendar unavailable: '+e.message);return null})
  build(repos,cal)
}
