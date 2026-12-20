import React from 'react'
import VisitRow from './visits_index/VisitRow'
import ListPages, { SIZES } from './visits_index/ListPages'
import { articles } from './visits_index/articles'
import cx from 'classnames'

// NOTE: tmp. workaround for bundling bug
// import f from 'lodash'
const f = window.lodash

const DatePickerWithInput = window.DatePickerWithInput
const i18n = window.i18n

// how many visits a page has, remembered in the browser
const PER_PAGE_KEY = 'visitsPerPage'

function savedPerPage() {
  try {
    const saved = parseInt(localStorage.getItem(PER_PAGE_KEY), 10)
    return SIZES.includes(saved) ? saved : 20
  } catch (e) {
    return 20
  }
}

// The list of visits as a table with pages, like the list of orders
class VisitsIndex extends React.Component {
  constructor(props) {
    super()

    this.state = {
      search_term: null,
      tab: props.tab || 'all',
      startDate: props.start_date ? moment(props.start_date).format(i18n.date.L) : '',
      endDate: props.end_date ? moment(props.end_date).format(i18n.date.L) : '',
      verification: 'irrelevant',
      page: 1,
      perPage: savedPerPage(),
      totalCount: 0,
      visits: [],
      loading: true,
      expanded: {}
    }

    this.currentRequest = null
    this.delayedReloadList = f.debounce(this.reloadList.bind(this), 300)
  }

  componentDidMount() {
    this.fetch()
  }

  componentWillUnmount() {
    if (this.currentRequest) {
      this.currentRequest.abort()
    }
  }

  // a filter changed: from the first page again
  reloadList() {
    this.setState({ page: 1 }, this.fetch)
  }

  searchTermCallback(event) {
    const value = event.target.value
    this.setState({ search_term: value }, this.delayedReloadList)
  }

  formatDateForFetch(dateString) {
    return f.isEmpty(dateString) ? dateString : moment(dateString, i18n.date.L).format('YYYY-MM-DD')
  }

  getVisitTypesForTab() {
    let type
    switch (this.state.tab) {
      case 'all':
        type = ['hand_over', 'take_back']
        break
      case 'hand_over':
        type = ['hand_over']
        break
      case 'take_back':
        type = ['take_back']
        break
    }
    return type
  }

  fetch() {
    if (this.currentRequest) {
      this.currentRequest.abort()
    }
    const { page, perPage } = this.state
    this.setState({ loading: true })

    const request = $.ajax({
      url: `/manage/${this.props.inventory_pool_id}/visits`,
      method: 'GET',
      dataType: 'json',
      data: $.param({
        type: this.getVisitTypesForTab(),
        search_term: this.state.search_term,
        range: {
          start_date: this.formatDateForFetch(this.state.startDate),
          end_date: this.formatDateForFetch(this.state.endDate)
        },
        offset: (page - 1) * perPage,
        limit: perPage,
        paginate: false,
        verification: this.state.verification
      })
    })
    this.currentRequest = request

    request.done((data, status, xhr) => {
      if (request !== this.currentRequest) {
        return
      }
      this.currentRequest = null
      const totalCount = JSON.parse(xhr.getResponseHeader('X-Pagination')).total_count
      const totalPages = Math.ceil(totalCount / perPage)
      // with fewer visits than before, the page may not exist anymore: then
      // the last one instead
      if (page > 1 && page > totalPages) {
        this.setState({ page: Math.max(1, totalPages) }, this.fetch)
        return
      }
      this.setState({ visits: data, totalCount: totalCount, loading: false })
    })
  }

  goToPage(page) {
    window.scrollTo(0, 0)
    this.setState({ page: page }, this.fetch)
  }

  // stays on the page with the first visit shown until now
  changePerPage(perPage) {
    const firstIndex = (this.state.page - 1) * this.state.perPage
    try {
      localStorage.setItem(PER_PAGE_KEY, perPage)
    } catch (e) {
      // without storage it is only for now
    }
    window.scrollTo(0, 0)
    this.setState({ perPage: perPage, page: Math.floor(firstIndex / perPage) + 1 }, this.fetch)
  }

  // the visits whose articles open in rows of their own
  openableIds() {
    return this.state.visits.filter((v) => articles(v.reservations).length > 1).map((v) => v.id)
  }

  allExpanded() {
    return this.openableIds().every((id) => this.state.expanded[id])
  }

  toggle(id) {
    this.setState((prevState) => ({
      expanded: Object.assign({}, prevState.expanded, { [id]: !prevState.expanded[id] })
    }))
  }

  toggleAll() {
    const value = !this.allExpanded()
    const expanded = Object.assign({}, this.state.expanded)
    this.openableIds().forEach((id) => (expanded[id] = value))
    this.setState({ expanded: expanded })
  }

  onSelectEndDateCallback(dateString) {
    this.setState({ endDate: dateString }, this.reloadList)
  }

  onSelectStartDateCallback(dateString) {
    this.setState({ startDate: dateString }, this.reloadList)
  }

  onSelectVerificationCallback(event) {
    const value = event.target.value
    this.setState({ verification: value }, this.reloadList)
  }

  onChangeTabCallback(tab) {
    this.setState({ tab: tab }, this.reloadList)
  }

