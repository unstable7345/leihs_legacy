import React from 'react'
import f from 'lodash'

// The day of the visit: today (green), days ago (red, overdue) or still to
// come (grey). Under it, for a take back, the reminders sent since then, which
// open in a popup when the take back is overdue.
class DayCell extends React.Component {
  // the Popup gets the element it opens from only when it renders again
  componentDidMount() {
    this.forceUpdate()
  }

  diffToday(date) {
    if (moment().startOf('day').diff(moment(date).startOf('day'), 'days') == 0) {
      return _jed('Today')
    } else {
      return moment(date).startOf('day').from(moment().startOf('day'))
    }
  }

  tagColor() {
    if (this.props.daysAgo == 0) {
      return 'green'
    } else if (this.props.daysAgo > 0) {
      return 'red'
    } else {
      return 'grey'
    }
  }

  nofEmails() {
    return this.props.v.emails ? this.props.v.emails.length : 0
  }

  hasPopup() {
    return this.props.v.type === 'take_back' && this.props.daysAgo > 0 && this.nofEmails() > 0
  }

  renderReminders() {
    if (this.props.v.type !== 'take_back') {
      return null
    }
    if (this.props.reminderSent) {
      return (
        <div className="order-note">
          <strong>{`${_jed('Reminder sent')} `}</strong>
          <i className="fa fa-envelope" />
        </div>
      )
    }
    const nofEmails = this.nofEmails()
    if (nofEmails == 0 && this.props.daysAgo <= 0) {
      return null
    }
    return (
      <div
        ref={(ref) => (this.popup = ref)}
        className={'order-note latest-reminder-cell' + (this.hasPopup() ? ' click-popup' : '')}>
        {nofEmails > 0 ? `${nofEmails} ${_jed('Reminder emails')} ` : _jed('No reminder yet')}
        {nofEmails > 0 && <i className="fa fa-envelope-o" />}
      </div>
    )
  }

  renderEmails() {
    const dateAndTime = (date) => {
      return `${this.diffToday(date)} ${moment(date).format('LT')}`
    }

    const { emails } = this.props.v
    return (
      <div>
        {emails.length > 10 && <div>{_jed('Latest 10 emails')}</div>}
        {f.map(emails.slice(0, 10), (email) => {
          return (
            <div key={email.id} className="row width-l">
              <div className="paragraph-s">
                <strong>{dateAndTime(email.updated_at)}</strong>
                {` ${email.subject}`}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  renderPopup() {
    // the popup of the old components (components/popup.jsx)
    const Popup = window.Popup
    return (
      <Popup popupRef={this.popup} trigger="click">
        <div
          style={{ opacity: '1' }}
          className="tooltipster-sidetip tooltipster-default tooltipster-top tooltipster-initial">
          <div className="tooltipster-box">
            <div className="tooltipster-content">{this.renderEmails()}</div>
          </div>
          <div
            className="tooltipster-arrow"
            style={{
              position: 'absolute',
              left: '0px',
              right: '0px',
              marginLeft: 'auto',
              marginRight: 'auto'
            }}>
            <div className="tooltipster-arrow-uncropped">
              <div className="tooltipster-arrow-border"></div>
              <div className="tooltipster-arrow-background"></div>
            </div>
          </div>
        </div>
      </Popup>
    )
  }

  render() {
    return (
      <div>
        <span className={`order-state ${this.tagColor()}`}>
          {this.diffToday(this.props.v.date)}
        </span>
        {this.renderReminders()}
        {this.hasPopup() && !this.props.reminderSent && this.renderPopup()}
      </div>
    )
  }
}

export default DayCell
