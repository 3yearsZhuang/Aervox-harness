// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import FlowCampus from './FlowCampus.vue'
import { createDay, initialTime, localTime, planAt, shiftTime, stops } from './scenario'

describe('FlowCampus mobile preview', () => {
  it('reuses the campus planner for the original morning commute and task budget', () => {
    const day = createDay()
    const plan = planAt(day, initialTime)
    expect(plan.nextEvent?.title).toBe('高等数学')
    expect(plan.route?.durationSeconds).toBe(840)
    expect(plan.departureAt && localTime(plan.departureAt)).toBe('08:11')
    expect(plan.freeMinutes).toBe(16)
    expect(plan.recommendedTasks.map(task => task.id)).toEqual(['words', 'preview'])
    expect(planAt(day, '08:11').departureStatus).toBe('leave_now')
    expect(planAt(day, '08:16').isLate).toBe(false)
    expect(planAt(day, '08:17').isLate).toBe(true)
    expect(planAt(day, '20:30').nextEvent).toBeNull()
    expect(shiftTime('23:58', 5)).toBe('23:59')
    expect(shiftTime('00:02', -5)).toBe('00:00')
  })

  it('keeps each route, its destination label and the preview time together', async () => {
    const view = mount(FlowCampus)
    try {
      for (const stop of stops) {
        await view.get('[aria-label="预演' + stop.title + '"]').trigger('click')
        expect(view.get('.course h2').text()).toBe(stop.title)
        expect(view.get('.map').attributes('aria-label')).toBe('学生宿舍到' + stop.name)
        expect(view.get('.map').text()).toContain(stop.name)
        expect(view.get('.journey').text()).toContain(stop.seconds / 60 + ' 分钟')
      }
    } finally { view.unmount() }
  })

  it('updates the assistant and task suggestions together and resets all in-memory changes', async () => {
    const view = mount(FlowCampus)
    try {
      await view.findAll('.tabs button')[1].trigger('click')
      expect(view.get('.tasks').classes()).toContain('chosen')
      await view.get('input[aria-label="复习 20 个英语单词"]').setValue(true)
      expect(view.get('.tasks .heading').text()).toContain('1 / 4')
      await view.findAll('.tabs button')[2].trigger('click')
      await view.findAll('.question')[1].trigger('click')
      expect(view.get('.reply').text()).toContain('预习高数笔记')
      expect(view.get('.reply').text()).not.toContain('英语单词')
      await view.get('[aria-label="推进 5 分钟"]').trigger('click')
      await view.get('[aria-label="预留时间"]').setValue('10')
      expect(view.get('.figures').text()).toContain('08:06')
      expect(view.get('.reply').text()).toContain('6 分钟')
      await view.get('.reset').trigger('click')
      expect(view.get('.tasks .heading').text()).toContain('0 / 4')
      expect(view.get('.reply').text()).toContain('08:11')
      expect(view.get('.schedule').classes()).toContain('chosen')
    } finally { view.unmount() }
  })

  it('shows arrival from now when late, then clears both the route and advice after the last event', async () => {
    const view = mount(FlowCampus)
    try {
      await view.get('[aria-label="演示小时"]').setValue('08')
      await view.get('[aria-label="演示分钟"]').setValue('17')
      expect(view.get('.pill').text()).toBe('可能迟到')
      expect(view.get('.journey').text()).toContain('08:31')
      expect(view.findAll('.tasks .tag')).toHaveLength(0)
      await view.get('[aria-label="演示小时"]').setValue('21')
      expect(view.get('.pill').text()).toBe('日程已结束')
      expect(view.find('.journey').exists()).toBe(false)
      expect(view.find('.figures').exists()).toBe(false)
      expect(view.get('.reply').text()).toContain('结束')
    } finally { view.unmount() }
  })
})
