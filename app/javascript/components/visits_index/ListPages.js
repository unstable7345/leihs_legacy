import React from 'react'

// The page sizes, like the list of orders (App.ListPagesController)
export const SIZES = [10, 20, 50, 100]

// The pages under the list (the same as views/lists/pages.jsr.erb): which
// visits are shown out of how many, the buttons to the previous and the next
// page, and how many visits a page has
const ListPages = ({ page, perPage, totalCount, onPage, onPerPage }) => {
  if (!totalCount) {
    return null
  }
  const totalPages = Math.ceil(totalCount / perPage)
  const first = (page - 1) * perPage + 1
  const last = Math.min(page * perPage, totalCount)
  return (
    <div className="list-pages">
      <div>{_jed('%s–%s of %s', [first, last, totalCount])}</div>
      <div className="list-pages-buttons">
        {totalPages > 1 && (
          <button
            className="button white small"
            data-go-to-page={page - 1}
            disabled={page == 1}
            onClick={() => onPage(page - 1)}
            type="button">
            <i className="fa fa-chevron-left" /> {_jed('Previous')}
          </button>
        )}
        {totalPages > 1 && <span>{_jed('Page %s of %s', [page, totalPages])}</span>}
        {totalPages > 1 && (
          <button
            className="button white small"
            data-go-to-page={page + 1}
            disabled={page == totalPages}
            onClick={() => onPage(page + 1)}
            type="button">
            {_jed('Next')} <i className="fa fa-chevron-right" />
          </button>
        )}
      </div>
      <label>
        {_jed('Per page')}
        <select
          autoComplete="off"
          name="per_page"
          onChange={(e) => onPerPage(parseInt(e.target.value, 10))}
          value={perPage}>
          {SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

export default ListPages
