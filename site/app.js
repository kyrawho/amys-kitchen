const byId = id => document.getElementById(id)
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })
const name = value => value.trim().toLowerCase()
const alphabetical = (a, b) => a.localeCompare(b, 'en')
const titleOf = entry => entry.displayTitle ?? entry.dish
const shoppingKey = 'amys-kitchen.shopping.v1'
const siteRoot = new URL('./', import.meta.url)
let copy

function format(template, values) {
  return template.replace(/{(\w+)}/g, (_, key) => values[key])
}

function countLabel(variants, count) {
  return format(count === 1 ? variants.one : variants.many, { count })
}

function node(tag, content, className) {
  const element = document.createElement(tag)
  if (content) element.textContent = content
  if (className) element.className = className
  return element
}

function button(label, className, action) {
  const element = node('button', label, className)
  element.type = 'button'
  element.addEventListener('click', action)
  return element
}

function dateLabel(element, date) {
  element.dateTime = date
  element.textContent = dateFormat.format(new Date(date))
}

function mealImage(element, entry) {
  element.alt = format(copy.site.photoAlt, { dish: titleOf(entry) })
  element.src = new URL(entry.image, siteRoot)
}

function checkbox(label, value) {
  const wrapper = node('label', '', 'choice')
  const input = node('input')
  input.type = 'checkbox'
  input.value = value
  wrapper.append(input, node('span', label))
  return wrapper
}

function makeShoppingRules(kitchen) {
  const aliases = new Map(Object.entries(kitchen.ingredientAliases).map(([original, standard]) => [name(original), name(standard)]))
  const canonical = ingredient => aliases.get(name(ingredient)) ?? name(ingredient)
  const staples = new Set(kitchen.staples.map(canonical))
  const categories = new Map()
  const sides = kitchen.vegetableSides.map(name).sort(alphabetical)
  for (const [category, ingredients] of Object.entries(kitchen.shoppingCategories)) {
    for (const ingredient of ingredients) categories.set(canonical(ingredient), category)
  }
  for (const side of sides) categories.set(canonical(side), 'vegetables')
  const isShoppable = ingredient => {
    const key = canonical(ingredient)
    return categories.has(key) && !staples.has(key)
  }

  function group(ingredients) {
    const groups = new Map(Object.keys(kitchen.shoppingCategories).map(category => [category, []]))
    const keys = [...new Set(ingredients.filter(isShoppable).map(canonical))].sort(alphabetical)
    for (const key of keys) groups.get(categories.get(key)).push(key)
    return groups
  }

  const vegetablePickerExclusions = new Set(kitchen.vegetablePickerExclusions.map(canonical))
  const proteinPickerGroups = Object.entries(kitchen.proteinPickerGroups)
  return { canonical, sides, isShoppable, group, vegetablePickerExclusions, proteinPickerGroups }
}

function loadShopping() {
  try {
    const saved = JSON.parse(localStorage.getItem(shoppingKey) ?? '[]')
    if (Array.isArray(saved)) {
      const items = new Map(saved)
      return { items, dishes: new Map(), standalone: new Set(items.keys()) }
    }
    return {
      items: new Map(saved.items),
      dishes: new Map(saved.dishes),
      standalone: new Set(saved.standalone),
    }
  } catch {
    return { items: new Map(), dishes: new Map(), standalone: new Set() }
  }
}

function saveShopping({ items, dishes, standalone }) {
  try {
    localStorage.setItem(shoppingKey, JSON.stringify({ items: [...items], dishes: [...dishes], standalone: [...standalone] }))
    return true
  } catch {
    return false
  }
}

function removeUnusedIngredients(saved, previous) {
  const keep = new Set(saved.standalone)
  for (const dish of saved.dishes.values()) {
    for (const ingredient of dish.ingredients) keep.add(ingredient)
  }
  for (const ingredient of previous.ingredients) {
    if (!keep.has(ingredient)) saved.items.delete(ingredient)
  }
}

