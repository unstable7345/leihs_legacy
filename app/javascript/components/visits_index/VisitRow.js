import React from 'react'
import UserCell from './UserCell'
import DayCell from './DayCell'
import { articles, articleNames, period, durationText } from './articles'
const Flash = window.App.Flash

// A visit as a row of the table (the rows of the list of orders, see
// orders-table.sass and visits-table.sass): name, article, start, end, day and
// the buttons. With more than one article, they open in rows of their own.
class VisitRow extends React.Component {
  constructor() {
    super()
    this.state = {
      deleted: false,
      reminderSent: false
    }
  }

  daysAgo() {
    return moment().startOf('day').diff(moment(this.props.v.date).startOf('day'), 'days')
  }

  isOverdue() {
    return this.daysAgo() >= 1
  }

  typeLabel() {
    let label
    if (this.props.v.type == 'hand_over') {
      label = _jed('Hand Over')
    } else if (this.props.v.type == 'take_back') {
      label = _jed('Take Back')
    } else {
      throw 'Invalid visit type'
    }
    return label
  }

  typeIconClass() {
    let c
    if (this.props.v.type == 'hand_over') {
      c = 'fa-mail-forward'
    } else if (this.props.v.type == 'take_back') {
      c = 'fa-mail-reply'
    } else {
      throw 'Invalid visit type'
    }
    return c
  }

  sendTakeBackReminder() {
    $.ajax({
      url: `/manage/${this.props.v.inventory_pool_id}/visits/${this.props.v.id}/remind`,
      method: 'POST',
      success: () => {
        this.setState({
          reminderSent: true
        })
      },
      error: (jqXHR, textStatus, errorThrown) => {
        Flash({
          type: 'error',
          message: errorThrown
        })
      }
    })
  }

  deleteHandOver() {
    $.ajax({
      url: `/manage/${this.props.v.inventory_pool_id}/visits/${this.props.v.id}`,
      method: 'POST',
      data: $.param({
        _method: 'delete'
      }),
      success: () => {
        this.setState({
          deleted: true
        })
      },
      error: (jqXHR, textStatus, errorThrown) => {
        Flash({
          type: 'error',
          message: errorThrown
        })
      }
    })
  }

  renderButton() {
    return (
      <div className="line-actions">
        {this.state.deleted && (
          <strong>
            {`${_jed('Deleted')} `}
            <i className="fa fa-trash" />
          </strong>
        )}
        {!this.state.deleted && (
          <div className="multibutton">
            <a
              className="button white text-ellipsis"
              href={`/manage/${this.props.v.inventory_pool_id}/users/${this.props.v.user_id}/${
                this.props.v.type
              }`}>
              <i className={`fa ${this.typeIconClass()}`} />
              {` ${this.typeLabel()}`}
            </a>
            <div className="dropdown-holder inline-block">
              <div className="button white dropdown-toggle">
                <div className="arrow down" />
              </div>
              {this.props.v.type == 'hand_over' && (
                <ul className="dropdown right">
                  <li onClick={this.deleteHandOver.bind(this)}>
                    <a className="dropdown-item red">
                      <i className="fa fa-trash" />
                      {` ${_jed('Delete')}`}
                    </a>
                  </li>
                </ul>
              )}
              {this.props.v.type == 'take_back' && (
                <ul className="dropdown right">
                  <li onClick={this.sendTakeBackReminder.bind(this)}>
                    <a className="dropdown-item">
                      <i className="fa fa-envelope" />
                      {` ${_jed('Send reminder')}`}
                    </a>
                  </li>
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  renderArticle(a) {
    return (
      <span>
        {a.quantity > 1 && <span className="order-quantity">{a.quantity} &times; </span>}
        {a.name}
      </span>
    )
  }

  renderArticles(list) {
    const v = this.props.v
    if (list.length > 1) {
      const names = articleNames(list)
      return (
        <div>
          <button
            aria-controls={`visit-articles-${v.id}`}
            aria-expanded={this.props.expanded ? 'true' : 'false'}
            className="order-toggle"
            data-visit-toggle
            onClick={() => this.props.onToggle(v.id)}
            type="button">
            <i className="fa fa-chevron-right" />{' '}
            <strong>
              {v.quantity} {_jed(v.quantity, 'Item', 'Items')}
            </strong>
          </button>
          <div className="order-note order-names text-ellipsis" title={names}>
            {names}
          </div>
        </div>
      )
    }
    return <div>{list.map((a) => this.renderArticle(a))}</div>
  }

  renderStart(p) {
    return (
      <div>
        {window.App.Dates.weekdayAndDate(p.start_date)}{' '}
        <strong>{window.App.Dates.timeOfDay(p.start_time)}</strong>
        {p.count > 1 && <div className="order-note">{p.countText}</div>}
      </div>
    )
  }

  renderEnd(p) {
    return (
      <div>
        {p.several_days && window.App.Dates.weekdayAndDate(p.end_date)}{' '}
        <strong>{window.App.Dates.timeOfDay(p.end_time)}</strong>
        {p.count == 1 && (
          <div className="order-note">{durationText(this.props.v.reservations)}</div>
        )}
      </div>
    )
  }

  renderOpenArticles(list) {
    return (
      <div
        className="order-articles"
        hidden={!this.props.expanded}
        id={`visit-articles-${this.props.v.id}`}>
        {list.map((a) => (
          <div className="orders-table-row visits-table-row" key={a.key}>
            <div />
            <div>{this.renderArticle(a)}</div>
            <div>
              {window.App.Dates.weekdayAndDate(a.start_date)}{' '}
              <strong>{window.App.Dates.timeOfDay(a.start_time)}</strong>
            </div>
            <div>
              {a.several_days && window.App.Dates.weekdayAndDate(a.end_date)}{' '}
              <strong>{window.App.Dates.timeOfDay(a.end_time)}</strong>
            </div>
          </div>
        ))}
      </div>
    )
  }

  render() {
    const v = this.props.v
    const list = articles(v.reservations)
    const p = period(list)
    return (
      <div data-id={v.id} className="line order-line visit-line focus-hover-thin">
        {this.isOverdue() && <div className="line-info red" />}
        <div className="orders-table-row visits-table-row">
          <div className="order-person">
            <UserCell visit_id={v.id} {...v.user} />
          </div>
          {this.renderArticles(list)}
          {p ? this.renderStart(p) : <div />}
          {p ? this.renderEnd(p) : <div />}
          <DayCell daysAgo={this.daysAgo()} reminderSent={this.state.reminderSent} v={v} />
          {this.renderButton()}
        </div>
        {list.length > 1 && this.renderOpenArticles(list)}
      </div>
    )
  }
}

export default VisitRow
