'use strict'
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),unique=x=>Array.from(new Set(x)),val=id=>$(id)?.value?.trim()??'',ico=name=>`<i data-lucide="${name}"></i>`,btn=(cmd,label,cls='ghost',icon='')=>`<button type="button" class="${cls}" data-act="${esc(cmd)}">${icon?ico(icon):''}${esc(label)}</button>`,link=(i,l,cls='btn ghost')=>`<a class="${cls}" href="#${i}">${esc(l)} ${ico('arrow-up-right')}</a>`,options=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join(''),select=(id,l,a,v)=>`<label>${l}<select id="${id}">${options(a,v)}</select></label>`,field=(id,l,v='',type='text',extra='')=>`<label>${l}<input id="${id}" value="${esc(v)}" type="${type}" ${extra}></label>`,area=(id,l,v='',n=4)=>`<label>${l}<textarea id="${id}" rows="${n}" maxlength="${id==='draft'||id.startsWith('agent')?60000:4000}">${esc(v)}</textarea></label>`
const tabs=['工作總覽','課後回饋','班級週報','學生資料庫','教材設計','紀錄審核','程式實驗室','教案共備'],icons=['layout-dashboard','messages-square','chart-column','library-big','palette','workflow','square-terminal','network']
const local=!!document.body.dataset.session,storeKey='kystr-v3',demo=()=>({rows:structuredClone(SEED),log:[],plans:{},arts:{},limit:70,picks:[]})
let platforms={},S=demo(),rev=0,hooks=[],cur='S02-2',mode='table',fil='全部',query='',art=0,ratio=1.25,role='家長',notes=[],examples={},clockTimer,notifyTimer,busy=false,planM=[10,35,50,15,10],page=0,lab=0,playing=false,dirty=false
const modal=$('modal'),row=()=>S.rows.find(x=>x.id===cur)||S.rows[0],group=()=>S.rows.filter(x=>x.group===row()?.group),mine=()=>group().filter(x=>x.student===row()?.student).sort((a,b)=>a.day.localeCompare(b.day)||a.lesson-b.lesson||roundOf(a)-roundOf(b)),allUnit=()=>group().filter(x=>x.unit===row()?.unit&&roundOf(x)===roundOf(row())),unit=()=>allUnit().filter(x=>lessonLanguage(x)===lessonLanguage()),active=()=>unit().filter(x=>latest(x)&&!x.done&&statusOf(x)!=='已完成')
function statusOf(r){return r.score===null?'待補交':r.score<S.limit?'需補練':!r.complete?'進行中':'已完成'}
function pill(r){let x=statusOf(r)+(r.done?' · 已結案':!latest(r)?' · 已重測':'');return `<span class="pill ${x==='待補交'?'red':x==='已完成'?'':'warn'}">${x}</span>`}
function stats(rows){let a=rows.filter(x=>x.score!==null),tenths=a.reduce((a,x)=>a+Math.round(x.score*10),0),average=n=>n?Math.floor((tenths*2+n)/(2*n))/10:'—';return {n:a.length,sum:tenths/10,avg:average(a.length),all:average(rows.length),miss:rows.length-a.length,low:a.filter(x=>x.score<S.limit).length}}
function mapped(r){let a={初階:['Scratch 實戰','Scratch 菁英'],中階:['Python 程式開發','Python 程式進階','JavaScript 程式開發'],高階:['HTML5 網頁程式開發','網路與資料庫應用','演算法研究與應用']}[r.level];return r.mode==='實體'?'實體課 L'+r.lesson:(a?.[Math.floor((r.lesson-1)/15)]||'超出映射範圍')+' L'+((r.lesson-1)%15+1)}
function source(r){return `單元：${r.unit}，節次 L${r.lesson}，教材：${mapped(r)}，進度：${r.complete?'已完成':'未完成，停在'+r.stop}。${r.score===null?'缺交，分數未知。':r.score+' 分。'}驗收：${r.proof} ${r.mode==='實體'?'動腦時間：'+punctuate(r.brain):''} 下一步：${punctuate(r.next)}${r.tests}`}
function escGroupNotice(){
 const all=allUnit(),other=all.filter(x=>lessonLanguage(x)!==lessonLanguage())
 if(!other.length)return ''
 return '<p class="rule">混合教材班 · 本頁只計 '+lessonLanguage()+' 組 '+unit().length+' 人。'+unique(other.map(x=>lessonLanguage(x))).map(l=>l+' 組 '+other.filter(x=>lessonLanguage(x)===l).length+' 人').join('、')+' 另行統計與備課，請從目前課堂切換。</p>'
}
function brief(){let a=stats(unit()),open=actionable(),low=open.filter(x=>x.score!==null&&x.score<S.limit);return `${row().unit}單元共 ${unit().length} 人。有效成績 ${a.n} 筆，總分 ${a.sum}，${a.n?'平均 '+a.avg:'尚無實繳，無法計算平均'}。缺交 ${a.miss} 人，低於 ${S.limit} 分 ${a.low} 人。${open.length<unit().length?'統計保留歷史，已結案或已有重測者不另派任務。':''}${open.some(x=>x.score===null)?'請先核對缺交原因。':''}${!open.length?'本回合無待派任務。':low.length?'補練任務：'+unique(low.map(x=>assignment(x))).join('、')+'。':!open.some(x=>x.score!==null)?'先取得作品，再評估練習需求。':open.some(x=>x.score!==null&&!x.complete)?'先補完作品，再核對達標情形。':a.miss?'僅已繳且達標者可安排延伸任務。':'請安排進階挑戰。'}`}
function feedback(r){if(r.proof.startsWith('【舊課待核】'))r={...r,proof:'新單元的驗收證據尚待確認'};if(role==='學生')return `這堂「${r.unit}」${r.complete?'已完成':'進行到'+r.stop+'，還沒完成'}。你目前的紀錄是「${r.proof}」${r.score===null?'請先補交作品，再一起核對結果。':'練習得分 '+r.score+' 分。'}\n下次挑戰：${punctuate(assignment(r))}\n自我檢核：${selfCheck(r)}${r.tests?'\n教師示範：'+r.tests:''}`;return `${role==='家長'?'家長您好，這堂':'這堂'}「${r.unit}」課程${r.complete?'已完成':'進行到'+r.stop+'，還沒完成'}。${punctuate(r.proof)}${r.score===null?'這次作業尚未繳交，待收到作品後再評估。':'本次練習為 '+r.score+' 分。'}${r.mode==='實體'?'動腦時間：'+punctuate(r.brain):''}\n${role==='家長'?'在家可以請孩子試試看':'下次請你試試看'}：${punctuate(assignment(r))}${r.tests?'\n教師示範（非學生成績）：'+r.tests.replace(/ 自訂測試.*$/,'').replace(/^教師測試：/,'').replace(/\[([^\]]{48,})\]/g,(_,s)=>'一組含 '+s.split(',').length+' 項的測資'):''}`}
function practiceText(s){
 s=s.replace(/(?:\d{4}\s*[年.\/-]\s*)?\d{1,2}\s*[月.\/-]\s*\d{1,2}(?:\s*(?:日|號))?(?=\s*(?:前|以前|之前|截止|到期|補交|補繳|繳交|上傳|完成|交回|交件|當天|下午|上午|晚上|中午|早上))/g,'交件日期').replace(/(?:上午|下午|晚上|中午|早上)?\s*\d{1,2}[:：]\d{2}(?=\s*(?:前|以前|之前|截止|到期|補交|補繳|繳交|上傳|完成))/g,'交件時間')
 s=s.replace(/(?:Python|JavaScript|Node(?:\.js)?|HTML|CSS|Scratch|版本|version|v)\s*(?:版本|v)?\s*\d+(?:\.\d+)*/gi,'工具版本').replace(/(-?\d+)\s*的\s*(\d+)\s*次方\s*(?:為|是|等於|=)\s*(-?\d+)/g,(m,x,n,v)=>Math.pow(+x,+n)===+v?'已驗算':m)
 s=s.replace(/([−+-]?\d+(?:\.\d+)?)\s*(加上|減去|乘以|除以|[+−*/×÷-])\s*([−+-]?\d+(?:\.\d+)?)\s*(?:=|等於|為|是)\s*([−+-]?\d+(?:\.\d+)?)(?![\d.]|\s*分)/g,(m,a,op,b,v)=>{
 let x=Number(a.replace('−','-')),y=Number(b.replace('−','-')),z=/加上|\+/.test(op)?x+y:/減去|−|-/.test(op)?x-y:/乘以|×|\*/.test(op)?x*y:x/y
 return Math.abs(z-Number(v.replace('−','-')))<1e-9?'已驗算':m
 }).replace(/([−+-]?\d+)\s*的?(平方|立方)\s*(?:=|等於|為|是)\s*([−+-]?\d+)(?!\d|\s*分)/g,(m,x,op,v)=>Number(x.replace('−','-'))**(op==='平方'?2:3)===Number(v.replace('−','-'))?'已驗算':m)
 s=s.replace(/(?:請|下次|下回|建議|希望|試著|下堂|練習|挑戰|下週|可以|記得)(?:(?!本次|這次|今天|已經|目前|共交|獲得|剛才|已交|拿到|成績|分數)[^。！？；;\n]){0,80}/g,x=>x.replace(/\d+(?:\.\d+)?(?=\s*(?:等份|份|段|部分|個|筆|行|種|頁|張|組|道|條|項|輪|例|塊|套|次|題|張|組|格|欄|列|組資料|桶|層|步|隻|顆|回|節|章|元素|字元|小題|數字|點|組合|單元|頁面))/g,''))
 s=s.replace(/\[([+\-−\d.,\s]+)\]([^。！？\d]{0,24}?)(最大值|最大數|最小值|最小數|總和|加總|平均值?)([應該為是約等於答案:\s]*)([−+-]?\d+(?:\.\d+)?)/g,(m,raw,pre,op,cue,num)=>{
 let a=raw.replaceAll('−','-').split(',').map(Number),sum=a.reduce((v,w)=>v+w,0),v=op.startsWith('最大')?Math.max(...a):op.startsWith('最小')?Math.min(...a):op.startsWith('平均')?sum/a.length:sum
 return v===Number(num.replace('−','-'))?'練習驗算':m
 })
 s=s.replace(/[−+-]?\d+(?:\.\d+)?(?:\s*(?:、|,|，|和|與|及|跟|或|到|至)\s*[−+-]?\d+(?:\.\d+)?)+(?![\d.]|\s*分)/g,'練習清單')
 s=s.replace(/(?:下次|下週|下回|下一次|未來|下堂)(?:請|將|可|繼續|挑戰|預習|嘗試|練習|完成|進入|做到|前進到|學習|試著|目標|是|從|\s)*第?\s*\d+\s*(?:節|章|題|關|課|頁|段|單元|步|次|組)/g,'未來進度')
 s=s.replace(/[-−+]?\d+(?:\.\d+)?(?:\s*(?:加上|減去|乘以|除以|除|加|減|乘|[+\-*×÷])\s*[-−+]?\d+(?:\.\d+)?)+(?![\d.]|\s*分)/g,'練習算式')
 s=s.replace(/(?:索引|下標|位置|起點|起始值|初始值|變數|參數|常數|終點|範圍|座標|上界|下界|邊界)(?:從|為|設為|是|改為|等於|設定為|改成|由|=|:|\s)*[-−+]?\d+(?:\.\d+)?(?!\d|\s*分)|(?:用|選擇|取|把|將|以|選)\s*[-−+]?\d+(?:\.\d+)?\s*(?:當作|作為|當成|設為|設定為|做為)(?:初始|起始|參數|變數|索引|起點|終點|邊界|輸入|測試)/g,'練習參數')
 s=s.replace(/(?:從|由|以|使用|用|帶入|加入|改用|換成|輸入|比較|測試|試試|設為|改成|代入|取出|插入|找出|刪除|設定為|填入|傳入|起點|終點|參數)\s*[−+-]?\d+(?:\.\d+)?(?![\d.]|\s*分)/g,'練習參數')
 s=s.replace(/\d+(?:\.\d+)?\s*分(?=成|為|作)/g,'分')
 s=s.replace(/\b[a-zA-Z_][\w.]*\s*\([-+\w.,\s\[\]'"]*\)/g,'練習運算式')
 // Only remove counts in requested exercises. Keep marks and past observations for validation.
 const action=/(?:分成|分為|切成|拆成|分作|準備|練習|撰寫|寫出|寫|做出|練|舉|列|增加|完成|找出|找|新增|提出|整理|提供|試|製作|建立|做|記錄|畫出|畫|讀|閱讀|比較|檢查|設計|試做|新增|建立|舉出|製作|列出|完成|測試|產生|再做|做|試|用|交出|繳交|提交)\s*\d+\s*(?:等份|等分|份|段|部分|個|筆|行|種|頁|張|組|道|條|項|輪|例|塊|套|次|題)/g
 const cues=/請|下次|建議|試著|不妨|可以|挑戰|在家/g
 const facts=/本次|這次|已經|昨天|今天|剛才|已|收到|共交|交了|繳了|取得|拿到|得分|考了|成績|分數|完成了|[;；]/g
 return s.replace(action,(m,i)=>{
  const before=s.slice(0,i)
  return [...before.matchAll(cues)].at(-1)?.index > ([...before.matchAll(facts)].at(-1)?.index??-1)?m.replace(/\d+/,''):m
 })
}
function warn(r,d=r.draft,who=d===r.draft?r.audience:role){
 let a=[];if(!r.complete&&!r.stop)a.push('未完成需要填寫停留章節');if(!r.proof||!r.next)a.push('缺少驗收證據或下一步');if(mapped(r).includes('超出'))a.push('請修正總節次');if(r.mode==='實體'&&!r.brain)a.push('實體課缺少動腦紀錄')
 if(!d?.trim())a.push('尚未建立回饋');else{
 if(unmatched(r,d,who).some(s=>!/(?:請|建議|目標|下次|下週|下回|若|如果|之前|上週|上次|希望|可以|需補交)/.test(s)&&/(?:缺交|未交|少交|未繳交|漏交|欠交|已繳|已交|缺了|還缺|缺繳|遲交)[\s共計了有達作業作品]*[零〇一二三四五六七八九十百兩壹貳參肆伍陸柒捌玖拾]+\s*(?:份|次|筆|件|項|題|本|張)|[零〇一二三四五六七八九十百兩]+\s*份(?:作業|作品|練習)?(?:尚未交|未交|缺交|沒有交)/.test(s)))a.push('找不到繳交數量依據，請在原始紀錄補充份數。')
 if(r.proof.startsWith('【舊課待核】'))a.push('單元已變更，請先在學生資料庫更新證據或核對後移除【舊課待核】標記。')
 {const cohort=S.rows.filter(x=>x.group===r.group&&x.unit===r.unit&&roundOf(x)===roundOf(r)&&lessonLanguage(x)===lessonLanguage(r)&&x.score!==null)
 const scores=cohort.map(x=>x.score),mean=stats(cohort).avg
 for(let sentence of unmatched(r,d,who))for(let claim of currentClaims(sentence).split(/[，。、,;；！\n]/)){
  if(/下次|目標|希望|挑戰|期望|如果|試算|練習計算/.test(claim))continue
  let base='(?:(?:全班|全組|本班|全體|班上|同組|同班|班級|班|組內|大家|同學)(?:同學)?的?(?:有效|實繳)?(?:平均|均分|均標)|平均分數|平均成績|平均水準|平均分)'
  let higher=new RegExp('(高於|優於|超過|高過|勝過|超越|超出|領先)了?'+base+'|比'+base+'(?:值|分數|成績|分)?(?:還要|要|還|更|略|稍)?高').test(claim)
  let lower=new RegExp('(低於|低過|低出|落後於?|不及|未達)了?'+base+'|比'+base+'(?:值|分數|成績|分)?(?:還要|要|還|更|略|稍)?低').test(claim)
  let equal=new RegExp('(等於|正好是|就是)'+base+'|'+base+'(?:一樣|相同|持平)').test(claim)
  let best=/(?:全班|全組|本班|班上|同組|班級|組內|全體)(?:的|成績|分數|排名|第)*最高分|(?:全班|班上|全組|同組|本班)(?:的|排名|名列|成績|分數)*(?:最高|第一|第1|榜首)/.test(claim)
  let worst=/(?:全班|班上|全組|同組|本班)(?:的|排名|名列|成績|分數)*(?:最低|最後一名|倒數第一|墊底)/.test(claim)
  if((higher||lower||equal||best||worst)&&(r.score===null||!scores.length||higher&&r.score<=mean||lower&&r.score>=mean||equal&&r.score!==mean||best&&r.score!==Math.max(...scores)||worst&&r.score!==Math.min(...scores)))a.push('同組實繳平均 '+mean+'，本筆 '+(r.score??'缺交')+'。比較敘述與週報不符，請確認。')
 }
 }
 let original=d;d=currentClaims(d)
 .replace(/(?:請勿|勿|不要|不可|不能|切勿|別|不該|不應|避免)(?:再)?(?:把|將)?\s*(?:缺交|未交|未繳|欠繳)\s*(?:視為|當作|當成|算作|等同於?|混同於?|計為|記為)\s*[0零]\s*分/g,'缺交概念')
 .replace(/(?:請|記得|提醒|麻煩|下次|下週|明天|需要|務必|可以|建議)(?:(?!已|了|今天有|這次有|本次有|拿到|得分|成績)[^，。！？,;\n]){0,16}?(?:作品|作業|功課|練習)(?:再|重新|補)?(?:交齊|繳齊|補齊|交清|繳清|交完|繳完|交妥|繳妥)(?!了)/g,'請補交')
 if(r.score===null&&/(?:不再|已非|並非|不是|並無|沒有|無須|不用|毋須|不必|已無|解除|取消|清除|撤銷|移除)(?:是|有|任何|再|需要|算|屬於|被列為|被標為|列為|作業|功課|\s)*(?:欠交|欠繳|缺交|缺繳|漏交|漏繳|未交|未繳|補交|補繳)|(?:欠交|欠繳|缺交|缺繳|未交|未繳)(?:記錄|紀錄|狀態|標記|註記|名單)?(?:已經?)?(?:解除|取消|清除|撤銷|移除|結清)/.test(d))a.push('紀錄仍為缺交，請確認是否已補交或更新紀錄。')
 d=d.replace(/(?:請|下次|練習|學習|討論|區分|分辨|比較|說明|解釋)(?:試著|孩子|先|再|學習|討論|區分|分辨|比較|說明|解釋|理解|看看|思考|\s)*(?:滿分|零分|0\s*分|一百分|100\s*分|缺交|未交|及格|不及格|得分|成績)(?:\s*(?:和|與|跟|及|或|、|以及|對比|還有)\s*(?:滿分|零分|0\s*分|一百分|100\s*分|缺交|未交|及格|不及格|得分|成績))+/g,'請練習分數概念').replace(/[0零]\s*分\s*(?:和|與|跟|及|或|、)\s*(?:未交|未繳|尚未繳交|沒交|缺繳|未繳交)|(?:未交|未繳|尚未繳交|沒交|缺繳|未繳交)\s*(?:和|與|跟|及|或|、)\s*[0零]\s*分/g,'缺交概念').replace(/\d+\s*分\s*\d+\s*秒/g,'耗時').replace(/(?:角色|遊戲|玩家|闖關|金幣|道具|計分器)(?:每次|每回合|每秒|每一回|每輪|一律|都|再|可|會|的|增加|獲得|累積|扣除|加上|得到|加|扣|減|\s)*\d+\s*分/g,'遊戲點數').replace(/百分比|百分率|百分點|百分位|百分制|百分號|千分位|千分比|萬分比/g,'比例概念').replace(/[0零]\s*分\s*(?:和|跟|與|及|、|或)\s*缺交|缺交\s*(?:和|跟|與|及|、|或)\s*[0零]\s*分/g,'缺交概念').replace(/(?:請|記得|提醒|麻煩|下次|明天|需要|務必|可以|建議)(?:(?!已經|已交|已繳|完成了|本次得|這次得|交了|交給老師了|今天已)[^，。！？,;\n]){0,16}?(?:作品|作業|功課|練習)(?:再|重新|補)?(?:交給|交到|繳給|傳給|寄給|交回|上傳到|送到|送給)(?:老師|助教|我|信箱|平台|教室)(?!了)/g,'請補交').replace(/(?:不要|不可|不能|切勿|別|不該|不應)(?:再)?(?:把|將)?\s*[0零]\s*分\s*(?:視為|當作|當成|算作|等同於?|混同於?)\s*(?:缺交|未交)|[0零]\s*分\s*(?:不等於|不是|不代表|不能當成|不同於)\s*缺交/g,'缺交概念').replace(/(?:遊戲|角色|玩家|關卡|闖關|過關)(?:內|中|裡|的|獲得|取得|得到|累積|分數|加|扣|門檻|達到|設定為|需要|需|設為|\s)*\d+(?:\.\d+)?\s*分|\d+(?:\.\d+)?\s*分(?:當作|作為|是|為|當成|設定為|設為|的)?(?:遊戲|過關|通關|闖關|關卡|獎勵|扣血|道具|額外獎勵)/g,'遊戲點數').replace(/二分(?:搜|查|法)|三分(?:搜|法)/g,'演算法').replace(/(?:練習|測試|比較|分析|練習題)\s*[A-F]\s*(?:[\/與和、及或]|組|班|卷|題|區|欄)/gi,'練習項目')
 if(r.score===null&&/(?:缺交|欠交|未交|待補交|補交|待交|未繳)(?:紀錄|記錄|標記|狀態|註記|標示|事項|問題|情形|警示|提醒|作業|已經|已|都|被|正式|完成|獲得|成功)*(?:解除|撤銷|移除|清除|結案|完成|補齊|取消|解決|銷案|更正|處理完|刪除|不再|不存在)|(?:解除|撤銷|移除|清除|取消|解決|不再|已非|並未|並無|沒有)(?:了|本次|這次|作業|本堂|該筆|目前的|這筆|是|有)*(?:欠交|缺交|待補交)/.test(d))a.push('缺交仍在追蹤，請核對收件狀態')
 if(r.score===null&&unmatched(r,original,who).some(x=>currentClaims(x).split(/[，,；;]/).some(t=>/^(?:(?:本次|本回|這次|這回|這堂|本堂|今天|此次|這一次|這回合|本週|今天的|本次的|孩子|學生|同學|測驗|作業|功課|作品|本次作業|小考|考試|測試|考核|評量|這份|此次作業|這次作業|都|已經|已|總共|還是|確實|\s)*)(?:考了|考出|考得|得了|取得了|獲得了|拿到|拿了|交出|繳出|完成了測驗|測驗通過|順利通過|及格|不及格|繳清|送交|達成了|通過|取得成績|獲評|過了)/.test(t)&&!/(?:練習|建議|希望|若|將|請|嗎|條件)/.test(t))))a.push('缺交期間請先補登評量或收件依據，再描述本次結果。')
 if(r.score===null&&unmatched(r,original,who).some(x=>currentClaims(x).split(/[，,；;]/).some(t=>/(?:成績|分數|得分|評級|評等|等第|分數|評量結果|測驗結果|考試結果|考得|測驗表現|考試表現|測驗成績|考試成績)/.test(t)&&!/(?:尚|無|沒有|還沒|未知|待|暫不|不能|不會|未|確認|下次|下回|未來|希望|期待|請|目標|如果|若|是否|嗎|不代表|不計)/.test(t))))a.push('缺交沒有成績依據，請移除本次成績評語或先更新紀錄')
 if(r.score===null&&unmatched(r,original,who).some(x=>!/(?:上次|上回|上週|上一堂|前次|前一堂|之前的作業|上堂|先前的作業)/.test(x)&&/(?:成績(?:為|是|評|屬|達|有)|評等|評第|等第|評價為|評量為|評量是|測驗為|評定為|評為|交了|繳了|交過|繳過|交完|繳完|繳出|交出來|交上來|交妥|寄出|寄給|傳給|交回|答對|答錯|做對|寫對|答得|答得正確|解對|正確作答|全數通過|全部通過|都通過|通通正確|皆正確|沒有錯|全對|全錯|全答對|全答錯|均正確|都正確|全部正確|全數正確|全部答對|完全正確|無誤|零錯誤|沒有錯誤|批改|批閱|已閱|已改|改完|審閱|評閱|評完|打分|給分|已經評分|已評分|已完成評量|已登記|達到及格|達及格|符合及格|超過及格|跨過及格|通過及格|通過標準|達到合格|達到門檻|達到標準|過了及格|及格標準|已及格|已合格|已達標|及格線|不及格|未及格|及格了|沒及格|不合格|合格了|未達標|沒達標|未通過|通過了|通過所有|通過全部|通過測試|通過每|測試全|測試皆|測試都|通過測驗|通過考試|通過考核|過關了|沒過關|有過關|都過關|過關喔|過關囉|通關成功|有通過|有及格|有達標|順利過關|成功過關|已過關|過關了|闖關成功|表現良好|表現優秀|名列前茅|出色|高分|圓滿完成|成功完成|滿分通過|挑戰成功|順利完成|成功繳|通過驗收|順利交|通過審核|顆星|星級|獎章|星星|[一二三四五六七八九十0-9]星|★|⭐|名次|名列|排名|第[零一二三四五六七八九十百0-9]+名|冠軍|亞軍|季軍|名落孫山|榜首|墊底|班上第一|全班最|班級第一|拿下|榮獲|奪得|獲獎|獲選|評選為|金牌|銀牌|銅牌|零蛋|鴨蛋|掛蛋|吃蛋|抱蛋|白卷|零鴨蛋|挨當|被當|零分|拿零|得零|考零|不合格|滿級分|過了考試|滿點|繳來|交來|傳來|交出去|繳上|交上|寄來|收到|批完|已看過|已查閱|已檢查|已確認收到|已讀取|繳的作業|繳的作品|交的作業|交的作品|已經交|已經繳|補上|補好|補繳了|補交了|補完|補傳|補送|補回|遞上|送交|繳齊|交齊|交清|補齊|齊全|齊了|已交|已繳|都交|都繳|全交|全繳|繳了|繳完|交畢|繳畢|交差|交由|收全|收齊|交到|交至|交予|交給|呈交|繳至|繳給|繳到|繳進|送至|送到|送進|遞給|交抵|投遞|準時交|如期交|準時繳|如期繳|交件|交卷|交稿|上傳|交出|交上|繳納|手上|手中|信箱裡|信箱中|在信箱|在郵箱|寄到|傳至|已放在|已送進|已到了|在老師手|在我手|在助教手|在老師那|到老師手|已經在|已在|手上了|收到手|拿到作業|已到手|入手|收訖|交訖|繳訖|簽收|齊交|全數繳|上繳|交付|繳回|上交|上傳|提交|寄達|送達|繳交|補交|交件|收件|交來|交上|補繳|補齊|交給|收到|收下|收妥|收到了|已收|收悉|查收|簽收|傳來|送出|遞交|分數為|拿到|獲得|得分為)/.test(x)&&!/(?:尚未|沒有|還沒|未曾|仍未|未交|請|下次|下回|記得|等待|待收到|若|如果|建議|提醒|可以|尚待|需要|之後|之前|再次確認|未收到|未繳交|未提交|未上傳|未補交|未收)/.test(x)))a.push('缺交期間的新增收件或評量敘述需有紀錄依據。若已收到作品，請先更新課堂紀錄。')
 if(/(?:考了|考到|拿到|得了|得到|拿了|獲得|取得|得分|成績|分數|scored|earned|got)\s*(?:是|為|約|:|了)?\s*[a-z][a-z\s-]{0,42}(?:分|points?)|(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\s*(?:分|points?)/i.test(d))a.push('英文分數請改為正式數字，缺交時請移除得分敘述')
 if(/[零壹貳參肆伍陸柒捌玖拾佰兩]+(?:點[零壹貳參肆伍陸柒捌玖]+)?分(?!鐘|內|後|成|為|組)/.test(d))a.push('請將大寫成績改為可核對的數字')
 if(r.score===null&&/(?:已經?|全部|都|早就)(?:補齊|交齊|繳清|補完作業|補上作業)|(?:作業|作品|練習)(?:我|我們|老師|助教|導師|這邊)?(?:收到|收齊|收下|收訖|收妥)(?:了|啦|囉|[。！]|$)/.test(d))a.push('收件說明與缺交狀態不符')
 if(/(?:[甲乙丙丁戊優特]等(?:第|級)?|特優|[甲乙丙丁戊]級|[甲乙丙丁戊]上|[甲乙丙丁戊]下)(?=[\s。！!，,、；;]|$)/.test(d)||/(?:獲|得|考|拿|取得了|得到的|評定為|評為|評作|評定|獲評|評價|評量為|判為|判定為|拿到|拿了|得到|取得|獲得|評為|成績|等第|評級|本次|這次|得了|考了|評量|測驗|作業|作品|練習|考試)\s*(?:為|是|達到|[:：])?\s*(?:[A-F][+-]?(?![a-z0-9])|[甲乙丙丁優特]等|優良|優秀|優等|特優|[優良可差甲乙丙丁戊](?=[。！!，,\s]|$)|[A-F]級)/i.test(d))a.push('無等第換算依據，請改用原始成績')
 if(r.score===null&&/(?:百分之[零〇一二三四五六七八九十百兩\d]+|(?:作業|作品|練習)(?:我|我們|老師|助教|這邊)?(?:早|都|已經?|確實|有|也)+(?:收到了?|收齊|收下|收訖)|(?:作業|作品|練習)(?:已經?|早就)?送到(?:老師|助教))/.test(d))a.push('缺交紀錄沒有百分比或收件依據')
 if(r.mode==='線上'&&d.includes('動腦時間'))a.push('線上課不可包含動腦時間')
 if(!r.complete&&(!original.normalize("NFKC").replaceAll(" ","").includes(r.stop.normalize("NFKC").replaceAll(" ",""))||/(?:全部|全數|整堂課|課程|本課|本堂課|這堂課|本節課|這節課|本單元|這個單元)(?:已經?|都|全部|順利|全數|也|均|圓滿)*(?:完成|結束了|上完|學完|做完)|已(?:經)?完成(?:了)?(?:這堂|此堂|該堂|這節|本節|這門|本次課|這次課|今天的課|今日課|這個單元|此單元|本堂|整堂|所有|全部|整個|課程|本課|本單元|整份|[。！!，,]|$)/.test(d)))a.push('未完成章節與文字不符')
 if((r.score===null||r.score<S.limit)&&/(?:本次|這次|成績|評量|測驗|作業|練習|作品|分數|學生)(?:目前|已經|都|也|已|順利|成功|均|確實|確定|全部|全數)*(?:達標|通過評量|合格|及格|達到(?:及格|通過|合格)門檻)/.test(d))a.push('達標描述與成績紀錄不符')
 if(r.score!==null&&r.score>=S.limit&&/(?:不及格|未達標|沒達標|沒有達標|未達(?:到)?(?:門檻|標準|及格)|未通過評量)/.test(d))a.push('成績已達門檻，請核對未達標的敘述')
 if(r.score!==null&&/(?:尚未|還沒|未曾|未|沒有|沒)(?:按時)?(?:繳交|交作業|交件|上傳|提交|交出|補交)|(?:作業|作品)(?:仍|還是|仍然|這次)?(?:缺交|待補交|未交|沒交)|本次缺交/.test(d))a.push('已有成績，請核對缺交描述與評量紀錄')
 if(/(?:分數|成績|得分|拿到|考了|得了|考到|總分|獲得)[為是約有:\s]*[零〇一二三四五六七八九十百兩]+(?:點[零〇一二三四五六七八九]+)?(?=[，。！？,!?；;\n]|$)/.test(d))a.push('請將文字成績改為阿拉伯數字以核對評量。')
 if(r.score===null&&/(?:作業|作品|練習|測驗|這次|本次|評量|拿到|得了|獲得|成績|分數|得分|考了|考試|記為|計為|算作)[的得成績分數評為是記計算有了共得:\s]*[零〇一二三四五六七八九十百兩]+分(?!成|為|作|鐘|內|後|前|組|之|配|類|析|半)/.test(d))a.push('缺交不能推定分數，請核對文字成績')
 if(r.score===null&&/\d+\s*分(?!成|為|作|鐘|內|後|前|半|以內|組|配|類|為|之|別|頁|析|割|解|工|段)|已(?:經)?(?:繳|交|提交|上傳|補交|補繳)|(?:已經?|確實|早就|早已|順利|成功)收(?:到|下|齊|訖)(?:了)?(?:你|您|孩子|同學|這次|本次|今天|的|這份|本週|所有)*(?:作業|作品|練習)|(?:作業|作品)(?:早就|早已|早|已經?|都|也|有)*(?:交給|交予|傳給|寄給|送給|繳給)(?:老師|我|助教)了|(?<![沒未不哪是])(?:有|確實有|的確有|準時有|早就|早已|都有|確有|確實|已經有)(?:按時|如期|準時)?(?:繳|交件|交過|交出|交回|提交|上傳|補交|交(?!叉|換|流|易|通|互))|(?:作品|作業|練習)(?:已|都|早|有)*(?:繳畢|交畢|交妥|送達|交上去|交上來|上傳完|繳交完|交到老師)|交齊|繳齊|已(?:經)?(?:送達|傳送|寄出|送出|繳回|交回|傳給)|(?:已經?|有)?(?:把|將)?(?:作業|作品)(?:傳|寄|送|交|上傳)(?:給|到|過來)|(?:如期|按時|準時|如實|順利|成功|確實|全數|全部)(?:繳交|提交|上傳|交回|交件)|(?:沒有|並未|不是|並非|未曾|無)缺交|(?:交|繳)(?:清|完|妥|好了|出去了)|交了作業|繳了作業|(?:繳交|提交|上傳|補交|補繳|交作業|交件|交|繳)(?:已)?(?:完成|完畢|成功|完了|好了|妥了|清了|出來了|了(?!嗎))|(?:作業|作品)(?:都|也|已經|有)?(?:交上來|繳上來|交出|交回|上傳了)|(?:作業|作品)(?:已經?)?收到|收到(?:了)?(?:作業|作品)了/.test(d))a.push('缺交不能推定分數或繳交狀態')
 let nums=s=>s.normalize('NFKC').match(/\d+(?:\.\d+)?/g)||[],unknown=unique(nums(d.split(/([。！？\n])/).map(s=>/建議|下次|挑戰|請|可以|試著|在家|不妨/.test(s)?practiceText(s).replace(/\d+(?:\.\d+)?\s*(?:分鐘|分內|分後|分半|分以內|小時|秒鐘|秒|次|組|題|天|週)/g,'').replace(/[\[［][\s\d,，+−.–-]*[\]］]/g,'').replace(/(?:輸入|測試|試試|嘗試|代入|換成|改成|例子|範例)\s*[:：]?\s*[−-]?\d+(?:\.\d+)?/g,''):s).join(' ')).filter(x=>!nums(source(r)+' '+assignment(r)+' '+selfCheck(r)+' '+(r.lab?.input?r.lab.input.split(/[,，]/).length:'')).includes(x)));if(unknown.length)a.push('找不到數字依據：'+unknown.join('、'))
 let scores=Array.from(d.normalize('NFKC').matchAll(/(-?\d+(?:\.\d+)?)\s*分(?!成|為|作|鐘|內|後|前|半|以內|組|配|類|為|之|別|頁|析|割|解|工|段)/g),m=>Number(m[1]))
 for(let m of d.normalize('NFKC').matchAll(/(?:成績|分數|得分|拿到|考到|考了|獲得|評量結果|測驗結果)[\s:為是約有共計達到得了]*(-?\d+(?:\.\d+)?)(?![\d.]|\s*(?:分鐘|組|題|次|個|小時|秒|項|筆))/g))scores.push(Number(m[1]))
 if(/(?:得了|得分|拿到|考了|成績|評分|獲得|答對|測驗)[約是為:\s]*(\d+(?:\.\d+)?)\s*(?:\/\s*\d+|%)/.test(d))a.push('比例或分項分數無法直接對照百分制，請核對後改寫成正式成績')
 const belowFull=/(?:尚未|並未|還沒|未|沒有|沒|並非|不是|不曾|無法|未能|未曾)(?:能|達到|達|拿到|得到|考到|獲得|取得|拿|考|得|獲|到|是|有)*\s*滿分|(?:距離|離|差一點|差點|接近|快要)滿分/g
 if((r.score===100||r.score===null)&&belowFull.test(d))a.push('未達滿分的敘述與評量紀錄不符')
 if(/(?:考|拿|答對|答錯|正確率|得分|分數|成績|測驗|評量|獲得|取得|得了|得到|本次|這次|及格率|達到)[^，。！？\n]{0,8}(?:[一二三四五六七八九十零兩\d]+成(?!功|績|員|果|長|分|本|就)|百分之[零一二三四五六七八九十百兩\d]+|[一二三四五六七八九十兩]+分之[零一二三四五六七八九十兩]+)/.test(d))a.push('比例請換成可對照的正式成績，缺交時勿填推測值')
 if(r.score!==100&&/(?:得|拿|考|獲|為|是|次|驗|業|習|績|數|了|到|評|分)\s*(?:了|到|了個)?滿分|滿分[了！!。]/.test(d.replace(belowFull,'')))a.push('滿分敘述與成績不符')
 if(scores.some(v=>v!==r.score))a.push('文字成績與成績欄不符，請核對實際得分');else if(/(?:成績|分數|獲得|考了|得了|得到|拿到|本次|這次|測驗|練習|得分|考)\s*[是為：:]?\s*[零一二三四五六七八九十百]+\s*分(?!成|為|作|鐘|內|後|前|半|以內|組|配|類|為|之|別|頁|析|割|解|工|段|小心)|[零一二三四五六七八九十百]{2,}\s*分(?=[，。！,.!]|$)/.test(d))a.push('文字成績與成績欄不符，請用阿拉伯數字')
 if(original.length<24||!/(下次|練習|挑戰|試試|下一步|可以|建議|請|協助)/.test(d))a.push('請寫出具體觀察及下一步')
 if(r.complete&&/尚未完成課程|課程尚未完成|還沒完成/.test(d))a.push('完成狀態矛盾')
 if(unmatched(r,d,who).some(x=>/協助全班|幫助同學|主動協助|全班第一|測驗滿分|表現優異|全部答對|獨立完成/.test(x)&&!source(r).includes(x)))a.push('新增表現缺乏驗收依據，請先補證據或刪除該句')
 if(!original.includes(r.unit))a.push('缺少單元名稱')
 }return a}
const fmt=x=>new Date(x).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
async function api(path,b={}){let res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Session':document.body.dataset.session},body:JSON.stringify(b)}),d=await res.json();if(!res.ok)throw Object.assign(Error(d.error||'操作失敗'),{retry:d.retry});return d}
function toast(t){if(modal.open&&$('toast'))$('toast').textContent='';let e=modal.open?$('hint'):$('toast');if(!e)return;e.textContent=t;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>e.textContent='',6000)}
function guardEdit(){if(!modal.open||!modal.querySelector('#proof')||modal.dataset.modified!=='yes')return false;if(!confirm('尚未儲存課堂紀錄，確定放棄修改？按取消可繼續編輯。'))return true;if(activeForm)sessionStorage.removeItem(activeForm.key);return false}
modal.addEventListener('input',()=>modal.dataset.modified='yes')
modal.addEventListener('cancel',e=>{if(guardEdit())e.preventDefault()})
modal.addEventListener('click',e=>{if(e.target.closest('a[href^="#"]'))modal.close()})
window.addEventListener('beforeunload',e=>{if(modal.open&&modal.querySelector('#proof')&&modal.dataset.modified==='yes'){e.preventDefault();e.returnValue=''}})
function pop(title,html){modal.dataset.modified='no';modal.innerHTML=`<div class="split"><h2>${esc(title)}</h2>${btn('close','關閉','link','x')}</div><div class="stack">${html}<strong id="hint" role="status"></strong></div>`;if(!modal.open)modal.showModal();lucide.createIcons()}
function savefile(name,data,type='text/plain;charset=utf-8'){let a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)}
async function copy(text){try{await navigator.clipboard.writeText(text);toast('已複製')}catch{pop('請手動複製',area('manual','內容',text,8))}}
let publicBase=null,checkpoint=JSON.stringify(S)
async function save(action,refresh=true){
 for(let r of S.rows)if(r.approved){let state=JSON.stringify([!!r.done,!latest(r),r.approved]);if(state!==r.savedRoute){r.statusChangedAt=r.savedRoute?new Date().toISOString():r.approved;r.savedRoute=state;archiveReview(r)}}
 S.log.unshift({time:new Date().toISOString(),action,id:row()?.id||''});S.log=S.log.slice(0,250)
 try{if(local)rev=(await api('save',{rev,data:S})).rev;else await publicSave();checkpoint=JSON.stringify(S);dirty=false}
 catch(e){preserveForm();S=JSON.parse(checkpoint);throw e}
 if(refresh){if(activeForm&&modal.open&&modal.querySelector('#proof'))sessionStorage.removeItem(activeForm.key);modal.close();render();toast(action)}
}
function change(r){archiveReview(r);r.approved=false;r.done=false;delete r.savedRoute;delete r.statusChangedAt;delete r.hook}
function go(i){if(page===i)render();else location.hash=i}
function pick(id,preserve=false){if(!preserve||S.rows.find(x=>x.id===id)?.group!==row()?.group){dbPage=0;query='';fil='全部'}trial=false;cur=id;lab=0}
function rowLabels(){document.querySelectorAll('[data-act^="edit:"],[data-act^="select:"],[data-act^="choose:"]').forEach(b=>{let x=S.rows.find(x=>x.id===b.dataset.act.split(':')[1]);if(x&&b.textContent.includes(x.day)&&b.textContent.includes(x.unit+' R'+roundOf(x))){b.setAttribute('aria-label',b.textContent+' · '+person(x));return}if(x)b.setAttribute('aria-label',(b.closest('.board')?'編輯 '+person(x):b.textContent.includes(person(x))?b.textContent:b.textContent+' '+person(x))+' '+lessonLanguage(x)+' '+x.unit+' R'+roundOf(x)+' '+x.day)})}
function render(){
 let priorFocus=document.activeElement?.dataset?.act,hadScreen=!!$('screen')
 let record=row()
 if(record){if(cur!==record.id)cur=record.id
 if(window.focusRecord!==cur){role=record.audience||'家長';window.focusRecord=cur}
 sessionStorage.setItem('studio-edit-position',JSON.stringify([cur,role]))}

 let r=row(),g=group(),i=page=/^#[0-7]$/.test(location.hash)?Number(location.hash[1]):0
 const groups=unique(S.rows.map(x=>x.group))
 $('root').innerHTML=`<aside><a href="#0" class="brand"><b>${ico('code-xml')}</b><div>程式研習室<small>K / CODE STUDIO</small></div></a>${btn('menu','全部工具','smOnly compact','menu')}<nav>${[0,3,1,5,2,6,4,7].map((n,j)=>`${j===1?'<small>課堂管理</small>':j===5?'<small>課程開發</small>':''}<a href="#${n}" class="${n===i?'on':''}" ${n===i?'aria-current="page"':''}>${ico(icons[n])}${tabs[n]}${n?'<em>0'+n+'</em>':''}</a>`).join('')}</nav><div class="owner"><span class="avatar">柯</span><div>柯議翔<small>程式設計講師</small></div></div></aside>
 <div id="workspace"><div class="author smOnly">柯議翔　·　程式教師　${btn('about','實作方法','link')}</div><header><div class="row"><span class="pill ${local?'':'warn'}">${ico(local?'lock-keyhole':'play')}${local?'本機工作區':'虛構資料試用'}</span><span class="mobileHide muted">${local?'SQLite · 本機儲存':'資料只留在此瀏覽器'}</span></div><div class="row">${r?`<select id="class" aria-label="選班級">${options(groups,r.group)}</select>`:''}${btn('manage','資料管理','ghost compact','database')}</div></header>
 <main id="content" tabindex="-1">${i&&r?`<div class="head split"><div><span class="kicker">教學工作台　/　0${i}</span><h1>${tabs[i]}</h1></div><label>目前課堂<select id="record">${g.map(x=>`<option value="${esc(x.id)}" ${r.id===x.id?'selected':''}>${esc(person(x)+' · '+lessonLanguage(x)+' · '+x.unit+' R'+roundOf(x)+' · '+x.day)}</option>`).join('')}</select><small>${esc(r.day)} · R${roundOf(r)}</small></label></div>`:''}<div class="stack" id="screen"></div>
 <footer class="split pageend">${btn('top','回到頂端','link','arrow-up')}<span>柯議翔　/　教學工作流 · AI 協作開發</span><div class="row"><a href="https://kystr.github.io/slide-studio/" target="_blank" rel="noopener">九套互動簡報 ↗</a>${local?'':'<a href="lab/#'+i+'" target="_blank" rel="noopener">初版獨立教具 ↗</a>'}${btn('about','工具與實作','link')}</div></footer></main></div>`
 $('screen').innerHTML=r?[home,assist,office,db,design,workflow,code,team][i]():`<section><h2>建立第一筆教學紀錄</h2><p>使用學員代碼和暱稱，不需要輸入姓名或聯絡資料。</p>${btn('new','新增紀錄','','plus')} ${btn('import','匯入資料')}</section>`
 if(r&&local)$('screen').insertAdjacentHTML('beforeend',platformLinks(i));document.querySelectorAll('[data-act^="choose:"]').forEach(b=>{let x=S.rows.find(x=>x.id===b.dataset.act.slice(7));if(x&&b.textContent.includes(x.day)&&b.textContent.includes(x.unit+' R'+roundOf(x))){b.setAttribute('aria-label',b.textContent+' · '+person(x));return}if(x)b.setAttribute('aria-label',(b.closest('.board')?'編輯 '+person(x):b.textContent.includes(person(x))?b.textContent:b.textContent+' '+person(x))+' '+lessonLanguage(x)+' '+x.unit+' R'+roundOf(x))});lucide.createIcons();if(i===4&&r){scale();artCount();let gallery=document.querySelector('.gallery');if(gallery&&gallery.scrollWidth>gallery.clientWidth)gallery.scrollLeft=gallery.querySelector('.active').offsetLeft-gallery.firstElementChild.offsetLeft};if(i===3&&r)filter();if(i===6&&r)runLab();if(i===7&&r)schedule();if(i&&r)shortcuts();rowLabels()
 if(hadScreen&&!modal.open){
 let node=priorFocus&&Array.from($('screen').querySelectorAll('[data-act]')).find(x=>x.dataset.act===priorFocus)
 if(!node)node=$('screen')
 if(node===$('screen'))node.tabIndex=-1
 node.focus({preventScroll:true})}
 document.querySelector('nav .on')?.scrollIntoView({block:'nearest',inline:'nearest'});document.title=tabs[i]+' · 程式研習室｜柯議翔'
}
const metric=(icon,s,v)=>`<div class="panel metric"><i>${ico(icon)}</i><div><span>${s}</span><b>${v}</b></div></div>`
function metrics(a=stats(unit()),sim=false){return `<div class="four">${metric('users','本組人數',unit().length)+metric('chart-no-axes-column',sim?'計零平均 · 試算':'有效平均',a.avg)+metric('clock-3',sim?'原始缺交':'待補交',sim?stats(unit()).miss:a.miss)+metric('pencil-line','低於 '+S.limit+' 分'+(sim?' · 試算':''),a.low)}</div>`}
function bars(){return unique(group().filter(x=>lessonLanguage(x)===lessonLanguage()&&roundOf(x)===roundOf(row())).sort((x,y)=>x.lesson-y.lesson||x.day.localeCompare(y.day)||x.unit.localeCompare(y.unit)).map(x=>x.unit)).map(u=>{let a=stats(group().filter(x=>x.unit===u&&lessonLanguage(x)===lessonLanguage()&&roundOf(x)===roundOf(row())));return `<div class="line"><div class="split"><strong>${esc(u)}</strong><b>${a.avg}</b></div><div class="bar"><i class="${a.avg<S.limit?'low':''}" style="width:${+a.avg||0}%"></i></div><small>${a.n} 筆成績　·　${a.miss} 筆缺交</small></div>`}).join('')}
function queue(){return active().map(x=>`<div class="split line"><div class="cardhead"><span class="avatar">${esc(graphemes(x.alias)[0])}</span><div><strong>${esc(person(x))}　</strong>${pill(x)}<small style="display:block">${esc(assignment(x))}</small></div></div>${btn('choose:'+x.id,'處理','compact ghost','arrow-right')}</div>`).join('')||'<p>本單元 R'+roundOf(row())+' 目前沒有待辦事項。其他單元或回合請查看全班未結。</p>'}
function home(){let r=row(),a=stats(unit());return `<section class="hero"><div><div class="kicker">${esc(r.group)}　<span style="white-space:nowrap">L${r.lesson} · R${roundOf(r)}</span></div><h1>${esc(r.unit)}課後，<br>待跟進 ${active().length} 筆</h1><label style="display:block;max-width:100%;margin-top:1em">切換課堂<select id="record" style="width:100%;max-width:100%">${group().map(x=>`<option value="${esc(x.id)}" ${x.id===r.id?'selected':''}>${esc(person(x)+' · '+lessonLanguage(x)+' · '+x.unit+' R'+roundOf(x)+' · '+x.day)}</option>`).join('')}</select></label><p>目前選取　${esc(r.day)} · ${esc(person(r))} · ${esc(statusOf(r)+(r.done?' · 已結案':!latest(r)?' · 已重測':''))}<br>${esc(r.proof)}</p><div class="row">${link(1,'寫課後回饋','btn')}${btn('new','新增紀錄','ghost','plus')}</div></div><img src="art0.png" alt="鉛筆、鍵盤與微笑的電腦"></section>
 ${escGroupNotice()}${metrics()}<div class="two"><section><div class="split"><h2>單元待辦</h2>${btn('allQueue','全班未結 '+outstanding().length+' 筆 · '+unique(outstanding().map(x=>x.student)).length+' 人','ghost compact')}${link(3,'學生資料庫','link')}</div>${queue()}</section><section><div class="split"><h2>${lessonLanguage()} 單元平均 · R${roundOf(row())}</h2>${link(2,'看週報','link')}</div>${bars()}</section></div>
 <section><div class="split"><h2>跟著一堂課試做</h2>${btn('about','工具與實作','link','info')}</div>${[[3,'從一筆課堂紀錄開始','按學生搜尋、更新進度、核對跨堂表現'],[1,'整理課後回饋','比對家長與學生版本，攔下沒有依據的數字'],[5,'審核並分流','核准後建立追蹤事件，修改紀錄會自動撤銷核准'],[2,'向教研會議說明','比較缺交與零分，輸出 Excel、Word、PowerPoint'],[6,'設計補練題','找出錯誤輸入，把程式測試附到學習紀錄'],[7,'安排下週的課','設計、審查、修訂三次交接，檢查時數'],[4,'製作教學素材','把活動轉成課堂圖卡、家長指南或短影音封面']].map(([n,t,d],k)=>`<div class="step"><b>${k+1}</b><div><strong>${t}</strong><small>${d}</small></div>${link(n,tabs[n])}</div>`).join('')}</section>`}
function about(){pop('這間教室怎麼運作？',`<p>我把程式課裡反覆遇到的工作整理成七個工具。從學生資料庫改一筆成績，試著走到下週教案。</p>${['課後回饋｜OpenAI API 與 Gemini 實測。家長重視觀察，學生需要可驗收的挑戰。','班級週報｜用 ExcelJS、docx、PptxGenJS 寫入可編輯的 Office 檔，附驗算依據。','學習追蹤｜Notion 原生表格、補練看板及上課月曆。以識別碼及 CSV 交換，沒有即時同步。','系列教材｜AI 生成三組插畫，六款編排已匯入 Canva，可在這裡另改文案。','紀錄審核｜依照現有課堂流程重新設計，支援選配的 Make 或 Zapier Webhook，未連線不會外送。','反例實驗｜以隔離的演算法步驟找出錯誤，逐步追蹤並匯出 JavaScript。','共備｜三次獨立模型請求，後一位讀取前一位輸出，最後由老師確認。'].map(x=>'<div class="rule">'+x+'</div>').join('')}<p>${local?'本機版透過 OpenAI API 生成，使用前請確認送出內容。':'公開版使用虛構資料及標明來源的 AI 實測存檔。即時計算、修改與匯出均在瀏覽器完成。請勿輸入真實學生資料。'}</p>`)}


const table=(cols,rows)=>`<div style="overflow:auto"><table><thead><tr>${cols.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(a=>'<tr>'+a.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const statuses=['全部','待補交','需補練','進行中','已完成']
function db(){let r=row();return `<section class="stack"><div class="split"><h2>${esc(r.group)} · ${group().length} 筆</h2><a href="notion.csv" download>Notion 建庫原檔 · 36 筆</a><div class="row">${btn('track','個人軌跡','ghost','history')+btn('library','搜尋講義','ghost','book-open')+btn('csv','Notion CSV','ghost','download')+btn('new','新增紀錄','','plus')}</div></div>
<div class="row">${field('q','搜尋代碼、暱稱、單元、證據',query)+select('fil','追蹤狀態',[...statuses,'已結案','未結案'],fil)+select('view','檢視',['表格','看板','日期'],mode==='table'?'表格':mode)}</div><small>輸入學生代碼可查同班完整歷程，包含改名前的紀錄。暱稱按各堂當時的寫法比對。</small><div id="filterNotice"></div><div id="results"></div><div id="pager"></div></section>
<div id="activeWarning"></div><div class="pair"><section><div class="split"><h2>${esc(person(r))} · 學習軌跡</h2>${btn('retest','重測 · '+r.alias+' '+r.unit+' R'+roundOf(r),'ghost compact')+btn('next','續開一堂','ghost compact')}</div>${mine().map(x=>`<div class="line">${btn('select:'+x.id,x.day+'　'+lessonLanguage(x)+' · '+x.unit+' R'+roundOf(x)+' · '+(x.score??'缺交'),r===x?'compact':'compact ghost')}<p>${esc(x.proof)}</p><small>下一步　${esc(assignment(x))}</small></div>`).join('')}</section><section><div class="split"><h2>${esc(mapped(r))}</h2>${btn('edit','編輯紀錄')}</div><p>${esc(source(r))}</p>${link(1,'撰寫回饋','btn')}<p>Notion 交換用識別碼　${esc(r.id)}</p><small>預設匯出目前班級的篩選結果，含所有分頁。聯絡欄固定留白。從資料管理匯回，依識別碼預覽更新。</small></section></div>
<section id="library"><div class="split"><h2>知識庫</h2>${btn('notion','Notion AI 驗收題實測','ghost','sparkles')}</div>${field('find','搜尋教師講義 · '+notes.length+' 頁','示範')}<div id="hits"></div>${link(7,'帶入共備')}</section>`}
function selectedRows(){return group().filter(x=>(fil==='全部'||statusOf(x)===fil||fil==='已結案'&&x.done||fil==='未結案'&&!x.done&&statusOf(x)!=='已完成'&&latest(x))&&[x.student,x.alias,x.proof,x.unit,x.next].join(' ').toLowerCase().includes(query.trim().toLowerCase()))}
let dbPage=0,dbSize=0
function pageSize(){return dbPage&&dbSize?dbSize:(matchMedia('(max-width:700px)').matches?5:9)}
function filter(){
 let all=selectedRows(),d=mode==='日期',keys=d?unique(all.map(x=>x.day)).sort():statuses.slice(1),paged=!d&&mode!=='看板',size=dbSize=pageSize()
 if(dbPage*size>=all.length)dbPage=0
 let a=paged?all.slice(dbPage*size,dbPage*size+size):all
 $('filterNotice').innerHTML=all.includes(row())?'':`<div class="alert">目前選取 ${esc(person(row())+' · '+row().unit)}，不在篩選結果內。請先選取要處理的課堂。${all.length?btn('select:'+all[0].id,'查看 '+person(all[0])+' · '+all[0].unit,'compact ghost'):''}</div>`
 document.querySelector('[data-act="csv"]').textContent='匯出篩選 CSV · '+all.length+' 筆'
 $('activeWarning').innerHTML=$('filterNotice').innerHTML;document.querySelectorAll('[data-act="retest"],[data-act="next"],[data-act="edit"]').forEach(b=>b.disabled=!all.includes(row()));$('pager').innerHTML=paged&&all.length>size?`<div class="split">${btn('prev','上一頁','ghost compact')}<small>${dbPage+1} / ${Math.ceil(all.length/size)} · 共 ${all.length} 筆</small>${btn('more','下一頁','ghost compact')}</div>`:''
 $('results').innerHTML=!a.length?'沒有符合的紀錄':!d&&mode!=='看板'&&matchMedia('(max-width:700px)').matches?a.map(x=>`<div class="line"><div class="split"><b>${esc(person(x)+' · '+lessonLanguage(x)+' · '+x.unit+' R'+roundOf(x)+' '+(x.score??'—'))}</b>${pill(x)}</div><div class="split"><small>${esc(x.day)}</small><div>${btn('select:'+x.id,'軌跡','link')+btn('edit:'+x.id,'編輯','compact ghost')+btn('choose:'+x.id,'回饋','link')}</div></div></div>`).join(''):!d&&mode!=='看板'?table(['學生','日期','單元','成績','狀態','操作'],a.map(x=>[btn('select:'+x.id,x.alias+' · '+x.student,x===row()?'compact':'link'),esc(x.day),esc(lessonLanguage(x)+' · '+x.unit)+' R'+roundOf(x),x.score??'—',pill(x),btn('edit:'+x.id,'編輯','compact ghost')+btn('choose:'+x.id,'回饋','link')])):`<div class="${d?'three':'four'}">${keys.includes('統整')?'<div class="alert">教師驗算發現兩個錯誤。五段加總是 120 分鐘，模型寫成 110。合法的 0 分也要補練，條件應為 0 ≤ 成績 ＜ 70，缺交另計。請勿直接採用原稿。</div>':''}${keys.map(k=>{let b=a.filter(x=>(d?x.day:statusOf(x))===k);return `<div class="board"><b>${esc(k)} · ${b.length}</b>${b.map(x=>`<button data-act="edit:${esc(x.id)}">${esc(person(x)+' · '+lessonLanguage(x)+' · '+x.unit+' R'+roundOf(x))}<small>${esc(x.day)}${x.done?' · 已結案':''} · ${esc(assignment(x))}</small></button>`).join('')}</div>`}).join('')}</div>`
 hits();rowLabels()
}
let hitLimit=6
function hits(){let found=notes.filter(n=>(n.note+n.deck+n.id).toLowerCase().includes(val('find').toLowerCase()));$('hits').innerHTML=`<small>顯示 ${Math.min(found.length,hitLimit)} / ${found.length} 頁</small>`+found.slice(0,hitLimit).map(n=>`<div class="line"><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.deck+' · '+n.id)} ↗</a><p>${esc(n.note)}</p>${btn('tag:'+n.id,citations().includes(n.id)?'取消引用':'加入共備','compact ghost').replace('<button ', '<button aria-label="'+esc((citations().includes(n.id)?'取消引用':'加入共備')+' · '+n.deck+' '+n.id)+'" ')}</div>`).join('')+(found.length>hitLimit?btn('moreNotes','顯示其餘 '+(found.length-hitLimit)+' 頁'):found.length?'':'找不到相關頁面')}
let editing,staged
let activeForm=null
function preserveForm(){
 if(!activeForm||!modal.open||!modal.querySelector('#proof'))return
 let delta={...activeForm.conflicts}
 for(let [id,before] of Object.entries(activeForm.base))if($(id)&&$(id).value!==before)delta[id]={before,value:$(id).value}
 try{if(Object.keys(delta).length)sessionStorage.setItem(activeForm.key,JSON.stringify(delta));else sessionStorage.removeItem(activeForm.key)}catch{toast('本分頁無法暫存，請先複製內容。')}
}
window.addEventListener('pagehide',preserveForm)
function editor(x,kind){
 editing=kind==='edit'?x:null
 let r=editing||(kind==='retest'?{...x,round:Math.max(...mine().filter(z=>z.unit===x.unit&&lessonLanguage(z)===lessonLanguage(x)).map(roundOf))+1,day:new Date().toLocaleDateString('sv-SE'),score:null,proof:'',complete:false,brain:'',stop:''}:null)||{group:x?.group,student:kind==='next'?x.student:'',alias:kind==='next'?x.alias:'',lesson:kind==='next'?x.lesson+1:1,day:new Date().toLocaleDateString('sv-SE'),mode:x?.mode,level:x?.level}
 pop(editing?'更新後需重新審核 · 換班或換人請新增':'新增課堂紀錄',`<div class="pair">${field('group','班級',r.group,'text',editing?'readonly':'')+field('student','學生代碼',r.student,'text',editing?'readonly':'')+field('alias','暱稱',r.alias)+(editing?'<label class="row"><input type="checkbox" id="renameAll" style="width:auto">更名時同步同班同代碼的其他課堂（原回饋存入歷史，需重審）</label>':'')+field('day','上課日期',r.day,'date')+field('unit','單元',r.unit)+(editing&&S.rows.some(z=>z.id!==r.id&&z.group===r.group&&z.student===r.student&&z.unit===r.unit&&lessonLanguage(z)===lessonLanguage(r))?'<label>同一學生還有其他回合，更名會影響重測關係<select id="renameUnit"><option value="">更名時請選範圍</option><option value="all">同步全部回合，保留關係並重審</option><option value="one">只改本筆，拆開追蹤</option></select></label>':'')+field('round','評量回合 · 重測請遞增',roundOf(r),'number','min="1"')+field('lesson','總節次',r.lesson,'number')+select('mode','形式',['線上','實體'],r.mode)+select('level','級別',['初階','中階','高階'],r.level)+field('score','成績 · 留空為缺交',r.score,'number','step="0.1"')+select('complete','課程進度',['未完成','已完成'],r.complete?'已完成':'未完成')}</div>${field('stop','未完成時填停留章節',r.stop)+field('brain','實體課動腦觀察',r.brain)+area('proof','驗收證據',r.proof,2)+area('next','下次挑戰',r.next,2)}${r.priorTask?'<details><summary>上次換單元前的挑戰</summary><p>'+esc(r.priorTask)+'</p></details>':''}<div id="unitChange" role="status" hidden class="alert"></div>${btn('commit','儲存紀錄','')}`)
 let key='studio-edit-record-'+kind+'-'+(x?.id||'new')
 let base=Object.fromEntries([...modal.querySelectorAll('input[id]:not([type=checkbox]),textarea[id],select[id]')].map(f=>[f.id,f.value]))
 activeForm={key,base,conflicts:{}}
 let pending=JSON.parse(sessionStorage.getItem(key)||'null')
 if(pending){
 let info=document.createElement('div');info.className='alert';info.textContent='已找回未儲存的變更，請核對後儲存。'
 for(let [id,entry] of Object.entries(pending))if(Object.hasOwn(base,id)&&base[id]!==entry.value){
 if(base[id]===entry.before)$(id).value=entry.value
 else{activeForm.conflicts[id]=entry;let choose=document.createElement('button');choose.type='button';choose.textContent='目前保留新版「'+base[id]+'」。採用暫稿「'+entry.value+'」';choose.onclick=()=>{delete activeForm.conflicts[id];$(id).value=entry.value;choose.disabled=true;$(id).focus()};info.append(choose)}
 }
 modal.querySelector('.stack').prepend(info);modal.dataset.modified='yes'
 }
 if(r.unit){
 let initial=r.next,auto=initial
 const suggested=u=>/^(陣列|最大值)$/.test(u)?'用全負數陣列測試初始值':aggregateKind(u)?'以不同輸入驗證'+aggregateKind(u):/字典|映射/.test(u)?'查詢不存在的鍵，並保留值為零的項目':/河內塔|漢諾塔/.test(u)?'用三片圓盤畫出呼叫樹，逐步驗證移動規則':/迴圈/.test(u)?'記錄每輪變化，檢查終點是否包含在內':/函式/.test(u)?'用兩組輸入驗證函式的回傳值':'以「'+u+'」設計一個例子，先預測再驗證'
 $('unit').oninput=()=>{
 let u=val('unit'),msg=$('unitChange'),next=$('next')
 msg.hidden=u===r.unit||!u
 if(next.value===auto){
 auto=msg.hidden?initial:suggested(u)
 next.value=auto}
 msg.textContent='單元已更動。請核對驗收證據、停留章節與新挑戰。原挑戰為「'+initial+'」。'
 let reuse=document.createElement('button');reuse.textContent='確認沿用原挑戰';reuse.type='button';reuse.onclick=()=>{next.value=initial;reuse.disabled=true;next.focus()};msg.append(reuse)
 }
 }
}
function validate(r){
 if(!Number.isSafeInteger(roundOf(r))||roundOf(r)<1||typeof r.complete!=='boolean'||!['brain','stop','draft','tests'].every(k=>typeof r[k]==='string')||!['group','student','alias','unit','proof','next','id','day'].every(k=>typeof r[k]==='string'&&r[k].trim())||!/^[\w-]+$/.test(r.id)||!r.day.match(/^\d{4}-\d\d-\d\d$/)||!Number.isFinite(Date.parse(r.day))||new Date(r.day).toISOString().slice(0,10)!==r.day||!Number.isSafeInteger(r.lesson)||r.lesson<1||!['線上','實體'].includes(r.mode)||!['初階','中階','高階'].includes(r.level)||mapped(r).includes('超出')||!r.complete&&!r.stop||r.mode==='實體'&&!r.brain||r.score!==null&&(!Number.isFinite(r.score)||Number(r.score.toFixed(1))!==r.score||r.score<0||r.score>100))throw Error('請核對必要欄位、日期、節次、停留章節、動腦觀察與 0–100 分範圍（最多一位小數）。'+r.id)
}
function validateAll(rows){
 let last=new Map()
 for(let x of rows.slice().sort((a,b)=>roundOf(a)-roundOf(b))){
 let k=JSON.stringify([x.group,x.unit,x.student,lessonLanguage(x)]),p=last.get(k)
 if(p&&p.day>x.day&&roundOf(p)!==roundOf(x))throw Error(person(x)+' 的「'+x.unit+'」重測日期不得早於前次紀錄 '+p.day+'，請核對回合及日期。')
 last.set(k,x)}
 let ids=new Set(),pairs=new Set();for(let x of rows){validate(x);let key=JSON.stringify([x.group,x.unit,x.student,lessonLanguage(x),roundOf(x)]);if(ids.has(x.id)||pairs.has(key))throw Error('識別碼或同班同單元學生與回合重複，請更改回合。'+x.id);ids.add(x.id);pairs.add(key)}}
function commit(){
 let r={id:editing?.id||crypto.randomUUID(),draft:'',tests:'',done:false,approved:false,score:val('score')===''?null:+val('score'),complete:val('complete')==='已完成',round:+val('round'),lesson:+val('lesson')}
 for(let k of 'group student alias day unit mode level proof next stop brain'.split(' '))r[k]=val(k)
 if(r.mode==='線上')r.brain='';if(r.complete)r.stop=''
 if(editing)r.priorTask=r.unit!==editing.unit?editing.unit+' · '+editing.next:editing.priorTask
 if(editing&&r.unit!==editing.unit&&r.proof===editing.proof&&!r.proof.startsWith('【舊課待核】'))r.proof='【舊課待核】'+r.proof
 if(r.day&&r.day!==editing?.day&&(+r.day.slice(0,4)<1990||+r.day.slice(0,4)>new Date().getFullYear()+5)&&!confirm('上課日期 '+r.day+' 與目前年份相距較遠，確認仍要儲存嗎？'))return
 if(!$('score').validity.valid)throw Error('請輸入完整的數字，成績須在 0 到 100 之間，最多一位小數。')
 if(editing&&JSON.stringify(flat(r))===JSON.stringify(flat(editing))){modal.close();toast('未更動欄位，已保留原稿與審核狀態');return}if(editing&&(editing.student!==r.student||editing.group!==r.group))throw Error('既有紀錄不允許改派學生或跨班，請新增紀錄。');let rows=editing?S.rows.map(x=>x===editing?r:x):[r,...S.rows];if(editing&&editing.unit!==r.unit&&$('renameUnit')){if(!val('renameUnit'))throw Error('修改單元會影響重測關係，請選擇同步所有回合或拆開追蹤。');if(val('renameUnit')==='all')rows=rows.map(z=>{if(z.id===r.id||z.group!==r.group||z.student!==r.student||z.unit!==editing.unit||lessonLanguage(z)!==lessonLanguage(editing))return z;let y=structuredClone(z);clearDraft(y);y.unit=r.unit;y.tests='';delete y.lab;return y})}validateAll(rows);if(editing){remember(editing,true);r.history=editing.history;r.approvalHistory=editing.approvalHistory;r.tests=r.unit===editing.unit&&roundOf(r)===roundOf(editing)&&r.lesson===editing.lesson&&r.mode===editing.mode&&r.level===editing.level&&mapped(r)===mapped(editing)?editing.tests:'';if(r.tests)r.lab=editing.lab;if(editing.alias!==r.alias&&$('renameAll')?.checked){for(let peer of rows){if(peer.id!==r.id&&peer.student===r.student&&peer.group===r.group&&peer.alias!==r.alias){clearDraft(peer);peer.alias=r.alias}}}}S.rows=rows;pick(r.id,!!editing);return save('已儲存課堂紀錄')
}
const csvHead='課堂紀錄,學生代碼,班級,上課日期,單元,成績,追蹤狀態,形式,節次,驗收證據,下一步,聯絡欄,識別碼,級別,進度,停留章節,動腦觀察,評量回合'.split(',')
function flat(x){return [x.alias+' · '+x.unit,x.student,x.group,x.day,x.unit,x.score??'',statusOf(x),x.mode,'L'+x.lesson,x.proof,x.next,'',x.id,x.level,x.complete?'已完成':'未完成',x.stop,x.brain,roundOf(x)]}
function csv(rows){if(!rows.length)throw Error('無符合的資料');savefile('學習追蹤.csv','\ufeff'+[csvHead,...rows.map(flat)].map(a=>a.map(v=>'"'+String(v).replace(/^'*(?=\s*[=+@-])/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')}
function readCsv(s){
 let rows=[],a=[],word='',quote=false
 for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quote&&s[i+1]==='"'){word+=c;i++}else quote=!quote}
 else if(!quote&&[',','\n','\r'].includes(c)){a.push(word.trim());word='';if(c!==','){if(a.some(Boolean))rows.push(a);a=[]}}else word+=c}
 if(quote)throw Error('CSV 引號不完整')
 return rows
}
async function importFile(file){
 if(file?.name.endsWith('.studio')){vaultFile=file;return action('openVault')}if(!file||file.size>3980000)throw Error('請選擇小於 3.5 MB 的檔案')
 let raw=await file.text(),msg='',diff=[]
 if(file.name.endsWith('.json')){staged=JSON.parse(raw);validateBackup(staged);if(!Array.isArray(staged.log)||!staged.plans||!staged.arts||!Array.isArray(staged.picks)||staged.limit!==70)throw Error('備份格式不符');msg='整體替換，所有核准須重審';staged.rows.forEach(change)}
 else{
 let [h,...lines]=readCsv(raw+'\n');if(!lines.length||!csvHead.slice(0,13).every(k=>h.includes(k)))throw Error('請使用工作台匯出的 CSV 欄位')
 staged=structuredClone(S);let seen=new Set(),n=0
 for(let [lineNo,a] of lines.entries()){let v=i=>a[h.indexOf(csvHead[i])]?.replace(/^'(?='*\s*[=+@-])/,'').replace(/\r\n/g,'\n'),id=v(12),old=staged.rows.find(x=>x.id===id)
 if(v(5)!==''&&!/^\d+(?:\.\d)?$/.test(v(5)))throw Error('CSV 第 '+(lineNo+2)+' 列的成績須為十進位數字，最多一位小數，缺交留空。');if(h.includes('進度')&&!['已完成','未完成'].includes(v(14)))throw Error('CSV 第 '+(lineNo+2)+' 列的進度須為「已完成」或「未完成」，請修正後重試。');if(seen.has(id))throw Error('重複 ID '+id);seen.add(id)
 let r={id,round:Number(v(17)||old?.round||1),alias:v(0).endsWith(' · '+v(4))?v(0).slice(0,-(3+v(4).length)):v(0),student:v(1),group:v(2),day:v(3),unit:v(4),score:v(5)===''?null:Number(v(5)),mode:v(7),lesson:Number(v(8).replace(/^L/,'')),proof:v(9),next:v(10),level:v(13)||old?.level||'中階',complete:v(14)?v(14)==='已完成':old?.complete??(v(6)==='已完成'),stop:v(15)??old?.stop??'',brain:v(16)??old?.brain??'',approved:false,done:false,draft:'',tests:''}
 if(old&&(r.student!==old.student||r.group!==old.group))throw Error('識別碼 '+id+' 已綁定原班級與學生，請使用新識別碼');if(!old)staged.rows.push(r);else if(JSON.stringify(flat(r))!==JSON.stringify(flat(old))){n++;diff.push([esc(id),flat(r).map((v,i)=>v!==flat(old)[i]?esc(csvHead[i]+'　'+flat(old)[i]+' → '+v):'').filter(Boolean).join('<br>')]);remember(old,true);r.history=old.history;r.approvalHistory=old.approvalHistory;staged.rows[staged.rows.indexOf(old)]=r}}
 msg=`新增 ${staged.rows.length-S.rows.length} 筆，更新 ${n} 筆。更新會清除原回饋與測試並重審`}
 validateAll(staged.rows);pop('確認匯入',`<p>${diff.length?table(['識別碼','更新內容'],diff):''}${msg}。匯入後共 ${staged.rows.length} 筆。</p>${btn('backup','先下載現有備份')+btn('apply','確認套用','')}`)
}


const aiBtn=t=>btn('ai:'+t,local?'用 OpenAI 生成'+t:'查看 AI 實測','ghost','sparkles')
function assist(){
 let r=row();return `<div class="two"><section class="stack"><div class="split"><h2>${esc(person(r))}的課後回饋</h2>${select('role','給誰看',['家長','學生'],role)}</div>
 <div class="row">${btn('compare','並排比較','ghost','columns-2')+btn('template','依紀錄起草','ghost','pen-line')+aiBtn(role)+btn('prompt','複製 Gemini 提示詞','link')}</div>
 ${area('draft','可編輯草稿 · 依對象暫存在此分頁',workingDraft(r),8)}<div id="check">${check(workingDraft(r))}</div>
 <div class="row">${btn('draft','儲存並送內部審核','','check')+btn('copy','複製草稿')+link(5,'檢查佇列','link')}</div><div id="undoDraft" ${sessionStorage.getItem(draftKey(r,role)+'-undo')?'':'hidden'}>${btn('undoDraft','取回替換前的草稿','ghost','undo-2')}</div>${historyBox(r)}<small>每次只送審目前版本，不會自動聯絡家長。</small></section>
 <section><div class="split"><h2>核對原始紀錄</h2>${btn('edit','修正')}</div><p>${esc(source(r))}</p>${mine().filter(x=>x.day<r.day||x.day===r.day&&x.unit===r.unit&&roundOf(x)<roundOf(r)).map(x=>`<div class="line"><small>${esc(x.day+' · '+x.unit+' R'+roundOf(x))}</small><p>${esc(x.proof)}</p></div>`).join('')}${link(6,'建立測試證據')}</section></div>
 <section><h2>試著找出 AI 的錯誤</h2><p>目前紀錄為${r.score===null?'缺交':r.score+' 分'}。試著在草稿填入「這次拿到 ${r.score===90?85:90} 分」，查看送審前的警示。也可以比較同一筆課堂觀察寫給家長和學生的語氣。</p>${btn('bad','插入錯誤範例')} ${link(2,'看 Gemini 的週報錯例','link')}</section>`}
function check(t,who=role){let a=warn(row(),t,who),extra=unmatched(row(),t,who);return (extra.length?`<div class="alert">以下句子與原始模板不同，請逐句確認依據。新增的觀察請先寫入驗收證據。<ul>${extra.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul></div>`:'')+(a.length?`<div class="alert">${esc(a.join(' ｜ '))}</div>`:'<span class="pill">基本規則通過 · 仍需逐句核對</span>')}
function setDraft(t){let prev=$('draft').value;if(prev&&prev!==t){sessionStorage.setItem(draftKey(row(),role)+'-undo',prev);$('undoDraft').hidden=false}$('draft').value=t;cacheDraft(t);$('check').innerHTML=check(t);dirty=true}
function payload(r){return {event:r.id+'@'+r.approved,type:'lesson.reviewed',unit:r.unit,lesson:r.lesson,round:roundOf(r),completed:r.complete,done:r.done,statusChangedAt:r.statusChangedAt||r.approved,superseded:!latest(r),route:r.done||!latest(r)||statusOf(r)==='已完成'?'archive':'follow_up'}}
function auditEvent(r){const p=payload(r);return {...p,approvalEvent:p.event,event:p.event+'@'+p.statusChangedAt+'@'+p.route}}
function eventRecord(r){return {...auditEvent(r),receipts:r.hook||{},student:r.student,alias:r.alias,group:r.group,audience:r.audience,round:roundOf(r),course:mapped(r),day:r.day,mode:r.mode,level:r.level,brain:r.brain,stop:r.stop,score:r.score,proof:r.proof,next:r.next,assignment:assignment(r),feedback:r.draft,contact:''}}
function archiveReview(r){
 if(!r.approved)return
 let record=eventRecord(r)
 r.approvalHistory=[record,...(r.approvalHistory||[]).filter(v=>v.event!==record.event)].slice(0,20)
}
function workflow(){
 let r=row(),ok=r.approved&&!warn(r).length;return `<div class="three">${[['01　核對課程',mapped(r)],['02　人工審核',ok?'核准於 '+fmt(r.approved):r.draft?'等待確認':'請先起草'],['03　'+(ok?'分流':'等待核准 · 預定分流'),!latest(r)?'已有較新重測 · 本筆僅歸檔':r.done?'已結案':payload(r).route==='archive'?'歸檔':'加入補練追蹤']].map(([x,y])=>`<section><small>${x}</small><h2>${esc(y)}</h2></section>`).join('')}</div>
 <div class="two"><section class="stack"><div class="split"><h2>${esc(person(r))} · ${esc(r.audience||'課後')}版</h2>${pill(r)}</div><div class="rule">${esc(source(r))}</div><div class="wrap">${esc(r.draft||'請先按下方「編寫回饋」')}</div>${check(r.draft,r.audience)}
 <small>聯絡欄留白。完成核准只會更新此工作台。</small><div class="row">${link(1,'編寫回饋')+(ok?btn('closecase',r.done?'重新開啟':'結案','')+btn('reject',r.done?'撤回核准並取消結案':'撤回核准'):!r.draft?'<button disabled>等待回饋稿</button>':warn(r).length?'<button disabled>修正後才能核准</button>':btn('approve','本人核對無誤，核准',''))}</div>
 ${r.approvalHistory?.length?`<details><summary>歷次核准事件 · ${r.approvalHistory.length} 筆</summary><p>保留最近 20 筆供查核，不會觸發再次傳送。</p>${r.approvalHistory.map((v,i)=>btn('oldEvent:'+i,(v.audience||'課後')+'版 · '+v.day+' · '+(v.done?'結案':v.superseded?'已有重測':v.route==='follow_up'?'核准待追蹤':'核准歸檔')+' · '+new Date(v.statusChangedAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})+' 台北時間 · #'+(i+1)+' 下載 JSON','link')).join('')}</details>`:''}
 ${ok?`<h3>審核事件</h3><small>本機外送成功時會附上平台事件碼、原始事件與 HTTP 回執，可一起下載。試用版只產生本地代碼。</small><pre class="code wrap">${esc(JSON.stringify({...auditEvent(r),...(r.hook?{receipts:r.hook}:{})},null,2))}</pre><div class="row">${btn('event','下載課堂紀錄 JSON')+(r.done||!latest(r)?'':hooks.map(x=>btn('hook:'+x,'確認送至 '+x)).join(''))}</div>`:''}
 </section><section><div class="split"><h2>單元待追蹤</h2>${btn('allQueue','全班未結 '+outstanding().length+' 筆 · '+unique(outstanding().map(x=>x.student)).length+' 人','ghost compact')}</div>${queue()}<h3>最近操作</h3>${S.log.filter(x=>x.id===r.id).slice(0,6).map(x=>`<div class="line"><small>${fmt(x.time)}</small><div>${esc(x.action)}</div></div>`).join('')||'尚無操作'}</section></div>
 <section><h2>Make / Zapier · ${hooks.length?'已設定 '+hooks.join('、'):'離線測試'}</h2><p>篩選 lesson.reviewed 且 route 為 follow_up，以事件碼防止重複建單。外送時識別碼雜湊，前段可比對同筆紀錄，後段區分核准版本。僅附單元、節次、完成狀態與分流，不傳姓名、分數或評語。</p><div class="row">${btn('simulate','測試全班分流')+btn('evidence','查看 Zapier 實測','ghost','file-check')}</div></section>`}
let trial=false
function office(){
 let r=row(),m=unit().find(x=>x.score===null),a=stats(trial?unit().map(x=>x.score===null?{...x,score:0}:x):unit())
 return `${escGroupNotice()}<div class="rule">評量日期　${esc(dateSpan())} · 依單元與回合統計${unique(unit().map(x=>x.day)).length>1?'，含不同上課日期':''}</div>${metrics(a,trial)}${trial?'<div class="alert">試算中 · 上方指標將本回合全部缺交視為零分，下方保留兩種算法對照。分組、匯出與模型分析保留原始成績。</div>':''}<section class="stack"><div class="split"><h2>${esc(r.unit)} R${roundOf(r)} · 教研會議</h2><div class="row">${['Excel','Word','PowerPoint'].map(x=>btn('office:'+x,x,'ghost compact','download')).join('')}</div></div>
 <div class="pair"><div class="board"><small>按原始實繳人數</small><h2>${stats(unit()).n?`${a.sum} ÷ ${stats(unit()).n} ＝ ${stats(unit()).avg}`:'尚無實繳，無法計算平均'}</h2></div><div class="board"><small>缺交視為零分</small><h2>${a.sum} ÷ ${unit().length} ＝ ${a.all}</h2></div></div>
 <div class="row">${m?btn('zero',trial?'結束試算':'試算全部缺交為零','')+'<span>'+esc(unit().filter(x=>x.score===null).map(person).join('、'))+' · 僅試算，正式改分請按下方改分</span>':''}${aiBtn('教研')}</div><p>${esc(brief())}</p>${retestSummary()}</section>
 <div class="two"><section class="group-actions"><h2>分組與處置</h2>${table(['暱稱','成績','處置','操作'],unit().map(x=>[esc(person(x)),x.score??'—',pill(x),btn('edit:'+x.id,'改分','link')]))}</section><section><h2>單元趨勢 · R${roundOf(row())}</h2>${bars()}</section></div>
 <section><h2>Gemini 實測 · 為什麼要驗算？</h2><p>固定案例　65、缺交、70、45、55、85。Gemini 首次回答有效平均 65，缺交計零為 54.2，還把 65 分放進達標組。</p>${btn('math','逐筆驗算')}<div id="math"></div></section>`}
function dateSpan(){let dates=unique(unit().map(x=>x.day)).sort();return dates.length===1?dates[0]:dates[0]+'至'+dates.at(-1)}
function officeFollowUp(){
 const open=actionable(),s=stats(open)
 if(!open.length)return '本回合無待派任務，歷史紀錄僅供查閱。'
 return [s.miss&&'待補交者先核對原因',s.low&&'低於門檻者補練後重測',open.some(x=>statusOf(x)==='進行中')&&'進行中者先補完',open.some(x=>statusOf(x)==='已完成')&&'已達標完成者換例驗證'].filter(Boolean).join('，')+'。'
}
function officeTask(x){return x.done?'已結案 · 保留原始評量':!latest(x)?'已重測 · 請查最新回合':assignment(x)}
async function officeFile(t){
 let a=stats(unit()),followUp=officeFollowUp(),filename=(row().group+'_'+lessonLanguage()+'_'+dateSpan()+'_R'+roundOf(row())+'_'+row().unit+'教研週報').replace(/[\\/:*?"<>|]/g,'_'),name=row().unit+'教研週報',rows=unit().map(x=>[person(x)+(x.done?' · 已結案':!latest(x)?' · 已重測':''),x.score,statusOf(x),x.proof,officeTask(x)]),head=['暱稱與代碼','分數','追蹤','證據','下次挑戰'],formula=`總分 ${a.sum}　實繳 ${a.n} 筆　有效平均 ${a.avg}　缺交計零 ${a.all}`
 if(t==='Excel'){
 let w=new ExcelJS.Workbook(),s=w.addWorksheet('成績',{views:[{state:'frozen',ySplit:1}]}),b=w.addWorksheet('教研摘要'),n=rows.length+1
 let tasks=w.addWorksheet('任務規則');tasks.addRow(['學生','缺交','低於 50','50 至未滿 60','60 至未滿 70','70 以上']);tasks.columns.forEach(c=>c.width=46)
 s.addRow(head);rows.forEach(([alias,score,,p,q],i)=>{let j=i+2,c='B'+j;tasks.addRow([alias,...[null,0,50,60,70].map(score=>officeTask({...unit()[i],score}))]);s.addRow([alias,score,{formula:`IF(ISBLANK(${c}),"待補交",IF(${c}<70,"需補練","${unit()[i].complete?'已完成':'進行中'}"))`,result:rows[i][2]},p,{formula:`IF(ISBLANK(${c}),'任務規則'!B${j},IF(${c}<50,'任務規則'!C${j},IF(${c}<60,'任務規則'!D${j},IF(${c}<70,'任務規則'!E${j},'任務規則'!F${j}))))`,result:q}]);s.getCell(c).dataValidation={type:'custom',formulae:[`OR(ISBLANK(${c}),AND(ISNUMBER(${c}),${c}>=0,${c}<=100,ROUND(${c},1)=${c}))`],allowBlank:true,showErrorMessage:true,errorStyle:'stop',errorTitle:'成績格式',error:'請輸入 0 至 100，最多一位小數。缺交請留白。'}})
 s.autoFilter='A1:E'+n;let range=`'成績'!B2:B${n}`;b.addRows([[name,'統計'],['總分',{formula:`SUM(${range})`,result:a.sum}],['有效平均',{formula:`IFERROR(ROUND(AVERAGE(${range}),1),"—")`,result:a.avg}],['缺交計零',{formula:`ROUND(SUM(${range})/ROWS(${range}),1)`,result:a.all}],['缺交人數',{formula:`COUNTBLANK(${range})`,result:a.miss}],['補練門檻','低於 70 分，缺交另計']])
 b.addRows([['低於門檻',{formula:`COUNTIF('成績'!C2:C${n},"需補練")`,result:a.low}],['班級',row().group],['回合',roundOf(row())],['上課日',unique(unit().map(x=>x.day)).sort().join('、')]])
 s.addConditionalFormatting({ref:'B2:C'+n,rules:['待補交','需補練','已完成'].map((x,i)=>({type:'expression',formulae:['$C2="'+x+'"'],priority:i+1,style:{fill:{type:'pattern',pattern:'solid',bgColor:{argb:['FFFFDDD9','FFFFE6AF','FFD4F1E4'][i]}}}}))})
 let appendix;rows.forEach(([who,,,evidence,challenge],i)=>{for(let [label,text] of [['驗收證據',evidence],['下次挑戰',challenge]]){if(graphemes(text).length<=285&&text.split('\n').length<16)continue;if(!appendix){appendix=w.addWorksheet('長文列印');appendix.addRow(['學生','欄位','段落','原文']);appendix.columns.forEach((c,j)=>c.width=[24,18,10,76][j]);appendix.pageSetup={paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:1'}}let chars=graphemes(text),offset=0,k=0;while(offset<chars.length){let part='',breaks=0;while(offset<chars.length&&breaks<6&&part.length<200){let c=chars[offset++];part+=c;if(c==='\n')breaks++}let line=appendix.addRow([who,label,++k,part]);line.height=260;line.eachCell(c=>c.alignment={wrapText:true,vertical:'top'})}if(label==='驗收證據')s.getCell('D'+(i+2)).value='完整內容請見「長文列印」工作表。'}})
 for(let sheet of [s,b]){sheet.pageSetup={paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:1',horizontalCentered:true};sheet.columns.forEach((c,i)=>c.width=sheet===b?38:[16,12,15,44,44][i]);sheet.eachRow((r,i)=>{r.height=i===1?32:46;r.eachCell(c=>{if(i>1){let cap=Math.max(5,Math.floor((sheet.getColumn(c.col).width-3)/2.35)),lines=String(c.result??c.value??'').split('\n').reduce((n,v)=>n+Math.max(1,Math.ceil(graphemes(v).length/cap)),0);r.height=Math.min(409,Math.max(r.height,lines*19+10))}c.font={name:'Microsoft JhengHei',bold:i===1,color:{argb:i===1?'FFFFFFFF':'FF163E38'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===1?'FF146859':i%2?'FFFFFFFF':'FFE6F5EF'}};c.alignment={vertical:'middle',wrapText:true}})})}
 return savefile(filename+'.xlsx',await w.xlsx.writeBuffer())}
 if(t==='Word'){
 let {Document,Paragraph,TextRun,Packer}=docx,p=(text,bold=false,size=23)=>new Paragraph({spacing:{after:180},children:[new TextRun({text,bold,size,color:bold?'126353':'213643'})]})
 let d=new Document({sections:[{children:[p(row().group+'　評量回合 '+roundOf(row())+'　'+unique(unit().map(x=>x.day)).sort().join('、'),true),p(name,true,42),p(formula,true),p(brief()),p('逐人觀察與追蹤',true,30),...rows.flatMap(([x,y,z,u,v])=>[p(x+'　'+(y??'缺交')+'　'+z,true),p(u+'　→ '+v)]),p('下次驗收　'+followUp,true)]}]})
 return savefile(filename+'.docx',await Packer.toBlob(d))}
 let ppt=new PptxGenJS();ppt.layout='LAYOUT_WIDE'
 function slide(title,lines){let s=ppt.addSlide();s.background={color:'F6F6EF'};let put=(text,y,size,h,color='163E38')=>s.addText(text,{x:.8,y,w:11.7,h,fontFace:'Microsoft JhengHei',fontSize:size,bold:size>=26,color,fit:'shrink'});put('K / CODE　　'+row().group+'　R'+roundOf(row())+'　'+unique(unit().map(x=>x.day)).sort().join('、'),.42,15,.5);put(title,1.1,34,.95);lines.forEach((x,i)=>put(x,2.3+i*4.6/lines.length,lines.length>4?18:23,4.3/lines.length,i?'213643':'126353'))}
 slide(name,[formula,brief()]);slide(a.miss?(a.n?'相同總分，不同分母':'尚無實繳，不能推算學習程度'):'全員繳交，兩種算法結果相同',[a.n?'實繳平均　'+a.sum+' ÷ '+a.n+' ＝ '+a.avg:'尚無實繳，無法計算平均','計零平均　'+a.sum+' ÷ '+rows.length+' ＝ '+a.all,(a.miss?'先確認 '+a.miss+' 筆缺交。':'')+(a.low?'安排 '+a.low+' 筆補練。':a.n?'實繳成績均達門檻。':'收到作品後再評量。')])
 let plot=ppt.addSlide();plot.background={color:'F6F6EF'};plot.addText('誰需要哪種協助？　｜　評量回合 '+roundOf(row()),{x:.8,y:.58,w:12,h:.8,fontFace:'Microsoft JhengHei',fontSize:29,bold:true,color:'163E38'})
 let categories=statuses.slice(1)
 plot.addChart(ppt.ChartType.bar,[{name:'人數',labels:categories,values:categories.map(x=>rows.filter(r=>r[2]===x).length)}],{x:.9,y:1.6,w:11.4,h:4.8,barDir:'bar',chartColors:['D6735E','E5A244','539BB6','146859'],showValue:true,showLegend:false,catAxisLabelFontFace:'Microsoft JhengHei',catAxisLabelFontSize:17,valAxisMinVal:0,valAxisMajorUnit:Math.max(1,Math.ceil(rows.length/8)),dataLabelPosition:'outEnd',dataLabelFormatCode:'0',dataLabelFormatBold:true})
 plot.addText(followUp,{x:1,y:6.55,w:11,h:.45,fontFace:'Microsoft JhengHei',fontSize:16,color:'146859'})
 for(let i=0;i<rows.length;i+=6)slide('下一堂的分組任務',rows.slice(i,i+6).map(([x,y,z,,q])=>x+'　'+(y??'—')+'　'+z+'　｜　'+q))
 await ppt.writeFile({fileName:filename+'.pptx'})
}


document.addEventListener('focusin',e=>{let b=e.target.closest('.gallery button');if(b&&matchMedia('(max-width:700px)').matches)b.scrollIntoView({inline:'center',block:'nearest',behavior:'instant'})})
function frame(i,edit,ratio){if(edit?.body&&edit.body.split('\n').length>3)edit={...edit,body:edit.body.replace(/\n+/g,' ')};return `<div class="artframe" style="aspect-ratio:1/${ratio}">${poster(i,edit,ratio)}</div>`}
function artworkDefaults(i){let v=[...visuals[i]],lang=lessonLanguage()
 if(i===0)v[2]=({HTML5:'第一次寫 HTML，動手做自己的介紹頁。',資料庫:'從設計自己的計分表開始，學會查詢資料。',演算法:'從計分器開始，一步一步設計解題流程。',Scratch:'第一次用 Scratch，動手做遊戲計分器。'})[lang]||'用 '+lang+' 做出計分器。'
 if(i===3&&lang==='JavaScript')v[2]=v[2].replace('串列','陣列')
 return v}
function galleryArt(i){return temp('art'+i)||artSet()[i]||{body:artworkDefaults(i)[2]}}
let linkedArt=null
function artOrigin(kind){
 let x=kind==='adopt'?assignment(row()):(temp('plan')||currentPlan())?.parts[2]||''
 let h=0;for(let ch of x)h=Math.imul(31,h)+ch.codePointAt(0)|0
 return {kind,id:kind==='adopt'?row().id:planKey(),digest:h}
}
function artNotice(e){
 linkedArt=e.origin||null
 if(!linkedArt)return ''
 return JSON.stringify(artOrigin(linkedArt.kind))===JSON.stringify(linkedArt)?'<p class="rule">已帶入本堂內容，設計獨立儲存。</p>':'<p class="alert">目前課堂或引用來源已變更，這份設計仍保留原文。請核對後重新帶入。</p>'
}
function design(){
 let [name,title,body,line,image]=artworkDefaults(art),e=temp('art'+art)||artSet()[art]||{title,body,line,image}
 diagramSteps=e.steps||null;ratio=e.ratio||1.25;return `<section><div class="split"><h2>${lessonLanguage()} · 六款教學設計</h2><small class="smOnly"><label>快速切換版型<select id="pickArt">${visuals.map(([n],i)=>`<option value="${i}" ${art===i?'selected':''}>0${i+1}　${esc(n)}</option>`).join('')}</select></label></small><a href="teaching.pdf" target="_blank" rel="noopener">查看匯入 Canva 的六頁原稿 ↗</a>${aiBtn('設計')}</div><div class="three gallery">${visuals.map(([n],i)=>`<button class="${art===i?'active':''}" aria-pressed="${art===i}" aria-label="0${i+1}　${esc(n)}" data-act="art:${i}">${frame(i,galleryArt(i),galleryArt(i)?.ratio||1.25)}<strong>0${i+1}　${n} · ${galleryArt(i)?.ratio===1?'1:1':galleryArt(i)?.ratio===.5625?'16:9':'4:5'}</strong><small class="draftMark" ${temp('art'+i)?'':'hidden'}>分頁暫稿</small><small class="artCaption">${esc(galleryArt(i)?.title||visuals[i][1])}<br>${esc(galleryArt(i)?.body||visuals[i][2])}<br><b>${esc(galleryArt(i)?.line||visuals[i][3])}</b></small></button>`).join('')}</div></section>
 <section id="editor" class="pair"><div class="art-proof" style="min-width:0"><div id="preview">${frame(art,e,ratio)}</div>${btn('zoomArt','原尺寸校對','ghost compact','zoom-in')}</div><div class="stack"><h2>${name}版型</h2><div id="sourceNote">${artNotice(e)}</div><small>編輯時分版型暫存在分頁，按「儲存設計」保留定稿。</small><div class="row">${btn('diagram','製作三步圖解','ghost','git-branch')+btn('adopt','帶入本堂挑戰')+btn('adoptPlan','帶入共備內容')+btn('illustrate','換回插圖','link')}</div>${field('title','主標 · 12 字內',e.title,'text')+area('body','說明 · 32 字內，最多三行，超過時預覽會合併換行',e.body,3)+field('line','行動文字 · 19 字內',e.line,'text')+select('caption','圖卡角標',[...visuals.map(v=>v[0]),'課堂任務','步驟圖解','教學素材'],e.caption||(e.steps?'步驟圖解':name))+select('image','AI 插圖',['電腦','除錯','迴圈'],['電腦','除錯','迴圈'][e.image])+select('size','比例',['直式 4:5','方形 1:1','橫式 16:9'],ratio===1.25?'直式 4:5':ratio===1?'方形 1:1':'橫式 16:9')}<div id="artCount" role="status"></div><div class="row">${btn('png','輸出 PNG','','download')+btn('saveart','儲存設計')+btn('restoreArt','回到已存稿','link')+btn('factoryArt','載入原始版型','link')+btn('undoArt','取回前一版','link','undo-2')}</div></div></section>`}
function scale(){document.querySelectorAll('.artframe article').forEach(a=>{
 for(let el of a.querySelectorAll('[data-fit]')){
  let n=parseInt(el.style.fontSize)
  while(n>14&&(el.scrollHeight>Number(el.dataset.fit)||el.scrollWidth>el.clientWidth))el.style.fontSize=(--n)+'px'
 }
 a.style.transform='scale('+a.parentElement.clientWidth/1080+')'
})}
function artEdit(){return {origin:linkedArt,caption:val('caption'),steps:diagramSteps,title:val('title'),body:val('body'),line:val('line'),ratio,image:$('image').selectedIndex}}
function preview(){artCount();ratio=[1.25,1,.5625][$('size').selectedIndex];let e=artEdit();temp('art'+art,e);let mark=document.querySelector('.gallery .active .draftMark');if(mark)mark.hidden=false;$('preview').innerHTML=frame(art,{...e,title:graphemes(e.title).slice(0,12).join(''),body:graphemes(e.body).slice(0,32).join(''),line:graphemes(e.line).slice(0,19).join('')},ratio);scale()}
async function png(){
 let a=document.querySelector('#preview article');if(a.querySelector('img'))await a.querySelector('img').decode()
 let data=await htmlToImage.toBlob(a,{width:1080,height:Math.round(1080*ratio),pixelRatio:1,style:{transform:'none',position:'relative'}})
 if(!data)throw Error('圖檔未就緒');savefile(visuals[art][0]+'.png',data)
}
const cases=[[-2,-9,-6],[-8],[],[0],[4,4],[3,9,-2],[2,1]]
function code(){return `${arrayUnit()?'':'<section>'+otherLab()+'<div class="row">'+link(1,'寫回饋','link')+'</div></section><details><summary>延伸教材 · 展開最大值實驗與其他練習</summary>'}<div class="two"><section class="stack"><div class="rule">${esc(person(row())+' · '+row().unit+' R'+roundOf(row()))}　${arrayUnit()?'　最大值與初始值':'　目前單元'}</div><h2>${arrayUnit()?'反例實驗':'延伸教材'} · 初始值和比較方向如何影響最大值？</h2><div class="row">${btn('studentCase','作品判讀練習','ghost','scan-search')+btn('exercise:迴圈','迴圈邊界實驗')+btn('exercise:函式','函式回傳實驗')}</div><p>規格是傳回陣列中最大的數，空陣列在 Python 回傳 None，在 JavaScript 回傳 null。改變起點和比較方向，觀察每一次更新。</p>${field('arr','十進位整數 · 逗號分隔，留空代表空陣列',labState()?.input??'-7,-3,-10')}<div class="pair">${select('init','初始值',['0','第一項','負無限大'],labState()?.init||'0')+select('op','更新條件',['大於','小於'],labState()?.op||'大於')}</div>${select('language','程式語言 · 適用最大值與作品判讀',['Python','JavaScript'],labState()?.language||(jsClass()?'JavaScript':'Python'))}<pre class="code wrap" id="snippet"></pre><div class="row">${btn('fix','套用修正')+btn('js','JavaScript＋測試')+btn('python','Python＋測試')+aiBtn('除錯')}</div><div id="trace"></div></section>
 <section><h2>自動測試</h2><div id="tests"></div><div id="labHint" class="rule"></div><p>測試是教師準備的教材，學生是否完成須另行觀察。</p>${arrayUnit()?btn('attach','附到 '+person(row())+' 的紀錄並重審',''):'<div class="alert">這是陣列延伸題。切換到陣列課後才能附加。</div>'}<div class="rule">已存快照　${esc(row().tests||'尚未附加')}</div><small>附加時保留舊稿供比對，取消原核准。</small>${link(1,'寫回饋','link')}</section></div>${arrayUnit()?'':'</details>'}`}
let report,snippet,pythonSource
function runLab(){
 let input=val('arr').normalize('NFKC').replaceAll('−','-').replaceAll('、',',').replace(/^\[([^\[\]]*)\]$/,'$1').trim(),a=input?input.split(',').map(x=>x.trim()?Number(x):NaN):[],init=$('init').selectedIndex,gt=!$('op').selectedIndex
 report='';$('labHint').textContent='';$('trace').innerHTML='';$('tests').innerHTML='';$('snippet').textContent=''
 let invalid=a.length>50||a.some(x=>!Number.isSafeInteger(x))||input&&!input.split(',').every(x=>/^[+-]?\d+$/.test(x.trim()));for(let k of ['python','js','attach']){let b=document.querySelector('[data-act="'+k+'"]');if(b)b.disabled=!!invalid}if(invalid){$('trace').textContent='請輸入最多 50 個十進位整數，限安全整數範圍 ±9007199254740991，請檢查逗號。';return}
 let show=x=>val('language')==='Python'?(x===null?'None':x===-Infinity?'-inf':String(x)):String(x);let trace=[],lines=[...cases,a].map((arr,i)=>{
 let m=arr.length?[0,arr[0],-Infinity][init]:null
 arr.forEach((x,j)=>{let old=m;if(gt?x>m:x<m)m=x;if(i===cases.length)trace.push([j,x,show(old),show(m)])})
 let expected=arr.length?Math.max(...arr):null
 return {arr,expected,m,ok:expected===m}})
 snippet=`function maximum(a) {\n  if (!a.length) return null;\n  let best = ${['0','a[0]','-Infinity'][init]};\n  for (const x of a) {\n    if (x ${gt?'>':'<'} best) best = x;\n  }\n  return best;\n}`
 $('snippet').textContent=snippet
 snippet+='\n'+lines.map(x=>`console.assert(maximum(${JSON.stringify(x.arr)}) === ${x.expected}, '${JSON.stringify(x.arr)}');`).join('\n')
 pythonSource=`def maximum(a):\n    if not a:\n        return None\n    best = ${['0','a[0]','float("-inf")'][init]}\n    for x in a:\n        if x ${gt?'>':'<'} best:\n            best = x\n    return best\n\n`+lines.map(x=>`assert maximum(${JSON.stringify(x.arr)}) == ${x.expected??'None'}`).join('\n')
 if(val('language')==='Python')$('snippet').textContent=pythonSource.split('\nassert')[0]
 let fail=lines.filter(x=>!x.ok).sort((a,b)=>a.arr.length-b.arr.length)[0]
 $('labHint').textContent=fail?`先用 [${fail.arr}] 重現錯誤。${!gt?(init===0?'同時檢查比較方向與起點。把條件改為大於後，還要用 [-8] 測試零初始值。':'請比較小於和大於會留下哪一個值。'):'檢查初始值是否來自輸入。'}`:'全部通過。試著新增反例，並口述空串列的處理方式。'
 let distinct=[...new Map(lines.map(x=>[JSON.stringify(x.arr),x])).values()];report=`教師測試：${val('language')} 最大值 ${distinct.filter(x=>x.ok).length}/${distinct.length} 通過。輸入 [${a}] 得 ${show(lines.at(-1).m)}。`+(fail?`反例 [${fail.arr}] 預期 ${show(fail.expected)}，得到 ${show(fail.m)}。`:'')
 report+=' 自訂測試'+(cases.some(x=>JSON.stringify(x)===JSON.stringify(a))?'與內建重複，合計 '+cases.length+' 種不同輸入。':'為新增案例。')
 let labels=['索引','輸入','原值','更新後']
 $('trace').classList.toggle('wide-values',trace.some(a=>a.some(v=>String(v).length>6)))
 $('trace').innerHTML=table(labels,trace)
 $('trace').querySelectorAll('td').forEach(c=>c.dataset.label=labels[c.cellIndex])
 $('tests').innerHTML=`<p class="rule">${esc(report)}</p>`+table(['輸入','預期','實測'],distinct.map(x=>[x.arr.length>5?`<details><summary>${x.arr.length} 項</summary><div class="wrap">[${x.arr}]</div></details>`:'['+x.arr+']',show(x.expected),`<span class="pill ${x.ok?'':'red'}">${show(x.m)}</span>`]))
}
const phases=['暖身','示範','分組實作','互評','出口題'],agents=['教案','審查','統整'],refs=()=>notes.filter(n=>citations().includes(n.id)).map(n=>n.id+' '+n.note).join('\n')
function sign(){return JSON.stringify([unit().map(x=>[x.id,x.student,x.alias,x.day,roundOf(x),source(x),x.done,latest(x)]).sort(),citations()])}
function timing(){return phases.map((x,i)=>phaseName(x)+planM[i]+' 分').join('、')}
function currentPlan(){let p=S.plans[planKey()];return p?.key===sign()?p:null}
function team(){
 let r=row(),draft=temp('plan'),p=draft||S.plans[planKey()],stale=p&&p.key!==sign();if(stale)p={...p,ok:false};planM=p?.times||[10,35,50,15,10]
 return `<section class="stack"><div class="split"><h2>19:00 – 21:00　${esc(r.unit)}</h2>${escGroupNotice()}${stale?'<div class="alert">課堂依據已更新。以下保留原教案供修訂，舊核定已失效。請按「依現況編排」更新分組，舊版會保留供比對。</div>':''}${btn('library','選取講義')}</div><p>${esc(brief())}</p><div class="row">${phases.map((x,i)=>field('min'+i,phaseName(x),planM[i],'number','min="1" max="116" style="width:95px"')).join('')}</div><div id="schedule"></div><div class="wrap">${esc(refs()||'尚未附加講義。可從學生資料庫下方搜尋教師筆記。')}</div><div class="row">${btn('plan','依現況編排','')+(temp('previous')?btn('previousPlan','取回先前教案','ghost','undo-2'):'')+aiBtn('教案')+btn('example','看三次模型交接','link')}</div></section>
 ${scaffold()}<div class="three">${agents.map((t,i)=>`<section class="stack"><h2>0${i+1}　${t}</h2>${area('agent'+i,['設計輸入與預期','找反例與風險','修訂後的驗收題'][i],p?.parts[i]||'',9)}</section>`).join('')}</div>
 <section><div class="split"><div><h2 id="planState">${p?.ok?'教師已核定':'等待教師驗收'}</h2><p>檢查分組、時間、題目與答案。成績或引用改變後須重新共備。</p></div><div class="row">${btn('accept','核定並儲存','')+btn('lesson','匯出教案')+link(4,'設計教材','link')}</div></div></section>`}
function schedule(){
 planM=phases.map((_,i)=>+val('min'+i));let total=planM.reduce((a,b)=>a+b,0),ok=total===120&&planM.every(n=>n>0&&Number.isInteger(n)),t=1140,time=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
 $('schedule').innerHTML=ok?`<div class="rule">${phases.map((x,i)=>time(t)+'–'+time(t+=planM[i])+' '+phaseName(x)).join('　')}</div>`:`<div class="alert">${planM.map((v,i)=>v>0&&Number.isInteger(v)?'':phases[i]+' 應為正整數。').join('')}${total===120?'':'目前 '+total+' 分，請調到 120 分鐘。'}</div>`;return ok}
function planText(){return (!actionable().length?'本回合無待派任務，以下僅供未來備課參考。':actionable().length===1?'僅一位學生待安排，採個別實作與教師核對。':'')+brief()+'\n全程 120 分鐘。零分是有效成績，缺交另列。\n'+timing()+'\n'+unique(unit().filter(x=>lessonLanguage(x)===lessonLanguage()).map(x=>x.tests).filter(Boolean)).join('\n')+(refs()?'\n\n## 引用講義\n'+refs():'')}
async function putPlan(parts,ok=false){if(!ok&&actionable().length<=1)parts=parts.map(s=>s.replaceAll('基礎組','先自行').replaceAll('進階組','完成後再').replaceAll('實作組','個別實作'));if(!schedule())throw Error('請先修正時程');if(ok){validateTimes(parts);if(actionable().length<=1&&/基礎組|進階組|實作組|交換作品|兩人一組|互相評分|同學互評|兩人互評|同桌比對|同儕互評/.test(parts.join('\n')))throw Error('個別教學請改為教師核對或自行檢查。')}if(ok&&/分數\s*>\s*0(?!\d)/.test(parts[2].normalize('NFKC')))throw Error('請檢查統整稿的總時數及零分是否漏算');if(ok&&actionable().length){let exam=parts[2];if(/(?:最大值|最大數|最小值|最小數)(?:為何|是|為|多少|等於|會是|\s|[?？:：])+(?:答案|解答)[為是:\s：]*[+−\-\d]/.test(exam)&&!/(?:\[[^\]]+\]|【.+】|[-−+]?\d+\s*[,，、]\s*[-−+]?\d+|輸入\s*[-−+]?\d+)/.test(exam.split(/出口題|驗收題/).at(-1)))throw Error('請在驗收題列出待比較的數值，讓答案可驗算。');if(!/(?:[?？]|請(?:學生)?(?:解釋|說明|驗證|口述|寫出|計算|設計|列出|預測|演示)|為何|如何|多少|哪一)/.test(exam)||!/(?:答案|解答|理由|依據|參考解|判準|評分標準|給分|參考結果|預期結果|應得到|應輸出|[?？]\s*(?:是|否|會|不會))/.test(exam))throw Error('請在統整稿保留可作答的驗收題，並附上答案或評量依據。')}if(!schedule()||parts.some(x=>!x||x.length<12))throw Error('請完成三階段並核對時數');let prev=(!ok&&temp('plan'))||S.plans[planKey()];if(prev)temp('previous',prev);S.plans[planKey()]={parts,times:planM,ok,key:sign(),snapshot:ok?lessonBody(parts):null,criteria:ok?rubric():null,language:lessonLanguage()};let msg=ok?'已核定共備教案':'已建立教案草稿';await save(msg,false);temp('plan',null);modal.close();render();toast(msg)}
function actionable(){return unit().filter(x=>!x.done&&latest(x))}
function classPractice(){
 let cohort=actionable(),mixed=cohort.some(x=>lessonLanguage(x)!==lessonLanguage())
 let closed=unit().length-cohort.length;return (closed?'已結案或已有重測 '+closed+' 人，只保留歷史評量，不另派任務。\n':'')+['待補交','需補練','進行中','已完成'].map(label=>{
 let members=cohort.filter(x=>statusOf(x)===label)
 if(!members.length)return ''
 return label+'（'+members.length+' 人）：'+unique(members.map(x=>mixed&&lessonLanguage(x)!==lessonLanguage()?lessonLanguage(x)+' 組請依該語言教案另行練習與驗收。':(mixed?lessonLanguage()+' 組 · ':'')+punctuate(assignment(x)))).sort().join(' ')
 }).filter(Boolean).join('\n')
}
function plan(){
 if(!actionable().length)return putPlan(['教師回顧 · '+row().unit+'。'+classPractice(),'核對歷史評量與結案時間，已重測者以最新回合為準。','本回合無待派任務。以下僅作下次備課參考，不要求學生繳交或參與評量。'])
 let cohort=unit().filter(z=>lessonLanguage(z)===lessonLanguage()).sort((a,b)=>a.student.localeCompare(b.student)),x=cohort.find(z=>!z.done&&latest(z))||cohort[0],special=topic(x.unit);if(special)return putPlan([workshop()+special[0]+'\n'+classPractice(),special[1]+(stats(actionable()).miss?' 缺交者先確認先前作品。':''),special[2].replace('基礎組',actionable().every(z=>statusOf(z)==='已完成')?'全員先':'基礎組').replace('進階組',actionable().every(z=>statusOf(z)==='已完成')?'接著全員':'進階組').replace('進階組',actionable().some(z=>statusOf(z)==='已完成')?'進階組':'補完並達標後再')])
 let arr=arrayUnit()
 return putPlan([workshop()+`以「${x.next}」開始。${arr?'輸入 [-7,-3,-10]，預測最大值，再逐步記錄。':'先讓學生示範原作，再換一組輸入重試。'}`,`${stats(actionable()).miss?'待補交 '+stats(actionable()).miss+' 人需先確認原作。':''}${arr?'初始為零會錯過所有負值。用 [-8] 測一次。':actionable().length<=1?'只看成品無法確認理解，請學生向老師逐步演示並解釋。':'只看成品無法確認理解，交換作品並要求說明每一步。'}`,`分層任務\n${classPractice()}\n${actionable().some(z=>statusOf(z)==='已完成')?'進階組自訂反例。':''}${actionable().length>1?(actionable().length%2?'兩人互評，最後三人輪流交換。':'兩人互評。'):'先自評，再由老師追問。'}\n出口題：${arr?'[-7,-3,-10] 最大值？答案 −3，從第一項開始比較。':'針對「'+x.next+'」交付兩份測試紀錄。甲只附成品，乙列輸入、預測、實測和差異。哪一份可以複驗？答案為乙。請在自己的作品更改一個輸入，補上同樣四欄。'}`])}
let task,answer
function archive(t){
 let keys=examples[t]&&!agents.includes(t)?[t]:agents
 pop('OpenAI 實測存檔 · 陣列課',`<p>固定的虛構案例，非本次即時推論。可比較各角色收到的內容與回應。</p>${keys.includes('統整')?'<div class="alert">教師驗算發現兩個錯誤。五段加總是 120 分鐘，模型寫成 110。合法的 0 分也要補練，條件應為 0 ≤ 成績 ＜ 70，缺交另計。請勿直接採用原稿。</div>':''}${keys.map(k=>{let x=examples[k];return `<section><h3>${k} · ${esc(x.model)} · ${x.usage} tokens</h3><details><summary>輸入</summary>${esc(x.source)}</details><p class="wrap">${esc(x.text)}</p></section>`}).join('')}${['家長','學生'].includes(t)?btn('useSample','載入此範例草稿',''):''}`)}
function ask(t){
 task=t;if(!local)return archive(t)
 if(t==='教案'&&!schedule())throw Error('請先核對時數')
 let src={教案:planText,設計:()=>row().unit+' '+row().next,教研:brief,除錯:()=>report+'\n'+snippet}[t]?.()??source(row())
 pop('送出前請去識別化',`<p>${t==='教案'?'三次連續請求，審查與統整會讀取前面產出的內容。':'一次請求。'}使用本機設定的 OpenAI API，會計費。請移除姓名與個資。</p>${area('src','送出的資料',src,8)+btn('send','送至 OpenAI','')}`)}
async function generate(){
 let src=val('src'),out=[],used=0
 for(let t of task==='教案'?agents:[task]){$('hint').textContent=t+' 生成中…';let x=await api('ai',{task:t,source:src+'\n'+out.join('\n')});out.push(x.text);used+=x.usage}
 if(task==='教案')return putPlan(out)
 answer=out[0];pop('OpenAI · '+used+' tokens',`<div class="wrap">${esc(answer)}</div>${['家長','學生'].includes(task)?btn('use','帶入草稿',''):btn('copyAI','複製')}`)
}


let backupReturn=null
function backToPreview(){if(backupReturn){let prior=backupReturn;backupReturn=null;modal.innerHTML=prior;if(!modal.open)modal.showModal()}else modal.close()}
function manage(){pop('資料管理',`<p>${local?'本機 SQLite 保留最近 30 版，請保護電腦帳號與備份。':'此為公開試用，請只使用虛構紀錄。清除瀏覽器資料會移除進度。'}目前 ${S.rows.length} 筆。</p>${local?btn('versions','檢視本機歷史版本','ghost','history'):''}${platformLinks()}<div class="row">${btn('backup','下載備份')+btn('import','匯入 CSV 或備份')+btn('csvAll','匯出全部班級 · '+S.rows.length+' 筆')}</div><div class="row">${btn('cleanup','收班 · 清除本分頁暫稿')+btn('empty','建立空白資料庫')+btn('reset','重設示範資料')}</div>`)}
function clearDraft(r){remember(r,true);change(r);r.draft='';delete r.家長;delete r.學生}
async function action(k,id){
 let r=row(),x=S.rows.find(x=>x.id===id)||r
 switch(k){
 case 'close':if(!guardEdit())modal.close();break
 case 'menu':pop('全部工具',tabs.map((t,i)=>link(i,t)).join(''));break
 case 'manage':manage();break
 case 'track':focusTrack();break
 case 'library':go(3);setTimeout(()=>$('find')?.focus(),120);break
 case 'history':modal.close();role=r.history[+id].to.startsWith('學生')?'學生':'家長';$('role').value=role;setDraft(r.history[+id].text);break
 case 'about':about();break
 case 'allQueue':pop('全班未結 · 各科僅取最新回合',outstanding().sort((x,y)=>x.student.localeCompare(y.student)).map(x=>`<div class="split line"><div>${esc(person(x)+' · '+lessonLanguage(x)+' · '+x.unit+' R'+roundOf(x))} ${pill(x)}<small style="display:block">${esc(assignment(x))}</small></div>${btn('choose:'+x.id,x.approved?'追蹤':x.draft?'審核':'起草')}</div>`).join('')||'全班目前無未結事項');rowLabels();break
 case 'cleanup':pop('清除本分頁的未存內容？','<p>會清除未送審回饋、未存圖卡、教案暫稿與實驗輸入。已儲存的資料庫內容保留，請先存檔。</p>'+btn('clearTab','確認清除暫稿',''));break
 case 'clearTab':clearTemporary();location.reload();break
 case 'backup':backupReturn=modal.querySelector('[data-act=apply]')?modal.innerHTML:null;pop('備份包含課堂資料',`<p>輸出的 JSON 包含學員代碼與評語。請保存在私人磁碟，不要上傳公開平台。</p>${btn('downloadBackup','下載未加密 JSON')+btn('lockfile','密碼保護備份','')}`);break
 case 'downloadBackup':savefile('研習室備份.json',JSON.stringify(S));backToPreview();break
 case 'versions':{let d=await api('revisions');pop('本機版本 · 最近 30 版',d.list.map(([id,time])=>`<div class="split">${esc(new Date(time.replace(' ','T')+'Z').toLocaleString('zh-TW'))}　v${id} ${btn('inspect:'+id,'預覽')}</div>`).join('')||'尚無儲存紀錄');break}
 case 'inspect':staged=(await api('restore',{id:+id})).data;validateBackup(staged);validateAll(staged.rows);staged.rows.forEach(change);pop('還原為新版本',`<p>v${esc(id)} · ${staged.rows.length} 筆，最近操作為 ${esc(staged.log[0]?.action)}。還原後原核准失效。</p>${btn('apply','確認還原','')}`);break
 case 'lockfile':case 'openVault':pop('密碼保護備份',field('pwd','請輸入至少 10 字元的密碼','','password')+(k==='lockfile'?field('again','再輸入一次。密碼遺失無法復原','','password'):'')+btn(k==='lockfile'?'seal':'unseal',k==='lockfile'?'加密下載':'解密預覽',''));break
 case 'seal':case 'unseal':return vault(k==='seal')
 case 'empty':case 'reset':staged=demo();if(k==='empty')staged.rows=[];pop('替換所有資料',`<p>目前資料將被替換為 ${staged.rows.length} 筆，請先備份。</p>${btn('backup','下載備份')+btn('apply','確認替換','')}`);break
 case 'apply':S=staged;await save('資料已套用',false);clearTemporary();pick('S02-2');modal.close();render();toast('資料已套用');break
 case 'import':pop('匯入資料','<p>CSV 請保留識別碼與欄名，日期用 YYYY-MM-DD。JSON 限本人匯出的可信備份。</p><input type="file" id="file" accept=".csv,.json,.studio">');break
 case 'csv':csv(selectedRows());break
 case 'csvAll':pop('確認跨班匯出',`<p>將下載所有班級共 ${S.rows.length} 筆，含分數、代碼與課堂觀察。請妥善保管。</p>${btn('exportAll','確認匯出所有班級','')}`);break
 case 'exportAll':csv(S.rows);modal.close();break
 case 'prev':case 'more':dbPage=Math.max(0,Math.min(Math.ceil(selectedRows().length/pageSize())-1,dbPage+(k==='prev'?-1:1)));filter();$('results').tabIndex=-1;$('results').focus({preventScroll:true});$('results').scrollIntoView({block:'start'});break
 case 'jump':{let section=document.querySelectorAll('#screen section:not(section section)')[+id];if(section?.id==='editor'&&matchMedia('(max-width:700px)').matches)section=$('title').parentElement;if(section){section.tabIndex=-1;section.focus({preventScroll:true});section.scrollIntoView({block:'start'})}break}
 case 'top':window.scrollTo(0,0);break
 case 'retest':case 'edit':case 'new':case 'next':editor(x,k);break
 case 'commit':return commit()
 case 'choose':modal.close();pick(id,true);go(x.draft?5:1);break
 case 'select':cur=id;trial=false;render();focusTrack();break
 case 'moreNotes':hitLimit=notes.length;hits();break
 case 'tag':if(citations().includes(id))citations().splice(citations().indexOf(id),1);else if(citations().length<5)citations().push(id);else throw Error('每份教案最多五則引用');await save('更新引用',false);hits();break
 case 'compare':{let orig=role;let html=['家長','學生'].map(k=>{role=k;return `<section><h3>${k}版</h3><p class="wrap">${esc(workingDraft(r))}</p>${check(workingDraft(r))}</section>`}).join('');role=orig;pop('受眾與依據',`<div class="pair">${html}</div><p>${esc(source(r))}</p>`);break}
 case 'undoDraft':setDraft(sessionStorage.getItem(draftKey(r,role)+'-undo')||feedback(r));break
 case 'template':setDraft(feedback(r));break
 case 'bad':setDraft(val('draft')+' 這次拿到 '+(r.score===90?85:90)+' 分。');break
 case 'copy':return copy(val('draft'))
 case 'prompt':return copy('依以下紀錄，替'+role+'寫120字內課後回饋，保留單元與未完成章節，不編造分數。\n'+source(r))
 case 'draft':if(r.draft&&r.audience===role&&r.draft.trim()===val('draft')){go(5);toast('相同稿件，保留原審核和結案狀態');break}if(!val('draft'))throw Error('請先寫回饋');remember(r);change(r);r.audience=role;r[role]=r.draft=val('draft');await save('已送內部審核');go(5);break
 case 'reject':change(r);return save('已撤回')
 case 'approve':if(unmatched(r,r.draft,r.audience).length){pop('逐句核對新增內容',`<p>下列語句不同於模板，請先核對原始紀錄。</p><p>${esc(source(r))}</p>${unmatched(r,r.draft,r.audience).map(t=>`<label class="row"><input type="checkbox" class="evidence" style="width:auto">${esc(t)}</label>`).join('')}${btn('verified','已核對每句，核准','')}`);break}
 case 'verified':if(unmatched(r,r.draft,r.audience).length&&(!modal.open||modal.querySelectorAll('.evidence:checked').length!==unmatched(r,r.draft,r.audience).length))throw Error('請逐句確認');if(warn(r).length)throw Error(warn(r).join('、'));r.approved=new Date().toISOString();return save('已核准')
 case 'closecase':r.done=!r.done;r.statusChangedAt=new Date().toISOString();return save(r.done?'追蹤結案':'重新開啟')
 case 'oldEvent':savefile('歷次核准_'+id+'.json',JSON.stringify(r.approvalHistory[+id],null,2));break
 case 'event':if(r.approved)savefile('課堂紀錄.json',JSON.stringify(eventRecord(r),null,2));break
 case 'guess':$('why').innerHTML=`<p>${val('guess').replace(/[\[\]\s]/g,'').replaceAll('，',',')==='0,1,2'?'正確':'再看一次內圈的起點'}。Notion AI 回答 [0,1,2]，以 Python 實跑相符。</p>${table(['i','j','i+j'],[[0,0,0],[0,1,1],[1,1,2]])}`;break
 case 'notion':notionExample();break
 case 'evidence':pop('Zapier 草稿 · 實測紀錄',`<p>測試環境為 Zapier 的停用草稿。沒有向家長發送任何訊息。</p><div class="rule">Catch Hook → 限定 lesson.reviewed → 限定 follow_up → 依 EventID 尋找 → 已存在則略過 → 否則寫入 Zapier Tables</div>${table(['輪次','EventID','結果','累計'],[['第一次','DEMO-ARRAY-013','新增待補練',1],['重播','DEMO-ARRAY-013','略過新增',1]])}<p>第一次檢查發現 Lesson 送來數字 13，原流程只收文字。調整型別後，用陣列示範在實表確認去重。這裡可以用同樣的篩選規則離線重播。</p>${btn('simulate','開啟重播','')}`);break
 case 'simulate':pop('離線試跑 · 未外送',dryRun()+table(['學生','單元與回合','上課日','結果'],group().map(x=>[esc(person(x)),esc(lessonLanguage(x)+' · '+x.unit)+' R'+roundOf(x),esc(x.day),!latest(x)?'舊回合':x.done?'已結案':!x.draft?'請先起草':!x.approved?'等待核准':payload(x).route])));break
 case 'hook':pop('傳送至 '+id,`<p>請核對單元不含個資。僅傳以下欄位。</p><pre class="wrap">${esc(JSON.stringify({...payload(r),event:'外送時雜湊',round:undefined,done:undefined,superseded:undefined,statusChangedAt:undefined},null,2))}</pre>${btn('deliver:'+id,'確認傳送','')}`);break
 case 'deliver':case 'retryDelivery':let res;try{res=await api('hook',{target:id,rev,id:r.id,retry:k==='retryDelivery'?val('eventRetry'):null})}catch(e){if(!e.retry)throw e;pop('核對外送狀態',`<p>${esc(e.message)}</p><p>請先到平台確認此事件沒有建立資料。確認後才能手動重試。</p><pre class="wrap">${esc(e.retry)}</pre><input type="hidden" id="eventRetry" value="${esc(e.retry)}">${btn('retryDelivery:'+id,'我已核對未收到，重試同一事件','')}`);break}(r.hook??={})[id]={event:res.event,local:payload(r).event,status:res.status};return save(id+' 已接收 '+res.event.slice(-12))
 case 'office':return officeFile(id)
 case 'zero':trial=!trial;render();break
 case 'math':$('math').innerHTML='<p>65 + 70 + 45 + 55 + 85 ＝ 320。補充總分、要求寫出分母後，Gemini 修正為 320 ÷ 5 ＝ 64，320 ÷ 6 ≈ 53.3。低於 70 分的是 45、55、65，缺交獨立處理。</p>';break
 case 'diagram':diagram();break
 case 'buildSteps':{$('toast').textContent='';let a=[0,1,2].map(i=>val('stage'+i));if(a.some(x=>!x||graphemes(x).length>11))throw Error('每步請填 1 至 11 字');if(!diagramSteps)temp('illustration'+art,artEdit());temp('lastart'+art,artEdit());diagramSteps=a;$('caption').value='步驟圖解';temp('steps'+art,a);modal.close();$('title').value=graphemes(r.unit).slice(0,8).join('')+'三步解題';$('body').value=a[2]==='驗證答案'?'依照三個步驟練習，記下每次觀察。':'先遮住結果，寫下預測再動手驗證。';$('line').value='出口題　解釋每一步';preview();break}
 case 'illustrate':if(diagramSteps){let prev=temp('illustration'+art);temp('lastart'+art,artEdit());temp('steps'+art,diagramSteps);diagramSteps=null;if(val('caption')==='步驟圖解')$('caption').value=prev?.caption||'教學素材';if(val('title')===graphemes(r.unit).slice(0,8).join('')+'三步解題')$('title').value=prev?.title??(graphemes(r.unit).slice(0,8).join('')+'課堂挑戰');if(['依照三個步驟練習，記下每次觀察。','先遮住結果，寫下預測再動手驗證。'].includes(val('body')))$('body').value=prev?.body??'選一個例子，先寫下預測，再動手驗證。';if(val('line')==='出口題　解釋每一步')$('line').value=prev?.line??'出口題　說明預測與結果的差異';preview();toast('已換回插圖，請核對自訂文字是否仍符合畫面。')}break
 case 'art':art=+id;render();$('editor').tabIndex=-1;$('editor').focus({preventScroll:true});$('editor').scrollIntoView();break
 case 'adopt':case 'adoptPlan':let tmpPlan=temp('plan'),refPlan=tmpPlan||currentPlan(),notice=k==='adoptPlan'?'<p class="rule">'+(tmpPlan?'分頁暫存稿 · 尚未核定':refPlan?.ok?'已核定版本':'已儲存草稿 · 尚未核定')+'，帶入後為獨立副本。教案更新後請重新帶入。</p>':'';let t=k==='adopt'?assignment(r):refPlan?.key===sign()?refPlan.parts[2].trim():'';if(!t)throw Error('請先在教案共備建立內容');pendingArt=k;let sentences=t.split(/(?<=[。！？；!?])|\n/).map(x=>x.trim()).flatMap(x=>{if(!x)return [];if(graphemes(x).length<=32)return [x];let reduced=x.replace(/（\d+ 人）/g,'').replace(/展示原作與卡住的位置，再/g,'先展示卡點，再');if(graphemes(reduced).length<=32)return [reduced];let m=reduced.match(/^(待補交|需補練|進行中|已完成)：/),prefix=m?.[0]||'',chars=graphemes(reduced.slice(prefix.length)),result=[];let short=reduced.slice(prefix.length).replace('先拿三個模型的結果來比較誤差並且說明每一種模型的優勢與限制','比較三個模型的誤差與優缺點').replace('最後再用測試資料驗證','另用測試資料驗證');for(let phrase of short.split(/[,，；]|並且|接著|然後/)){if(phrase&&graphemes(prefix+phrase).length<=32)result.push(prefix+punctuate(phrase))}return result.filter(y=>graphemes(y).length<=32)});if(graphemes(t).length>32||k==='adoptPlan'){pop('選一句作為圖卡說明',notice+select('sentence','圖卡短句 · 長句會濃縮或分段，請核對原稿',['本堂挑戰：'+r.unit,...sentences],sentences[0])+'<details><summary>查看原稿</summary><p class="wrap">'+esc(t)+'</p></details>'+area('rewrite','或自行濃縮，限 32 字',sentences[0]||'',3)+btn('sentence','帶入短句','')+btn('rewrite','使用自訂內容'));break}useLine(t);break
 case 'sentence':case 'rewrite':if(!val(k)||graphemes(val(k)).length>32)throw Error('請濃縮到 32 字內');useLine(val(k));modal.close();break
 case 'restoreArt':case 'factoryArt':case 'undoArt':{
 let target=k==='undoArt'?temp('lastart'+art):k==='restoreArt'?artSet()[art]:null
 if(k==='restoreArt'&&!target)throw Error('尚未儲存過設計。若要重置，可按「載入原始版型」。')
 if(k==='undoArt'&&!target)throw Error('本分頁尚無上一版')
 let [,title,body,line,image]=artworkDefaults(art)
 temp('lastart'+art,artEdit());temp('art'+art,target||{title,body,line,image,ratio:1.25});render();$('editor').scrollIntoView();toast('已變更預覽。按儲存才會更新定稿。');break}
 case 'saveart':validateArt();if(artSet()[art])temp('lastart'+art,artSet()[art]);artSet()[art]=artEdit();await save('設計已儲存',false);temp('art'+art,null);render();toast('設計已儲存');break
 case 'png':validateArt();return png()
 case 'studentCase':studentCase();break
 case 'judge':judge();break
 case 'exercise':exercise(id);break
 case 'execute':exerciseExercise();break
 case 'attachExtra':if(!r.unit.includes(problem))throw Error('本堂為 '+r.unit+'，不可將'+problem+'測試附入。請切換目前課堂。');if(!extraResult||extraKey!==JSON.stringify([row().id,problem,val('val'),val('variant')]))throw Error('請依目前輸入重新測試');if(r.tests===extraResult){modal.close();toast('相同測試，保留審核與結案狀態');break}clearDraft(r);r.tests=extraResult;return save('已附教師測試，舊稿可比對')
 case 'zoomArt':pop('原尺寸校對 · 可上下左右捲動','<div style="min-width:0;max-width:100%;overflow:auto;max-height:65vh" tabindex="0"><div style="width:1080px">'+$('preview').innerHTML+'</div></div>');scale();break
 case 'fix':$('init').selectedIndex=1;$('op').selectedIndex=0;cacheLab();runLab();break
 case 'python':case 'js':case 'attach':if(!report)throw Error('請修正輸入');if(k==='js')return savefile('maximum.js',snippet);if(k==='python')return savefile('maximum.py',pythonSource);if(!arrayUnit())throw Error('目前為 '+r.unit+'，請先切換到陣列課或選擇符合單元的實驗。');if(r.tests===report&&r.lab?.init===val('init')&&r.lab?.op===val('op')){toast('相同測試，保留審核與結案狀態');break}clearDraft(r);r.lab={language:val('language'),input:val('arr'),init:val('init'),op:val('op')};r.tests=report;return save('已附教師測試，暫稿可在課後回饋取回')
 case 'plan':if(S.plans[planKey()]||temp('plan')?.parts.some(Boolean))return pop('保留目前教案？',`<p>重新編排會產生新草稿。舊版本可透過「取回先前教案」還原。</p>${btn('replacePlan','保留舊版並重新編排','')}`);return plan()
 case 'replacePlan':return plan()
 case 'previousPlan':{let old=temp('previous');if(!old)throw Error('找不到前一版');if(!old.ok||old.key!==sign()){temp('previous',temp('plan')||S.plans[planKey()]);temp('plan',{...old,ok:false});render();toast('已取回先前草稿，可繼續編輯');break}planM=old.times;old.times.forEach((t,i)=>$('min'+i).value=t);return putPlan(old.parts,old.ok&&old.key===sign())}
 case 'accept':{let fields=agents.map((_,i)=>val('agent'+i)),basis=temp('plan')||S.plans[planKey()];if(basis&&basis.key!==sign()){validateTimes(fields);throw Error('教案與最新課堂資料不符，請按「依現況編排」更新分組。舊版會保留供比對。')}return putPlan(fields,true)}
 case 'lesson':let p=currentPlan();if(p)validateTimes(p.parts);if(!p?.ok||!schedule()||JSON.stringify(p.times)!==JSON.stringify(planM)||p.parts.some((x,i)=>x!==val('agent'+i)))throw Error('請先核定目前教案');savefile(lessonLanguage()+'_'+r.unit+'共備.md',p.snapshot||lessonBody(p.parts));break
 case 'ai':ask(id);break
 case 'example':archive('教案');break
 case 'send':return generate()
 case 'copyAI':return copy(answer)
 case 'use':case 'useSample':modal.close();setDraft(k==='use'?answer:examples[role].text);break
 }
}
document.addEventListener('click',async e=>{
 if(e.target.closest('.skip')){e.preventDefault();$('content').focus();$('content').scrollIntoView();return}let b=e.target.closest('[data-act]');if(!b||busy)return
 busy=true;b.disabled=true
 try{await action(...b.dataset.act.split(':'))}catch(err){toast(err.message)}finally{busy=false;b.disabled=false}
})
document.addEventListener('change',async e=>{
 if(e.target.id==='pickArt'){art=Number(e.target.value);render();$('pickArt').focus({preventScroll:true});return}
 let {id,value,files}=e.target
 if(id==='class'||id==='record'){pick(id==='class'?S.rows.find(x=>x.group===value).id:value,id==='record');render();$(id)?.focus({preventScroll:true})}
 if(id==='role'){role=value;render();$('role').focus({preventScroll:true})}
 if(id==='fil'){dbPage=0;fil=value;filter()}
 if(id==='view'){dbPage=0;mode=value;filter()}
 if(id==='file')try{await importFile(files[0])}catch(err){toast(err.message)}
})
document.addEventListener('input',e=>{
 let {id,value}=e.target
 if(id==='val'||id==='variant'){temp('practice-'+row().id+'-'+problem,{n:val('val'),variant:val('variant')});extraResult='';extraKey='';$('exp').textContent='輸入已變更，請重新執行測試。'}
 if(id==='q'){dbPage=0;query=value;filter()}
 if(id==='find'){hitLimit=6;hits()}
 if(id==='draft'){cacheDraft(value);$('check').innerHTML=check(value)}
 if(['title','body','line','image','size','caption'].includes(id)){preview()}
 if(['arr','init','op','language'].includes(id)){cacheLab();runLab()}
 if(id.startsWith('min'))schedule();if(/^min[0-4]$|^agent[012]$/.test(id)){temp('plan',{times:planM,key:temp('plan')?.key||S.plans[planKey()]?.key||sign(),parts:agents.map((_,i)=>$('agent'+i).value),ok:false});if($('planState'))$('planState').textContent='已暫存，待核定'}
})
window.addEventListener('resize',scale)
matchMedia('(max-width:700px)').addEventListener('change',e=>{if(page===3&&$('results')){let anchor=$('results').querySelector('[data-act^="edit:"]')?.dataset.act;filter();if(anchor){let b=[...$('results').querySelectorAll('[data-act]')].find(x=>x.dataset.act===anchor);if(b&&dbPage){let node=b.closest('tr,.line')||b;node.style.outline='2px solid #19735e';node.style.outlineOffset='-2px';node.scrollIntoView({block:'center'})}}}})
window.addEventListener('hashchange',()=>{if(guardEdit()){history.replaceState(null,'','#'+page);$('proof')?.focus();return}trial=false;modal.close();render();window.scrollTo(0,0)})
async function boot(){
 ;[notes,examples]=await Promise.all(['notes','examples'].map(x=>fetch(x+'.json').then(r=>r.json())))
 if(local){let d=await api('load');rev=d.rev;hooks=d.hooks;platforms=d.links||{};S=d.data||demo()}
 else {publicBase=localStorage.getItem(storeKey);S=JSON.parse(publicBase||'null')||demo()}
 let position=JSON.parse(sessionStorage.getItem('studio-edit-position')||'null')
 if(position&&S.rows.some(x=>x.id===position[0])){window.focusRecord=cur=position[0];role=['學生','家長'].includes(position[1])?position[1]:'家長'}
 checkpoint=JSON.stringify(S);render()
}
boot().catch(e=>$('root').textContent='開啟失敗，請重新整理。'+e.message)



function courseKey(){return JSON.stringify([row().group,row().unit,roundOf(row())])}
function citations(){let store=S.sources??={},legacy=courseKey(),key=legacy+'@'+lessonLanguage();return store[key]??=Array.from(store[legacy]||[])}
function artKey(){return courseKey()+'@'+lessonLanguage()}
function artSet(){return S.arts[artKey()]??=structuredClone(S.arts[courseKey()]||{})}
function remember(r,includeDraft=false){
 if(r)archiveReview(r)
 if(!r)return
 let old=r.history||[]
 for(let k of ['家長','學生'])if(r[k]&&!old.some(x=>x.text===r[k]))old.unshift({to:k,text:r[k],when:new Date().toISOString(),basis:source(r)})
 if(includeDraft)for(let k of ['家長','學生']){
 let key=draftKey(r,k),d=JSON.parse(sessionStorage.getItem(key)||'null')
 for(let text of [sessionStorage.getItem(key+'-undo'),d?.text]){
  if(text&&!old.some(x=>x.text===text))old.unshift({to:k+' · 未送審暫稿',text,basis:d?.key||source(r),when:new Date().toISOString()})
 }
 }
 r.history=old.slice(0,12)
}
function historyBox(r){return !r.history?.length?'':`<details open><summary>比對舊稿 · ${r.history.length} 版</summary>${r.history.map((x,i)=>`<div class="line"><b>${esc(x.to)} · ${fmt(x.when)}</b><p>${esc(x.basis)}</p><div class="wrap">${esc(x.text)}</div>${btn('history:'+i,'帶回編輯，重新核對','compact ghost')}</div>`).join('')}</details>`}


const lessons={
 字典:['建立 scores = {"甲": 80, "乙": 0}，先預測 scores["甲"]，再對照 scores.get("乙")。','不存在的鍵用方括號會引發 KeyError。不可把合法的 0 分當成沒有這個鍵。','基礎組用 scores["甲"] 取得 80，進階組用 get 處理缺漏。出口題：scores.get("丙", -1) 與 scores.get("乙", -1) 各是多少？答案依序為 −1、0。'],
 變數:['依序執行 x=3、y=x、x=8，畫出每次指定後的變數表。','把指定當成永遠相等會誤判 y 也變成 8。請印出 y。','基礎組追蹤 x 與 y，進階組改用串列比較。出口題：x=3，y=x，x=8 後 y 為何？答案為 3。'],
 條件:['設計成績判斷，70 分起達標，None 是缺交。','若只測大於 70，剛好 70 的人會被誤判。先判斷 None，才能比較分數。','基礎組測 69 和 71，進階組加入 0 與 None。出口題：70、None 依序應輸出什麼？答案是達標、缺交。'],
 排序:['輸入 [3,1,3,2]，先用紙卡從小到大排列，再以 sorted 驗證。','用集合會丟失重複的 3；檢查輸入和輸出的長度。','基礎組對照排序前後，進階組改降冪。出口題：[3,1,3,2] 升冪結果？答案 [1,2,3,3]，兩個 3 都須保留。'],
 字串:['用 s="Python" 試 s[0]、s[-1]，先畫出字元與索引。','空字串無法直接讀第一項。先確認長度足夠。','基礎組取首尾兩字，進階組改變切片範圍。出口題："Python"[1:4] 結果？答案為 yth，終點 4 不包含在內。'],
 集合:['用 set([1,1,2,3]) 去重，與 {2,3,4} 找交集。','不要依賴集合的列印順序，檢查元素是否一致。','基礎組核對去重後長度，進階組比較聯集。出口題：兩組交集是什麼？答案 {2,3}。'],
 遞迴:['以階乘追蹤 f(3)，逐層寫出呼叫與回傳值。','漏寫基底會無限往下呼叫，先測 0。','基礎組寫 f(0)=1，進階組拒絕負數。出口題：f(3) 與 f(0) 為何？答案 6 與 1。'],
 網頁:['用 HTML 寫標題和一個連到 #demo 的連結，目標區塊使用 id="demo"。','連結若只有文字而未指定 href，鍵盤無法按 Enter 跳轉。','基礎組檢查鍵盤焦點，進階組加入多段導覽。出口題：目標 id 為 demo 時頁內連結的 href 為何？答案 #demo。'],
 字串反轉:['輸入 Python 字串「aba」與「abc」，先預測 s[::-1] 的結果，再執行。','只測一個回文容易漏掉永遠回傳 True 的錯誤。請加上「ab」與空字串。','基礎組用 s == s[::-1] 驗證「aba」，進階組先統一大小寫。出口題：「AbA」區分大小寫時是回文嗎？是，反轉後仍是「AbA」。'],
迴圈:['在紙上先寫出 range(1,4) 每一輪的 i 和累積值，接著用程式相加。','錯把終點也算進去會得到 10。用 range(1,1) 測試，應執行零次。','基礎組核對 1+2+3=6，進階組試負步長。出口題 range(4,1,-1) 的總和？答案 4+3+2=9。'],
函式:['把 double(4) 的結果交給下一行加 1，分別試 print 與 return。','只印出 8 並未把數字交回呼叫者。Python 回傳 None 後再加 1 會產生 TypeError。','基礎組改成 return x*2，進階組巢狀呼叫。出口題 double(double(3))+1 的結果？答案 13。']}
let extraResult='',problem,extraKey=''
function scratch(r=row()){return /Scratch/i.test(mapped(r)+' '+r.unit)}
function lessonLanguage(r=row()){
 if(scratch(r))return 'Scratch'
 if(jsClass(r))return 'JavaScript'
 let text=r.unit+' '+mapped(r)
 if(/HTML|CSS|網頁|表單/i.test(text))return 'HTML5'
 if(/資料庫|SQL|網路與資料庫/i.test(text))return '資料庫'
 if(/演算法研究/.test(text))return '演算法'
 if(/Python/i.test(text+' '+r.group))return 'Python'
 return r.mode==='實體'?'實體課':'程式設計'
}
function jsClass(r=row()){return /javascript|\bjs\b/i.test(r.unit+' '+mapped(r))}
function planKey(){let legacy=courseKey(),lang=lessonLanguage(),key=legacy+'@'+lang;return !S.plans[key]&&S.plans[legacy]?.language===lang?legacy:key}
function exercise(id){problem=id;
 if(id==='字典'){extraResult=extraKey='';let prev=temp('practice-'+row().id+'-'+id);pop(lessonLanguage()+' · 字典查詢','<p>甲對應 80、乙對應 0。請預測查詢丙和乙的結果，觀察零值與缺鍵的差異。</p>'+select('val','查詢鍵',['甲','乙','丙'],prev?.n||'丙')+select('variant','取值方式',['保留零值，缺鍵用 −1','把零也當缺值'],prev?.variant)+btn('execute','執行測試','')+'<div id="exp"></div>'+btn('attachExtra','附到紀錄並重新審核'));return}
 if(scratch()&&id==='迴圈')return blockExercise();extraResult='';extraKey='';let prev=temp('practice-'+row().id+'-'+problem);pop((jsClass()?'JavaScript':'Python')+' · '+id+' · 單步追蹤',`<p class="rule">依課堂開啟，獨立於最大值實驗的語言選項。</p><p>${id==='迴圈'?jsClass()?'規格排除終點。包含終點版用 i &lt;= n，排除終點版用 i &lt; n，兩者都從 1 開始，每輪加 1。請預測所選版本的累積值。':'規格排除終點。包含終點版用 range(1,n+1)，排除終點版用 range(1,n)。請預測所選版本每輪的 i 和累積值。':jsClass()?'比較 console.log 與 return，結果加 1 會得到什麼？':'比較 double(n) 的 print 與 return，下一行加 1 會得到什麼？'}</p>${field('val','輸入整數 1–20',prev?.n??4,'number')+select('variant','版本',id==='迴圈'?['包含終點','排除終點']:[jsClass()?'console.log':'print','return'],prev?.variant)+btn('execute','執行測試','')}<div id="exp"></div>${!scratch()&&row().unit.includes(problem)?btn('attachExtra','附到紀錄並重新審核'):'<p class="rule">這是跨單元練習，切換到對應的課堂才能附入。</p>'}`)}
function blockExercise(){
 extraResult='';extraKey=''
 pop('Scratch · 迴圈積木',`<p>將角色的 x 設為 0。重複指定次數，每次把 x 改變 10。先預測角色的最後位置。</p>${field('val','重複次數 1–20',4,'number')+select('variant','移動方向',['向右 10','向左 10'],'向右 10')+btn('execute','執行測試','')}<div id="exp"></div>${row().unit.includes('迴圈')?btn('attachExtra','附到紀錄並重新審核'):''}`)
}
function exerciseExercise(){
 extraResult=''
 if(problem==='字典'){
 let entries=new Map([['甲',80],['乙',0]]),key=val('val'),bad=$('variant').selectedIndex,lookup=k=>bad?(entries.get(k)||-1):(entries.get(k)??-1)
 extraKey=JSON.stringify([row().id,problem,key,val('variant')])
 extraResult=`教師測試：${lessonLanguage()} 字典，查詢${key}得到 ${lookup(key)}。乙的值是 0，丙缺鍵才用 −1。${bad?'錯誤示範把乙的零值當成缺值。':'保留零值，三例均符合預期。'}`
 $('exp').innerHTML=table(['鍵','存在','實際','預期'],['甲','乙','丙'].map(k=>[k,entries.has(k)?'是':'否',lookup(k),entries.get(k)??-1]))+'<p>'+esc(extraResult)+'</p>';return}
 let n=+val('val'),fix=$('variant').selectedIndex,loop=problem==='迴圈'
 if(!Number.isInteger(n)||n<1||n>20)throw Error('請輸入 1 至 20')
 if(loop&&scratch()){
 let step=fix?-10:10
 extraKey=JSON.stringify([row().id,problem,val('val'),val('variant')])
 extraResult=`教師測試：Scratch 迴圈，從 x = 0 開始，重複 ${n} 次，每次改變 ${step}，最後 x = ${n*step}。`
 $('exp').innerHTML=table(['重複次數','原位置','新位置'],Array.from({length:n},(_,i)=>[i+1,i*step,(i+1)*step]))+'<p>'+esc(extraResult)+'</p>';return}
 let steps=[],sum=0;if(loop){for(let i=1;i<=n-fix;i++){sum+=i;steps.push([i,sum])}}else steps=[['double('+n+')',fix?n*2:'印出 '+n*2+(jsClass()?'，回傳 undefined':'，回傳 None')],['結果 + 1',fix?n*2+1:jsClass()?'NaN':'TypeError']]
 extraKey=JSON.stringify([row().id,problem,val('val'),val('variant')]);extraResult=`教師測試：${jsClass()?'JavaScript':'Python'} ${problem}（${val('variant')}）輸入 ${n}，預期 ${loop?(n-1)*n/2:2*n+1}，得到 ${loop?sum:steps[1][1]}。`
 $('exp').innerHTML=table(['步驟','結果'],steps)+'<p>'+esc(extraResult)+'</p>'+esc(loop?`${jsClass()?'i < '+n:'range(1,'+n+')'} 不含終點，應為 ${(n-1)*n/2}。${fix?'這次正確排除了終點。':'這次把終點 '+n+' 也加進去，因此得到 '+sum+'。'}`:fix?`return 傳回 ${2*n}，下一行加 1 得 ${2*n+1}。`:jsClass()?`console.log 印出 ${2*n}，未指定 return 的函式回傳 undefined，加 1 得 NaN。`:`print 印出 ${2*n}，函式只回傳 None，不能直接加 1。`)
}
function dryRun(){
 let seen=new Set(),x=row().approved?auditEvent(row()):{event:'demo-1',type:'lesson.reviewed',unit:'陣列',lesson:13,completed:false,route:'follow_up'}
 let log=[x,x,{...x,event:'archive-1',route:'archive'},{...x,type:'lesson.draft'}].map(e=>{let result=e.type!=='lesson.reviewed'||e.route!=='follow_up'?'已過濾':seen.has(e.event)?'重複略過':'建立待補練';if(result==='建立待補練')seen.add(e.event);return [esc(e.event),esc(e.type),esc(e.route),result]})
 return '<h3>事件重播 · '+(row().approved?'目前核准版本':'虛構測試資料')+'</h3>'+table(['事件碼','事件','路由','處理'],log)+'<p>共建立 '+seen.size+' 件。以下為實際班級狀態。</p>'
}


function validateBackup(s){
 function bad(){throw Error('備份結構或欄位不符，未套用。')}
 if(!s||!Array.isArray(s.rows)||!Array.isArray(s.log)||!s.plans||!s.arts||!Array.isArray(s.picks)||s.limit!==70)bad()
 for(let r of s.rows){
  if(!r||r.approvalHistory&&(!Array.isArray(r.approvalHistory)||r.approvalHistory.some(x=>typeof x?.event!=='string'))||!['家長','學生','audience'].every(k=>r[k]===undefined||typeof r[k]==='string')||r.history&&(!Array.isArray(r.history)||r.history.some(x=>!x||typeof x.text!=='string')))bad()
 }
 for(let [k,v] of Object.entries(s.arts)){
  if(!k.startsWith('[')||!v)bad()
  for(let [i,x] of Object.entries(v))if(!/^[0-5]$/.test(i)||![0,1,2].includes(x?.image)||![1,1.25,.5625].includes(x.ratio)||x.steps&&(!Array.isArray(x.steps)||x.steps.length!==3||!x.steps.every(t=>typeof t==='string'&&graphemes(t).length<=11))||!['title','line','body'].every(f=>typeof x[f]==='string'))bad()
 }
 for(let p of Object.values(s.plans))if(!Array.isArray(p?.parts)||p.parts.length!==3||!p.parts.every(x=>typeof x==='string')||!Array.isArray(p.times)||p.times.length!==5||!p.times.every(Number.isInteger))bad()
 for(let a of Object.values(s.sources||{}))if(!Array.isArray(a)||!a.every(x=>typeof x==='string'))bad()
 if(s.log.some(x=>!x||typeof x.action!=='string'))bad()
}


function platformLinks(i=0){
 let a=Object.entries(platforms).filter(([k],j)=>!i||[3,3,3,4,2,5,5][j]===i)
 return a.length?`<section><h2>私人工作檔</h2><p>使用已登入的帳號開啟。外部平台與這裡分開儲存。</p><div class="row">${a.map(([k,u])=>`<a class="btn ghost" href="${esc(u)}" rel="noopener noreferrer" target="_blank">${esc(k)} ↗</a>`).join('')}</div></section>`:''
}


function roundOf(x){return x.round??1}
function draftKey(x,k){return 'studio-edit-'+x.id+'-'+k}
function cacheDraft(t){sessionStorage.setItem(draftKey(row(),role),JSON.stringify({key:draftBasis(row()),text:t}))}
function draftBasis(r){return [r.alias,r.student,r.group,r.day,roundOf(r),source(r)].join(' · ')}
function workingDraft(r){let d=JSON.parse(sessionStorage.getItem(draftKey(r,role))||'null');return d?.key===draftBasis(r)?d.text:r[role]||feedback(r)}
function forgetDraft(x){sessionStorage.removeItem('studio-edit-lab'+x.id);for(let k of ['家長','學生']){sessionStorage.removeItem(draftKey(x,k));sessionStorage.removeItem(draftKey(x,k)+'-undo')}}
function clearTemporary(){Object.keys(sessionStorage).filter(k=>k.startsWith('studio-edit-')).forEach(k=>sessionStorage.removeItem(k))}


function artCount(){
 let invalidBreaks=val('body').split('\n').length>3
 let a=[['主標','title',12],['說明','body',32],['行動文字','line',19]],bad=invalidBreaks||a.some(([,k,n])=>!val(k)||graphemes(val(k)).length>n)
 $('artCount').className=bad?'alert':'muted'
 $('artCount').textContent=a.map(([t,k,n])=>t+' '+graphemes(val(k)).length+'/'+n).join('　')+(invalidBreaks?'　說明最多三行。':bad?'　僅預覽可容納的字數。請填滿三欄並刪減超出文字再輸出。':'')
 return !bad
}
function validateArt(){if(!artCount())throw Error(val('body').split('\n').length>3?'說明最多三行，請刪除多餘換行。':'請先修正字數')}

function retestSummary(){
 let r=row(),n=roundOf(r)
 if(n===1)return ''
 let changes=unit().map(x=>{let prev=group().filter(y=>x.unit===y.unit&&y.student===x.student&&roundOf(y)===n-1),old=prev.find(y=>lessonLanguage(y)===lessonLanguage(x))||prev[0]
 return [esc(person(x)),old?old.score??'缺交':'無紀錄',x.score??'缺交',old&&(lessonLanguage(old)!==lessonLanguage(x)||old.level!==x.level||old.mode!==x.mode)?'跨教材 · 不比較':old?.score==null||x.score==null?'無法比較':(x.score>old.score?'+':'')+Number((x.score-old.score).toFixed(1))]})
 return '<h3>重測比較 · 僅比較同一位學生</h3>'+table(['暱稱','前回合','本回合','變化'],changes)
}


function outstanding(){return group().filter(x=>!x.done&&statusOf(x)!=='已完成'&&latest(x))}
function unmatched(r,d,who=role){
 if(!d)return []
 let orig=role;role=who;let refs=feedback(r);role=orig
 return d.split(/[。！\n]+/).map(x=>x.trim()).filter(x=>x&&!refs.includes(x)&&!source(r).includes(x))
}
function notionExample(){pop('Notion AI · 單列出題',`<p>虛構紀錄「松果 · 迴圈」已能拆解內外層工作，下一步是測試終點。使用基本模型，只取目前列。建立和更新時都不自動執行。</p><div class="alert">初稿要求巢狀迴圈，答案卻只用一個 for 加字串乘法。</div><div class="rule">改寫提示，要求兩個 for 的串列生成式和實際輸出。</div><pre class="code">[i+j for i in range(2)\n     for j in range(i,2)]</pre>${field('guess','預測結果 · 以逗號區隔')+btn('guess','驗證答案','')}<div id="why"></div>`)}
let vaultFile
async function vault(seal){
 let pwd=val('pwd'),enc=new TextEncoder(),sub=crypto.subtle
 if(pwd.length<10||seal&&pwd!==val('again'))throw Error('請確認密碼長度與兩次輸入')
 if(!seal&&vaultFile.size>3990000)throw Error('備份太大')
 let raw=seal?null:new Uint8Array(await vaultFile.arrayBuffer()),salt=seal?crypto.getRandomValues(new Uint8Array(16)):raw.slice(0,16),iv=seal?crypto.getRandomValues(new Uint8Array(12)):raw.slice(16,28)
 let key=await sub.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},await sub.importKey('raw',enc.encode(pwd),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 if(seal){let encrypted=await sub.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(S)));savefile('研習室備份.studio',new Blob([salt,iv,encrypted]));backToPreview();toast('已加密下載')}
 else{let bytes;try{bytes=await sub.decrypt({name:'AES-GCM',iv},key,raw.slice(28))}catch{throw Error('密碼錯誤或檔案損毀，未匯入')}return importFile(new File([bytes],'backup.json'))}
}


function lessonBody(parts){return lessonLanguage()+' 教案 · '+row().group+' · '+row().unit+' R'+roundOf(row())+' · '+dateSpan()+'\n'+planText()+'\n'+rubric().map(x=>x.join('　')).join('\n')+'\n'+parts.map((x,i)=>'## '+agents[i]+'\n'+x).join('\n')}
function rubric(){
 if(!actionable().length)return [['回顧','全部結案或已有重測','保留評量紀錄，不另派任務']]
 let x=row(),q={
 '迴圈':['range(1,4) 每次的 i 是什麼？','畫三格追蹤表，依次填 1、3、6','把終點改為 1，能說明總和為 0','如果先檢查停止條件，最後一輪還會跑嗎？'],
 '陣列':['全負數的最大值可能是零嗎？','追蹤 −7、−3、−10，依次記錄 −7、−3、−3','用 [−8] 與空串列驗證，分別回傳 −8 與 '+(jsClass()?'null':'None'),'初始值有出現在輸入裡嗎？'],
 '函式':['印出 8 和傳回 8 有什麼差別？','寫 double(4)+1，回傳 9，用 assert 驗證','巢狀呼叫 double(double(3)) 得 12','把輸出接到下一行時，變數實際存了什麼？']
 }[scratch()?'Scratch':jsClass()&&/函式|迴圈/.test(x.unit)?'JS':x.unit]||[unique(unit().map(z=>z.next)).sort().join('、'),'照原作重做，說明輸入、處理與輸出','換一組邊界值，先預測再驗證','第幾步開始和預測不一樣？']
 let a=stats(actionable()),ready=actionable().filter(z=>statusOf(z)==='已完成').length,pending=actionable().filter(z=>statusOf(z)==='進行中').length,single=actionable().length<=1
 return [['暖身',single?'個別作答，再向老師口述':'先個別作答，再同桌比對',q[0]],...(a.miss?[['待補交 '+a.miss+' 人','先確認是否已上傳原作，再核對進度','完成補交或約定下次驗收']]:[]),...(a.low?[['補練 '+a.low+' 人',q[1],'逐步口述並獨立重跑，兩次一致']]:[]),...(pending?[['成績達標但未完成 '+pending+' 人','先依停留章節補完，再做進階任務','重現原題並展示完整可執行作品']]:[]),...(ready?[['完成且達標 '+ready+' 人',q[2],single?'自己重跑並向老師解釋兩組輸入的差異':'交換作品，解釋兩組輸入的差異']]:[]),['卡關追問',q[3],'只給提示，保留一次自行修正機會'],['出口評量','預測、追蹤、解釋各 1 分','完成作品且達 2 分才進階，其餘下堂以反例重測']]
}
function scaffold(){let plan=temp('plan')||currentPlan(),criteria=plan?.criteria||rubric();return `<section><h2>分組教學與驗收依據</h2>${plan?.language?'<small>教案語言 · '+esc(plan.language)+'</small>':''}<p>${actionable().length<=1?'個別指導 · 教師代替同儕提問':'分組練習'}　｜　${!actionable().length?'均已結案或重測，以下為歷史參考。':actionable().some(z=>!z.complete)?actionable().filter(z=>!z.complete).length+' 份作品尚未完成，優先補完。':stats(actionable()).low||stats(actionable()).miss?'作品已完成，請依成績和繳交狀態追蹤。':'全員完成且達標，可進入延伸挑戰。'}</p><div class="pair">${criteria.map(([label,t,c])=>`<div class="line"><span class="pill">${esc(label)}</span><p>${esc(t)}</p><small>${esc(c)}</small></div>`).join('')}</div></section>`}


function phaseName(x){return actionable().length<=1?({'分組實作':'獨立實作','互評':'師生核對'}[x]||x):x}
function latest(r){return !S.rows.some(x=>x.group===r.group&&x.student===r.student&&x.unit===r.unit&&lessonLanguage(x)===lessonLanguage(r)&&roundOf(x)>roundOf(r))}
function assignment(r){
 if(!r)return ''
 let s=/^(?:找不到|不存在|無法|未能|沒有|遇到|輸入為|空陣列)/.test(r.next)?'測試「'+r.next+'」的情境並說明結果':r.next
 if(r.score===null)return (r.complete?'請上傳已完成的作品，再':'展示原作與卡住的位置，再')+s.replace(/^先/,'')
 if(arrayUnit(r)&&s==='用全負數陣列測試初始值'){
  if(r.score>=S.limit&&!/未|無法|沒有|不會|錯|失敗|仍需|尚需|不能/.test(r.proof)&&r.proof.includes('驗證最大值'))return '加入空串列，說明為什麼不能直接讀第一項'
  if(r.complete&&r.score>=S.limit)return '比較全負數與含零的兩組串列，記錄最大值'
  if(r.score<50)return '從單一負數開始，圈出錯誤的零初始值'
  if(r.score<60)return '用兩個負數畫出比較前後的變數表'
 }
 return s
}
function selfCheck(r){if(scratch(r)&&r.unit.includes('迴圈'))return '我能預測重複次數和每步位移如何影響最後的位置嗎？';return ({陣列:'我能解釋為什麼初始值不能一律是零嗎？',迴圈:'我能預測終點不包含在範圍內時會重複幾次嗎？',函式:'我能用下一行運算證明函式真的有回傳嗎？'})[r.unit]||'我能用另一組輸入獨立驗證嗎？'}


let pendingArt,diagramSteps
function diagram(){
 let a=diagramSteps||temp('steps'+art)||(scratch()&&row().unit.includes('迴圈')?['起點 x = 0','重複 4 次各加 10','最後 x = 40']:null)||(/字典|映射|dict/i.test(row().unit)?['甲 80、乙 0','查乙，缺鍵用 −1','乙存在，得到 0']:null)||({最小值:['輸入 7、3、10','遇較小值更新','最小值是 3'],加總:['輸入 7、3、10','逐項累加','總和是 20'],平均:['輸入 0、3、9','總和除以 3','平均是 4'],迴圈:['範圍 1 到 4','累計 1、3、6','終點不含 4'],函式:['輸入 4','回傳 4 × 2','結果加 1 得 9'],陣列:['輸入 −7、−3','起點設為 −7','最大值為 −3']})[aggregateKind(row().unit)||row().unit]||['寫下預測','追蹤變數','驗證答案']
 pop('三步圖解 · 每步 11 字內',a.map((x,i)=>field('stage'+i,['輸入','操作','結果'][i],x)).join('')+btn('buildSteps','套用圖解',''))
}
function studentCase(){const js=val('language')==='JavaScript';pop(val('language')+' · 虛構學生作品 · 請你當評審',`<p>要求最大值能處理全負數。學生先預測單筆 −8 會得到 −8，第一次執行得到 0。以下為兩次作答。</p><div class="pair"><div>第一次<pre class="code">${js?'let best = 0;\nfor (const x of a) best = Math.max(x,best);':'best = 0\nfor x in a:\n  best = max(x,best)'}</pre></div><div>第二次<pre class="code">${js?'let best = a[0];\nfor (const x of a) best = Math.max(x,best);':'best = a[0]\nfor x in a:\n  best = max(x,best)'}</pre></div></div><p>學生能重現 [−8] 與 [−3,−9] 的結果，理由只說「照老師改」。每項 1 分。預測項看執行前是否寫出規格要求的正確結果，無須猜中錯誤程式的輸出。追蹤項須重現兩組輸入，解釋項須說明原因。</p>${['預測輸出','追蹤兩組輸入','獨立解釋原理'].map((t,i)=>select('rate'+i,t,['尚未判定','得 1 分','得 0 分'])).join('')}${btn('judge','比對判分依據','')}<div id="decision" aria-live="polite"></div>`);for(let i=0;i<3;i++)$('rate'+i).onchange=()=>{if($('decision').textContent){if(!$('rate'+i).selectedIndex)$('decision').textContent='請完成判分後重新比對';else if([0,1,2].every(n=>$('rate'+n).selectedIndex))judge()}}}
function focusTrack(){let t=document.querySelector('#screen .pair');if(t){t.tabIndex=-1;t.style.scrollMarginTop='92px';t.focus({preventScroll:true});t.scrollIntoView()}}
function judge(){let a=[0,1,2].map(i=>$('rate'+i).selectedIndex);if(a.includes(0))throw Error('請先逐項判斷')
 $('decision').innerHTML=`<div class="rule">你的判分 ${a.filter(x=>x===1).length}/3　·　教師參考 2/3</div>${table(['評量項目','你的給分','參考','比對'],['預測輸出','追蹤兩組輸入','獨立解釋原理'].map((x,i)=>[x,2-a[i],+(i<2),2-a[i]===+(i<2)?'一致':'請複核']))}<p>${[a[0]===2?'預測項應給分，學生在執行前就寫出 −8。':'',a[1]===2?'追蹤項應給分，已能重現兩組輸入。':'',a[2]===1?'解釋項應扣分，「照老師改」沒有交代理由。':''].join('')||'三項均與參考一致。'}可核對預測與執行，但沒有解釋負數為何都比零小。${val('language')==='JavaScript'?'空陣列的 a[0] 是 undefined，未符合規格。請學生在函式開頭加 if (!a.length) return null;':'程式仍會在空串列讀取 a[0] 時失敗。請學生先加 if not a: return None'}，再口述一個新反例。</p>`}
function shortcuts(){if(page===6&&!arrayUnit())return;
 let sections=Array.from(document.querySelectorAll('#screen section:not(section section)'))
 if(sections.length<2)return
 let labels={1:['寫回饋','核對原文','找錯'],2:['週報','分組','趨勢','驗算'],3:['名冊','個人軌跡','本堂','知識庫'],4:['版型','編輯器'],5:['核對','核准','分流','回饋','待追蹤','重播'],6:['實驗','測試'],7:['時程','分組','教案','審查','統整','核定']}[page]
 $('screen').insertAdjacentHTML('afterbegin',`<div class="jumpbar" aria-label="頁內捷徑">${sections.map((x,i)=>btn('jump:'+i,labels[i]||'私人檔案','link')).join('')}</div>`)
}


function temp(key,data){
 let id='studio-edit-'+key+(['plan','previous'].includes(key)?planKey():artKey())
 if(data===null)sessionStorage.removeItem(id)
 else if(data!==undefined)sessionStorage.setItem(id,JSON.stringify(data))
 else return JSON.parse(sessionStorage.getItem(id)||'null')
}
async function publicSave(){
 let write=()=>{
  if(localStorage.getItem(storeKey)!==publicBase)throw Error('另一分頁已更新，未覆寫。請重新整理，暫稿保留在此分頁。')
  let next=JSON.stringify(S);localStorage.setItem(storeKey,next);publicBase=next
 }
 if(navigator.locks)await navigator.locks.request(storeKey,write);else write()
}
window.addEventListener('storage',e=>{if(!local&&e.key===storeKey)toast('其他分頁已更新。請重新整理以取得新資料。')})


function normalizeAnswerNumbers(text){
 return text.normalize('NFKC').replaceAll('−','-').replaceAll('一定','必定').replaceAll('一律','皆').replace(/((?:答案|解答|結果|最大值|最小值|最大數|最小數|應為|應是|最大|最小|平均(?:成績|分數|分)?|均分|最高分|最低分|中位數|中位值|全距|極差|總分|總人數|達標者|未達標者|缺交者|已繳者|實繳者|缺交率|繳交率|實繳率|達標率|及格率|未達標率|全班|全組|班級|本班|班上|缺交|實繳|待補交|需補練|人數|分數總和|成績總和)[為是應該:約共計合有高達低至多僅剩只人數\s]*)(負|-)?([零〇一二三四五六七八九十百千萬兩]+(?:點[零〇一二三四五六七八九]+)?|\d+(?:\.\d+)?)/g,(_,prefix,sign,raw)=>{
  if(/^\d/.test(raw))return prefix+(sign?'-':'')+raw
  let [integer,decimal]=raw.replaceAll('兩','二').replaceAll('〇','零').split('點'),n=0,v=0,d='零一二三四五六七八九'
  for(let c of integer){let u={十:10,百:100,千:1000,萬:10000}[c];if(u===10000){n=(n+v||1)*u;v=0}else if(u){n+=(v||1)*u;v=0}else v=v*10+d.indexOf(c)}
  return prefix+(sign?'-':'')+(n+v)+(decimal?'.'+[...decimal].map(x=>d.indexOf(x)).join(''):'')
 })
}
function validateTimes(parts){
 // Remove local point values without suppressing duration or class-count checks.
 parts=parts.map(t=>t.normalize('NFKC').replace(/((?:出口題|本題|此題|小考|配分|評分規準|評分標準|計分方式|評分規則|各題|每題|每項|每小題|作業滿分)[^。；，,！？\n]{0,12}?)(?:總分|滿分|配分|共計|合計|分值|各為|共|占|佔|給|得|為|計|各)?[是為共計:\s]*\d+(?:\.\d+)?\s*分(?!成|為|作|鐘|內|後|前|半|組)/g,'$1（題目配點）'))
 const totals=stats(unit()),expected={已完成:actionable().filter(x=>statusOf(x)==='已完成').length,進行中:actionable().filter(x=>statusOf(x)==='進行中').length,缺交:totals.miss,待補交:stats(actionable()).miss,需補練:stats(actionable()).low,實繳:totals.n,成績達標但未完成:unit().filter(x=>statusOf(x)==='進行中').length,完成且達標:unit().filter(x=>statusOf(x)==='已完成').length}
 for(let text of parts){
  text=normalizeAnswerNumbers(text.replace(/缺交計[零0]/g,'缺交採計零')).replace(/(平均(?:成績|分數|分)?|均分|最高分|最低分|中位數|中位值|全距|極差|成績總和|總分|總人數|全班|全組|班級|班上|本班|缺交|實繳|人數)(?:高達|達到|低至|多達|只有|僅有|僅剩|僅為|共有|一共|合計|總計|共計|就是|等於|為了|為|大約|約有|達|有|是|計|共|約|:|\s)+(?=\d)/g,'$1為')
  if(arrayUnit())for(let m of text.matchAll(/(?:空陣列|空串列|空列表|\[\s*\])[^。！？\n]{0,14}?(?:回傳|傳回|返回|得到|輸出|最大值為|結果為|最大值是)[為是:\s]*(None|null|undefined|NaN|[−+-]?\d+|零)(?![\w])/gi)){
    let target=jsClass()?'null':'None'
    if(m[1]!==target&&!/不應|不可|不能|不會|不是|錯誤|誤以為|避免/.test(m[0])&&!/^\s*(嗎|呢|[?？])/.test(text.slice(m.index+m[0].length)))throw Error('依本堂規格，空陣列應回傳 '+target+'。')
  }
  if(scratch())for(let [,x,n,step,v] of text.replaceAll('−','-').matchAll(/x\s*(?:為|=|是)\s*(-?\d+)\s*開始[，,]\s*重複\s*(\d+)\s*次[，,]\s*每次改變\s*(-?\d+)[^。]{0,32}答案[為是:\s]*(-?\d+)/g))if(+x+n*step!==+v)throw Error('請重新計算 Scratch 的最後位置，應為 '+(+x+n*step)+'。')
  if(arrayUnit()&&/(?:初始值|起始值|最大值初值|起點)(?:為|必須為|設為|應該用|必須用|只能用|一定要用|就用|一律設為|用|是|應為|\s)*[0零](?:才正確|才對|一定正確|就對|最安全|即可|就好)/.test(text))throw Error('全負數陣列不能一律從零開始，請先用第一項初始化。')
  if(arrayUnit())for(let phrase of text.split(/[。！？\n；]/)){
   if(!/(?:不能|錯誤|不應|不宜|不要|不可|錯在|切勿|會錯|誤用|反例|為什麼|為何|錯過|漏掉|失敗|錯解|避免|假如|如果|若|不適合|有問題|誤判|錯把|陷阱|不對|不可以|不正確|示範錯|無法|不該|不可靠|有風險|並非|而非)/.test(phrase)&&/(?:初始值|最大值初值|起始值|初值|初始最大值|初始的最大值|起點|初始化)(?:為|設置|設定|設|先|是|用|成|以|作為|等於|=|選擇|選|取|應|:\s*|\s)*[零0](?!\d)|從[零0]開始(?:比|找|取)|(?:用|把|將|以)[零0](?:作為|當作|做為|當成)(?:最大值的?)?(?:初始值|起始值|初值)/.test(phrase))throw Error('請檢查最大值初始值，從零取大無法得到全負數的最大值。')
  }
  for(let [,label] of text.matchAll(/(?:沒有人|無人|沒有任何人|無任何人|沒人|沒有同學|沒有學生|不需任何人|無須|全班都不|大家都不|全員不|全班不)(?:需要|需|要|再|得|須|進行|安排|做|進入|接受|參加|被|另外|\s)*(補練|補救|重做|補交|缺交|未交|未達標|不及格|低於門檻)/g)){
   let count=/補交|缺交|未交/.test(label)?expected.待補交:expected.需補練
   if(count)throw Error('仍有 '+count+' 人'+label+'相關待辦，請核對分組。')
  }
  for(let [,label,value] of text.matchAll(/(待補交|缺交|需補練|實繳|進行中|已完成|完成且達標)(?:的)?(?:人數|筆數|數量)[共有計合為是:約\s]*(\d+)/g))if(+value!==expected[label])throw Error(label+'人數應為 '+expected[label]+'，請重新核對。')
  if(arrayUnit()&&/(?:全負數|全部為負|全為負|都是負數)[^。！？\n]{0,12}最大值\s*(?:一定|必定|必然|總|永遠|肯定|都|只會|依然|仍|也|應該|必須|絕對|一律|將|應|會|必)*(?:為|是|等於|就是|=)\s*(?:零|0)(?![嗎呢?？])/.test(text))throw Error('全負數的最大值必須小於零。')
  for(let [,values,v] of normalizeAnswerNumbers(text).matchAll(/\[([\d.,\s+-]+)\][^\n]{0,120}?(?:本題|此題|該題|這一題|更正|答案|正解|訂正|正確答案|因此|所以)(?:為|應為|是|的|[:，,\s]){0,5}最大值[應為是等於:\s]+(-?\d+(?:\.\d+)?)(?![\d.嗎呢?？])/g))if(Math.max(...values.split(',').map(Number))!==+v)throw Error('本題最大值與輸入不符，請重新驗算。')
  const marks=unit().filter(r=>r.score!==null).map(r=>r.score)
  for(let q of text.split(/[。；！？\n;]/)){
   if(!/(?:全班|全體|全員|全數|全部|所有|每位|每個|每人|每一|大家|無人|人人|均已|都已|皆已|通通)/.test(q)||/(?:若|假設|如果|假如|希望|目標|期望|力求|預期|下次|尚未全部|並非|不是所有|並未全部|並非全|是否|未必)/.test(q))continue
   if(/(?:全班|全體|所有|全員|每位|每個|每一位|每人|大家|全部|人人|孩子|學生|同學|分數|成績|學員)(?:的|學生|同學|學員|孩子|作品|人|成績|分數|皆|均|都|全|全部|全數|已經|已|順利|通通|也)*(?:達標|及格|通過考核|通過評量|達到標準)/.test(q)&&(totals.low||totals.miss))throw Error('仍有未達標或缺交紀錄，請核對全員達標敘述。')
   let bound=q.match(/(?:全數|全部|均|皆|都|全員|全班|每人|所有學生)(?:已經|已|學生|同學|成績|分數|皆|均|都|的|學員|達到門檻|\s)*(超過|高於|大於|低於|小於|至少|不低於|不超過|不到|達到)\s*(\d+(?:\.\d+)?)\s*分/)
   if(bound){let [,op,v]=bound;if(marks.some(x=>/超過|高於|大於/.test(op)&&op!=='不超過'?x<=+v:/^低於|小於|不到/.test(op)?x>=+v:op==='不超過'?x>+v:x<+v)||totals.miss&&!/實繳|已繳/.test(q))throw Error('全班分數範圍與成績不符，請核對最低分與最高分。')}
  }
  for(let m of text.matchAll(/(中位數|中位值|全距|極差)(?:為|是|:|\s)*(\d+(?:\.\d+)?)/g)){
   let counted=/(?:計零|計0|含缺交|缺交視為零)/.test(text.slice(0,m.index).split(/[。！？\n]/).at(-1)),sorted=(counted?unit().map(x=>x.score??0):[...marks]).sort((a,b)=>a-b),n=sorted.length
   let expected=/中位/.test(m[1])?(sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2:sorted.at(-1)-sorted[0]
   if(!n||+m[2]!==expected)throw Error('請核對'+m[1]+'，'+(n?'應為 '+expected:'目前無成績'))
  }
  if(totals.miss&&/(?:全班|全體|全員|全部|所有|每位|每個|大家|每一位|每個人)(?:學生|同學|學員|孩子|作業|人|作品|都|均|皆|全數|全部|已經|已|有|如期|準時|按時)*(?:繳交|繳齊|提交|交齊|交了|上傳|交作業|完成繳交)|(?:無人|沒有任何人|無|零人|沒有人|沒人|沒有)(?:缺交|欠交|未交)/.test(text))throw Error('仍有 '+totals.miss+' 人缺交，請核對全班繳交狀態。')
  for(let [,kind,num] of text.matchAll(/(最高|最低)(?:分數|分|成績)(?:為|是|達到|達|有|:|\s)*(\d+(?:\.\d+)?)/g)){
   let value=kind==='最高'?Math.max(...marks):Math.min(...marks)
   if(!marks.length||value!==Number(num))throw Error('請核對實繳'+kind+'分，'+(marks.length?'本組為 '+value+' 分。':'目前無成績。'))
  }
  for(let [,what,num] of text.matchAll(/(未達標|不及格|達標|及格|缺交|實繳|已繳|繳交|待補交)(?:者|的學生|學生|人數|同學|學員)(?:共|計|為|是|有|合計|達|僅|:|\s)*(\d+)\s*(?:人|名|位|筆)/g)){
   let value=/未達標|不及格/.test(what)?totals.low:/達標|及格/.test(what)?totals.n-totals.low:/缺交|待補交/.test(what)?totals.miss:totals.n
   if(+num!==value)throw Error('請核對'+what+'人數，應為 '+value+' 人。')
  }
  for(let m of text.matchAll(/(未達標|不及格|達標|及格|缺交|實繳|已繳|繳交)率[約為是高達低至有僅共計:\s]*(\d+(?:\.\d+)?)\s*%/g)){
   let what=m[1],graded=/達標|及格/.test(what),den=graded&&/實繳|已繳/.test(text.slice(0,m.index).split(/[。！？\n]/).at(-1))?totals.n:unit().length
   let count=graded?(/未達標|不及格/.test(what)?totals.low:totals.n-totals.low):what==='缺交'?totals.miss:totals.n
   if(!den||Number((100*count/den).toFixed(m[2].split('.')[1]?.length||0))!==+m[2])throw Error('請核對'+what+'率，'+(den?count+' / '+den+' 約 '+(100*count/den).toFixed(1)+'%。':'無法計算。'))
  }
  if((jsClass()||lessonLanguage()==='HTML5')&&/字典|dict|映射/i.test(row().unit)&&text.split(/[。！？\n]/).some(q=>/(?:[Mm]ap\.get|scores\.get|缺少鍵|缺鍵|不存在的鍵|找不到鍵)/.test(q)&&!/(?:不會|不會是|並非|不是|不會丟出|誤以為|錯誤示範|Python|不能|不應)/.test(q)&&/(?:KeyError|TypeError|丟出例外|拋出錯誤|回傳\s*(?:null|None))/.test(q)))throw Error('JavaScript Map.get 在鍵不存在時回傳 undefined，請核對示範與答案。')
  if(/字典|映射|dict/i.test(row().unit)&&/scores\.get/.test(text)){
   const dict=new Map([['甲',80],['乙',0]])
   for(let [,key,score] of parts[0].matchAll(/["'「]([^"'」\n]{1,30})["'」]\s*[:,，：]\s*([−-]?\d+)/g))dict.set(key,+score.replace('−','-'))
   const normalized=text.replaceAll('−','-')
   for(let [,key,value] of normalized.matchAll(/scores(?:\.get\(\s*|\[\s*)["'「]([^"'」\n]{1,30})["'」]\s*[\])]\s*(?:能|可以|會|將|就|的|值|可|應|取得|得到|取出|讀到|查到|獲得|傳回|回傳|輸出|結果|為|是|等於|[=:]|\s)+\s*(-?\d+(?:\.\d+)?)/g)){
    if(!dict.has(key)||dict.get(key)!==Number(value))throw Error('請核對字典範例，'+key+(dict.has(key)?' 的值是 '+dict.get(key):' 未定義')+'。')
   }
   for(let q of normalized.split(/[。\n]/)){
    const tests=Array.from(q.matchAll(/scores\.get\(\s*["'「]([^"'」\n]{1,30})["'」]\s*(?:,\s*(-?\d+)\s*\)|\)\s*(\?\?|\|\|)\s*(-?\d+))/g)),ans=q.match(/答案[依序分別為是:\s]*(-?\d+)\s*(?:、|,|和|與|及)\s*(-?\d+)/)
    if(tests.length===2&&ans)tests.forEach(([,key,py,op,js],i)=>{let v=dict.get(key),fallback=Number(py??js),result=op==='||'?(v||fallback):(v??fallback);if(result!==Number(ans[i+1]))throw Error('請重新驗算字典查詢，鍵「'+key+'」應得到 '+result+'。')})
   }
  }
  for(let [,expr,answer] of text.replaceAll('−','-').matchAll(/(?<![\d.*/])(-?\d+(?:\s*[+-]\s*\d+)+)\s*=(?!=)\s*(-?\d+)(?![\d.])/g)){
   const operands=expr.replace(/\s/g,'').match(/[+-]?\d+/g).map(Number)
   if(operands.every(Number.isSafeInteger)&&operands.reduce((a,b)=>a+b,0)!==Number(answer))throw Error('加減算式有誤，請核對 '+expr+'。')
  }
  for(let match of normalizeAnswerNumbers(text).matchAll(/\[([+\-\d.,\s]+)\][^。！\n\[\]\d]{0,24}?(?:最大值|最大數|最高值|最大的數|最小值|最小數|最低值|最小的數|總和|加總|平均值?|maximum|max|minimum|min|sum|mean|average)[^。！\n\[\]\d+\-]{0,36}([+-]?\d+(?:\.\d+)?)/g)){
   let [phrase,items,answer]=match
   if(/(?:不是|不為|不等於|並非|不會是)\s*$/.test(phrase.slice(0,-answer.length))||/^\s*(?:嗎|呢|對嗎|是否正確|[?？])/.test(match.input.slice(match.index+phrase.length)))continue
   let a=items.split(',').map(Number)
   let kind=/最小|最低|minimum|min/i.test(phrase)?'最小值':/總和|加總|平均|sum|mean|average/i.test(phrase)?(/平均|mean|average/i.test(phrase)?'平均':'總和'):'最大值'
   let expected=kind==='最大值'?Math.max(...a):kind==='最小值'?Math.min(...a):a.reduce((s,n)=>s+n,0)/(kind==='平均'?a.length:1)
   if(a.every(Number.isFinite)&&Math.abs(Number(answer)-expected)>1e-9)throw Error('請重新驗算'+kind+'，這組輸入應得到 '+expected+'。')
  }
  for(let [,n] of text.normalize('NFKC').matchAll(/(?:總分|分數總和|成績總和|得分合計|成績加總|分數加總)[共為是有計:約\s]*(\d+(?:\.\d+)?)/g))if(+n!==totals.sum)throw Error('總分與實繳統計不符，請核對 '+totals.sum+'。')
  for(let m of text.matchAll(/(?:全班|全組|班級|本班|本單元|總人數|本次|本堂課|本堂|本課|這次|課堂|班上)[一共有計合為是:約\s]*(\d+)\s*(?:人|位|名)/g)){
    let tail=text.slice(m.index+m[0].length).replace(/^(?:學生|同學|孩子|學員|的成績|成績|作業|仍|目前|都|已經|已|\s)*/,'')
    let cut=tail.match(/^(低於|未滿|小於|高於|超過|大於|不低於|達到|至少|未達|不足|等於|不超過)\s*(\d+(?:\.\d+)?)/),count=unit().length
    if(cut){let [,op,b]=cut;count=marks.filter(x=>/^(未滿|低於|小於|未達|不足)$/.test(op)?x<+b:/^(高於|超過|大於)$/.test(op)?x>+b:op==='等於'?x===+b:op==='不超過'?x<=+b:x>=+b).length}
    else if(/^(缺交|未交|未繳|尚未繳|待補交|沒交)/.test(tail))count=totals.miss
    else if(/^(實繳|繳交|交了|提交|有交|完成繳交)/.test(tail))count=totals.n
    else if(/^(需補練|待補練)/.test(tail))count=expected.需補練
    else if(/^(未達標|不及格)/.test(tail))count=totals.low
    else if(/^達標/.test(tail))count=marks.filter(x=>x>=S.limit).length
    else if(/^完成/.test(tail))count=unit().filter(x=>x.complete).length
    if(+m[1]!==count)throw Error('人數與本回合不符，該範圍共 '+count+' 人。')
   }
  for(let m of text.normalize('NFKC').matchAll(/(?:平均(?:成績|分數|分)?|均分)[為是有:約\s]*(\d+(?:\.\d+)?)(?![\d.]|\s*(?:分鐘|秒|題|次|人|名|位|組|個))/g)){
   let before=m.input.slice(0,m.index).split(/[。！？!?\n;；]/).at(-1).slice(-25),zero=/(?:計[零0]|缺交(?:者)?(?:視為|當作|當成|算作|記為|算|以|列為)\s*[零0]|含缺交)(?!.*實繳)/.test(before),target=zero?totals.all:totals.avg
   if(!zero&&!totals.n||+m[1]!==Number(target))throw Error('平均與'+(zero?'計零':'實繳')+'統計不符，請核對 '+target+'。')
  }
  for(let [,label,n] of text.normalize('NFKC').matchAll(/(待補交|缺交|需補練|實繳|成績達標但未完成|完成且達標|已完成|進行中)(?:的)?(?:人數|筆數|學生|學員|作業)?[（(：:共計為是有約\s]*(\d+)\s*(?:人|位|筆)/g)){
   if(+n!==expected[label])throw Error(label+'數量與最新統計不符，應為 '+expected[label]+'。請修改或依現況重新編排。')
  }
 }

 let rule=parts[2].normalize('NFKC').replace(/\s/g,'')
 if(/(?:^|[^\d.])0(?:\.0+)?(?:<|小於)(?:成績|分數|得分|score|x)|(?:分數|成績|得分|score|x)(?:>|大於)0(?:\.0+)?(?![\d.])|(?:零|0)分(?:的)?(?:同學|學生|者|學員)?(?:不需要?|不必|不用|免|無須|無需)(?:安排)?補練/i.test(rule))throw Error('補練應包含零分，請檢查統整稿的成績區間。')
 const total=/(?:總(?:教學|課程|上課)?(?:時數|時長|時間|長度|計|共|共計)|合(?:計|共)|加總|全(?:程|課|堂)|共計?|課程(?:長度|時數|時間)|教學時數|時長|時數|整堂課|預計用時|預計耗時|總長|共需|共用|總計需時|一共|總和|本節課|本堂課|課長|耗時|總課時)[約為是需共計:\s]*(\d+(?:\.\d+)?)\s*(小時|分鐘|分(?!數|組|別|配|析)|minutes?|mins?|hours?|hrs?)/gi
 for(let part of parts){
 let normalized=timeText(part)
 for(let [,amount,u] of normalized.matchAll(total))if(Number(amount)*(/^(?:小時|h)/i.test(u)?60:1)!==120)throw Error('文稿中的總時數與課表不符，請刪除重複的時數或改成 120 分鐘。')
 }
 let re=/(暖身|示範|實作|互評|師生核對|出口題)(?:(?!先花|請先|其中|子活動|先用|暖身|示範|實作|互評|師生核對|出口題)[^\d。！？\n]){0,24}([0-9]+(?:\.\d+)?)\s*(?:分鐘|分(?!組|別|數|配|析|鐘)|min)/gi
 for(let part of parts)for(let [,name,n] of timeText(part).matchAll(re)){
  let i=['暖身','示範','實作','互評','出口題'].indexOf(name==='師生核對'?'互評':name)
  if(Number(n)!==planM[i])throw Error(name+'的文字與時程不符，請改成 '+planM[i]+' 分或刪除重複時數。')
 }
}


function arrayUnit(r=row()){if(scratch(r)||aggregateKind(r.unit))return false;if(/排序|搜尋|搜索|sort|search|迴圈|函式|字典|集合|遞迴/i.test(r.unit)&&!/最大值|maximum/i.test(r.unit))return false;return /最大值|找最大|最大數|maximum|\bmax\b/i.test(r.unit)||/^(?:Python|JavaScript|JS)?\s*(?:陣列|串列|列表|array|list)(?:入門|基礎|練習)?$/i.test(r.unit.trim())}
function otherLab(){
 if(row().unit.includes('字典'))return '<div class="board"><h2>字典實驗 · 零值和缺鍵</h2><p>比較不同取值方式，測試存在、零值與不存在三種情形。</p>'+btn('exercise:字典','開始本堂實驗','','play')+'</div>'
 if(scratch()&&!row().unit.includes('迴圈'))return '<p class="rule">Scratch 課程。以下程式碼為跨語言延伸教材，不附入本課。</p>'
 if(arrayUnit())return ''
 let t=['迴圈','函式'].find(x=>row().unit.includes(x))
 if(!t)return '<div class="alert">本堂沒有對應實驗。可以自由試題，無法附加到此課。</div>'
 return `<div class="board"><h2>${t==='迴圈'?(scratch()?'本堂實驗 · 重複移動後的位置？':'本堂實驗 · 終點要算進去嗎？'):'本堂實驗 · 印出和回傳有何不同？'}</h2><p>${esc(topic(t)[0])}</p>${btn('exercise:'+t,'開始本堂實驗','','play')}</div>`
}


function useLine(t){temp('lastart'+art,artEdit());$('sourceNote').innerHTML=artNotice({origin:artOrigin(pendingArt)});
 $('title').value=graphemes(row().unit).length<=10?row().unit+'挑戰':graphemes(row().unit).length<=12?row().unit:graphemes(row().unit.replace(/JavaScript/ig,'JS').replaceAll(' ','')).slice(0,12).join('');$('line').value=pendingArt==='adopt'?'下次上課　帶來測試結果':'課堂任務　預測後再驗證'
 diagramSteps=null;$('caption').value=pendingArt==='adopt'?'課後練習':'課堂任務';$('image').selectedIndex=row().unit.includes('迴圈')?2:arrayUnit()?1:0
 $('body').value=t;preview()
}


function labBasis(){return JSON.stringify([row().unit,row().lesson,roundOf(row()),row().mode,row().level])}
function labState(){let t=JSON.parse(sessionStorage.getItem('studio-edit-lab'+row().id)||'null');return t?.basis===labBasis()?t:row().lab}
function cacheLab(){sessionStorage.setItem('studio-edit-lab'+row().id,JSON.stringify({basis:labBasis(),input:$('arr').value,init:val('init'),op:val('op'),language:val('language')}))}


function person(x){return x.alias+' · '+x.student}
function graphemes(t){return typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('zh-TW',{granularity:'grapheme'}).segment(t),x=>x.segment):Array.from(t)}
function workshop(){
 let cited=notes.filter(n=>citations().includes(n.id))
 return cited.map((n,i)=>{
 let hook=n.note.split(/[。！？]/).find(x=>x.trim())||n.deck
 return `${i?'延伸':'暖身'}轉用《${n.deck}》${n.id} 的方法「${hook}」。請用一頁呈現${row().unit}的輸入與結果，遮住標題後讓${actionable().length<=1?'老師':'同伴'}用一句話說出重點，再依回述修正。`
 }).join('\n')+(cited.length?'\n':'')
}


function timeText(text){
 return text.normalize('NFKC').replace(/[*_]/g,'').replace(/[二三]分(?:搜|查|法|樹|圖|之一)/g,'演算法').replace(/[零〇一二兩三四五六七八九十百]+(?=\s*(?:分|小時))/g,s=>{
 let n=0,v=0,d='零一二三四五六七八九'
 for(let c of s.replaceAll('兩','二').replaceAll('〇','零')){
  if(c==='百'||c==='十'){n+=(v||1)*(c==='百'?100:10);v=0}else v=v*10+d.indexOf(c)
 }
 return String(n+v)
 })
}


function punctuate(s){return /[。！？?!；.]$/.test(s)?s:s+'。'}


function currentClaims(s){return s.normalize('NFKC').replace(/(?:下次|下一次|下回|下堂|下週|下個月|未來|希望|期盼|期待|爭取|挑戰|期許|目標)(?:(?!已經|已拿|這次|本次|今天|這回|目前)[^。！？,;，；\n]){0,18}?(?:滿分|一百分|100\s*分|拿到[ABC][+-]?|考到[ABC][+-]?)/g,'未來目標').replace(/(?:下次|下回|下一次|未來|日後)?(?:若是|若|如果|假如|倘若)(?:仍|還|成績|作業|測驗|練習|學生)*(?:未達標|未及格|不及格|未通過|未繳交|尚未繳交|未交|缺交|達標|及格)/g,'條件').replace(/(?:下次|下一次|下回|下堂|未來|下週)(?:的|請|再|一起|孩子|要|可以|試著|努力|來|繼續|請你|同學|\s)*(?:目標|希望|力拚|挑戰|爭取|期望)[為是達到提高至能拿考取請試著看努力嘗試達成把目標設定期望下次再你孩子獲得:\s]*\d+(?:\.\d+)?\s*分/g,'目標').replace(/(?:若是|如果|假如|倘若|如|若|是否|有沒有|是不是|能否確認)(?:已經?)?(?:繳交|提交|補交|上傳|交齊|交作業|交了)|(?:已經?)?(?:繳交|提交|補交|上傳|交齊|交作業|交|繳|交出|繳完|做完)了?(?:嗎|沒|嗎呢)/g,'').replace(/(?:第一次練習|初次練習|首測時|初測時|上次|上回|上週|上一堂|前次|前一堂|先前|之前|過去|昨日|昨天)(?:(?!訂正後|重測後|今天|本次|這次|本堂|目前|這回)[^。！？,;，；\n])*/g,'')}
function aggregateKind(s){
 if(/最小值|最小數|找最小|minimum|\bmin\b/i.test(s))return '最小值'
 if(/陣列|串列|列表|array|list/i.test(s))return /平均|mean|average/i.test(s)?'平均':/總和|加總|求和|總計|sum/i.test(s)?'加總':''
 return ''
}
function topic(s){
 if(lessonLanguage()==='HTML5'&&/字典|映射|dict|函式|迴圈|字串|集合|排序|條件|判斷|分支|變數|遞迴/i.test(s)){let p=subjectLesson(s,true);if(p)return ['HTML5 網頁實作 · 在瀏覽器開發者工具主控台使用 JavaScript。'+p[0],p[1],p[2]]}
 return subjectLesson(s,jsClass())
}
function subjectLesson(s,js){
 if(/費氏|費波那契|斐波那契|費布那契|fibonacci/i.test(s)||/遞迴|遞歸/.test(s)&&actionable().some(z=>/費氏|費波那契|斐波那契|費布那契|fibonacci/i.test(z.next+' '+z.proof)))return ['費氏數列從第 1 項 F(1)=1、第 2 項 F(2)=1 開始。從第 3 項起，F(n)=F(n−1)+F(n−2)。畫出 F(4) 的遞迴呼叫樹。','先檢查正整數輸入和兩個終止條件，避免把索引 0 當第 1 項。重複呼叫可用記憶化避免。','基礎組列前六項，進階組比較遞迴和迴圈。出口題：依本課序號，費氏數列第六項是多少？答案是 8，依序為 1、1、2、3、5、8。']
 if(!scratch()&&arrayUnit()&&s===row().unit)return null
 if(!scratch()&&/二維陣列|二維串列|二維列表|2d array|矩陣索引/i.test(s))return ['以 grid = [[2,4,6],[1,3,5]] 畫出兩列三欄，從零開始編號。先取 grid[1]，再取該列第 3 個元素。','先列後欄，不能把索引直接當成數量。最後一列的索引是 1，最後一欄是 2。','基礎組標上行列索引，進階組找出越界位置。出口題：以上二維陣列的 grid[1][2] 是多少？答案是 5，取第二列第三個值。']
 if(!scratch()&&/中位數|中位值|median/i.test(s))return ['把 [9,1,5,3] 排成 [1,3,5,9]。偶數筆取中間兩項的平均，奇數筆取正中央。','取原陣列中間值之前一定要排序，空資料則先回報沒有中位數。','基礎組標出排序後的中間位置，進階組加入極端值再比較。出口題：陣列 [9,1,5,3] 的中位數為何？答案為 4，由 3 和 5 相加後除以 2。']
 let op=aggregateKind(s)
 if(op==='最小值')return ['輸入 [7,3,10]，先確認非空，再把最小值設為第一項，遇到較小的數才更新。','把初始值設為零，面對全正數會錯誤保留零。空陣列須先另行處理。','基礎組記錄 7、3、3，進階組加入重複值。出口題：[-7,-3,-10] 的最小值為何？答案是 −10，第一次更新發生在最後一項。']
 if(op==='加總')return ['輸入 [7,3,10]，總和從零開始，每讀一項就加上該值。','若用第一項初始化又從頭開始加，第一項會重複。空陣列的和為零。','基礎組追蹤 7、10、20，進階組測空陣列。出口題：[-7,-3,-10] 的總和是多少？答案是 −20。']
 if(op==='平均')return ['輸入 [0,3,9]，總和除以項目數。','零也要納入分母，空陣列不可除以零。','基礎組追蹤總和，進階組討論空陣列。出口題：[0,3,9] 的平均是多少？答案是 4，總和 12 除以 3。']
 if(/河內塔|漢諾塔|hanoi/i.test(s))return ['三根柱 A、B、C，從 A 移到 C。一次只移頂端一片，大盤不可壓小盤。先畫兩片的移動順序：A 到 B、A 到 C、B 到 C。','把上方 n−1 片借 C 移到 B，再把最大盤從 A 移到 C，最後借 A 把 B 上的 n−1 片移到 C。零片時直接返回。','基礎組用紙片驗證兩片需 3 步，進階組畫出三片的呼叫樹。出口題：三片最少要幾步？答案是 7 步，上層先移 3 步，最大盤移 1 步，上層再移 3 步。']
 if(/交叉驗證|機器學習|cross.validation/i.test(s))return ['先保留獨立測試集。其餘資料以相同的五折切分比較候選模型，每折只用訓練部分擬合前處理。','調參時查看測試誤差會造成資料洩漏。以各折驗證誤差的平均與波動比較模型，選定後再用測試集評估。','基礎組畫出訓練與驗證索引，進階組比較模型穩定性。出口題：100 筆訓練資料做五折交叉驗證，一折各用多少？答案是訓練 80 筆、驗證 20 筆，獨立測試集不參與選模。']
 if(/影像|像素|圖片處理|圖像處理|image processing/i.test(s))return ['用 2 × 2 灰階影像示範像素位置，先標出每一列。','上下翻轉改變列序，不改變同列的左右順序。可用四個不同亮度檢查。','基礎組畫出翻轉結果，進階組檢查翻轉兩次是否還原。出口題：[[10,20],[30,40]] 上下翻轉後像素如何排列？答案是 [[30,40],[10,20]]。']
 if(/flex|網頁排版|置中|彈性盒|彈性容器/i.test(s)&&!/grid|格線/i.test(s))return ['給容器設定 display: flex、height: 240px，保留預設水平主軸，放入一個 60px 高的按鈕。先試 justify-content: center，再加 align-items: center。','主軸與交叉軸由 flex-direction 決定。容器若和按鈕等高，就看不出垂直置中。先用邊框標記可用空間。','基礎組試水平及垂直置中，進階組改成 column。出口題：水平書寫、flex-direction: row，按鈕靠上但已水平置中，還缺什麼？答案是容器設定 align-items: center，並保留足夠高度。']
 if(/grid|格線/i.test(s))return ['容器使用 display: grid 與 grid-template-columns: 1fr 1fr，放入三張卡片。','只設欄寬而沒有啟用 grid 不會排成兩欄。留意長文字的最小寬度。','基礎組畫出三張卡的位置，進階組測不同視窗。出口題：按預設順序自動排列，第三張在哪裡？答案第二列第一欄。']
 if(lessonLanguage()==='HTML5'&&/表單|form/i.test(s))return ['建立含 label 與 input 的表單，讓標籤的 for 對應輸入欄的 id。','只有 id 而沒有 name 的輸入欄不會出現在一般表單提交資料中。','基礎組核對標籤，進階組檢查 required。出口題：輸入欄有 id 卻沒有 name，送出時會包含該值嗎？答案是不會，需設定 name。']
 if(lessonLanguage()==='資料庫')return ['準備 scores 資料表，欄位為學生代碼與分數。','NULL 是缺值，不能將缺值和 0 混在一起。','基礎組使用 WHERE score IS NULL，進階組驗證 COUNT(score)。出口題：0、NULL、80 的 COUNT(score) 為何？答案 2，會略過 NULL。']
 if(scratch()){
 if(/清單|串列|列表|陣列|list/i.test(s))return ['在 Scratch 建立清單「水果」，先刪除全部項目，再依序加入蘋果、香蕉、梨。用刪除第 2 項積木移除香蕉。','清單從第 1 項開始。刪除後後面的項目會向前補位，不能沿用原索引。','基礎組核對長度，進階組連續移除。出口題：蘋果、香蕉、梨的清單刪除第 2 項後，第 2 項是什麼？答案是梨，清單長度變為 2。']
 if(/字典|映射|dict/i.test(s))return ['Scratch 沒有原生字典積木。建立姓名與分數兩張清單，依序放入甲、乙與 80、0，查找姓名位置後讀取相同位置的分數。','找不到姓名時位置回傳 0，不可用它讀取第 0 項。刪除姓名時分數清單也要刪除相同位置。','基礎組查詢乙，進階組查詢丙。出口題：乙和丙的結果有何不同？答案是乙在第 2 項，分數是 0，丙的位置為 0，代表沒有這個鍵。']
 if(/廣播|訊息|broadcast/i.test(s))return ['讓角色甲廣播「開始」後說「完成」。角色乙收到訊息，等待兩秒再說「收到」。第二次改用「廣播並等待」，比較兩句出現的先後。','一般廣播後甲可繼續執行，並等待版本須等所有接收腳本結束。若接收端有無限迴圈，發送端會一直等。','基礎組畫出訊息的先後順序，進階組加入另一個等五秒的接收角色。出口題：乙等待兩秒、丙等待五秒，兩者同時啟動且之後立刻結束，廣播並等待後甲約多久才能繼續？答案約五秒，取決於最後結束的接收腳本。']
 if(s.includes('迴圈'))return ['在 Scratch 將 x 設為 0，重複 4 次，每次把 x 改變 10。','把移動積木誤放在重複積木外，只會移動一次。比較最後位置 10 與 40。','基礎組逐次記錄 x，進階組改成向左。出口題：從 x 為 0 開始，重複 3 次，每次改變 −10，最後在哪裡？答案是 −30。']
 if(!/綠旗|定位|起點|角色位置|初始化|座標/.test(s))return ['在 Scratch 示範「'+s+'」，以「'+row().next+'」為目標，先保留原作，再拆開檢查相關積木。','只看最後畫面無法確定觸發順序。記下起始條件、執行的積木與結果，再改動一項條件重跑。','基礎組重現「'+s+'」，進階組改變一個條件。出口題：要驗證「'+row().next+'」，只有完成畫面是否足夠？答案是不足，須交代積木順序、操作前後的狀態與重跑結果。']
 return ['用 Scratch 綠旗事件啟動，先設定角色的起始位置再執行作品。','若少了初始設定，第二次啟動可能會沿用上次的位置。','先記錄兩次按綠旗的結果。出口題：如何讓每次起點相同？答案是綠旗下方先放定位積木，再接後續動作。']
 }
 if(/二分搜|二元搜|binary search/i.test(s))return ['用已排序的 [2,4,7,9,12] 搜尋 9，畫出左右指標與中點。','若只令左界等於中點，剩兩個元素時區間可能不縮小。每次排除已檢查的中點。','基礎組使用閉區間逐步記錄邊界，進階組測空陣列與不存在的值。出口題：用索引 0 至 4 搜尋 8，中點值 7 後如何更新？答案是左界設為 3，再遇 9 時右界設為 2，左界大於右界即停止，找不到 8。']
 if(/深度優先|深度搜尋|深度搜索|DFS|depth.first/i.test(s))return ['畫有向圖 A 指向 B 和 C，B 指向 D，D 指回 A。深度優先搜尋從 A 開始，依字母順序遞迴走訪相鄰節點。','進入節點就標記已走訪。若等遞迴返回才標記，遇到 D 指回 A 會再次進入循環。','基礎組畫出遞迴堆疊，進階組用顯式堆疊重做。出口題：依示範圖和字母順序，首次走訪的順序為何？答案為 A、B、D、C，D 遇到已走訪的 A 就回溯。']
 if(/廣度優先|寬度優先|廣度搜尋|BFS|breadth.first/i.test(s))return ['畫有向圖 A 指向 B、C，B 指向 D，D 指回 A。廣度優先搜尋用佇列，依字母順序把未走訪的鄰點排到隊尾。','節點入列時立即標記，避免重複加入。只在無權圖中用層數表示最少邊數。','基礎組記錄每次出列順序，進階組追蹤層數。出口題：從 A 出發依示範圖走訪，順序為何？答案 A、B、C、D。']
 if(/^(?:陣列|串列|列表|序列|循序|線性|順序|逐一|JavaScript |Python )?(?:搜尋|搜索|尋找|查找|search|linear search)(?:法|演算法|元素|練習)?$/i.test(s))return ['用 [7,3,9,3] 從索引 0 依序查找 3，找到第一筆就停止。','先約定找不到時回傳 −1。索引 0 也是合法結果，不能把零當作找不到。','基礎組追蹤第一個符合的位置，進階組測試重複值與空陣列。出口題：在 [7,3,9,3] 依序搜尋 3、7、8，回傳索引各是多少？答案是 1、0、−1，8 不存在。']
 if(js&&s.includes('函式'))return ['比較 function double(x){ console.log(x*2) } 和明確回傳 x*2 的寫法。','顯示數字不代表回傳數字。未指定 return 時得到 undefined，與 1 相加是 NaN。','基礎組改寫為 return x*2，進階組驗證巢狀呼叫。出口題：double(4)+1 在修正前後分別得到什麼？答案為 NaN 和 9。']
 if(js&&s.includes('迴圈'))return ['用 for (let i=1;i<4;i++) 將 i 累加。','條件若寫成小於等於 4 就會多加一次。','基礎組追蹤 1、3、6，進階組改用倒數。出口題：把條件改為 i<=4 會得到多少？答案是 10。']
 if(js){
 if(/dict|字典|映射|\bmap\b/i.test(s))return ['建立 const scores = new Map([["甲",80],["乙",0]])，比較 scores.get("甲") 與 scores.get("乙")。','不存在的鍵會得到 undefined。用 scores.has("丙") 確認鍵是否存在，避免用 || 誤判 0。','基礎組核對甲與乙的值，進階組用 ?? 指定缺值。出口題：scores.get("丙") ?? -1 與 scores.get("乙") ?? -1 各是多少？答案為 -1 和 0。']
 if(/條件|判斷|分支|if\b/i.test(s))return lessons.條件.map(x=>x.replaceAll('None','null'))
 if(/排序/.test(s))return ['先複製 [10,2,3]，執行副本的 sort((a,b)=>a-b)。','預設排序會按字串比較，10 可能排在 2 之前。','基礎組核對升冪，進階組改為降冪。出口題：數值升冪結果為何？答案 [2,3,10]。']
 if(/字串反轉/.test(s))return ['用 const s="abc" 測試 [...s].reverse().join("")。','只測回文無法分辨是否真的反轉。','基礎組預測輸出，進階組測試空字串。出口題：反轉 abc 結果？答案 cba。']
 if(/字串/.test(s))return ['用 const s="hello" 比較 s[0] 與 s.at(-1)。','s[-1] 不會取得末字。','基礎組取首尾字，進階組比較切片。出口題：s.slice(1,4) 結果？答案 ell。']
 if(/集合/.test(s))return ['建立 const a=new Set([1,1,2,3])。','重複值只保留一次。','基礎組檢查 a.has(1)，進階組新增元素。出口題：初始 a.size 是多少？答案 3。']
 }
 if(Object.hasOwn(lessons,s))return lessons[s]
 if(/dict|字典|映射/.test(s))return lessons.字典
 if(/條件|判斷|分支|if\b/i.test(s))return lessons.條件
 if(/HTML|網頁/i.test(s))return lessons.網頁
 let key=Object.keys(lessons).find(k=>s.includes(k))
 return key?lessons[key]:null
}

