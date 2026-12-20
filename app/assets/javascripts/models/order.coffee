class window.App.Order extends Spine.Model

  @configure "Order", "id", "user_id", "inventory_pool_id", "state", "purpose", "delegated_user_id", "to_be_verified?"

  @extend Spine.Model.Ajax
  @extend App.Modules.FindOrBuild
  @include App.Modules.HasLines

  @belongsTo "user", "App.User", "user_id"
  @belongsTo "delegatedUser", "App.User", "delegated_user_id"
  @hasMany "reservations", "App.Reservation", "order_id"

  @url: => "/orders"

  to_be_verified: => this['to_be_verified?'] # hack around coffeescript's existantial operator

  isAvailable: => _.all @.reservations().all(), (line) -> line["available?"]

  quantity: =>
    _.reduce @.reservations().all(), ((mem, line) -> mem + line["quantity"]), 0

  concatenatedPurposes: => @purpose

  # The articles as rows of the list of orders: one per model (or option) and
  # period, by start, end and name
  articles: =>
    rows = {}
    for line in @.reservations().all()
      key = [line.model_id ? line.option_id, line.start_date, line.start_time, line.end_date, line.end_time].join("|")
      rows[key] ?=
        name: @articleName line
        quantity: 0
        start_date: line.start_date
        start_time: line.start_time
        end_date: line.end_date
        end_time: line.end_time
        several_days: @showsEndDate line
      rows[key].quantity += line.quantity
    _.sortBy _.values(rows), (row) -> [row.start_date, row.start_time, row.end_date, row.end_time, row.name].join("|")

  articleNames: => _.uniq(_.pluck(@articles(), "name")).join(", ")

  # From the first start to the last end. With a count above one there are
  # several periods in between, not a single long one.
  period: =>
    articles = @articles()
    return unless articles.length
    first = _.first _.sortBy articles, (a) -> "#{a.start_date} #{a.start_time ? ""}"
    last = _.last _.sortBy articles, (a) -> "#{a.end_date} #{a.end_time ? "24"}"
    period =
      start_date: first.start_date
      start_time: first.start_time
      end_date: last.end_date
      end_time: last.end_time
      duration: @getMaxDuration()
      count: _.uniq(_.map articles, (a) -> [a.start_date, a.start_time, a.end_date, a.end_time].join("|")).length
    period.several_days = @showsEndDate period
    period.countText = _jed (if _.some(articles, (a) -> a.start_time?) then "%s time slots" else "%s periods"), period.count
    period

  # by the hour on a single day, the end is only a time
  showsEndDate: (period) => not period.end_time? or period.start_date != period.end_date

  # a model the pool can't load must not break the whole list
  articleName: (line) =>
    record = if line.model_id?
      App.Model.exists(line.model_id) ? App.Software.exists(line.model_id)
    else
      App.Option.exists(line.option_id)
    record?.name() ? "?"
