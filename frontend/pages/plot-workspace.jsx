import { Fragment, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import api, { apiErrorMessage, signIn, signOut } from '../src/api'
import UnitOccupancy from '../src/unit-occupancy'

const control = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3'
const action = 'inline-flex min-h-11 items-center rounded-lg bg-[#10264a] px-4 text-sm font-semibold text-white hover:bg-[#204477] disabled:opacity-60'
const secondary = 'inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#10264a] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50'
const money = new Intl.NumberFormat('en-KE')
const doorOrder = new Intl.Collator('en-KE', { numeric: true })
const pageSize = 25
const unitTypes = ['Bedsitter', 'Studio', 'One bedroom', 'Two bedrooms', 'Three bedrooms', 'BnB']
const rentIntervals = { daily: 'day', weekly: 'week', monthly: 'month' }

function RentFields({ type, initialPeriod = 'monthly', initialAmount, bulk = false }) {
  const [selectedPeriod, setSelectedPeriod] = useState(initialPeriod)
  const flexible = ['bn', 'bnb', 'bb', 'airbnb', 'bedandbreakfast', 'studio', 'studioapartment'].includes(type.toLowerCase().replace(/[\s&-]+/g, ''))
  const period = flexible ? selectedPeriod : 'monthly'
  const amountLabel = flexible ? 'Rent amount (KSh)' : 'Monthly rent (KSh)'

  return <>
    {flexible ? <label className="text-sm font-semibold">Rent period<select className={control} name="rent_period" value={period} onChange={(event) => setSelectedPeriod(event.target.value)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label> : <input type="hidden" name="rent_period" value="monthly" />}
    <label className="text-sm font-semibold">{bulk ? amountLabel.replace(' (KSh)', ' per unit (KSh)') : amountLabel}<input className={control} name="rent_amount" type="number" min={0} max={100000000} step={1} required defaultValue={initialAmount} /></label>
  </>
}

function floorLabel(floor) {
  if (floor == null) return 'No floor set'
  if (floor === 0) return 'Ground floor'
  return floor < 0 ? `Basement ${-floor}` : `Floor ${floor}`
}

function UnitRows({ units, editDisabled, onEdit, onOccupancy }) {
  function editButton(unit) {
    return <button type="button" aria-label={`Edit unit ${unit.door_number}${unit.block ? ' in ' + unit.block : ''}`} className="min-h-10 min-w-12 rounded-md px-2 text-xs font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50" disabled={editDisabled} onClick={() => onEdit(unit)}>Edit</button>
  }

  function occupancyButton(unit) {
    return <button type="button" disabled={editDisabled} onClick={() => onOccupancy(unit)} aria-label={`Manage occupancy for unit ${unit.door_number}`} className={`min-h-9 rounded-md px-2 text-xs font-semibold disabled:opacity-60 ${unit.occupied ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>{unit.occupied ? 'Occupied' : 'Vacant'}</button>
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <ul role="list" className="divide-y divide-slate-100 md:hidden">
        {units.map((unit) => <li key={unit.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-3 py-2.5">
          <div className="min-w-0">
            <p className="wrap-anywhere text-sm font-semibold">{unit.door_number}{unit.label && <span className="ml-2 text-xs font-normal text-slate-600">{unit.label}</span>}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{[unit.unit_type, floorLabel(unit.floor)].filter(Boolean).join(' · ')}</p>
            <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-800">KSh {money.format(unit.rent_amount ?? unit.monthly_rent)}<span className="font-normal text-slate-600"> / {rentIntervals[unit.rent_period] ?? 'month'}</span></p>
          </div>
          <div className="flex flex-col items-end gap-1">{occupancyButton(unit)}{editButton(unit)}</div>
        </li>)}
      </ul>
      <table className="hidden w-full table-fixed text-left text-[13px] md:table">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600"><tr>
          <th scope="col" className="w-[23%] px-3 py-2 font-semibold">Door</th>
          <th scope="col" className="w-[18%] px-3 py-2 font-semibold">Unit type</th>
          <th scope="col" className="px-3 py-2 font-semibold">Floor</th>
          <th scope="col" className="w-26 px-2 py-2 font-semibold">Occupancy</th>
          <th scope="col" className="w-[22%] px-3 py-2 text-right font-semibold">Rent</th>
          <th scope="col" className="w-16"><span className="sr-only">Actions</span></th>
        </tr></thead>
        <tbody className="divide-y divide-slate-100">
          {units.map((unit) => <tr key={unit.id} className="hover:bg-slate-50/80">
            <th scope="row" className="wrap-anywhere px-3 py-1.5 font-semibold">{unit.door_number}{unit.label && <span className="block text-xs font-normal text-slate-600">{unit.label}</span>}</th>
            <td className="wrap-anywhere px-3 py-1.5 text-slate-700">{unit.unit_type || '—'}</td>
            <td className="px-3 py-1.5 text-slate-700">{floorLabel(unit.floor)}</td>
            <td className="px-2">{occupancyButton(unit)}</td>
            <td className="px-3 py-1.5 text-right font-medium tabular-nums"><span className="whitespace-nowrap">KSh {money.format(unit.rent_amount ?? unit.monthly_rent)}</span><span className="whitespace-nowrap text-xs font-normal text-slate-600"> / {rentIntervals[unit.rent_period] ?? 'month'}</span></td>
            <td className="px-1 text-right">{editButton(unit)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
  )
}

function rememberPlot(id) {
  const url = new URL(window.location.href)
  if (id) url.searchParams.set('plot', id)
  else url.searchParams.delete('plot')
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
}

function CreatePlot({ onCreated, onCancel }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setSaving(true)
    setError('')
    try {
      const { data } = await api.post('/api/workspace/plots', fields)
      toast.success('Property added.')
      onCreated(data)
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not create the plot.'))
    } finally {
      setSaving(false)
    }
  }

  return <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
    <h2 className="text-lg font-bold sm:col-span-2">Create a rental plot</h2>
    <label className="text-sm font-semibold">Plot name<input className={control} name="name" required maxLength={255} /></label>
    <label className="text-sm font-semibold">Location<input className={control} name="location" required maxLength={255} /></label>
    {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
    <div className="flex gap-3 sm:col-span-2"><button className={action} disabled={saving}>{saving ? 'Creating…' : 'Create plot'}</button>{onCancel && <button type="button" disabled={saving} onClick={onCancel} className="px-3 text-sm font-semibold">Cancel</button>}</div>
  </form>
}

function Agents({ plot }) {
  const [agents, setAgents] = useState(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endpoint = `/api/workspace/plots/${plot.id}/agents`

  useEffect(() => {
    const controller = new AbortController()
    api.get(endpoint, { signal: controller.signal })
      .then(({ data }) => setAgents(data))
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load assigned agents.')
      })
    return () => controller.abort()
  }, [endpoint])

  async function changeAssignment(event, agent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (agent) {
        await api.delete(`${endpoint}/${agent.id}`)
        setAgents((current) => current.filter((entry) => entry.id !== agent.id))
        toast.success('Agent access removed.')
      } else {
        const { data } = await api.post(endpoint, { email })
        setAgents((current) => [...current.filter((entry) => entry.id !== data.id), data])
        setEmail('')
        toast.success('Agent assigned.')
      }
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not update the agent assignment.'))
    } finally {
      setBusy(false)
    }
  }

  return <section className="rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm sm:px-5 sm:py-4" aria-labelledby="assigned-agents">
    <h2 className="text-base font-bold" id="assigned-agents">Assigned agents</h2>
    <form onSubmit={changeAssignment} className="mt-2.5 flex max-w-xl flex-wrap items-end gap-2">
      <label className="min-w-40 flex-1 text-xs font-semibold">Registered agent email<input className={`${control} min-h-10 text-sm`} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <button className={secondary} disabled={busy || !agents}>Assign agent</button>
    </form>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {agents?.length === 0 && <p className="mt-4 text-sm text-slate-600">No agents assigned to this plot.</p>}
    <ul className="mt-3 divide-y divide-slate-100">{agents?.map((agent) => <li key={agent.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
      <span className="break-all">{agent.name} · {agent.email}</span>
      <button type="button" disabled={busy} className="min-h-10 font-semibold text-red-700 disabled:opacity-50" onClick={(event) => changeAssignment(event, agent)}>Remove access</button>
    </li>)}</ul>
  </section>
}

function BulkUnits({ endpoint, block, onSaved, onCancel }) {
  const [firstFloor, setFirstFloor] = useState('1')
  const [floorCount, setFloorCount] = useState('10')
  const [doorCount, setDoorCount] = useState('30')
  const [overrides, setOverrides] = useState({})
  const [prefix, setPrefix] = useState('')
  const [unitType, setUnitType] = useState('')
  const [format, setFormat] = useState('floor')
  const [firstDoor, setFirstDoor] = useState('1')
  const [existingDoors, setExistingDoors] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const start = Number(firstFloor)
  const custom = format === 'custom'
  const count = custom ? 1 : Number(floorCount)
  const validRange = firstFloor !== '' && Number.isInteger(start) && start >= -20
    && Number.isInteger(count) && count >= 1 && count <= 50 && start + count - 1 <= 250
  const floors = validRange ? Array.from({ length: count }, (_, index) => start + index) : []
  const pastedDoors = existingDoors.split(/[\r\n,]+/).map((value) => value.trim()).filter(Boolean)
  const floorCounts = floors.map((floor) => custom ? pastedDoors.length : Number(overrides[floor] ?? doorCount))
  const total = floorCounts.reduce((sum, amount) => sum + amount, 0)
  const duplicate = custom && new Set(pastedDoors.map((value) => value.toLowerCase())).size !== pastedDoors.length
  const validCounts = custom ? pastedDoors.every((value) => value.length <= 60)
    : doorCount !== '' && floorCounts.every((amount) => Number.isInteger(amount) && amount >= 0 && amount <= 300)
  const validStart = format !== 'sequence' || (firstDoor !== '' && Number.isInteger(Number(firstDoor)) && Number(firstDoor) >= 1 && Number(firstDoor) <= 999999)

  function door(floorIndex, index) {
    if (custom) return pastedDoors[index - 1]
    if (format === 'sequence') {
      const previous = floorCounts.slice(0, floorIndex).reduce((sum, value) => sum + value, 0)
      return `${prefix.trim()}${Number(firstDoor) + previous + index - 1}`
    }
    const floor = floors[floorIndex]
    return `${prefix.trim() ? prefix.trim() + '-' : ''}${floor < 0 ? 'B' + -floor : floor}-${String(index).padStart(2, '0')}`
  }

  const canSave = validRange && validCounts && validStart && !duplicate && total > 0 && total <= 1000 && unitType.trim() !== ''

  async function submit(event) {
    event.preventDefault()
    if (!canSave) return
    const rent = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    const units = floors.flatMap((floor, index) => Array.from({ length: floorCounts[index] }, (_, doorIndex) => ({
      floor,
      door_number: door(index, doorIndex + 1),
      rent_amount: Number(rent.get('rent_amount')),
      rent_period: rent.get('rent_period'),
      unit_type: unitType.trim(),
    })))
    try {
      const { data } = await api.post(`${endpoint}/bulk`, { block, units })
      onSaved(data.created, data.block)
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not add the units. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={submit} className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
    <div className="sm:col-span-2"><h3 className="font-bold">Add units in bulk · {block || 'No block'}</h3><p className="mt-1 text-sm text-slate-600">All units in this batch share a type. Create another batch for units of a different type.</p></div>
    <label className="text-sm font-semibold">Unit type<input className={control} list="rental-unit-types" required maxLength={60} placeholder="Choose or enter a type" value={unitType} onChange={(event) => setUnitType(event.target.value)} /></label>
    <label className="text-sm font-semibold">Door numbering<select className={control} value={format} onChange={(event) => setFormat(event.target.value)}><option value="floor">By floor (1-01, 1-02…)</option><option value="sequence">In sequence (A1, A2…)</option><option value="custom">Paste existing door labels</option></select></label>
    <label className="text-sm font-semibold">{custom ? 'Floor (0 for ground)' : 'First floor'}<input className={control} type="number" required min={-20} max={250} value={firstFloor} onChange={(event) => setFirstFloor(event.target.value)} /></label>
    <RentFields type={unitType} bulk />
    {custom ? <label className="text-sm font-semibold sm:col-span-2">Existing door labels<textarea className={`${control} min-h-26 py-2`} placeholder="A1, B1, Penthouse" required value={existingDoors} onChange={(event) => setExistingDoors(event.target.value)} /><span className="mt-1 block text-xs font-normal text-slate-600">Separate labels with commas or line breaks.</span></label> : <>
      <label className="text-sm font-semibold">Number of floors<input className={control} type="number" required min={1} max={50} value={floorCount} onChange={(event) => setFloorCount(event.target.value)} /></label>
      <label className="text-sm font-semibold">Default doors per floor<input className={control} type="number" required min={1} max={300} value={doorCount} onChange={(event) => setDoorCount(event.target.value)} /></label>
      <label className="text-sm font-semibold">Door prefix (optional)<input className={control} maxLength={45} placeholder="A" value={prefix} onChange={(event) => setPrefix(event.target.value)} /></label>
      {format === 'sequence' && <label className="text-sm font-semibold">Starting door number<input className={control} type="number" required min={1} max={999999} value={firstDoor} onChange={(event) => setFirstDoor(event.target.value)} /></label>}
    </>}
    <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 sm:col-span-2">
      <p className="text-sm font-semibold" role="status">{validRange && validCounts ? `${total || 0} units in this batch` : 'Enter a valid floor range and door count.'}</p>
      {total > 1000 && <p className="mt-1 text-sm text-red-700">You can add up to 1,000 units per batch.</p>}
      {duplicate && <p className="mt-1 text-sm text-red-700">Remove duplicate door labels before saving.</p>}
      <div className="mt-2 max-h-64 overflow-y-auto">
        {floors.map((floor, index) => <div key={floor} className="grid grid-cols-[minmax(0,1fr)_5rem] items-center gap-3 border-t border-slate-100 py-2 text-sm">
          <div className={custom ? 'col-span-2 min-w-0' : 'min-w-0'}><p className="font-semibold">{floorLabel(floor)}</p><p className="wrap-anywhere text-slate-600">{custom ? pastedDoors.slice(0, 8).join(', ') + (total > 8 ? '…' : '') : floorCounts[index] > 0 ? `${door(index, 1)} – ${door(index, floorCounts[index])}` : 'Skipped'}</p></div>
          {!custom && <label><span className="sr-only">Door count for {floorLabel(floor)}</span><input type="number" className={control} min={0} max={300} placeholder={doorCount} value={overrides[floor] ?? ''} onChange={(event) => setOverrides((current) => ({ ...current, [floor]: event.target.value === '' ? undefined : event.target.value }))} /></label>}
        </div>)}
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
    <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button className={action} disabled={busy || !canSave}>{busy ? 'Adding units…' : `Add ${validCounts ? total : 0} units`}</button><button type="button" disabled={busy} className="px-3 text-sm font-semibold" onClick={onCancel}>Cancel</button></div>
  </form>
}

function UnitDirectory({ plot }) {
  const [units, setUnits] = useState(null)
  const [blocks, setBlocks] = useState([])
  const [editing, setEditing] = useState(null)
  const [occupancyUnit, setOccupancyUnit] = useState(null)
  const [unitType, setUnitType] = useState('')
  const [revision, setRevision] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [bulk, setBulk] = useState(false)
  const [blockFilter, setBlockFilter] = useState(null)
  const [creatingBlock, setCreatingBlock] = useState(false)
  const [savingBlock, setSavingBlock] = useState(false)
  const [blockError, setBlockError] = useState('')
  const [floorFilter, setFloorFilter] = useState('all')
  const [page, setPage] = useState(1)
  const endpoint = `/api/workspace/plots/${plot.id}/units`
  const blockEndpoint = `/api/workspace/plots/${plot.id}/blocks`
  const doorField = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([api.get(endpoint, { signal: controller.signal }), api.get(blockEndpoint, { signal: controller.signal })])
      .then(([unitResponse, blockResponse]) => {
        setUnits(unitResponse.data)
        setBlocks(blockResponse.data)
        setBlockFilter((current) => current ?? blockResponse.data[0] ?? '')
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError('Could not load blocks and rental units.')
      })
    return () => controller.abort()
  }, [endpoint, blockEndpoint, revision])

  useEffect(() => {
    if (editing) doorField.current?.focus()
  }, [editing])

  function selectBlock(block) {
    setBlockFilter(block)
    setFloorFilter('all')
    setPage(1)
  }

  async function createBlock(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setSavingBlock(true)
    setBlockError('')
    try {
      const { data } = await api.post(blockEndpoint, values)
      setBlocks((current) => [...new Set([...current, data.name])].sort(doorOrder.compare))
      selectBlock(data.name)
      setCreatingBlock(false)
      toast.success('Block added.')
    } catch (failure) {
      setBlockError(apiErrorMessage(failure, 'Could not add the block.'))
    } finally {
      setSavingBlock(false)
    }
  }

  async function save(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setSaveError('')
    setSaving(true)
    try {
      const { data } = editing.id ? await api.put(`${endpoint}/${editing.id}`, values) : await api.post(endpoint, values)
      setUnits((current) => editing.id ? current.map((unit) => unit.id === data.id ? { ...unit, ...data } : unit) : [...current, data])
      if (data.block !== blockFilter || (floorFilter !== 'all' && floorFilter !== String(data.floor))) selectBlock(data.block)
      setEditing(null)
      toast.success(editing.id ? `Unit ${data.door_number} updated.` : `Unit ${data.door_number} added.`)
    } catch (failure) {
      setSaveError(apiErrorMessage(failure, 'Could not save the rental unit.'))
    } finally {
      setSaving(false)
    }
  }

  function editUnit(unit) {
    setSaveError('')
    setUnitType(unit.unit_type ?? '')
    setEditing(unit)
  }

  const blockUnits = (units ?? []).filter((unit) => unit.block === blockFilter)
  const blockChoices = blocks.length === 0 || blockFilter === '' || units?.some((unit) => unit.block === '') ? [...blocks, ''] : blocks
  const blockCounts = new Map()
  for (const unit of units ?? []) blockCounts.set(unit.block, (blockCounts.get(unit.block) ?? 0) + 1)
  const floors = [...new Set(blockUnits.map((unit) => unit.floor))].sort((a, b) => (a ?? Infinity) - (b ?? Infinity))
  const filtered = blockUnits.filter((unit) => floorFilter === 'all' || String(unit.floor) === floorFilter)
    .sort((a, b) => doorOrder.compare(a.block, b.block) || (a.floor ?? Infinity) - (b.floor ?? Infinity) || doorOrder.compare(a.door_number, b.door_number))
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pages)
  const visibleUnits = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="unit-directory-title">
      <datalist id="rental-unit-types">{unitTypes.map((type) => <option key={type} value={type} />)}</datalist>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-3.5 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5"><h2 id="unit-directory-title" className="text-base font-bold">Rental units</h2>{units && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{units.length} total</span>}</div>
        {units && !creatingBlock && <button type="button" disabled={Boolean(editing || occupancyUnit) || bulk} className={secondary} onClick={() => { setBlockError(''); setCreatingBlock(true) }}>Add block</button>}
      </div>
      {creatingBlock && <form onSubmit={createBlock} className="mx-3.5 mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:mx-5">
        <label className="min-w-0 flex-1 text-sm font-semibold">Block name<input className={control} name="name" required maxLength={80} placeholder="Block A" /></label>
        <button className={action} disabled={savingBlock}>{savingBlock ? 'Adding…' : 'Save block'}</button>
        <button type="button" className="min-h-11 px-2 text-sm font-semibold" disabled={savingBlock} onClick={() => setCreatingBlock(false)}>Cancel</button>
        {blockError && <p role="alert" className="w-full text-sm text-red-700">{blockError}</p>}
      </form>}
      <div className={units ? 'lg:grid lg:grid-cols-[11rem_minmax(0,1fr)]' : ''}>
        {units && <div role="group" aria-label="Select block" className="flex flex-wrap content-start gap-1.5 border-b border-slate-200 bg-slate-50/70 px-3.5 py-2.5 lg:grid lg:border-r lg:border-b-0 lg:px-3 lg:py-3">
          <p className="hidden px-2 pb-1 text-xs font-semibold text-slate-600 lg:block">Blocks</p>
          {blockChoices.map((block) => <button key={block} type="button" aria-label={block || 'No block'} aria-pressed={blockFilter === block} disabled={Boolean(editing || occupancyUnit) || bulk || creatingBlock} onClick={() => selectBlock(block)} className="inline-flex min-h-10 min-w-0 items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 text-left text-xs font-semibold hover:bg-white aria-pressed:border-emerald-200 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-950 disabled:cursor-default"><span className="wrap-anywhere">{block || 'No block'}</span><span aria-hidden="true" className="rounded-full bg-white px-1.5 py-0.5 text-[11px] text-slate-600">{blockCounts.get(block) ?? 0}</span></button>)}
        </div>}
        <div className="min-w-0 px-3.5 py-3 sm:px-5 sm:py-4">
      {units && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="wrap-anywhere text-sm font-bold">{blockFilter || 'Units without a block'}</h3>
        {!editing && !occupancyUnit && !bulk && !creatingBlock && <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => editUnit({ block: blockFilter })}>Add unit</button><button className="min-h-10 rounded-lg bg-[#10264a] px-3 text-xs font-semibold text-white hover:bg-[#204477]" onClick={() => setBulk(true)}>Bulk add units</button></div>}
      </div>}
      {bulk && <BulkUnits endpoint={endpoint} block={blockFilter} onCancel={() => setBulk(false)} onSaved={(created, block) => {
        setBulk(false)
        selectBlock(block)
        toast.success(`${created} units added.`)
        setRevision((value) => value + 1)
      }} />}
      {editing && <form key={editing.id ?? 'new'} onSubmit={save} className="mt-4 grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
        <h3 className="font-bold sm:col-span-2">{editing.id ? `Edit unit ${editing.door_number}` : 'Add a rental unit'}</h3>
        <label className="text-sm font-semibold">Door number or label<input ref={doorField} className={control} name="door_number" required maxLength={60} placeholder="A1" defaultValue={editing.door_number} /></label>
        {editing.id ? <label className="text-sm font-semibold">Block<select className={control} name="block" defaultValue={editing.block}><option value="">No block</option>{blocks.map((block) => <option key={block} value={block}>{block}</option>)}</select></label> : <input type="hidden" name="block" value={editing.block} />}
        <label className="text-sm font-semibold">Unit type<input className={control} name="unit_type" list="rental-unit-types" maxLength={60} placeholder="Choose or enter a type" value={unitType} onChange={(event) => setUnitType(event.target.value)} /></label>
        <label className="text-sm font-semibold">Unit name (optional)<input className={control} name="label" maxLength={100} placeholder="Corner studio" defaultValue={editing.label ?? ''} /></label>
        <label className="text-sm font-semibold">Floor (0 for ground)<input className={control} name="floor" type="number" min={-20} max={250} defaultValue={editing.floor ?? ''} /></label>
        <RentFields type={unitType} initialPeriod={editing.rent_period} initialAmount={editing.rent_amount ?? editing.monthly_rent} />
        {saveError && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{saveError}</p>}
        <div className="flex gap-4 sm:col-span-2"><button className={action} disabled={saving}>{saving ? 'Saving…' : 'Save unit'}</button><button type="button" className="text-sm font-semibold" disabled={saving} onClick={() => setEditing(null)}>Cancel</button></div>
      </form>}
      {occupancyUnit && <UnitOccupancy key={occupancyUnit.id} endpoint={endpoint} unit={occupancyUnit} onClose={() => setOccupancyUnit(null)} onChange={(occupied) => setUnits((current) => current.map((unit) => unit.id === occupancyUnit.id ? { ...unit, occupied } : unit))} />}
      {loadError ? <div className="mt-4 flex items-center gap-3"><p role="alert" className="text-red-700">{loadError}</p><button className={action} onClick={() => { setLoadError(''); setRevision((value) => value + 1) }}>Retry</button></div> : !units ? <p role="status" className="mt-4 text-sm">Loading units…</p> : blockUnits.length === 0 ? <p className="mt-4 text-sm text-slate-600">{blockFilter ? 'This block has no units yet.' : 'There are no units without a block.'}</p> : (
        <>
          <div className="my-2.5 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">Floor<select aria-label="Filter by floor" className="min-h-9 rounded-md border border-slate-200 bg-white px-2 text-xs text-[#10264a]" value={floorFilter} onChange={(event) => { setFloorFilter(event.target.value); setPage(1) }}><option value="all">All floors</option>{floors.map((floor) => <option key={String(floor)} value={String(floor)}>{floorLabel(floor)}</option>)}</select></label>
            <span className="text-xs tabular-nums text-slate-600">{filtered.length} {filtered.length === 1 ? 'unit' : 'units'}</span>
          </div>
          {visibleUnits.length ? <UnitRows units={visibleUnits} editDisabled={Boolean(editing || occupancyUnit) || bulk || creatingBlock} onEdit={editUnit} onOccupancy={setOccupancyUnit} /> : <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-sm text-slate-600">No units match these filters.</p>}
          {pages > 1 && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"><span>Page {currentPage} of {pages}</span><div className="flex gap-1.5"><button className={secondary} disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</button><button className={secondary} disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next</button></div></div>}
        </>
      )}
        </div>
      </div>
    </section>
  )
}

export default function PlotWorkspace() {
  const [status, setStatus] = useState('loading')
  const [workspace, setWorkspace] = useState(null)
  const [selected, setSelected] = useState('')
  const [creating, setCreating] = useState(false)
  const [confirmDeletion, setConfirmDeletion] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api.get('/api/workspace', { signal: controller.signal }).then(({ data }) => {
      const requested = new URLSearchParams(window.location.search).get('plot')
      const plot = data.plots.find((entry) => String(entry.id) === requested) ?? data.plots[0]
      const id = plot ? String(plot.id) : ''
      setWorkspace(data)
      setSelected(id)
      rememberPlot(id)
      setStatus('ready')
    }).catch((failure) => {
      if (controller.signal.aborted) return
      const code = failure.response?.status
      if (code === 401) setStatus('guest')
      else if (code === 403) setStatus('denied')
      else {
        setStatus('error')
        setError('Could not open your workspace.')
      }
    })
    return () => controller.abort()
  }, [revision])

  async function login(event) {
    event.preventDefault()
    const credentials = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setBusy(true)
    try {
      await signIn(credentials)
      setStatus('loading')
      setRevision((value) => value + 1)
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not sign in. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    setError('')
    try {
      await signOut()
      window.location.replace('/')
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not sign out. Please try again.'))
      setBusy(false)
    }
  }

  if (status !== 'ready') return (
    <main className="grid min-h-screen place-items-center bg-[#0b1d3a] p-5 text-[#10264a]">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-9">
        <a href="/" className="text-sm font-semibold text-blue-800">← Back to Plotiva</a>
        <h1 className="mt-6 text-3xl font-bold">Landlord and agent sign in</h1>
        {status === 'guest' && <form onSubmit={login} className="mt-5 grid gap-4">
          <label className="text-sm font-semibold">Email<input className={control} name="email" type="email" autoComplete="username" required /></label>
          <label className="text-sm font-semibold">Password<input className={control} name="password" type="password" autoComplete="current-password" required /></label>
          <button disabled={busy} className={action}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>}
        {status === 'loading' && <p role="status" className="mt-4">Opening workspace…</p>}
        {status === 'denied' && <div className="mt-4 space-y-4"><p>This account does not have landlord or agent access.</p><button className={action} onClick={logout} disabled={busy}>Sign out</button></div>}
        {status === 'error' && <button className={`mt-4 ${action}`} onClick={() => { setError(''); setStatus('loading'); setRevision((value) => value + 1) }}>Retry</button>}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      </div>
    </main>
  )

  const plot = workspace.plots.find((entry) => String(entry.id) === selected)
  const landlord = workspace.role === 'landlord'

  function selectPlot(id) {
    setSelected(id)
    rememberPlot(id)
    setConfirmDeletion(false)
  }

  function onPlotCreated(record) {
    setWorkspace((current) => ({ ...current, plots: [...current.plots, { ...record, pivot: { role: 'landlord' } }] }))
    selectPlot(String(record.id))
    setCreating(false)
  }

  async function deleteProperty() {
    setDeleting(true)
    setError('')
    try {
      await api.delete(`/api/workspace/plots/${plot.id}`)
      const remaining = workspace.plots.filter((entry) => entry.id !== plot.id)
      setWorkspace((current) => ({ ...current, plots: remaining }))
      selectPlot(remaining.length ? String(remaining[0].id) : '')
      toast.success(`${plot.name} was removed from your properties.`)
    } catch (failure) {
      setError(apiErrorMessage(failure, 'Could not delete this property. Please try again.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f3f6fb] text-[#10264a]">
      <header className="border-b border-white/10 bg-[#0b1d3a] text-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6"><a href="/" className="inline-flex items-center gap-2 text-lg font-bold tracking-tight"><span aria-hidden="true" className="size-2 rounded-full bg-emerald-300" />Plotiva</a><button className="min-h-10 rounded-lg border border-white/20 px-3 text-xs font-semibold hover:bg-white/10" disabled={busy || deleting} onClick={logout}>Sign out</button></div></header>
      <main className="mx-auto max-w-6xl space-y-3 p-3 sm:space-y-4 sm:px-6 sm:py-5">
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm sm:px-5 sm:py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end" aria-labelledby="properties-title">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-600">{landlord ? 'Your properties' : 'Assigned properties'}</p>
            <h1 id="properties-title" className="mt-0.5 wrap-anywhere text-xl font-bold tracking-tight sm:text-2xl">{plot?.name ?? (landlord ? 'Property workspace' : 'Agent workspace')}</h1>
            {plot ? <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">{plot.location}<span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-900 capitalize">{plot.pivot.role}</span></p> : <p className="mt-1 text-sm text-slate-600">{landlord ? 'Add your first plot or apartment to start managing its units.' : 'Your properties will appear here when a landlord assigns you.'}</p>}
          </div>
          {plot && <div className="flex min-w-0 flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 text-xs font-semibold text-slate-700">Property
              <select aria-label="Select a plot or apartment" className="mt-1 block min-h-10 w-full max-w-72 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm md:w-56" value={selected} disabled={deleting} onChange={(event) => selectPlot(event.target.value)}>
                {workspace.plots.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.location}</option>)}
              </select>
            </label>
            {landlord && !creating && !confirmDeletion && <button className={secondary} onClick={() => setCreating(true)}>Add property</button>}
            {landlord && plot.pivot.role === 'landlord' && !creating && !confirmDeletion && <button className="min-h-10 rounded-lg px-2 text-xs font-semibold text-red-700 hover:bg-red-50" onClick={() => { setError(''); setConfirmDeletion(true) }}>Delete property</button>}
          </div>}
        </section>
        {plot && confirmDeletion && <section aria-labelledby="delete-property-title" className="rounded-xl border border-red-200 bg-red-50 p-4">
          <h2 id="delete-property-title" className="wrap-anywhere text-base font-bold text-red-950">Delete {plot.name}?</h2>
          <p className="mt-1 text-sm text-red-900">This property and its units will be removed from your workspace. Assigned agents will also lose access.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="min-h-10 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50" disabled={deleting} onClick={deleteProperty}>{deleting ? 'Deleting…' : 'Confirm delete'}</button>
            <button type="button" className={secondary} disabled={deleting} onClick={() => setConfirmDeletion(false)}>Cancel</button>
          </div>
        </section>}
        {landlord && (creating || !plot) && <CreatePlot onCreated={onPlotCreated} onCancel={plot ? () => setCreating(false) : undefined} />}
        {plot && (
          <Fragment key={plot.id}>
            <UnitDirectory plot={plot} />
            {landlord && plot.pivot.role === 'landlord' && <Agents plot={plot} />}
          </Fragment>
        )}
      </main>
    </div>
  )
}