function renderShopping(target, groups, saved) {
  target.replaceChildren()
  for (const [category, items] of groups) {
    if (!items.length) continue
    const group = node('ul')
    for (const ingredient of items) {
      const item = node('li', saved ? '' : ingredient)
      if (saved) {
        const choice = checkbox(ingredient, ingredient)
        choice.firstElementChild.checked = saved.items.get(ingredient) === true
        const remove = button(copy.shopping.remove, 'remove-grocery', () => saved.remove(ingredient))
        remove.setAttribute('aria-label', format(copy.shopping.removeLabel, { ingredient }))
        item.append(choice, remove)
      }
      group.append(item)
    }
    target.append(node('h3', copy.shopping.categories[category]), group)
  }
}

function setupHome(entries) {
  const cover = entries.find(entry => entry.dish === 'Beef pho') ?? entries[0]
  if (!cover) return
  mealImage(byId('cover-image'), cover)
  byId('cover-dish').textContent = titleOf(cover)
  dateLabel(byId('cover-date'), cover.date)
  byId('hero-photo').hidden = false
}

function setupMealViews(rules) {
  const dialog = node('dialog')
  dialog.id = 'meal-dialog'
  dialog.setAttribute('aria-labelledby', 'meal-title')
  const bar = node('div', '', 'dialog-bar')
  const closeForm = node('form')
  closeForm.method = 'dialog'
  const close = node('button', copy.meal.close, 'button outline close-meal')
  close.autofocus = true
  closeForm.append(close)
  bar.append(node('p', copy.meal.fromAlbum, 'kicker'), closeForm)
  const detail = node('div')
  detail.id = 'meal-detail'
  dialog.append(bar, detail)
  document.body.append(dialog)

  let opener
  dialog.addEventListener('close', () => {
    const target = opener?.isConnected ? opener : byId('chosen-dishes')
    target?.focus()
  })

  function showMeal(entry, action) {
    opener = action
    const chosen = loadShopping().dishes.get(entry.photoNumber)
    const photo = node('figure', '', 'detail-photo')
    const image = node('img')
    mealImage(image, entry)
    const caption = node('figcaption')
    const time = node('time')
    dateLabel(time, entry.date)
    caption.append(time)
    photo.append(image, caption)

    const body = node('div', '', 'detail-body')
    const title = node('h2', titleOf(entry))
    title.id = 'meal-title'
    body.append(title)
    if (entry.vegetarian) {
      body.append(node('p', copy.meal.vegetarian, 'vegetarian-label'))
      body.append(node('p', copy.meal.vegetarianNote, 'detail-note'))
    }
    body.append(node('h3', copy.meal.mainIngredients))
    body.append(node('p', entry.main.length ? entry.main.map(name).join(', ') : copy.meal.missingIngredients))
    if (entry.picturedSides.length) body.append(node('p', format(copy.meal.picturedWith, { sides: entry.picturedSides.map(name).join(', ') })))
    if (entry.confirm) body.append(node('p', entry.confirm, 'detail-note'))
    if (entry.catalogNote) body.append(node('p', format(copy.meal.catalogNote, { note: entry.catalogNote }), 'detail-note'))

    const form = node('form', '', 'builder')
    form.append(node('h3', copy.meal.plan))
    const side = node('select')
    side.id = 'vegetable-side'
    if (entry.salad) {
      form.append(node('p', copy.meal.saladNote, 'detail-note'))
    } else {
      const description = node('label', copy.meal.side)
      description.htmlFor = side.id
      side.add(new Option(copy.meal.chooseSide, ''))
      for (const option of rules.sides) side.add(new Option(option, option))
      if (rules.sides.includes(chosen?.side)) side.value = chosen.side
      form.append(description, side)
    }

    const addIns = [...new Set(entry.addIns.filter(rules.isShoppable).map(rules.canonical))].sort(alphabetical)
    if (addIns.length) {
      const extras = node('fieldset')
      extras.append(node('legend', copy.meal.addIns))
      for (const ingredient of addIns) {
        const option = checkbox(ingredient, ingredient)
        option.firstElementChild.checked = chosen?.extras.includes(ingredient) ?? false
        extras.append(option)
      }
      form.append(extras)
    }

    const submit = node('button', copy.meal.add, 'button primary')
    submit.type = 'submit'
    const status = node('p', '', 'shopping-status')
    status.setAttribute('role', 'status')
    const openList = node('a', copy.meal.viewShopping, 'shopping-link')
    openList.href = new URL('list/#shopping-list', siteRoot)
    openList.hidden = true
    openList.addEventListener('click', () => {
      const shoppingList = byId('shopping-list')
      if (shoppingList) {
        opener = shoppingList
        dialog.close()
      }
    })

    const list = node('section', '', 'shopping')
    list.hidden = true
    const heading = node('h3', copy.shopping.heading)
    heading.tabIndex = -1
    const items = node('div', '', 'shopping-items')
    list.append(heading, node('p', copy.meal.previewNote, 'detail-note'), items)

    const selectedExtras = () => [...form.querySelectorAll('input:checked')].map(input => input.value)

    function currentGroups(extras = selectedExtras()) {
      return rules.group([...entry.main, ...(side.value ? [side.value] : []), ...extras])
    }

    function showList() {
      renderShopping(items, currentGroups())
      if (!items.childElementCount) items.append(node('p', copy.meal.nothingToAdd))
      list.hidden = false
    }

    const preview = button(copy.meal.preview, 'button outline', () => {
      showList()
      heading.focus({ preventScroll: true })
      list.scrollIntoView({ block: 'start' })
    })
    const actions = node('div', '', 'builder-actions')
    actions.append(submit, preview)
    form.append(actions, status, openList)

    form.addEventListener('submit', event => {
      event.preventDefault()
      const extras = selectedExtras()
      const ingredients = [...currentGroups(extras).values()].flat()
      const saved = loadShopping()
      const previous = saved.dishes.get(entry.photoNumber)
      saved.dishes.set(entry.photoNumber, { title: titleOf(entry), side: side.value, extras, ingredients })
      if (previous) removeUnusedIngredients(saved, previous)
      const additions = ingredients.filter(ingredient => !saved.items.has(ingredient))
      for (const ingredient of additions) saved.items.set(ingredient, false)
      if (!saveShopping(saved)) {
        status.textContent = copy.shopping.saveError
        return
      }
      status.textContent = additions.length
        ? countLabel(copy.meal.added, additions.length)
        : ingredients.length ? copy.meal.alreadyAdded : copy.meal.dishOnly
      openList.hidden = false
      document.dispatchEvent(new Event('shopping-list-change'))
    })
    form.addEventListener('change', () => {
      status.textContent = ''
      if (!list.hidden) showList()
    })
    body.append(form, list)
    detail.replaceChildren(photo, body)
    dialog.showModal()
    dialog.scrollTop = 0
  }

  function renderMeals(entries) {
    const cards = entries.map(entry => {
      const card = node('article', '', 'meal-card')
      const frame = node('div', '', 'card-image')
      const image = node('img')
      image.loading = 'lazy'
      image.decoding = 'async'
      mealImage(image, entry)
      frame.append(image)
      const cardCopy = node('div', '', 'card-copy')
      const date = node('time')
      dateLabel(date, entry.date)
      const action = button(copy.meal.view, 'card-action', () => showMeal(entry, action))
      const arrow = node('span', ' ↗')
      arrow.setAttribute('aria-hidden', 'true')
      action.append(arrow)
      action.setAttribute('aria-label', format(copy.meal.viewLabel, { dish: titleOf(entry), date: date.textContent }))
      cardCopy.append(date, node('h3', titleOf(entry)))
      if (entry.vegetarian) cardCopy.append(node('p', copy.meal.vegetarian, 'vegetarian-label'))
      cardCopy.append(action)
      card.append(frame, cardCopy)
      return card
    })
    byId('catalog').replaceChildren(...cards)
  }
  return { renderMeals, showMeal }
}

