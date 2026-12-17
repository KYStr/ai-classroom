const visuals=[
['招生主視覺','把想法寫成程式','第一次寫 Python，從設計自己的計分器開始。','體驗課  /  作品帶回家','0','#ffdf77','#162f36'],
['短影音封面','最大值怎麼會是零？','輸入 −7、−3、−10，程式卻回傳 0。','60 秒除錯  /  第 01 集','1','#163e38','#e0ffc7'],
['概念圖卡','讓迴圈跑三次','先預測出口有幾顆球，再用程式驗證。','程式實驗  /  迴圈與次數','2','#b7def8','#132e58'],
['課後練習','這次，換你找錯','只放一個負數進串列。改用第一項當起點，再試一次。','回家挑戰  /  寫出一組反例','1','#d1f5de','#113f32'],
['家長指南','今天孩子學會什麼？','請孩子解釋每顆球怎麼走，再改變重複次數給你看。','親子共學  /  觀察與提問','2','#173a69','#f6f6e8'],
['教師研習','缺交可以算零分嗎？','同一份成績，兩種平均。帶著試算表，找出需要補練的孩子。','教研實作  /  120 分鐘','0','#fff3d9','#183b3a']]
function poster(i,edit={},ratio=1.25){
 let [name,t,d,b,img,bg,fg]=visuals[i],land=ratio<1,H=Math.round(1080*ratio),pad=56,chart=i===5&&!land,style=i%3
 if(edit.caption)name=esc(edit.caption);else if(edit.steps)name='步驟圖解';t=edit.title||t;d=edit.body||d;b=edit.line||b;img=edit.image??img
 let wid=land?512:style===0?924:965,sz=Math.min(land?78:116,Math.floor(wid/(land?Math.ceil(graphemes(t).length/2):graphemes(t).length))),im=land?490:Math.min(780,H-550),top=style===1?146:style===2?H-im-140:300
 return `<article class="poster" style="width:1080px;height:${H}px;color:${fg};background:${bg};font-family:'Microsoft JhengHei',sans-serif;position:relative;overflow:hidden;line-height:1.2;text-align:left;font-weight:700">
 <div style="position:absolute;top:42px;left:56px;font:bold 28px Arial;letter-spacing:4px">K / CODE　 ✳　程式研習室</div>
 <div style="position:absolute;top:43px;right:56px;font-size:26px">${name}　0${i+1}</div>
 <div style="position:absolute;top:100px;left:56px;right:56px;border-bottom:2px solid"></div>
 ${edit.steps?stepsArt(edit.steps,land,im,top,fg,bg):` <img alt="" src="art${img}.png" style="position:absolute;object-fit:cover;left:${land?590:(1080-im)/2}px;top:${land?120:top}px;width:${land?440:im}px;height:${land?440:im}px;border-radius:${style===0?'50%':style===1?'60px':'50% 50% 36px 36px'}">`}
 <div data-fit="${land?186:style===1?145:133}" style="position:absolute;overflow-wrap:anywhere;left:56px;top:${land?147:style===1?top+im+31:136}px;width:${wid}px;font-size:${sz}px;letter-spacing:-2px">${esc(t)}</div>
 <div data-fit="${land?125:style===2?120:92}" style="position:absolute;left:56px;top:${land?355:style===2?277:H-215}px;width:${land?480:952}px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:${d.includes("\n")?(land?23:29):land?28:38}px;line-height:${d.includes("\n")?1.19:1.42}">${esc(d)}</div>
 <div style="position:absolute;bottom:${land?37:39}px;left:56px;background:${fg};color:${bg};padding:14px 29px;border-radius:45px;font-size:${land?24:31}px">${esc(b)}</div>
 ${!land?'<div style="position:absolute;bottom:43px;right:50px;font:bold 57px Arial">↗</div>':''}</article>`
}
function stepsArt(steps,land,im,top,fg,bg){
 let w=land?430:im+100,h=land?415:im
 return `<div style="position:absolute;top:${land?130:top}px;left:${land?595:(1080-w)/2}px;width:${w}px;height:${h}px;display:flex;flex-direction:column;justify-content:space-evenly">${steps.map((x,i)=>`<div style="display:flex;align-items:center;gap:18px;border:solid 4px ${fg};border-radius:24px;padding:24px 20px;font-size:${land?26:Math.floor(w/15)}px;color:${i===2?bg:fg};background:${i===2?fg:bg}"><b style="font-family:Arial">0${i+1}</b>${esc(x)}</div>`).join('')}</div>`
}
