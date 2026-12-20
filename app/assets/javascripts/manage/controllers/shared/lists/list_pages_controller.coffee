# The pages of a list: which entries are shown out of how many, the buttons to
# the previous and the next page, and how many entries a page has (remembered in
# the browser under the storage key)
class window.App.ListPagesController extends Spine.Controller

  @sizes: [10, 20, 50, 100]

  events:
    "click [data-go-to-page]": "goToPage"
    "change [name='per_page']": "changePerPage"

  constructor: ->
    super
    @page = 1
    @totalCount = 0
    saved = try parseInt localStorage.getItem(@storageKey), 10
    @perPage = if saved in ListPagesController.sizes then saved else 20

  totalPages: => Math.ceil(@totalCount / @perPage)

  # With fewer entries than before, the page may not exist anymore: then the
  # last one is fetched instead and this returns false
  set: (data)=>
    @totalCount = data.total_count
    if @page > 1 and @page > @totalPages()
      @page = Math.max 1, @totalPages()
      do @fetch
      return false
    do @render
    true

  render: =>
    return @el.empty() unless @totalCount
    first = (@page - 1) * @perPage + 1
    last = Math.min @page * @perPage, @totalCount
    @el.html App.Render "manage/views/lists/pages",
      page: @page
      totalPages: @totalPages()
      rangeText: _jed("%s–%s of %s", [first, last, @totalCount])
      pageText: _jed("Page %s of %s", [@page, @totalPages()])
      sizes: ({size: size, selected: size == @perPage} for size in ListPagesController.sizes)

  goToPage: (e)=>
    @page = $(e.currentTarget).data "go-to-page"
    do @show

  # stays on the page with the first entry shown until now
  changePerPage: (e)=>
    firstIndex = (@page - 1) * @perPage
    @perPage = parseInt $(e.currentTarget).val(), 10
    @page = Math.floor(firstIndex / @perPage) + 1
    try localStorage.setItem @storageKey, @perPage
    do @show

  show: =>
    window.scrollTo 0, 0
    do @fetch