function setupAlbum(entries, renderMeals) {
  const years = [...new Set(entries.map(entry => entry.date.slice(0, 4)))].sort()
  const chapterNav = byId('chapters')
  const url = new URL(location.href)
  const selected = new Set(url.searchParams.getAll('year').filter(year => years.includes(year)))

  const allDates = button(copy.album.allDates, 'chapter-button', () => {
    selected.clear()
    updateYearFilter()
  })
  chapterNav.append(allDates)
  const filters = new Map()
  for (const year of years) {
    const tab = button(year, 'chapter-button', () => {
      if (selected.has(year)) selected.delete(year)
      else selected.add(year)
      updateYearFilter()
    })
    filters.set(year, tab)
    chapterNav.append(tab)
  }

  function updateYearFilter() {
    url.searchParams.delete('year')
    for (const year of years) if (selected.has(year)) url.searchParams.append('year', year)
    history.replaceState(null, '', url)
    showYears()
  }

  function showYears() {
    const matched = selected.size ? entries.filter(entry => selected.has(entry.date.slice(0, 4))) : entries
    allDates.setAttribute('aria-pressed', String(!selected.size))
    for (const [year, tab] of filters) tab.setAttribute('aria-pressed', String(selected.has(year)))
    byId('result-count').textContent = countLabel(copy.site.mealCount, matched.length)
    renderMeals(matched)
    if (!matched.length) byId('catalog').append(node('p', entries.length ? copy.album.noMatches : copy.album.empty, 'empty'))
  }

  showYears()
}

