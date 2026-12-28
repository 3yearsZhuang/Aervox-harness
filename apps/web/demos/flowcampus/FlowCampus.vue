<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ArrowUpRight, BookOpen, CalendarDays, Check, ChevronRight, CircleCheck,
  Compass, Footprints, Leaf, ListChecks, MapPin, Minus, Plus, RotateCcw, Sparkles,
} from 'lucide-vue-next'
import { createDay, initialTime, localTime, planAt, shiftTime, stops } from './scenario'
import RouteMap from './RouteMap.vue'

const day = ref(createDay())
const clock = ref(initialTime)
const plan = computed(() => planAt(day.value, clock.value))
const current = computed(() => plan.value.nextEvent)
const walk = computed(() => Math.ceil((plan.value.route?.durationSeconds ?? 0) / 60))
const journey = computed(() => {
  const { departureAt, at, route } = plan.value
  if (!departureAt || !route) return null
  const leave = Math.max(Date.parse(at), Date.parse(departureAt))
  const arrival = leave + route.durationSeconds * 1000
  return { start: localTime(new Date(leave).toISOString()), end: localTime(new Date(arrival).toISOString()) }
})
const done = computed(() => day.value.tasks.filter(task => task.status === 'done').length)
const proposed = computed(() => plan.value.recommendedTasks)
const status = {
  relaxed: '时间充裕', soon: '准备出发', leave_now: '现在出发', late: '可能迟到',
  route_unavailable: '暂无步行估时', no_schedule: '日程已结束',
}
const tabs = ['我的日程', '碎片任务', '校园助手'] as const
const selected = ref<(typeof tabs)[number]>(tabs[0])
const questions = ['几点出发最合适？', '出发前能做什么？', '今天还有哪些安排？']
const question = ref(0)
const answer = computed(() => {
  const { nextEvent, departureAt, departureStatus, freeMinutes, destination } = plan.value
  if (!nextEvent) return '今天的安排都已结束。可以休息一下，或选一节课回看出发建议。'
  if (question.value === 2) {
    const remaining = day.value.events.filter(event => Date.parse(event.endAt) > Date.parse(plan.value.at))
    return remaining.map(event => localTime(event.startAt) + ' ' + event.title).join('、') + '。'
  }
  if (!departureAt) return '还缺这段路的步行时间，暂时无法估算。'
  if (question.value === 1) {
    if (!freeMinutes) return '现在就动身吧，把剩下的任务留到下课后。'
    if (!proposed.value.length) return '剩余的待办都已完成或需要更多时间。检查一下随身物品吧。'
    return '还有 ' + freeMinutes + ' 分钟，可以先做' +
      proposed.value.map(task => '「' + task.title + '」').join('、') + '。'
  }
  const place = destination?.name
  if (departureStatus === 'late') return '现在走也可能赶不上' + nextEvent.title + '，请尽快前往' + place + '。'
  if (departureStatus === 'leave_now') return '现在就出发，步行约 ' + walk.value + ' 分钟到' + place + '。'
  const buffer = day.value.settings.bufferMinutes
  return localTime(departureAt) + ' 从宿舍出发，步行 ' + walk.value + ' 分钟到' +
    place + (buffer ? '，提前 ' + buffer + ' 分钟到场。' : '，刚好赶上开始时间。')
})

function reset() {
  day.value = createDay()
  clock.value = initialTime
  selected.value = tabs[0]
  question.value = 0
}

function timePart(index: number) {
  return computed({
    get: () => clock.value.split(':')[index],
    set: (value: string) => {
      const parts = clock.value.split(':')
      parts[index] = value
      clock.value = parts.join(':')
    },
  })
}
const hour = timePart(0)
const minute = timePart(1)
const digits = (value: number) => String(value).padStart(2, '0')
</script>