  renderStartDateInput(args) {
    return (
      <div className="col4of10">
        <label className="row">
          <input
            value={args.value}
            onChange={args.onChange}
            onFocus={args.onFocus}
            autoComplete="off"
            className="has-addon hasDatepicker"
            placeholder={_jed('from')}
            type="text"
          />
          <span className="addon" onClick={args.onFocus}>
            <i className="fa fa-calendar" />
          </span>
          {args.renderPicker()}
        </label>
      </div>
    )
  }

  renderEndDateInput(args) {
    return (
      <div className="col4of10">
        <label className="row">
          <input
            value={args.value}
            onChange={args.onChange}
            onFocus={args.onFocus}
            autoComplete="off"
            className="has-addon hasDatepicker"
            placeholder={_jed('to')}
            type="text"
          />
          <span className="addon" onClick={args.onFocus}>
            <i className="fa fa-calendar" />
          </span>
          {args.renderPicker()}
        </label>
      </div>
    )
  }

  renderResultLoading() {
    return (
      <div>
        <div className="height-s" />
        <div className="loading-bg" />
        <div className="height-s" />
      </div>
    )
  }

  renderResultNothingFound() {
    return (
      <h3 className="headline-s light padding-inset-xl text-align-center">
        <div className="height-s" />
        {_jed('No entries found')}
        <div className="height-s" />
      </h3>
    )
  }

  renderLinesTable() {
    return this.state.visits.map((v) => (
      <VisitRow
        expanded={!!this.state.expanded[v.id]}
        key={v.id}
        onToggle={this.toggle.bind(this)}
        v={v}
      />
    ))
  }

  renderResult() {
    if (this.state.loading) {
      return this.renderResultLoading()
    } else if (this.state.visits.length == 0) {
      return this.renderResultNothingFound()
    } else {
      return this.renderLinesTable()
    }
  }

  renderHeader() {
    const openable = !this.state.loading && this.openableIds().length > 0
    return (
      <div className="orders-table-row visits-table-row orders-table-header">
        <div>{_jed('Name')}</div>
        <div>{_jed('Item')}</div>
        <div>{_jed('Starts')}</div>
        <div>{_jed('Ends')}</div>
        <div>{_jed('Day')}</div>
        <div className="text-align-right">
          <button
            className={cx('button white small', { invisible: !openable })}
            data-toggle-all-visits
            onClick={this.toggleAll.bind(this)}
            type="button">
            {openable && this.allExpanded() ? _jed('Close all') : _jed('Open all')}
          </button>
        </div>
      </div>
    )
  }

  render() {
    return (
      <div className="row content-wrapper min-height-xl min-width-full straight-top">
        <div className="margin-top-l padding-horizontal-m">
          <div className="row">
            <h1 className="headline-xl">{_jed('List of Visits')}</h1>
          </div>
        </div>
        <div className="row margin-top-l">
          <div className="inline-tab-navigation" id="list-tabs">
            <a
              onClick={() => this.onChangeTabCallback('all')}
              className={cx('inline-tab-item', {
                active: this.state.tab == 'all'
              })}>
              {_jed('All')}
            </a>
            <a
              onClick={() => this.onChangeTabCallback('hand_over')}
              className={cx('inline-tab-item', {
                active: this.state.tab == 'hand_over'
              })}>
              {_jed('Hand Over')}
            </a>
            <a
              onClick={() => this.onChangeTabCallback('take_back')}
              className={cx('inline-tab-item', {
                active: this.state.tab == 'take_back'
              })}>
              {_jed('Take Back')}
            </a>
          </div>
          <div className="row margin-vertical-xs padding-horizontal-m">
            <div className="col2of6 padding-right-s">
              <input
                className="width-full"
                id="list-search"
                name="input"
                placeholder={_jed('Search...')}
                type="text"
                onChange={this.searchTermCallback.bind(this)}
              />
            </div>
            <div className="col2of6 padding-right-s" id="list-range">
              <DatePickerWithInput
                value={this.state.startDate}
                onChange={this.onSelectStartDateCallback.bind(this)}
                customRenderer={this.renderStartDateInput}
              />
              <div className="col1of10 text-align-center">
                <div className="padding-top-s">-</div>
              </div>
              <DatePickerWithInput
                value={this.state.endDate}
                onChange={this.onSelectEndDateCallback.bind(this)}
                customRenderer={this.renderEndDateInput}
              />
            </div>
            <div className="col2of6 padding-right-xs">
              <select
                value={this.state.verification}
                onChange={this.onSelectVerificationCallback.bind(this)}
                name="verification"
                className="width-full">
                <option value="irrelevant">{_jed('All')}</option>
                <option value="no_verification">{_jed('No verification required')}</option>
                <option value="with_user_to_verify">{_jed('User to be verified')}</option>
                <option value="with_user_and_model_to_verify">
                  {_jed('User and model to be verified')}
                </option>
              </select>
            </div>
          </div>
          {this.renderHeader()}
          <div
            className="list-of-lines even separated-top padding-bottom-s min-height-l"
            id="visits">
            {this.renderResult()}
          </div>
          <div id="list-pages">
            <ListPages
              onPage={this.goToPage.bind(this)}
              onPerPage={this.changePerPage.bind(this)}
              page={this.state.page}
              perPage={this.state.perPage}
              totalCount={this.state.totalCount}
            />
          </div>
        </div>
      </div>
    )
  }
}

export default VisitsIndex