function setupGenerator(entries, rules, { renderMeals, showMeal }) {
  const picker = byId('ingredient-pickers')
  const clear = byId('clear-ingredients')
  const groceries = byId('groceries')
  const chosenList = byId('chosen-list')
  const catalogByPhoto = new Map(entries.map(entry => [entry.photoNumber, entry]))
  const related = byId('related-meals')
  const mainIngredients = new Map(entries.map(entry => [entry, new Set(entry.main.map(rules.canonical))]))
  const counts = new Map()
  for (const ingredients of mainIngredients.values()) {
    for (const ingredient of ingredients) counts.set(ingredient, (counts.get(ingredient) ?? 0) + 1)
  }

  const groups = rules.group([...counts.keys()])
  const proteins = groups.get('protein')
  const groupedProteins = new Set(rules.proteinPickerGroups.flatMap(([, values]) => values))
  const proteinOptions = new Map(proteins.filter(ingredient => !groupedProteins.has(ingredient)).map(ingredient => [ingredient, [ingredient]]))
  for (const [key, values] of rules.proteinPickerGroups) {
    if (values.some(ingredient => counts.has(ingredient))) proteinOptions.set(key, values)
  }
  const proteinSet = new Set(proteins)
  const hasNoProtein = entry => entry.vegetarian && ![...mainIngredients.get(entry)].some(ingredient => proteinSet.has(ingredient))
  const noProtein = 'no-protein'
  const labelFor = key => copy.generator.proteinOptions[key] ?? key
  const proteinKeys = [...proteinOptions.keys()].sort((a, b) => alphabetical(labelFor(a), labelFor(b)))
  if (entries.some(hasNoProtein)) proteinKeys.push(noProtein)
  groups.set('protein', proteinKeys)
  const selected = new Set()
  const controls = new Map()

  for (const [category, ingredients] of groups) {
    const group = node('fieldset', '', 'picker-group')
    group.append(node('legend', copy.shopping.categories[category]))
    const options = node('div', '', 'picker-options')
    for (const ingredient of ingredients) {
      if (category === 'vegetables' && (counts.get(ingredient) < 2 || rules.vegetablePickerExclusions.has(ingredient))) continue
      const option = button(labelFor(ingredient), 'picker-option', () => {
        if (selected.has(ingredient)) {
          selected.delete(ingredient)
        } else {
          if (ingredient === noProtein) for (const protein of proteinOptions.keys()) selected.delete(protein)
          else if (category === 'protein') selected.delete(noProtein)
          selected.add(ingredient)
        }
        update()
      })
      controls.set(ingredient, option)
      options.append(option)
    }
    group.append(options)
    if (!options.childElementCount) group.append(node('p', copy.generator.noOptions, 'detail-note'))
    picker.append(group)
  }

  function update() {
    for (const [key, option] of controls) option.setAttribute('aria-pressed', String(selected.has(key)))
    clear.hidden = !selected.size

    related.hidden = !selected.size
    const matches = selected.size
      ? entries.filter(entry => [...selected].every(key =>
        key === noProtein ? hasNoProtein(entry) : (proteinOptions.get(key) ?? [key]).some(ingredient => mainIngredients.get(entry).has(ingredient))
      ))
      : []
    renderMeals(matches)
    byId('result-count').textContent = countLabel(copy.site.mealCount, matches.length)
    if (selected.size && !matches.length) {
      byId('catalog').append(node('p', copy.generator.noMatches, 'empty'))
    }
  }

  function changeShopping(edit) {
    const saved = loadShopping()
    edit(saved)
    const ok = saveShopping(saved)
    byId('shopping-error').textContent = ok ? '' : copy.shopping.saveError
    return ok
  }

  function updateShopping() {
    const { items, dishes } = loadShopping()
    const groups = rules.group([...items.keys()])
    const count = [...groups.values()].flat().length
    byId('list-count').textContent = count
      ? countLabel(copy.shopping.itemCount, count)
      : copy.shopping.empty
    renderShopping(groceries, groups, {
      items,
      remove(ingredient) {
        if (changeShopping(saved => {
          saved.items.delete(ingredient)
          saved.standalone.delete(ingredient)
        })) {
          updateShopping()
          byId('shopping-list').focus()
        }
      },
    })

    chosenList.replaceChildren()
    byId('chosen-empty').hidden = dishes.size > 0
    for (const [photoNumber, dish] of dishes) {
      const entry = catalogByPhoto.get(photoNumber)
      const title = entry ? titleOf(entry) : dish.title
      const row = node('li', '', 'chosen-row')
      const content = node('div', '', 'chosen-details')
      if (entry) {
        const open = button(title, 'chosen-title', () => showMeal(entry, open))
        const date = node('time')
        dateLabel(date, entry.date)
        open.setAttribute('aria-label', format(copy.meal.viewLabel, { dish: title, date: date.textContent }))
        content.append(open, date)
      } else {
        content.append(node('p', title, 'chosen-title'))
      }
      if (dish.side) content.append(node('p', format(copy.cart.side, { side: dish.side })))
      if (dish.extras.length) content.append(node('p', format(copy.cart.addIns, { ingredients: dish.extras.join(', ') })))
      const remove = button(copy.shopping.remove, 'remove-grocery', () => {
        if (changeShopping(saved => {
          const previous = saved.dishes.get(photoNumber)
          if (!previous) return
          saved.dishes.delete(photoNumber)
          removeUnusedIngredients(saved, previous)
        })) {
          updateShopping()
          byId('chosen-dishes').focus()
        }
      })
      remove.setAttribute('aria-label', format(copy.cart.removeLabel, { dish: title }))
      row.append(content, remove)
      chosenList.append(row)
    }
  }

  groceries.addEventListener('change', ({ target }) => {
    if (!changeShopping(saved => saved.items.set(target.value, target.checked))) target.checked = !target.checked
  })
  document.addEventListener('shopping-list-change', updateShopping)
  window.addEventListener('pageshow', updateShopping)
  window.addEventListener('storage', event => {
    if (event.key === shoppingKey || event.key === null) updateShopping()
  })
  clear.addEventListener('click', () => {
    selected.clear()
    update()
    picker.querySelector('button')?.focus()
  })
  updateShopping()
  update()
}

const page = document.body.dataset.page
if (page === 'home' && location.hash === '#album') {
  location.replace(new URL('album/', siteRoot))
} else {
  try {
    const [catalogResponse, copyResponse] = await Promise.all([
      fetch(new URL('catalog.json', siteRoot)),
      fetch(new URL('copy.json', siteRoot)),
    ])
    if (!catalogResponse.ok || !copyResponse.ok) throw new Error('Could not load website data')
    const { kitchen, entries } = await catalogResponse.json()
    copy = await copyResponse.json()
    if (page === 'home') {
      setupHome(entries)
    } else {
      const rules = makeShoppingRules(kitchen)
      const mealViews = setupMealViews(rules)
      if (page === 'album') setupAlbum(entries, mealViews.renderMeals)
      else setupGenerator(entries, rules, mealViews)
    }
  } catch (error) {
    const status = byId('picker-error') ?? byId('result-count')
    if (status) status.textContent = status.dataset.loadError
    console.error(error)
  }
}
