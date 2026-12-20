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
    @pages = new App.ListPagesController {el: @el.find("#list-pages"), storageKey: "ordersPerPage", fetch: @fetch}
    @search = new App.ListSearchController {el: @el.find("#list-search"), reset: @reset}
    @filter = new App.ListFiltersController {el: @el.find("#list-filters"), reset: @reset}
    @range = new App.ListRangeController {el: @el.find("#list-range"), reset: @reset}
    @tabs = new App.ListTabsController {el: @el.find("#list-tabs"), reset: @reset, data:{status: @status}}
    do @reset

  reset: =>
    @pages.page = 1
    do @fetch

  fetch: =>
    # only the answer to the last request is shown
    request = @request = {}
    @list.html App.Render "manage/views/lists/loading"
    @fetchOrders().done (data, status, xhr)=>
      return unless request == @request
      return unless @pages.set JSON.parse(xhr.getResponseHeader("X-Pagination"))
      orders = (App.Order.find(datum.id) for datum in data)
      @fetchUsers orders, =>
        @fetchReservations orders, =>
          @fetchArticles orders, =>
            @render orders if request == @request

  fetchOrders: =>
    data = $.extend @tabs.getData(), $.extend @filter.getData(),
      search_term: @search.term()
      page: @pages.page
      per_page: @pages.perPage
      range: @range.get()
      order_by_created_at_group_by_user: true

    if not data['to_be_verified'] and App.User.current.role == "group_manager"
      data = $.extend data, { from_verifiable_users: true }

    if not data['no_verification_required'] and App.User.current.role != "group_manager"
      data = $.extend data, { to_be_verified: true }

    App.Order.ajaxFetch({ data: $.param data })

  fetchReservations: (orders, callback)=>
    ids = _.map orders, (o) -> o.id
    return do callback unless ids.length
    done = _.after Math.ceil(ids.length/50), callback
    _(ids).each_slice 50, (slice)=>
      App.Reservation.ajaxFetch
        data: $.param
          order_ids: slice
      .done done

  # the models and options of the reservations, for their names
  fetchArticles: (orders, callback)=>
    reservations = _.flatten _.map orders, (o) -> o.reservations().all()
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

  # paginate: false, or the server leaves out everyone after the first 20
  fetchUsers: (orders, callback)=>
    ids = _.filter _.uniq(_.map orders, (o) -> o.user_id), (id) -> not App.User.exists(id)?
    return do callback unless ids.length
    done = _.after Math.ceil(ids.length/50), callback
    _(ids).each_slice 50, (slice)=>
      App.User.ajaxFetch
        data: $.param
          ids: slice
          all: true
          paginate: false
      .done (data)=>
        App.User.fetchDelegators (App.User.find datum.id for datum in data)
        do done

  render: (orders)=>
    @list.html if orders.length
      App.Render "manage/views/orders/table/line", orders, @renderOptions()
    else
      App.Render "manage/views/lists/no_results"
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
