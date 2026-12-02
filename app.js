(() => {
  'use strict';
  const DRAFT_KEY = 'darkmoon.editor.draft.v1';
  const HISTORY_KEY = 'darkmoon.editor.history.v1';
  const SIGNS = [
    ['aries','Овен','♈','21 марта — 19 апреля'],['taurus','Телец','♉','20 апреля — 20 мая'],['gemini','Близнецы','♊','21 мая — 20 июня'],['cancer','Рак','♋','21 июня — 22 июля'],
    ['leo','Лев','♌','23 июля — 22 августа'],['virgo','Дева','♍','23 августа — 22 сентября'],['libra','Весы','♎','23 сентября — 22 октября'],['scorpio','Скорпион','♏','23 октября — 21 ноября'],
    ['sagittarius','Стрелец','♐','22 ноября — 21 декабря'],['capricorn','Козерог','♑','22 декабря — 19 января'],['aquarius','Водолей','♒','20 января — 18 февраля'],['pisces','Рыбы','♓','19 февраля — 20 марта']
  ].map(([id,name,symbol,period])=>({id,name,symbol,period}));
  const CARDS = [
    {id:'fool',name:'Шут',number:0,roman:'0',symbol:'◇'},
    {id:'magician',name:'Маг',number:1,roman:'I',symbol:'✧'},
    {id:'high_priestess',name:'Верховная Жрица',number:2,roman:'II',symbol:'☾'},
    {id:'empress',name:'Императрица',number:3,roman:'III',symbol:'❀'},
    {id:'emperor',name:'Император',number:4,roman:'IV',symbol:'♜'},
    {id:'hierophant',name:'Иерофант',number:5,roman:'V',symbol:'✥'},
    {id:'lovers',name:'Влюблённые',number:6,roman:'VI',symbol:'♡'},
    {id:'chariot',name:'Колесница',number:7,roman:'VII',symbol:'⚝'},
    {id:'strength',name:'Сила',number:8,roman:'VIII',symbol:'♌'},
    {id:'hermit',name:'Отшельник',number:9,roman:'IX',symbol:'♧'},
    {id:'wheel_of_fortune',name:'Колесо Фортуны',number:10,roman:'X',symbol:'☸'},
    {id:'justice',name:'Правосудие',number:11,roman:'XI',symbol:'⚖'},
    {id:'hanged_man',name:'Повешенный',number:12,roman:'XII',symbol:'⟡'},
    {id:'death',name:'Смерть',number:13,roman:'XIII',symbol:'☠'},
    {id:'temperance',name:'Умеренность',number:14,roman:'XIV',symbol:'⚗'},
    {id:'devil',name:'Дьявол',number:15,roman:'XV',symbol:'♄'},
    {id:'tower',name:'Башня',number:16,roman:'XVI',symbol:'♜'},
    {id:'star',name:'Звезда',number:17,roman:'XVII',symbol:'✦'},
    {id:'moon',name:'Луна',number:18,roman:'XVIII',symbol:'☾'},
    {id:'sun',name:'Солнце',number:19,roman:'XIX',symbol:'☼'},
    {id:'judgement',name:'Суд',number:20,roman:'XX',symbol:'♬'},
    {id:'world',name:'Мир',number:21,roman:'XXI',symbol:'◎'}
  ];
  const CARD_ID_ALIASES = {star_xvii:'star',moon_xviii:'moon',sun_xix:'sun'};
  const normalizeCardId = id => typeof id === 'string' ? (CARD_ID_ALIASES[id] || id) : null;
  const FIELDS = [
    ['general','Общий прогноз'],['love','Любовь и отношения'],['work','Работа и дела'],['mood','Настроение'],['advice','Совет дня']
  ];
  let draft = loadDraft();
  let selectedSign = 0;
  let saveTimer;
  let toastTimer;
  let githubToken = '';
  let isPublishing = false;
  let importCandidate = null;
  const $ = (selector, root=document) => root.querySelector(selector);
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function emptyDraft(){
    const horoscopes = Object.fromEntries(SIGNS.map(sign=>[sign.id,{general:'',love:'',work:'',mood:'',advice:''}]));
    return {schema_version:1,publication_date:new Date().toISOString().slice(0,10),horoscopes,tarot:{id:'star',position:'upright'}};
  }
  function loadDraft(){
    try { const saved=JSON.parse(localStorage.getItem(DRAFT_KEY)); if(saved&&saved.schema_version===1&&saved.horoscopes&&saved.tarot)return {...emptyDraft(),...saved,horoscopes:{...emptyDraft().horoscopes,...saved.horoscopes},tarot:{...emptyDraft().tarot,...saved.tarot,id:normalizeCardId(saved.tarot.id)||saved.tarot.id}}; } catch(_e){}
    return emptyDraft();
  }
  function persist(){
    $('#saveState').textContent='● Сохраняем…';$('#saveState').classList.add('saving');
    clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(DRAFT_KEY,JSON.stringify(draft));$('#saveState').textContent='● Черновик сохранён';}catch(_e){$('#saveState').textContent='● Не удалось сохранить';}$('#saveState').classList.remove('saving');updateDashboard();renderPreview();},180);
  }
  function flushDraft(){clearTimeout(saveTimer);try{localStorage.setItem(DRAFT_KEY,JSON.stringify(draft));}catch(_e){}}
  function switchView(name){
    document.querySelectorAll('.view').forEach(view=>view.classList.toggle('active',view.id===`view-${name}`));
    document.querySelectorAll('.nav-item').forEach(item=>item.classList.toggle('active',item.dataset.view===name));
    if(name==='preview')renderPreview();if(name==='history')renderHistory();window.scrollTo({top:0,behavior:'smooth'});
  }
  function renderSignTabs(){
    $('#signTabs').innerHTML=SIGNS.map((sign,index)=>`<button class="sign-tab ${index===selectedSign?'selected':''}" role="tab" aria-selected="${index===selectedSign}" data-sign-index="${index}"><span>${sign.symbol}</span><small>${sign.name}</small></button>`).join('');
    $('#signTabs').querySelectorAll('[data-sign-index]').forEach(button=>button.addEventListener('click',()=>{selectedSign=Number(button.dataset.signIndex);renderSignTabs();renderSignEditor();}));
  }
  function renderSignEditor(){
    const sign=SIGNS[selectedSign],values=draft.horoscopes[sign.id]||{};
    $('#signEditor').innerHTML=`<h2 class="editor-title">${sign.symbol} ${sign.name}</h2><div class="editor-period">${sign.period}</div>${FIELDS.map(([key,label])=>`<div class="input-group"><label for="field-${key}">${label} <span aria-hidden="true">·</span></label><textarea id="field-${key}" data-field="${key}" placeholder="Введите текст блока «${label.toLowerCase()}»" maxlength="3000">${escapeHtml(values[key]||'')}</textarea></div>`).join('')}`;
    $('#signEditor').querySelectorAll('textarea').forEach(area=>area.addEventListener('input',()=>{draft.horoscopes[sign.id][area.dataset.field]=area.value;persist();}));
  }
  function renderTarot(){
    $('#tarotList').innerHTML=CARDS.map(card=>`<button class="tarot-option ${draft.tarot.id===card.id?'selected':''}" data-card="${card.id}" aria-pressed="${draft.tarot.id===card.id}"><span class="tarot-symbol">${card.symbol}</span><span class="tarot-meta"><b>${card.roman} · ${card.name}</b><small>Старший Аркан</small></span><span class="radio-mark">${draft.tarot.id===card.id?'✓':''}</span></button>`).join('');
    $('#tarotList').querySelectorAll('[data-card]').forEach(button=>button.addEventListener('click',()=>{draft.tarot.id=button.dataset.card;renderTarot();persist();}));
    $('#positionChoices').querySelectorAll('[data-position]').forEach(button=>{button.classList.toggle('selected',button.dataset.position===draft.tarot.position);button.onclick=()=>{draft.tarot.position=button.dataset.position;renderTarot();persist();};});
  }
  function completedSigns(){return SIGNS.filter(sign=>FIELDS.every(([field])=>typeof draft.horoscopes[sign.id]?.[field]==='string'&&draft.horoscopes[sign.id][field].trim().length>0));}
  function updateDashboard(){
    const count=completedSigns().length;$('#issueDate').value=draft.publication_date||'';$('#completionText').textContent=`Заполнено прогнозов: ${count} из 12`;
    $('#completionTitle').textContent=count===12?'Выпуск готов к проверке':'Черновик выпуска';$('#progressBar').style.width=`${count/12*100}%`;
  }
  function makePayload(){
    const horoscopes={};SIGNS.forEach(sign=>{const data=draft.horoscopes[sign.id]||{};horoscopes[sign.id]=Object.fromEntries(FIELDS.map(([field])=>[field,(data[field]||'').trim()]));});
    const card=CARDS.find(item=>item.id===normalizeCardId(draft.tarot.id));
    return {schema_version:1,publication_date:draft.publication_date,horoscopes,tarot:card?{id:card.id,name:card.name,number:card.number,position:draft.tarot.position}:null};
  }
  function validate(){
    const errors=[];const date=draft.publication_date;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(`${date}T00:00:00Z`))||new Date(`${date}T00:00:00Z`).toISOString().slice(0,10)!==date)errors.push('Укажите корректную дату публикации.');
    SIGNS.forEach(sign=>FIELDS.forEach(([field,label])=>{if(!draft.horoscopes[sign.id]?.[field]?.trim())errors.push(`${sign.name}: заполните поле «${label}».`);}));
    draft.tarot.id=normalizeCardId(draft.tarot.id)||draft.tarot.id;
    if(!CARDS.some(card=>card.id===draft.tarot.id))errors.push('Выберите карту из колоды Старших Арканов.');
    if(!['upright','reversed'].includes(draft.tarot.position))errors.push('Выберите прямое или перевёрнутое положение карты.');
    return errors;
  }
  function renderPreview(){
    const errors=validate(),card=CARDS.find(item=>item.id===draft.tarot.id);
    $('#validationPanel').innerHTML=`<p class="validation-heading">${errors.length?'Нужно проверить выпуск':'Все обязательные поля заполнены'}</p><ul class="validation-list">${errors.length?errors.slice(0,8).map(error=>`<li class="error"><span>!</span>${escapeHtml(error)}</li>`).join('')+(errors.length>8?`<li class="error"><span>…</span>И ещё ${errors.length-8} замечаний</li>`:''):`<li><span>✓</span>Дата ${escapeHtml(draft.publication_date)} корректна</li><li><span>✓</span>Прогнозы заполнены для 12 знаков</li><li><span>✓</span>Карта: ${card.roman} «${card.name}», ${draft.tarot.position==='upright'?'прямое':'перевёрнутое'} положение</li><li><span>✓</span>Формат соответствует Android RemoteContent</li>`}</ul>`;
    $('#jsonPreview').textContent=JSON.stringify(makePayload(),null,2);$('#exportJson').disabled=errors.length>0;$('#exportJson').style.opacity=errors.length?'0.48':'1';
  }
  function toast(message){const element=$('#toast');element.textContent=message;element.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>element.classList.remove('show'),2600);}
  function exportJson(){const errors=validate();if(errors.length){switchView('preview');toast('Заполните обязательные поля перед экспортом.');return;}const payload=makePayload(),blob=new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='current.json';document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);saveSnapshot(true);toast('current.json готов. Замените им файл в GitHub.');}
  function isRecord(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
  function parseImportedRelease(source){
    let parsed;
    try{parsed=JSON.parse(source.charCodeAt(0)===0xFEFF?source.slice(1):source);}catch(_error){throw new Error('Файл содержит повреждённый JSON.');}
    if(!isRecord(parsed))throw new Error('Корень JSON должен быть объектом выпуска.');
    if(parsed.schema_version!==1)throw new Error('Поддерживается только schema_version: 1.');
    const date=parsed.publication_date;
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(`${date}T00:00:00Z`))||new Date(`${date}T00:00:00Z`).toISOString().slice(0,10)!==date)throw new Error('Дата publication_date должна быть корректной датой в формате YYYY-MM-DD.');
    if(!isRecord(parsed.horoscopes))throw new Error('Поле horoscopes должно содержать объект прогнозов.');
    const knownIds=new Set(SIGNS.map(sign=>sign.id));
    const unexpectedIds=Object.keys(parsed.horoscopes).filter(id=>!knownIds.has(id));
    if(unexpectedIds.length)throw new Error(`Неизвестный ID знака: ${unexpectedIds[0]}.`);
    const values=emptyDraft();values.publication_date=date;
    SIGNS.forEach(sign=>{
      if(!Object.prototype.hasOwnProperty.call(parsed.horoscopes,sign.id))return;
      const forecast=parsed.horoscopes[sign.id];
      if(!isRecord(forecast))throw new Error(`Прогноз знака «${sign.name}» должен быть объектом.`);
      FIELDS.forEach(([field,label])=>{
        if(Object.prototype.hasOwnProperty.call(forecast,field)&&typeof forecast[field]!=='string')throw new Error(`Поле «${label}» у знака «${sign.name}» должно быть текстом.`);
        values.horoscopes[sign.id][field]=typeof forecast[field]==='string'?forecast[field]:'';
      });
    });
    if(!isRecord(parsed.tarot))throw new Error('Поле tarot должно содержать объект карты дня.');
    const tarotId=typeof parsed.tarot.id==='string'?parsed.tarot.id:parsed.tarot.card_id;
    const card=CARDS.find(item=>item.id===normalizeCardId(tarotId));
    if(!card)throw new Error('Неизвестный ID карты Таро.');
    if(!['upright','reversed'].includes(parsed.tarot.position))throw new Error('Положение карты должно быть upright или reversed.');
    values.tarot={id:card.id,position:parsed.tarot.position};
    const completeCount=SIGNS.filter(sign=>FIELDS.every(([field])=>values.horoscopes[sign.id][field].trim().length>0)).length;
    return {draft:values,completeCount,card};
  }
  function openImportReview(candidate){
    importCandidate=candidate;
    $('#importSummary').innerHTML=`<div><strong>Дата выпуска:</strong> ${escapeHtml(candidate.draft.publication_date)}</div><div><strong>Полностью заполнено знаков:</strong> ${candidate.completeCount} из 12</div><div><strong>Карта дня:</strong> ${candidate.card.roman} «${candidate.card.name}», ${candidate.draft.tarot.position==='upright'?'прямое положение':'перевёрнутое положение'}</div><div>Отсутствующие и неполные блоки останутся пустыми и будут доступны для ручного редактирования.</div>`;
    $('#importStatus').textContent='';$('#importStatus').className='import-status';$('#importBackdrop').hidden=false;$('#importReview').hidden=false;$('#confirmImport').focus();
  }
  function closeImportReview(){importCandidate=null;$('#importReview').hidden=true;$('#importBackdrop').hidden=true;$('#importJson').focus();}
  function readImportFile(file){
    if(file.size>2*1024*1024)return Promise.reject(new Error('Размер JSON-файла не должен превышать 2 МБ.'));
    if(typeof file.text==='function')return file.text();
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(new Error('Не удалось прочитать файл.'));reader.readAsText(file,'UTF-8');});
  }
  async function handleImportFile(file){
    if(!file)return;
    try{const text=await readImportFile(file),candidate=parseImportedRelease(text);openImportReview(candidate);}
    catch(error){$('#importStatus').textContent=error instanceof Error?error.message:'Не удалось прочитать JSON-файл.';$('#importStatus').className='import-status error';}
    finally{$('#importFile').value='';}
  }
  function hasEditableDraft(){
    const defaults=emptyDraft();
    return Object.values(draft.horoscopes||{}).some(fields=>Object.values(fields||{}).some(value=>String(value||'').trim()))||draft.publication_date!==defaults.publication_date||draft.tarot.id!==defaults.tarot.id||draft.tarot.position!==defaults.tarot.position;
  }
  function confirmImport(){
    if(!importCandidate)return;
    if(hasEditableDraft())saveSnapshot(true);
    draft=importCandidate.draft;closeImportReview();selectedSign=0;renderSignTabs();renderSignEditor();renderTarot();updateDashboard();renderPreview();persist();toast('Выпуск импортирован. Его можно редактировать.');
  }
  const GITHUB_CONTENT_URL='https://api.github.com/repos/MasloNravitsa/dark-moon-content/contents/content/current.json';
  function setPublishStatus(message,kind=''){$('#publishStatus').textContent=message;$('#publishStatus').className=`publish-status ${kind}`;}
  function utf8Base64(value){
    const bytes=new TextEncoder().encode(value);let binary='';
    for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,Math.min(offset+0x8000,bytes.length)));
    return btoa(binary);
  }
  function githubFailureMessage(status,phase){
    if(status===401)return 'GitHub не принял токен. Проверьте его и попробуйте снова.';
    if(status===403)return 'Недостаточно прав на запись или GitHub временно ограничил запросы.';
    if(status===404)return phase==='read'?'Файл или репозиторий не найден либо недоступен этому токену.':'Файл не найден. Сначала создайте content/current.json в ветке main.';
    if(status===409||status===422)return 'SHA файла изменился или возник конфликт. Обновите страницу и повторите публикацию.';
    if(status>=500)return 'GitHub временно недоступен. Попробуйте позже.';
    return 'GitHub отклонил запрос. Проверьте настройки доступа токена.';
  }
  async function publishToGithub(){
    if(isPublishing)return;
    const errors=validate();
    if(errors.length){renderPreview();setPublishStatus('Публикация недоступна: сначала исправьте ошибки проверки.','error');return;}
    const token=githubToken.trim();
    if(!token){setPublishStatus('Введите GitHub Personal Access Token.','error');$('#githubToken').focus();return;}
    isPublishing=true;const button=$('#publishGithub'),tokenInput=$('#githubToken');button.disabled=true;tokenInput.disabled=true;button.textContent='Получаем текущую версию…';setPublishStatus('Проверяем файл в GitHub…','busy');
    let phase='read';const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30_000);
    try{
      const headers={Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
      const currentResponse=await fetch(GITHUB_CONTENT_URL,{method:'GET',headers,cache:'no-store',signal:controller.signal});
      if(!currentResponse.ok)throw Object.assign(new Error('github'),{githubStatus:currentResponse.status,phase});
      const current=await currentResponse.json();
      if(typeof current.sha!=='string'||!current.sha)throw Object.assign(new Error('github'),{githubStatus:0,phase});
      const payload=makePayload(),content=utf8Base64(`${JSON.stringify(payload,null,2)}\n`);
      phase='write';button.textContent='Публикуем выпуск…';setPublishStatus('Отправляем проверенный JSON в main…','busy');
      const putResponse=await fetch(GITHUB_CONTENT_URL,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({message:'Update daily horoscope content',content,sha:current.sha,branch:'main'}),signal:controller.signal});
      if(!putResponse.ok)throw Object.assign(new Error('github'),{githubStatus:putResponse.status,phase});
      saveSnapshot(true);githubToken='';tokenInput.value='';setPublishStatus('Выпуск опубликован!','');toast('Выпуск опубликован!');
    }catch(error){
      const message=error&&typeof error.githubStatus==='number'?(error.githubStatus?githubFailureMessage(error.githubStatus,error.phase):'GitHub вернул неожиданный ответ. Проверьте доступ и повторите попытку.'):'Не удалось связаться с GitHub. Проверьте подключение и попробуйте снова.';
      setPublishStatus(message,'error');
    }finally{
      clearTimeout(timeout);isPublishing=false;button.disabled=false;tokenInput.disabled=false;button.innerHTML='Опубликовать в приложение <span>↗</span>';
    }
  }
  function readHistory(){try{const value=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]');return Array.isArray(value)?value:[];}catch(_e){return[];}}
  function saveSnapshot(quiet=false){
    const history=readHistory(),payload=makePayload();
    history.unshift({id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,savedAt:new Date().toISOString(),date:draft.publication_date,payload});
    try{localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(0,100)));renderHistory();if(!quiet)toast(validate().length?'Черновик сохранён. Его можно продолжить позже.':'Выпуск сохранён и готов к публикации.');}
    catch(_e){if(!quiet)toast('Не удалось сохранить запись. Проверьте свободное место браузера.');}
  }
  function restoreEntry(item){
    if(!item?.payload)return;
    const defaults=emptyDraft();draft={...defaults,...item.payload,horoscopes:{...defaults.horoscopes,...item.payload.horoscopes},tarot:{...defaults.tarot,...item.payload.tarot,id:normalizeCardId(item.payload.tarot?.id)||item.payload.tarot?.id}};
    selectedSign=0;updateDashboard();renderSignTabs();renderSignEditor();renderTarot();persist();switchView('home');toast('Черновик восстановлен.');
  }
  function renderHistory(){
    const history=readHistory();
    if(!history.length){$('#historyList').innerHTML='<div class="empty-state">Сохранённых черновиков пока нет.<br>Сохраните текущий выпуск, даже если он ещё не заполнен.</div>';return;}
    $('#historyList').innerHTML=history.map((entry,index)=>{
      const complete=entry.payload&&isPayloadComplete(entry.payload),status=complete?'Готов к публикации':'Черновик';
      const savedAt=Date.parse(entry.savedAt),time=Number.isNaN(savedAt)?'':new Date(savedAt).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
      const historyCardId=normalizeCardId(entry.payload?.tarot?.id);
      return `<article class="history-card" data-history-index="${index}" tabindex="0" role="button" aria-label="Восстановить выпуск ${escapeHtml(entry.date)}"><header><strong>Выпуск · ${escapeHtml(entry.date||'Без даты')}</strong><span class="draft-status ${complete?'ready':''}">${status}</span></header><time>${escapeHtml(time)}</time><p>${Object.keys(entry.payload?.horoscopes||{}).length} знаков · ${escapeHtml(entry.payload?.tarot?.name||CARDS.find(card=>card.id===historyCardId)?.name||'Карта не выбрана')}</p><footer><button data-restore="${index}">Открыть черновик</button><button data-delete="${index}" class="delete-draft">Удалить</button></footer></article>`;
    }).join('');
    $('#historyList').querySelectorAll('[data-history-index]').forEach(card=>{
      const open=()=>restoreEntry(readHistory()[Number(card.dataset.historyIndex)]);
      card.addEventListener('click',event=>{if(!event.target.closest('button'))open();});
      card.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button')){event.preventDefault();open();}});
    });
    $('#historyList').querySelectorAll('[data-restore]').forEach(button=>button.onclick=()=>restoreEntry(readHistory()[Number(button.dataset.restore)]));
    $('#historyList').querySelectorAll('[data-delete]').forEach(button=>button.onclick=event=>{event.stopPropagation();const index=Number(button.dataset.delete),item=readHistory()[index];if(!item)return;if(!window.confirm(`Удалить черновик от ${item.date||'без даты'}? Это действие нельзя отменить.`))return;const history=readHistory();history.splice(index,1);localStorage.setItem(HISTORY_KEY,JSON.stringify(history));renderHistory();toast('Черновик удалён.');});
  }
  function isPayloadComplete(payload){
    const date=payload?.publication_date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||Number.isNaN(Date.parse(`${date}T00:00:00Z`))||new Date(`${date}T00:00:00Z`).toISOString().slice(0,10)!==date)return false;
    if(!CARDS.some(card=>card.id===normalizeCardId(payload?.tarot?.id))||!['upright','reversed'].includes(payload?.tarot?.position))return false;
    return SIGNS.every(sign=>FIELDS.every(([field])=>typeof payload?.horoscopes?.[sign.id]?.[field]==='string'&&payload.horoscopes[sign.id][field].trim().length>0));
  }
  function startNewIssue(){
    saveSnapshot(true);
    draft=emptyDraft();selectedSign=0;updateDashboard();renderSignTabs();renderSignEditor();renderTarot();persist();switchView('home');toast('Создан новый выпуск. Предыдущий сохранён в истории.');
  }
  function downloadPayload(payload){const blob=new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='current.json';link.click();URL.revokeObjectURL(url);}
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>switchView(button.dataset.view)));
  document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>switchView(button.dataset.go)));
  $('#issueDate').addEventListener('change',event=>{draft.publication_date=event.target.value;persist();});
  $('#previousSign').onclick=()=>{selectedSign=(selectedSign+SIGNS.length-1)%SIGNS.length;renderSignTabs();renderSignEditor();$('#signTabs').querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'center'});};
  $('#nextSign').onclick=()=>{selectedSign=(selectedSign+1)%SIGNS.length;renderSignTabs();renderSignEditor();$('#signTabs').querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'center'});};
  $('#exportJson').onclick=exportJson;$('#saveSnapshot').onclick=()=>{persist();saveSnapshot();};$('#newIssue').onclick=startNewIssue;
  $('#importJson').addEventListener('click',()=>$('#importFile').click());
  $('#importFile').addEventListener('change',event=>handleImportFile(event.currentTarget.files?.[0]));
  $('#cancelImport').addEventListener('click',closeImportReview);
  $('#importBackdrop').addEventListener('click',closeImportReview);
  $('#confirmImport').addEventListener('click',confirmImport);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#importReview').hidden)closeImportReview();});
  $('#githubToken').addEventListener('input',event=>{githubToken=event.currentTarget.value;setPublishStatus('');});
  $('#publishGithub').addEventListener('click',publishToGithub);
  window.addEventListener('pagehide',flushDraft);
  $('#copyJson').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(makePayload(),null,2));toast('JSON скопирован.');}catch(_e){toast('Копирование недоступно в этом браузере.');}};
  renderSignTabs();renderSignEditor();renderTarot();updateDashboard();renderPreview();
})();
