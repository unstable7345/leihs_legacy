class window.App.OrdersIndexController extends Spine.Controller

  elements:
    "#contracts": "list"
    "[data-toggle-all-orders]": "toggleAllButton"

  events:
    "click [data-order-toggle]": "toggle"
    "click [data-toggle-all-orders]": "toggleAll"

  constructor: ->
    super
    @expanded = false
    new App.UserCellTooltipController {el: @el}
    new App.OrdersApproveController {el: @el, approved: @orderApproved}
    rejecting = new App.OrdersRejectController {el: @el, async: true, callback: (reason)=> @orderRejected rejecting, reason}
    @pagination = new App.OrdersPaginationController {el: @list, fetch: @fetch}
    @search = new App.ListSearchController {el: @el.find("#list-search"), reset: @reset}
    @filter = new App.ListFiltersController {el: @el.find("#list-filters"), reset: @reset}
    @range = new App.ListRangeController {el: @el.find("#list-range"), reset: @reset}
    @tabs = new App.ListTabsController {el: @el.find("#list-tabs"), reset: @reset, data:{status: @status}}
    do @reset

  reset: =>
    @orders = {}
    @finished = false
    @list.html App.Render "manage/views/lists/loading"
    @fetch 1, @list
    @pagination.page = 1

  fetch: (page, target)=>
    @fetchOrders(page).done =>
      @fetchUsers(page).done =>
        @fetchReservations page, =>
          @fetchArticles page, =>
            if @orders[page]
              @render target, @orders[page], page

  fetchOrders: (page)=>
    data = $.extend @tabs.getData(), $.extend @filter.getData(),
      disable_total_count: true
      search_term: @search.term()
      page: page
      range: @range.get()
      order_by_created_at_group_by_user: true

    if not data['to_be_verified'] and App.User.current.role == "group_manager"
      data = $.extend data, { from_verifiable_users: true }

    if not data['no_verification_required'] and App.User.current.role != "group_manager"
      data = $.extend data, { to_be_verified: true }

    App.Order.ajaxFetch({ data: $.param data })
    .done (data, status, xhr) =>
      @pagination.set JSON.parse(xhr.getResponseHeader("X-Pagination"))
      @finished = true if data.length == 0
      orders = (App.Order.find(datum.id) for datum in data)
      @orders[page] = orders

  fetchReservations: (page, callback)=>
    ids = _.map @orders[page], (o) -> o.id
    do callback unless ids.length
    done = _.after Math.ceil(ids.length/50), callback
    _(ids).each_slice 50, (slice)=>
      App.Reservation.ajaxFetch
        data: $.param
          order_ids: slice
      .done done

  # the models and options of the reservations, for their names
  fetchArticles: (page, callback)=>
    reservations = _.flatten _.map @orders[page], (o) -> o.reservations().all()
    missing = (klass, key)-> _.filter _.uniq(_.compact(_.pluck(reservations, key))), (id)-> not klass.exists(id)?
    requests = []
    for [klass, key] in [[App.Model, "model_id"], [App.Option, "option_id"]]
      _(missing klass, key).each_slice 50, (slice)->
        requests.push klass.ajaxFetch
          data: $.param
            ids: slice
            paginate: false
    return do callback unless requests.length
    done = _.after requests.length, callback
    request.always(-> do done) for request in requests

  fetchUsers: (page)=>
    ids = _.filter (_.map @orders[page], (c) -> c.user_id), (id) -> not App.User.exists(id)?
    return {done: (c)=>c()} unless ids.length
    App.User.ajaxFetch
      data: $.param
        ids: _.uniq(ids)
        all: true
    .done (data)=>
      users = (App.User.find datum.id for datum in data)
      App.User.fetchDelegators users

  render: (target, data, page)=>
    target.removeClass('loading-page')
    target.html App.Render "manage/views/orders/table/line", data, @renderOptions()
    if !@finished && $('.loading-page').length == 0
      nextPage = page + 1
      @list.append(App.Render("manage/views/lists/loading_page", nextPage, {page: nextPage}))
    do @updateToggleAll

  renderOptions: => { accessRight: App.AccessRight, currentUserRole: App.User.current.role, expanded: @expanded }

  # the same line, in its new state
  renderLine: (line, order)=>
    expanded = line.find("[data-order-toggle]").attr("aria-expanded") == "true"
    line.html App.Render "manage/views/orders/table/content", order, $.extend(@renderOptions(), {expanded: expanded})

  orderApproved: (line, order)=>
    order.state = "approved"
    @renderLine line, order

  orderRejected: (rejecting, reason)=>
    order = rejecting.order
    order.state = "rejected"
    order.reject_reason = reason
    @renderLine rejecting.trigger.closest(".line"), order

  toggle: (e)=>
    button = $ e.currentTarget
    @setExpanded button, button.attr("aria-expanded") != "true"
    do @updateToggleAll

  toggleAll: =>
    @expanded = not @allExpanded()
    @setExpanded $(button), @expanded for button in @list.find("[data-order-toggle]")
    do @updateToggleAll

  setExpanded: (button, expanded)=>
    button.attr "aria-expanded", expanded
    button.closest(".line").find(".order-articles").prop "hidden", not expanded

  allExpanded: => not @list.find("[data-order-toggle][aria-expanded='false']").length

  updateToggleAll: =>
    @toggleAllButton.toggleClass "invisible", not @list.find("[data-order-toggle]").length
    @toggleAllButton.text if @allExpanded() then _jed("Close all") else _jed("Open all")
