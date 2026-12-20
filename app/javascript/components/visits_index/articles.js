// The articles of a visit as rows of the table, like in the list of orders
// (models/order.coffee): one per model (or option) and period, by start, end
// and name

// NOTE: tmp. workaround for bundling bug
// import f from 'lodash'
const f = window.lodash

// by the hour on a single day, the end is only a time
export function showsEndDate(period) {
  return !period.end_time || period.start_date != period.end_date
}

export function articles(reservations) {
  const rows = {}
  for (const r of reservations || []) {
    const key = [
      r.model_id || r.option_id,
      r.start_date,
      r.start_time,
      r.end_date,
      r.end_time
    ].join('|')
    if (!rows[key]) {
      rows[key] = {
        key: key,
        name: r.model_name || '?',
        quantity: 0,
        start_date: r.start_date,
        start_time: r.start_time,
        end_date: r.end_date,
        end_time: r.end_time
      }
      rows[key].several_days = showsEndDate(rows[key])
    }
    rows[key].quantity += r.quantity || 1
  }
  return f.sortBy(f.values(rows), (a) =>
    [a.start_date, a.start_time, a.end_date, a.end_time, a.name].join('|')
  )
}

export function articleNames(list) {
  return f.uniq(list.map((a) => a.name)).join(', ')
}

// From the first start to the last end. With a count above one there are
// several periods in between, not a single long one.
export function period(list) {
  if (!list.length) {
    return null
  }
  const first = f.first(f.sortBy(list, (a) => `${a.start_date} ${a.start_time || ''}`))
  const last = f.last(f.sortBy(list, (a) => `${a.end_date} ${a.end_time || '24'}`))
  const result = {
    start_date: first.start_date,
    start_time: first.start_time,
    end_date: last.end_date,
    end_time: last.end_time,
    count: f.uniq(list.map((a) => [a.start_date, a.start_time, a.end_date, a.end_time].join('|')))
      .length
  }
  result.several_days = showsEndDate(result)
  result.countText = _jed(
    f.some(list, (a) => a.start_time) ? '%s time slots' : '%s periods',
    result.count
  )
  return result
}

// The longest duration: in hours if all reservations are by the hour
// (window.App.Duration, see views/tags/dates.coffee), else in days
export function durationText(reservations) {
  const Duration = window.App.Duration
  if (reservations.length && reservations.every((r) => r.start_time && r.end_time)) {
    const minutes = Math.max(
      ...reservations.map((r) =>
        Duration.minutes(r.start_date, r.end_date, r.start_time, r.end_time)
      )
    )
    return Duration.hoursText(minutes, true)
  }
  const days =
    1 +
    Math.max(
      ...reservations.map((r) =>
        moment(r.end_date).endOf('day').diff(moment(r.start_date).startOf('day'), 'days')
      )
    )
  return `${days} ${_jed(days, 'day', 'days')}`
}
