import { calculateCampusPlan, type CampusState } from '@aervox/plugin-flowcampus/domain'

// FlowCampus 独立版的合成样例。使用固定的上海时间，地点只保留示意名称。
export const initialTime = '07:55'
const instant = (time: string) => '2026-10-26T' + time + ':00+08:00'
const formatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
export const localTime = (iso: string) => formatter.format(new Date(iso))

export const stops = [
  { id: 'yifu', name: '逸夫楼 302', title: '高等数学', start: '08:30', end: '10:00', preview: initialTime, seconds: 840 },
  { id: 'teaching', name: '教学楼 201', title: '大学英语', start: '10:20', end: '11:50', preview: '10:00', seconds: 660 },
  { id: 'library', name: '图书馆', title: '图书馆自习', start: '14:00', end: '16:00', preview: '13:25', seconds: 720 },
  { id: 'activity', name: '学生活动中心', title: '社团活动', start: '19:00', end: '20:30', preview: '18:25', seconds: 960 },
]

export function createDay(): CampusState {
  return {
    version: 1,
    places: [
      { id: 'dorm', name: '学生宿舍', address: '演示校园' },
      ...stops.map(({ id, name }) => ({ id, name, address: '演示校园' })),
    ],
    events: stops.map(({ id, title, start, end }) => ({
      id: 'schedule-' + id, title, startAt: instant(start), endAt: instant(end), placeId: id, status: 'scheduled',
    })),
    routes: stops.map(({ id, seconds }) => ({
      originId: 'dorm', destinationId: id, durationSeconds: seconds,
      observedAt: instant(initialTime), source: 'manual',
    })),
    tasks: [
      { id: 'words', title: '复习 20 个英语单词', estimatedMinutes: 10, priority: 'high', status: 'pending' },
      { id: 'preview', title: '预习高数笔记', estimatedMinutes: 5, priority: 'medium', status: 'pending' },
      { id: 'homework', title: '完成高数习题', estimatedMinutes: 30, priority: 'high', status: 'pending' },
      { id: 'notice', title: '查看社团通知', estimatedMinutes: 3, priority: 'low', status: 'pending' },
    ],
    settings: { originId: 'dorm', bufferMinutes: 5, timezone: 'Asia/Shanghai' },
  }
}

export function planAt(day: CampusState, time: string) {
  return calculateCampusPlan(day, instant(time))
}

export function shiftTime(time: string, delta: number) {
  const [hour, minute] = time.split(':').map(Number)
  const next = Math.max(0, Math.min(1439, hour * 60 + minute + delta))
  return [Math.floor(next / 60), next % 60].map(n => String(n).padStart(2, '0')).join(':')
}