<template>
  <main class="page">
    <header class="masthead">
      <div class="mark"><Leaf :size="23" /></div>
      <h1>只争朝夕 <small>FlowCampus</small></h1>
      <span class="demo">模拟校园</span>
      <button class="reset" type="button" @click="reset"><RotateCcw :size="15" /> 重置</button>
    </header>

    <div class="controls">
      <span class="date"><CalendarDays :size="16" /> 10 月 26 日 <span>星期一 · 上海时间</span></span>
      <div class="time-control" role="group" aria-label="演示时间（24 小时制）">
        <button type="button" aria-label="回退 5 分钟" :disabled="clock === '00:00'" @click="clock = shiftTime(clock, -5)"><Minus /></button>
        <select v-model="hour" aria-label="演示小时">
          <option v-for="n in 24" :key="n" :value="digits(n - 1)">{{ digits(n - 1) }}</option>
        </select>
        <span aria-hidden="true">:</span>
        <select v-model="minute" aria-label="演示分钟">
          <option v-for="n in 60" :key="n" :value="digits(n - 1)">{{ digits(n - 1) }}</option>
        </select>
        <button type="button" aria-label="推进 5 分钟" :disabled="clock === '23:59'" @click="clock = shiftTime(clock, 5)"><Plus /></button>
      </div>
      <label>预留
        <select v-model.number="day.settings.bufferMinutes" aria-label="预留时间">
          <option v-for="minutes in [0, 5, 10, 15]" :key="minutes" :value="minutes">{{ minutes }} 分钟</option>
        </select>
      </label>
    </div>

    <div class="overview">
      <section class="panel next" :class="{ urgent: plan.isLate || plan.departureStatus === 'leave_now' }" aria-live="polite">
        <div class="heading"><span class="overline">下一站</span><span class="pill">{{ status[plan.departureStatus] }}</span></div>
        <template v-if="current">
          <div class="course">
            <span class="book"><BookOpen :size="24" /></span>
            <div>
              <h2>{{ current.title }}</h2>
              <p><MapPin :size="13" />{{ plan.destination?.name }} · {{ localTime(current.startAt) }} 开始</p>
            </div>
          </div>
          <div v-if="plan.departureAt" class="figures">
            <div><span>{{ plan.isLate || plan.departureStatus === 'leave_now' ? '原定出发' : '建议出发' }}</span><strong>{{ localTime(plan.departureAt) }}<ArrowUpRight :size="22" /></strong></div>
            <div><span>出发前还有</span><strong>{{ plan.freeMinutes }}<small>分钟</small></strong></div>
          </div>
          <p v-else class="unavailable">这段路暂时没有步行估时。</p>
          <p v-if="plan.route" class="estimate"><Footprints :size="15" /> 步行约 {{ walk }} 分钟 <span>+</span> 预留 {{ day.settings.bufferMinutes }} 分钟</p>
        </template>
        <div v-else class="empty"><Leaf :size="28" /><h2>今天的日程结束了</h2><p>选一节课，回到出发前。</p></div>
      </section>

      <section class="panel route">
        <div class="heading">
          <h2><Compass /> 校园路线</h2>
          <span class="muted">步行示意</span>
        </div>
        <RouteMap :destination="plan.route ? plan.destination : null" />
        <div v-if="journey" class="journey">
          <span><b>{{ journey.start }}</b> {{ plan.departureStatus === 'leave_now' || plan.isLate ? '现在出发' : '宿舍出发' }}</span>
          <span class="trail"><Footprints :size="15" /> {{ walk }} 分钟</span>
          <span><b>{{ journey.end }}</b> 预计到达</span>
        </div>
        <p v-else class="muted">当前没有待出发的路线。</p>
      </section>
    </div>

    <nav class="tabs" aria-label="校园看板">
      <button v-for="tab in tabs" :key="tab" type="button" :aria-pressed="selected === tab" @click="selected = tab">{{ tab }}</button>
    </nav>

    <div class="details">
      <section class="panel schedule" :class="{ chosen: selected === tabs[0] }">
        <div class="heading"><h2><CalendarDays />我的日程</h2><span class="muted">点选预演</span></div>
        <button v-for="stop in stops" :key="stop.id" type="button" class="stop"
          :aria-label="'预演' + stop.title" :aria-current="current?.placeId === stop.id ? 'step' : undefined"
          @click="clock = stop.preview">
          <span class="when">{{ stop.start }}<small>{{ stop.end }}</small></span>
          <span class="dot"></span>
          <span class="where">{{ stop.title }}<small>{{ stop.name }}</small></span>
          <span v-if="current?.placeId === stop.id" class="tag">下一站</span><ChevronRight v-else :size="16" />
        </button>
      </section>

      <section class="panel tasks" :class="{ chosen: selected === tabs[1] }">
        <div class="heading"><h2><ListChecks />碎片任务</h2><span class="muted">{{ done }} / {{ day.tasks.length }} 完成</span></div>
        <label v-for="task in day.tasks" :key="task.id" class="task">
          <input v-model="task.status" type="checkbox" true-value="done" false-value="pending" :aria-label="task.title">
          <span class="checkbox"><Check v-if="task.status === 'done'" :size="14" /></span>
          <span class="title">{{ task.title }}<small>{{ task.estimatedMinutes }} 分钟</small></span>
          <span v-if="proposed.some(item => item.id === task.id)" class="tag">现在能做</span>
        </label>
      </section>

      <section class="panel guide" :class="{ chosen: selected === tabs[2] }">
        <div class="heading"><h2><Sparkles />校园助手</h2><span class="muted">规则演示</span></div>
        <p class="reply" aria-live="polite">{{ answer }}</p>
        <button v-for="(text, index) in questions" :key="text" class="question" type="button"
          :aria-pressed="question === index" @click="question = index">{{ text }}<ChevronRight :size="16" /></button>
      </section>
    </div>

    <footer><CircleCheck :size="14" /> Aervox 移动端演示 · 仅使用模拟数据，刷新后重置</footer>
  </main>
</template>
