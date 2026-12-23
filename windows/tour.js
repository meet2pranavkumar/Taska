(() => {
  const key = 'taska.desktop.interactiveTourSeen'
  const steps = [
    ['dashboard', '.hero h1, .hero h2', 'Welcome to Taska', 'Your dashboard shows today’s tasks and learning spaces. Follow the highlights to explore Taska. You can replay this tour with F1.'],
    ['dashboard', '.hero .primary', 'Focus on one task', 'Start a timed study session here. Completed sessions count toward your study time in Progress.'],
    ['spaces', '.route .section .primary', 'Create a learning space', 'Choose New space to give a subject its own collection of tasks, links and notes. Pin it for quick access.'],
    ['spaces', '.top .actions .primary', 'Save a resource', 'Add a link, screenshot or PDF. Choose a space for it or keep it in your Inbox to sort later.'],
    ['library', '.route .filter', 'Find saved resources', 'Search your library here. Use the filters beside it to narrow the list by space or show favorites.'],
    ['planner', '.route .section .primary', 'Schedule a task', 'Choose Add task to set a due date, link a resource and add a reminder.'],
    ['planner', '.week .days', 'Plan your week', 'Select a day to see its tasks. Use the arrows above to move between weeks.'],
    ['planner', '.top .bell', 'Check reminders', 'Open the bell to review due reminders and snooze anything you want to revisit later.'],
    ['progress', '.route .section .primary', 'Track your study time', 'Log a session you completed without the timer. The report below combines manual entries and focus sessions.'],
    ['money', '.money .first button, #money-action button', 'Set up your money tracker', 'Add your first account with its opening balance. Then record income and spending or set a monthly budget.'],
    ['dashboard', '.top .search', 'Search from anywhere', 'Use this search box or press Ctrl+K to find a space, resource or task without browsing each section.'],
    ['dashboard', 'aside .bottom button:not(.example):not(.profile), button[aria-label="Open menu"]', 'Make Taska yours', 'Open Settings from the menu to change your name or enable notifications. Your records stay on this device. Use Back up to save a copy.'],
  ]

  const dialog = document.createElement('dialog')
  dialog.id = 'taska-tour'
  dialog.setAttribute('aria-labelledby', 'tour-title')
  dialog.setAttribute('aria-describedby', 'tour-copy')
  dialog.innerHTML = `
    <style>
      #taska-tour { position:fixed; inset:0; margin:0; padding:0; width:100vw; height:100dvh; max-width:none; max-height:none; border:none; border-radius:0; background:transparent; overflow:hidden; box-shadow:none }
      #taska-tour::backdrop { background:transparent; backdrop-filter:none }
      #taska-tour .spot { position:absolute; border-radius:14px; box-shadow:0 0 0 3px #c3baff,0 0 0 6px #8064ff,0 0 0 200vmax #13102f99; pointer-events:none }
      #taska-tour .guide { position:absolute; width:min(368px, 100vw - 24px); padding:20px; background:white; border-radius:18px; box-shadow:0 12px 48px #12094345; overflow:auto; max-height:calc(100dvh - 28px) }
      #taska-tour .tour-top { display:flex; align-items:center; gap:8px; color:var(--brand); font-weight:700 }
      #taska-tour .track { height:4px; border-radius:6px; background:var(--tint); margin:14px 0; overflow:hidden }
      #taska-tour .track div { height:100%; background:var(--brand); transition:width .2s }
      #taska-tour h2 { margin:0 0 6px; font-size:21px; line-height:1.2 }
      #taska-tour p { font-size:14px; line-height:1.5; margin:0; color:#50546c }
      #taska-tour .controls { display:flex; align-items:center; gap:8px; margin-top:18px }
      #taska-tour button { min-height:38px; padding:0 12px; font-size:14px }
      #taska-tour button:first-child { margin-right:auto; padding:0; color:#585a73 }
      #taska-tour [hidden] { display:none }
      @media(max-height:580px),(max-width:480px) {
        #taska-tour .guide { padding:14px }
        #taska-tour .track { margin:8px 0 }
        #taska-tour .controls { margin-top:10px }
      }
    </style>
    <div class="spot" aria-hidden="true"></div>
    <div class="guide">
      <div class="tour-top"><img src="/icon.svg" alt="" width="24">Taska tour
        <span style="margin-left:auto"></span>
      </div>
      <div class="track"><div></div></div>
      <div aria-live="polite" aria-atomic="true">
        <h2 id="tour-title"></h2><p id="tour-copy"></p>
      </div>
      <div class="controls">
        <button>Skip tour</button>
        <button class="outline">Back</button>
        <button class="primary" autofocus>Next</button>
      </div>
    </div>`
  const [skip, back, next] = dialog.querySelectorAll('button')
  const spot = dialog.querySelector('.spot')
  const guide = dialog.querySelector('.guide')
  let index = 0, frame, origin, previousScroll, lastTarget, fallback
  const clamp = (x, min, max) => Math.max(min, Math.min(x, max))

  function place() {
    if (!dialog.open) return
    const [page, selector, title, copy] = steps[index]
    const active = document.querySelector('aside nav button.selected')
    const labels = {dashboard:'Dashboard',spaces:'Learning spaces',library:'Resource library',planner:'Planner',progress:'Progress',money:'Money'}
    if (active && active.textContent.trim() !== labels[page]) return
    const target = [...document.querySelectorAll(selector)].find(node => {
      const r = node.getBoundingClientRect()
      return r.width && r.height && r.right > 0 && r.left < innerWidth
    })
    if (!target) return
    clearTimeout(fallback)
    spot.style.display = ''
    if (next.disabled) {
      next.disabled = false
      next.focus({preventScroll:true})
    }
    if (target !== lastTarget) {
      lastTarget = target
      const transaction = target.closest('#money-action')
      dialog.querySelector('h2').textContent = transaction ? 'Record a transaction' : title
      dialog.querySelector('p').textContent = transaction
        ? 'Add a credit for income or a debit for spending. Select an account to see its transactions.' : copy
    }
    const w = innerWidth, h = innerHeight
    let r = target.getBoundingClientRect()
    const top = document.querySelector('main .top').getBoundingClientRect().bottom
    if (target.closest('.route') && (r.top < top + 10 || r.bottom > h - 75)) {
      target.scrollIntoView({block:'start', behavior:'instant'})
      window.scrollBy(0, -top - 20)
      r = target.getBoundingClientRect()
    }
    const left = Math.max(6, r.left - 5), right = Math.min(w - 6, r.right + 5)
    const y = Math.max(6, r.top - 5), bottom = Math.min(h - 6, r.bottom + 5)
    Object.assign(spot.style, { left:left+'px', top:y+'px', width:right-left+'px', height:bottom-y+'px' })
    const width = guide.offsetWidth
    let x = clamp((right + left - width) / 2, 12, w - width - 12)
    const side = right + width + 36 <= w || left >= width + 36
    const below = h - bottom >= y
    guide.style.maxHeight = (side ? h - 24 : Math.max(y,h-bottom) - 34) + 'px'
    const height = guide.offsetHeight
    let dy = below ? bottom + 20 : y - height - 20
    if (side) {
      x = right + width + 36 <= w ? right + 20 : left - width - 20
      dy = clamp((bottom + y - height)/2, 12, h - height - 12)
    }
    guide.style.left = x + 'px'
    guide.style.top = dy + 'px'
    dialog.style.visibility = 'visible'
  }
  function schedule() {
    cancelAnimationFrame(frame)
    if (dialog.open) frame = requestAnimationFrame(place)
  }
  const observer = new MutationObserver(schedule)
  function showStep(i) {
    index = i
    const [page] = steps[i]
    lastTarget = null
    next.disabled = true
    clearTimeout(fallback)
    fallback = setTimeout(() => {
      // Leave navigation available if the requested section cannot load.
      spot.style.display = 'none'
      dialog.querySelector('h2').textContent = steps[index][2]
      dialog.querySelector('p').textContent = steps[index][3]
      Object.assign(guide.style, {left:'12px',top:'12px',maxHeight:'calc(100dvh - 24px)'})
      dialog.style.visibility = 'visible'
      next.disabled = false
    }, 1800)
    spot.style.display = ''
    dialog.querySelector('h2').textContent = steps[i][2]
    dialog.querySelector('p').textContent = steps[i][3]
    if ((location.hash.slice(1) || 'dashboard') !== page) location.hash = page
    dialog.querySelector('span').textContent = (i+1) + ' of ' + steps.length
    dialog.querySelector('.track div').style.width = (i+1)/steps.length*100 + '%'
    back.hidden = i === 0
    next.textContent = i === steps.length - 1 ? 'Get started' : 'Next'
    guide.scrollTop = 0
    schedule()
  }
  function start() {
    if (document.querySelector('dialog[open]') || !document.querySelector('aside nav')) return
    origin = location.hash || '#dashboard'
    previousScroll = scrollY
    dialog.style.visibility = 'hidden'
    dialog.showModal()
    observer.observe(document.getElementById('root'), {childList:true,subtree:true,attributes:true})
    showStep(0)
  }
  skip.onclick = () => dialog.close()
  back.onclick = () => showStep(index - 1)
  next.onclick = () => index === steps.length - 1 ? dialog.close() : showStep(index + 1)
  dialog.onclose = () => {
    clearTimeout(fallback)
    observer.disconnect()
    cancelAnimationFrame(frame)
    try { localStorage.setItem(key, '1') } catch {}
    if ((location.hash || '#dashboard') !== origin) location.hash = origin
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, previousScroll)))
  }
  window.addEventListener('resize', schedule)
  window.addEventListener('scroll', schedule, true)
  window.addEventListener('keydown', event => {
    if (event.key === 'F1') {
      event.preventDefault()
      if (!dialog.open) start()
    }
    if (!dialog.open) return
    event.stopPropagation()
    if (event.key === 'ArrowRight') next.click()
    if (event.key === 'ArrowLeft' && index) back.click()
  }, true)
  document.body.append(dialog)
  try { if (localStorage.getItem(key)) return } catch {}
  const ready = new MutationObserver(() => {
    if (!document.querySelector('aside nav')) return
    ready.disconnect()
    start()
  })
  ready.observe(document.getElementById('root'), { childList:true, subtree:true })
  if (document.querySelector('aside nav')) { ready.disconnect(); start() }
})()
